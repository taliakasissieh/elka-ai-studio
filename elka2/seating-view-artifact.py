"""Actual opt-in seating camera with hand/fabric edits; local packaged UI, no services."""
import importlib.util,json,pathlib,sys,os,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('staging',SRC/'tabletop-styling-artifact.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
r=a.r;d=a.d;click=a.click;store=a.store;OUT=a.OUT;FALLBACK=a.FALLBACK;CHOICE=os.getenv('ELKA_SEATING_CASE','media')
assert CHOICE in ('media','corner')
def ready(p,focus,width=1400,height=900,view='room'):
 dlg=p.locator('dialog.elka-image-presentation[open]');img=dlg.locator('.elka-image-presentation-render');stage=dlg.locator('.elka-image-presentation-stage')
 p.wait_for_function("""v=>{const s=document.querySelector('dialog[open] .elka-image-presentation-stage'),i=document.querySelector('dialog[open] .elka-image-presentation-render');return s?.getAttribute('aria-busy')==='false'&&s.dataset.seatingFocus===String(v.focus)&&i?.naturalWidth===v.w&&i?.naturalHeight===v.h&&!i.hidden}""",arg={'focus':focus,'w':width,'h':height},timeout=60000)
 assert stage.get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
 if focus:assert stage.get_attribute('data-actual-view')=='room'
 if view=='perspective':assert stage.get_attribute('data-actual-view')=='perspective'
 return dlg,img,stage
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True)
 try:
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('living')
  for k,v in [('width',5000),('depth',4200),('height',2700)]:p.locator('#brief-'+k).fill(str(v))
  p.locator('#brief-style').select_option('luxury');p.locator('#brief-budget').fill('10000')
  click(p,p.locator('#brief-generate'));p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  if p.locator('[data-option]').get_attribute('data-option')!=CHOICE:click(p,p.locator('[data-select-option='+CHOICE+']'))
  p.wait_for_function("id=>document.querySelector('[data-option]')?.dataset.option===id&&document.querySelector('.brief-render img')?.complete",arg=CHOICE,timeout=60000)
  # Standard proposal remains ordinary, explicitly opt in only after room/editor opens.
  card=p.locator('.brief-card .brief-render img').get_attribute('src');store('default-compare',card)
  click(p,p.locator('[data-option]'));p.locator('#catalog').wait_for(state='visible')
  base=r.base.save(p);q=base['project'];main=next(x for x in q['pieces'] if x['type']==('sectional' if CHOICE=='corner' else 'sofa'));ident=main['id']
  d.choose(p,ident)
  if CHOICE=='corner':
   p.locator('#sectional-hand').select_option('right');click(p,p.locator('#sectional-hand-apply'))
  p.locator('#upholstery-profile').select_option('linen-ivory' if CHOICE=='corner' else 'linen-charcoal');click(p,p.locator('#upholstery-profile-apply'))
  chair=next(x for x in q['pieces'] if x['type']=='lounge-chair');d.choose(p,chair['id']);p.locator('#upholstery-profile').select_option('boucle-taupe');click(p,p.locator('#upholstery-profile-apply'))
  saved=r.base.save(p);project=saved['project'];state=d.state(p,project)
  assert state['quote']['total']==(6827.96 if CHOICE=='corner' else 6653.32) and len(state['quote']['unquotedUpholsteryProfiles'])==2
  assert len(saved['history'])==(3 if CHOICE=='corner' else 2)
  if CHOICE=='corner':assert next(x for x in project['pieces'] if x['id']==ident)['sectionalHand']=='right'
  # Exact independent camera planning, before user requests any enhanced focused image.
  poses=p.evaluate("""async q=>{const p=await import('/pbr.mjs');return [[840,560],[880,560],[1400,900]].map(([width,height])=>({default:p.photographicCameraPose(q,{width,height,az:.58,el:.24,view:'room'}),focus:p.photographicCameraPose(q,{width,height,az:.58,el:.24,view:'room',seatingFocus:true})}))}""",project)
  for po in poses:
   assert not po['default'].get('seatingFocus') and po['focus'].get('seatingFocus') and po['focus']['inside']
   assert po['focus']['seatingFocus']['pieceId']==ident and po['focus']['position'][1]==1.55
   f=po['focus']['seatingFocus'];assert f['seatFit']==1 and f['frontSamplesVisible']>=2 and f['topSamplesVisible']>=2 and f['facing']>0
  (OUT/'poses.json').write_text(json.dumps(poses,indent=2))
  click(p,p.locator('#render-current-room'));dlg,img,stage=ready(p,False)
  default=img.get_attribute('src');store('default-room',default)
  seating=dlg.locator('[data-preview-camera=seating]');assert seating.is_visible() and seating.get_attribute('aria-pressed')=='false'
  assert dlg.locator('[data-preview-camera=room]').get_attribute('aria-pressed')=='true'
  nctx=p.evaluate('window.__glContexts.length');click(p,seating);dlg,img,stage=ready(p,not FALLBACK)
  assert p.evaluate('window.__glContexts.length')==nctx+(0 if FALLBACK else 1)
  actual=img.get_attribute('src');store('seating-room',actual)
  assert seating.get_attribute('aria-pressed')=='true'
  if FALLBACK:assert 'Seating-focused view unavailable' in dlg.inner_text() and stage.get_attribute('data-actual-view')=='perspective'
  else:
   assert actual!=default and 'Seating-focused' in dlg.inner_text()
   meta=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
   assert meta['seatingFocus']==poses[-1]['focus']['seatingFocus'],meta
   (OUT/'seating-metadata.json').write_text(json.dumps(meta,indent=2))
  # Render viewport must not collapse under long disclosures. Assert the
  # actual fitted image is visible in the modal, not only valid PNG bytes.
  bounds=dlg.evaluate("""d=>{const v=d.querySelector('.elka-image-viewport'),i=d.querySelector('.elka-image-presentation-render'),a=v.getBoundingClientRect(),b=i.getBoundingClientRect(),z=d.getBoundingClientRect();return {viewportH:a.height,imageH:b.height,imageW:b.width,visibleH:Math.max(0,Math.min(a.bottom,b.bottom,z.bottom,innerHeight)-Math.max(a.top,b.top,z.top,0)),scrollTop:d.scrollTop}}""")
  (OUT/'seating-fit-bounds.json').write_text(json.dumps(bounds,indent=2))
  assert bounds['viewportH']>=100 and bounds['imageH']>=100 and bounds['visibleH']>=100,bounds
  notes=dlg.locator('.elka-image-presentation-status')
  assert notes.get_attribute('data-scroll-hint') and notes.get_attribute('tabindex')=='0'
  if notes.evaluate('e=>e.scrollHeight>e.clientHeight+2'):
   notes.press('End');p.wait_for_function("()=>{const e=document.querySelector('dialog[open] .elka-image-presentation-status');return e.scrollTop+e.clientHeight>=e.scrollHeight-3}",timeout=3000)
   notes.press('Home');p.wait_for_function("()=>document.querySelector('dialog[open] .elka-image-presentation-status').scrollTop<=2",timeout=3000)
  dlg.screenshot(path=str(OUT/'seating-modal.png'))
  # Exact independent direct wrapper matches image returned through actual UI.
  direct=p.evaluate("""async q=>{const r=await import('/preview.mjs');return r.renderDesignPreview(q,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:true,seatingFocus:true})}""",project)
  assert direct['dataURL']==actual and bool(direct.get('seatingFocus'))==(not FALLBACK)
  before=p.evaluate('window.__glContexts.length');click(p,dlg.locator('[data-preview-zoom=actual]'))
  assert dlg.locator('.elka-image-viewport').get_attribute('data-zoom')=='actual' and img.get_attribute('src')==actual
  assert p.evaluate('window.__glContexts.length')==before
  with p.expect_download(timeout=20000) as dl:click(p,dlg.locator('[data-preview-save]'))
  assert dl.value.suggested_filename=='ELKA-render.png' and dl.value.path().read_bytes()==base64.b64decode(actual.split(',')[1])
  click(p,dlg.locator('[data-preview-zoom=fit]'))
  # Quick photo uses same truthful focus distinction and reset Fit.
  click(p,dlg.get_by_role('button',name='Quick',exact=True));dlg,img,stage=ready(p,not FALLBACK,880,560)
  store('seating-quick',img.get_attribute('src'));assert seating.get_attribute('aria-pressed')=='true'
  if not FALLBACK:
   quick=img.get_attribute('src');toggle=dlg.locator('.elka-styling-toggle input');toggle.uncheck()
   p.wait_for_function("()=>{const s=document.querySelector('dialog[open] .elka-image-presentation-stage');return s?.getAttribute('aria-busy')==='false'&&s.dataset.styled==='false'&&s.dataset.seatingFocus==='true'}",timeout=60000)
   assert img.get_attribute('src')!=quick and stage.get_attribute('data-table-styling')=='false'
   store('seating-pure',img.get_attribute('src'));toggle.check()
   p.wait_for_function("()=>{const s=document.querySelector('dialog[open] .elka-image-presentation-stage');return s?.getAttribute('aria-busy')==='false'&&s.dataset.styled==='true'&&s.dataset.seatingFocus==='true'}",timeout=60000)
  click(p,dlg.locator('[data-preview-camera=perspective]'));dlg,img,stage=ready(p,False,880,560,'perspective')
  store('full-model',img.get_attribute('src'))
  assert seating.get_attribute('aria-pressed')=='false'
  click(p,dlg.locator('[data-preview-camera=room]'));dlg,img,stage=ready(p,False,880,560)
  click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(p)==saved and d.state(p,project)==state
  # A real open display door makes the opt-in seating focus unavailable. The
  # standard room/cutaway is honestly labeled, never a false focused camera.
  cabinet=next(x for x in project['pieces'] if x['type']=='display');d.choose(p,cabinet['id']);click(p,p.locator('#open-doors'))
  assert r.base.save(p)==saved
  click(p,p.locator('#render-current-room'));dlg,img,stage=ready(p,False)
  click(p,dlg.locator('[data-preview-camera=seating]'));dlg,img,stage=ready(p,False)
  assert 'Seating-focused view unavailable' in dlg.inner_text() or 'Seating-focused interior view unavailable' in dlg.inner_text(),dlg.inner_text()
  store('seating-unavailable-operation',img.get_attribute('src'));dlg.screenshot(path=str(OUT/'seating-unavailable-modal.png'))
  click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));click(p,p.locator('#close-doors'));assert r.base.save(p)==saved
  # Reopening defaults to normal room and language switch is truthful.
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  click(p,p.locator('#render-current-room'));dlg,img,stage=ready(p,False)
  click(p,dlg.locator('[data-preview-camera=seating]'));dlg,img,stage=ready(p,not FALLBACK)
  assert ('يركّز على الكنبة' in dlg.inner_text())==(not FALLBACK)
  store('seating-ar',img.get_attribute('src'));dlg.screenshot(path=str(OUT/'seating-ar-modal.png'))
  click(p,dlg.get_by_role('button',name='العودة إلى الاستوديو القابل للتعديل',exact=True));assert r.base.save(p)==saved and d.state(p,project)==state
  # Isolated selected furniture never claims a seating-focused whole-room camera.
  d.choose(p,ident);click(p,p.locator('#render-selected-detail'));dlg=p.locator('dialog.elka-image-presentation[open]');dlg.locator('.elka-image-presentation-render').wait_for(state='visible',timeout=60000)
  assert dlg.locator('.elka-image-presentation-stage').get_attribute('data-seating-focus')=='false'
  click(p,dlg.get_by_role('button',name='العودة إلى الاستوديو القابل للتعديل',exact=True));assert r.base.save(p)==saved
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged seating opt-in '+CHOICE+' fallback='+str(FALLBACK)+'; default/full unaffected, actual localized focused detail/full/quick, exact PNG/download/zoom, hand/fabric unchanged, no model/quote/BOM/history mutation',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  browser=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(browser,origin)
  finally:browser.close()
