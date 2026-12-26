"""Actual packaged manual table profile, price disclosure and real room/detail images."""
import importlib.util,json,pathlib,sys,os
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('staging',SRC/'tabletop-styling-artifact.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
r=a.r;d=a.d;click=a.click;store=a.store;OUT=a.OUT;FALLBACK=a.FALLBACK;KIND=a.KIND
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True);quality='concept' if FALLBACK else 'enhanced'
 try:
  room={'w':4500,'d':4500,'h':2700} if KIND=='dining' else {'w':5000,'d':4200,'h':2700};choice='service' if KIND=='dining' else 'media';type_='dining-table' if KIND=='dining' else 'coffee-table'
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option(KIND)
  for k,v in [('width','w'),('depth','d'),('height','h')]:p.locator('#brief-'+k).fill(str(room[v]))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('10000')
  click(p,p.locator('#brief-generate'))
  p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  if p.locator('[data-option]').get_attribute('data-option')!=choice:click(p,p.locator('[data-select-option="'+choice+'"]'))
  p.wait_for_function("id=>document.querySelector('[data-option]')?.dataset.option===id&&document.querySelector('.brief-render img')?.complete",arg=choice,timeout=60000)
  click(p,p.locator('[data-option]'));p.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(p);q=saved['project'];state=d.state(p,q);table=next(x for x in q['pieces'] if x['type']==type_);ident=table['id']
  assert 'tableProfile' not in table and not state['quote'].get('unquotedTableProfiles')
  assert state['quote']['total']==(4816.96 if KIND=='dining' else 6653.32)
  assert saved['budget']==10000
  if KIND=='dining':assert p.locator('#studio-budget-status').get_attribute('data-state')=='within'
  d.choose(p,ident);profile=p.locator('#table-profile');apply=p.locator('#table-profile-apply')
  assert profile.input_value()=='rectangular' and apply.is_disabled()
  def detail(label,project):
   click(p,p.locator('#render-selected-detail'));dlg,im,stage=d.ready(p,quality,ident);source=im.get_attribute('src');sz=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
   assert d.expected(p,project,ident,{},width=sz[0],height=sz[1])['dataURL']==source
   assert stage.get_attribute('data-table-styling')=='false'
   store(label,source);click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));return source
  def room_render(label,project):
   click(p,p.locator('#render-current-room'));dlg,im,stage=a.ready(p,not FALLBACK,not FALLBACK,not FALLBACK)
   source=im.get_attribute('src');store(label,source)
   if not FALLBACK:
    meta=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
    assert meta['tableStyling']['pieces']==1 and meta['tableStyling']['settings']>=(4 if KIND=='dining' else 0)
    assert meta['displayStyling']['pieces']==2
   click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));return source
  old_detail=detail('rectangular-detail',q);old_room=room_render('rectangular-room',q)
  assert r.base.save(p)==saved
  profile.select_option('rounded');assert apply.is_enabled();assert r.base.save(p)==saved
  click(p,apply);rounded=r.base.save(p);rq=rounded['project'];rs=d.state(p,rq)
  assert next(x for x in rq['pieces'] if x['id']==ident)==dict(table,tableProfile='rounded')
  assert rounded['history'][-1]==q and len(rounded['history'])==len(saved['history'])+1
  assert rs['quote']['total']==state['quote']['total']
  assert rs['quote']['unquotedTableProfiles']==[{'id':ident,'type':type_,'tableProfile':'rounded','reason':'ROUNDED_TABLE_MACHINING_UNQUOTED'}]
  assert next(x for x in rs['quote']['items'] if x['id']==ident)['tableProfilePriceStatus']=='unquoted-rounded-table-profile'
  assert any(x['id']==ident and x['code']=='ROUNDED_TABLE_MACHINING_TEMPLATE_REQUIRED' for x in rs['bom']['issues'])
  assert rs['bom']['panels']==state['bom']['panels']
  assert p.locator('[data-unquoted-table-profiles=true]').is_visible() and p.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  p.locator('#table-profile-controls').scroll_into_view_if_needed();p.screenshot(path=str(OUT/'rounded-control-workspace.png'))
  p.locator('#table-profile-controls').screenshot(path=str(OUT/'rounded-controls.png'))
  new_detail=detail('rounded-detail',rq);new_room=room_render('rounded-room',rq);assert new_detail!=old_detail and new_room!=old_room
  assert r.base.save(p)==rounded and d.state(p,rq)==rs
  # Rounded staging must fit the canonical tabletop; actual conservative collision footprint unchanged.
  geo=p.evaluate("""async v=>{const m=await import('/model.mjs'),a=await import('/architectural-scene.mjs'),r=await import('/render.mjs'),p=v.q.pieces.find(x=>x.id===v.id);return{plan:m.tableProfilePlan(p),bounds:m.bounds(p),style:a.tableStylingPlan(v.q),parts:[...new Set(r.detailGeometry(v.q,{focusId:v.id}).faces.map(x=>x.part))]}}""",{'q':rq,'id':ident})
  assert geo['plan']['radiusMm']>0 and geo['plan']['profile']=='rounded'
  glyph=p.locator('#plan [data-piece='+ident+']')
  assert glyph.get_attribute('data-table-profile')=='rounded'
  rect=glyph.locator('[data-reserved-footprint=true]');assert float(rect.get_attribute('width'))==geo['bounds']['w'] and float(rect.get_attribute('height'))==geo['bounds']['d']
  p.locator('#plan').screenshot(path=str(OUT/'rounded-plan.png'))
  assert geo['bounds']['w']==table['w'] and geo['bounds']['d']==table['d']
  assert len(geo['style']['settings'])>=(4 if KIND=='dining' else 0)
  (OUT/'rounded-plan.json').write_text(json.dumps(geo,indent=2))
  # Canonical dimension, finish, 180° rotation preserve manual profile.
  d.choose(p,ident);p.locator('#select-panel [data-field=w]').fill(str(table['w']-40))
  newfinish='oak' if table['finish']!='oak' else 'walnut'
  p.locator('#select-panel [data-field=finish]').select_option(newfinish);p.locator('#select-panel [data-field=rotation]').select_option(str((table['rotation']+180)%360));click(p,p.locator('#apply-piece'))
  edited=r.base.save(p);assert next(x for x in edited['project']['pieces'] if x['id']==ident)==dict(table,tableProfile='rounded',w=table['w']-40,finish=newfinish,rotation=(table['rotation']+180)%360)
  assert edited['history'][-1]==rq and d.state(p,edited['project'])['quote']['total']!=rs['quote']['total']
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==rq;click(p,p.locator('#redo'));assert r.base.save(p)==edited
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl';assert p.locator('[data-unquoted-table-profiles=true]').is_visible()
  p.reload(wait_until='domcontentloaded');click(p,p.locator('#resume-project'));assert r.base.save(p)==edited
  d.choose(p,ident);assert profile.input_value()=='rounded';profile.select_option('rectangular');click(p,apply)
  restored=r.base.save(p);assert 'tableProfile' not in next(x for x in restored['project']['pieces'] if x['id']==ident)
  assert not d.state(p,restored['project'])['quote'].get('unquotedTableProfiles') and p.locator('[data-unquoted-table-profiles]').count()==0
  assert restored['history'][-1]==edited['project']
  assert p.locator('#plan [data-table-profile=rounded]').count()==0 and p.locator('#plan [data-reserved-footprint=true]').count()==0
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged '+KIND+' rounded profile '+quality+'; explicit draft/apply, rectangular and rounded exact images, baseline unquoted/BOM, staging, resize/rotate/finish, undo/redo Arabic/reopen/restore',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
