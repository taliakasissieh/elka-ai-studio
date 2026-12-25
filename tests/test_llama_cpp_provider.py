import unittest
from unittest.mock import patch
from showroom import llama_cpp_provider as local
from showroom.server import local_origin_allowed


class LocalReviewTests(unittest.TestCase):
    def test_tool_round_and_output_are_validated(self):
        assistant = {'role':'assistant','content':'','tool_calls':[{'id':'call1','function':{'name':'configure_furniture','arguments':{'width':2400}}}]}
        msgs = [{'role':'user','content':'Plan a wardrobe'},assistant,{'role':'tool','tool_name':'configure_furniture','content':'{"ok":true}'}]
        self.assertEqual(local.convert(msgs)[-1]['tool_call_id'],'call1')
        with self.assertRaises(ValueError): local.convert(msgs[:-1])
        with self.assertRaises(ValueError): local.convert(msgs[:-1]+[{'role':'tool','tool_name':'wrong','content':'{}'}])
        tools = [{'type':'function','function':{'name':'configure_furniture'}}]
        output = {'choices':[{'message':{'content':'','tool_calls':[{'id':'call2','function':{'name':'configure_furniture','arguments':'{"width":2400}'}}]}}]}
        with patch.object(local,'request',return_value=output) as req:
            self.assertEqual(local.chat(msgs,tools)['message']['tool_calls'][0]['function']['arguments'],{'width':2400})
            self.assertEqual(req.call_args.args[0],'/chat/completions')
        output['choices'][0]['message']['tool_calls'][0]['function']['name']='not_allowed'
        with patch.object(local,'request',return_value=output):
            with self.assertRaises(ValueError): local.chat(msgs,tools)

    def test_unsupported_or_empty_enum_tools_are_not_exposed(self):
        tools = [{'function':{'name':'update_requirements'}},
                 {'function':{'name':'configure_furniture','parameters':{'properties':{'s':{'enum':[]}}}}}]
        with patch.object(local,'request',return_value={'choices':[{'message':{'content':'Review only'}}]}) as req:
            self.assertEqual(local.chat([{'role':'user','content':'Hello'}],tools)['message']['content'],'Review only')
            self.assertNotIn('tools',req.call_args.args[1])

    def test_review_proxy_is_strict_loopback_and_local_only(self):
        origin = 'http://127.0.0.1:4173'
        self.assertTrue(local_origin_allowed('127.0.0.1:3000',origin,3000,'llama_cpp',origin))
        self.assertTrue(local_origin_allowed('127.0.0.1:4173',origin,3000,'llama_cpp',origin))
        self.assertFalse(local_origin_allowed('127.0.0.1:3000',origin,3000,'gemini',origin))
        self.assertFalse(local_origin_allowed('127.0.0.1:3000','https://other.example',3000,'llama_cpp',origin))
        self.assertFalse(local_origin_allowed('outside.example',origin,3000,'llama_cpp',origin))
        self.assertFalse(local_origin_allowed('127.0.0.1:3000',origin,3000,'llama_cpp',''))

    def test_missing_private_review_token_fails_closed(self):
        with patch.dict('os.environ',{'ELKA_LLAMA_CPP_REVIEW_TOKEN':''}):
            with self.assertRaises(ValueError): local.request('/models')
            self.assertFalse(local.ready())

    def test_health_accepts_only_named_local_model(self):
        with patch.object(local,'request',return_value={'data':[{'id':'unrelated'}]}): self.assertFalse(local.ready())
        with patch.object(local,'request',return_value={'data':[{'id':local.MODEL}]}): self.assertTrue(local.ready())


if __name__ == '__main__': unittest.main()
