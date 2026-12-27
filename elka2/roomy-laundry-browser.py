"""Actual guided roomy laundry and canonical edit, no provider/network."""
from pathlib import Path
import sys,mimetypes,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve()
URL='http://studio-laundry.local/'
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
 page.locator('[data-brief-kind=laundry]').click()
 page.locator('#brief-width').fill('5000');page.locator('#brief-depth').fill('4000');page.locator('#brief-height').fill('2700');page.locator('#brief-style').select_option('warm');page.locator('#brief-budget').fill('1500')
 before=page.evaluate("localStorage.getItem('elka2.project.v1')")
 page.locator('#brief-generate').click();page.locator('.brief-choose').first.wait_for()
 assert page.locator('[data-select-option]').count()==3
 assert all(x.startswith('simpler-') for x in page.locator('[data-select-option]').evaluate_all('(rows)=>rows.map(r=>r.dataset.selectOption)'))
 assert page.evaluate("localStorage.getItem('elka2.project.v1')")==before
 page.locator('#brief-budget').fill('4000');page.locator('#brief-generate').click();page.locator('.brief-choose').first.wait_for()
 options=page.locator('[data-select-option]');ids=options.evaluate_all('(rows)=>rows.map(r=>r.getAttribute("data-select-option"))');assert 'laundry-parallel' in ids,ids
 for candidate in ids:
  page.locator(f'[data-select-option={candidate}]').click()
  page.wait_for_function("document.querySelector('.brief-render') && ['ready','unavailable'].includes(document.querySelector('.brief-render').dataset.previewState)",timeout=15000)
  state=page.locator('.brief-render').get_attribute('data-preview-state');print(candidate,state,page.locator('.brief-render').get_attribute('data-preview-quality'),flush=True)
  assert state=='ready' and page.locator('.brief-render-image').is_visible(),(candidate,state)
 page.locator('[data-select-option=laundry-parallel]').click()
 page.locator('.brief-render').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/v092-laundry-{lang}.png')

 critique=page.locator('[data-design-critique=true]');critique.locator('summary').click()
 assert ('Smallest laundry work-front gap' if lang=='en' else 'أصغر خلوص أمام وحدات الغسيل') in critique.inner_text();assert ('Model geometry checks passed' if lang=='en' else 'اجتاز النموذج فحوص الهندسة') in critique.inner_text();assert ('Washer / dryer supply' if lang=='en' else 'توريد الغسالة والنشافة') in critique.inner_text()
 assert page.evaluate("localStorage.getItem('elka2.project.v1')")==before
 page.locator('.brief-choose[data-option=laundry-parallel]').click();page.locator('#save').click()
 def snapshot():return page.evaluate("""async()=>{const {estimate}=await import('./model.mjs');const {reviewProject}=await import('./review.mjs');const p=JSON.parse(localStorage.getItem('elka2.project.v1')).project;return {project:p,quote:estimate(p),warnings:reviewProject(p).counts.warnings}}""")
 first=snapshot();assert first['project']['room']=={'w':5000,'d':4000,'h':2700};assert first['warnings']>=0
 pieces=first['project']['pieces'];assert len(pieces)==14,(pieces,first['quote']);assert {'washer-space','dryer-space','sink','base','drawer','tall','wall'}<=set(x['type'] for x in pieces);assert first['quote']['total']==3289.1;assert {x['type'] for x in first['quote']['excludedItems']}=={'washer-space','dryer-space'}

 page.locator('#piece-select').select_option(next(x['id'] for x in pieces if x['type']=='base'));page.locator('#workspace-edit-selected').click()
 field=page.locator('#select-panel [data-field=finish]');field.select_option('white' if field.input_value()!='white' else 'oak');page.locator('#apply-piece').click();page.locator('#save').click()
 second=snapshot();assert second['warnings']==first['warnings'];assert first['project']['room']==second['project']['room'];assert first['quote']['total']!=second['quote']['total'];assert first['project']['id']==second['project']['id']
 # All unchanged furniture and exact finish-only edit.
 a=first['project']['pieces'];b=second['project']['pieces'];assert len(a)==len(b);assert sum(x['finish']!=y['finish'] for x,y in zip(a,b))==1
 assert [{k:v for k,v in x.items() if k!='finish'} for x in a]==[{k:v for k,v in x.items() if k!='finish'} for x in b]
 assert not errors,errors;assert not external,external;assert not missing,missing
 print(f'PASS {w}x{h} {lang}: three actual roomy laundry options, actual 14-piece opposing laundry with two unquoted appliance envelopes and budget-aware simpler alternatives, detached selection and exact quote-preserving geometry',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 run(browser,820,1180,'ar') if os.environ.get('ELKA_BROWSER')=='webkit' else run(browser,393,852,'en')
 browser.close()
