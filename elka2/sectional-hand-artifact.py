"""Actual packaged left/right sectional hand and manual persistence, no live services."""
import importlib.util,json,pathlib,sys,os
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('staging',SRC/'tabletop-styling-artifact.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
r=a.r;d=a.d;click=a.click;store=a.store;OUT=a.OUT;FALLBACK=a.FALLBACK
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True);quality='concept' if FALLBACK else 'enhanced'
 try:
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('living')
  for k,v in [('width',5000),('depth',4200),('height',2700)]:p.locator('#brief-'+k).fill(str(v))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('10000')
  click(p,p.locator('#brief-generate'));p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  if p.locator('[data-option]').get_attribute('data-option')!='corner':click(p,p.locator('[data-select-option=corner]'))
  p.wait_for_function("()=>document.querySelector('[data-option]')?.dataset.option==='corner'&&document.querySelector('.brief-render img')?.complete",timeout=60000)
  click(p,p.locator('[data-option]'));p.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(p);q=saved['project'];state=d.state(p,q);sectional=next(x for x in q['pieces'] if x['type']=='sectional');ident=sectional['id']
  assert len(q['pieces'])==7 and state['quote']['total']==6827.96 and saved['budget']==10000
  assert 'sectionalHand' not in sectional and not state['quote'].get('unquotedSectionalHands')
  d.choose(p,next(x['id'] for x in q['pieces'] if x['type']=='coffee-table'));assert p.locator('#sectional-hand-controls').count()==0
  d.choose(p,ident);hand=p.locator('#sectional-hand');apply=p.locator('#sectional-hand-apply')
  assert hand.input_value()=='left' and apply.is_disabled()
  def detail(label,project):
   click(p,p.locator('#render-selected-detail'));dlg,im,stage=d.ready(p,quality,ident);source=im.get_attribute('src');sz=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
   assert d.expected(p,project,ident,{},width=sz[0],height=sz[1])['dataURL']==source
   store(label,source);click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));return source
  def room(label):
   click(p,p.locator('#render-current-room'));dlg,im,stage=a.ready(p,not FALLBACK,not FALLBACK,not FALLBACK)
   source=im.get_attribute('src');store(label,source);meta=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()") if not FALLBACK else {}
   click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));return source,meta
  left_detail=detail('left-detail',q);left_room,left_meta=room('left-room');assert r.base.save(p)==saved
  hand.select_option('right');assert apply.is_enabled() and r.base.save(p)==saved
  click(p,apply);right=r.base.save(p);rq=right['project'];rs=d.state(p,rq)
  assert next(x for x in rq['pieces'] if x['id']==ident)==dict(sectional,sectionalHand='right')
  assert right['history'][-1]==q and len(right['history'])==len(saved['history'])+1
  assert rs['quote']['total']==state['quote']['total']
  assert rs['quote']['unquotedSectionalHands']==[{'id':ident,'type':'sectional','sectionalHand':'right','reason':'SECTIONAL_HAND_CONFIGURATION_UNQUOTED'}]
  assert next(x for x in rs['quote']['items'] if x['id']==ident)['sectionalHandPriceStatus']=='unquoted-sectional-hand'
  assert any(x['id']==ident and x['code']=='SECTIONAL_HAND_CONFIGURATION_TEMPLATE_REQUIRED' for x in rs['bom']['issues'])
  assert rs['bom']['panels']==state['bom']['panels'] and p.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  assert p.locator('[data-unquoted-sectional-hands=true]').is_visible()
  assert p.locator('.designer-prompt').is_disabled()
  p.locator('#sectional-hand-controls').screenshot(path=str(OUT/'right-hand-controls.png'))
  right_detail=detail('right-detail',rq);right_room,right_meta=room('right-room')
  assert right_detail!=left_detail and right_room!=left_room and r.base.save(p)==right
  poses=p.evaluate("""async v=>{const p=await import('/pbr.mjs'),dimensions=[[840,560],[880,560],[1400,900]];return dimensions.map(([width,height])=>{const opts={width,height,az:.58,el:.24,view:'room'};return JSON.stringify(p.photographicCameraPose(v.old,opts))===JSON.stringify(p.photographicCameraPose(v.q,opts))})}""",{'old':q,'q':rq});assert all(poses),poses
  if not FALLBACK:assert left_meta==right_meta
  # Real mesh vertices mirror in local X at the same room transform.
  geometry=p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),s=v.old.pieces.find(p=>p.id===v.id),cx=s.x+s.w/2,A=r.geometry(v.old,null,.58,{styledFurniture:false}),B=r.geometry(v.q,null,.58,{styledFurniture:false}),sig=(arr,mirror)=>[...new Set(arr.flatMap(f=>f.vs.map(([x,y,z])=>[mirror?2*cx-x:x,y,z].map(n=>Math.round(n*1000)).join(','))))].sort();const af=A.filter(f=>f.id===v.id),bf=B.filter(f=>f.id===v.id);return {left:m.sectionalPlan(s),right:m.sectionalPlan(v.q.pieces.find(p=>p.id===v.id)),bounds:m.bounds(s),mirror:JSON.stringify(sig(af,true))===JSON.stringify(sig(bf,false)),sameOthers:JSON.stringify(A.filter(f=>f.id!==v.id))===JSON.stringify(B.filter(f=>f.id!==v.id)),leftFaces:af.length,rightFaces:bf.length}}""",{'old':q,'q':rq,'id':ident})
  assert geometry['mirror'] and geometry['sameOthers'] and geometry['leftFaces']==geometry['rightFaces'] and geometry['left']['chaiseX']==-geometry['right']['chaiseX'],geometry
  (OUT/'sectional-geometry.json').write_text(json.dumps(geometry,indent=2));(OUT/'room-metadata.json').write_text(json.dumps([left_meta,right_meta],indent=2))
  glyph=p.locator('#plan [data-piece='+ident+']');assert glyph.get_attribute('data-sectional-hand')=='right'
  reserve=glyph.locator('[data-reserved-footprint=true]');assert float(reserve.get_attribute('width'))==3200 and float(reserve.get_attribute('height'))==1750
  chaise=glyph.locator('[data-sectional-part=sectional-base-chaise]');sofa=glyph.locator('[data-sectional-part=sectional-base-sofa]')
  assert float(chaise.get_attribute('x'))>float(sofa.get_attribute('x'))
  p.locator('#plan').screenshot(path=str(OUT/'right-plan.png'))
  # Preserve handedness through ordinary canonical edits.
  d.choose(p,ident);p.locator('#select-panel [data-field=w]').fill('3160');p.locator('#select-panel [data-field=rotation]').select_option('180');p.locator('#select-panel [data-field=finish]').select_option('oak');click(p,p.locator('#apply-piece'))
  edited=r.base.save(p);assert next(x for x in edited['project']['pieces'] if x['id']==ident)==dict(sectional,sectionalHand='right',w=3160,rotation=180,finish='oak')
  assert edited['history'][-1]==rq and d.state(p,edited['project'])['quote']['total']==6898.1
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==rq;click(p,p.locator('#redo'));assert r.base.save(p)==edited
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl' and p.locator('[data-unquoted-sectional-hands=true]').is_visible()
  p.reload(wait_until='domcontentloaded');click(p,p.locator('#resume-project'));assert r.base.save(p)==edited
  d.choose(p,ident);assert hand.input_value()=='right';hand.select_option('left');click(p,apply)
  restored=r.base.save(p);assert 'sectionalHand' not in next(x for x in restored['project']['pieces'] if x['id']==ident)
  assert not d.state(p,restored['project'])['quote'].get('unquotedSectionalHands') and restored['history'][-1]==edited['project']
  assert p.locator('#plan [data-piece='+ident+']').get_attribute('data-sectional-hand')=='left'
  # Separate spacious custom room proves duplicate copies exact manual hand.
  click(p,p.locator('#lang'));click(p,p.locator('#home'));click(p,p.locator('[data-start=custom]').first);click(p,p.locator('#view-plan'))
  p.locator('#search').fill('sectional');click(p,p.locator('#catalog [data-add=sectional]'))
  p.locator('#plan').scroll_into_view_if_needed();xy=p.evaluate("""()=>{const s=document.querySelector('#plan'),p=s.createSVGPoint();p.x=1450;p.y=875;const q=p.matrixTransform(s.getScreenCTM());return [q.x,q.y]}""");p.touchscreen.tap(*xy)
  custom=r.base.save(p);assert len(custom['project']['pieces'])==1;sid=custom['project']['pieces'][0]['id'];d.choose(p,sid)
  hand.select_option('right');click(p,apply);handed=r.base.save(p);click(p,p.locator('#duplicate-piece'));dupe=r.base.save(p)
  assert len(dupe['project']['pieces'])==2 and len(dupe['history'])==len(handed['history'])+1
  first=next(x for x in dupe['project']['pieces'] if x['id']==sid);second=next(x for x in dupe['project']['pieces'] if x['id']!=sid)
  assert all(second[k]==first[k] for k in ('type','w','d','h','rotation','finish','sectionalHand')) and second['sectionalHand']=='right'
  assert len(d.state(p,dupe['project'])['quote']['unquotedSectionalHands'])==2
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==handed['project'];click(p,p.locator('#redo'));assert r.base.save(p)==dupe
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged sectional hand '+quality+'; exact mirror/room/detail, canonical reserve, unquoted subtotal/BOM, ordinary edits, undo redo Arabic/reload/left restore, duplicate right hand',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  browser=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(browser,origin)
  finally:browser.close()
