"""py -m connector <command>   (run from the ELKA-AI folder)

  status                                  show the connection status (never "connected" without a verified run)
  investigate [--exe PATH]                read-only discovery of the installed 2020 Design
  dxf SPEC.json OUT.dxf                   floor plan to import into 2020 Design and trace
  instructions SPEC.json OUT.html         step-by-step build sheet for a designer
  import-report REPORT.csv MAPPING.json   match a 2020 CSV report to the ELKA catalogue (from the local database)
  run RECIPE.json [--live]                run a supervised automation recipe (dry run unless --live)
  stop | clear-stop                       set or clear the emergency stop
"""
import argparse, json, os, sqlite3, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from server.elka_server import load_config  # noqa: E402
from connector import automation, dxf_export, instructions, investigate, report_import, status  # noqa: E402


def products_from_db(cfg):
    db = os.path.join(cfg['data_path'], 'elka.sqlite')
    if not os.path.exists(db):
        return []
    c = sqlite3.connect(db)
    try:
        r = c.execute('SELECT data FROM settings WHERE id=1').fetchone()
    finally:
        c.close()
    return (json.loads(r[0]).get('products') or []) if r else []


def main(argv=None):
    ap = argparse.ArgumentParser(prog='py -m connector', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cmd')
    ap.add_argument('args', nargs='*')
    ap.add_argument('--exe')
    ap.add_argument('--live', action='store_true')
    a = ap.parse_args(argv)
    cfg = load_config()
    if a.cmd == 'status':
        print(json.dumps(status.status(cfg), indent=2))
    elif a.cmd == 'investigate':
        for p in investigate.run(cfg['data_path'], a.exe):
            print('Written: ' + p)
    elif a.cmd in ('dxf', 'instructions'):
        src, dst = a.args
        with open(src, encoding='utf-8') as f:
            spec = json.load(f)
        out = dxf_export.spec_to_dxf(spec) if a.cmd == 'dxf' else instructions.spec_to_html(spec)
        with open(dst, 'w', encoding='utf-8', newline='') as f:
            f.write(out)
        print('Written: ' + dst)
    elif a.cmd == 'import-xml':
        print(json.dumps(report_import.read_app_integration_xml(open(a.args[0], 'rb').read()), indent=2, ensure_ascii=False))
    elif a.cmd == 'import-report':
        rep, mp = a.args
        with open(rep, encoding='utf-8-sig') as f:
            lines = report_import.parse_report(f.read(), report_import.load_mapping(mp))
        print(json.dumps(report_import.match_catalogue(lines, products_from_db(cfg)), indent=2, ensure_ascii=False))
    elif a.cmd == 'run':
        with open(a.args[0], encoding='utf-8') as f:
            recipe = json.load(f)
        if a.live:
            automation.v13_preflight(cfg, recipe)
        r = automation.Runner(cfg['data_path'], dry_run=not a.live, operator=os.environ.get('USERNAME', 'staff'))
        for step in r.run(recipe):
            print(('Would do: ' if not a.live else 'Done: ') + step)
    elif a.cmd == 'stop':
        automation.EmergencyStop(cfg['data_path']).trigger('command line')
        print('Emergency stop set.')
    elif a.cmd == 'clear-stop':
        automation.EmergencyStop(cfg['data_path']).clear()
        print('Emergency stop cleared.')
    else:
        ap.print_help()


if __name__ == '__main__':
    main()
