"""Actual wall-only tap end clamp, unique measured run, no hidden rotation/alternate, exact canonical history."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 def boot():
  if not p.locator('#welcome').is_visible():tap(p,p.locator('#nav-discover'))
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
 def arm(kind,configured=False,rot=0):
  if not p.locator('#catalog').is_visible():tap(p,p.locator('#studio-library'))
  b=p.locator('#catalog-configure-toggle')
  if (b.get_attribute('aria-pressed')=='true')!=configured:tap(p,b)
  tap(p,p.locator('#catalog [data-add='+kind+']'))
  if configured:
   p.locator('#library-config-rotation').select_option(str(rot));tap(p,p.locator('#library-config-use'))
 def verify(base,expected,run):
  after=c.save(p);assert len(after['project']['pieces'])==1
  v=after['project']['pieces'][0];assert (v['type'],v['x'],v['z'],v['rotation'],v.get('y',0))==expected
  assert after['project']['room']==base['project']['room'] and after['history']==base['history']+[base['project']]
  assert p.evaluate("""async ([p,r])=>{const m=await import('/model.mjs'),q=m.bom(p).pieces[0];return !m.validate(p).length&&(q.cladding?.wallRunId??q.mounting?.wallRunId)===r&&m.estimate(p).items[0].priceStatus==='excluded'}""",[after['project'],run])
  tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)==after
  return after
 boot();base=c.save(p);arm('wall-cladding');c.point(p,250,50);first=verify(base,('wall-cladding',0,0,0,0),'north')
 p.locator('#plan').screenshot(path=str(c.OUT/'north-flush-plan.png'))
 # Actual ambiguous corner refused, then unique far end accepted.
 boot();base=c.save(p);arm('wall-cladding');c.point(p,100,100)
 assert p.locator('#status').get_attribute('data-error')=='true' and c.save(p)==base
 c.point(p,4750,50);verify(base,('wall-cladding',3800,0,0,0),'north')
 # Configured rotation may not silently override the nearer physical wall.
 boot();base=c.save(p);arm('floating-media',True,0);c.point(p,50,100)
 assert p.locator('#status').get_attribute('data-error')=='true' and p.locator('#configured-placement-panel').is_visible() and c.save(p)==base
 c.point(p,250,50);floating=verify(base,('floating-media',0,0,0,250),'north')
 # Real measured opening blocks clamped location; identical pending tap can
 # still place at a different explicitly tapped valid location.
 boot();panel=p.locator('#room-features')
 if not panel.evaluate('e=>e.open'):tap(p,panel.locator('summary'))
 for k,v in dict(type='window',wall='north',offset=0,width=1000,sill=0,height=1000).items():
  f=p.locator('#feature-'+k)
  if k in ('type','wall'):f.select_option(str(v))
  else:f.fill(str(v))
 tap(p,p.locator('#feature-apply'));base=c.save(p);assert len(base['project']['room']['features'])==1
 arm('wall-cladding');c.point(p,250,50);assert p.locator('#status').get_attribute('data-error')=='true' and c.save(p)==base
 c.point(p,4750,50);verify(base,('wall-cladding',3800,0,0,0),'north')
 # Actual measured L-return, same-wall end snap and correct BOM wall run.
 boot();shape=p.locator('#room-footprint')
 if not shape.evaluate('e=>e.open'):tap(p,shape.locator('summary'))
 p.locator('#footprint-shape').select_option('notch');p.locator('#footprint-corner').select_option('north-west');p.locator('#footprint-w').fill('1600');p.locator('#footprint-d').fill('1400');tap(p,p.locator('#footprint-apply'))
 base=c.save(p);arm('wall-cladding');c.point(p,250,1450);inner=verify(base,('wall-cladding',0,1400,0,0),'notch-horizontal')
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==inner
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual same-wall flush ends, ambiguous corner and incompatible configured rotation refused, measured opening blocked, actual L-return exact BOM wall run, UndoRedo/reopen')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
