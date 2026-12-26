"""Actual packaged atomic group movement. Native taps and CDP touch drag in Chromium."""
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
  m.place(p,'console',1100,775);initial=save(p);a=initial['project']['pieces'][0]['id'];m.select(p,a)
  p.locator('#select-panel [data-field=rotation]').select_option('90');tap(p,p.locator('#apply-piece'))
  m.place(p,'console',1500,775);second=save(p);b_=next(x['id'] for x in second['project']['pieces'] if x['id']!=a);m.select(p,b_)
  p.locator('#select-panel [data-field=rotation]').select_option('90');tap(p,p.locator('#apply-piece'))
  m.place(p,'display',2200,810)
  tap(p,p.locator('#room-features summary'));p.locator('#feature-type').select_option('door');p.locator('#feature-wall').select_option('south')
  for k,v in [('offset',300),('width',1200),('height',2100)]:p.locator('#feature-'+k).fill(str(v))
  tap(p,p.locator('#feature-apply'));base=save(p)
  assert len(base['project']['pieces'])==3
  assert m.rect(p,a)==dict(x=500,z=600,w=350,d=1200) and m.rect(p,b_)==dict(x=900,z=600,w=350,d=1200)
  ob=next(x['id'] for x in base['project']['pieces'] if x['type']=='display')
  m.select(p,a);box=p.locator('#plan-group-controls')
  dx=p.locator('#plan-group-dx');dz=p.locator('#plan-group-dz');preview=p.locator('#plan-group-preview');apply=p.locator('#plan-group-apply');status=p.locator('#plan-group-status')
  def opened():
   if not box.evaluate('e=>e.open'):
    tap(p,box.locator('summary'))
    selected=p.locator('#piece-select').input_value()
    p.wait_for_function('id=>Array.from(document.querySelectorAll("#plan-group-pieces input")).some(e=>e.dataset.pieceId===id&&e.checked)',arg=selected,timeout=3000)
   box.locator('#plan-group-pieces input').first.wait_for(state='visible')
  def check(ident,on):
   loc=p.locator('#plan-group-pieces input[data-piece-id='+json.dumps(ident)+']')
   if loc.is_checked()!=on:tap(p,loc)
   assert loc.is_checked()==on
  opened();check(a,True);check(b_,False);check(ob,False);assert preview.is_disabled() and apply.is_disabled()
  check(b_,True);assert preview.is_enabled()
  def propose(x,z,valid,enabled,label,model=base):
   dx.fill(str(x));dz.fill(str(z));assert apply.is_disabled()
   tap(p,preview);assert apply.is_enabled()==enabled
   ghosts=p.locator('#plan .plan-group-ghost[data-valid='+str(valid).lower()+']')
   assert ghosts.count()==2
   assert p.locator('#plan .plan-group-member').count()==2
   for ident in [a,b_]:
    ghost=p.locator('#plan .plan-group-ghost[data-piece-id='+json.dumps(ident)+']')
    old=piece(model,ident);assert int(ghost.get_attribute('data-x'))==old['x']+x and int(ghost.get_attribute('data-z'))==old['z']+z
   assert save(p)==model
   for ident in [a,b_]:
    old=piece(model,ident);assert m.rect(p,ident)['x']==old['x'] and m.rect(p,ident)['z']==old['z']
   p.locator('#plan').screenshot(path=str(OUT/(label+'-ghost.png')))
   if valid and enabled:p.screenshot(path=str(OUT/(label+'-workspace.png')))
  propose(0,0,True,False,'noop')
  propose(800,0,False,False,'collision')
  assert status.get_attribute('data-error')=='true'
  propose(0,2150,False,False,'door')
  propose(-600,0,False,False,'outside')
  propose(400,0,True,True,'peer-old-position')
  # View-only magnification and physical pan preserve the exact proposal.
  fit=p.locator('#plan').get_attribute('viewBox')
  tap(p,p.locator('#plan-zoom-in'));tap(p,p.locator('#plan-zoom-in'));tap(p,p.locator('#plan-pan-left'))
  assert p.locator('#plan').get_attribute('viewBox')!=fit and apply.is_enabled()
  for ident in [a,b_]:
   ghost=p.locator('#plan .plan-group-ghost[data-piece-id='+json.dumps(ident)+']')
   assert int(ghost.get_attribute('data-x'))==piece(base,ident)['x']+400 and int(ghost.get_attribute('data-z'))==600
  assert save(p)==base
  tap(p,p.locator('#plan-fit'));assert p.locator('#plan').get_attribute('viewBox')==fit and apply.is_enabled()
  box.screenshot(path=str(OUT/'group-selected-controls.png'))
  dx.fill('401');assert apply.is_disabled() and p.locator('#plan .plan-group-ghost').count()==0
  propose(400,0,True,True,'peer-old-position')
  check(b_,False);assert apply.is_disabled() and p.locator('#plan .plan-group-ghost').count()==0
  check(b_,True);propose(400,0,True,True,'peer-old-position')
  p.keyboard.press('Escape');assert apply.is_disabled() and p.locator('#plan .plan-group-ghost').count()==0;assert save(p)==base
  opened();check(a,True);check(b_,True);check(ob,False)
  # Explicit panel selection and view changes must invalidate stale preview, not commit.
  propose(400,0,True,True,'peer-old-position');m.select(p,ob)
  assert apply.is_disabled() and p.locator('#plan .plan-group-ghost').count()==0
  m.select(p,a);opened();check(a,True);check(b_,True);check(ob,False)
  propose(400,0,True,True,'peer-old-position');tap(p,p.locator('#view-3d'))
  assert box.is_hidden() and p.locator('#plan .plan-group-ghost').count()==0
  tap(p,p.locator('#view-plan'));assert apply.is_disabled();opened();check(a,True);check(b_,True);check(ob,False)
  propose(400,0,True,True,'peer-old-position');m.arm(p,True)
  assert apply.is_disabled() and box.evaluate('e=>!e.open') and p.locator('#plan .plan-group-ghost').count()==0
  m.arm(p,False);opened();check(a,True);check(b_,True);check(ob,False);propose(400,0,True,True,'peer-old-position')
  tap(p,apply);moved=save(p)
  assert piece(moved,a)==dict(piece(base,a),x=900) and piece(moved,b_)==dict(piece(base,b_),x=1300)
  assert piece(moved,ob)==piece(base,ob) and moved['project']['room']==base['project']['room']
  assert len(moved['history'])==len(base['history'])+1 and moved['history'][-1]==base['project']
  old=d.state(p,base['project']);new=d.state(p,moved['project']);assert old['quote']==new['quote'] and old['bom']['panels']==new['bom']['panels']
  assert next(x for x in new['bom']['pieces'] if x['id']==a)['position']['x']==900
  assert next(x for x in new['bom']['pieces'] if x['id']==b_)['position']['x']==1300
  p.locator('#plan').screenshot(path=str(OUT/'group-applied.png'))
  tap(p,p.locator('#undo'));assert save(p)['project']==base['project']
  tap(p,p.locator('#redo'));assert save(p)==moved
  opened();check(a,True);check(b_,True);check(ob,False)
  propose(-400,0,True,True,'negative',moved);tap(p,apply);returned=save(p)
  assert returned['project']==base['project'] and len(returned['history'])==len(moved['history'])+1
  tap(p,p.locator('#undo'));assert save(p)['project']==moved['project'];tap(p,p.locator('#redo'));assert save(p)==returned
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert box.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  opened();check(a,True);check(b_,True);check(ob,False);dx.fill('-100');dz.fill('0');tap(p,preview)
  assert dx.input_value()=='-100' and apply.is_enabled() and 'معاينة صالحة' in status.inner_text()
  assert p.locator('#plan .plan-group-ghost').count()==2 and save(p)==returned
  box.screenshot(path=str(OUT/'group-arabic-controls.png'))
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert save(p)==returned
  tap(p,p.locator('#view-plan'));m.select(p,a)
  assert p.locator('#plan .plan-group-ghost').count()==0
  print('PASS atomic group move '+m.ENGINE+' '+str(m.WIDTH)+' fallback='+str(m.FALLBACK)+': two rotated members into old peer position, exact signed delta, no-op, collision/door/outside, stale input/checkbox/selection/mode/Escape, one history entry, quote/BOM, AR/reopen',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if m.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
