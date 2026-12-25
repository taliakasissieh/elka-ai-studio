"""Actual packaged dressing vanity optional staging, styled/pure, quote/BOM; run with Chrome 152 local executable. No external API.
Usage: python vanity-staging-artifact.py [dist]
"""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve();sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py');d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-vanity-staging'));OUT.mkdir(exist_ok=True)
def store(n,data):(OUT/(n+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
with r.base.server() as origin,sync_playwright() as s:
 b=s.chromium.launch(executable_path=os.getenv('ELKA_CHROMIUM','/tmp/chromium'),args=['--disable-dev-shm-usage']);ctx,p,external,errors,console=r.context_page(b,origin,False,False,True)
 try:
  click=d.click;click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('dressing')
  for a,n in [('width',4000),('depth',3300),('height',2800)]:p.locator('#brief-'+a).fill(str(n))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('')
  data=p.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),a=await import('/architectural-scene.mjs');const o=planOptions({kind:'dressing',w:4000,d:3300,h:2800,style:'luxury'})[0];return {project:o.project,quote:m.estimate(o.project),bom:m.bom(o.project),issues:m.validate(o.project),staging:a.architecturalContext(o.project).vanityAccents}}""")
  assert not data['issues'] and data['quote']['total']==4892.33 and len(data['project']['pieces'])==6 and data['staging']
  click(p,p.locator('#brief-generate'));p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  click(p,p.locator('[data-preview-option]'));dlg=p.locator('dialog.elka-image-presentation[open]');im=dlg.locator('.elka-image-presentation-render');im.wait_for(state='visible',timeout=60000)
  assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-actual-view')=='room'
  styled=im.get_attribute('src');store('dressing-styled',styled)
  toggle=dlg.locator('.elka-styling-toggle input');toggle.uncheck()
  p.wait_for_function("document.querySelector('dialog[open] .elka-image-presentation-stage')?.dataset.styled==='false' && document.querySelector('dialog[open] .elka-image-presentation-stage')?.getAttribute('aria-busy')==='false'")
  im.wait_for(state='visible');pure=im.get_attribute('src');assert pure!=styled;store('dressing-pure',pure)
  # Confirm exact same actual project for both style modes; no decorative geometry in model.
  for style,image in [(True,styled),(False,pure)]:
   exact=p.evaluate("""async v=>(await (await import('/preview.mjs')).renderDesignPreview(v.p,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:v.styled})).dataURL""",{'p':data['project'],'styled':style});assert exact==image
  click(p,dlg.get_by_role('button',name='Open editable design',exact=True));p.locator('#catalog').wait_for(state='visible');saved=r.base.save(p)
  assert saved['project']['pieces']==data['project']['pieces'] and saved['project']['room']==data['project']['room'] and not saved['history']
  verify=d.state(p,saved['project']);assert verify['quote']==data['quote'] and verify['bom']['panels']==data['bom']['panels']
  print('PASS actual dressing vanity optional staging/pure 1400×900, canonical six components 4892.33 JOD exact, unchanged model/quote/BOM/history',flush=True)
 finally:ctx.close();b.close();assert not external and not errors,(external,errors)
