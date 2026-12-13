"""2020 Design V13 safeguards: version and licence gate for live automation, template refusal, safe XML reading."""
import json, os, sys, unittest
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from connector import automation, report_import, status  # noqa: E402

TPL = os.path.join(ROOT, 'connector', 'recipes', '2020-v13-open-project.TEMPLATE.json')


class V13Test(unittest.TestCase):
    def recipe(self, **kw):
        r = json.load(open(TPL, encoding='utf-8')); r.update(kw); return r

    def test_template_is_valid_but_never_runs_live(self):
        r = self.recipe(); automation.validate_recipe(r)
        with self.assertRaises(automation.StepFailed):
            automation.v13_preflight({'connector': {'design_version': '13.3', 'licence_checked': True}}, r)

    def test_wrong_version_blocked(self):
        r = self.recipe(template=False)
        for v in ('12.2', '14.0', ''):
            with self.assertRaises(automation.StepFailed):
                automation.v13_preflight({'connector': {'design_version': v, 'design_major': '', 'licence_checked': True}}, r)

    def test_licence_check_required(self):
        r = self.recipe(template=False)
        with self.assertRaises(automation.StepFailed):
            automation.v13_preflight({'connector': {'design_version': '13.3', 'licence_checked': False}}, r)
        self.assertTrue(automation.v13_preflight({'connector': {'design_version': '13.3', 'licence_checked': True}}, r))

    def test_other_targets_unaffected(self):
        self.assertTrue(automation.v13_preflight({'connector': {}}, {'target': 'notepad', 'steps': [{'do': 'pause'}], 'name': 'x'}))

    def test_xml_generic_and_safe(self):
        x = report_import.read_app_integration_xml('<Project><Design><Item a="1"><UserCode>B60</UserCode><Price>165</Price><Parts><P>door</P></Parts></Item></Design></Project>')
        self.assertEqual(x['items'][0], {'UserCode': 'B60', 'Price': '165', '@a': '1'})
        with self.assertRaises(ValueError):
            report_import.read_app_integration_xml('<!DOCTYPE p SYSTEM "file:///c:/windows/win.ini"><p/>')

    def test_status_reports_version(self):
        st = status.status({'connector': {'design_major': '13', 'design_version': '13.3', 'design_build': 'B1'}, 'data_path': '/tmp'})
        self.assertEqual(st['design_version'], 'V13.3 build B1'); self.assertFalse(st['licence_checked'])


if __name__ == '__main__':
    unittest.main()
