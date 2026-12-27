"""Actual packaged optional cabinet display styling in luxury living/dining.
Run with ELKA_DISPLAY_KIND=living|dining, ELKA_BROWSER=webkit, ELKA_FORCE_FALLBACK=1.
The rendered props are not editable products, price, BOM or storage proof.
"""
import base64,importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve();sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py');d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-display-styling'));OUT.mkdir(exist_ok=True)
FALLBACK=os.getenv('ELKA_FORCE_FALLBACK')=='1';KIND=os.getenv('ELKA_DISPLAY_KIND','living')
assert KIND in ('living','dining')
def store(name,data):(OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
def ready(p,styled,display):
 dlg=p.locator('dialog.elka-image-presentation[open]');im=dlg.locator('.elka-image-presentation-render');stage=dlg.locator('.elka-image-presentation-stage')
 p.wait_for_function("""v=>{const s=document.querySelector('dialog[open] .elka-image-presentation-stage');return s?.getAttribute('aria-busy')==='false'&&s.dataset.styled===String(v.styled)&&s.dataset.displayStyling===String(v.display)}""",arg={'styled':styled,'display':display},timeout=60000)
 im.wait_for(state='visible',timeout=60000)
 assert stage.get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
 assert stage.get_attribute('data-storage-styling')=='false'
 return dlg,im,stage
def english(dlg,show):
 text=dlg.inner_text()
 assert ('Illustrative display contents only' in text)==show
 if show:assert 'not included in the estimate or BOM' in text and 'not proof of storage capacity' in text
 return text
def change_front(p,ident,front):
 d.choose(p,ident)
 p.locator('#interior-front').select_option(front)
 assert p.locator('#interior-apply').is_enabled()
 click(p,p.locator('#interior-apply'))
 return r.base.save(p)
def ret(p,dlg,saved):
 click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(p)==saved
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True)
 try:
  room={'w':5000,'d':4200,'h':2700} if KIND=='living' else {'w':4500,'d':4500,'h':2700};choice='media' if KIND=='living' else 'service';price=6653.32 if KIND=='living' else 4816.96;count=9 if KIND=='living' else 10
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option(KIND)
  for a,key in [('width','w'),('depth','d'),('height','h')]:p.locator('#brief-'+a).fill(str(room[key]))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('')
  data=p.evaluate("""async v=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs');const o=planOptions(v.brief).find(o=>o.id===v.choice);return {project:o.project,quote:m.estimate(o.project),bom:m.bom(o.project),issues:m.validate(o.project)}}""",{'brief':dict(kind=KIND,style='luxury',**room),'choice':choice})
  assert not data['issues'] and data['quote']['total']==price and len(data['project']['pieces'])==count
  cabinets=[x for x in data['project']['pieces'] if x['type']=='display']
  assert len(cabinets)==2 and all(x['interior']['front']=='glass' and x['interior']['shelves']==4 for x in cabinets)
  assert p.evaluate('window.__glContexts.length')==0
  click(p,p.locator('#brief-generate'));p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  if p.locator('[data-option]').get_attribute('data-option')!=choice:
   click(p,p.locator('[data-select-option="'+choice+'"]'))
   p.wait_for_function("""id=>document.querySelector('[data-option]')?.dataset.option===id&&document.querySelector('.brief-card .brief-render img')?.complete""",arg=choice,timeout=60000)
   p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  card=p.locator('.brief-card .brief-render img').get_attribute('src');store(KIND+'-card',card)
  click(p,p.locator('[data-preview-option]'));dlg,im,stage=ready(p,not FALLBACK,not FALLBACK)
  assert stage.get_attribute('data-actual-view') in (('perspective',) if FALLBACK else ('room','room-cutaway'))
  styled=im.get_attribute('src');store(KIND+'-styled',styled);(OUT/'styled-caption.txt').write_text(english(dlg,not FALLBACK))
  if not FALLBACK:
   meta=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
   assert meta['displayStyling']['pieces']==2,meta
   print(KIND,'Actual staged display diagnostics',json.dumps(meta['displayStyling']), 'view',stage.get_attribute('data-actual-view'),flush=True)
   dlg.locator('.elka-styling-toggle input').uncheck();dlg,im,stage=ready(p,False,False)
   pure=im.get_attribute('src');assert pure!=styled;store(KIND+'-pure',pure);english(dlg,False)
   for style,image in [(True,styled),(False,pure)]:
    exact=p.evaluate("""async v=>{const r=await import('/preview.mjs'),pbr=await import('/pbr.mjs');const result=await r.renderDesignPreview(v.p,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:v.styled});return {result,info:pbr.lastPhotographicRenderInfo()}}""",{'p':data['project'],'styled':style})
    assert exact['result']['dataURL']==image and exact['result']['displayStyling']==style,exact['info']
    assert (exact['info']['displayStyling']['pieces']>0)==style
  click(p,dlg.get_by_role('button',name='Open editable design',exact=True));p.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(p);assert saved['project']['pieces']==data['project']['pieces'] and saved['project']['room']==data['project']['room'] and not saved['history']
  verify=d.state(p,saved['project']);assert verify['quote']==data['quote'] and verify['bom']['panels']==data['bom']['panels']
  ident=cabinets[0]['id'];d.choose(p,ident)
  click(p,p.locator('#render-selected-detail'));dlg,im,stage=ready(p,False,False)
  assert stage.get_attribute('data-actual-view')=='detail';english(dlg,False);store('display-detail-empty',im.get_attribute('src'));ret(p,dlg,saved)
  d.choose(p,ident);click(p,p.locator('#open-doors'));assert p.locator('#operation-doors').input_value()=='100'
  click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,False,False)
  english(dlg,False);store(KIND+'-operated-empty',im.get_attribute('src'));ret(p,dlg,saved)
  click(p,p.locator('#close-doors'));assert p.locator('#operation-doors').input_value()=='0'
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,not FALLBACK,not FALLBACK)
  ar=dlg.inner_text();assert ('محتويات خزائن العرض توضيحية فقط' in ar)==(not FALLBACK)
  (OUT/'arabic-caption.txt').write_text(ar);store(KIND+'-ar',im.get_attribute('src'))
  p.keyboard.press('Escape');dlg.wait_for(state='hidden');assert r.base.save(p)==saved
  click(p,p.locator('#lang'))
  # Actual open-front edit is real furniture geometry, not an aesthetic flag.
  opened=change_front(p,ident,'open')
  assert opened['history'][-1]==saved['project'] and len(opened['history'])==1
  assert next(x for x in opened['project']['pieces'] if x['id']==ident)['interior']['front']=='open'
  openState=d.state(p,opened['project']);assert openState['quote']['total']!=price
  click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,not FALLBACK,not FALLBACK)
  english(dlg,not FALLBACK);store(KIND+'-open-front-styled',im.get_attribute('src'));ret(p,dlg,opened)
  assert d.state(p,opened['project'])==openState
  # Close both actual carcass fronts with explicit canonical edits; no props
  # must be inserted behind opaque fronts, whether styling is on or off.
  opaque1=change_front(p,ident,'hinged');opaque2=change_front(p,cabinets[1]['id'],'hinged')
  assert opaque2['history'][-1]==opaque1['project']
  assert all(x['interior']['front']=='hinged' for x in opaque2['project']['pieces'] if x['type']=='display')
  click(p,p.locator('#render-current-room'));dlg,im,stage=ready(p,not FALLBACK,False)
  english(dlg,False);store(KIND+'-opaque-room',im.get_attribute('src'))
  if not FALLBACK:
   opaque=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
   assert opaque['displayStyling']['pieces']==0
  ret(p,dlg,opaque2);click(p,p.locator('#undo'));assert r.base.save(p)['project']==opaque1['project'];click(p,p.locator('#redo'));assert r.base.save(p)==opaque2
  p.reload(wait_until='domcontentloaded');click(p,p.locator('#resume-project'));assert r.base.save(p)==opaque2
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged '+KIND+' display optional contents glass/open, pure/private, actual operation/detail/opaque skips, EN/AR, exact same model/quote/BOM/history through views, explicit edits and undo/redo/reopen. Fallback='+str(FALLBACK),flush=True)
 finally:ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
