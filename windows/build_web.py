"""Stage only public runtime assets from the canonical checkout."""
from pathlib import Path
import shutil
root = Path(__file__).resolve().parent.parent
dest = root / 'windows' / 'web'
dest.mkdir(exist_ok=True)
for folder in ('css', 'js', 'tex'):
    shutil.copytree(root / folder, dest / folder, dirs_exist_ok=True)
shutil.copyfile(root / 'index.html', dest / 'index.html')
(dest / 'js/env.js').write_text("window.ELKA=window.ELKA||{};window.ELKA.ENV={mode:'local',api:'/api'};")
