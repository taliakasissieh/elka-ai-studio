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
 card=page.locator('#catalog [data-add=dressing-island]');assert card.count()==1 and card.locator('.catalog-base-price').get_attribute('data-amount')==''
 page.locator('#catalog-configure-toggle').click();card.click()
 assert page.locator('#library-config-w').get_attribute('min')=='800'
 page.locator('#library-config-w').fill('1400');page.locator('#library-config-d').fill('750');page.locator('#library-config-h').fill('900');page.locator('#library-config-use').click();page.locator('#quick-place').click()
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 first=save();island=first['project']['pieces'][0];assert island['type']=='dressing-island' and [island['w'],island['d'],island['h']]==[1400,750,900]
 page.locator('#workspace-edit-selected').click();page.locator('#studio-budget').fill('5000');page.locator('#studio-budget-apply').click();first=save()
 assert page.locator('#estimate [data-dressing-island-excluded=true]').is_visible() and not page.locator('#estimate [data-appliances-excluded=true]').count()
 assert page.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
 page.locator('#workspace-return-design').click()
 page.locator('#nav-projects').click();page.locator('#projects-current-quote').click()
 row=page.locator('[data-quote-line='+json.dumps(island['id'])+']');assert ('unquoted' if lang=='en' else 'غير مسعّرين') in row.inner_text()
 page.locator('#projects-quote-close').click();page.locator('#projects-current-open').click()
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 with page.expect_download() as download:page.locator('#export-technical').click()
 target=PROOF/f'v093-island-{width}-{lang}.zip';download.value.save_as(str(target))
 with zipfile.ZipFile(target) as z:
  assert z.testzip() is None
  assert json.loads(z.read('project.json'))['project']==first['project']
  r=list(csv.DictReader(io.StringIO(z.read('dressing-island-envelopes.csv').decode())))[0];assert r['component_id']==island['id'] and r['front_access']=='local-positive-z' and r['drawer_count']=='3' and r['top_board_thickness_mm']=='18'
  components=list(csv.reader(io.StringIO(z.read('components.csv').decode())));assert components[1][14]=='' and components[1][15]=='excluded'
 assert save()==first
 page.locator('#view-3d').click();page.locator('#open-drawers').click();assert page.locator('#operation-drawers').input_value()=='100';page.locator('#close-drawers').click();assert save()==first
 page.locator('#nav-collections').click();page.locator('#collections-tab-furniture').click();page.locator('#collection-category').select_option('dressing')
 card=page.locator('[data-collection-product=dressing-island]');assert card.count()==1 and card.locator('.collection-price').get_attribute('data-amount')==''
 card.scroll_into_view_if_needed();page.wait_for_function("document.querySelector('[data-collection-detail=dressing-island]').dataset.cardPreview==='actual'")
 page.screenshot(path=f'/tmp/elka-v093-dressing-island-{width}-{lang}.png')
 page.locator('#collections-return-design').click()
 for t in ['chair','console']:
  if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
  page.locator('#catalog-category').select_option('all')
  if page.locator('#catalog-configure-toggle').get_attribute('aria-pressed')=='true':page.locator('#catalog-configure-toggle').click()
  page.locator(f'#catalog [data-add={t}]').click();page.locator('#quick-place').click()
 draft=save();island,chair,console=draft['project']['pieces']
 def position(p,x,z):
  page.locator('#piece-select').select_option(p['id']);page.locator('#workspace-edit-selected').click();page.locator('#select-panel [data-field=x]').fill(str(x));page.locator('#select-panel [data-field=z]').fill(str(z));page.locator('#apply-piece').click();page.locator('#workspace-return-design').click()
 position(console,3500,3000);position(chair,1700,100);position(island,100,100)
 before=save();assert [(p['x'],p['z']) for p in before['project']['pieces']]==[(100,100),(1700,100),(3500,3000)]
 page.locator('#view-plan').click();group=page.locator('#plan-group-controls');group.locator('summary').click()
 for p in [island,chair,console]:group.locator('[data-piece-id="'+p['id']+'"]').set_checked(p['id']!=console['id'])
 page.locator('#plan-group-dx').fill('0');page.locator('#plan-group-dz').fill('100');page.locator('#plan-group-copy-preview').click()
 assert page.locator('#plan-group-copy-apply').is_disabled() and save()==before
 page.locator('#plan-group-dz').fill('1800');page.locator('#plan-group-copy-preview').click()
 status=page.locator('#plan-group-copy-status');assert status.get_attribute('data-valid')=='true' and status.get_attribute('data-copy-count')=='2'
 ghosts=page.locator('#plan .plan-group-copy-ghost');assert ghosts.count()==2
 ids=[island['id'],chair['id']];newids=[page.locator('#plan .plan-group-copy-ghost[data-source-id="'+id+'"]').get_attribute('data-copy-id') for id in ids]
 expected=page.evaluate("""async({project,ids,newids})=>{const {proposeGroupCopy}=await import('./group-copy.mjs');return proposeGroupCopy(project,ids,newids,0,1800)}""",{'project':before['project'],'ids':ids,'newids':newids})
 assert float(status.get_attribute('data-price-delta'))==expected['deltaJOD'] and expected['quoteIncomplete'] is True and save()==before
 page.locator('#plan-group-dz').fill('1801');assert page.locator('#plan-group-copy-apply').is_disabled() and ghosts.count()==0
 page.locator('#plan-group-dz').fill('1800');page.locator('#plan-group-copy-preview').click();newids=[page.locator('#plan .plan-group-copy-ghost[data-source-id="'+id+'"]').get_attribute('data-copy-id') for id in ids]
 expected=page.evaluate("""async({project,ids,newids})=>{const {proposeGroupCopy}=await import('./group-copy.mjs');return proposeGroupCopy(project,ids,newids,0,1800)}""",{'project':before['project'],'ids':ids,'newids':newids})
 page.locator('.plan-group-copy').screenshot(path=f'/tmp/elka-v093-group-copy-{width}-{lang}.png')
 page.locator('#plan').screenshot(path=f'/tmp/elka-v093-group-copy-plan-{width}-{lang}.png')
 page.locator('#plan-group-copy-apply').click();after=save()
 assert after['project']==expected['nextProject'] and after['history']==before['history']+[before['project']]
 assert after['project']['pieces'][:3]==before['project']['pieces']
 page.locator('#undo').click();assert save()['project']==before['project'];page.locator('#redo').click();assert save()==after
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: dressing island configure/operation/local thumb; exact 2-piece group clone, stale/refusal/one revision/Undo/Redo',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
