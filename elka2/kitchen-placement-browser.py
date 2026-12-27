"""Actual guided kitchen placement advice and canonical edit, no provider/network."""
from pathlib import Path
import sys,mimetypes,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve()
URL='http://studio-kitchen.local/'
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
 page.locator('[data-brief-kind=kitchen]').click()
 page.locator('#brief-budget').fill('7000',timeout=6000)
 page.locator('#brief-openings summary').click()
 page.locator('#brief-opening-type').select_option('door')
 page.locator('#brief-opening-wall').select_option('south')
 for field,value in [('offset','2000'),('width','900'),('height','2100'),('sill','0')]:
  if page.locator('#brief-opening-'+field).is_enabled():page.locator('#brief-opening-'+field).fill(value)
 page.locator('#brief-opening-add').click()
 assert '900' in page.locator('.brief-opening-list').first.inner_text()
 before=page.evaluate("localStorage.getItem('elka2.project.v1')")
 page.locator('#brief-generate').click();page.locator('.brief-choose').first.wait_for()
 critique=page.locator('[data-design-critique=true]');critique.locator('summary').click();txt=critique.inner_text()
 assert ('contiguous adjacent prep' in txt and 'not a safety standard' in txt) if lang=='en' else ('تحضير متصل' in txt and 'ليس معيار سلامة' in txt)
 options=page.locator('[data-select-option]');assert options.count()>=2
 original=page.locator('[data-select-option][aria-pressed=true]').get_attribute('data-select-option')
 other=next(i for i in range(options.count()) if options.nth(i).get_attribute('data-select-option')!=original);options.nth(other).click()
 critique=page.locator('[data-design-critique=true]');critique.locator('summary').click()
 assert ('contiguous adjacent prep' if lang=='en' else 'تحضير متصل') in critique.inner_text()
 assert page.evaluate("localStorage.getItem('elka2.project.v1')")==before
 page.locator(f'[data-select-option="{original}"]').click()
 page.locator('.brief-choose').first.click();page.locator('#save').click()
 def snapshot():return page.evaluate("""async()=>{const {estimate}=await import('./model.mjs');const {kitchenPlacementReview}=await import('./kitchen-placement.mjs');const p=JSON.parse(localStorage.getItem('elka2.project.v1')).project;return {project:p,quote:estimate(p),placement:kitchenPlacementReview(p.pieces,p.room)}}""")
 first=snapshot();assert first['project']['room']['features'][0]['wall']=='south';assert first['placement']['landings']
 page.locator('#piece-select').select_option(first['project']['pieces'][0]['id']);page.locator('#workspace-edit-selected').click()
 field=page.locator('#select-panel [data-field=finish]')
 field.select_option('white' if field.input_value()!='white' else 'oak');page.locator('#apply-piece').click();page.locator('#save').click()
 second=snapshot();assert first['placement']==second['placement'];assert first['project']['room']==second['project']['room'];assert first['quote']['total']!=second['quote']['total'];assert first['project']['id']==second['project']['id']
 # All unchanged furniture and exact finish-only edit.
 a=first['project']['pieces'];b=second['project']['pieces'];assert len(a)==len(b);assert sum(x['finish']!=y['finish'] for x,y in zip(a,b))==1
 assert [{k:v for k,v in x.items() if k!='finish'} for x in a]==[{k:v for k,v in x.items() if k!='finish'} for x in b]
 assert not errors,errors;assert not external,external;assert not missing,missing
 print(f'PASS {w}x{h} {lang}: exact measured door, bilingual kitchen landing advice, detached selection, actual finish edit prices and unchanged placement',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 run(browser,820,1180,'ar') if os.environ.get('ELKA_BROWSER')=='webkit' else run(browser,393,852,'en')
 browser.close()
