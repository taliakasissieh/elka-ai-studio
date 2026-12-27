"""Capture real warm/luxury kitchen and living-room renders from public Compare; no external service."""
import importlib.util,pathlib,sys,os,base64,json
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve();OUT=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else os.getenv('ELKA_QA_IMAGES','/tmp/elka-visual-acceptance'));OUT.mkdir(exist_ok=True)
spec=importlib.util.spec_from_file_location('d',APP/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d)
r=d.r; d.r.base.APP=APP
with r.base.server() as origin,sync_playwright() as p:
 b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
 for kind,style,w,dep,h in [('kitchen','warm',5000,4000,2700),('kitchen','luxury',5000,4000,2700),('living','warm',5000,4200,2700)]:
  name=kind+'-'+style
  ctx,page,external,errors,console=r.context_page(b,origin,False,False,True)
  try:
   d.click(page,page.locator('#brief-start'));page.locator('#brief-kind').select_option(kind)
   for key,val in [('width',w),('depth',dep),('height',h)]: page.locator('#brief-'+key).fill(str(val))
   page.locator('#brief-style').select_option(style);page.locator('#brief-budget').fill('')
   assert page.evaluate('window.__glContexts.length')==0
   d.click(page,page.locator('#brief-generate'))
   fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
   v=page.evaluate("""async b=>{const m=await import('/model.mjs'),r=await import('/planner.mjs');return r.planOptions(b).map(o=>({...o,actualQuote:m.estimate(o.project),actualBOM:m.bom(o.project),errors:m.validate(o.project)}))}""",{'kind':kind,'style':style,'w':w,'d':dep,'h':h})
   key=page.locator('[data-option]').get_attribute('data-option');option=next(o for o in v if o['id']==key)
   assert not option['errors'] and option['estimate']==option['actualQuote']
   assert option['actualBOM']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
   assert page.evaluate('window.__glContexts.length')==1
   src=img.get_attribute('src');(OUT/(name+'-card.png')).write_bytes(base64.b64decode(src.split(',')[1]))
   page.locator('.brief-card').screenshot(path=str(OUT/(name+'-card-ui.png')))
   d.click(page,page.locator('[data-preview-option]'))
   dialog=page.locator('dialog.elka-image-presentation[open]');im=dialog.locator('.elka-image-presentation-render');im.wait_for(state='visible',timeout=60000)
   stage=dialog.locator('.elka-image-presentation-stage')
   assert stage.get_attribute('data-preview-quality')=='enhanced'
   assert stage.get_attribute('data-actual-view')=='room'
   full=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
   independent=page.evaluate("""async a=>{const {renderDesignPreview}=await import('/preview.mjs');return renderDesignPreview(a.p,{width:a.w,height:a.h,view:'room',az:.58,el:.24,perspective:true,styled:true})}""",{'p':option['project'],'w':dims[0],'h':dims[1]})
   assert full==independent['dataURL']
   (OUT/(name+'-full.png')).write_bytes(base64.b64decode(full.split(',')[1]));(OUT/(name+'.json')).write_text(json.dumps(option,indent=2))
   dialog.screenshot(path=str(OUT/(name+'-modal-ui.png')))
   d.click(page,dialog.get_by_role('button',name='Open editable design',exact=True));page.locator('#catalog').wait_for(state='visible')
   saved=r.base.save(page)['project'];assert saved['pieces']==option['project']['pieces'] and saved['room']==option['project']['room']
   frozen=page.evaluate("""async p=>{const m=await import('/model.mjs');return {quote:m.estimate(p),bom:m.bom(p)}}""",saved)
   assert frozen['quote']==option['actualQuote']
   # Project IDs are generated independently for each planning request, so normalize only the top-level reference.
   assert {k:v for k,v in frozen['bom'].items() if k!='projectId'}=={k:v for k,v in option['actualBOM'].items() if k!='projectId'}
   page.screenshot(path=str(OUT/(name+'-studio-ui.png')))
   assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
   print('PASS',name,key,len(saved['pieces']),option['estimate']['total'],'exact full-model-derived image, editable handoff, estimate/BOM, no context leaks')
  finally:ctx.close();assert not external,external;assert not errors,errors
 b.close()
