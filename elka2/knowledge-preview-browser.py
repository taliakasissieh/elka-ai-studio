"""Actual packaged offline ELKA knowledge; no provider calls."""
from pathlib import Path
import sys,os,functools,http.server,threading
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
 name=os.environ.get('ELKA_BROWSER','chromium')
 browser=p.webkit.launch() if name=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,kind in [(1440,900,'kitchen'),(820,1180,'wardrobe')]:
  page=browser.new_page(viewport={'width':w,'height':h},has_touch=w<1180)
  errors=[];external=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script("const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return ['webgl','webgl2','experimental-webgl'].includes(k)?null:old.call(this,k,...a);}")
  def route(r):
   if r.request.url.startswith(url) and '/api/' not in r.request.url and r.request.method in ('GET','HEAD'):return r.continue_()
   external.append(r.request.url);r.abort()
  page.route('**/*',route)
  page.goto(url,wait_until='domcontentloaded')
  page.locator('[data-start='+kind+']').click();page.locator('#studio').wait_for(state='visible')
  page.locator('#save').click();before=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
  if w<1180:page.locator('#workspace-tab-chat').click()
  details=page.locator('#knowledge-preview');details.locator('summary').click()
  assert details.evaluate('e=>e.open')
  assert 'No AI model has been called or trained' in details.inner_text()
  assert details.locator('[data-knowledge-rule=factory-gate]').count()==1
  assert details.locator('[data-knowledge-rule='+('kitchen-zones' if kind=='kitchen' else 'wardrobe-organization')+']').count()==1
  page.locator('#knowledge-topic').select_option('manufacturing')
  assert details.locator('[data-classification=management-required]').count()>=2
  page.locator('#lang').click()
  assert details.evaluate('e=>e.open')
  assert 'لم يُستدعَ أو يُدرّب أي نموذج' in details.inner_text()
  assert page.locator('#knowledge-topic').input_value()=='manufacturing'
  page.locator('#knowledge-topic').select_option('luxury')
  assert details.locator('[data-rule-count]').count()==1
  page.locator('#save').click();assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==before
  assert not errors,errors;assert not external,external
  if name=='chromium' and w==1440:
   page.locator('#lang').click();page.evaluate('window.scrollTo(0,0)')
   page.screenshot(path='/tmp/elka-offline-final-proof/ELKA-0.100-Design-Knowledge.png')
  print(f'PASS {name} {w}×{h} {kind}: actual bilingual knowledge, topic switch, project unchanged, no requests external.',flush=True);page.close()
 browser.close()
server.shutdown()
