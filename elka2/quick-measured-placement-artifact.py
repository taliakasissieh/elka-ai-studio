"""Actual standard and configured Quick place: historical ordering, measured fallback, no-fit/undo/reopen."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 def boot(w=5000,d=4000):
  if not p.locator('#welcome').is_visible():tap(p,p.locator('#nav-discover'))
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
  if w!=5000 or d!=4000:
   for k,v in dict(w=w,d=d).items():p.locator('#room-'+k).fill(str(v))
   tap(p,p.locator('#room-apply'))
 def column(x,w,z=0,d=1000):
  panel=p.locator('#room-columns')
  if not panel.evaluate('e=>e.open'):tap(p,panel.locator('summary'))
  for k,v in dict(x=x,z=z,w=w,d=d).items():p.locator('#column-'+k).fill(str(v))
  tap(p,p.locator('#column-apply'))
 def door(x,w):
  panel=p.locator('#room-features')
  if not panel.evaluate('e=>e.open'):tap(p,panel.locator('summary'))
  for k,v in dict(type='door',wall='north',offset=x,width=w,height=2100).items():
   f=p.locator('#feature-'+k)
   if k in ('type','wall'):f.select_option(str(v))
   else:f.fill(str(v))
  tap(p,p.locator('#feature-apply'))
 def quick(configured=False):
  tap(p,p.locator('#studio-library'))
  b=p.locator('#catalog-configure-toggle')
  if (b.get_attribute('aria-pressed')=='true')!=configured:tap(p,b)
  tap(p,p.locator('#catalog [data-add=chair]'))
  if configured:tap(p,p.locator('#library-config-use'))
  tap(p,p.locator('#quick-place'))
 def verify(base,x,z=0):
  placed=c.save(p);assert len(placed['project']['pieces'])==1
  chair=placed['project']['pieces'][0];assert (chair['x'],chair['z'],chair['w'],chair['d'],chair['rotation'],chair['finish'])==(x,z,500,550,0,'oak')
  assert placed['project']['room']==base['project']['room'] and placed['history']==base['history']+[base['project']] and placed['future']==[]
  tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)==placed
  return placed
 # Prior success remains exactly first legacy candidate.
 boot();base=c.save(p);quick();verify(base,0)
 # Measured columns leave only exact 500 mm wide off-grid strip.
 boot(1600,1000);column(0,430);column(930,670);base=c.save(p);assert len(base['project']['room']['columns'])==2
 quick();placed=verify(base,430);p.locator('#plan').screenshot(path=str(c.OUT/'column-exact-quick-placement.png'))
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==placed
 # Measured door reserves create an exact off-grid pocket; both standard
 # and configured placement now sample the actual reserve edges.
 for configured in (False,True):
  boot(1600,1000);door(0,500);door(1000,600);base=c.save(p);assert len(base['project']['room']['features'])==2
  quick(configured);verify(base,500)
 # A measured missing corner contributes its exact inner edge. The one
 # remaining valid pocket is 570×600 mm, not sampled by the old grid.
 boot(2000,1600)
 shape=p.locator('#room-footprint')
 if not shape.evaluate('e=>e.open'):tap(p,shape.locator('summary'))
 p.locator('#footprint-shape').select_option('notch');p.locator('#footprint-corner').select_option('north-west')
 p.locator('#footprint-w').fill('430');p.locator('#footprint-d').fill('600');tap(p,p.locator('#footprint-apply'))
 column(1000,1000,0,1600);column(0,1000,600,1000)
 base=c.save(p);assert base['project']['room']['notch']=={'corner':'north-west','w':430,'d':600}
 quick();verify(base,430,50)
 # Genuine 490 mm obstructed gap cannot accept a 500 mm chair.
 boot(1600,1000);column(0,430);column(920,680);base=c.save(p);quick()
 assert p.locator('#status').get_attribute('data-error')=='true' and c.save(p)==base
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual historical quick x0, exact measured column x430, door reserve x500 standard+configured, no-fit490 unchanged, single history UndoRedo/reopen')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
