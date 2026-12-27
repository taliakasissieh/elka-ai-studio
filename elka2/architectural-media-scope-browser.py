"""Actual architectural media proposal, quote scope and canonical edit, no provider/network."""
from pathlib import Path
import sys,mimetypes,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve()
URL='http://studio-living.local/'
def run(browser,w,h,lang):
 page=browser.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
 page.set_default_timeout(7000);errors=[];external=[];missing=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(kind,...args){if(['webgl','webgl2','experimental-webgl'].includes(kind))return null;return original.call(this,kind,...args)};""")
 def route(r):
  if not r.request.url.startswith(URL):external.append(r.request.url);r.abort();return
  f=ROOT/(r.request.url[len(URL):].split('?')[0] or 'index.html')
  if not f.is_file():missing.append(str(f));r.fulfill(status=404,body='not found');return
  typ='text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
  r.fulfill(content_type=typ,body=f.read_bytes())
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 page.locator('[data-brief-kind=living]').click()
 page.locator('#brief-width').fill('6000');page.locator('#brief-depth').fill('4800');page.locator('#brief-height').fill('2700');page.locator('#brief-style').select_option('luxury');page.locator('#brief-budget').fill('9000')
 before=page.evaluate("localStorage.getItem('elka2.project.v1')")
 page.locator('#brief-generate').click();page.locator('.brief-choose').first.wait_for()
 assert page.locator('[data-select-option]').count()==3
 options=page.locator('[data-select-option]');ids=options.evaluate_all('(rows)=>rows.map(r=>r.getAttribute("data-select-option"))');assert 'architectural-media' in ids and 'conversation' in ids and 'corner' in ids,ids
 # Exact new scope is visible on the alternative before opening, and on selected summary.
 row=page.locator('[data-select-option=architectural-media]')
 assert row.locator('[data-cladding-excluded=true]').count()==1 and row.locator('[data-floating-media-excluded=true]').count()==1
 row.click()
 page.wait_for_function("document.querySelector('.brief-render') && ['ready','unavailable'].includes(document.querySelector('.brief-render').dataset.previewState)",timeout=18000)
 assert page.locator('.brief-render').get_attribute('data-preview-state')=='ready'
 alerts=page.locator('.brief-selected-alerts');assert alerts.locator('[data-cladding-excluded=true]').is_visible() and alerts.locator('[data-floating-media-excluded=true]').is_visible()
 assert ('Total budget fit cannot be confirmed' if lang=='en' else 'لا يمكن تأكيد ملاءمة الميزانية') in alerts.inner_text()
 assert ('cladding and floating cabinet' if lang=='en' else 'توريد الكسوة والخزانة المعلقة') in page.locator('.brief-price').inner_text()
 critique=page.locator('[data-design-critique=true]');critique.locator('summary').click()
 assert ('Smallest media / storage front gap' if lang=='en' else 'أصغر خلوص أمام وحدات التلفاز والتخزين') in critique.inner_text()
 assert page.evaluate("localStorage.getItem('elka2.project.v1')")==before
 page.locator('.brief-choose[data-option=architectural-media]').click();page.locator('#save').click()
 def snapshot():return page.evaluate("""async()=>{const {estimate}=await import('./model.mjs');const {reviewProject}=await import('./review.mjs');const p=JSON.parse(localStorage.getItem('elka2.project.v1')).project;return {project:p,quote:estimate(p),checks:reviewProject(p,9000).checks}}""")
 first=snapshot();assert first['project']['room']=={'w':6000,'d':4800,'h':2700}
 pieces=first['project']['pieces'];assert len(pieces)==11,pieces
 assert sum(x['type']=='wall-cladding' for x in pieces)==2 and sum(x['type']=='floating-media' for x in pieces)==1
 assert first['quote']['total']==5521.9 and {x['type'] for x in first['quote']['excludedItems']}=={'wall-cladding','floating-media'}
 assert any(x['code']=='BUDGET_INCOMPLETE' for x in first['checks'])
 assert page.locator('#estimate [data-cladding-excluded=true]').count()==1 and page.locator('#estimate [data-floating-media-excluded=true]').count()==1
 assert not page.locator('#estimate [data-appliances-excluded=true]').count()
 assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
 page.locator('#piece-select').select_option(next(x['id'] for x in pieces if x['type']=='display'));page.locator('#workspace-edit-selected').click()
 field=page.locator('#select-panel [data-field=finish]');field.select_option('white' if field.input_value()!='white' else 'oak');page.locator('#apply-piece').click();page.locator('#save').click()
 second=snapshot();a=first['project']['pieces'];b=second['project']['pieces']
 assert len(a)==len(b);assert sum(x['finish']!=y['finish'] for x,y in zip(a,b))==1
 assert [{k:v for k,v in x.items() if k!='finish'} for x in a]==[{k:v for k,v in x.items() if k!='finish'} for x in b]
 assert first['project']['room']==second['project']['room'] and first['project']['id']==second['project']['id']
 assert not errors,errors;assert not external,external;assert not missing,missing
 print(f'PASS {w}x{h} {lang}: three actual distinct living alternatives, architectural pair of claddings and floating media unquoted before selection, actual geometry, validated manual finish edit',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 run(browser,820,1180,'ar') if os.environ.get('ELKA_BROWSER')=='webkit' else run(browser,393,852,'en')
 browser.close()
