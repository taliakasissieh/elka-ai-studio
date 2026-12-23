"""Serve ELKA and relay its local AI calls to a loopback Ollama installation."""
import argparse
import threading
from urllib.error import HTTPError
import io
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OLLAMA = "http://127.0.0.1:11434"
MODEL = os.environ.get("ELKA_OLLAMA_MODEL", "qwen3:8b")
MAX_BODY = 512 * 1024
PROVIDER = os.environ.get("ELKA_AI_PROVIDER", "ollama")
try:
    from .providers import groq_chat, groq_ready, gemini_chat, gemini_ready, GeminiError
    from . import llama_cpp_provider
except ImportError:
    from providers import groq_chat, groq_ready, gemini_chat, gemini_ready, GeminiError
    import llama_cpp_provider


def ollama(path, data=None):
    body = None if data is None else json.dumps(data).encode()
    request = Request(OLLAMA + path, body, {"Content-Type": "application/json"})
    with urlopen(request, timeout=90 if body else 3) as response:
        return json.load(response)


def local_origin_allowed(host, origin, port, provider, review_origin):
    hosts = {f"{name}:{port}" for name in ("localhost", "127.0.0.1")}
    # The managed, private review proxy uses a distinct loopback front port.
    # Opt in only for the experimental local model, never for public/cloud keys.
    if provider == "llama_cpp" and review_origin == "http://127.0.0.1:4173":
        hosts.add("127.0.0.1:4173")
        return host in hosts and origin in {None, f"http://{host}", review_origin}
    return host in hosts and origin in {None, f"http://{host}"}


class Showroom(SimpleHTTPRequestHandler):
    slots = threading.BoundedSemaphore(2)

    def log_request(self, code='-', size='-'):
        # Never record query strings, prompts, or provider error bodies.
        self.log_message("%s %s", self.command, code)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, status, data):
        payload = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def send_head(self):
        path = urlsplit(self.path).path
        if path == "/js/env.js":
            payload = b"window.ELKA = window.ELKA || {}; window.ELKA.ENV = { mode: 'local', api: '/api', streaming: false, storage: 'browser' };"
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            return io.BytesIO(payload)
        target = Path(self.translate_path(path)).resolve()
        if target != ROOT / "index.html" and path != "/" and (
            not target.is_relative_to(ROOT)
            or target.relative_to(ROOT).parts[0] not in {"css", "js", "tex"}
            or not target.is_file()
        ):
            self.send_error(404)
            return None
        return super().send_head()

    def do_GET(self):
        if self.path == "/api/voice/status":
            return self.send_json(200, {"stt": False, "tts": {}})
        if self.path != "/api/health":
            return super().do_GET()
        if PROVIDER == "llama_cpp":
            return self.send_json(200, {"provider": "ollama", "ollama": {"ok": llama_cpp_provider.ready(), "model": llama_cpp_provider.MODEL_LABEL}})
        if PROVIDER == "gemini":
            ready, model = gemini_ready()
            return self.send_json(200, {"ok": ready, "verified": ready, "provider": "gemini", "model": model, "freeTier": True, "ollama": {"ok": ready, "model": "Gemini · " + model}})
        if PROVIDER == "groq":
            return self.send_json(200, {"ollama": {"ok": groq_ready(), "model": "Groq cloud / " + os.environ.get("ELKA_GROQ_MODEL", "unconfigured")}, "provider": "groq"})
        try:
            installed = any(model.get("name") == MODEL for model in ollama("/api/tags").get("models", []))
        except (OSError, ValueError, TypeError, AttributeError):
            installed = False
        self.send_json(200, {"ollama": {"ok": installed, "model": MODEL}})

    def do_POST(self):
        if self.path != "/api/agent/chat":
            return self.send_json(404, {"error": "Unknown endpoint"})
        host = self.headers.get("Host", "")
        if not local_origin_allowed(host, self.headers.get("Origin"), self.server.server_port,
                                    PROVIDER, os.environ.get("ELKA_REVIEW_PROXY_ORIGIN", "")):
            return self.send_json(403, {"error": "Local showroom origin required"})
        if self.headers.get_content_type() != "application/json":
            return self.send_json(415, {"error": "Expected JSON"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BODY:
                return self.send_json(413, {"error": "Invalid request size"})
            body = json.loads(self.rfile.read(size))
            if not isinstance(body, dict):
                raise ValueError
            messages, tools = body.get("messages"), body.get("tools")
            if not isinstance(messages, list) or not 1 <= len(messages) <= 100:
                raise ValueError
            if not isinstance(tools, list) or len(tools) > 80:
                raise ValueError
            if any(not isinstance(message, dict) or message.get("role") not in {"system", "user", "assistant", "tool"}
                   or not isinstance(message.get("content"), str) for message in messages):
                raise ValueError
        except (ValueError, TypeError):
            return self.send_json(400, {"error": "Invalid assistant request"})

        if not self.slots.acquire(blocking=False):
            return self.send_json(429, {"error": "Showroom busy. Retry shortly."})
        try:
            if PROVIDER == "gemini":
                try:
                    result = gemini_chat(messages, tools)
                except GeminiError as err:
                    status = {"quota": 429, "timeout": 504, "not_configured": 503, "key_rejected": 503, "model_unavailable": 503}.get(err.code, 502)
                    return self.send_json(status, {"error": "Gemini is unavailable right now.", "code": err.code})
                return self.send_json(200, result)
            output = llama_cpp_provider.chat(messages, tools) if PROVIDER == "llama_cpp" else groq_chat(messages, tools) if PROVIDER == "groq" else ollama("/api/chat", {"model": MODEL, "messages": messages, "tools": tools, "stream": False})
            msg = output['message']
            if not isinstance(msg, dict) or not isinstance(msg.get('content'), str) or len(msg['content']) > 16000:
                raise ValueError
            calls = msg.get('tool_calls') or []
            if not isinstance(calls, list) or len(calls)>12 or not (calls or msg['content'].strip()):
                raise ValueError
            for call in calls:
                fn = call['function']
                if not isinstance(fn['name'], str) or not isinstance(fn['arguments'], (str, dict)):
                    raise ValueError
            output = {"message": {"role":"assistant", "content":msg['content'], "tool_calls": calls}}
        except HTTPError as err:
            return self.send_json(429 if err.code == 429 else 502, {"error": "Provider unavailable. Retry shortly."})
        except (OSError, ValueError, KeyError, IndexError, TypeError, AttributeError):
            return self.send_json(502, {"error": "The configured AI provider is unavailable"})
        finally:
            self.slots.release()
        self.send_json(200, output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Showroom) as server:
        print(f"ELKA showroom at http://127.0.0.1:{args.port}/ using {MODEL}", flush=True)
        server.serve_forever()
