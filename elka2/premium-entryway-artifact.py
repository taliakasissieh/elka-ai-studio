"""Actual packaged premium entryway: three alternatives, focused camera, console edit and storage.
Usage: python premium-entryway-artifact.py [dist-directory]
ELKA_BROWSER=webkit ELKA_WIDTH=820 ELKA_HEIGHT=1180 for tablet WebKit.
No AI provider, production writes or external requests.
"""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-premium-entryway'));OUT.mkdir(exist_ok=True)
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
  room={'w':3500,'d':2500,'h':2700}
  click(page,page.locator('#brief-start'));page.locator('#brief-kind').select_option('entryway')
  for field,key in [('width','w'),('depth','d'),('height','h')]:page.locator('#brief-'+field).fill(str(room[key]))
  click(page,page.locator('[data-style-choice=luxury]'));assert page.locator('#brief-style').input_value()=='luxury'
  page.locator('#brief-budget').fill('')
  opts=page.evaluate("""async v=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),review=await import('/review.mjs'),o=await import('/cabinet-operation.mjs');return planOptions(v).map(x=>({...x,issues:m.validate(x.project),quote:m.estimate(x.project),bom:m.bom(x.project),siteReview:review.reviewProject(x.project),storage:x.project.pieces.map(p=>({id:p.id,interior:m.interiorFor(p),operation:o.cabinetOperationPlan(p,{})}))}))}""",dict(kind='entryway',style='luxury',**room))
  assert len(opts)==3 and len({r.base.fingerprint(o['project']) for o in opts})==3
  for o in opts:
   assert not o['issues'] and o['project']['room']==room and o['quote']==o['estimate']
   assert o['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION' and not o['bom']['nativeImportVerified']
   assert all(c['meetsPlanningMinimum'] for c in o['review']['clearances'])
   assert all(c['severity']=='info' for c in o['siteReview']['checks']),o['siteReview']
   assert any(p['type']=='console' for p in o['project']['pieces'])
  first=opts[0];pieces=first['project']['pieces'];types=[p['type'] for p in pieces]
  assert {'console','bench'}<=set(types)
  assert [(o['id'],len(o['project']['pieces']),o['quote']['total']) for o in opts]==[('welcome',3,1583.20),('storage',4,2323.93),('gallery',4,2488.86)]
  console0=next(p for p in pieces if p['type']=='console');bench0=next(p for p in pieces if p['type']=='bench');dresser0=next(p for p in pieces if p['type']=='dresser')
  assert (console0['w'],console0['finish'])==(1600,'oak') and (bench0['w'],bench0['rotation'],bench0['finish'])==(1400,180,'sand')
  assert (dresser0['w'],dresser0['rotation'],dresser0['interior']['drawers'])==(1200,90,3)
  assert sorted((c['code'],c['mm']) for c in first['siteReview']['clearances'])==sorted([('ENTRY_CONSOLE_FRONT_ACCESS',1700),('ENTRY_BENCH_FRONT_ACCESS',1700),('ENTRY_STORAGE_FRONT_ACCESS',3000)])
  poses=page.evaluate("""async p=>{const m=await import('/pbr.mjs');return [[840,560,.47],[880,560,.24],[1400,900,.24]].map(([width,height,el])=>({width,height,...m.photographicCameraPose(p,{width,height,az:.58,el,view:'room'})}))}""",first['project'])
  for pose in poses:
   focus=pose['entrywayFocus'];assert pose['inside'] and focus and focus['consoleVisible'] and focus['principalVisible'] and focus['pieceId']==console0['id'],pose
   assert focus['facing']>=.5 and focus['foreground']<=.30 and focus['benchFit']>=.5,pose
  print('Actual focused entryway poses',[(p['width'],p['height'],p['position'],p['entrywayFocus']) for p in poses],flush=True)
  assert page.evaluate('window.__glContexts.length')==0
  click(page,page.locator('#brief-generate'));fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
  assert page.locator('[data-option]').get_attribute('data-option')==first['id']
  assert fig.get_attribute('data-preview-quality')=='enhanced' and fig.get_attribute('data-actual-view')=='room'
  assert page.locator('.brief-alternative svg.brief-mini').count()==3 and page.locator('.brief-card').count()==1
  access=page.locator('.brief-card .brief-entry-access').inner_text();assert 'Modeled entryway front access' in access and 'not certification' in access and '1700' in access
  assert page.evaluate('window.__glContexts.length')==1
  data=img.get_attribute('src');assert data==render_exact(page,first['project'],840,560,True,True)
  store('entryway-card',data);page.locator('.brief-card').screenshot(path=str(OUT/'entryway-comparison.png'))
  (OUT/'entryway-options.json').write_text(json.dumps(opts,indent=2))
  seen={data}
  for option in opts[1:]:
   n=page.evaluate('window.__glContexts.length');click(page,page.locator(f"[data-select-option='{option['id']}']"))
   fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
   assert fig.get_attribute('data-preview-quality')=='enhanced' and page.locator('[data-option]').get_attribute('data-option')==option['id']
   assert page.evaluate('window.__glContexts.length')==n+1
   alt=img.get_attribute('src');assert alt not in seen and alt==render_exact(page,option['project'],840,560,True,True)
   seen.add(alt);store('entryway-'+option['id'],alt)
   if option['id']=='gallery':
    click(page,page.locator('[data-preview-option]'));gdlg=page.locator('dialog.elka-image-presentation[open]');gim=modal_image(page,gdlg,1400,900)
    gallery=gim.get_attribute('src');assert gallery==render_exact(page,option['project'],1400,900);store('entryway-gallery-full',gallery)
    click(page,gdlg.get_by_role('button',name='Close preview',exact=True))
  count=page.evaluate('window.__glContexts.length');click(page,page.locator(f"[data-select-option='{first['id']}']"))
  assert page.locator('.brief-card .brief-render img').get_attribute('src')==data and page.evaluate('window.__glContexts.length')==count
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl' and page.locator('.brief-card .brief-render img').get_attribute('src')==data and page.evaluate('window.__glContexts.length')==count
  assert 'الخلوص الأمامي' in page.locator('.brief-card .brief-entry-access').inner_text()
  click(page,page.locator('#lang'));click(page,page.locator('[data-preview-option]'))
  dlg=page.locator('dialog.elka-image-presentation[open]');im=modal_image(page,dlg,1400,900)
  full=im.get_attribute('src');assert full==render_exact(page,first['project'],1400,900);store('entryway-full',full)
  assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-styled')=='true'
  stagePlan=page.evaluate("""async p=>{const a=(await import('/architectural-scene.mjs')).architecturalContext(p);return {art:a.art,sconces:a.entrySconces}}""",first['project'])
  assert len(stagePlan['sconces'])==2 and all(x['anchorId']==console0['id'] for x in stagePlan['sconces'])
  assert any(x.get('anchorId')==console0['id'] for x in stagePlan['art'])
  assert not any(p['type'] in ('art','sconce','lamp') for p in pieces)
  assert page.evaluate("""async p=>!(await import('/render.mjs')).geometry(p,null,.58,{styledFurniture:false}).some(f=>/sconce|artwork/i.test(f.part||''))""",first['project'])
  toggle=dlg.locator('.elka-styling-toggle input');toggle.uncheck();im=modal_image(page,dlg,1400,900)
  pure=im.get_attribute('src');assert pure!=full and pure==render_exact(page,first['project'],1400,900,False)
  assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-styled')=='false';store('entryway-pure',pure)
  toggle.check();im=modal_image(page,dlg,1400,900);assert im.get_attribute('src')==full
  click(page,dlg.get_by_role('button',name='Quick',exact=True));im=modal_image(page,dlg,880,560)
  quick=im.get_attribute('src');assert quick==render_exact(page,first['project'],880,560);store('entryway-quick',quick)
  click(page,dlg.get_by_role('button',name='Detailed',exact=True));im=modal_image(page,dlg,1400,900);assert im.get_attribute('src')==full
  click(page,dlg.get_by_role('button',name='Open editable design',exact=True));page.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(page);assert saved['project']['pieces']==pieces and saved['project']['room']==room and saved['history']==[]
  state=d.state(page,saved['project']);assert state['quote']==first['quote'] and state['bom']['panels']==first['bom']['panels']
  enAccess=page.locator('#project-review [data-entry-access=true]').inner_text()
  assert 'minimum console front clearance 1700 millimetres' in enAccess and 'minimum storage front clearance 3000 millimetres' in enAccess and 'not certification' in enAccess
  # Actual console detail and supported storage operation.
  console_piece=next(p for p in pieces if p['type']=='console');ident=console_piece['id'];d.choose(page,ident)
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',ident)
  detail=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert detail==d.expected(page,saved['project'],ident,{},width=dims[0],height=dims[1])['dataURL']
  store('console-detail',detail);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(page)==saved
  op=next(o for o in first['storage'] if o.get('interior') and (o.get('operation',{}).get('doors') or o.get('operation',{}).get('drawers')))
  di=op['id'];d.choose(page,di)
  isdoor=bool(op['operation']['doors']);which='doors' if isdoor else 'drawers';ops={di:{'door':1 if isdoor else 0,'drawer':0 if isdoor else 1}}
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',di)
  closed=im.get_attribute('src');store('storage-closed',closed);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True))
  click(page,page.locator('#open-'+which));assert page.locator('#operation-'+which).input_value()=='100'
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',di)
  opened=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert opened!=closed and opened==d.expected(page,saved['project'],di,ops,width=dims[0],height=dims[1])['dataURL']
  store('storage-open',opened);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True));click(page,page.locator('#close-'+which))
  assert r.base.save(page)==saved and d.state(page,saved['project'])==state
  # Console finish is a draft until Apply, then actual quote changes.
  finish='oak' if console_piece['finish']!='oak' else 'walnut';d.choose(page,ident)
  click(page,page.locator(f'#select-panel [data-finish-swatch={finish}]'));assert r.base.save(page)==saved
  click(page,page.locator('#apply-piece'));edited=r.base.save(page)
  assert edited['history'][-1]==saved['project'] and len(edited['history'])==1
  assert next(p for p in edited['project']['pieces'] if p['id']==ident)==dict(console_piece,finish=finish)
  assert all(p==next(x for x in edited['project']['pieces'] if x['id']==p['id']) for p in pieces if p['id']!=ident)
  assert d.state(page,edited['project'])['quote']['total']!=state['quote']['total']
  click(page,page.locator('#undo'));assert r.base.save(page)['project']==saved['project']
  click(page,page.locator('#redo'));assert r.base.save(page)==edited
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
  assert 'الخلوص الأمامي' in page.locator('#project-review [data-entry-access=true]').inner_text()
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==edited
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS premium entryway',first['id'],len(pieces),'components',first['quote']['total'],'JOD: three exact choices, card/full/quick/pure, console and storage operation, real quote/BOM/edit/AR/undo redo/reopen',flush=True)
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
