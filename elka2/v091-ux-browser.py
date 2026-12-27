"""Actual local Heritage History: canonical edit/undo/redo, measured snapshot and priced deltas.
No provider or GPU needed. Optional static package path and Chromium executable.
"""
from pathlib import Path
import sys,mimetypes,json,os,functools,http.server,threading,zipfile,io,csv
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
PROOF=Path(os.environ.get('ELKA_DRAWING_PROOF','/tmp'));PROOF.mkdir(parents=True,exist_ok=True)
def run(browser,width,height,lang):
 page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1180,is_mobile=width<1180)
 errors=[];external=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl'||kind==='webgl2'||kind==='experimental-webgl')return null;return original.call(this,kind,...args)};""")
 def route(r):
  if r.request.url.startswith(URL) and '/api/' not in r.request.url and r.request.method in ('GET','HEAD'):return r.continue_()
  if r.request.url.startswith('blob:'+URL):return r.continue_() # exact browser-generated local SVG
  external.append(r.request.url);r.abort()
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 page.locator('[data-start=custom]').click();page.locator('#studio-library').click()
 page.locator('#catalog-category').select_option('wall-finishes')
 card=page.locator('#catalog [data-add=wall-cladding]');assert card.count()==1 and card.locator('.catalog-base-price').get_attribute('data-amount')==''
 page.locator('#catalog-configure-toggle').click();card.click()
 config=page.locator('#library-config-dialog');assert config.is_visible()
 assert page.locator('#library-config-d').input_value()=='40' and page.locator('#library-config-d').get_attribute('readonly') is not None
 page.locator('#library-config-w').fill('1500');page.locator('#library-config-rotation').select_option('180');page.locator('#library-config-use').click()
 page.locator('#quick-place').click()
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 initial=save();clad=initial['project']['pieces'][0];assert clad['type']=='wall-cladding' and clad['w']==1500 and clad['d']==40 and clad['rotation']==180 and clad['z']==3960
 page.locator('#workspace-edit-selected').click();assert page.locator('#estimate [data-cladding-excluded=true]').is_visible();assert not page.locator('#estimate [data-appliances-excluded=true]').count()
 assert page.locator('#select-panel [data-field=d]').get_attribute('readonly') is not None
 page.locator('#studio-budget').fill('7000');page.locator('#studio-budget-apply').click()
 scope=page.locator('#studio-budget-status');assert scope.get_attribute('data-state')=='incomplete'
 assert ('Wall cladding supply and installation unquoted' if lang=='en' else 'توريد وتركيب الكسوة الجدارية') in scope.inner_text()
 assert ('Appliance supply excluded' if lang=='en' else 'توريد الأجهزة مستثنى') not in scope.inner_text()
 # Exact actual technical package, not an invented cut list or free price.
 page.locator('#workspace-return-design').click()
 more=page.locator('#workspace-more-tools')
 if more.locator('summary').is_visible() and not more.evaluate('e=>e.open'):more.locator('summary').click()
 with page.expect_download(timeout=90000) as event:page.locator('#export-technical').click()
 with zipfile.ZipFile(event.value.path()) as z:
  assert z.testzip() is None and 'cladding-envelopes.csv' in z.namelist()
  packet=json.loads(z.read('project.json'))
  assert packet['project']==initial['project'] and packet['estimate']['excludedItems'][0]['reason']=='FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED'
  assert packet['nativeImportVerified'] is False
  rows=list(csv.DictReader(io.StringIO(z.read('cladding-envelopes.csv').decode())))
  assert len(rows)==1 and rows[0]['component_id']==clad['id'] and rows[0]['backing_thickness_mm']=='18' and rows[0]['slat_thickness_mm']=='22'
  parts=list(csv.DictReader(io.StringIO(z.read('panel-envelopes.csv').decode())))
  assert len([r for r in parts if r['component_id']==clad['id']])==1+int(rows[0]['slat_count'])

 page.locator('#nav-collections').click();page.locator('#collections-tab-furniture').click();page.locator('#collection-category').select_option('wall-finishes')
 card=page.locator('[data-collection-product=wall-cladding]');assert card.count()==1 and card.locator('.collection-price').get_attribute('data-amount')==''
 card.scroll_into_view_if_needed();page.wait_for_function("document.querySelector('[data-collection-detail=wall-cladding]').dataset.cardPreview==='actual'")
 page.screenshot(path=f'/tmp/elka-v091-cladding-{width}-{lang}.png')
 page.locator('#collections-return-design').click()
 if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
 page.locator('#catalog-category').select_option('all')
 if page.locator('#catalog-configure-toggle').get_attribute('aria-pressed')=='true':page.locator('#catalog-configure-toggle').click()
 page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click();page.locator('#workspace-edit-selected').click()
 page.locator('#select-panel [data-field=x]').fill('1000');page.locator('#select-panel [data-field=z]').fill('1000');page.locator('#apply-piece').click()
 before=save();chair=before['project']['pieces'][1]
 panel=page.locator('#centered-rotation-controls');panel.locator('summary').click()
 page.locator('#centered-rotation-preview').click();status=page.locator('#centered-rotation-status')
 assert status.get_attribute('data-valid')=='true' and status.get_attribute('data-x')=='975' and status.get_attribute('data-z')=='1025'
 assert status.get_attribute('data-center-x')=='1250' and status.get_attribute('data-center-z')=='1275' and status.get_attribute('data-price-delta')=='0'
 assert panel.locator('[data-centered-rotation-old]').count()==1 and panel.locator('[data-centered-rotation-center]').count()==1
 assert save()==before
 panel.screenshot(path=f'/tmp/elka-v091-centered-rotation-{width}-{lang}.png')
 page.locator('#centered-rotation-delta').select_option('-90');assert page.locator('#centered-rotation-apply').is_disabled()
 page.locator('#centered-rotation-delta').select_option('90');page.locator('#centered-rotation-preview').click();page.locator('#centered-rotation-apply').click()
 after=save();assert after['project']['pieces'][0]==clad and after['project']['pieces'][1]=={**chair,'x':975,'z':1025,'rotation':90}
 assert after['history']==before['history']+[before['project']]
 page.locator('#undo').click();assert save()['project']==before['project'];page.locator('#redo').click();assert save()==after
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: cladding filtered actual local image, fixed D40 wall placement quote; exact centered turn preview/stale/one revision',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
