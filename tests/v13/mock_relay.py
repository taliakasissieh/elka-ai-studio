"""A stand-in for the Gemini relay, served through Playwright request interception.
Nothing here calls Google: every model reply is scripted by the test. Used to check the studio's side of the
contract (validation, transactions, confirmation, undo, labels, fallbacks, voice) — not Gemini's intelligence."""
import json
import time

RELAY = 'https://relay.elka.test'
ORIGIN = 'http://127.0.0.1:8765'
MODEL = 'gemini-3.5-flash-lite'
INIT = """
localStorage.setItem('elka.ai13.relay', '%s');
%s
""" % (RELAY, '%s')


def init_script(consent=True):
    return "sessionStorage.setItem('elka.ai13.session-access', " + json.dumps(json.dumps({"relay": RELAY, "code": "fixture-code"})) + ");\n" + INIT % ("sessionStorage.setItem('elka.ai13.consent','yes');" if consent else '')


def context(body):
    """The project context the studio sent in the system message."""
    sysmsg = body['messages'][0]['content']
    # V15 puts the accepted project at the end of the system message.
    # Older builds include a following instruction; raw_decode handles both.
    for marker in ('Current accepted project: ', 'Current project: '):
        offset = sysmsg.rfind(marker)
        if offset >= 0:
            try:
                value, _ = json.JSONDecoder().raw_decode(sysmsg[offset+len(marker):].lstrip())
                if isinstance(value, dict):
                    return value
            except ValueError:
                pass
    return {}


class Relay:
    def __init__(self):
        self.queue = []
        self.requests = []
        self.health_status = 200
        self.health = {'ok': True, 'provider': 'gemini', 'model': MODEL, 'verified': True, 'freeTier': True, 'ollama': {'ok': True, 'model': 'Gemini · ' + MODEL}}
        self.fail = None  # (status, code) for every chat call while set
        self.health_calls = 0
        self.public = False
        self.sessions = 0
        self.expire_next_chat = False
        self.errors = []
        self.hold = False
        self.held = []

    def script(self, *items):
        self.queue.extend(items)

    def envelope(self, msg, item, body):
        response = {'message': msg, 'model': item.get('model', MODEL)}
        provider = item.get('provider')
        # Model the platform contract: genuine provider identity is required
        # on every successful round, including delayed simulated responses.
        if self.health.get('platform') and provider is None:
            pinned = body.get('providerRoute')
            if pinned and ':' in pinned:
                provider, model = pinned.split(':', 1)
                response['model'] = model
            else:
                provider = 'gemini'
        if provider is not None:
            response.update(provider=provider, providerRoute=provider + ':' + response['model'])
        return response

    def handle(self, route, request):
        cors = {'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Headers': 'Content-Type, X-ELKA-Access, X-ELKA-Session', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Content-Type': 'application/json', 'Vary': 'Origin'}
        url = request.url
        if request.method == 'OPTIONS':
            return route.fulfill(status=204, headers=cors, body='')
        if self.public:
            if 'x-elka-access' in request.headers:
                self.errors.append('Public browser sent a showroom code.')
            if url.endswith('/api/session'):
                self.sessions += 1
                return route.fulfill(status=200, headers=cors, json={'token': 'fixture-session', 'expiresAt': int(time.time() * 1000) + 1800000})
            if request.headers.get('x-elka-session') != 'fixture-session':
                return route.fulfill(status=401, headers=cors, json={'code': 'session'})
        if url.endswith('/api/health'):
            self.health_calls += 1
            return route.fulfill(status=self.health_status, headers=cors, body=json.dumps(self.health))
        if url.endswith('/api/agent/chat'):
            if self.expire_next_chat:
                self.expire_next_chat = False
                return route.fulfill(status=401, headers=cors, json={'code': 'session'})
            body = json.loads(request.post_data or '{}')
            self.requests.append(body)
            if self.hold:
                self.held.append((route, cors, body))
                return
            if self.fail:
                status, code = self.fail
                return route.fulfill(status=status, headers=cors, body=json.dumps({'error': 'scripted failure', 'code': code}))
            item = self.queue.pop(0) if self.queue else {'content': 'Scripted reply.'}
            if callable(item):
                try:
                    item = item(body)
                except Exception as e:  # a test script error must not hang the page
                    self.errors.append(repr(e))
                    item = {'content': 'Scripted handler failed: ' + repr(e)[:80]}
            if 'raw' in item:
                return route.fulfill(status=item.get('status', 200), headers=cors, body=item['raw'] if isinstance(item['raw'], str) else json.dumps(item['raw']))
            calls = [{'id': 'fc_%d_%d' % (len(self.requests), i), 'type': 'function', 'function': {'name': n, 'arguments': a}, 'thought_signature': 'sig-%d' % i} for i, (n, a) in enumerate(item.get('calls', []))]
            msg = {'role': 'assistant', 'content': item.get('content', ''), 'tool_calls': calls}
            response = self.envelope(msg, item, body)
            return route.fulfill(status=200, headers=cors, body=json.dumps(response))
        return route.fulfill(status=404, headers=cors, body='{}')

    def release(self):
        held, self.held, self.hold = self.held, [], False
        for route, cors, body in held:
            item = self.queue.pop(0) if self.queue else {'content': 'Scripted reply.'}
            msg = {'role': 'assistant', 'content': item.get('content', ''), 'tool_calls': []}
            route.fulfill(status=200, headers=cors, body=json.dumps(self.envelope(msg, item, body)))

    def tool_results(self, n=-1):
        """The tool results the studio sent back in request n."""
        return [m for m in self.requests[n]['messages'] if m['role'] == 'tool']
