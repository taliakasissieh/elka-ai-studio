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
 group=page.locator('#workspace-more-tools');summary=group.locator('summary')
 compact=width<1180
 primary=['studio-library','undo','redo','save'];secondary=['load','export','room-elevation-open','drawing-package-open','export-technical','studio-mode']
 assert all(page.locator('#'+id).is_visible() for id in primary)
 assert summary.is_visible()
 assert not group.evaluate('e=>e.open') and all(not page.locator('#'+id).is_visible() for id in secondary)
 assert summary.bounding_box()['height']>=44
 page.evaluate('window.scrollTo(0,0)')
 page.locator('.workspace-heading').screenshot(path=str(PROOF/f'toolbar-closed-{width}-{lang}.png'))
 summary.focus();page.keyboard.press('Space');assert group.evaluate('e=>e.open')
 for id in secondary:
  button=page.locator('#'+id);assert button.count()==1 and button.is_visible() and button.bounding_box()['height']>=44
 # All actual actions remain usable, not just visible.
 page.locator('#studio-library').click();page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click();page.locator('#save').click()
 snapshot=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 page.locator('#undo').click();page.locator('#redo').click();page.locator('#save').click()
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 page.locator('#load').click()
 assert page.locator('#studio').is_visible()
 assert group.evaluate('e=>e.open')
 page.locator('#studio-mode').click();assert page.locator('#studio').get_attribute('data-workspace-mode')=='customer'
 page.locator('#studio-mode').click();assert page.locator('#studio').get_attribute('data-workspace-mode')=='designer'
 page.locator('#room-elevation-open').click();page.locator('#room-elevation-image').wait_for(state='visible');page.locator('#room-elevation-close').click()
 page.locator('#drawing-package-open').click();assert page.locator('#drawing-package-dialog').is_visible()
 with page.expect_download() as event:page.locator('#drawing-package-download').click()
 with zipfile.ZipFile(event.value.path()) as z:assert z.testzip() is None
 page.locator('#drawing-package-close').click()
 with page.expect_download() as event:page.locator('#export-technical').click()
 with zipfile.ZipFile(event.value.path()) as z:assert z.testzip() is None and 'project.json' in z.namelist()
 with page.expect_download() as event:page.locator('#export').click()
 assert json.loads(Path(event.value.path()).read_text())['project']==snapshot['project']
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.evaluate('window.scrollTo(0,0)')
 page.locator('.workspace-heading').screenshot(path=str(PROOF/f'toolbar-open-{width}-{lang}.png'))
 # Native keyboard dismissal, and user-selected disclosure state survives rotation.
 page.locator('#load').focus();page.keyboard.press('Escape');assert not group.evaluate('e=>e.open')
 assert summary.evaluate('e=>document.activeElement===e')
 summary.focus();page.keyboard.press('Enter');assert group.evaluate('e=>e.open')
 other={'width':1440,'height':900} if compact else {'width':820,'height':1180}
 page.set_viewport_size(other);page.wait_for_function("document.querySelector('#workspace-more-tools').open")
 assert summary.is_visible() and all(page.locator('#'+id).is_visible() for id in secondary)
 summary.focus();page.keyboard.press('Enter');assert not group.evaluate('e=>e.open')
 page.set_viewport_size({'width':width,'height':height});page.wait_for_function("!document.querySelector('#workspace-more-tools').open")
 assert summary.is_visible()
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: primary direct, native keyboard group, actual exports/open/mode, responsive open/close preservation, unchanged project',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
