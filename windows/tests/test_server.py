"""Server tests: standard library only. They start the server on a free port with a temporary database
and a fake Ollama, so they run anywhere (also on the showroom computer during install)."""
import http.client, json, os, shutil, sys, tempfile, threading, unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from server import elka_server as srv  # noqa: E402


class FakeOllama(BaseHTTPRequestHandler):
    calls = []

    def log_message(self, *a):
        pass

    def reply(self, obj):
        b = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path == '/api/tags':
            return self.reply({'models': [{'name': 'qwen3:8b'}]})
        self.send_error(404)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        FakeOllama.calls.append(body)
        last = body['messages'][-1]
        if last['role'] == 'user':
            return self.reply({'message': {'role': 'assistant', 'content': '', 'tool_calls': [{'function': {'name': 'get_estimate', 'arguments': {}}}]}})
        return self.reply({'message': {'role': 'assistant', 'content': 'Estimate ready: ' + last['content'][:40]}})


def start(handler_cls, *args):
    h = ThreadingHTTPServer(('127.0.0.1', 0), handler_cls)
    threading.Thread(target=h.serve_forever, daemon=True).start()
    return h


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp(prefix='elka-test-')
        cls.ollama = start(FakeOllama)
        cfg = srv.load_config(os.path.join(cls.tmp, 'none.json'))
        cfg['data_path'] = cls.tmp
        cfg['ollama']['url'] = 'http://127.0.0.1:%d' % cls.ollama.server_address[1]
        cls.app = srv.App(cfg)
        srv.add_user(cls.app.store, 'manager', 'Showroom2026', 'admin')
        srv.add_user(cls.app.store, 'sales1', 'Kitchens2026', 'staff')
        cls.httpd = start(srv.make_handler(cls.app))
        cls.port = cls.httpd.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown(); cls.ollama.shutdown()
        cls.httpd.server_close(); cls.ollama.server_close()
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def req(self, method, path, body=None, cookie=None, headers=None):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=10)
        h = {'Content-Type': 'application/json'}
        if cookie:
            h['Cookie'] = cookie
        h.update(headers or {})
        c.request(method, path, json.dumps(body) if body is not None else None, h)
        r = c.getresponse()
        raw = r.read()
        ck = r.getheader('Set-Cookie')
        c.close()
        try:
            data = json.loads(raw)
        except Exception:
            data = raw
        return r.status, data, ck, r

    def login(self, user='manager', pw='Showroom2026'):
        st, d, ck, _ = self.req('POST', '/api/auth/login', {'username': user, 'password': pw})
        self.assertEqual(st, 200, d)
        self.assertIn('HttpOnly', ck)
        self.assertIn('SameSite=Strict', ck)
        return ck.split(';')[0]

    def test_health_reports_model(self):
        st, d, _, _ = self.req('GET', '/api/health')
        self.assertEqual(st, 200)
        self.assertTrue(d['ok'])
        self.assertTrue(d['ollama']['ok'])
        self.assertEqual(d['ollama']['model'], 'qwen3:8b')
        self.assertNotEqual(d['connector']['status'], 'connected')  # never claimed without a verified run

    def test_static_and_traversal(self):
        st, body, _, r = self.req('GET', '/')
        self.assertEqual(st, 200)
        self.assertIn(b'ELKA', body)
        self.assertIn("frame-ancestors 'none'", r.getheader('Content-Security-Policy'))
        self.assertEqual(r.getheader('X-Content-Type-Options'), 'nosniff')
        st, _, _, _ = self.req('GET', '/js/env.js')
        self.assertEqual(st, 200)
        for bad in ('/../config.json', '/%2e%2e/config.json', '/..%2fserver/elka_server.py'):
            st, _, _, _ = self.req('GET', bad)
            self.assertIn(st, (403, 404), bad)

    def test_login_and_roles(self):
        st, _, _, _ = self.req('POST', '/api/auth/login', {'username': 'manager', 'password': 'wrong-password1'})
        self.assertEqual(st, 401)
        ck = self.login()
        st, d, _, _ = self.req('GET', '/api/auth/me', cookie=ck)
        self.assertEqual(d['user']['role'], 'admin')
        st, d, _, _ = self.req('GET', '/api/audit', cookie=ck)
        self.assertEqual(st, 200)
        self.assertTrue(any(a['action'] == 'login' for a in d['audit']))
        staff = self.login('sales1', 'Kitchens2026')
        st, _, _, _ = self.req('GET', '/api/audit', cookie=staff)
        self.assertEqual(st, 403)
        st, _, _, _ = self.req('POST', '/api/users', {'username': 'x1', 'password': 'Abcdefgh12'}, cookie=staff)
        self.assertEqual(st, 403)
        self.req('POST', '/api/auth/logout', cookie=staff)
        st, _, _, _ = self.req('GET', '/api/auth/me', cookie=staff)
        self.assertEqual(st, 401)

    def test_rate_limit(self):
        srv.add_user(self.app.store, 'locktest', 'Lockout2026x', 'staff')
        for _ in range(5):
            self.req('POST', '/api/auth/login', {'username': 'locktest', 'password': 'nope-nope-1'})
        st, _, _, _ = self.req('POST', '/api/auth/login', {'username': 'locktest', 'password': 'Lockout2026x'})
        self.assertEqual(st, 429)

    def test_weak_password_refused(self):
        with self.assertRaises(ValueError):
            srv.add_user(self.app.store, 'weakling', 'short1', 'staff')

    def test_settings_need_staff(self):
        st, _, _, _ = self.req('PUT', '/api/settings', {'data': {'company': {'name': 'X'}}})
        self.assertEqual(st, 401)
        ck = self.login()
        st, _, _, _ = self.req('PUT', '/api/settings', {'data': {'company': {'name': 'ELKA'}, 'products': [{'id': 'A1', 'ref2020': 'R-1', 'price': 10}]}}, cookie=ck)
        self.assertEqual(st, 200)
        st, d, _, _ = self.req('GET', '/api/settings')
        self.assertEqual(d['data']['company']['name'], 'ELKA')

    def test_records_are_scoped_to_session(self):
        rec = {'id': 'Q-1', 'kind': 'quote', 'status': 'draft', 'session': 'S-AAA', 'customerName': 'Demo customer'}
        self.assertEqual(self.req('PUT', '/api/records/Q-1', rec)[0], 200)
        st, d, _, _ = self.req('GET', '/api/records?session=S-AAA')
        self.assertEqual([r['id'] for r in d['records']], ['Q-1'])
        st, d, _, _ = self.req('GET', '/api/records?session=S-BBB')
        self.assertEqual(d['records'], [])
        self.assertEqual(self.req('GET', '/api/records')[0], 400)
        # another session may not overwrite it, and a customer may never approve
        self.assertEqual(self.req('PUT', '/api/records/Q-1', dict(rec, session='S-BBB'))[0], 403)
        self.assertEqual(self.req('PUT', '/api/records/Q-1', dict(rec, status='approved'))[0], 403)
        self.assertEqual(self.req('DELETE', '/api/records/Q-1?session=S-BBB')[0], 200)  # no-op for the wrong session
        ck = self.login()
        st, d, _, _ = self.req('GET', '/api/records', cookie=ck)
        self.assertIn('Q-1', [r['id'] for r in d['records']])
        self.assertEqual(self.req('PUT', '/api/records/Q-1', dict(rec, status='approved', approvedBy='manager'), cookie=ck)[0], 200)
        self.assertEqual(self.req('PUT', '/api/records/bad%20id', rec)[0], 400)
        self.assertEqual(self.req('DELETE', '/api/records/Q-1', cookie=ck)[0], 200)

    def test_cross_origin_writes_refused(self):
        st, _, _, _ = self.req('POST', '/api/auth/login', {'username': 'manager', 'password': 'Showroom2026'}, headers={'Origin': 'http://evil.example'})
        self.assertEqual(st, 403)

    def test_agent_relay_with_tool_round_trip(self):
        tools = [{'type': 'function', 'function': {'name': 'get_estimate', 'description': 'x', 'parameters': {'type': 'object', 'properties': {}}}}]
        msgs = [{'role': 'system', 'content': 'You are ELKA.'}, {'role': 'user', 'content': 'How much?'}]
        st, d, _, _ = self.req('POST', '/api/agent/chat', {'messages': msgs, 'tools': tools})
        self.assertEqual(st, 200)
        self.assertEqual(d['message']['tool_calls'][0]['function']['name'], 'get_estimate')
        msgs += [d['message'], {'role': 'tool', 'tool_name': 'get_estimate', 'content': '{"total":4200}'}]
        st, d, _, _ = self.req('POST', '/api/agent/chat', {'messages': msgs, 'tools': tools})
        self.assertIn('Estimate ready', d['message']['content'])
        sent = FakeOllama.calls[-1]
        self.assertEqual(sent['model'], 'qwen3:8b')
        self.assertFalse(sent['stream'])
        self.assertEqual(sent['messages'][-1]['tool_name'], 'get_estimate')
        self.assertEqual(self.req('POST', '/api/agent/chat', {'messages': [{'role': 'hacker', 'content': 'x'}]})[0], 400)

    def test_connector_endpoints_need_staff(self):
        spec = {'project': {'ref': 'ELKA-T1'}, 'room': {'lengthCm': 400, 'widthCm': 300}, 'cabinetSchedule': [{'type': 'base', 'level': 'base', 'widthCm': 60, 'depthCm': 58, 'xCm': 0, 'yCm': 0}]}
        self.assertEqual(self.req('POST', '/api/connector/dxf', spec)[0], 401)
        ck = self.login()
        st, body, _, r = self.req('POST', '/api/connector/dxf', spec, cookie=ck)
        self.assertEqual(st, 200)
        self.assertIn(b'ELKA_BASE', body)
        st, body, _, _ = self.req('POST', '/api/connector/instructions', spec, cookie=ck)
        self.assertIn(b'ELKA-T1', body)
        self.assertEqual(self.req('POST', '/api/connector/estop', {}, cookie=ck)[0], 200)
        self.assertTrue(os.path.exists(os.path.join(self.tmp, 'connector', 'STOP')))


    def raw(self, method, path, data, ctype='image/jpeg', cookie=None):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=10)
        h = {'Content-Type': ctype}
        if cookie:
            h['Cookie'] = cookie
        c.request(method, path, data, h)
        r = c.getresponse()
        out = (r.status, r.read(), dict(r.getheaders()))
        c.close()
        return out

    def test_media_upload_approval_and_types(self):
        jpg = b'\xff\xd8\xff\xe0' + b'0' * 2000
        st, _, _ = self.raw('PUT', '/api/media/test-photo-0001', jpg)
        self.assertEqual(st, 401)                       # customers cannot upload
        ck = self.login()
        st, _, _ = self.raw('PUT', '/api/media/test-photo-0001', b'<svg onload=alert(1)>', 'image/svg+xml', ck)
        self.assertEqual(st, 415)                       # only real photographs
        st, body, _ = self.raw('PUT', '/api/media/test-photo-0001', jpg, cookie=ck)
        self.assertEqual(st, 201)
        st, _, _ = self.raw('PUT', '/api/media/test-photo-0001', jpg, cookie=ck)
        self.assertEqual(st, 409)                       # never silently overwritten
        st, _, _ = self.raw('GET', '/api/media/test-photo-0001', None)
        self.assertEqual(st, 404)                       # not public before approval
        st, data, _ = self.raw('GET', '/api/media/test-photo-0001', None, cookie=ck)
        self.assertEqual((st, data), (200, jpg))        # staff can preview
        st, _, _, _ = self.req('POST', '/api/media/test-photo-0001/approve', {'approved': True}, cookie=ck)
        self.assertEqual(st, 200)
        st, data, hd = self.raw('GET', '/api/media/test-photo-0001', None)
        self.assertEqual(st, 200)
        self.assertIn('immutable', hd.get('Cache-Control', ''))
        st, _, _ = self.raw('PUT', '/api/media/../../etc', jpg, cookie=ck)
        self.assertIn(st, (400, 404))
        st, _, _, _ = self.req('DELETE', '/api/media/test-photo-0001', cookie=ck)
        self.assertEqual(st, 200)
        st, _, _ = self.raw('GET', '/api/media/test-photo-0001', None, cookie=ck)
        self.assertEqual(st, 404)

    def test_work_orders_and_staff_approvals(self):
        wo = {'id': 'WO-ELKA-T2-abc123', 'kind': 'workorder', 'session': 'sess-wo', 'status': 'released', 'rev': 'abc123'}
        st, _, _, _ = self.req('PUT', '/api/records/WO-ELKA-T2-abc123', wo)
        self.assertEqual(st, 403)                                   # customers cannot create work orders
        d = {'id': 'd-P1', 'kind': 'design', 'session': 'sess-wo', 'status': 'saved', 'project': {'approvals': [{'stage': 'customer', 'rev': 'r1', 'by': 'Customer'}]}}
        st, _, _, _ = self.req('PUT', '/api/records/d-P1', d)
        self.assertEqual(st, 200)                                   # the customer's own approval is fine
        forged = json.loads(json.dumps(d)); forged['project']['approvals'].append({'stage': 'technical', 'rev': 'r1', 'by': 'me'})
        st, _, _, _ = self.req('PUT', '/api/records/d-P1', forged)
        self.assertEqual(st, 403)                                   # a browser cannot forge a staff approval
        ck = self.login()
        st, _, _, _ = self.req('PUT', '/api/records/d-P1', forged, cookie=ck)
        self.assertEqual(st, 200)                                   # staff can
        st, _, _, _ = self.req('PUT', '/api/records/d-P1', forged)
        self.assertEqual(st, 200)                                   # unchanged staff approvals can be carried over
        st, _, _, _ = self.req('PUT', '/api/records/WO-ELKA-T2-abc123', wo, cookie=ck)
        self.assertEqual(st, 200)

    def test_blender_render_endpoint(self):
        """Plumbing only: a stand-in executable plays Blender. Real Blender renders are not tested here."""
        scene = {'schema': 'elka-blender/1', 'ref': 'ELKA-T1', 'rev': 'abc123', 'room': [5, 4, 2.7],
                 'boxes': [{'id': 'C01-SL', 'm': 'carcass', 'c': [0.1, -0.3, 0.46], 's': [0.018, 0.56, 0.72]}],
                 'tex': {'front': 'walnut', 'top': 'quartz'}, 'colours': {'front': '#5b3a24', 'top': '#e8e2d6'}}
        st, _, _, _ = self.req('POST', '/api/render/blender', {'scene': scene})
        self.assertEqual(st, 401)                                   # staff only
        ck = self.login()
        st, _, _, _ = self.req('POST', '/api/render/blender', {'scene': scene}, cookie=ck)
        self.assertEqual(st, 404)                                   # not configured
        if os.name == 'nt':
            self.skipTest('stand-in executable is POSIX only')
        fake = os.path.join(self.tmp, 'fake-blender')
        with open(fake, 'w') as f:
            f.write('#!/usr/bin/env python3\nimport sys,json\na=sys.argv;i=a.index("--");sp,out=a[i+1],a[i+2]\n'
                    'assert a[a.index("-P")+1].endswith("blender_scene.py")\nd=json.load(open(sp));assert d["boxes"][0]["id"]=="C01-SL"\n'
                    'open(out,"wb").write(b"\\x89PNG\\r\\n\\x1a\\n"+b"0"*64)\n')
        os.chmod(fake, 0o755)
        self.app.cfg['blender']['exe'] = fake
        try:
            for bad in ({'schema': 'x'}, dict(scene, boxes=[{'id': 'a;import os', 'm': 'carcass', 'c': [0, 0, 0], 's': [1, 1, 1]}]),
                        dict(scene, tex={'front': '../../x', 'top': ''}), dict(scene, colours={'front': 'red', 'top': '#ffffff'}),
                        dict(scene, room=[5, 4, float('1e9')])):
                st, _, _, _ = self.req('POST', '/api/render/blender', {'scene': bad}, cookie=ck)
                self.assertEqual(st, 400)
            st, body, _, _ = self.req('POST', '/api/render/blender', {'scene': scene}, cookie=ck)
            self.assertEqual(st, 200, body)
            self.assertTrue(body['image'].startswith('data:image/png;base64,'))
        finally:
            self.app.cfg['blender']['exe'] = ''


class OllamaDownTest(unittest.TestCase):
    def test_status_when_ollama_missing(self):
        tmp = tempfile.mkdtemp(prefix='elka-test-')
        try:
            cfg = srv.load_config(os.path.join(tmp, 'none.json'))
            cfg['data_path'] = tmp
            cfg['ollama']['url'] = 'http://127.0.0.1:9'  # nothing listens there
            st = srv.App(cfg).ollama_status()
            self.assertFalse(st['ok'])
            self.assertIn('not reachable', st['reason'])
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_backup(self):
        tmp = tempfile.mkdtemp(prefix='elka-test-')
        try:
            cfg = srv.load_config(os.path.join(tmp, 'none.json'))
            cfg['data_path'] = tmp
            srv.Store(os.path.join(tmp, 'elka.sqlite'))
            old = srv.ROOT
            srv.ROOT = tmp
            try:
                dst = srv.backup(cfg)
            finally:
                srv.ROOT = old
            self.assertTrue(dst and os.path.getsize(dst) > 0)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    unittest.main()
