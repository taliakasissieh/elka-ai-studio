"""Server-only AI providers for the showroom relay: Ollama (default, in server.py), Groq and Google Gemini.
Keys are read from environment variables only and never sent to the browser."""
import json
import os
from urllib.request import Request, urlopen


def groq_chat(messages, tools):
    key = os.environ.get('ELKA_GROQ_API_KEY')
    model = os.environ.get('ELKA_GROQ_MODEL')
    if not key or not model:
        raise ValueError('Cloud provider not configured')
    converted = []
    pending = []
    for m in messages:
        role = m['role']
        item = {'role': role, 'content': m['content']}
        if role == 'assistant':
            pending = []
            for c in m.get('tool_calls') or []:
                fn = c['function']
                ident = c.get('id') or 'call_%d_%d' % (len(converted), len(pending))
                args = fn.get('arguments', {})
                pending.append((fn['name'], ident))
                item.setdefault('tool_calls', []).append({'id': ident, 'type': 'function', 'function': {'name': fn['name'], 'arguments': args if isinstance(args, str) else json.dumps(args)}})
        elif role == 'tool':
            if not pending or pending[0][0] != m.get('tool_name'):
                raise ValueError('Unmatched tool response')
            item['tool_call_id'] = pending.pop(0)[1]
        converted.append(item)
    payload = {'model': model, 'messages': converted, 'stream': False}
    if tools:
        payload['tools'] = tools
    req = Request('https://api.groq.com/openai/v1/chat/completions', json.dumps(payload).encode(), {'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    with urlopen(req, timeout=90) as response:
        result = json.load(response)['choices'][0]['message']
    return {'message': {'role': 'assistant', 'content': result.get('content') or '', 'tool_calls': result.get('tool_calls') or []}}


def groq_ready():
    key = os.environ.get('ELKA_GROQ_API_KEY')
    model = os.environ.get('ELKA_GROQ_MODEL')
    if not key or not model:
        return False
    req = Request('https://api.groq.com/openai/v1/models', headers={'Authorization': 'Bearer ' + key})
    try:
        with urlopen(req, timeout=5) as response:
            return any(row['id'] == model for row in json.load(response)['data'])
    except (OSError, KeyError, TypeError, ValueError):
        return False


# Google Gemini lives with the Windows showroom server so both relays share one implementation.
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "windows" / "server"))
from gemini_provider import GeminiError, gemini_chat, gemini_ready, redact, to_gemini, from_gemini  # noqa: E402,F401
