"""Exact packaged dining camera: actual three premium choices, 840/880/1400.
No claims of all furniture in an eye-level view. Full model stays separate.
No external services or live AI. ELKA_BROWSER=webkit, ELKA_FORCE_FALLBACK=1.
"""
import base64,importlib.util,json,math,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve();sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py');d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-dining-camera'));OUT.mkdir(exist_ok=True)
FALLBACK=os.getenv('ELKA_FORCE_FALLBACK')=='1'
def store(name,data):(OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
def pose(p,project,width,height,el=.24):
 return p.evaluate("""async v=>(await import('/pbr.mjs')).photographicCameraPose(v.q,{width:v.w,height:v.h,az:.58,el:v.el,view:'room'})""",{'q':project,'w':width,'h':height,'el':el})
def assert_focus(q,p,chairs):
 f=p['diningFocus'];assert p['inside'] and f and abs(p['position'][1]-1.55)<1e-7,p
 assert 0<p['position'][0]<q['room']['w']/1000 and 0<p['position'][2]<q['room']['d']/1000,p
 assert f['tableId']==next(x['id'] for x in q['pieces'] if x['type']=='dining-table')
 assert f['seatCount']==chairs and f['seatFit']>=.8 and f['seatVisible']>=math.ceil(.6*chairs)
 assert f['topSamplesVisible']>=4 and f['foreground']<=.31 and p['fov']<=78.8,p
def ready(p,width,height,focus,actual='room'):
 dlg=p.locator('dialog.elka-image-presentation[open]');im=dlg.locator('.elka-image-presentation-render');stage=dlg.locator('.elka-image-presentation-stage')
 p.wait_for_function("""v=>{const s=document.querySelector('dialog[open] .elka-image-presentation-stage'),i=document.querySelector('dialog[open] .elka-image-presentation-render');return s?.getAttribute('aria-busy')==='false'&&!i?.hidden&&i?.naturalWidth===v.w&&i?.naturalHeight===v.h&&s.dataset.diningFocus===String(v.focus)}""",arg={'w':width,'h':height,'focus':focus},timeout=60000)
 assert stage.get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
 assert stage.get_attribute('data-actual-view')==('perspective' if FALLBACK and actual=='room' else actual)
 return dlg,im,stage
def close(p,dlg,arabic=False):
 click(p,dlg.get_by_role('button',name='إغلاق المعاينة' if arabic else 'Close preview',exact=True));dlg.wait_for(state='hidden')
def check_label(dlg,focus,arabic=False):
 text=dlg.inner_text();phrase='منظور بمستوى النظر من داخل الغرفة المصممة' if arabic else 'Dining-focused eye-level view from inside the modeled room'
 assert (phrase in text)==focus
 if focus:assert ('النموذج الكامل' in text if arabic else 'choose Full model to inspect all furniture' in text)
def card(p,ident,focus,actual='room'):
 if p.locator('[data-option]').get_attribute('data-option')!=ident:click(p,p.locator('[data-select-option="'+ident+'"]'))
 fig=p.locator('.brief-card .brief-render');img=fig.locator('img')
 p.wait_for_function("""v=>{const f=document.querySelector('.brief-card .brief-render'),i=f?.querySelector('img');return document.querySelector('[data-option]')?.dataset.option===v.id&&f?.dataset.previewState==='ready'&&f.dataset.diningFocus===String(v.focus)&&i?.complete&&i.naturalWidth>0}""",arg={'id':ident,'focus':focus},timeout=60000)
 assert fig.get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
 assert fig.get_attribute('data-actual-view')==('perspective' if FALLBACK else actual)
 assert img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')==[840,560]
 if focus:assert 'dining focus; Full model for the complete arrangement' in fig.inner_text()
 return fig,img
def form(p,w,d,h,style):
 click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('dining')
 for key,val in [('width',w),('depth',d),('height',h)]:p.locator('#brief-'+key).fill(str(val))
 p.locator('#brief-style').select_option(style);p.locator('#brief-budget').fill('')
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True)
 try:
  form(p,4500,4500,2700,'luxury')
  options=p.evaluate("""async()=>{const m=await import('/model.mjs'),{planOptions}=await import('/planner.mjs');return planOptions({kind:'dining',w:4500,d:4500,h:2700,style:'luxury'}).map(o=>({id:o.id,project:o.project,quote:m.estimate(o.project),bom:m.bom(o.project),issues:m.validate(o.project)}))}""")
  assert [(o['id'],len(o['project']['pieces']),o['quote']['total']) for o in options]==[('four',6,2464.2),('six',7,2076.95),('service',10,4816.96)]
  poses={}
  for o in options:
   assert not o['issues'];n=4 if o['id']=='four' else 6
   poses[o['id']]=[pose(p,o['project'],w,h,el) for w,h,el in [(840,560,.47),(880,560,.24),(1400,900,.24)]]
   for po in poses[o['id']]:assert_focus(o['project'],po,n)
  (OUT/'poses.json').write_text(json.dumps(poses,indent=2));print('Actual all three poses:',[(k,[(x['inside'],x['diningFocus']['seatVisible'],x['diningFocus']['topSamplesVisible']) for x in v]) for k,v in poses.items()],flush=True)
  assert p.evaluate('window.__glContexts.length')==0
  click(p,p.locator('#brief-generate'))
  for o in (options if not FALLBACK else [options[-1]]):
   ident=o['id'];fig,img=card(p,ident,not FALLBACK)
   source=img.get_attribute('src');store(ident+'-card',source)
   if not FALLBACK:
    exact=p.evaluate("""async q=>{const r=await import('/preview.mjs'),b=await import('/pbr.mjs');const result=await r.renderDesignPreview(q,{width:840,height:560,view:'room',quality:'feature'});return {result,info:b.lastPhotographicRenderInfo()}}""",o['project'])
    assert exact['result']['dataURL']==source and exact['result']['diningFocus'] and exact['info']['diningFocus']==poses[ident][0]['diningFocus']
   click(p,p.locator('[data-preview-option]'));dlg,im,stage=ready(p,1400,900,not FALLBACK)
   check_label(dlg,not FALLBACK);full=im.get_attribute('src');store(ident+'-full',full)
   if not FALLBACK:
    info=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
    assert info['diningFocus']==poses[ident][2]['diningFocus']
    assert stage.get_attribute('data-table-styling')=='true';assert (stage.get_attribute('data-display-styling')=='true')==(ident=='service')
   click(p,dlg.get_by_role('button',name='Quick',exact=True));dlg,im,stage=ready(p,880,560,not FALLBACK)
   check_label(dlg,not FALLBACK);store(ident+'-quick',im.get_attribute('src'))
   if not FALLBACK:
    info=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()");assert info['diningFocus']==poses[ident][1]['diningFocus']
   close(p,dlg)
  service=options[-1];fig,img=card(p,'service',not FALLBACK)
  cardImage=img.get_attribute('src');count=p.evaluate('window.__glContexts.length')
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert fig.locator('img').get_attribute('src')==cardImage and p.evaluate('window.__glContexts.length')==count
  assert ('تركيز على منطقة الطعام' in fig.inner_text())==(not FALLBACK)
  click(p,p.locator('[data-preview-option]'));dlg,im,stage=ready(p,1400,900,not FALLBACK);check_label(dlg,not FALLBACK,True)
  (OUT/'formal-arabic-caption.txt').write_text(dlg.inner_text());store('service-ar',im.get_attribute('src'));close(p,dlg,True)
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='ltr'
  click(p,p.locator('[data-preview-option]'));dlg,im,stage=ready(p,1400,900,not FALLBACK);check_label(dlg,not FALLBACK)
  full=im.get_attribute('src')
  if not FALLBACK:
   exact=p.evaluate("""async q=>{const r=await import('/preview.mjs'),b=await import('/pbr.mjs');const result=await r.renderDesignPreview(q,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:true});return {result,info:b.lastPhotographicRenderInfo()}}""",service['project'])
   assert exact['result']['dataURL']==full and exact['result']['diningFocus']
   dlg.locator('.elka-styling-toggle input').uncheck();dlg,im,stage=ready(p,1400,900,True)
   pure=im.get_attribute('src');assert pure!=full and stage.get_attribute('data-table-styling')=='false' and stage.get_attribute('data-display-styling')=='false';check_label(dlg,True);store('service-pure',pure)
   direct=p.evaluate("""async q=>{const r=await import('/preview.mjs'),b=await import('/pbr.mjs'),m=await import('/model.mjs');const old=JSON.stringify([q,m.estimate(q),m.bom(q)]),opts={width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:false};const pure=await r.renderDesignPreview(q,opts),info=b.lastPhotographicRenderInfo(),oldView=await r.renderDesignPreview(q,{...opts,diningFocus:false});return {pure,info,oldView,same:old===JSON.stringify([q,m.estimate(q),m.bom(q)])}}""",service['project'])
   assert direct['same'] and direct['pure']['dataURL']==pure and direct['pure']['diningFocus'] and direct['info']['diningFocus']==poses['service'][2]['diningFocus']
   assert not direct['oldView']['diningFocus'] and direct['oldView']['actualView']=='room-cutaway' and direct['oldView']['dataURL']!=pure
   store('service-old-camera-cutaway',direct['oldView']['dataURL'])
  click(p,dlg.locator('[data-preview-camera=perspective]'));dlg,im,stage=ready(p,1400,900,False,'perspective');check_label(dlg,False)
  assert stage.get_attribute('data-table-styling')=='false' and stage.get_attribute('data-display-styling')=='false'
  fullModel=im.get_attribute('src');assert fullModel!=full;store('service-full-model',fullModel)
  click(p,dlg.get_by_role('button',name='Open editable design',exact=True));p.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(p);assert saved['project']['pieces']==service['project']['pieces'] and saved['project']['room']==service['project']['room'] and not saved['history']
  verify=d.state(p,saved['project']);assert verify['quote']==service['quote'] and verify['bom']['panels']==service['bom']['panels']
  # A real selected cabinet door operation must not falsely retain dining focus.
  ident=next(x['id'] for x in saved['project']['pieces'] if x['type']=='display');d.choose(p,ident)
  click(p,p.locator('#open-doors'));click(p,p.locator('#render-current-room'))
  operated=p.locator('dialog.elka-image-presentation[open]');oi=operated.locator('.elka-image-presentation-render');oi.wait_for(state='visible',timeout=60000)
  os_=operated.locator('.elka-image-presentation-stage');assert os_.get_attribute('data-dining-focus')=='false' and os_.get_attribute('data-table-styling')=='false'
  check_label(operated,False);store('service-operated-no-focus',oi.get_attribute('src'))
  click(p,operated.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(p)==saved
  click(p,p.locator('#close-doors'));assert d.state(p,saved['project'])==verify
  # Compact valid furniture: when a safe inside pose cannot fit, the actual
  # rendered view must remain explicitly cutaway (concept on forced fallback).
  click(p,p.locator('#home'));form(p,3500,3300,2700,'warm')
  compact=p.evaluate("""async()=> (await import('/planner.mjs')).planOptions({kind:'dining',w:3500,d:3300,h:2700,style:'warm'})[0]""")
  assert compact['id']=='four'
  for w,h,el in [(840,560,.47),(880,560,.24),(1400,900,.24)]:
   q=pose(p,compact['project'],w,h,el);assert not q['inside'] and q['diningFocus'] is None
  click(p,p.locator('#brief-generate'));fig,img=card(p,'four',False,'room-cutaway');store('compact-card',img.get_attribute('src'))
  click(p,p.locator('[data-preview-option]'));dlg,im,stage=ready(p,1400,900,False,'room-cutaway' if not FALLBACK else 'perspective')
  check_label(dlg,False)
  assert ('camera is outside the room' in dlg.inner_text())==(not FALLBACK)
  store('compact-honest-view',im.get_attribute('src'));close(p,dlg)
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged dining camera all 3 safe 840/880/1400 poses, actual room card/full/quick, separate Full model and honest compact cutaway, EN/AR, independent styling, exact project/quote/BOM/history. Fallback='+str(FALLBACK),flush=True)
 finally:ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
