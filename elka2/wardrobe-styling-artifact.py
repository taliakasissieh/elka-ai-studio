"""Actual packaged dressing presentation: optional wardrobe contents only in enhanced styled room.
Usage: python wardrobe-styling-artifact.py [dist]
ELKA_BROWSER=webkit / ELKA_FORCE_FALLBACK=1 / ELKA_WIDTH=393 / ELKA_HEIGHT=852.
No external services, production, microphone or inference.
"""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py');d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-wardrobe-staging'));OUT.mkdir(exist_ok=True)
FALLBACK=os.getenv('ELKA_FORCE_FALLBACK')=='1'
def store(name,data):(OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
def ready(p,styled,storage):
 dlg=p.locator('dialog.elka-image-presentation[open]');im=dlg.locator('.elka-image-presentation-render');stage=dlg.locator('.elka-image-presentation-stage')
 p.wait_for_function("""v=>{const s=document.querySelector('dialog[open] .elka-image-presentation-stage');return s?.getAttribute('aria-busy')==='false' && s.dataset.styled===String(v.styled) && s.dataset.storageStyling===String(v.storage)}""",arg={'styled':styled,'storage':storage},timeout=60000)
 im.wait_for(state='visible',timeout=60000)
 assert stage.get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
 return dlg,im,stage
with r.base.server() as origin,sync_playwright() as s:
 b=s.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else s.chromium.launch(executable_path=os.getenv('ELKA_CHROMIUM','/tmp/chromium'),args=['--disable-dev-shm-usage']);ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True)
 try:
  click=d.click;click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('dressing')
  for a,n in [('width',4000),('depth',3300),('height',2800)]:p.locator('#brief-'+a).fill(str(n))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('')
  data=p.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs');const o=planOptions({kind:'dressing',w:4000,d:3300,h:2800,style:'luxury'})[0];return {project:o.project,quote:m.estimate(o.project),bom:m.bom(o.project),issues:m.validate(o.project)}}""")
  assert not data['issues'] and data['quote']['total']==4892.33 and len(data['project']['pieces'])==6
  click(p,p.locator('#brief-generate'));p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  click(p,p.locator('[data-preview-option]'));dlg,im,stage=ready(p,not FALLBACK,not FALLBACK)
  assert stage.get_attribute('data-actual-view')==('perspective' if FALLBACK else 'room')
  caption=dlg.inner_text()
  assert ('Wardrobe contents and folded textiles are illustrative styling only' in caption)==(not FALLBACK)
  assert (('proof of storage capacity' in caption or 'prove storage capacity' in caption))==(not FALLBACK)
  styled=im.get_attribute('src');store('dressing-styled',styled);(OUT/'styled-caption.txt').write_text(caption)
  if not FALLBACK:
   assert stage.get_attribute('data-preview-optics')=='scene-reflection'
   assert 'Some visible mirrors reflect the actual model' in caption
   meta=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
   assert meta['wardrobeStyling']['pieces']>0,meta
   print('Actual styled room wardrobe diagnostics',json.dumps(meta['wardrobeStyling']),flush=True)
   dlg.locator('.elka-styling-toggle input').uncheck();dlg,im,stage=ready(p,False,False)
   pure=im.get_attribute('src');assert pure!=styled;store('dressing-pure',pure)
   assert 'Wardrobe contents and folded textiles' not in dlg.inner_text()
   assert stage.get_attribute('data-preview-optics')=='scene-reflection'
   for style,image in [(True,styled),(False,pure)]:
    exact=p.evaluate("""async v=>{const r=await import('/preview.mjs'),pbr=await import('/pbr.mjs');const result=await r.renderDesignPreview(v.p,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:v.styled});return {result,info:pbr.lastPhotographicRenderInfo()}}""",{'p':data['project'],'styled':style})
    assert exact['result']['dataURL']==image and exact['result']['storageStyling']==style,exact['info']
    assert (exact['info']['wardrobeStyling']['pieces']>0)==style
  click(p,dlg.get_by_role('button',name='Open editable design',exact=True));p.locator('#catalog').wait_for(state='visible');saved=r.base.save(p)
  assert saved['project']['pieces']==data['project']['pieces'] and saved['project']['room']==data['project']['room'] and not saved['history']
  verify=d.state(p,saved['project']);assert verify['quote']==data['quote'] and verify['bom']['panels']==data['bom']['panels']
  ident=next(x['id'] for x in saved['project']['pieces'] if x['type']=='wardrobe')
  d.choose(p,ident);click(p,p.locator('#render-selected-detail'));dlg,im,stage=ready(p,False,False)
  assert stage.get_attribute('data-actual-view')=='detail'
  assert 'Wardrobe contents and folded textiles' not in dlg.inner_text()
  store('wardrobe-detail-empty',im.get_attribute('src'))
  click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(p)==saved
  # A real opening is view-only and must remove all wardrobe props, not imply contents
  # are physical stock or obstruct the operation. The same saved revision stays intact.
  d.choose(p,ident);click(p,p.locator('#open-doors'));assert p.locator('#operation-doors').input_value()=='100'
  click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,False,False)
  assert 'Wardrobe contents and folded textiles' not in dlg.inner_text()
  store('dressing-open-empty',im.get_attribute('src'))
  click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(p)==saved
  click(p,p.locator('#close-doors'));assert p.locator('#operation-doors').input_value()=='0'
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,not FALLBACK,not FALLBACK)
  ar=dlg.inner_text();assert ('محتويات الخزائن والمنسوجات المطوية' in ar)==(not FALLBACK)
  (OUT/'arabic-caption.txt').write_text(ar);store('dressing-ar',im.get_attribute('src'))
  # Escape is a real modal close, not an edit; exact saved state remains.
  p.keyboard.press('Escape');dlg.wait_for(state='hidden');assert r.base.save(p)==saved
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged premium dressing styled/pure + storage disclaimer EN/AR, empty detail, exact model/quote/BOM/history and no external calls; fallback='+str(FALLBACK),flush=True)
 finally:ctx.close();b.close();assert not external and not errors,(external,errors)
