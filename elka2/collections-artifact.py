"""Actual Collections user entry, catalog comparison/favorites and canonical add transaction.
Serve explicit source/artifact path(s), no provider, external requests or fake data.
"""
import importlib.util,pathlib,sys,os,json,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('artifact',SRC/'artifact-button-smoke.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-collections'));OUT.mkdir(parents=True,exist_ok=True)
WIDTH=int(os.getenv('ELKA_WIDTH','393'));HEIGHT=int(os.getenv('ELKA_HEIGHT','852'))
ENGINE=os.getenv('ELKA_BROWSER','chromium');TOUCH=WIDTH<1180
FALLBACK=os.getenv('ELKA_FORCE_FALLBACK')=='1'
def tap(p,l):l.tap(timeout=90000) if TOUCH else l.click(timeout=90000)
def save(p):
 tap(p,p.locator('#save'));return p.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
def tab(p,name):tap(p,p.locator('#collections-tab-'+name));assert p.locator('#collections-tab-'+name).get_attribute('aria-selected')=='true'
def product(p,t):return p.locator('[data-collection-product='+json.dumps(t)+']')
def select_product(p,action,t):tap(p,p.locator('[data-collection-'+action+'='+json.dumps(t)+']'))
def point(p,x,z):
 p.locator('#plan').scroll_into_view_if_needed()
 xy=p.evaluate("""([x,z])=>{const e=document.querySelector('#plan'),q=e.createSVGPoint();q.x=x;q.y=z;const r=q.matrixTransform(e.getScreenCTM());return [r.x,r.y]}""",[x,z])
 assert 0<=xy[0]<WIDTH and 0<=xy[1]<HEIGHT,xy
 if TOUCH:p.touchscreen.tap(*xy)
 else:p.mouse.click(*xy)
def context(b,origin):
 ctx=b.new_context(viewport={'width':WIDTH,'height':HEIGHT},has_touch=TOUCH)
 ctx.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;window.__qaCollectionsContexts=[];HTMLCanvasElement.prototype.getContext=function(t,...args){if(t==='webgl2'&&DISABLE)return null;const c=f.call(this,t,...args);if(t==='webgl2'&&c&&!window.__qaCollectionsContexts.includes(c))window.__qaCollectionsContexts.push(c);return c}})()""".replace('DISABLE','true' if FALLBACK else 'false'))
 p=ctx.new_page();errors=[];external=[];failed=[]
 p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:failed.append((r.status,r.url)) if r.status>=400 else None)
 def route(r):
  if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url and r.request.method in ('GET','HEAD'):r.continue_()
  else:external.append((r.request.method,r.request.url));r.abort()
 ctx.route('**/*',route);p.goto(origin+'/',wait_until='domcontentloaded')
 return ctx,p,errors,external,failed
def run(b,origin):
 ctx,p,errors,external,failed=context(b,origin)
 try:
  tap(p,p.locator('#nav-collections'));assert p.locator('#nav-collections').get_attribute('aria-current')=='page' and p.locator('#collections-page').is_visible()
  assert p.locator('#welcome').is_hidden() and p.locator('#studio').is_hidden()
  assert p.locator('#collections-tab-furniture').get_attribute('aria-selected')=='true'
  assert p.locator('#collections-products').is_visible() and not p.locator('#collections-rooms #showroom-mount').is_visible()
  p.evaluate('window.scrollTo(0,0)');p.screenshot(path=str(OUT/'collections-default.png'))
  catalog=p.evaluate("""async()=>{const m=await import('/collection-catalogue.mjs');return m.COLLECTION_CATALOGUE.map(c=>({...c,quote:m.collectionConcept(c.type).estimate}))}""")
  ids={x['type'] for x in catalog};assert len(ids)==39 and set(p.locator('[data-collection-product]').evaluate_all('e=>e.map(x=>x.dataset.collectionProduct)'))==ids
  # Schematic thumbnails do not instantiate enhanced renders or imply stock.
  before=p.evaluate('window.__qaCollectionsContexts.length')
  assert before==0,'Furniture route should not initialize any hidden enhanced render'
  for e in catalog:
   card=product(p,e['type'])
   assert card.get_attribute('data-price-status')==e['priceStatus']
   amount=card.locator('.collection-price').get_attribute('data-amount')
   assert amount=='' if e['priceStatus']=='excluded' else float(amount)==e['amount']
  p.locator('#collection-search').fill('sofa')
  assert product(p,'sofa').is_visible() and product(p,'sectional').is_visible() and not product(p,'desk').is_visible()
  p.locator('#collection-search').fill('');p.locator('#collection-category').select_option('living')
  assert product(p,'sofa').is_visible() and not product(p,'wardrobe').is_visible()
  p.locator('#collection-category').select_option('all');assert product(p,'wardrobe').is_visible()
  for order in ('price-asc','price-desc'):
   p.locator('#collection-sort').select_option(order)
   visible=p.locator('[data-collection-product]').evaluate_all('es=>es.map(e=>e.dataset.collectionProduct)')
   excluded={x['type'] for x in catalog if x['priceStatus']=='excluded'};assert set(visible[-len(excluded):])==excluded and not set(visible[:-len(excluded)])&excluded
   values=[next(x['amount'] for x in catalog if x['type']==v) for v in visible[:-len(excluded)]]
   assert values==sorted(values,reverse=order=='price-desc')
  p.locator('#collection-sort').select_option('featured')
  assert p.evaluate('window.__qaCollectionsContexts.length')==before
  for t in ('sofa','wardrobe','fridge'):
   c=next(x for x in catalog if x['type']==t);text=product(p,t).inner_text()
   assert all(str(c[k]) in text.replace(',','') for k in ('w','d','h')),(t,text)
  assert 'excluded' in product(p,'fridge').inner_text().lower() and 'in stock' not in product(p,'fridge').inner_text().lower()
  select_product(p,'favorite','sofa');assert p.locator('[data-collection-favorite=sofa]').get_attribute('aria-pressed')=='true'
  tap(p,p.locator('#collection-favorites'));assert product(p,'sofa').is_visible() and not product(p,'wardrobe').is_visible()
  tap(p,p.locator('#collection-favorites'))
  select_product(p,'compare','sofa');select_product(p,'compare','wardrobe')
  assert p.locator('#collection-compare-tray').is_visible();tap(p,p.locator('#collection-compare-open'))
  cmp=p.locator('#collection-comparison-dialog');assert cmp.is_visible()
  txt=cmp.inner_text().replace(',','')
  for t in ('sofa','wardrobe'):
   c=next(x for x in catalog if x['type']==t)
   assert c['label'] in txt and all(str(c[k]) in txt for k in ('w','d','h')),(t,txt)
   assert str(int(c['quote']['total'])) in txt,(c['quote']['total'],txt)
  assert 'provisional' in txt.lower() or 'illustrative' in txt.lower()
  cmp.screenshot(path=str(OUT/'compare.png'));p.keyboard.press('Escape');assert not cmp.is_visible()
  tap(p,p.locator('#collection-compare-clear'));assert not p.locator('#collection-compare-open').is_enabled() and not p.locator('#collection-compare-tray').is_visible()
  tab(p,'materials');assert p.locator('#collections-materials').is_visible()
  tab(p,'furniture');assert p.evaluate('window.__qaCollectionsContexts.length')==before
  # Explicit detail only, actual same canonical model sample, no paid inference.
  select_product(p,'detail','sofa');dlg=p.locator('#collection-detail-dialog');assert dlg.is_visible()
  img=dlg.locator('.collection-detail-image')
  img.wait_for(state='visible',timeout=90000)
  p.wait_for_function("()=>Array.from(document.querySelectorAll('#collection-detail-dialog img')).some(e=>e.complete&&e.naturalWidth>0&&e.src.startsWith('data:image/'))",timeout=90000)
  img=dlg.locator('img[src^="data:image/"]').first
  src=img.get_attribute('src');assert src.startswith('data:image/png;')
  assert dlg.locator('.collection-detail-art').get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
  assert img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')==[840,560]
  assert img.evaluate('e=>e.naturalWidth>0&&e.naturalHeight>0')
  bounds=img.evaluate("e=>{const r=e.getBoundingClientRect();return Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.top,0))}")
  assert bounds>=100,bounds
  (OUT/'sofa-detail.png').write_bytes(base64.b64decode(src.split(',')[1]));dlg.screenshot(path=str(OUT/'sofa-dialog.png'))
  delta=p.evaluate('window.__qaCollectionsContexts.length')-before
  # Same sample canonical geometry and exact quote as the displayed catalogue.
  sample=p.evaluate("""async()=>{const m=await import('/collection-catalogue.mjs'),g=await import('/render.mjs');const q=m.collectionConcept('sofa');return {p:q.piece,entry:q.entry,quote:q.estimate,faces:g.detailGeometry(q.project,{focusId:q.piece.id}).faces.length}}""")
  assert sample['p']['finish']=='oak' and sample['faces']>0 and sample['quote']['total']==1363

  assert delta==(0 if FALLBACK else 1),(delta,FALLBACK)
  exact=p.evaluate("""async()=>{const m=await import('/collection-catalogue.mjs'),r=await import('/preview.mjs'),q=m.collectionConcept('sofa');return (await r.renderDesignPreview(q.project,{view:'detail',focusId:q.piece.id,width:840,height:560,quality:'feature',styled:false})).dataURL}""")
  assert exact==src,'Actual selected catalog image must come from the exact canonical same model'
  # No existing project: explicit confirmation creates only an empty measured room.
  decisions=[]
  def accept(d):
   decisions.append(d.message)
   if len(decisions)==1:d.dismiss()
   else:d.accept()
  p.on('dialog',accept);tap(p,dlg.locator('[data-collection-detail-add=sofa]'))
  assert dlg.is_visible() and p.locator('#studio').is_hidden() and len(decisions)==1
  tap(p,dlg.locator('[data-collection-detail-add=sofa]'))
  p.locator('#workspace-design').wait_for(state='visible');assert p.locator('#plan').is_visible()
  assert len(decisions)==2,decisions
  blank=save(p);assert blank['project']['kind']=='custom' and not blank['project']['pieces'] and not blank['history']
  point(p,1700,1300);one=save(p);sofa=one['project']['pieces'][0]
  assert len(one['project']['pieces'])==1 and sofa['type']=='sofa' and one['history'][-1]==blank['project']
  c=next(x for x in catalog if x['type']=='sofa');assert all(sofa[k]==c[k] for k in ('w','d','h')) and sofa['finish']==c['defaultFinish']
  quote=p.evaluate("async q=>(await import('/model.mjs')).estimate(q)",one['project']);assert quote['total']==c['quote']['total']
  # Existing dirty project: edit furniture visibly, navigate without saving,
  # and arm another piece without replacing or silently committing the dirty edit.
  p.locator('#piece-select').select_option(sofa['id'])
  if not p.locator('#workspace-details').is_visible():tap(p,p.locator('#workspace-tab-details'))
  p.locator('#select-panel [data-field=finish]').select_option('walnut');tap(p,p.locator('#apply-piece'))
  dirtypiece=dict(sofa,finish='walnut')
  tap(p,p.locator('#nav-collections'));tab(p,'furniture');assert p.locator('[data-collection-favorite=sofa]').get_attribute('aria-pressed')=='true'
  select_product(p,'add','chair');p.locator('#plan').wait_for(state='visible')
  dirty=save(p)
  assert dirty['project']['pieces']==[dirtypiece] and dirty['history'][-1]==one['project'] and len(dirty['history'])==len(one['history'])+1 and len(decisions)==2
  point(p,3700,3000);two=save(p);assert len(two['project']['pieces'])==2 and two['project']['id']==one['project']['id'] and two['history'][-1]==dirty['project']
  assert two['project']['pieces'][0]==dirtypiece and two['project']['pieces'][1]['type']=='chair'
  tap(p,p.locator('#undo'));assert save(p)['project']==dirty['project'];tap(p,p.locator('#redo'));assert save(p)==two
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  tap(p,p.locator('#nav-collections'));tab(p,'furniture');assert p.locator('[data-collection-favorite=sofa]').get_attribute('aria-pressed')=='true'
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  p.screenshot(path=str(OUT/'collections-ar.png'))
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-collections'));tab(p,'furniture');assert p.locator('[data-collection-favorite=sofa]').get_attribute('aria-pressed')=='true'
  tab(p,'rooms');assert p.locator('#collections-rooms #showroom-mount').is_visible()
  tap(p,p.locator('#nav-discover'));tap(p,p.locator('#resume-project'));assert save(p)==two
  assert not errors and not failed and not external,(errors,failed,external)
  print('PASS Collections actual',ENGINE,WIDTH,'catalog39, search/categories/favorites/compare/detail, safe empty start, canonical add, existing project, UndoRedo/reopen/AR, no external',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
