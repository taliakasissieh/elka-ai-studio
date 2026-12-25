"""Actual packaged premium office: three alternatives, focused camera, desk edit and storage.
Usage: python premium-office-artifact.py [dist-directory]
ELKA_BROWSER=webkit ELKA_WIDTH=820 ELKA_HEIGHT=1180 for tablet WebKit.
No AI provider, production writes or external requests.
"""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-premium-office'));OUT.mkdir(exist_ok=True)
def store(name,data):(OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
def modal_image(page,dlg,w,h):
 im=dlg.locator('.elka-image-presentation-render')
 page.wait_for_function("""([w,h])=>{let e=document.querySelector('dialog[open] .elka-image-presentation-render');return e&&!e.hidden&&e.naturalWidth===w&&e.naturalHeight===h&&!document.querySelector('dialog[open] .elka-image-presentation-stage').matches('[aria-busy=true]')}""",arg=[w,h],timeout=60000)
 assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-preview-quality')=='enhanced'
 assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-actual-view')=='room'
 return im
def render_exact(page,p,w,h,styled=True,feature=False):
 return page.evaluate("""async v=>(await (await import('/preview.mjs')).renderDesignPreview(v.p,{width:v.w,height:v.h,view:'room',...(v.feature?{quality:'feature'}:{az:.58,el:.24,perspective:true}),styled:v.styled})).dataURL""",{'p':p,'w':w,'h':h,'styled':styled,'feature':feature})
def run(b,origin):
 ctx,page,external,errors,console=r.context_page(b,origin,False,False,True)
 try:
  room={'w':3800,'d':3200,'h':2700}
  click(page,page.locator('#brief-start'));page.locator('#brief-kind').select_option('office')
  for field,key in [('width','w'),('depth','d'),('height','h')]:page.locator('#brief-'+field).fill(str(room[key]))
  click(page,page.locator('[data-style-choice=luxury]'));assert page.locator('#brief-style').input_value()=='luxury'
  page.locator('#brief-budget').fill('')
  opts=page.evaluate("""async v=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),review=await import('/review.mjs'),o=await import('/cabinet-operation.mjs');return planOptions(v).map(x=>({...x,issues:m.validate(x.project),quote:m.estimate(x.project),bom:m.bom(x.project),siteReview:review.reviewProject(x.project),storage:x.project.pieces.map(p=>({id:p.id,interior:m.interiorFor(p),operation:o.cabinetOperationPlan(p,{})}))}))}""",dict(kind='office',style='luxury',**room))
  assert len(opts)==3 and len({r.base.fingerprint(o['project']) for o in opts})==3
  for o in opts:
   assert not o['issues'] and o['project']['room']==room and o['quote']==o['estimate']
   assert o['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION' and not o['bom']['nativeImportVerified']
   assert all(c['meetsPlanningMinimum'] for c in o['review']['clearances'])
   assert all(c['severity']=='info' for c in o['siteReview']['checks']),o['siteReview']
   assert any(p['type']=='desk' for p in o['project']['pieces']) and any(p['type']=='chair' for p in o['project']['pieces'])
  first=opts[0];pieces=first['project']['pieces'];types=[p['type'] for p in pieces]
  assert {'desk','chair','shelving','display','lounge-chair','side-table','console'}<=set(types)
  assert [(o['id'],len(o['project']['pieces']),o['quote']['total']) for o in opts]==[('focus',7,3602.04),('corner-office',6,3155.54),('shared',6,3104.05)]
  desk0=next(p for p in pieces if p['type']=='desk');assert (desk0['w'],desk0['finish'])==(1800,'walnut')
  display0=next(p for p in pieces if p['type']=='display');assert (display0['w'],display0['h'],display0['interior']['front'],display0['interior']['shelves'])==(900,2400,'glass',4)
  assert {c['code'] for c in first['siteReview']['checks']} >= {'OFFICE_STYLING_NOT_QUOTED','UNVERIFIED_SITE','PRELIMINARY_MANUFACTURING'}
  assert sorted((c['code'],c['mm']) for c in first['siteReview']['clearances'])==sorted([('OFFICE_CHAIR_REAR_ACCESS',1850),('OFFICE_STORAGE_FRONT_ACCESS',950),('OFFICE_STORAGE_FRONT_ACCESS',1480),('OFFICE_STORAGE_FRONT_ACCESS',2590),('SEATING_FRONT_ACCESS',2590)])
  poses=page.evaluate("""async p=>{const m=await import('/pbr.mjs');return [[840,560,.47],[880,560,.24],[1400,900,.24]].map(([width,height,el])=>({width,height,...m.photographicCameraPose(p,{width,height,az:.58,el,view:'room'})}))}""",first['project'])
  desks={p['id'] for p in pieces if p['type']=='desk'};chairs={p['id'] for p in pieces if p['type']=='chair'}
  for pose in poses:
   focus=pose['officeFocus'];assert pose['inside'] and focus and focus['deskVisible'],pose
   assert focus['deskId'] in desks and focus['chairId'] in chairs and focus['facing']>=.48 and focus['foreground']<=.28,pose
  print('Actual office focused poses',[(p['width'],p['height'],p['position'],p['officeFocus']) for p in poses],flush=True)
  assert page.evaluate('window.__glContexts.length')==0
  click(page,page.locator('#brief-generate'));fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
  assert page.locator('[data-option]').get_attribute('data-option')==first['id']
  assert fig.get_attribute('data-preview-quality')=='enhanced' and fig.get_attribute('data-actual-view')=='room'
  assert page.locator('.brief-alternative svg.brief-mini').count()==3 and page.locator('.brief-card').count()==1
  note=page.locator('.brief-card [data-unquoted-furnishings=true]');assert note.is_visible()
  assert 'desk lamp or notebook' in note.inner_text() and 'not verified ergonomic task chairs' in note.inner_text()
  assert page.evaluate('window.__glContexts.length')==1
  data=img.get_attribute('src');assert data==render_exact(page,first['project'],840,560,True,True)
  store('office-card',data);page.locator('.brief-card').screenshot(path=str(OUT/'office-comparison.png'))
  (OUT/'office-options.json').write_text(json.dumps(opts,indent=2))
  seen={data}
  for option in opts[1:]:
   n=page.evaluate('window.__glContexts.length');click(page,page.locator(f"[data-select-option='{option['id']}']"))
   fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
   assert fig.get_attribute('data-preview-quality')=='enhanced' and page.locator('[data-option]').get_attribute('data-option')==option['id']
   assert page.evaluate('window.__glContexts.length')==n+1
   alt=img.get_attribute('src');assert alt not in seen and alt==render_exact(page,option['project'],840,560,True,True)
   seen.add(alt);store('office-'+option['id'],alt)
  count=page.evaluate('window.__glContexts.length');click(page,page.locator(f"[data-select-option='{first['id']}']"))
  assert page.locator('.brief-card .brief-render img').get_attribute('src')==data and page.evaluate('window.__glContexts.length')==count
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl' and page.locator('.brief-card .brief-render img').get_attribute('src')==data and page.evaluate('window.__glContexts.length')==count
  assert 'مصباح مكتبي' in page.locator('.brief-card [data-unquoted-furnishings=true]').inner_text() and 'ليست كراسي عمل مريحة معتمدة' in page.locator('.brief-card [data-unquoted-furnishings=true]').inner_text()
  click(page,page.locator('#lang'));click(page,page.locator('[data-preview-option]'))
  dlg=page.locator('dialog.elka-image-presentation[open]');im=modal_image(page,dlg,1400,900)
  full=im.get_attribute('src');assert full==render_exact(page,first['project'],1400,900)
  store('office-full',full)
  assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-styled')=='true'
  accents=page.evaluate("""async p=>{const a=(await import('/architectural-scene.mjs')).architecturalContext(p);return {desk:a.officeAccents,books:a.officeBooks}}""",first['project'])
  assert {a['kind'] for a in accents['desk']} >= {'task-lamp','notebook'}
  assert all(a['id'] in desks for a in accents['desk'])
  assert not any(p['type'] in ('task-lamp','notebook','book','computer','monitor') for p in pieces)
  assert page.evaluate("""async p=>!(await import('/render.mjs')).geometry(p,null,.58,{styledFurniture:false}).some(f=>/task-lamp|notebook|book/i.test(f.part||''))""",first['project'])
  toggle=dlg.locator('.elka-styling-toggle input');toggle.uncheck();im=modal_image(page,dlg,1400,900)
  pure=im.get_attribute('src');assert pure!=full and pure==render_exact(page,first['project'],1400,900,False)
  assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-styled')=='false';store('office-pure',pure)
  toggle.check();im=modal_image(page,dlg,1400,900);assert im.get_attribute('src')==full
  click(page,dlg.get_by_role('button',name='Quick',exact=True));im=modal_image(page,dlg,880,560)
  quick=im.get_attribute('src');assert quick==render_exact(page,first['project'],880,560);store('office-quick',quick)
  click(page,dlg.get_by_role('button',name='Detailed',exact=True));im=modal_image(page,dlg,1400,900);assert im.get_attribute('src')==full
  click(page,dlg.get_by_role('button',name='Open editable design',exact=True));page.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(page);assert saved['project']['pieces']==pieces and saved['project']['room']==room and saved['history']==[]
  state=d.state(page,saved['project']);assert state['quote']==first['quote'] and state['bom']['panels']==first['bom']['panels']
  note=page.locator('#estimate [data-unquoted-furnishings=true]')
  assert 'desk lamp or notebook' in note.inner_text() and 'not verified ergonomic task chairs' in note.inner_text()
  page.locator('#studio-budget').fill('100000');click(page,page.locator('#studio-budget-apply'))
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  saved=r.base.save(page);assert saved['project']['pieces']==pieces and saved['history']==[] and saved['budget']==100000
  # Actual desk detail is isolated editable furniture; staging objects not part of this view.
  desk=next(p for p in pieces if p['type']=='desk');ident=desk['id'];d.choose(page,ident)
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',ident)
  detail=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert detail==d.expected(page,saved['project'],ident,{},width=dims[0],height=dims[1])['dataURL']
  store('desk-detail',detail);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(page)==saved
  # Actual cabinet operation in one selected storage component (doors and/or drawers),
  # not a change to manufactured geometry, current quote or history.
  op=next(o for o in first['storage'] if o.get('interior') and o.get('operation',{}).get('doors'))
  di=op['id'];d.choose(page,di)
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',di)
  closed=im.get_attribute('src');store('storage-closed',closed);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True))
  click(page,page.locator('#open-doors'));assert page.locator('#operation-doors').input_value()=='100'
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',di)
  opened=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert opened!=closed and opened==d.expected(page,saved['project'],di,{di:{'door':1,'drawer':0}},width=dims[0],height=dims[1])['dataURL']
  store('storage-open',opened);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True));click(page,page.locator('#close-doors'))
  assert r.base.save(page)==saved and d.state(page,saved['project'])==state
  # Actual desk finish draft/apply with same ID and geometry, new quote.
  finish='oak' if desk['finish']!='oak' else 'walnut';d.choose(page,ident)
  click(page,page.locator(f'#select-panel [data-finish-swatch={finish}]'));assert r.base.save(page)==saved
  click(page,page.locator('#apply-piece'));edited=r.base.save(page)
  assert edited['history'][-1]==saved['project'] and len(edited['history'])==1
  assert next(p for p in edited['project']['pieces'] if p['id']==ident)==dict(desk,finish=finish)
  assert all(p==next(x for x in edited['project']['pieces'] if x['id']==p['id']) for p in pieces if p['id']!=ident)
  assert d.state(page,edited['project'])['quote']['total']!=state['quote']['total']
  click(page,page.locator('#undo'));assert r.base.save(page)['project']==saved['project']
  click(page,page.locator('#redo'));assert r.base.save(page)==edited
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
  assert 'مصباح مكتبي' in page.locator('#estimate [data-unquoted-furnishings=true]').inner_text()
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==edited
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS premium office',first['id'],len(pieces),'components',first['quote']['total'],'JOD: three exact choices, card/full/quick/pure, desk detail/storage operation, real quote/BOM/edit/AR/undo redo/reopen',flush=True)
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
