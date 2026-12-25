"""Opt-in experimental local inference for private review; never a public cloud provider.

The endpoint is fixed to loopback. Browser tool calls are proposals only and still
pass through ELKA's existing transaction/engineering checks. No model weights,
credentials or prompts are stored in this repository by this adapter.
"""
import json
import os
from urllib.request import Request, HTTPRedirectHandler, build_opener

BASE = 'http://127.0.0.1:19331/v1'
MODEL = 'elka-local-review'
MODEL_LABEL = 'Local Qwen 2.5 0.5B (experimental)'
# Small models cannot safely use the full showroom action inventory. Enable
# only bounded review tools; the browser remains the authoritative validator.
REVIEW_TOOLS = {'get_project_summary', 'recommend_materials', 'validate_design',
                'configure_furniture', 'set_piece_finish', 'plan_kitchen_layout'}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def request(path, data=None, timeout=60):
    token = os.environ.get('ELKA_LLAMA_CPP_REVIEW_TOKEN', '')
    if len(token) < 32:
        raise ValueError('Private local review token not configured')
    body = None if data is None else json.dumps(data).encode()
    req = Request(BASE + path, body, {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token})
    with build_opener(NoRedirect()).open(req, timeout=timeout) as response:
        return json.load(response)


def ready():
    try:
        return any(model.get('id') == MODEL for model in request('/models', timeout=3).get('data', []))
    except (OSError, ValueError, TypeError, AttributeError):
        return False


def convert(messages):
    result, pending = [], []
    for message in messages:
        role = message['role']
        content = message['content']
        item = {'role': role, 'content': content}
        if pending and role != 'tool':
            raise ValueError('Unmatched tool response')
        if role == 'assistant' and message.get('tool_calls'):
            item['tool_calls'] = []
            for index, call in enumerate(message['tool_calls']):
                fn = call['function']
                cid = call.get('id') or f'local_{len(result)}_{index}'
                args = fn.get('arguments', {})
                args = json.loads(args) if isinstance(args, str) else args
                if not isinstance(args, dict) or not isinstance(cid, str) or call.get('thought_signature'):
                    raise ValueError('Invalid local tool call')
                pending.append((fn['name'], cid))
                item['tool_calls'].append({'id': cid, 'type': 'function', 'function': {'name': fn['name'], 'arguments': json.dumps(args)}})
        if role == 'tool':
            if not pending:
                raise ValueError('Unmatched tool response')
            name, cid = pending.pop(0)
            if message.get('tool_name', name) != name or message.get('tool_call_id', cid) != cid:
                raise ValueError('Unmatched tool response')
            item['tool_call_id'] = cid
        result.append(item)
    if pending:
        raise ValueError('Incomplete tool round')
    return result


def usable_schema(value):
    # A schema with no permissible enum values cannot be passed to llama.cpp's
    # grammar compiler. Omit that tool entirely, rather than loosening validation.
    if isinstance(value, dict):
        return not ('enum' in value and (not isinstance(value['enum'], list) or not value['enum'])) and all(usable_schema(v) for v in value.values())
    if isinstance(value, list):
        return all(usable_schema(v) for v in value)
    return True


def chat(messages, tools):
    converted = convert(messages)
    tools = [tool for tool in tools if tool.get('function', {}).get('name') in REVIEW_TOOLS and usable_schema(tool)]
    payload = {'model': MODEL, 'messages': converted, 'stream': False, 'max_tokens': 384, 'temperature': 0}
    if tools:
        payload['tools'] = tools
        payload['parallel_tool_calls'] = False
    raw = request('/chat/completions', payload, timeout=85)['choices'][0]['message']
    text = raw.get('content') or ''
    calls = raw.get('tool_calls') or []
    if not isinstance(text, str) or len(text) > 16000 or not isinstance(calls, list) or len(calls) > 12 or not (text.strip() or calls):
        raise ValueError('Invalid local model response')
    allowed = {tool['function']['name'] for tool in tools}
    seen = set()
    for call in calls:
        fn = call['function']
        cid = call.get('id')
        args = fn.get('arguments', {})
        args = json.loads(args) if isinstance(args, str) else args
        if fn.get('name') not in allowed or not isinstance(args, dict) or not isinstance(cid, str) or not cid or cid in seen:
            raise ValueError('Invalid local tool proposal')
        seen.add(cid)
        fn['arguments'] = args
    return {'message': {'role': 'assistant', 'content': text, 'tool_calls': calls}}
