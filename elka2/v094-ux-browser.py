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
 page.locator('[data-start=custom]').click();page.locator('#studio-library').click();page.locator('#catalog-category').select_option('dressing')
 card=page.locator('#catalog [data-add=shoe-storage]');assert card.count()==1 and card.locator('.catalog-base-price').get_attribute('data-amount')==''
 page.locator('#catalog-configure-toggle').click();card.click()
 assert page.locator('#library-config-w').get_attribute('min')=='600' and page.locator('#library-config-d').get_attribute('min')=='320'
 page.locator('#library-config-h').fill('1300');page.locator('#library-config-use').click();page.locator('#quick-place').click()
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 first=save();shoe=first['project']['pieces'][0];assert shoe['type']=='shoe-storage' and [shoe['w'],shoe['d'],shoe['h']]==[900,350,1300]
 page.locator('#workspace-edit-selected').click()
 assert page.locator('#interior-front option').count()==2 and page.locator('#interior-drawers').get_attribute('readonly') is not None
 assert page.locator('#interior-shelves').get_attribute('min')=='1' and page.locator('#interior-shelves').get_attribute('max')=='8'
 page.locator('#interior-shelves').fill('5');page.locator('#interior-apply').click()
 new=save();assert new['project']['pieces'][0]['interior']['shelves']==5
 page.locator('#interior-front').select_option('hinged');page.locator('#interior-apply').click();hinged=save();assert hinged['project']['pieces'][0]['interior']['front']=='hinged'
 page.locator('#workspace-return-design').click();page.locator('#view-3d').click();page.locator('#open-doors').click();assert page.locator('#operation-doors').input_value()=='100';page.locator('#close-doors').click();assert save()==hinged
 page.locator('#workspace-edit-selected').click();page.locator('#interior-front').select_option('open');page.locator('#interior-apply').click()
 page.locator('#studio-budget').fill('5000');page.locator('#studio-budget-apply').click();first=save()
 assert page.locator('#estimate [data-shoe-storage-excluded=true]').is_visible() and not page.locator('#estimate [data-appliances-excluded=true]').count()
 assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
 page.locator('#workspace-return-design').click()
 page.locator('#nav-projects').click();page.locator('#projects-current-quote').click()
 row=page.locator('[data-quote-line='+json.dumps(shoe['id'])+']');assert ('unquoted' if lang=='en' else 'غير مسعّرين') in row.inner_text()
 page.locator('#projects-quote-close').click();page.locator('#projects-current-open').click()
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 with page.expect_download() as download:page.locator('#export-technical').click()
 target=PROOF/f'v094-shoe-{width}-{lang}.zip';download.value.save_as(str(target))
 with zipfile.ZipFile(target) as z:
  assert z.testzip() is None
  assert json.loads(z.read('project.json'))['project']==first['project']
  r=list(csv.DictReader(io.StringIO(z.read('shoe-storage-envelopes.csv').decode())))[0];assert r['component_id']==shoe['id'] and r['front_access']=='local-positive-z' and r['shelf_count']=='5' and r['shelf_thickness_mm']=='18' and int(r['usable_shelf_depth_mm'])==342 and int(r['minimum_clear_shelf_gap_mm'])>=150
  components=list(csv.reader(io.StringIO(z.read('components.csv').decode())));assert components[1][14]=='' and components[1][15]=='excluded'
 assert save()==first
 page.locator('#nav-collections').click();page.locator('#collections-tab-furniture').click();page.locator('#collection-category').select_option('dressing')
 card=page.locator('[data-collection-product=shoe-storage]');assert card.count()==1 and card.locator('.collection-price').get_attribute('data-amount')==''
 card.scroll_into_view_if_needed();page.wait_for_function("document.querySelector('[data-collection-detail=shoe-storage]').dataset.cardPreview==='actual'")
 page.screenshot(path=f'/tmp/elka-v094-shoe-storage-{width}-{lang}.png')
 page.locator('#collections-return-design').click()
 for t in ['chair','console']:
  if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
  page.locator('#catalog-category').select_option('all')
  if page.locator('#catalog-configure-toggle').get_attribute('aria-pressed')=='true':page.locator('#catalog-configure-toggle').click()
  page.locator(f'#catalog [data-add={t}]').click();page.locator('#quick-place').click()
 draft=save();shoe,chair,console=draft['project']['pieces']
 def position(p,x,z):
  page.locator('#piece-select').select_option(p['id']);page.locator('#workspace-edit-selected').click();page.locator('#select-panel [data-field=x]').fill(str(x));page.locator('#select-panel [data-field=z]').fill(str(z));page.locator('#apply-piece').click();page.locator('#workspace-return-design').click()
 position(console,3500,3000);position(chair,2300,1300);position(shoe,1000,1400)
 before=save();assert [(p['x'],p['z']) for p in before['project']['pieces']]==[(1000,1400),(2300,1300),(3500,3000)]
 page.locator('#view-plan').click();group=page.locator('#plan-group-controls');group.locator('summary').click()
 for p in [shoe,chair,console]:group.locator('[data-piece-id="'+p['id']+'"]').set_checked(p['id']!=console['id'])
 page.locator('#plan-group-rotation-delta').select_option('90');page.locator('#plan-group-rotation-preview').click()
 status=page.locator('#plan-group-rotation-status');assert status.get_attribute('data-valid')=='true' and status.get_attribute('data-center-x')=='1900' and status.get_attribute('data-center-z')=='1575'
 expected=page.evaluate("""async({p,ids})=>{const {proposeGroupRotation}=await import('./group-rotation.mjs');return proposeGroupRotation(p,ids,90)}""",{'p':before['project'],'ids':[shoe['id'],chair['id']]})
 assert expected['valid'];assert float(status.get_attribute('data-price-delta'))==0
 ghosts=page.locator('#plan .plan-group-rotation-ghost');assert ghosts.count()==2
 for move in expected['moves']:
  ghost=page.locator('#plan .plan-group-rotation-ghost[data-piece-id="'+move['id']+'"]');assert [float(ghost.get_attribute(k)) for k in ['data-x','data-z','data-rotation']]==[move['x'],move['z'],move['rotation']]
 assert save()==before
 page.locator('#plan-group-rotation-delta').select_option('180');assert page.locator('#plan-group-rotation-apply').is_disabled() and ghosts.count()==0
 page.locator('#plan-group-rotation-delta').select_option('90');page.locator('#plan-group-rotation-preview').click()
 page.locator('.plan-group-rotation').screenshot(path=f'/tmp/elka-v094-group-rotation-{width}-{lang}.png');page.locator('#plan').screenshot(path=f'/tmp/elka-v094-group-rotation-plan-{width}-{lang}.png')
 page.locator('#plan-group-rotation-apply').click();after=save();assert after['project']==expected['nextProject'] and after['history']==before['history']+[before['project']]
 assert after['project']['pieces'][2]==before['project']['pieces'][2]
 page.locator('#undo').click();assert save()['project']==before['project'];page.locator('#redo').click();assert save()==after
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: shoe cabinet actual configuration/thumbnail, exact group center rotation, stale/one revision, Undo/Redo',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
