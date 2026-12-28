"""Actual packaged EN/AR taste controls. Offline; no provider or network call."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import functools,http.server,threading,os,sys
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent/'elka2-review-dist'
OUT=Path(os.environ.get('ELKA_TASTE_PROOF','/tmp/ELKA_Taste_Preferences_Offline.png'))
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for lang in ['en','ar']:
  page=browser.new_page(viewport={'width':393,'height':852},has_touch=True,is_mobile=True)
  external=[];errors=[]
  page.on('pageerror',lambda err:errors.append(str(err)))
  page.add_init_script("""const g=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return g.call(this,t,...a)};""")
  def route(r):
   if r.request.url.startswith(url) and '/api/' not in r.request.url and r.request.method in ('GET','HEAD'):r.continue_()
   else:external.append(r.request.url);r.abort()
  page.route('**/*',route);page.goto(url,wait_until='domcontentloaded')
  if lang=='ar':page.locator('#lang').click()
  page.locator('[data-start=custom]').click();page.locator('#workspace-open-chat').click()
  card=page.locator('.designer-style-profile');card.locator('summary').click()
  card.locator('select[name=style]').select_option('warm-contemporary')
  card.locator('select[name=palette]').select_option('walnut-ivory')
  card.locator('select[name=dailyUse]').select_option('hosting')
  card.locator('select[name=atmosphere]').select_option('cozy')
  assert card.locator('select[name=dailyUse]').input_value()=='hosting'
  assert card.locator('select[name=atmosphere]').input_value()=='cozy'
  assert page.locator('.designer-request').is_disabled()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not external and not errors,(external,errors)
  if lang=='en':card.screenshot(path=str(OUT))
  print('PASS',lang,'all selected preference controls, no provider/remote calls, no horizontal overflow')
  page.close()
 browser.close()
server.shutdown()
