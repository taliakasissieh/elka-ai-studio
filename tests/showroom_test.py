import json
import threading
import unittest
from http.client import HTTPConnection
from unittest.mock import patch

from showroom import server


class ShowroomTest(unittest.TestCase):
    def test_loopback_routes(self):
        with server.ThreadingHTTPServer(("127.0.0.1", 0), server.Showroom) as app:
            background = threading.Thread(target=app.serve_forever, daemon=True)
            background.start()
            port = app.server_port

            def call(method, path, body=None, headers=None):
                client = HTTPConnection("127.0.0.1", port)
                try:
                    client.request(method, path, body, headers or {})
                    response = client.getresponse()
                    return response.status, response.read()
                finally:
                    client.close()

            try:
                status, env = call("GET", "/js/env.js")
                self.assertEqual(status, 200)
                self.assertIn(b"mode: 'local'", env)
                self.assertEqual(call("GET", "/showroom/server.py")[0], 404)
                with patch("showroom.server.ollama", return_value={"models": []}):
                    self.assertFalse(json.loads(call("GET", "/api/health")[1])["ollama"]["ok"])
                payload = json.dumps({"messages": [{"role": "user", "content": "Hello"}], "tools": []})
                headers = {"Content-Type": "application/json"}
                with patch("showroom.server.ollama", return_value={"message": {"content": "Mock reply"}}) as upstream:
                    self.assertEqual(call("POST", "/api/agent/chat", payload, {**headers, "Origin": "https://example.test"})[0], 403)
                    self.assertEqual(call("POST", "/api/agent/chat", "[]", headers)[0], 400)
                    self.assertEqual(call("POST", "/api/agent/chat", payload, headers)[0], 200)
                    upstream.assert_called_once()
                    self.assertFalse(upstream.call_args.args[1]["stream"])
            finally:
                app.shutdown()
                background.join()
