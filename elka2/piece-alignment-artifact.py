"""Actual packaged furniture-relative alignment UI; trusted touch/mouse only."""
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
  m.place(p,'console',1100,775)
  first=save(p);ident=first['project']['pieces'][0]['id']
  m.select(p,ident);p.locator('#select-panel [data-field=rotation]').select_option('90');tap(p,p.locator('#apply-piece'))
  tap(p,p.locator('#plan-align-controls summary'));p.locator('#plan-align-mode').select_option('piece')
  assert p.locator('#plan-align-reference').is_disabled() and p.locator('#plan-align-preview').is_disabled()
  assert 'Add another furniture piece' in p.locator('#plan-align-status').inner_text()
  p.locator('#plan-align-mode').select_option('wall');tap(p,p.locator('#plan-align-controls summary'))
  m.place(p,'display',3100,810);stage=save(p);ref=next(x['id'] for x in stage['project']['pieces'] if x['type']=='display')
  m.select(p,ref);p.locator('#select-panel [data-field=rotation]').select_option('90');tap(p,p.locator('#apply-piece'))
  m.place(p,'display',2100,810);m.place(p,'bench',3600,2525)
  tap(p,p.locator('#room-features summary'));p.locator('#feature-type').select_option('door');p.locator('#feature-wall').select_option('south')
  for k,v in [('offset',300),('width',900),('height',2100)]:p.locator('#feature-'+k).fill(str(v))
  tap(p,p.locator('#feature-apply'));base=save(p)
  assert len(base['project']['pieces'])==4 and m.rect(p,ident)==dict(x=500,z=600,w=350,d=1200)
  assert m.rect(p,ref)==dict(x=2600,z=600,w=420,d=1000)
  bench=next(x['id'] for x in base['project']['pieces'] if x['type']=='bench')
  assert m.rect(p,bench)['z']==2300
  m.select(p,ident);box=p.locator('#plan-align-controls');tap(p,box.locator('summary'))
  mode=p.locator('#plan-align-mode');reference=p.locator('#plan-align-reference');relation=p.locator('#plan-align-relation');gap=p.locator('#plan-align-gap');preview=p.locator('#plan-align-preview');apply=p.locator('#plan-align-apply');status=p.locator('#plan-align-status')
  mode.select_option('piece');assert reference.is_visible() and not p.locator('#plan-align-wall').is_visible()
  assert ident not in reference.locator('option').evaluate_all('e=>e.map(x=>x.value)')
  names=reference.locator('option').all_text_contents();assert any(x.startswith('1 · Glass display') for x in names) and any(x.startswith('2 · Glass display') for x in names),names
  def propose(refid,rel,g,valid,enabled,x,z,name):
   reference.select_option(refid);relation.select_option(rel)
   if rel.startswith('align-'):assert gap.is_disabled() and gap.input_value()=='0'
   else:assert gap.is_enabled();gap.fill(str(g))
   tap(p,preview)
   ghost=p.locator('#plan .plan-align-ghost[data-valid='+str(valid).lower()+']');ghost.wait_for(state='visible',timeout=3000)
   assert float(ghost.get_attribute('data-x'))==x and float(ghost.get_attribute('data-z'))==z
   assert apply.is_enabled()==enabled
   assert p.locator('#plan .plan-align-reference').get_attribute('data-reference-id')==refid
   assert save(p)==base and m.rect(p,ident)==dict(x=500,z=600,w=350,d=1200)
   p.locator('#plan').screenshot(path=str(OUT/(name+'-ghost.png')))
   if valid and enabled:p.screenshot(path=str(OUT/(name+'-workspace.png')))
  propose(ref,'align-north',0,True,False,500,600,'edge-noop')
  propose(ref,'west',50,False,False,2200,600,'collision')
  assert status.get_attribute('data-error')=='true'
  propose(bench,'south',0,False,False,500,2750,'door')
  propose(ref,'east',50,True,True,3070,600,'east')
  reference.select_option(bench);assert apply.is_disabled() and p.locator('#plan .plan-align-ghost').count()==0
  propose(ref,'east',50,True,True,3070,600,'east')
  mode.select_option('wall');assert apply.is_disabled() and p.locator('#plan .plan-align-ghost').count()==0
  mode.select_option('piece');propose(ref,'east',50,True,True,3070,600,'east')
  m.select(p,ref);assert apply.is_disabled() and p.locator('#plan .plan-align-ghost').count()==0
  m.select(p,ident);mode.select_option('piece')
  propose(ref,'east',50,True,True,3070,600,'east')
  tap(p,apply);aligned=save(p);assert piece(aligned,ident)==dict(piece(base,ident),x=3070)
  assert [x for x in aligned['project']['pieces'] if x['id']!=ident]==[x for x in base['project']['pieces'] if x['id']!=ident]
  assert aligned['project']['room']==base['project']['room'] and len(aligned['history'])==len(base['history'])+1 and aligned['history'][-1]==base['project']
  old=d.state(p,base['project']);new=d.state(p,aligned['project']);assert old['quote']==new['quote'] and old['bom']['panels']==new['bom']['panels']
  assert next(x for x in new['bom']['pieces'] if x['id']==ident)['position']['x']==3070
  p.locator('#plan').screenshot(path=str(OUT/'east-applied.png'))
  tap(p,p.locator('#undo'));assert save(p)['project']==base['project']
  tap(p,p.locator('#redo'));assert save(p)==aligned
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  mode.select_option('piece');reference.select_option(ref);relation.select_option('east');gap.fill('50');tap(p,preview)
  assert apply.is_disabled();assert p.locator('#plan .plan-align-reference').count()==1 and save(p)==aligned
  p.screenshot(path=str(OUT/'arabic-noop-workspace.png'))
  assert box.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert save(p)==aligned
  tap(p,p.locator('#view-plan'));m.select(p,ident)
  print('PASS furniture-relative alignment '+m.ENGINE+' '+str(m.WIDTH)+' fallback='+str(m.FALLBACK)+': rotated footprints, exact 50mm gap, fixed reference/perpendicular, edge no-op, collision/door, stale reference/selection/mode, one canonical edit, quote/BOM/history, AR/reopen',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if m.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
