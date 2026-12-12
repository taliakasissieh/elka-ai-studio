import io,json,os,unittest
from unittest.mock import patch
from showroom.providers import groq_chat
class CloudTest(unittest.TestCase):
    @patch.dict(os.environ, {'ELKA_GROQ_API_KEY':'fake-test-key','ELKA_GROQ_MODEL':'test-model'})
    def test_tool_round_trip(self):
        response={'choices':[{'message':{'content':'done'}}]}
        with patch('showroom.providers.urlopen',return_value=io.BytesIO(json.dumps(response).encode())) as call:
            out=groq_chat([{'role':'assistant','content':'','tool_calls':[{'id':'a','function':{'name':'edit','arguments':{'x':1}}}]},{'role':'tool','tool_name':'edit','content':'ok'}],[])
            body=json.loads(call.call_args.args[0].data)
            self.assertEqual(body['messages'][1]['tool_call_id'],'a')
            self.assertEqual(out['message']['content'],'done')
            self.assertNotIn('fake-test-key',json.dumps(body))
    @patch.dict(os.environ, {'ELKA_GROQ_API_KEY':'','ELKA_GROQ_MODEL':''})
    def test_missing_config(self):
        with self.assertRaises(ValueError): groq_chat([],[])
