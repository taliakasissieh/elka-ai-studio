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
 page.locator('[data-start=custom]').click();page.locator('#save').click();baseline=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 page.locator('#studio-library').click()
 cards=page.locator('#catalog [data-add]');all_count=cards.count();assert all_count==32
 page.locator('#catalog-size-filters summary').click()
 for dim,value in [('w','700'),('d','700'),('h','1000')]:page.locator('#catalog-max-'+dim).fill(value)
 expected=page.evaluate("""async()=>{const {COLLECTION_CATALOGUE}=await import('./collection-catalogue.mjs');return COLLECTION_CATALOGUE.filter(c=>c.w<=700&&c.d<=700&&c.h<=1000).map(c=>c.type)}""")
 assert cards.evaluate_all('els=>els.map(e=>e.dataset.add)')==expected
 page.locator('#catalog-category').select_option('laundry');expected=[c for c in expected if c in ['washer-space','dryer-space','base','drawer','sink','tall','wall','shelving']]
 assert cards.evaluate_all('els=>els.map(e=>e.dataset.add)')==expected
 page.locator('#search').fill('dryer-space');assert cards.count()==1 and cards.first.get_attribute('data-add')=='dryer-space'
 page.locator('#catalog-max-w').fill('0');assert cards.count()==0 and page.locator('#catalog-max-w').get_attribute('aria-invalid')=='true'
 assert page.locator('#catalog-size-status').inner_text()
 page.locator('#catalog-max-w').fill('700');assert cards.count()==1 and page.locator('#catalog-max-w').get_attribute('aria-invalid')=='false'
 page.locator('#catalog-size-filters').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v079-catalog-size-{width}-{lang}.png')
 page.locator('#catalog-size-clear').click();assert cards.count()==1
 page.locator('#search').fill('');page.locator('#catalog-category').select_option('all');assert cards.count()==all_count
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==baseline
 # Actual placement from filtered canonical card, unchanged preview/type.
 page.locator('#catalog-max-w').fill('700');page.locator('#catalog-category').select_option('laundry');page.locator('#search').fill('dryer-space')
 cards.first.click();page.locator('#quick-place').click();page.locator('#save').click()
 result=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 assert result['project']['pieces'][0]['type']=='dryer-space' and result['project']['pieces'][0]['w']==600
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: exact dimension+category+search filters, invalid/clear, immutable draft, canonical placement',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
