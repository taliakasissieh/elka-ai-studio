"""Actual Duplicate piece: measured door/notch pocket fallback, legacy order, no-fit atomic."""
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
 def door(x,w):
  panel=p.locator('#room-features')
  if not panel.evaluate('e=>e.open'):tap(p,panel.locator('summary'))
  for k,v in dict(type='door',wall='north',offset=x,width=w,height=2100).items():
   f=p.locator('#feature-'+k)
   if k in ('type','wall'):f.select_option(str(v))
   else:f.fill(str(v))
  tap(p,p.locator('#feature-apply'))
 def chair(x,z=0):
  tap(p,p.locator('#studio-library'));tap(p,p.locator('#catalog [data-add=chair]'));c.point(p,x+250,z+275)
  placed=c.save(p);orig=placed['project']['pieces'][0];assert len(placed['project']['pieces'])==1 and (orig['x'],orig['z'])==(x,z)
  return placed
 def duplicate(base,x,z=0):
  s.selected(p,base['project']['pieces'][0]['id']);tap(p,p.locator('#duplicate-piece'));after=c.save(p)
  assert len(after['project']['pieces'])==2;first,copy=after['project']['pieces'];assert first==base['project']['pieces'][0] and copy['id']!=first['id']
  assert copy=={**first,'id':copy['id'],'x':x,'z':z}
  assert after['history']==base['history']+[base['project']] and after['project']['room']==base['project']['room']
  assert p.evaluate("""async ([a,b])=>{const m=await import('/model.mjs');return !m.validate(b).length&&Math.abs(m.estimate(b).total-2*m.estimate(a).total)<.001}""",[base['project'],after['project']])
  s.pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)==after
  return after
 boot();duplicate(chair(0),500)
 boot(2600,1000);door(0,500);door(1000,600);door(2100,500);base=chair(1600)
 after=duplicate(base,500);p.locator('#plan').screenshot(path=str(c.OUT/'door-pocket-duplicate.png'))
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==after
 # Genuine 490mm gap must not accept duplicate of 500mm width.
 boot(2600,1000);door(0,500);door(990,610);door(2100,500);base=chair(1600)
 s.selected(p,base['project']['pieces'][0]['id']);tap(p,p.locator('#duplicate-piece'));assert p.locator('#status').get_attribute('data-error')=='true' and c.save(p)==base
 # L-notch + actual fixed obstruction creates second exact x430 pocket.
 boot(2600,1600);shape=p.locator('#room-footprint')
 if not shape.evaluate('e=>e.open'):tap(p,shape.locator('summary'))
 p.locator('#footprint-shape').select_option('notch');p.locator('#footprint-corner').select_option('north-west');p.locator('#footprint-w').fill('430');p.locator('#footprint-d').fill('600');tap(p,p.locator('#footprint-apply'))
 door(930,670);door(2100,500);panel=p.locator('#room-columns')
 if not panel.evaluate('e=>e.open'):tap(p,panel.locator('summary'))
 for k,v in dict(x=0,z=670,w=2600,d=930).items():p.locator('#column-'+k).fill(str(v))
 tap(p,p.locator('#column-apply'));base=chair(1600);assert len(base['project']['room']['columns'])==1 and 'notch' in base['project']['room']
 duplicate(base,430)
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual legacy nearest unchanged, measured door pocket x500 and L-notch x430 exact duplicate, 490mm no-fit atomic, source/quote/history UndoRedo/reopen')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
