"""Actual packaged premium bedroom: plan/quote/geometry, enhanced render and editing.
Usage: python premium-bedroom-artifact.py [dist-directory]
Set ELKA_BROWSER=webkit, ELKA_WIDTH=820, ELKA_HEIGHT=1180 for WebKit tablet.
No model providers, network services, production or credentials.
"""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d)
r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-premium-bedroom'));OUT.mkdir(exist_ok=True)
def run(browser,origin):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
  room={'w':5000,'d':4000,'h':2700}
  click(page,page.locator('#brief-start'));page.locator('#brief-kind').select_option('bedroom')
  for field,key in [('width','w'),('depth','d'),('height','h')]:page.locator('#brief-'+field).fill(str(room[key]))
  click(page,page.locator('[data-style-choice=luxury]'));assert page.locator('#brief-style').input_value()=='luxury'
  page.locator('#brief-budget').fill('')
  opts=page.evaluate("""async v=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),review=await import('/review.mjs');return planOptions(v).map(o=>({...o,issues:m.validate(o.project),quote:m.estimate(o.project),bom:m.bom(o.project),siteReview:review.reviewProject(o.project)}))}""",dict(kind='bedroom',style='luxury',**room))
  assert len(opts)==3 and len({r.base.fingerprint(o['project']) for o in opts})==3
  for o in opts:
   assert not o['issues'] and o['project']['room']==room and o['quote']==o['estimate']
   assert o['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION' and not o['bom']['nativeImportVerified']
   assert all(c['meetsPlanningMinimum'] for c in o['review']['clearances'])
  first=opts[0];pieces=first['project']['pieces'];types=[p['type'] for p in pieces]
  assert [(o['id'],len(o['project']['pieces']),o['quote']['total']) for o in opts]==[('rest',8,5640.19),('storage',8,6057.45),('suite',8,5516.56)]
  assert all(c['severity']=='info' for c in first['siteReview']['checks']),first['siteReview']
  assert {c['code'] for c in first['siteReview']['checks']} >= {'BEDDING_NOT_QUOTED','UNVERIFIED_SITE','PRELIMINARY_MANUFACTURING'}
  assert sorted((c['code'],c['mm']) for c in first['siteReview']['clearances'])==sorted([('BED_SIDE_ACCESS',1050),('BED_SIDE_ACCESS',900),('BED_FOOT_ACCESS',1400),('WARDROBE_FRONT_ACCESS',900)])
  bed0=next(p for p in pieces if p['type']=='bed');assert (bed0['w'],bed0['d'],bed0['h'])==(2000,2100,1100)
  # Actual tested render sizes must all retain the clear bed-focused indoor
  # composition, not merely report room=true while reverting to a side angle.
  poses=page.evaluate("""async p=>{const m=await import('/pbr.mjs');return [[840,560,.47],[880,560,.24],[1400,900,.24]].map(([width,height,el])=>({width,height,...m.photographicCameraPose(p,{width,height,az:.58,el,view:'room'})}))}""",first['project'])
  for pose in poses:
   assert pose['inside'] and pose['bedroomFocus'] and pose['bedroomFocus']['headboardVisible'],pose
   assert pose['bedroomFocus']['facing']>=.75,pose
  print('Actual focused bedroom poses',[(p['width'],p['height'],p['position'],p['bedroomFocus']) for p in poses],flush=True)
  assert types.count('bed')==1 and types.count('bedside')==2 and {'wardrobe','dresser','vanity','chair','bench'}<=set(types)
  assert page.evaluate('window.__glContexts.length')==0
  click(page,page.locator('#brief-generate'));fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
  assert page.locator('[data-option]').get_attribute('data-option')==first['id']
  assert fig.get_attribute('data-preview-quality')=='enhanced' and fig.get_attribute('data-actual-view')=='room'
  assert page.locator('.brief-alternative svg.brief-mini').count()==3 and page.locator('.brief-card').count()==1
  note=page.locator('.brief-card [data-unquoted-furnishings=true]')
  assert note.is_visible() and 'Illustrated bedding' in note.inner_text() and 'cannot be confirmed' in note.inner_text()
  assert page.evaluate('window.__glContexts.length')==1
  data=img.get_attribute('src');assert data==page.evaluate("""async p=>(await (await import('/preview.mjs')).renderDesignPreview(p,{width:840,height:560,view:'room',quality:'feature'})).dataURL""",first['project'])
  (OUT/'bedroom-card.png').write_bytes(base64.b64decode(data.split(',')[1]))
  page.locator('.brief-card').screenshot(path=str(OUT/'bedroom-comparison.png'))
  (OUT/'bedroom-options.json').write_text(json.dumps(opts,indent=2))
  # Language changes retain the actual selected image without extra enhanced render.
  cnt=page.evaluate('window.__glContexts.length');click(page,page.locator('#lang'))
  assert page.locator('html').get_attribute('dir')=='rtl' and fig.locator('img').get_attribute('src')==data and page.evaluate('window.__glContexts.length')==cnt
  assert 'أغطية السرير' in page.locator('.brief-card [data-unquoted-furnishings=true]').inner_text()
  click(page,page.locator('#lang'));click(page,page.locator('[data-preview-option]'))
  dialog=page.locator('dialog.elka-image-presentation[open]');image=dialog.locator('.elka-image-presentation-render');image.wait_for(state='visible',timeout=60000)
  assert dialog.locator('.elka-image-presentation-stage').get_attribute('data-actual-view')=='room'
  full=page.evaluate("""async p=>(await (await import('/preview.mjs')).renderDesignPreview(p,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:true})).dataURL""",first['project'])
  assert image.get_attribute('src')==full
  (OUT/'bedroom-full.png').write_bytes(base64.b64decode(full.split(',')[1]))
  click(page,dialog.get_by_role('button',name='Open editable design',exact=True));page.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(page);assert saved['project']['pieces']==pieces and saved['project']['room']==room and saved['history']==[]
  state=d.state(page,saved['project']);assert state['quote']==first['quote'] and state['bom']['panels']==first['bom']['panels']
  assert 'Illustrated bedding' in page.locator('#estimate [data-unquoted-furnishings=true]').inner_text()
  page.locator('#studio-budget').fill('100000');click(page,page.locator('#studio-budget-apply'))
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  assert 'cannot be confirmed' in page.locator('#studio-budget-status').inner_text()
  budgeted=r.base.save(page);assert budgeted['project']==saved['project'] and budgeted['history']==saved['history'] and budgeted['budget']==100000
  saved=budgeted
  bed=next(p for p in pieces if p['type']=='bed');ident=bed['id'];d.choose(page,ident)
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',ident)
  detail=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert detail==d.expected(page,saved['project'],ident,{},width=dims[0],height=dims[1])['dataURL']
  (OUT/'bed-detail.png').write_bytes(base64.b64decode(detail.split(',')[1]))
  click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(page)==saved
  # Actual selectable bed finish is a draft until Apply; then price changes and history is atomic.
  finish='oak' if bed['finish']!='oak' else 'walnut'
  click(page,page.locator(f'#select-panel [data-finish-swatch={finish}]'))
  assert r.base.save(page)==saved
  click(page,page.locator('#apply-piece'));edited=r.base.save(page)
  assert edited['history'][-1]==saved['project'] and len(edited['history'])==1
  newbed=next(p for p in edited['project']['pieces'] if p['id']==ident);assert newbed==dict(bed,finish=finish)
  assert all(p==next(x for x in edited['project']['pieces'] if x['id']==p['id']) for p in pieces if p['id']!=ident)
  assert d.state(page,edited['project'])['quote']['total']!=state['quote']['total']
  click(page,page.locator('#undo'));assert r.base.save(page)['project']==saved['project']
  click(page,page.locator('#redo'));assert r.base.save(page)==edited
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
  assert 'أغطية السرير' in page.locator('#estimate [data-unquoted-furnishings=true]').inner_text()
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==edited
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  # Also prove a media screen supply exclusion is not represented as a full room quote.
  click(page,page.locator('#home'));click(page,page.locator('[data-start=living]').first);page.locator('#catalog').wait_for(state='visible')
  media=r.base.save(page);assert any(p['type'] in ('tv','media-wall') for p in media['project']['pieces'])
  assert 'الشاشات غير مشمول' in page.locator('#estimate [data-unquoted-furnishings=true]').inner_text()
  page.locator('#studio-budget').fill('100000');click(page,page.locator('#studio-budget-apply'))
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  click(page,page.locator('#lang'));assert 'Television screen supply is excluded' in page.locator('#estimate [data-unquoted-furnishings=true]').inner_text()
  print('PASS premium bedroom',first['id'],len(pieces),'components',first['quote']['total'],'JOD: exact card/full/detail, real geometry & quote/BOM, finish draft/apply undo redo AR save/reopen',flush=True)
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
