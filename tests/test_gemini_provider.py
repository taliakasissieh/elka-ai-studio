"""Gemini provider used by the showroom PC relays. Google is never called: urlopen is mocked.
Run from the repository root: python3 -m unittest tests.test_gemini_provider"""
import io
import json
import os
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from showroom.providers import GeminiError, gemini_chat, gemini_ready, to_gemini, redact

KEY = 'fake-gemini-key'
TOOLS = [
    {'type': 'function', 'function': {'name': 'get_project_summary', 'description': 's', 'parameters': {'type': 'object', 'properties': {}}}},
    {'type': 'function', 'function': {'name': 'adjust_price_level', 'description': 'p', 'parameters': {'type': 'object', 'properties': {'direction': {'type': 'number', 'enum': [-1, 1]}}, 'required': ['direction']}}},
]
CONVO = [{'role': 'system', 'content': 'rules'}, {'role': 'assistant', 'content': 'Welcome'}, {'role': 'user', 'content': 'Cheaper please, sara@example.com'}]


def reply(parts):
    return io.BytesIO(json.dumps({'candidates': [{'content': {'role': 'model', 'parts': parts}}]}).encode())


class GeminiProviderTest(unittest.TestCase):
    @patch.dict(os.environ, {'GEMINI_API_KEY': KEY, 'ELKA_GEMINI_MODEL': '', 'ELKA_GEMINI_FALLBACK_MODELS': ''})
    def test_round_trip_and_privacy(self):
        with patch('gemini_provider.urlopen', return_value=reply([{'functionCall': {'id': 'a1', 'name': 'adjust_price_level', 'args': {'direction': -1}}, 'thoughtSignature': 'SIG'}])) as call:
            out = gemini_chat(CONVO, TOOLS)
        req = call.call_args.args[0]
        body = json.loads(req.data)
        self.assertTrue(req.full_url.endswith('gemini-3.5-flash-lite:generateContent'))
        self.assertEqual(req.headers['X-goog-api-key'], KEY)
        self.assertNotIn(KEY, req.full_url)
        self.assertNotIn('sara@example.com', json.dumps(body))
        self.assertEqual(body['contents'][0]['role'], 'user')
        self.assertNotIn('parameters', body['tools'][0]['functionDeclarations'][0])
        self.assertEqual(out['message']['tool_calls'][0]['thought_signature'], 'SIG')
        self.assertEqual(out['model'], 'gemini-3.5-flash-lite')

    @patch.dict(os.environ, {'GEMINI_API_KEY': KEY, 'ELKA_GEMINI_MODEL': '', 'ELKA_GEMINI_FALLBACK_MODELS': ''})
    def test_unknown_tool_rejected(self):
        with patch('gemini_provider.urlopen', return_value=reply([{'functionCall': {'name': 'eval_js', 'args': {}}}])):
            with self.assertRaises(GeminiError) as e:
                gemini_chat(CONVO, TOOLS)
        self.assertEqual(e.exception.code, 'invalid_response')

    @patch.dict(os.environ, {'GEMINI_API_KEY': KEY, 'ELKA_GEMINI_MODEL': '', 'ELKA_GEMINI_FALLBACK_MODELS': ''})
    def test_quota_falls_back_then_reports(self):
        err = HTTPError('u', 429, 'quota', {}, io.BytesIO(b'{}'))
        with patch('gemini_provider.urlopen', side_effect=[err, reply([{'text': 'fallback'}])]) as call:
            out = gemini_chat(CONVO, TOOLS)
        self.assertEqual(out['model'], 'gemini-3.1-flash-lite')
        self.assertEqual(call.call_count, 2)
        with patch('gemini_provider.urlopen', side_effect=[HTTPError('u', 429, 'q', {}, io.BytesIO(b'')), HTTPError('u', 429, 'q', {}, io.BytesIO(b''))]):
            with self.assertRaises(GeminiError) as e:
                gemini_chat(CONVO, TOOLS)
        self.assertEqual(e.exception.code, 'quota')

    @patch.dict(os.environ, {'GEMINI_API_KEY': ''})
    def test_not_configured(self):
        with self.assertRaises(GeminiError) as e:
            gemini_chat(CONVO, TOOLS)
        self.assertEqual(e.exception.code, 'not_configured')
        self.assertEqual(gemini_ready()[0], False)

    def test_tool_results_follow_calls(self):
        _, contents = to_gemini([{'role': 'user', 'content': 'x'}, {'role': 'assistant', 'content': '', 'tool_calls': [{'id': 'c', 'function': {'name': 'get_project_summary', 'arguments': '{}'}}]}, {'role': 'tool', 'tool_name': 'get_project_summary', 'content': '{"ok": true}'}])
        self.assertEqual(contents[2]['parts'][0]['functionResponse'], {'name': 'get_project_summary', 'response': {'ok': True}, 'id': 'c'})
        with self.assertRaises(ValueError):
            to_gemini([{'role': 'user', 'content': 'x'}, {'role': 'tool', 'tool_name': 'a', 'content': '{}'}])
        self.assertEqual(redact('5600 x 2420 mm'), '5600 x 2420 mm')


if __name__ == '__main__':
    unittest.main()
