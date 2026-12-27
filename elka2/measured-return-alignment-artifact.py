"""Actual measured wall-run alignment on L-room, no gross missing-wall claim, collision and history."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 def boot(notch=True):
  if not p.locator('#welcome').is_visible():tap(p,p.locator('#nav-discover'))
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
  if notch:
   box=p.locator('#room-footprint')
   if not box.evaluate('e=>e.open'):tap(p,box.locator('summary'))
   p.locator('#footprint-shape').select_option('notch');p.locator('#footprint-corner').select_option('north-west');p.locator('#footprint-w').fill('1600');p.locator('#footprint-d').fill('900');tap(p,p.locator('#footprint-apply'))
 def chair(x,z):
  tap(p,p.locator('#studio-library'));tap(p,p.locator('#catalog [data-add=chair]'));c.point(p,x+250,z+275)
  a=c.save(p);assert (a['project']['pieces'][0]['x'],a['project']['pieces'][0]['z'])==(x,z);return a
 wall=p.locator('#plan-align-wall')
 def align(w,gap,valid):
  box=p.locator('#plan-align-controls')
  if not box.evaluate('e=>e.open'):tap(p,box.locator('summary'))
  wall.select_option(w);p.locator('#plan-align-gap').fill(str(gap));tap(p,p.locator('#plan-align-preview'))
  assert p.locator('.plan-align-ghost[data-valid='+str(valid).lower()+']').count()==1
  assert p.locator('#plan-align-apply').is_enabled()==valid
 def verify(base,x,z):
  tap(p,p.locator('#plan-align-apply'));after=c.save(p);assert after['project']['pieces']==[{**base['project']['pieces'][0],'x':x,'z':z}]
  assert after['history']==base['history']+[base['project']] and after['project']['room']==base['project']['room']
  tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)==after
  return after
 boot();base=chair(100,1800)
 align('north',1000,False);assert c.save(p)==base
 assert ('امتداد الجدار' if LANG=='ar' else 'measured wall segment') in p.locator('#plan-align-status').inner_text()
 assert wall.locator('option[value=notch-horizontal]').count()==1 and wall.locator('option[value=notch-vertical]').count()==1
 align('notch-horizontal',100,True);p.locator('#plan').screenshot(path=str(c.OUT/'actual-inner-horizontal-return.png'));after=verify(base,100,1000)
 # Explicit new measured opening blocks the true return; exact no-fit remains atomic.
 tap(p,p.locator('#undo'));current=c.save(p);assert current['project']==base['project']
 box=p.locator('#room-features')
 if not box.evaluate('e=>e.open'):tap(p,box.locator('summary'))
 for k,v in dict(type='door',wall='notch-horizontal',offset=0,width=900,height=2100).items():
  f=p.locator('#feature-'+k)
  if k in ('type','wall'):f.select_option(str(v))
  else:f.fill(str(v))
 tap(p,p.locator('#feature-apply'));door=c.save(p);assert door['project']['room']['features'][0]['wall']=='notch-horizontal'
 align('notch-horizontal',100,False);assert c.save(p)==door
 # Vertical inner return: fixed column blocks gap50, gap200 fits exactly.
 boot();base=chair(2200,100);box=p.locator('#room-columns')
 if not box.evaluate('e=>e.open'):tap(p,box.locator('summary'))
 for k,v in dict(x=1650,z=100,w=100,d=100).items():p.locator('#column-'+k).fill(str(v))
 tap(p,p.locator('#column-apply'));base=c.save(p);assert len(base['project']['room']['columns'])==1
 align('notch-vertical',50,False);assert c.save(p)==base
 align('notch-vertical',200,True);after=verify(base,1800,100)
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==after
 # Rectangular room never retains stale inner return choices.
 boot(False);base=chair(1500,1400);align('north',100,True)
 assert wall.locator('option[value^=notch-]').count()==0
 verify(base,1500,100)
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual missing cardinal wall rejects, both measured inner returns exact, real opening/column conflicts, no stale return options, rectangular unchanged, UndoRedo/reopen')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
