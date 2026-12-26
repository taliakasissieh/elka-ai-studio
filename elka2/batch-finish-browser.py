"""Actual local Heritage History: canonical edit/undo/redo, measured snapshot and priced deltas.
No provider or GPU needed. Optional static package path and Chromium executable.
"""
from pathlib import Path
import sys,mimetypes,json,os,functools,http.server,threading,zipfile,io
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
 page.locator('[data-start=custom]').click()
 for t in ['chair','chair','console']:
  if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
  page.locator(f'#catalog [data-add={t}]').click();page.locator('#quick-place').click()
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 before=save();a,b,c=before['project']['pieces']
 page.locator('#view-plan').click()
 group=page.locator('#plan-group-controls');group.locator('summary').click()
 for piece in [a,b,c]:group.locator('[data-piece-id="'+piece['id']+'"]').set_checked(piece['id'] in [a['id'],b['id']])
 page.locator('#plan-group-finish').select_option('white')
 page.locator('#plan-group-finish-preview').click()
 status=page.locator('#plan-group-finish-status')
 expected=page.evaluate("""async ({p,ids})=>{const m=await import('./batch-finish.mjs');return m.proposeBatchFinish(p,ids,'white')}""",{'p':before['project'],'ids':[a['id'],b['id']]})
 assert expected['valid'] and expected['changed']
 for attr,key in [('data-before-jod','beforeJOD'),('data-after-jod','afterJOD'),('data-price-delta','deltaJOD')]:assert float(status.get_attribute(attr))==expected[key]
 assert status.get_attribute('data-changed-count')=='2'
 assert save()==before
 # Selecting a different component invalidates earlier preview and prevents apply.
 group.locator('[data-piece-id="'+c['id']+'"]').set_checked(True);assert page.locator('#plan-group-finish-apply').is_disabled()
 group.locator('[data-piece-id="'+c['id']+'"]').set_checked(False)
 page.locator('#plan-group-finish-preview').click()
 page.locator('#plan-group-finish-title').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v088-batch-finish-{width}-{lang}.png')
 page.locator('#plan-group-finish-apply').click();after=save()
 assert after['project']==expected['nextProject']
 assert after['history']==before['history']+[before['project']]
 assert after['project']['pieces'][2]==c
 page.locator('#undo').click();assert save()['project']==before['project']
 page.locator('#redo').click();assert save()==after
 # Existing move preview still functional, and alternate finish preview cancels ghost.
 if not group.evaluate('e=>e.open'):group.locator('summary').click()
 for piece in [a,b,c]:group.locator('[data-piece-id="'+piece['id']+'"]').set_checked(piece['id'] in [a['id'],b['id']])
 page.locator('#plan-group-dx').fill('0');page.locator('#plan-group-dz').fill('100');page.locator('#plan-group-preview').click()
 assert page.locator('#plan .plan-group-ghost').count()==2
 page.locator('#plan-group-finish').select_option('white');page.locator('#plan-group-finish-preview').click()
 assert page.locator('#plan .plan-group-ghost').count()==0 and page.locator('#plan-group-apply').is_disabled()
 assert page.locator('#plan-group-finish-apply').is_disabled() and status.get_attribute('data-changed-count')=='0'
 assert save()==after
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: precise batch finish preview, stale/noop, one revision, unselected unchanged, Undo/Redo, movement unchanged',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
