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
 page.locator('#catalog-category').select_option('living')
 card=page.locator('#catalog [data-add=floating-media]');assert card.count()==1 and card.locator('.catalog-base-price').get_attribute('data-amount')==''
 page.locator('#catalog-configure-toggle').click();card.click()
 assert page.locator('#library-config-y').is_visible() and page.locator('#library-config-y').input_value()=='250'
 page.locator('#library-config-w').fill('1500');page.locator('#library-config-y').fill('350');page.locator('#library-config-rotation').select_option('180');page.locator('#library-config-use').click();page.locator('#quick-place').click()
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 first=save();media=first['project']['pieces'][0]
 assert media['type']=='floating-media' and media['w']==1500 and media['d']==450 and media['y']==350 and media['rotation']==180 and media['z']==3550
 page.locator('#workspace-edit-selected').click();assert page.locator('#select-panel [data-field=y]').get_attribute('min')=='150';assert page.locator('#select-panel [data-field=y]').input_value()=='350'
 assert page.locator('#estimate [data-floating-media-excluded=true]').is_visible() and not page.locator('#estimate [data-appliances-excluded=true]').count()
 page.locator('#studio-budget').fill('7000');page.locator('#studio-budget-apply').click();scope=page.locator('#studio-budget-status');assert scope.get_attribute('data-state')=='incomplete'
 assert ('Floating cabinet supply and mounting unquoted' if lang=='en' else 'توريد وتثبيت الخزانة المعلقة') in scope.inner_text() and ('Appliance supply excluded' if lang=='en' else 'توريد الأجهزة مستثنى') not in scope.inner_text()
 page.locator('#wall-mounting-reset').click();mounted=save();media=mounted['project']['pieces'][0];assert media['y']==250
 page.locator('#workspace-return-design').click()
 more=page.locator('#workspace-more-tools')
 if more.locator('summary').is_visible() and not more.evaluate('e=>e.open'):more.locator('summary').click()
 with page.expect_download(timeout=90000) as event:page.locator('#export-technical').click()
 with zipfile.ZipFile(event.value.path()) as z:
  assert z.testzip() is None and 'floating-media-mounting.csv' in z.namelist()
  packet=json.loads(z.read('project.json'));assert packet['project']==mounted['project'] and packet['estimate']['excludedItems'][0]['reason']=='FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED'
  assert packet['nativeImportVerified'] is False
  rows=list(csv.DictReader(io.StringIO(z.read('floating-media-mounting.csv').decode())))
  assert len(rows)==1 and rows[0]['component_id']==media['id'] and rows[0]['lower_mounting_height_mm']=='250' and rows[0]['upper_mounting_height_mm']=='650' and rows[0]['rear_contact_mm']=='1500'
  assert 'no structural approval' in rows[0]['scope']
  line=list(csv.DictReader(io.StringIO(z.read('components.csv').decode())))[0];assert line['reference_amount_JOD']=='' and line['price_scope']=='excluded'
 assert save()==mounted
 page.locator('#nav-collections').click();page.locator('#collections-tab-furniture').click();page.locator('#collection-category').select_option('living')
 card=page.locator('[data-collection-product=floating-media]');assert card.count()==1 and card.locator('.collection-price').get_attribute('data-amount')==''
 card.scroll_into_view_if_needed();page.wait_for_function("document.querySelector('[data-collection-detail=floating-media]').dataset.cardPreview==='actual'")
 page.screenshot(path=f'/tmp/elka-v092-floating-media-{width}-{lang}.png')
 page.locator('#collections-return-design').click()
 for i in range(3):
  if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
  page.locator('#catalog-category').select_option('all')
  if page.locator('#catalog-configure-toggle').get_attribute('aria-pressed')=='true':page.locator('#catalog-configure-toggle').click()
  page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click()
 draft=save();a,b,c=draft['project']['pieces'][1:]
 def position(p,x,z):
  page.locator('#piece-select').select_option(p['id']);page.locator('#workspace-edit-selected').click()
  page.locator('#select-panel [data-field=x]').fill(str(x));page.locator('#select-panel [data-field=z]').fill(str(z));page.locator('#apply-piece').click();page.locator('#workspace-return-design').click()
 position(c,2200,2200);position(b,1400,1300);position(a,500,400)
 before=save();assert [(p['x'],p['z']) for p in before['project']['pieces'][1:]]==[(500,400),(1400,1300),(2200,2200)]
 page.locator('#view-plan').click();group=page.locator('#plan-group-controls');group.locator('summary').click()
 for p in [media,a,b,c]:group.locator('[data-piece-id="'+p['id']+'"]').set_checked(p['id']!=media['id'])
 page.locator('#plan-group-edge-reference').select_option(a['id']);page.locator('#plan-group-edge').select_option('west');page.locator('#plan-group-edge-preview').click()
 status=page.locator('#plan-group-edge-status');assert status.get_attribute('data-valid')=='true' and status.get_attribute('data-edge-coordinate')=='500'
 expected=page.evaluate("""async({project,ids,reference})=>{const {proposeGroupEdgeAlignment}=await import('./group-edge-alignment.mjs');return proposeGroupEdgeAlignment(project,ids,reference,'west')}""",{'project':before['project'],'ids':[a['id'],b['id'],c['id']],'reference':a['id']})
 assert page.locator('#plan .plan-group-edge-ghost').count()==3 and page.locator('#plan .plan-group-edge-ghost[data-reference=true]').get_attribute('data-piece-id')==a['id']
 assert save()==before
 page.locator('#plan-group-edge').select_option('east');assert page.locator('#plan-group-edge-apply').is_disabled()
 page.locator('#plan-group-edge').select_option('west');page.locator('#plan-group-edge-preview').click()
 page.locator('.plan-group-edge-align').screenshot(path=f'/tmp/elka-v092-group-edge-{width}-{lang}.png')
 page.locator('#plan-group-edge-apply').click();after=save()
 assert after['project']==expected['nextProject'] and after['history']==before['history']+[before['project']] and after['project']['pieces'][0]==media
 page.locator('#undo').click();assert save()['project']==before['project'];page.locator('#redo').click();assert save()==after
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: floating media actual mounting+thumb; group edge exact anchor, preview/stale/one revision/Undo/Redo',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
