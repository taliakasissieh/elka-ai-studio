"""Actual packaged premium living room: measured model, render views, cabinet edit.
Usage: python premium-living-artifact.py [dist-directory]
ELKA_BROWSER=webkit ELKA_WIDTH=820 ELKA_HEIGHT=1180 for WebKit tablet.
No AI provider, production writes or external network.
"""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-premium-living'));OUT.mkdir(exist_ok=True)
def store(name,data):(OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
def modal_image(page,dlg,w,h):
 im=dlg.locator('.elka-image-presentation-render')
 page.wait_for_function("""([w,h])=>{let e=document.querySelector('dialog[open] .elka-image-presentation-render');return e&&!e.hidden&&e.naturalWidth===w&&e.naturalHeight===h&&!document.querySelector('dialog[open] .elka-image-presentation-stage').matches('[aria-busy=true]')}""",arg=[w,h],timeout=60000)
 assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-preview-quality')=='enhanced'
 assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-actual-view')=='room'
 return im
def render_exact(page,p,w,h,styled=True):
 return page.evaluate("""async v=>(await (await import('/preview.mjs')).renderDesignPreview(v.p,{width:v.w,height:v.h,view:'room',az:.58,el:.24,perspective:true,styled:v.styled})).dataURL""",{'p':p,'w':w,'h':h,'styled':styled})
def run(b,origin):
 ctx,page,external,errors,console=r.context_page(b,origin,False,False,True)
 try:
  room={'w':5000,'d':4200,'h':2700}
  click(page,page.locator('#brief-start'));page.locator('#brief-kind').select_option('living')
  for field,key in [('width','w'),('depth','d'),('height','h')]:page.locator('#brief-'+field).fill(str(room[key]))
  click(page,page.locator('[data-style-choice=luxury]'));assert page.locator('#brief-style').input_value()=='luxury'
  page.locator('#brief-budget').fill('')
  opts=page.evaluate("""async v=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),review=await import('/review.mjs');return planOptions(v).map(o=>({...o,issues:m.validate(o.project),quote:m.estimate(o.project),bom:m.bom(o.project),siteReview:review.reviewProject(o.project)}))}""",dict(kind='living',style='luxury',**room))
  assert len(opts)==3 and len({r.base.fingerprint(o['project']) for o in opts})==3
  for o in opts:
   assert not o['issues'] and o['project']['room']==room and o['quote']==o['estimate']
   assert o['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION' and not o['bom']['nativeImportVerified']
   assert all(c['meetsPlanningMinimum'] for c in o['review']['clearances'])
  first=opts[0];pieces=first['project']['pieces'];types=[p['type'] for p in pieces]
  assert first['id']=='media' and {'sofa','coffee-table','side-table','media-wall','display','lounge-chair'}<=set(types)
  assert [(o['id'],len(o['project']['pieces']),o['quote']['total']) for o in opts]==[('media',9,6653.32),('conversation',8,4990.21),('corner',7,6827.96)]
  media0=next(p for p in pieces if p['type']=='media-wall');assert (media0['w'],media0['d'],media0['h'])==(2800,420,2500)
  assert next(p['w'] for p in pieces if p['type']=='sofa')==2400
  displays=[p for p in pieces if p['type']=='display'];assert len(displays)==2
  assert all((p['w'],p['h'],p['interior'])==(900,2500,{'front':'glass','shelves':4,'drawers':0,'hanging':'none','panelMm':18}) for p in displays)
  assert sorted((c['code'],c['mm']) for c in first['siteReview']['clearances'])==sorted([('SEATING_FRONT_ACCESS',500),('SEATING_FRONT_ACCESS',940),('STORAGE_FRONT_ACCESS',1450),('STORAGE_FRONT_ACCESS',1680),('STORAGE_FRONT_ACCESS',1220),('STORAGE_FRONT_ACCESS',880)])
  assert all(c['severity']=='info' for c in first['siteReview']['checks']),first['siteReview']
  assert {c['code'] for c in first['siteReview']['checks']} >= {'SCREEN_SUPPLY_EXCLUDED','UNVERIFIED_SITE','PRELIMINARY_MANUFACTURING'}
  poses=page.evaluate("""async p=>{const m=await import('/pbr.mjs');return [[840,560,.47],[880,560,.24],[1400,900,.24]].map(([width,height,el])=>({width,height,...m.photographicCameraPose(p,{width,height,az:.58,el,view:'room'})}))}""",first['project'])
  for pose in poses:
   focus=pose['livingFocus'];assert pose['inside'] and focus and focus['mediaVisible'],pose
   assert focus['seatVisible']>=2 and focus['seatFit']>=.5 and focus['mediaFacing']>=.4,pose
  print('Actual focused living poses',[(p['width'],p['height'],p['position'],p['livingFocus']) for p in poses],flush=True)
  assert page.evaluate('window.__glContexts.length')==0
  click(page,page.locator('#brief-generate'));fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
  assert page.locator('[data-option]').get_attribute('data-option')==first['id']
  assert fig.get_attribute('data-preview-quality')=='enhanced' and fig.get_attribute('data-actual-view')=='room'
  assert page.locator('.brief-alternative svg.brief-mini').count()==3 and page.locator('.brief-card').count()==1
  assert page.evaluate('window.__glContexts.length')==1
  data=img.get_attribute('src');assert data==page.evaluate("""async p=>(await (await import('/preview.mjs')).renderDesignPreview(p,{width:840,height:560,view:'room',quality:'feature'})).dataURL""",first['project'])
  store('living-card',data);page.locator('.brief-card').screenshot(path=str(OUT/'living-comparison.png'))
  (OUT/'living-options.json').write_text(json.dumps(opts,indent=2))
  note=page.locator('.brief-card [data-unquoted-furnishings=true]');assert note.is_visible() and 'Television screen supply is excluded' in note.inner_text()
  cnt=page.evaluate('window.__glContexts.length');click(page,page.locator('#lang'))
  assert page.locator('html').get_attribute('dir')=='rtl' and fig.locator('img').get_attribute('src')==data and page.evaluate('window.__glContexts.length')==cnt
  assert 'الشاشات غير مشمول' in page.locator('.brief-card [data-unquoted-furnishings=true]').inner_text()
  click(page,page.locator('#lang'));click(page,page.locator('[data-preview-option]'))
  dlg=page.locator('dialog.elka-image-presentation[open]');im=modal_image(page,dlg,1400,900)
  full=im.get_attribute('src');assert full==render_exact(page,first['project'],1400,900)
  store('living-full',full)
  assert 'Television screen supply is excluded' in dlg.inner_text()
  assert 'Any screen in optional styling is illustrative' in dlg.inner_text()
  assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-styled')=='true'
  # Staging screen is an explicitly excluded optional illustration, not a new
  # editable piece, panel or charge. Disabling styling returns actual pure model.
  toggle=dlg.locator('.elka-styling-toggle input')
  toggle.uncheck();im=modal_image(page,dlg,1400,900)
  pure=im.get_attribute('src');assert pure!=full and pure==render_exact(page,first['project'],1400,900,False)
  assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-styled')=='false'
  store('living-pure',pure)
  toggle.check();im=modal_image(page,dlg,1400,900);assert im.get_attribute('src')==full
  assert not any(p['type'] in ('screen','television') for p in pieces)
  screens=page.evaluate("""async p=>(await import('/architectural-scene.mjs')).architecturalContext(p).mediaScreens""",first['project'])
  assert len(screens)==1 and screens[0]['id']==next(p['id'] for p in pieces if p['type']=='media-wall')
  assert screens[0]['w']>0 and screens[0]['h']>0 and screens[0]['d']==24
  assert page.evaluate("""async p=>!(await import('/render.mjs')).geometry(p,null,.58,{styledFurniture:false}).some(f=>/screen/i.test(f.part||''))""",first['project'])
  click(page,dlg.get_by_role('button',name='Quick',exact=True));im=modal_image(page,dlg,880,560)
  quick=im.get_attribute('src');assert quick==render_exact(page,first['project'],880,560)
  store('living-quick',quick)
  # Switching back retains actual full room and the same editable model.
  click(page,dlg.get_by_role('button',name='Detailed',exact=True));im=modal_image(page,dlg,1400,900)
  assert im.get_attribute('src')==full
  click(page,dlg.get_by_role('button',name='Open editable design',exact=True));page.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(page);assert saved['project']['pieces']==pieces and saved['project']['room']==room and saved['history']==[]
  state=d.state(page,saved['project']);assert state['quote']==first['quote'] and state['bom']['panels']==first['bom']['panels']
  page.locator('#studio-budget').fill('100000');click(page,page.locator('#studio-budget-apply'))
  assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  assert 'Television screen supply is excluded' in page.locator('#estimate [data-unquoted-furnishings=true]').inner_text()
  saved=r.base.save(page);assert saved['project']['pieces']==pieces and saved['history']==[] and saved['budget']==100000
  # Media furniture is actual editable geometry, not an inserted TV screen.
  media=next(p for p in pieces if p['type']=='media-wall');ident=media['id'];d.choose(page,ident)
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',ident)
  detail=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert detail==d.expected(page,saved['project'],ident,{},width=dims[0],height=dims[1])['dataURL']
  store('media-detail',detail);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(page)==saved
  # Real glass display doors open in-place; pose not a model edit or quote change.
  display=next(p for p in pieces if p['type']=='display');di=display['id'];d.choose(page,di)
  assert page.locator('#interior-front').input_value()=='glass'
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',di)
  closed=im.get_attribute('src');store('display-closed',closed);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True))
  click(page,page.locator('#open-doors'));assert page.locator('#operation-doors').input_value()=='100'
  click(page,page.locator('#render-selected-detail'));dlg,im,stage=d.ready(page,'enhanced',di)
  opened=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert opened!=closed and opened==d.expected(page,saved['project'],di,{di:{'door':1,'drawer':0}},width=dims[0],height=dims[1])['dataURL']
  store('display-open',opened);click(page,dlg.get_by_role('button',name='Return to editable studio',exact=True));click(page,page.locator('#close-doors'))
  assert r.base.save(page)==saved and d.state(page,saved['project'])==state
  # Actual editable finish preserves dimensions/identity and changes price.
  finish='oak' if media['finish']!='oak' else 'walnut';d.choose(page,ident)
  click(page,page.locator(f'#select-panel [data-finish-swatch={finish}]'));assert r.base.save(page)==saved
  click(page,page.locator('#apply-piece'));edited=r.base.save(page)
  assert edited['history'][-1]==saved['project'] and len(edited['history'])==1
  assert next(p for p in edited['project']['pieces'] if p['id']==ident)==dict(media,finish=finish)
  assert all(p==next(x for x in edited['project']['pieces'] if x['id']==p['id']) for p in pieces if p['id']!=ident)
  assert d.state(page,edited['project'])['quote']['total']!=state['quote']['total']
  click(page,page.locator('#undo'));assert r.base.save(page)['project']==saved['project']
  click(page,page.locator('#redo'));assert r.base.save(page)==edited
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
  assert 'الشاشات غير مشمول' in page.locator('#estimate [data-unquoted-furnishings=true]').inner_text()
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert r.base.save(page)==edited
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS premium living',first['id'],len(pieces),'components',first['quote']['total'],'JOD: exact card/full/quick, media detail/display operation, real quote/BOM/edit/AR/undo redo/reopen',flush=True)
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
