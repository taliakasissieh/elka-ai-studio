"""Keyboard-accessible exact front selection in actual local Canvas2D app.
Direct 3D hit-test is deliberately unavailable here, verified separately via WebGL.
Optional packaged artifact path; no provider/network.
"""
from pathlib import Path
import sys,mimetypes,json
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://part-ui.local/'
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
 page.locator('[data-start=wardrobe]').click()
 canvas=page.locator('#viewport');page.wait_for_function("document.querySelector('#viewport').width>10")
 controls=page.locator('#front-pick-controls');status=page.locator('#front-pick-status');selection=page.locator('#front-pick-selection')
 def total():return int(canvas.get_attribute('data-operated-pieces'))
 def snapshot():
  page.locator('#save').click();return page.evaluate("localStorage.getItem('elka2.project.v1')")
 before=snapshot();quote=page.locator('#studio-estimate-total').inner_text();p=json.loads(before)['project']['pieces'][0]
 page.locator('#camera-front').click()
 assert controls.is_visible() and page.locator('#front-pick-toggle').is_disabled()
 assert canvas.get_attribute('data-front-pick-active')=='false'
 assert ('unavailable' if lang=='en' else 'غير متاح') in page.locator('#front-pick-note').inner_text()
 page.locator('#front-pick-fields summary').click()
 for b in [page.locator('#front-pick-piece'),page.locator('#front-pick-part'),page.locator('#front-pick-open'),page.locator('#front-pick-close')]:
  box=b.bounding_box();assert box['height']>=44 and box['width']>=44
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 # Native select and keyboard choose actual canonical door, no operation.
 page.locator('#front-pick-piece').select_option(p['id'])
 assert page.locator('#piece-select').input_value()==p['id'] and total()==0
 assert page.locator('#front-pick-open').is_disabled()
 option_ids=page.locator('#front-pick-part option').evaluate_all('(e)=>e.map(x=>x.value)')
 assert option_ids==['','door-1','door-2']
 page.locator('#front-pick-part').select_option('door-1')
 assert controls.get_attribute('data-picked-part')=='door-1' and controls.get_attribute('data-pick-source')=='manual' and total()==0
 assert page.locator('#front-pick-open').is_enabled()
 page.locator('#front-pick-open').click();assert total()==1
 assert status.get_attribute('data-reason')=='OPENED' and selection.get_attribute('data-fraction')=='1'
 assert page.locator('[data-operation-part=door-1]').is_checked() and not page.locator('[data-operation-part=door-2]').is_checked()
 page.locator('#front-pick-part').select_option('door-2');assert selection.get_attribute('data-fraction')=='0'
 page.locator('#front-pick-open').click();assert total()==1 and status.get_attribute('data-reason')=='OPENED'
 assert page.locator('[data-operation-part=door-1]').is_checked() and page.locator('[data-operation-part=door-2]').is_checked()
 page.locator('#front-pick-close').click();assert total()==1
 assert status.get_attribute('data-reason')=='CLOSED' and selection.get_attribute('data-fraction')=='0'
 assert page.locator('[data-operation-part=door-1]').is_checked() and not page.locator('[data-operation-part=door-2]').is_checked()
 # Existing partial travel is retained when opening the second actual door.
 page.locator('#operation-doors').fill('45')
 assert page.locator('#operation-doors').input_value()=='45'
 page.locator('#front-pick-open').click()
 assert status.get_attribute('data-reason')=='OPENED_AT_EXISTING_FRACTION' and selection.get_attribute('data-fraction')=='0.45'
 assert page.locator('#operation-doors').input_value()=='45'
 page.locator('#front-pick-controls').scroll_into_view_if_needed()
 page.screenshot(path=f'/tmp/elka-v054-front-ui-{width}-{lang}.png')
 page.locator('#batch-close-all').click();assert total()==0
 assert selection.get_attribute('data-fraction')=='0' and page.locator('#front-pick-open').is_enabled()
 assert snapshot()==before and page.locator('#studio-estimate-total').inner_text()==quote
 assert page.locator('#undo').is_disabled() and page.locator('#redo').is_disabled()
 page.locator('#view-plan').click();assert not controls.is_visible()
 page.locator('#view-3d').click();assert controls.is_visible()
 page.locator('#walk-toggle').click();assert not controls.is_visible()
 page.locator('#walk-toggle').click();assert controls.is_visible()
 # Actual obstruction: closed living sideboard front cannot be opened.
 page.locator('#home').click();page.locator('[data-start=living]').click()
 before_living=snapshot()
 if not page.locator('#front-pick-piece').is_visible():page.locator('#front-pick-fields summary').click()
 sideboard=next(p for p in json.loads(before_living)['project']['pieces'] if p['type']=='sideboard')
 page.locator('#front-pick-piece').select_option(sideboard['id']);page.locator('#front-pick-part').select_option('door-1');page.locator('#front-pick-open').click()
 assert total()==0 and status.get_attribute('data-reason')=='STATIC_CLEARANCE' and status.get_attribute('data-error')=='true'
 assert ('possible modeled obstruction' if lang=='en' else 'عائق محتمل') in status.inner_text()
 assert ('Lounge chair' if lang=='en' else 'كرسي') in status.inner_text()
 page.locator('#front-pick-controls').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v054-front-blocked-{width}-{lang}.png')
 assert snapshot()==before_living
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: actual manual front selection fallback, exact other leaf/fraction, obstruction refusal, unchanged project',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]:run(browser,w,h,l)
 browser.close()
