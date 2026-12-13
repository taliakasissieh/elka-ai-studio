"""Supervised automation framework (methods 3 and 4).

Rules built in:
  - Dry run by default: a recipe is only printed and logged until staff run it with --live.
  - Every step can require staff approval; every step is verified; any failure stops the run.
  - Emergency stop: press Esc, or create data/connector/STOP (the staff dashboard button does this).
  - Saving: only to a NEW file name; the runner refuses to overwrite an existing customer project.
  - Every action is written to data/connector/automation-log.jsonl.
  - The connection is recorded as verified only after a complete live run that staff confirm.

No 2020 Design recipe ships with ELKA AI, because none has been tested on ELKA's installed version.
recipes/notepad-selftest.json tests this framework safely with Windows Notepad.
"""
import json, os, platform, re, time


class EmergencyStop:
    def __init__(self, data_path):
        self.dir = os.path.join(data_path, 'connector')
        os.makedirs(self.dir, exist_ok=True)
        self.file = os.path.join(self.dir, 'STOP')

    def trigger(self, reason=''):
        with open(self.file, 'w', encoding='utf-8') as f:
            f.write('%s %s' % (time.strftime('%Y-%m-%d %H:%M:%S'), reason))

    def clear(self):
        if os.path.exists(self.file):
            os.remove(self.file)

    def active(self):
        if os.path.exists(self.file):
            return True
        if platform.system() == 'Windows':
            try:
                import ctypes
                return bool(ctypes.windll.user32.GetAsyncKeyState(0x1B) & 0x8000)  # Esc held
            except Exception:
                return False
        return False


class StepFailed(Exception):
    pass


ALLOWED = {'launch', 'wait_window', 'type', 'hotkey', 'click', 'verify_window', 'save_as_new', 'pause'}


def v13_preflight(cfg, recipe):
    """A recipe that drives 2020 Design runs live only on the confirmed major version, after management has
    checked the licence terms, and only if the recipe was written for that version."""
    if recipe.get('target') != '2020-design':
        return True
    c = cfg.get('connector', {})
    have = str(c.get('design_version') or c.get('design_major') or '')
    if not have.startswith('13'):
        raise StepFailed('2020 Design version is not recorded as V13 in config.json (connector.design_version).')
    if str(recipe.get('design_version', '')).split('.')[0] != '13':
        raise StepFailed('This recipe was not written for 2020 Design V13.')
    if recipe.get('template'):
        raise StepFailed('This is a template: record and test each step on ELKA\'s computer, then remove "template".')
    if not c.get('licence_checked'):
        raise StepFailed('Management has not confirmed that the 2020 Design licence terms allow this automation (connector.licence_checked).')
    return True


def validate_recipe(rec):
    if not isinstance(rec, dict) or not rec.get('name') or not isinstance(rec.get('steps'), list) or not rec['steps']:
        raise ValueError('recipe needs a name and steps')
    for i, s in enumerate(rec['steps']):
        if s.get('do') not in ALLOWED:
            raise ValueError('step %d: unknown action %r' % (i + 1, s.get('do')))
    return True


class Runner:
    def __init__(self, data_path, dry_run=True, approve=None, operator='staff'):
        self.data_path, self.dry_run, self.operator = data_path, dry_run, operator
        self.stop = EmergencyStop(data_path)
        self.log_file = os.path.join(data_path, 'connector', 'automation-log.jsonl')
        self.approve = approve or (lambda msg: input(msg + '  Type YES to continue: ').strip() == 'YES')
        self.win = None

    def log(self, **kw):
        kw['at'] = time.strftime('%Y-%m-%d %H:%M:%S')
        kw['operator'] = self.operator
        with open(self.log_file, 'a', encoding='utf-8') as f:
            f.write(json.dumps(kw, ensure_ascii=False) + '\n')

    def run(self, recipe):
        validate_recipe(recipe)
        if self.stop.active():
            raise StepFailed('Emergency stop is active. Remove data/connector/STOP after checking the screen.')
        self.log(event='start', recipe=recipe['name'], dry_run=self.dry_run)
        done = []
        for i, step in enumerate(recipe['steps'], 1):
            desc = '%d. %s %s' % (i, step['do'], json.dumps({k: v for k, v in step.items() if k != 'do'}, ensure_ascii=False))
            if self.dry_run:
                self.log(event='would', step=desc)
                done.append(desc)
                continue
            if self.stop.active():
                self.log(event='emergency_stop', step=desc)
                raise StepFailed('Stopped by emergency stop before: ' + desc)
            if step.get('approve') and not self.approve('Approve step ' + desc + '?'):
                self.log(event='declined', step=desc)
                raise StepFailed('Staff declined: ' + desc)
            try:
                self.execute(step)
                self.log(event='ok', step=desc)
                done.append(desc)
            except Exception as e:
                self.log(event='failed', step=desc, error=str(e)[:300])
                raise StepFailed('%s failed: %s' % (desc, e))
        self.log(event='finished', recipe=recipe['name'], dry_run=self.dry_run)
        return done

    def execute(self, s):
        if platform.system() != 'Windows':
            raise StepFailed('Live automation runs only on Windows')
        try:
            from pywinauto import Application, Desktop, keyboard  # free, optional
        except Exception:
            raise StepFailed('pywinauto is not installed: py -m pip install pywinauto')
        d = s['do']
        if d == 'launch':
            Application(backend='uia').start(s['path'])
        elif d in ('wait_window', 'verify_window'):
            self.win = Desktop(backend='uia').window(title_re=s['title_re'])
            self.win.wait('visible', timeout=float(s.get('timeout', 20)))
        elif d == 'type':
            self._win().type_keys(s['text'], with_spaces=True, with_newlines=True, pause=0.02)
        elif d == 'hotkey':
            keyboard.send_keys(s['keys'])
        elif d == 'click':
            crit = {k: s[k] for k in ('auto_id', 'title', 'control_type') if s.get(k)}
            if not crit:
                raise StepFailed('click needs auto_id, title or control_type')
            self._win().child_window(**crit).click_input()
        elif d == 'save_as_new':
            path = s['path']
            if os.path.exists(path):
                raise StepFailed('Refusing to overwrite existing file: ' + path)
            keyboard.send_keys('^s')
            time.sleep(float(s.get('dialog_wait', 1.5)))
            keyboard.send_keys(path.replace('{', '{{}').replace('}', '{}}') + '{ENTER}', with_spaces=True)
            time.sleep(1.5)
            if not os.path.exists(path):
                raise StepFailed('File was not created: ' + path)
        elif d == 'pause':
            time.sleep(float(s.get('seconds', 1)))

    def _win(self):
        if not self.win:
            raise StepFailed('No window selected: add a wait_window step first')
        return self.win

    def record_verification(self, method, recipe_name, by):
        """Call only after a complete live run that staff have checked on screen."""
        f = os.path.join(self.data_path, 'connector', 'verified.json')
        with open(f, 'w', encoding='utf-8') as fh:
            json.dump({'ok': True, 'method': method, 'recipe': recipe_name, 'by': by, 'at': time.strftime('%Y-%m-%d %H:%M')}, fh)
        self.log(event='verified', recipe=recipe_name, method=method)
        return f
