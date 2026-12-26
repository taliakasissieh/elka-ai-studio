"""Actual local Heritage History: canonical edit/undo/redo, measured snapshot and priced deltas.
No provider or GPU needed. Optional static package path and Chromium executable.
"""
from pathlib import Path
import sys,mimetypes,json,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://revision-history.local/'
def run(browser,width,height,lang):
 page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1180,is_mobile=width<1180)
 errors=[];external=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl'||kind==='webgl2'||kind==='experimental-webgl')return null;return original.call(this,kind,...args)};""")
 def route(r):
  if not r.request.url.startswith(URL):external.append(r.request.url);r.abort();return
  rel=r.request.url[len(URL):].split('?')[0] or 'index.html'
  f=ROOT/rel
  if not f.is_file():r.fulfill(status=404,body='not found');return
  typ='text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
  r.fulfill(content_type=typ,body=f.read_bytes())
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 page.locator('[data-start=custom]').click()
 page.locator('#studio-library').click()
 page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click()
 selected=page.locator('#piece-select').input_value()
 page.locator('#workspace-edit-selected').click()
 page.locator('#select-panel [data-field=w]').fill('520')
 finish=page.locator('#select-panel [data-field=finish]');finish.select_option('white' if finish.input_value()=='oak' else 'oak')
 page.locator('#apply-piece').click()
 page.locator('#workspace-return-design').click()
 page.locator('#room-columns summary').click()
 for k,v in dict(x=2200,z=2200,w=300,d=300).items():page.locator('#column-'+k).fill(str(v))
 page.locator('#column-apply').click()
 page.locator('#save').click()
 snapshot=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 assert len(snapshot['history'])==3 and len(snapshot['future'])==0
 def enter_history():
  page.locator('#workspace-open-chat').click();page.locator('#workspace-left-history').click()
  page.locator('#revision-history').wait_for(state='visible')
 enter_history()
 current=page.locator('[data-revision-kind=current]');past=page.locator('[data-revision-kind=past][data-revision-offset="1"]')
 assert current.count()==1 and page.locator('[data-revision-kind=past]').count()==3
 assert current.get_attribute('data-price-delta')=='0'
 assert past.get_attribute('data-modified')=='1'
 page.locator('#workspace-history-content').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v056-history-overview-{width}-{lang}.png')
 # Exact price delta from the real saved adjacent snapshots and model estimator.
 price=page.evaluate("""async()=>{const {estimate}=await import('./model.mjs'); const s=JSON.parse(localStorage.getItem('elka2.project.v1'));return Math.round((estimate(s.history.at(-1)).total-estimate(s.history.at(-2)).total)*100)/100}""")
 assert float(past.get_attribute('data-price-delta'))==price
 current.locator('summary').click();current.locator('[data-revision-plan]').wait_for(state='visible')
 assert current.locator('[data-column-footprint]').count()==1
 assert current.locator('[data-project-piece]').count()==1
 past.locator('summary').click();past.locator('[data-revision-plan]').wait_for(state='visible')
 assert past.locator('[data-column-footprint]').count()==0
 assert past.locator('[data-revision-change=modified][data-component="'+selected+'"]').count()==1
 assert past.locator('[data-field=w]').inner_text().find('520')>=0 or '٥٢٠' in past.locator('[data-field=w]').inner_text()
 assert past.locator('[data-field=finish]').count()==1
 assert page.locator('#workspace-history-undo').bounding_box()['height']>=44
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.locator('#workspace-history-content').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v056-history-{width}-{lang}.png')
 # Browsing and expanding the historical plans does not mutate the saved model or history.
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 # Actual undo/redo still uses prior validated canonical snapshots.
 page.locator('#workspace-history-undo').click()
 assert page.locator('[data-revision-kind=future][data-revision-offset="1"]').count()==1
 assert page.locator('[data-revision-kind=current]').get_attribute('data-modified')=='1'
 page.locator('#workspace-history-redo').click()
 assert page.locator('[data-revision-kind=future]').count()==0
 assert page.locator('[data-revision-kind=current]').get_attribute('data-price-delta')=='0'
 page.locator('#save').click()
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 page.locator('#home').click();page.locator('#resume-project').click();enter_history()
 assert page.locator('[data-revision-kind=past]').count()==3
 assert page.locator('[data-revision-kind=current]').get_attribute('data-price-delta')=='0'
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: actual History edit deltas, measured plans, unchanged saved state/undo/redo/reopen',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
