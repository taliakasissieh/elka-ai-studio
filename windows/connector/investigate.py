"""Read-only investigation of the installed 2020 Design. It never clicks, types or edits anything.

Produces data/connector/investigation-<date>.md and .json with:
  - candidate executables found under Program Files (and their file/product versions)
  - running processes that look like 2020 Design
  - Windows file associations for .kit / .qwk / .dwg / .dxf
  - optional: a UI Automation control tree of an open 2020 Design window (needs the free pywinauto package)
Then fill in the investigation checklist in docs/CONNECTOR-2020.md with the results.
"""
import csv, glob, io, json, os, platform, subprocess, time


def _run(cmd, timeout=20):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, shell=isinstance(cmd, str))
        return r.stdout.strip()
    except Exception as e:
        return 'error: %s' % type(e).__name__


def find_executables():
    roots = {os.environ.get(k) for k in ('ProgramFiles', 'ProgramFiles(x86)', 'ProgramW6432')} - {None}
    found = []
    for r in roots:
        for d in glob.glob(os.path.join(r, '*2020*')) + glob.glob(os.path.join(r, '*Cyncly*')):
            for exe in glob.glob(os.path.join(d, '**', '*.exe'), recursive=True)[:400]:
                n = os.path.basename(exe).lower()
                if ('design' in n or '2020' in n) and 'unins' not in n and 'update' not in n:
                    found.append(exe)
    return sorted(set(found))


def file_version(path):
    ps = "(Get-Item -LiteralPath '%s').VersionInfo | Select-Object FileVersion,ProductVersion,ProductName,CompanyName | ConvertTo-Json" % path.replace("'", "''")
    out = _run(['powershell', '-NoProfile', '-Command', ps])
    try:
        return json.loads(out)
    except Exception:
        return {'raw': out[:300]}


def running_processes():
    out = _run(['tasklist', '/fo', 'csv', '/nh'])
    procs = []
    for row in csv.reader(io.StringIO(out)):
        if row and ('2020' in row[0] or 'design' in row[0].lower()):
            procs.append({'image': row[0], 'pid': row[1] if len(row) > 1 else ''})
    return procs


def associations():
    return {ext: _run('assoc ' + ext) for ext in ('.kit', '.qwk', '.dwg', '.dxf')}


def uia_tree(title_re, out_file):
    try:
        from pywinauto import Desktop  # free, optional: py -m pip install pywinauto
    except Exception:
        return 'pywinauto not installed (optional): py -m pip install pywinauto'
    try:
        w = Desktop(backend='uia').window(title_re=title_re)
        w.wait('exists', timeout=5)
        w.print_control_identifiers(depth=4, filename=out_file)
        return out_file
    except Exception as e:
        return 'window not found or not inspectable: %s' % type(e).__name__


def run(data_path, exe=None, title_re='.*2020.*'):
    if platform.system() != 'Windows':
        raise SystemExit('Run this on the showroom Windows computer.')
    out_dir = os.path.join(data_path, 'connector')
    os.makedirs(out_dir, exist_ok=True)
    stamp = time.strftime('%Y%m%d-%H%M')
    exes = [exe] if exe else find_executables()
    rep = {'at': time.strftime('%Y-%m-%d %H:%M'), 'windows': platform.platform(), 'executables': [{'path': e, 'version': file_version(e)} for e in exes],
           'running': running_processes(), 'associations': associations(), 'uia_tree': uia_tree(title_re, os.path.join(out_dir, 'uia-tree-%s.txt' % stamp))}
    jp, mp = os.path.join(out_dir, 'investigation-%s.json' % stamp), os.path.join(out_dir, 'investigation-%s.md' % stamp)
    with open(jp, 'w', encoding='utf-8') as f:
        json.dump(rep, f, indent=2)
    lines = ['# 2020 Design investigation - %s' % rep['at'], '', 'Windows: ' + rep['windows'], '', '## Executables found']
    lines += ['- `%s` - %s' % (e['path'], json.dumps(e['version'])) for e in rep['executables']] or ['- none found under Program Files; set connector.design_exe in config.json manually']
    lines += ['', '## Running processes'] + (['- %(image)s (pid %(pid)s)' % p for p in rep['running']] or ['- none (open 2020 Design and run again to inspect its window)'])
    lines += ['', '## File associations'] + ['- %s: %s' % kv for kv in rep['associations'].items()]
    lines += ['', '## UI Automation tree', str(rep['uia_tree']), '', 'Next: complete the checklist in docs/CONNECTOR-2020.md. Nothing was changed by this tool.']
    with open(mp, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    return jp, mp
