"""Connector toolkit tests (file methods and the automation safety rules). Nothing here touches 2020 Design."""
import json, os, shutil, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from connector import automation, dxf_export, instructions, report_import, status  # noqa: E402

SPEC = {
    'project': {'ref': 'ELKA-DEMO1'}, 'notice': 'Conceptual design - verify on site', 'finishes': {'cabinet': 'Walnut', 'countertop': 'Quartz', 'handle': 'Profile'},
    'room': {'lengthCm': 400, 'widthCm': 500, 'ceilingCm': 270, 'doors': [{'wall': 'S', 'pos': 60, 'w': 90}], 'windows': [{'wall': 'N', 'pos': 140, 'w': 120}], 'plumbingWall': 'N'},
    'cabinetSchedule': [
        {'n': 1, 'code': 'C90', 'type': 'corner', 'level': 'base', 'wall': 'N', 'widthCm': 90, 'depthCm': 58, 'xCm': 0, 'yCm': 0, 'rotationDeg': 0},
        {'n': 2, 'code': 'S80', 'type': 'sink', 'level': 'base', 'wall': 'N', 'widthCm': 80, 'depthCm': 58, 'xCm': 160, 'yCm': 0, 'rotationDeg': 0},
        {'n': 3, 'code': 'W60', 'type': 'wall', 'level': 'wall', 'wall': 'N', 'widthCm': 60, 'depthCm': 35, 'xCm': 240, 'yCm': 0, 'rotationDeg': 0},
        {'n': 4, 'code': 'T60', 'type': 'tall', 'level': 'tall', 'wall': 'W', 'widthCm': 60, 'depthCm': 58, 'xCm': 0, 'yCm': 200, 'rotationDeg': 90},
        {'n': 5, 'code': 'IS180', 'type': 'island', 'level': 'base', 'wall': 'I', 'widthCm': 180, 'depthCm': 90, 'xCm': 110, 'yCm': 220, 'rotationDeg': 0},
    ]}


class DxfTest(unittest.TestCase):
    def test_structure_and_units(self):
        d = dxf_export.spec_to_dxf(SPEC)
        self.assertTrue(dxf_export.validate_dxf(d))
        for lay in ('ELKA_WALLS', 'ELKA_DOORS', 'ELKA_WINDOWS', 'ELKA_BASE', 'ELKA_WALL_CAB', 'ELKA_TALL', 'ELKA_ISLAND'):
            self.assertIn(lay, d)
        self.assertIn('AC1009', d)  # R12, the most widely importable DXF version
        self.assertIn('\n4000\r', d)  # room length 400 cm written as 4000 mm
        self.assertIn('C90', d)

    def test_non_ascii_removed(self):
        s = json.loads(json.dumps(SPEC))
        s['project']['ref'] = 'مطبخ-1'
        self.assertTrue(dxf_export.validate_dxf(dxf_export.spec_to_dxf(s)))


class InstructionsTest(unittest.TestCase):
    def test_sheet(self):
        h = instructions.spec_to_html(SPEC)
        self.assertIn('ELKA-DEMO1', h)
        self.assertIn('Never overwrite an existing customer project', h)
        self.assertIn('Tall pantry', h)
        self.assertNotIn('<script', h)

    def test_escapes(self):
        s = json.loads(json.dumps(SPEC))
        s['project']['ref'] = '<script>alert(1)</script>'
        self.assertNotIn('<script>alert', instructions.spec_to_html(s))


class ReportImportTest(unittest.TestCase):
    MAP = {'code': 'Item Code', 'description': 'Description', 'quantity': 'Qty', 'price': 'Price'}

    def test_parse_and_match(self):
        csv_text = '\ufeffItem Code,Description,Qty,Price\nR-1,Base 60,2,"1,000.50"\nR-9,Unknown,1,5\n,blank,1,1\n'
        lines = report_import.parse_report(csv_text, self.MAP)
        self.assertEqual(len(lines), 2)
        self.assertEqual(lines[0]['reportPrice'], 1000.5)
        res = report_import.match_catalogue(lines, [{'id': 'ELKA-1', 'ref2020': 'R-1', 'price': 165, 'name': {'en': 'Base cabinet 60'}}])
        self.assertEqual(res['total'], 330)
        self.assertEqual([u['code'] for u in res['unmatched']], ['R-9'])

    def test_missing_columns_named(self):
        with self.assertRaises(ValueError) as cm:
            report_import.parse_report('Code,Count\nA,1\n', self.MAP)
        self.assertIn('Item Code', str(cm.exception))


class AutomationTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix='elka-auto-')

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def recipe(self):
        with open(os.path.join(ROOT, 'connector', 'recipes', 'notepad-selftest.json'), encoding='utf-8') as f:
            return json.load(f)

    def test_dry_run_changes_nothing(self):
        r = automation.Runner(self.tmp, dry_run=True)
        done = r.run(self.recipe())
        self.assertEqual(len(done), 4)
        with open(r.log_file, encoding='utf-8') as f:
            events = [json.loads(x)['event'] for x in f]
        self.assertEqual(events, ['start', 'would', 'would', 'would', 'would', 'finished'])

    def test_emergency_stop_blocks(self):
        stop = automation.EmergencyStop(self.tmp)
        stop.trigger('test')
        with self.assertRaises(automation.StepFailed):
            automation.Runner(self.tmp, dry_run=True).run(self.recipe())
        stop.clear()
        self.assertFalse(stop.active())

    def test_unknown_actions_refused(self):
        with self.assertRaises(ValueError):
            automation.validate_recipe({'name': 'x', 'steps': [{'do': 'delete_file', 'path': 'C:/'}]})

    def test_declined_approval_stops_live_run(self):
        r = automation.Runner(self.tmp, dry_run=False, approve=lambda m: False)
        r.execute = lambda s: None  # never touches the desktop in tests
        with self.assertRaises(automation.StepFailed) as cm:
            r.run(self.recipe())
        self.assertIn('declined', str(cm.exception))

    def test_status_never_connected_without_verification(self):
        cfg = {'data_path': self.tmp, 'connector': {'enabled': True, 'design_exe': '', 'verified': True}}
        self.assertNotEqual(status.status(cfg)['status'], 'connected')
        cfg['connector']['enabled'] = False
        self.assertEqual(status.status(cfg)['status'], 'not_connected')


if __name__ == '__main__':
    unittest.main()
