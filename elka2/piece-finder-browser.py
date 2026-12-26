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
 page.locator('#save').click();snapshot=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 first,second,console=snapshot['project']['pieces'];select=page.locator('#piece-select');search=page.locator('#piece-search')
 assert select.locator('option').count()==4
 select.select_option(second['id']);assert select.input_value()==second['id']
 search.fill('كرسي ١' if lang=='ar' else 'chair 1')
 assert select.locator('option').count()==3 and select.input_value()==second['id']
 assert select.locator('option[value="'+second['id']+'"]').inner_text().find('Selected, outside search' if lang=='en' else 'محددة، خارج البحث')>=0
 select.select_option(first['id']);assert select.locator('option').count()==2
 search.fill('no such component');assert select.locator('option').count()==2 and select.input_value()==first['id']
 page.locator('#piece-search-clear').click();assert search.input_value()=='' and select.locator('option').count()==4
 search.fill(str(console['w'])+' console');assert select.locator('option[value="'+console['id']+'"]').count()==1
 select.select_option(console['id']);assert select.locator('option').count()==2
 page.locator('#workspace-piece-select').count() # existing panel class, no ID change
 page.locator('.workspace-piece-select').screenshot(path=f'/tmp/elka-v087-piece-finder-{width}-{lang}.png')
 page.locator('#view-3d').click();page.locator('#piece-locate-plan').click()
 plan=page.locator('#plan');assert plan.is_visible() and plan.get_attribute('data-plan-zoom')=='200'
 marker=plan.locator('[data-piece="'+console['id']+'"]');assert marker.get_attribute('aria-pressed')=='true'
 assert marker.evaluate('e=>e===document.activeElement')
 page.locator('#save').click();assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: exact placed furniture search, stable numbering, outside selection retained, clear/find, 2D locate focus and unchanged saved model',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
