"""Run restored browser suites against a static checkout on port 8765."""
import os,sys,shutil,tempfile,subprocess
from pathlib import Path
tests=Path(__file__).resolve().parent
chrome=os.environ.get('CHROMIUM_PATH') or shutil.which('google-chrome') or shutil.which('chromium')
if not chrome: sys.exit('Set CHROMIUM_PATH to a Chrome executable')
failed=[]
with tempfile.TemporaryDirectory() as folder:
    work=Path(folder)
    shots=work/'shots'
    shots.mkdir()
    paths={'/usr/bin/google-chrome':chrome,'/home/claude/shots':shots,
           '/home/claude/elka/js':tests.parent/'js','/tmp/v2/elka/js':tests/'legacy/baseline',
           '/home/claude/tests':tests/'legacy','/tmp/t10':work,
           '/tmp/test-photo.jpg':tests.parent/'tex/walnut.jpg'}
    files=sorted((tests/'legacy').glob('*.py'))+[tests/'v12'/name for name in ('v12_editor.py','v12_more.py','v12_mandatory_conversation.py')]
    files.extend(tests/'legacy'/name for name in ('keys.js','price_regress.js'))
    for src in files:
        if sys.argv[1:] and src.stem not in sys.argv[1:]: continue
        text=src.read_text(encoding='utf8')
        for key,value in paths.items(): text=text.replace(key,Path(value).as_posix())
        file=work/src.name
        file.write_text(text,encoding='utf8')
        result=subprocess.run([sys.executable if src.suffix=='.py' else 'node',str(file)],capture_output=True,text=True)
        print(src.name,result.returncode,result.stdout,result.stderr,flush=True)
        if result.returncode or 'FAIL ' in result.stdout: failed.append(src.name)
if failed: sys.exit('Failed: '+', '.join(failed))
