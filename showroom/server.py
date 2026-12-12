"""Serve ELKA and relay its local AI calls to a loopback Ollama installation."""
import argparse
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
    from .providers import groq_chat
except ImportError:
    from providers import groq_chat


def ollama(path, data=None):
    body = None if data is None else json.dumps(data).encode()
    request = Request(OLLAMA + path, body, {"Content-Type": "application/json"})
    with urlopen(request, timeout=90 if body else 3) as response:
        return json.load(response)


class Showroom(SimpleHTTPRequestHandler):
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
        if self.path != "/api/health":
            return super().do_GET()
        if PROVIDER == "groq":
            configured = bool(os.environ.get("ELKA_GROQ_API_KEY") and os.environ.get("ELKA_GROQ_MODEL"))
            return self.send_json(200, {"ollama": {"ok": configured, "model": "Groq cloud / " + os.environ.get("ELKA_GROQ_MODEL", "unconfigured")}, "provider": "groq", "configured_only": True})
        try:
            installed = any(model.get("name") == MODEL for model in ollama("/api/tags").get("models", []))
        except (URLError, ValueError, TimeoutError):
            installed = False
        self.send_json(200, {"ollama": {"ok": installed, "model": MODEL}})

    def do_POST(self):
        if self.path != "/api/agent/chat":
            return self.send_json(404, {"error": "Unknown endpoint"})
        host = self.headers.get("Host", "")
        if host not in {f"{name}:{self.server.server_port}" for name in ("localhost", "127.0.0.1")} or (
            self.headers.get("Origin") not in {None, f"http://{host}"}
        ):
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

        try:
            output = groq_chat(messages, tools) if PROVIDER == "groq" else ollama("/api/chat", {"model": MODEL, "messages": messages, "tools": tools, "stream": False})
        except (URLError, ValueError, TimeoutError, KeyError, IndexError, TypeError):
            return self.send_json(502, {"error": "The configured AI provider is unavailable"})
        self.send_json(200, output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Showroom) as server:
        print(f"ELKA showroom at http://127.0.0.1:{args.port}/ using {MODEL}", flush=True)
        server.serve_forever()
