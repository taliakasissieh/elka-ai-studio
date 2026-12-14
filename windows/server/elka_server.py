#!/usr/bin/env python3
"""ELKA AI - local showroom server.

Python 3.10+ standard library only (no paid or third-party packages).
- Serves the ELKA AI web app from ../web
- SQLite storage for customer records and settings (data/elka.sqlite)
- Staff accounts: PBKDF2-SHA256 salted password hashes, admin/staff roles,
  HttpOnly session cookies, login rate limiting, audit log
- Relays the consultant to a local Ollama model (http://127.0.0.1:11434); tools run in the page
- 2020 Design connector endpoints (status, DXF export, designer instructions, emergency stop)

Usage:
  py server\\elka_server.py --init          create the database and the first admin account
  py server\\elka_server.py                 start the server (default http://127.0.0.1:8787)
  py server\\elka_server.py --add-user      add a staff account
  py server\\elka_server.py --backup        copy the database to backups\\
"""
import argparse, base64, contextlib, getpass, hashlib, hmac, json, math, mimetypes, os, re, secrets, shutil, sqlite3, subprocess, sys, tempfile, threading, time
import urllib.error, urllib.request
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gemini_provider import GeminiError, gemini_chat, gemini_ready  # noqa: E402  (Google Gemini, free tier, key from GEMINI_API_KEY)


def gemini_on():
    return os.environ.get('ELKA_AI_PROVIDER', '').lower() == 'gemini'

VERSION = '9.0.0'
DEFAULT_CONFIG = {
    'host': '127.0.0.1', 'port': 8787, 'data_dir': 'data', 'web_dir': 'web',
    'session_hours': 8, 'max_body_mb': 4,
    'ollama': {'url': 'http://127.0.0.1:11434', 'model': 'qwen3:8b', 'temperature': 0.3, 'num_ctx': 8192, 'timeout_s': 120, 'think': None},
    'connector': {'enabled': True, 'design_exe': '', 'verified': False, 'design_major': '13', 'design_version': '', 'design_build': '', 'licence_checked': False},
    'voice': {'stt': '', 'whisper_model': 'small', 'whisper_device': 'cpu', 'whisper_compute': 'int8', 'whisper_cpp_exe': '', 'whisper_cpp_model': '',
              'piper_exe': '', 'piper_voices': {}, 'max_audio_mb': 8},
    'blender': {'exe': '', 'samples': 128, 'timeout_s': 900},
}
KINDS = {'design', 'quote', 'lead', 'request', 'workorder'}
STAFF_STAGES = {'site', 'technical', 'mfgspec', 'released'}


def staff_approvals(rec):
    """Approval stages only ELKA staff may give, as stored inside a saved design."""
    ap = ((rec or {}).get('project') or {}).get('approvals') or []
    return sorted((json.dumps(a, sort_keys=True) for a in ap if isinstance(a, dict) and a.get('stage') in STAFF_STAGES))
ID_RX = re.compile(r'^[A-Za-z0-9._-]{1,80}$')
PBKDF2_ITER = 260000


def load_config(path=None):
    path = path or os.path.join(ROOT, 'config.json')
    cfg = json.loads(json.dumps(DEFAULT_CONFIG))
    if os.path.exists(path):
        with open(path, encoding='utf-8') as f:
            user = json.load(f)
        for k, v in user.items():
            if isinstance(v, dict) and isinstance(cfg.get(k), dict):
                cfg[k].update(v)
            else:
                cfg[k] = v
    cfg['data_path'] = os.path.join(ROOT, cfg['data_dir']) if not os.path.isabs(cfg['data_dir']) else cfg['data_dir']
    cfg['web_path'] = os.path.join(ROOT, cfg['web_dir']) if not os.path.isabs(cfg['web_dir']) else cfg['web_dir']
    return cfg


SCHEMA = """
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','staff')), active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY, ctype TEXT NOT NULL, bytes INTEGER NOT NULL, approved INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, kind TEXT NOT NULL, status TEXT, session TEXT, customer_name TEXT,
  data TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_records_session ON records(session);
CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id = 1), data TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, user TEXT, action TEXT NOT NULL, detail TEXT);
CREATE TABLE IF NOT EXISTS login_attempts(key TEXT NOT NULL, at INTEGER NOT NULL);
"""


class Store:
    def __init__(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        self.path = path
        self.lock = threading.Lock()
        with self.conn() as c:
            c.executescript(SCHEMA)

    @contextlib.contextmanager
    def conn(self):
        c = sqlite3.connect(self.path, timeout=10)
        c.row_factory = sqlite3.Row
        c.execute('PRAGMA journal_mode=WAL')
        c.execute('PRAGMA foreign_keys=ON')
        try:
            with c:  # commit on success, roll back on error
                yield c
        finally:
            c.close()

    def audit(self, user, action, detail=''):
        with self.lock, self.conn() as c:
            c.execute('INSERT INTO audit(at,user,action,detail) VALUES(?,?,?,?)', (int(time.time()), user, action, str(detail)[:500]))


def hash_pw(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), bytes.fromhex(salt), PBKDF2_ITER).hex()
    return h, salt


def check_pw(pw, h, salt):
    return hmac.compare_digest(hash_pw(pw, salt)[0], h)


def strong_enough(pw):
    return len(pw) >= 10 and re.search(r'[A-Za-z]', pw) and re.search(r'\d', pw)


def add_user(store, username, pw, role):
    if not re.match(r'^[A-Za-z0-9._-]{3,40}$', username):
        raise ValueError('Username: 3-40 letters, digits, dot, dash or underscore.')
    if not strong_enough(pw):
        raise ValueError('Password: at least 10 characters with letters and digits.')
    h, s = hash_pw(pw)
    with store.lock, store.conn() as c:
        c.execute('INSERT INTO users(username,pw_hash,salt,role,created) VALUES(?,?,?,?,?)', (username, h, s, role, int(time.time())))
    store.audit('system', 'user.create', username + ' (' + role + ')')


class App:
    """Shared state for the request handler."""
    def __init__(self, cfg):
        self.cfg = cfg
        self.store = Store(os.path.join(cfg['data_path'], 'elka.sqlite'))
        from connector import status as cstatus
        self.cstatus = cstatus
        self.render_lock = threading.Lock()

    # sessions
    def new_session(self, user_id):
        tok = secrets.token_urlsafe(32)
        th = hashlib.sha256(tok.encode()).hexdigest()
        exp = int(time.time()) + int(self.cfg['session_hours'] * 3600)
        with self.store.lock, self.store.conn() as c:
            c.execute('DELETE FROM sessions WHERE expires < ?', (int(time.time()),))
            c.execute('INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)', (th, user_id, exp))
        return tok

    def user_for(self, tok):
        if not tok:
            return None
        th = hashlib.sha256(tok.encode()).hexdigest()
        with self.store.conn() as c:
            r = c.execute('SELECT u.id,u.username,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>? AND u.active=1', (th, int(time.time()))).fetchone()
        return dict(r) if r else None

    def drop_session(self, tok):
        if tok:
            with self.store.lock, self.store.conn() as c:
                c.execute('DELETE FROM sessions WHERE token_hash=?', (hashlib.sha256(tok.encode()).hexdigest(),))

    def rate_limited(self, key, limit=5, window=600):
        now = int(time.time())
        with self.store.lock, self.store.conn() as c:
            c.execute('DELETE FROM login_attempts WHERE at < ?', (now - window,))
            n = c.execute('SELECT COUNT(*) FROM login_attempts WHERE key=?', (key,)).fetchone()[0]
        return n >= limit

    def note_attempt(self, key):
        with self.store.lock, self.store.conn() as c:
            c.execute('INSERT INTO login_attempts(key,at) VALUES(?,?)', (key, int(time.time())))

    # ollama
    def ollama(self, path, body=None, timeout=None):
        url = self.cfg['ollama']['url'].rstrip('/') + path
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, headers={'Content-Type': 'application/json'}, method='POST' if data else 'GET')
        with urllib.request.urlopen(req, timeout=timeout or self.cfg['ollama']['timeout_s']) as r:
            return json.loads(r.read().decode('utf-8'))

    def ollama_status(self):
        try:
            tags = self.ollama('/api/tags', timeout=2)
            names = [m.get('name', '') for m in tags.get('models', [])]
            want = self.cfg['ollama']['model']
            ok = any(n == want or n == want + ':latest' or (':' not in want and n.split(':')[0] == want) for n in names)
            return {'ok': ok, 'model': want, 'installed': names, 'reason': None if ok else 'model not pulled: run  ollama pull ' + want}
        except Exception as e:  # Ollama not installed or not running
            return {'ok': False, 'model': self.cfg['ollama']['model'], 'installed': [], 'reason': 'Ollama not reachable: ' + type(e).__name__}


MEDIA_ID = re.compile(r'^[a-z0-9][a-z0-9-]{7,63}$')
MEDIA_MAX_MB = 25


SCENE_ID = re.compile(r'^[A-Za-z0-9#._-]{1,40}$')
SCENE_TEX = re.compile(r'^[a-z]{0,20}$')
SCENE_HEX = re.compile(r'^#[0-9a-fA-F]{6}$')


def validate_scene(sc):
    """The browser sends scene DATA only. Every field is checked and rebuilt; nothing from the request is executed."""
    if not isinstance(sc, dict) or sc.get('schema') != 'elka-blender/1':
        raise ValueError('unknown scene format')

    def num(v, lo, hi):
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not lo <= v <= hi:
            raise ValueError('number out of range')
        return float(v)
    room = sc.get('room')
    if not isinstance(room, list) or len(room) != 3:
        raise ValueError('room')
    room = [num(v, 0.5, 30) for v in room]
    boxes = sc.get('boxes')
    if not isinstance(boxes, list) or not 1 <= len(boxes) <= 4000:
        raise ValueError('boxes')
    out = []
    for bx in boxes:
        if not isinstance(bx, dict) or not SCENE_ID.match(str(bx.get('id', ''))) or bx.get('m') not in ('front', 'carcass', 'back', 'top'):
            raise ValueError('box')
        c, sz = bx.get('c'), bx.get('s')
        if not (isinstance(c, list) and isinstance(sz, list) and len(c) == 3 and len(sz) == 3):
            raise ValueError('box geometry')
        out.append({'id': str(bx['id']), 'm': bx['m'], 'c': [num(v, -40, 40) for v in c], 's': [num(v, 0.0005, 30) for v in sz]})
        if bx.get('hinge') in ('left','right') and bx['m']=='front':
            out[-1]['hinge']=bx['hinge']
    tex = sc.get('tex') or {}
    col = sc.get('colours') or {}
    if not all(SCENE_TEX.match(str(tex.get(k, ''))) for k in ('front', 'top')) or not all(SCENE_HEX.match(str(col.get(k, ''))) for k in ('front', 'top')):
        raise ValueError('materials')
    ref, rev = str(sc.get('ref', ''))[:40], str(sc.get('rev', ''))[:40]
    if not SCENE_ID.match(ref or 'x') or not re.match(r'^[0-9a-f]{0,40}$', rev):
        raise ValueError('reference')
    return {'schema': 'elka-blender/1', 'ref': ref, 'rev': rev, 'kind': 'furniture' if sc.get('kind') == 'furniture' else 'kitchen', 'room': room, 'boxes': out,
            'tex': {'front': str(tex.get('front', '')), 'top': str(tex.get('top', ''))}, 'colours': {'front': col['front'], 'top': col['top']}}


def sniff_image(b):
    """Return the image type from the first bytes, or None. Only photographs are accepted."""
    if b[:3] == b'\xff\xd8\xff':
        return 'image/jpeg', 'jpg'
    if b[:8] == b'\x89PNG\r\n\x1a\n':
        return 'image/png', 'png'
    if b[:4] == b'RIFF' and b[8:12] == b'WEBP':
        return 'image/webp', 'webp'
    if b[4:8] == b'ftyp' and b[8:12] in (b'heic', b'heix', b'mif1', b'msf1', b'hevc'):
        return 'image/heic', 'heic'
    return None


SEC_HEADERS = {
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self)',
}
CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")


def make_handler(app):
    cfg = app.cfg

    class H(BaseHTTPRequestHandler):
        server_version = 'ELKA-AI/' + VERSION
        protocol_version = 'HTTP/1.1'

        def log_message(self, fmt, *args):  # quiet console; errors still go to stderr
            pass

        def parse_request(self):
            self._consumed = False  # per request: the handler is reused on keep-alive connections
            return super().parse_request()

        # helpers
        def send(self, code, obj=None, raw=None, ctype='application/json; charset=utf-8', extra=None):
            body = raw if raw is not None else json.dumps(obj if obj is not None else {}, ensure_ascii=False).encode('utf-8')
            self.send_response(code)
            for k, v in SEC_HEADERS.items():
                self.send_header(k, v)
            self.send_header('Content-Type', ctype)
            self.send_header('Content-Length', str(len(body)))
            if 'Cache-Control' not in (extra or {}):
                self.send_header('Cache-Control', 'no-store' if ctype.startswith('application/json') else 'no-cache')
            for k, v in (extra or {}).items():
                self.send_header(k, v)
            if int(self.headers.get('Content-Length') or 0) and not getattr(self, '_consumed', False):
                # the request body was not read (early refusal): close so it is not parsed as the next request
                self.send_header('Connection', 'close')
                self.close_connection = True
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(body)

        # ---- photographs: originals and display versions stored as files; public only after approval ----
        def media_path(self, fid, ext):
            d = os.path.join(cfg['data_path'], 'media')
            os.makedirs(d, exist_ok=True)
            return os.path.join(d, fid + '.' + ext)

        def media_put(self, fid):
            if not self.user():
                return self.err(401, 'staff sign-in required')
            if not MEDIA_ID.match(fid):
                return self.err(400, 'bad media id')
            n = int(self.headers.get('Content-Length') or 0)
            if not n or n > MEDIA_MAX_MB * 1024 * 1024:
                return self.err(413, 'image missing or larger than %d MB' % MEDIA_MAX_MB)
            raw = self.rfile.read(n)
            self._consumed = True
            kind = sniff_image(raw[:16])
            if not kind:
                return self.err(415, 'only JPEG, PNG, WebP or HEIC photographs are accepted')
            with app.store.lock, app.store.conn() as c:
                if c.execute('SELECT 1 FROM media WHERE id=?', (fid,)).fetchone():
                    return self.err(409, 'this media id already exists; upload a replacement under a new id')
                with open(self.media_path(fid, kind[1]), 'wb') as f:
                    f.write(raw)
                c.execute('INSERT INTO media(id, ctype, bytes, approved, created) VALUES(?,?,?,?,?)', (fid, kind[0], n, 0, int(time.time())))
            return self.send(201, {'id': fid, 'ctype': kind[0], 'bytes': n, 'url': '/api/media/' + fid})

        def media_get(self, fid):
            with app.store.conn() as c:
                r = c.execute('SELECT ctype, approved FROM media WHERE id=?', (fid,)).fetchone()
            if not r or (not r['approved'] and not self.user()):
                return self.err(404, 'not found')
            ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic'}[r['ctype']]
            try:
                with open(self.media_path(fid, ext), 'rb') as f:
                    data = f.read()
            except OSError:
                return self.err(404, 'file missing')
            cache = 'public, max-age=31536000, immutable' if r['approved'] else 'private, no-store'
            return self.send(200, raw=data, ctype=r['ctype'], extra={'Cache-Control': cache})

        def media_approve(self, fid):
            if not self.user():
                return self.err(401, 'staff sign-in required')
            try:
                b = self.body()
            except Exception:
                return self.err(400, 'bad request body')
            with app.store.lock, app.store.conn() as c:
                cur = c.execute('UPDATE media SET approved=? WHERE id=?', (1 if b.get('approved') else 0, fid))
            return self.send(200, {'id': fid, 'approved': bool(b.get('approved'))}) if cur.rowcount else self.err(404, 'not found')

        def media_delete(self, fid):
            if not self.user():
                return self.err(401, 'staff sign-in required')
            with app.store.lock, app.store.conn() as c:
                r = c.execute('SELECT ctype FROM media WHERE id=?', (fid,)).fetchone()
                if not r:
                    return self.err(404, 'not found')
                c.execute('DELETE FROM media WHERE id=?', (fid,))
            ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic'}[r['ctype']]
            with contextlib.suppress(OSError):
                os.remove(self.media_path(fid, ext))
            return self.send(200, {'deleted': fid})

        def err(self, code, msg):
            self.send(code, {'error': msg})

        def body(self):
            n = int(self.headers.get('Content-Length') or 0)
            if n > cfg['max_body_mb'] * 1024 * 1024:
                raise ValueError('too large')
            raw = self.rfile.read(n) if n else b''
            self._consumed = True
            return json.loads(raw.decode('utf-8')) if raw else {}

        def token(self):
            c = cookies.SimpleCookie(self.headers.get('Cookie') or '')
            return c['elka_session'].value if 'elka_session' in c else None

        def user(self):
            return app.user_for(self.token())

        def same_origin(self):
            # reject cross-site writes (defence in depth beside SameSite=Strict cookies)
            o = self.headers.get('Origin')
            return not o or urlparse(o).netloc == self.headers.get('Host')

        # routing
        def do_HEAD(self):
            self.do_GET()

        def do_GET(self):
            u = urlparse(self.path)
            p = u.path
            q = parse_qs(u.query)
            try:
                if p == '/api/health':
                    if gemini_on():
                        ready, model = gemini_ready()
                        return self.send(200, {'ok': True, 'version': VERSION, 'provider': 'gemini', 'model': model, 'verified': ready, 'freeTier': True, 'ollama': {'ok': ready, 'model': 'Gemini · ' + model}, 'db': True, 'connector': app.cstatus.status(cfg)})
                    return self.send(200, {'ok': True, 'version': VERSION, 'ollama': app.ollama_status(), 'db': True, 'connector': app.cstatus.status(cfg)})
                mm = re.match(r'^/api/media/([a-z0-9-]+)$', p)
                if mm:
                    return self.media_get(mm.group(1))
                if p == '/api/media':
                    if not self.user():
                        return self.err(401, 'staff sign-in required')
                    with app.store.conn() as c:
                        rows = [dict(r) for r in c.execute('SELECT id, ctype, bytes, approved, created FROM media ORDER BY created DESC')]
                    return self.send(200, {'media': rows})
                if p == '/api/auth/me':
                    usr = self.user()
                    return self.send(200, {'user': usr}) if usr else self.err(401, 'not signed in')
                if p == '/api/settings':
                    with app.store.conn() as c:
                        r = c.execute('SELECT data FROM settings WHERE id=1').fetchone()
                    return self.send(200, {'data': json.loads(r['data']) if r else None})
                if p == '/api/records':
                    usr = self.user()
                    with app.store.conn() as c:
                        if usr:
                            rows = c.execute('SELECT data FROM records ORDER BY updated DESC LIMIT 2000').fetchall()
                        else:
                            sess = (q.get('session') or [''])[0]
                            if not ID_RX.match(sess):
                                return self.err(400, 'session required')
                            rows = c.execute('SELECT data FROM records WHERE session=? ORDER BY updated DESC', (sess,)).fetchall()
                    return self.send(200, {'records': [json.loads(r['data']) for r in rows]})
                if p == '/api/voice/status':
                    from server import voice_local
                    return self.send(200, voice_local.status(cfg))
                if p == '/api/system/hardware':
                    from server import voice_local
                    return self.send(200, voice_local.hardware())
                if p == '/api/connector/status':
                    return self.send(200, app.cstatus.status(cfg))
                if p == '/api/audit':
                    usr = self.user()
                    if not usr or usr['role'] != 'admin':
                        return self.err(403, 'admin only')
                    with app.store.conn() as c:
                        rows = c.execute('SELECT at,user,action,detail FROM audit ORDER BY id DESC LIMIT 300').fetchall()
                    return self.send(200, {'audit': [dict(r) for r in rows]})
                if p.startswith('/api/'):
                    return self.err(404, 'not found')
                return self.static(p)
            except Exception as e:
                sys.stderr.write('GET %s failed: %r\n' % (p, e))
                return self.err(500, 'server error')

        def do_POST(self):
            p = urlparse(self.path).path
            if not self.same_origin():
                return self.err(403, 'cross-origin request refused')
            if p == '/api/voice/stt':
                return self.voice_stt(parse_qs(urlparse(self.path).query))
            ma = re.match(r'^/api/media/([a-z0-9-]+)/approve$', p)
            if ma:
                return self.media_approve(ma.group(1))
            try:
                b = self.body()
            except Exception:
                return self.err(400, 'bad request body')
            try:
                if p == '/api/auth/login':
                    name = str(b.get('username', ''))[:40]
                    key = 'u:' + name.lower() + '|ip:' + self.client_address[0]
                    if app.rate_limited(key):
                        return self.err(429, 'too many attempts')
                    with app.store.conn() as c:
                        r = c.execute('SELECT id,username,pw_hash,salt,role,active FROM users WHERE username=?', (name,)).fetchone()
                    if not r or not r['active'] or not check_pw(str(b.get('password', ''))[:200], r['pw_hash'], r['salt']):
                        app.note_attempt(key)
                        app.store.audit(name or '?', 'login.fail')
                        return self.err(401, 'invalid credentials')
                    tok = app.new_session(r['id'])
                    app.store.audit(r['username'], 'login')
                    ck = 'elka_session=%s; HttpOnly; SameSite=Strict; Path=/; Max-Age=%d' % (tok, int(cfg['session_hours'] * 3600))
                    return self.send(200, {'user': {'username': r['username'], 'role': r['role']}}, extra={'Set-Cookie': ck})
                if p == '/api/auth/logout':
                    usr = self.user()
                    app.drop_session(self.token())
                    if usr:
                        app.store.audit(usr['username'], 'logout')
                    return self.send(200, {'ok': True}, extra={'Set-Cookie': 'elka_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})
                if p == '/api/users':
                    usr = self.user()
                    if not usr or usr['role'] != 'admin':
                        return self.err(403, 'admin only')
                    role = b.get('role') if b.get('role') in ('admin', 'staff') else 'staff'
                    try:
                        add_user(app.store, str(b.get('username', '')), str(b.get('password', '')), role)
                    except (ValueError, sqlite3.IntegrityError) as e:
                        return self.err(400, str(e))
                    return self.send(200, {'ok': True})
                if p == '/api/agent/chat':
                    return self.agent(b)
                if p == '/api/agent/stream':
                    return self.agent_stream(b)
                if p == '/api/render/blender':
                    return self.render_blender(b)
                if p == '/api/voice/tts':
                    from server import voice_local
                    text, lang = str(b.get('text') or '')[:1500].strip(), b.get('lang') if b.get('lang') in ('en', 'ar') else 'en'
                    if not text:
                        return self.err(400, 'text required')
                    try:
                        return self.send(200, raw=voice_local.synthesize(cfg, text, lang), ctype='audio/wav')
                    except Exception as e:
                        return self.err(503, 'local voice unavailable: ' + str(e)[:200])
                if p.startswith('/api/connector/'):
                    return self.connector(p, b)
                return self.err(404, 'not found')
            except Exception as e:
                sys.stderr.write('POST %s failed: %r\n' % (p, e))
                return self.err(500, 'server error')

        def do_PUT(self):
            p = urlparse(self.path).path
            if not self.same_origin():
                return self.err(403, 'cross-origin request refused')
            mm = re.match(r'^/api/media/([a-z0-9-]+)$', p)
            if mm:
                return self.media_put(mm.group(1))
            try:
                b = self.body()
            except Exception:
                return self.err(400, 'bad request body')
            usr = self.user()
            if p == '/api/settings':
                if not usr:
                    return self.err(401, 'staff sign-in required')
                data = b.get('data')
                if not isinstance(data, dict):
                    return self.err(400, 'settings must be an object')
                with app.store.lock, app.store.conn() as c:
                    c.execute('INSERT INTO settings(id,data,updated) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated=excluded.updated', (json.dumps(data, ensure_ascii=False), int(time.time())))
                app.store.audit(usr['username'], 'settings.update')
                return self.send(200, {'ok': True})
            m = re.match(r'^/api/records/([^/]+)$', p)
            if m:
                rid = unquote(m.group(1))
                if not ID_RX.match(rid) or not isinstance(b, dict) or b.get('id') != rid or b.get('kind') not in KINDS:
                    return self.err(400, 'invalid record')
                sess = str(b.get('session') or '')
                with app.store.conn() as c:
                    old = c.execute('SELECT session,status,data FROM records WHERE id=?', (rid,)).fetchone()
                if not usr:
                    if b.get('kind') == 'workorder':
                        return self.err(403, 'work orders require staff')
                    # staff approvals can be carried over unchanged, never added or altered by a customer's browser
                    if staff_approvals(b) != staff_approvals(json.loads(old['data']) if old else None):
                        return self.err(403, 'approval requires staff')
                    # customers may only write their own session's records and can never approve
                    if not ID_RX.match(sess) or (old and old['session'] != sess):
                        return self.err(403, 'not allowed')
                    if b.get('status') == 'approved' or b.get('approvedBy'):
                        return self.err(403, 'approval requires staff')
                now = int(time.time())
                with app.store.lock, app.store.conn() as c:
                    c.execute('INSERT INTO records(id,kind,status,session,customer_name,data,created,updated) VALUES(?,?,?,?,?,?,?,?) '
                              'ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,status=excluded.status,customer_name=excluded.customer_name,data=excluded.data,updated=excluded.updated',
                              (rid, b['kind'], str(b.get('status', ''))[:30], sess, str(b.get('customerName', ''))[:120], json.dumps(b, ensure_ascii=False), now, now))
                if usr and old and old['status'] != b.get('status'):
                    app.store.audit(usr['username'], 'record.status', rid + ': ' + str(old['status']) + ' -> ' + str(b.get('status')))
                return self.send(200, {'ok': True})
            return self.err(404, 'not found')

        def do_DELETE(self):
            u = urlparse(self.path)
            if not self.same_origin():
                return self.err(403, 'cross-origin request refused')
            md = re.match(r'^/api/media/([a-z0-9-]+)$', u.path)
            if md:
                return self.media_delete(md.group(1))
            m = re.match(r'^/api/records/([^/]+)$', u.path)
            if not m:
                return self.err(404, 'not found')
            rid = unquote(m.group(1))
            usr = self.user()
            sess = (parse_qs(u.query).get('session') or [''])[0]
            with app.store.lock, app.store.conn() as c:
                if usr:
                    c.execute('DELETE FROM records WHERE id=?', (rid,))
                elif ID_RX.match(sess):
                    c.execute('DELETE FROM records WHERE id=? AND session=?', (rid, sess))
                else:
                    return self.err(403, 'not allowed')
            app.store.audit(usr['username'] if usr else 'customer-session', 'record.delete', rid)
            return self.send(200, {'ok': True})

        # consultant relay to Ollama: the model may request tool calls; the page executes them and calls back
        def voice_stt(self, q):
            from server import voice_local
            n = int(self.headers.get('Content-Length') or 0)
            if not n or n > cfg['voice'].get('max_audio_mb', 8) * 1024 * 1024:
                return self.err(413 if n else 400, 'recording missing or too long')
            wav = self.rfile.read(n)
            self._consumed = True
            lang = (q.get('lang') or ['auto'])[0]
            try:
                r = voice_local.transcribe(cfg, wav, lang if lang in ('en', 'ar', 'auto') else 'auto')
            except ValueError as e:
                return self.err(400, str(e))
            except Exception as e:
                return self.err(503, 'local speech recognition unavailable: ' + str(e)[:200])
            finally:
                wav = None  # the recording is not kept anywhere
            return self.send(200, r)

        def agent_stream(self, b):
            """Relays Ollama's streamed reply line by line, so the browser can speak finished sentences early."""
            if gemini_on():
                return self.err(501, 'streaming is not used with Gemini')  # the page falls back to /api/agent/chat
            req = self.agent_req(b)
            if isinstance(req, str):
                return self.err(400, req)
            req['stream'] = True
            o = cfg['ollama']
            try:
                hr = urllib.request.Request(o['url'].rstrip('/') + '/api/chat', data=json.dumps(req).encode(), headers={'Content-Type': 'application/json'}, method='POST')
                resp = urllib.request.urlopen(hr, timeout=o['timeout_s'])
            except urllib.error.HTTPError as e:
                return self.err(502, 'Ollama error %d' % e.code)
            except Exception as e:
                return self.err(503, 'Ollama not reachable: ' + type(e).__name__)
            self.send_response(200)
            for k, v in SEC_HEADERS.items():
                self.send_header(k, v)
            self.send_header('Content-Type', 'application/x-ndjson; charset=utf-8')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Transfer-Encoding', 'chunked')
            self.end_headers()

            def chunk(obj):
                data = (json.dumps(obj, ensure_ascii=False) + '\n').encode('utf-8')
                self.wfile.write(b'%X\r\n' % len(data) + data + b'\r\n')
                self.wfile.flush()
            try:
                with resp:
                    for line in resp:
                        line = line.strip()
                        if not line:
                            continue
                        try:
                            x = json.loads(line.decode('utf-8'))
                        except ValueError:
                            continue
                        m = x.get('message') or {}
                        chunk({'message': {'content': m.get('content', ''), 'tool_calls': m.get('tool_calls') or []}, 'done': bool(x.get('done'))})
                        if x.get('done'):
                            break
            except Exception as e:
                chunk({'error': 'stream interrupted: ' + type(e).__name__})
            self.wfile.write(b'0\r\n\r\n')
            self.wfile.flush()

        def agent_req(self, b):
            msgs = b.get('messages')
            if not isinstance(msgs, list) or not msgs or len(msgs) > 60:
                return 'messages required'
            clean = []
            for m in msgs:
                if not isinstance(m, dict) or m.get('role') not in ('system', 'user', 'assistant', 'tool'):
                    return 'bad message'
                x = {'role': m['role'], 'content': str(m.get('content') or '')[:20000]}
                if m.get('tool_calls'):
                    x['tool_calls'] = m['tool_calls']
                if m.get('tool_name'):
                    x['tool_name'] = str(m['tool_name'])[:60]
                clean.append(x)
            o = cfg['ollama']
            req = {'model': o['model'], 'messages': clean, 'stream': False, 'options': {'temperature': o['temperature'], 'num_ctx': o['num_ctx']}}
            if isinstance(b.get('tools'), list):
                req['tools'] = b['tools'][:30]
            if o.get('think') is not None:
                req['think'] = bool(o['think'])
            return req

        def agent(self, b):
            msgs = b.get('messages')
            if not isinstance(msgs, list) or not msgs or len(msgs) > 60:
                return self.err(400, 'messages required')
            clean = []
            for m in msgs:
                if not isinstance(m, dict) or m.get('role') not in ('system', 'user', 'assistant', 'tool'):
                    return self.err(400, 'bad message')
                x = {'role': m['role'], 'content': str(m.get('content') or '')[:20000]}
                if m.get('tool_calls'):
                    x['tool_calls'] = m['tool_calls']
                if m.get('tool_name'):
                    x['tool_name'] = str(m['tool_name'])[:60]
                clean.append(x)
            if gemini_on():
                tools = b.get('tools') if isinstance(b.get('tools'), list) else []
                try:
                    if len(tools) > 80 or any(not isinstance(t, dict) or not isinstance(t.get('function'), dict) or not isinstance(t['function'].get('name'), str) for t in tools):
                        raise ValueError('bad tools')
                    return self.send(200, gemini_chat(clean, tools))
                except GeminiError as e:
                    code = {'quota': 429, 'timeout': 504, 'not_configured': 503, 'key_rejected': 503, 'model_unavailable': 503}.get(e.code, 502)
                    return self.send(code, {'error': 'Gemini is unavailable right now.', 'code': e.code})
                except (ValueError, KeyError, TypeError):
                    return self.err(400, 'invalid assistant request')
            o = cfg['ollama']
            req = {'model': o['model'], 'messages': clean, 'stream': False, 'options': {'temperature': o['temperature'], 'num_ctx': o['num_ctx']}}
            if isinstance(b.get('tools'), list):
                req['tools'] = b['tools'][:30]
            if o.get('think') is not None:
                req['think'] = bool(o['think'])
            try:
                r = app.ollama('/api/chat', req)
            except urllib.error.HTTPError as e:
                return self.err(502, 'Ollama error %d' % e.code)
            except Exception as e:
                return self.err(503, 'Ollama not reachable: ' + type(e).__name__)
            msg = r.get('message') or {}
            return self.send(200, {'message': {'role': 'assistant', 'content': msg.get('content', ''), 'tool_calls': msg.get('tool_calls') or []}})

        def connector(self, p, b):
            from connector import dxf_export, instructions, automation
            usr = self.user()
            if not usr:
                return self.err(401, 'staff sign-in required')
            if p == '/api/connector/dxf':
                return self.send(200, raw=dxf_export.spec_to_dxf(b).encode('ascii', 'replace'), ctype='application/dxf')
            if p == '/api/connector/instructions':
                return self.send(200, raw=instructions.spec_to_html(b).encode('utf-8'), ctype='text/html; charset=utf-8')
            if p == '/api/connector/estop':
                automation.EmergencyStop(cfg['data_path']).trigger('staff ' + usr['username'])
                app.store.audit(usr['username'], 'automation.emergency_stop')
                return self.send(200, {'ok': True, 'stopped': True})
            return self.err(404, 'not found')

        def render_blender(self, b):
            usr = self.user()
            if not usr:
                return self.err(401, 'staff login required')
            bc = cfg.get('blender') or {}
            exe = str(bc.get('exe') or '')
            if not exe or not os.path.isfile(exe):
                return self.err(404, 'Blender is not configured on this computer (config.json: blender.exe)')
            try:
                scene = validate_scene(b.get('scene'))
            except ValueError as e:
                return self.err(400, 'invalid scene: ' + str(e))
            if not app.render_lock.acquire(blocking=False):
                return self.err(409, 'a render is already running')
            tmp = None
            try:
                tmp = tempfile.mkdtemp(prefix='elka-render-')
                sp, out = os.path.join(tmp, 'scene.json'), os.path.join(tmp, 'render.png')
                with open(sp, 'w', encoding='utf-8') as f:
                    json.dump(scene, f)
                tpl = os.path.join(ROOT, 'tools', 'blender_scene.py')
                samples = max(8, min(4096, int(bc.get('samples') or 128)))
                t0 = time.time()
                r = subprocess.run([exe, '-b', '--factory-startup', '-P', tpl, '--', sp, out, str(samples), os.path.join(cfg['web_path'], 'tex')],
                                   capture_output=True, timeout=max(30, int(bc.get('timeout_s') or 900)))
                if r.returncode != 0 or not os.path.isfile(out):
                    tail = (r.stderr or r.stdout or b'').decode('utf-8', 'replace')[-400:]
                    return self.err(500, 'render failed: ' + tail)
                with open(out, 'rb') as f:
                    data = f.read()
                if not data.startswith(b'\x89PNG'):
                    return self.err(500, 'render failed: no PNG written')
                app.store.audit(usr['username'], 'render.blender', '%s %s' % (scene['ref'], scene['rev']))
                return self.send(200, {'image': 'data:image/png;base64,' + base64.b64encode(data).decode('ascii'), 'seconds': round(time.time() - t0, 1), 'samples': samples})
            except subprocess.TimeoutExpired:
                return self.err(504, 'render timed out')
            finally:
                app.render_lock.release()
                if tmp:
                    shutil.rmtree(tmp, ignore_errors=True)

        def static(self, path):
            if path == '/favicon.ico':
                return self.send(204, raw=b'', ctype='image/x-icon')
            web = os.path.realpath(cfg['web_path'])
            rel = unquote(path).lstrip('/') or 'index.html'
            full = os.path.realpath(os.path.join(web, rel))
            if not full.startswith(web + os.sep) and full != web:
                return self.err(403, 'forbidden')
            if os.path.isdir(full):
                full = os.path.join(full, 'index.html')
            if not os.path.isfile(full):
                return self.err(404, 'not found')
            ctype = mimetypes.guess_type(full)[0] or 'application/octet-stream'
            if ctype.startswith('text/') or ctype in ('application/javascript', 'application/json'):
                ctype += '; charset=utf-8'
            with open(full, 'rb') as f:
                data = f.read()
            extra = {'Content-Security-Policy': CSP} if full.endswith('.html') else {}
            return self.send(200, raw=data, ctype=ctype, extra=extra)

    return H


def serve(cfg):
    app = App(cfg)
    httpd = ThreadingHTTPServer((cfg['host'], int(cfg['port'])), make_handler(app))
    pid = os.path.join(cfg['data_path'], 'server.pid')
    with open(pid, 'w') as f:
        f.write(str(os.getpid()))
    print('ELKA AI server %s on http://%s:%s  (data: %s)' % (VERSION, cfg['host'], cfg['port'], cfg['data_path']))
    st = app.ollama_status()
    print('Ollama: ' + ('ready, model ' + st['model'] if st['ok'] else st['reason'] + '  (the guided assistant still works)'))
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        try:
            os.remove(pid)
        except OSError:
            pass


def backup(cfg):
    src = os.path.join(cfg['data_path'], 'elka.sqlite')
    if not os.path.exists(src):
        print('No database yet.')
        return None
    bdir = os.path.join(ROOT, 'backups')
    os.makedirs(bdir, exist_ok=True)
    dst = os.path.join(bdir, time.strftime('elka-%Y%m%d-%H%M%S.sqlite'))
    a, b = sqlite3.connect(src), sqlite3.connect(dst)
    try:
        a.backup(b)
    finally:
        a.close(); b.close()
    print('Backup written: ' + dst)
    return dst


def main(argv=None):
    ap = argparse.ArgumentParser(description='ELKA AI local server')
    ap.add_argument('--init', action='store_true', help='create the database and the first admin account')
    ap.add_argument('--add-user', action='store_true', help='add a staff or admin account')
    ap.add_argument('--backup', action='store_true', help='back up the database')
    ap.add_argument('--config', help='path to config.json')
    ap.add_argument('--port', type=int)
    a = ap.parse_args(argv)
    cfg = load_config(a.config)
    if a.port:
        cfg['port'] = a.port
    os.makedirs(cfg['data_path'], exist_ok=True)
    if a.backup:
        backup(cfg)
        return
    if a.init or a.add_user:
        store = Store(os.path.join(cfg['data_path'], 'elka.sqlite'))
        with store.conn() as c:
            n = c.execute('SELECT COUNT(*) FROM users').fetchone()[0]
        if a.init and n:
            print('Database ready (%d account(s) exist).' % n)
            return
        role = 'admin' if a.init else (input('Role (admin/staff) [staff]: ').strip() or 'staff')
        name = input('Username for the %s account: ' % role).strip()
        while True:
            pw = getpass.getpass('Password (10+ characters, letters and digits): ')
            if pw != getpass.getpass('Repeat password: '):
                print('Passwords do not match.')
                continue
            try:
                add_user(store, name, pw, role if role in ('admin', 'staff') else 'staff')
                break
            except ValueError as e:
                print(e)
        print('Account created.')
        return
    serve(cfg)


if __name__ == '__main__':
    main()
