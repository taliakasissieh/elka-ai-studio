"""Google Gemini provider for the ELKA showroom relays (Windows server and showroom/server.py).
The key is read from the GEMINI_API_KEY environment variable only. It is never logged, returned or sent to the browser.
Mirrors relay/gemini-worker/worker.js, the public Cloudflare relay."""
import json
import os
import re
from urllib.error import HTTPError
from urllib.request import Request, urlopen

GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta/models/'
GEMINI_DEFAULT = 'gemini-3.5-flash-lite'
GEMINI_FALLBACKS = 'gemini-3.1-flash-lite'
_EMAIL = re.compile(r'[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}', re.I)
_PHONE = re.compile(r'(?:\+|00)?\d[\d\s().-]{7,}\d')
_SCHEMA_KEYS = {'type', 'description', 'enum', 'properties', 'required', 'items', 'nullable', 'format', 'minimum', 'maximum'}


class GeminiError(Exception):
    def __init__(self, code):
        super().__init__(code)
        self.code = code


def redact(text):
    text = _EMAIL.sub('[email removed]', str(text))
    return _PHONE.sub(lambda m: '[number removed]' if len(re.sub(r'\D', '', m.group(0))) >= 9 else m.group(0), text)


def _deep_redact(value):
    if isinstance(value, str):
        return redact(value)
    if isinstance(value, list):
        return [_deep_redact(v) for v in value]
    if isinstance(value, dict):
        return {k: _deep_redact(v) for k, v in value.items()}
    return value


def _schema(s):
    if not isinstance(s, dict):
        return {'type': 'string'}
    out = {k: v for k, v in s.items() if k in _SCHEMA_KEYS}
    if 'enum' in out and not all(isinstance(x, str) for x in out['enum']):
        out['description'] = (out.get('description', '') + ' Allowed values: ' + ', '.join(str(x) for x in out['enum']) + '.').strip()
        del out['enum']
    if out.get('type') == 'object':
        props = {k: _schema(v) for k, v in (out.get('properties') or {}).items()}
        props = {k: v for k, v in props.items() if v is not None}
        if not props:
            return None
        out['properties'] = props
        if isinstance(out.get('required'), list):
            out['required'] = [k for k in out['required'] if k in props]
    if out.get('type') == 'array':
        out['items'] = _schema(out.get('items')) or {'type': 'string'}
    return out


def _args(a):
    if isinstance(a, dict):
        return a
    try:
        v = json.loads(a or '{}')
        return v if isinstance(v, dict) else {}
    except (TypeError, ValueError):
        return {}


def _result(text):
    try:
        v = _deep_redact(json.loads(text))
        return v if isinstance(v, dict) else {'result': v}
    except (TypeError, ValueError):
        return {'result': redact(str(text)[:24000])}


def to_gemini(messages):
    system, contents, pending = [], [], []
    for m in messages:
        role, content = m['role'], m.get('content') or ''
        if role == 'system':
            system.append(redact(content))
        elif role == 'user':
            if content.strip():
                if contents and contents[-1]['role'] == 'user' and all('text' in p for p in contents[-1]['parts']):
                    contents[-1]['parts'].append({'text': redact(content)})
                else:
                    contents.append({'role': 'user', 'parts': [{'text': redact(content)}]})
        elif role == 'assistant':
            parts = [{'text': redact(content)}] if content.strip() else []
            pending = []
            for c in m.get('tool_calls') or []:
                fc = {'name': c['function']['name'], 'args': _args(c['function'].get('arguments'))}
                if isinstance(c.get('id'), str) and c['id'] and not c['id'].startswith('elka_'):
                    fc['id'] = c['id']
                part = {'functionCall': fc}
                if isinstance(c.get('thought_signature'), str):
                    part['thoughtSignature'] = c['thought_signature']
                parts.append(part)
                pending.append(fc)
            if not parts:
                continue
            if not contents:
                if content.strip():
                    system.append('The app already said to the customer: ' + redact(content))
                continue
            if not pending and contents[-1]['role'] == 'model' and all('text' in p for p in contents[-1]['parts']):
                contents[-1]['parts'].extend(parts)
            else:
                contents.append({'role': 'model', 'parts': parts})
        elif role == 'tool':
            if not pending or (m.get('tool_name') and m['tool_name'] != pending[0]['name']):
                raise ValueError('Unmatched tool response')
            call = pending.pop(0)
            fr = {'name': call['name'], 'response': _result(content)}
            if 'id' in call:
                fr['id'] = call['id']
            last = contents[-1] if contents else None
            if last and last['role'] == 'user' and all('functionResponse' in p for p in last['parts']):
                last['parts'].append({'functionResponse': fr})
            else:
                contents.append({'role': 'user', 'parts': [{'functionResponse': fr}]})
    if not contents or contents[0]['role'] != 'user':
        raise ValueError('No customer message')
    return '\n\n'.join(system), contents


def from_gemini(data, names):
    try:
        parts = data['candidates'][0]['content']['parts']
    except (KeyError, IndexError, TypeError):
        raise GeminiError('blocked' if isinstance(data, dict) and data.get('promptFeedback', {}).get('blockReason') else 'invalid_response')
    content, calls = '', []
    for i, p in enumerate(parts):
        if not isinstance(p, dict) or p.get('thought'):
            continue
        if isinstance(p.get('text'), str):
            content += p['text']
        fc = p.get('functionCall')
        if fc is not None:
            if not isinstance(fc, dict) or fc.get('name') not in names or not isinstance(fc.get('args', {}), dict):
                raise GeminiError('invalid_response')
            call = {'id': fc.get('id') or 'elka_%d' % i, 'type': 'function', 'function': {'name': fc['name'], 'arguments': fc.get('args') or {}}}
            if isinstance(p.get('thoughtSignature'), str):
                call['thought_signature'] = p['thoughtSignature']
            calls.append(call)
    if len(content) > 16000 or len(calls) > 12 or not (calls or content.strip()):
        raise GeminiError('invalid_response')
    return {'role': 'assistant', 'content': content, 'tool_calls': calls}


def _gemini_models():
    first = os.environ.get('ELKA_GEMINI_MODEL') or GEMINI_DEFAULT
    rest = [m.strip() for m in (os.environ.get('ELKA_GEMINI_FALLBACK_MODELS') or GEMINI_FALLBACKS).split(',') if m.strip()]
    out = []
    for m in [first] + rest:
        if m not in out:
            out.append(m)
    return out[:4]


def gemini_chat(messages, tools):
    key = os.environ.get('GEMINI_API_KEY')
    if not key:
        raise GeminiError('not_configured')
    names = {t['function']['name'] for t in tools}
    system, contents = to_gemini(messages)
    payload = {'contents': contents, 'generationConfig': {'maxOutputTokens': 1200, 'candidateCount': 1}}
    if system:
        payload['systemInstruction'] = {'parts': [{'text': system}]}
    if tools:
        decl = []
        for t in tools:
            f = t['function']
            d = {'name': f['name'], 'description': str(f.get('description') or '')[:1500]}
            p = _schema(f.get('parameters'))
            if p:
                d['parameters'] = p
            decl.append(d)
        payload['tools'] = [{'functionDeclarations': decl}]
        payload['toolConfig'] = {'functionCallingConfig': {'mode': 'AUTO'}}
    last = 'provider_unavailable'
    for model in _gemini_models():
        req = Request(GEMINI_API + model + ':generateContent', json.dumps(payload).encode(), {'x-goog-api-key': key, 'Content-Type': 'application/json'})
        try:
            with urlopen(req, timeout=45) as response:
                data = json.load(response)
            return {'message': from_gemini(data, names), 'model': model}
        except HTTPError as err:
            last = {429: 'quota', 404: 'model_unavailable', 400: 'provider_rejected', 401: 'key_rejected', 403: 'key_rejected'}.get(err.code, 'provider_unavailable')
            if err.code not in (429, 404, 500, 502, 503, 504):
                break
        except (OSError, ValueError):
            last = 'provider_unavailable'
    raise GeminiError(last)


def gemini_ready():
    key = os.environ.get('GEMINI_API_KEY')
    model = _gemini_models()[0]
    if not key:
        return False, model
    try:
        with urlopen(Request(GEMINI_API + model, headers={'x-goog-api-key': key}), timeout=8) as response:
            return response.status == 200, model
    except (OSError, ValueError):
        return False, model
