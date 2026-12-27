"""Actual measured dressing proposal with explicitly requested mirrored sliding wardrobes."""
import importlib.util,os,pathlib,sys,base64
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('measured',APP/'measured-brief-smoke.py')
q=importlib.util.module_from_spec(spec);spec.loader.exec_module(q);r=q.r;r.base.APP=APP
def run(browser,origin):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
  page.locator('#elka-brief').wait_for(state='visible')
  page.locator('#brief-kind').select_option('dressing')
  for key,v in [('width',4000),('depth',3300),('height',2800),('budget',100000)]:page.locator('#brief-'+key).fill(str(v))
  page.locator('#brief-style').select_option('warm')
  page.locator('#brief-storage').select_option('drawer-rich')
  page.locator('#brief-front-preference').select_option('sliding-mirror')
  q.click(page,page.locator('#brief-generate'))
  assert page.locator('#brief-storage').input_value()=='drawer-rich'
  assert page.locator('#brief-front-preference').input_value()=='sliding-mirror'
  assert page.locator('.brief-card').count()==0
  assert 'drawer' in page.locator('.brief-status').inner_text().lower()
  page.locator('#brief-storage').select_option('hanging-shelves')
  brief={'kind':'dressing','w':4000,'d':3300,'h':2800,'style':'warm','budget':100000,'storageIntent':'hanging-shelves','frontPreference':'sliding-mirror'}
  options=page.evaluate("""async b=>{const {planOptions}=await import('/planner.mjs');return planOptions(b)}""",brief)
  assert len(options)>=2 and len({r.base.fingerprint(o['project']) for o in options})==len(options)
  for o in options:
   wardrobes=[p for p in o['project']['pieces'] if p['type']=='wardrobe']
   assert wardrobes and all(p['interior']['front']=='sliding-mirror' and p['interior']['drawers']==0 for p in wardrobes)
   assert any(p['interior']['hanging']=='long' for p in wardrobes)
   assert o['review']['withinBudget'] is None and o['estimate']['unquotedFronts']
  q.click(page,page.locator('#brief-generate'));fig=q.ready(page)
  ident=page.locator('[data-option]').get_attribute('data-option');o=next(x for x in options if x['id']==ident)
  warning=page.locator('.brief-card [data-unquoted-fronts=true]')
  assert warning.is_visible() and 'budget fit cannot be confirmed' in warning.inner_text()
  assert warning.evaluate("(e)=>!!(e.compareDocumentPosition(document.querySelector('.brief-render')) & Node.DOCUMENT_POSITION_FOLLOWING)")
  assert page.locator('[data-select-option]').count()==len(options)
  assert fig.get_attribute('data-preview-quality')=='enhanced'
  img=fig.locator('img');actual=img.get_attribute('src');dims=img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  expected=page.evaluate("""async v=>{const {renderDesignPreview}=await import('/preview.mjs');return await renderDesignPreview(v.p,{view:'room',quality:'feature',width:v.w,height:v.h})}""",{'p':o['project'],'w':dims[0],'h':dims[1]})
  # Room rendering uses deterministic canonical geometry, generated independently.
  assert actual==expected['dataURL']
  dest=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-sliding-guided'));dest.mkdir(exist_ok=True)
  (dest/'recommended.png').write_bytes(base64.b64decode(actual.split(',')[1]))
  q.click(page,page.locator('[data-option]'));page.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(page);assert saved['project']['room']==o['project']['room'] and saved['project']['pieces']==o['project']['pieces']
  assert saved['budget']==100000 and page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  assert page.locator('#estimate [data-unquoted-fronts=true]').is_visible()
  print('PASS measured guided mirrored dressing',len(options),'distinct layouts, explicit drawer-rich refusal, no silent change, warning before render, exact enhanced handoff and incomplete budget')
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
