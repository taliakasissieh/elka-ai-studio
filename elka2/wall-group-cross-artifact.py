"""Actual flush-mounted floating cabinet and chair plan picking; blocked detach, valid same-wall group move."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
 tap(p,p.locator('#studio-library'));tap(p,p.locator('#catalog [data-add=floating-media]'));c.point(p,250,50)
 first=c.save(p);assert len(first['project']['pieces'])==1
 f=first['project']['pieces'][0];assert (f['type'],f['x'],f['z'],f['rotation'],f['y'])==('floating-media',0,0,0,250)
 if not p.locator('#catalog').is_visible():tap(p,p.locator('#studio-library'))
 tap(p,p.locator('#catalog [data-add=chair]'));c.point(p,2600,1800)
 before=c.save(p);chair=before['project']['pieces'][1];assert chair['type']=='chair'
 panel=p.locator('#plan-group-controls')
 if not panel.evaluate('e=>e.open'):tap(p,panel.locator(':scope > summary'))
 clear=p.locator('#plan-group-clear-members')
 if clear.is_enabled():tap(p,clear)
 tap(p,p.locator('#plan-group-pick-toggle'))
 assert p.locator('#plan').get_attribute('data-group-picking')=='true' and p.locator('#plan-group-pick-banner').is_visible()
 def picked():
  return set(p.locator('#plan-group-pieces input[data-piece-id]:checked').evaluate_all('es=>es.map(e=>e.dataset.pieceId)'))
 c.point(p,f['x']+f['w']/2,f['z']+f['d']/2);assert picked()=={f['id']}
 c.point(p,chair['x']+chair['w']/2,chair['z']+chair['d']/2);assert picked()=={f['id'],chair['id']}
 assert p.locator('#plan [data-piece][aria-pressed=true]').count()==2
 # Group mode click toggles membership, not geometric selection or edit.
 c.point(p,f['x']+f['w']/2,f['z']+f['d']/2);assert picked()=={chair['id']}
 c.point(p,f['x']+f['w']/2,f['z']+f['d']/2);assert picked()=={f['id'],chair['id']}
 assert c.save(p)==before
 # Moving perpendicular to the wall would detach the cabinet. Canonical
 # validation rejects the whole group transaction, not just that member.
 p.locator('#plan-group-dx').fill('0');p.locator('#plan-group-dz').fill('100');tap(p,p.locator('#plan-group-preview'))
 assert p.locator('.plan-group-ghost[data-valid=false]').count()==2 and p.locator('#plan-group-apply').is_disabled()
 p.locator('#plan').screenshot(path=str(c.OUT/'blocked-wall-detach.png'))
 assert c.save(p)==before
 # Along-wall motion keeps rear contact and advances both exactly.
 p.locator('#plan-group-dx').fill('100');p.locator('#plan-group-dz').fill('0');tap(p,p.locator('#plan-group-preview'))
 assert p.locator('.plan-group-ghost[data-valid=true]').count()==2 and p.locator('#plan-group-apply').is_enabled()
 p.locator('#plan').screenshot(path=str(c.OUT/'valid-wall-shift.png'))
 tap(p,p.locator('#plan-group-apply'));after=c.save(p)
 a,b=after['project']['pieces'];assert a['id']==f['id'] and b['id']==chair['id']
 assert a['x']==f['x']+100 and a['z']==f['z'] and b['x']==chair['x']+100 and b['z']==chair['z']
 assert after['history']==before['history']+[before['project']] and after['future']==[]
 assert p.evaluate("""async ([a,b])=>{const m=await import('/model.mjs');return m.validate(b).length===0&&m.estimate(a).total===m.estimate(b).total&&m.bom(b).pieces[0].mounting.wallRunId==='north'}""",[before['project'],after['project']])
 assert p.locator('#plan').get_attribute('data-group-picking')=='false' and picked()==set()
 tap(p,p.locator('#undo'));assert c.save(p)['project']==before['project'];tap(p,p.locator('#redo'));assert c.save(p)==after
 assert p.locator('#plan').get_attribute('data-group-picking')=='false' and picked()==set()
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==after
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual flush floating media + chair group pick, invalid detach both rejected, valid +100 same-wall group move, exact mount/quote/history UndoRedo/reopen, no stale group')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
