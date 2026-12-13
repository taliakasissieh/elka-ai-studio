"""Voice tests with STAND-IN engines (no Piper, Whisper or Ollama needed). They check the server's own logic:
licence gating, recording deletion, request limits, streaming relay and the hardware report.
They are not a test of real speech quality; that needs the engines installed on the showroom computer."""
import http.client, json, os, shutil, struct, sys, tempfile, threading, unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from server import elka_server as srv  # noqa: E402
from server import voice_local  # noqa: E402

FAKE_PIPER = r'''import sys, struct
args = sys.argv[1:]; out = args[args.index('--output_file') + 1]; text = sys.stdin.buffer.read().decode('utf-8')
n = 1600; data = b'\x00\x00' * n
hdr = b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 16000, 32000, 2, 16) + b'data' + struct.pack('<I', len(data))
open(out, 'wb').write(hdr + data); open(out + '.txt', 'w', encoding='utf-8').write(text)
'''
FAKE_WHISPER = r'''import sys, os
a = sys.argv[1:]; wav = a[a.index('-f') + 1]; lang = a[a.index('-l') + 1]
assert open(wav, 'rb').read(4) == b'RIFF'
print('[00:00.000 --> 00:01.000]  ignored timestamp line') if '-nt' not in a else None
print(' Add an island please' if lang != 'ar' else ' أضف جزيرة')
'''


def wav_bytes(n=1600):
    data = b'\x00\x00' * n
    return b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 16000, 32000, 2, 16) + b'data' + struct.pack('<I', len(data)) + data


class StreamOllama(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        b = json.dumps({'models': [{'name': 'qwen3:8b'}]}).encode()
        self.send_response(200); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert body['stream'] is True
        parts = ['Here is ', 'your design. ', 'The estimate ', 'is ready.']
        out = b''.join((json.dumps({'message': {'role': 'assistant', 'content': p}, 'done': False}) + '\n').encode() for p in parts) + (json.dumps({'message': {'content': ''}, 'done': True}) + '\n').encode()
        self.send_response(200); self.send_header('Content-Type', 'application/x-ndjson'); self.send_header('Content-Length', str(len(out))); self.end_headers(); self.wfile.write(out)


class VoiceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.mkdtemp()
        cls.piper = os.path.join(cls.tmp, 'fake_piper.py'); open(cls.piper, 'w').write(FAKE_PIPER)
        cls.whisper = os.path.join(cls.tmp, 'fake_whisper.py'); open(cls.whisper, 'w').write(FAKE_WHISPER)
        cls.model = os.path.join(cls.tmp, 'en_GB-test.onnx'); open(cls.model, 'wb').write(b'x')
        cls.ol = ThreadingHTTPServer(('127.0.0.1', 0), StreamOllama); threading.Thread(target=cls.ol.serve_forever, daemon=True).start()
        cfg = srv.load_config(os.path.join(cls.tmp, 'none.json')); cfg['data_path'] = cls.tmp; cfg['web_path'] = os.path.join(ROOT, 'web')
        cfg['ollama']['url'] = 'http://127.0.0.1:%d' % cls.ol.server_address[1]
        cfg['voice'].update({'piper_exe': sys.executable, 'piper_cmd': [sys.executable, cls.piper, '--model', '{model}', '--output_file', '{out}'],
                             'piper_voices': {'en': {'model': cls.model, 'licence': 'CC BY 4.0', 'licence_confirmed': True}, 'ar': {'model': cls.model, 'licence': 'unknown', 'licence_confirmed': False}},
                             'stt': 'whisper.cpp', 'whisper_cpp_exe': sys.executable, 'whisper_cpp_model': cls.model,
                             'whisper_cpp_cmd': [sys.executable, cls.whisper, '-m', '{model}', '-f', '{wav}', '-l', '{lang}', '-nt']})
        cls.cfg = cfg
        cls.app = srv.App(cfg)
        cls.web = ThreadingHTTPServer(('127.0.0.1', 0), srv.make_handler(cls.app)); threading.Thread(target=cls.web.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.web.shutdown(); cls.ol.shutdown(); shutil.rmtree(cls.tmp, ignore_errors=True)

    def req(self, method, path, body=None, headers=None):
        c = http.client.HTTPConnection('127.0.0.1', self.web.server_address[1], timeout=20)
        c.request(method, path, body=body, headers=headers or {})
        r = c.getresponse(); data = r.read(); c.close()
        return r.status, r.getheader('Content-Type'), data

    def test_status_respects_voice_licences(self):
        st = voice_local.status(self.cfg)
        self.assertTrue(st['tts']['en'])
        self.assertFalse(st['tts']['ar'])  # licence not confirmed: never used
        self.assertIn('licence', st['reasons']['tts_ar'])
        self.assertEqual(st['stt'], 'whisper.cpp')
        self.assertFalse(st['retain_audio'])

    def test_nothing_configured(self):
        cfg = srv.load_config(os.path.join(self.tmp, 'none.json'))
        st = voice_local.status(cfg)
        self.assertEqual(st['tts'], {'en': False, 'ar': False})
        self.assertIsNone(st['stt'])

    def test_tts_endpoint(self):
        s, ct, data = self.req('POST', '/api/voice/tts', json.dumps({'text': 'Your estimate is 12,450 Jordanian dinars.', 'lang': 'en'}), {'Content-Type': 'application/json'})
        self.assertEqual(s, 200); self.assertEqual(ct, 'audio/wav'); self.assertEqual(data[:4], b'RIFF')
        s, _, data = self.req('POST', '/api/voice/tts', json.dumps({'text': 'مرحبا', 'lang': 'ar'}), {'Content-Type': 'application/json'})
        self.assertEqual(s, 503)

    def test_stt_endpoint_and_deletion(self):
        made = []
        real = tempfile.mkstemp

        def spy(*a, **k):
            fd, p = real(*a, **k); made.append(p); return fd, p
        voice_local.tempfile.mkstemp = spy
        try:
            s, _, data = self.req('POST', '/api/voice/stt?lang=en', wav_bytes(), {'Content-Type': 'audio/wav'})
        finally:
            voice_local.tempfile.mkstemp = real
        self.assertEqual(s, 200, data)
        self.assertEqual(json.loads(data)['text'], 'Add an island please')
        self.assertTrue(made and not any(os.path.exists(p) for p in made), 'recording must be deleted')

    def test_stt_rejects_bad_input(self):
        s, _, _ = self.req('POST', '/api/voice/stt', b'not audio at all', {'Content-Type': 'audio/wav'})
        self.assertEqual(s, 400)
        s, _, _ = self.req('POST', '/api/voice/stt', b'', {'Content-Type': 'audio/wav'})
        self.assertEqual(s, 400)
        s, _, _ = self.req('POST', '/api/voice/stt', b'x' * 10, {'Content-Type': 'audio/wav', 'Origin': 'http://evil.example'})
        self.assertEqual(s, 403)

    def test_stream_relay(self):
        body = json.dumps({'messages': [{'role': 'user', 'content': 'hello'}]})
        s, ct, data = self.req('POST', '/api/agent/stream', body, {'Content-Type': 'application/json'})
        self.assertEqual(s, 200); self.assertIn('ndjson', ct)
        lines = [json.loads(x) for x in data.decode().splitlines() if x.strip()]
        self.assertEqual(''.join(l['message']['content'] for l in lines), 'Here is your design. The estimate is ready.')
        self.assertTrue(lines[-1]['done'])

    def test_hardware_report(self):
        s, _, data = self.req('GET', '/api/system/hardware')
        h = json.loads(data)
        self.assertEqual(s, 200); self.assertIn('advice', h); self.assertIn(h['advice']['tier'], ('high', 'medium', 'basic', 'minimal'))


if __name__ == '__main__':
    unittest.main()
