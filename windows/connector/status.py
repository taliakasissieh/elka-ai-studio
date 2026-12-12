"""Connection status. "connected" is reported ONLY when a supervised verification run has been recorded."""
import json, os, platform

STATUSES = ('not_connected', 'awaiting_windows', 'connected', 'approval_required', 'automation_unavailable')


def _verification(data_path):
    f = os.path.join(data_path, 'connector', 'verified.json')
    if os.path.exists(f):
        try:
            with open(f, encoding='utf-8') as fh:
                return json.load(fh)
        except Exception:
            return None
    return None


def status(cfg):
    c = cfg.get('connector', {})
    data_path = cfg.get('data_path', 'data')
    out = {'method': None, 'detail': '', 'design_exe': c.get('design_exe') or None, 'design_version': 'V%s%s' % (c.get('design_version') or c.get('design_major') or '13', (' build ' + c['design_build']) if c.get('design_build') else ''),
           'licence_checked': bool(c.get('licence_checked'))}
    if not c.get('enabled', True):
        return dict(out, status='not_connected', detail='Connector disabled in config.json')
    if platform.system() != 'Windows':
        return dict(out, status='awaiting_windows', detail='Runs on the showroom Windows computer')
    exe = c.get('design_exe')
    if not exe or not os.path.exists(exe):
        return dict(out, status='not_connected', detail='2020 Design executable not configured. Run: py -m connector investigate')
    try:
        import pywinauto  # noqa: F401  (optional, free)
        has_uia = True
    except Exception:
        has_uia = False
    ver = _verification(data_path)
    if ver and c.get('verified') and ver.get('ok'):
        return dict(out, status='connected', method=ver.get('method'), detail='Verified %s by %s' % (ver.get('at', '?'), ver.get('by', '?')))
    if not has_uia:
        return dict(out, status='automation_unavailable', method='files', detail='File-based methods available (DXF, CSV reports, instructions). UI automation needs: py -m pip install pywinauto')
    return dict(out, status='approval_required', method='files', detail='Automation recipes must be tested under staff supervision before use')
