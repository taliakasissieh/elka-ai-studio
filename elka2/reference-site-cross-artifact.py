"""Actual integrated reference underlay + measured site draft/commit, privacy pass."""
import os,sys,pathlib,importlib.util,io,zipfile,json
from PIL import Image
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'));initial=c.save(p)
 tap(p,p.locator('#plan-reference-controls summary'))
 stream=io.BytesIO();Image.new('RGB',(160,100),(120,160,180)).save(stream,format='PNG')
 p.locator('#plan-reference-file').set_input_files({'name':'synthetic-private-layout.png','mimeType':'image/png','buffer':stream.getvalue()})
 p.locator('#plan-reference-fields').wait_for(state='visible')
 for k,v in dict(w=4500,d=3000,x=150,z=200).items():p.locator('#plan-reference-'+k).fill(str(v))
 tap(p,p.locator('#plan-reference-apply'));image=p.locator('#plan image[data-reference-underlay=image]')
 href=image.get_attribute('href');assert href.startswith('data:image/png;base64,')
 assert [image.get_attribute(k) for k in ['x','y','width','height']]==['150','200','4500','3000']
 # Actual measured column draft + two redraws; reference is neither a model nor an obstruction.
 tap(p,p.locator('#room-columns summary'))
 for k,v in dict(x=2300,z=1900,w=300,d=300).items():p.locator('#column-'+k).fill(str(v))
 tap(p,p.locator('#lang'));assert p.locator('#column-x').input_value()=='2300' and image.get_attribute('href')==href
 tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-open'));tap(p,p.locator('#view-plan'))
 assert p.locator('#column-x').input_value()=='2300' and image.get_attribute('href')==href
 assert c.save(p)==initial
 tap(p,p.locator('#column-apply'));col=c.save(p);assert len(col['project']['room']['columns'])==1 and col['history']==[initial['project']]
 assert image.get_attribute('href')==href and p.locator('#plan [data-column-footprint]').count()==1
 # Underlay survives canonical Undo/Redo, actual editing drafts do not.
 tap(p,p.locator('#undo'));assert image.get_attribute('href')==href and c.save(p)['project']==initial['project']
 tap(p,p.locator('#redo'));assert image.get_attribute('href')==href and c.save(p)==col
 p.locator('#plan').screenshot(path=str(c.OUT/'site-reference-plan.png'))
 # Exact exported/local persisted JSON and technical ZIP contain no reference filename/pixels.
 assert p.evaluate("""()=>Object.keys(localStorage).every(k=>!localStorage.getItem(k).includes('data:image/png;base64,')&&!localStorage.getItem(k).includes('synthetic-private-layout.png'))""")
 more=p.locator('#workspace-more-tools')
 if more.locator('summary').is_visible() and not more.evaluate('e=>e.open'):tap(p,more.locator('summary'))
 with p.expect_download() as d:tap(p,p.locator('#export-technical'))
 with zipfile.ZipFile(d.value.path()) as z:
  assert json.loads(z.read('project.json'))['project']==col['project']
  assert all(b'data:image/png;base64,' not in z.read(n) and b'synthetic-private-layout.png' not in z.read(n) for n in z.namelist())
 # Reopen a saved project explicitly, no pixel reference follows it.
 tap(p,p.locator('#nav-projects'));tap(p,p.locator('[data-open-saved]').first);tap(p,p.locator('#view-plan'))
 assert image.count()==0 and c.save(p)==col
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual local underlay exact scale + measured column draft across language/nav; actual column commit/UndoRedo, no storage/ZIP leakage, saved reopen clears')
 ctx.close()
with c.a.serve(DIST) as origin,sync_playwright() as pw:
 b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
 try:run(b,origin)
 finally:b.close()
