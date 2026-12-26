"""Packaged precise wall alignment, genuine touch taps and native move regression."""
import importlib.util,json,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('movement',SRC/'plan-movement-artifact.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
r=m.r;d=m.d;tap=m.tap;save=m.snap_saved;piece=m.model_piece;OUT=m.OUT
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,m.FALLBACK,False,m.TOUCH)
 try:
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
  m.place(p,'console',1100,775);m.place(p,'display',4500,810)
  tap(p,p.locator('#room-features summary'));p.locator('#feature-type').select_option('door');p.locator('#feature-wall').select_option('south')
  for k,v in [('offset',300),('width',900),('height',2100)]:p.locator('#feature-'+k).fill(str(v))
  tap(p,p.locator('#feature-apply'))
  initial=save(p);ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='console')
  ob=next(x['id'] for x in initial['project']['pieces'] if x['type']=='display')
  m.select(p,ident);p.locator('#select-panel [data-field=rotation]').select_option('90');tap(p,p.locator('#apply-piece'))
  base=save(p);assert piece(base,ident)['rotation']==90 and piece(base,ident)['x']==500 and piece(base,ident)['z']==600
  box=p.locator('#plan-align-controls');assert box.is_visible()
  tap(p,box.locator('summary'))
  wall=p.locator('#plan-align-wall');gap=p.locator('#plan-align-gap');preview=p.locator('#plan-align-preview');apply=p.locator('#plan-align-apply')
  status=p.locator('#plan-align-status')
  def propose(w,g,valid,enabled):
   wall.select_option(w);gap.fill(str(g));assert apply.is_disabled()
   tap(p,preview)
   ghost=p.locator('#plan .plan-align-ghost[data-valid='+str(valid).lower()+']')
   ghost.wait_for(state='visible',timeout=3000)
   assert apply.is_enabled()==enabled
   assert save(p)==base
   assert m.rect(p,ident)['x']==500 and m.rect(p,ident)['z']==600
   p.locator('#plan').screenshot(path=str(OUT/(w+'-ghost.png')))
   if valid: p.screenshot(path=str(OUT/(w+'-workspace.png')))
  propose('east',50,False,False)
  assert status.get_attribute('data-error')=='true'
  propose('south',0,False,False)
  propose('north',50,True,True)
  # Changing input invalidates previously approved ghost.
  gap.fill('51');assert apply.is_disabled();assert p.locator('#plan .plan-align-ghost').count()==0
  propose('north',50,True,True)
  p.keyboard.press('Escape');assert apply.is_disabled() and p.locator('#plan .plan-align-ghost').count()==0;assert save(p)==base
  propose('north',50,True,True)
  tap(p,apply);aligned=save(p);assert piece(aligned,ident)==dict(piece(base,ident),z=50)
  assert p.locator('#plan .plan-align-ghost').count()==0
  p.locator('#plan').screenshot(path=str(OUT/'north-applied.png'))
  assert piece(aligned,ob)==piece(base,ob)
  assert len(aligned['history'])==len(base['history'])+1 and aligned['history'][-1]==base['project']
  old=d.state(p,base['project']);new=d.state(p,aligned['project'])
  assert old['quote']==new['quote'] and old['bom']['panels']==new['bom']['panels']
  assert next(x for x in new['bom']['pieces'] if x['id']==ident)['position']['z']==50
  # No-op never creates undo history.
  tap(p,preview);assert apply.is_disabled();assert save(p)==aligned
  tap(p,p.locator('#undo'));assert save(p)['project']==base['project'];assert 'Furniture aligned.' not in status.inner_text()
  tap(p,p.locator('#redo'));assert save(p)==aligned
  # View-only controls, language and reopening preserve the edit.
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert box.locator('summary').inner_text()!='Align selected to wall'
  assert box.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert save(p)==aligned
  tap(p,p.locator('#view-plan'));m.select(p,ident)
  # Existing real move still maps rotated footprint correctly.
  m.arm(p,True);m.set_grid(p,50,False);g=m.Gesture(ctx,p,'cdp' if m.ENGINE=='chromium' and m.TOUCH else 'mouse')
  m.drag(p,g,ident,(1000,1300),screenshot='after-alignment-move.png')
  moved=save(p);assert piece(moved,ident)==dict(piece(aligned,ident),x=1000,z=1300)
  assert moved['history'][-1]==aligned['project']
  print('PASS wall alignment '+m.ENGINE+' '+str(m.WIDTH)+' fallback='+str(m.FALLBACK)+'; collision and measured door rejection, exact 50mm gap rotated90, stale/no-op, one edit undo/redo, quote/BOM, AR/reopen, actual '+g.kind+' move',flush=True)
 finally:
  ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if m.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
