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
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 before=save();page.locator('#catalog-category').select_option('kitchen');blind=page.locator('#catalog [data-add=blind-corner-base]')
 assert blind.count()==1 and blind.locator('.catalog-base-price').get_attribute('data-amount')==''
 heart=page.locator('[data-catalog-favorite=blind-corner-base]');heart.click();assert heart.get_attribute('aria-pressed')=='true';assert save()==before
 page.locator('#catalog-category').select_option('all');page.locator('[data-catalog-favorite=chair]').click();page.locator('#catalog-scope').select_option('favorites')
 assert set(page.locator('#catalog [data-add]').evaluate_all('els=>els.map(e=>e.dataset.add)'))=={'blind-corner-base','chair'}
 page.locator('#catalog-category').select_option('kitchen');assert page.locator('#catalog [data-add]').count()==1
 page.locator('#catalog-size-filters summary').click();page.locator('#catalog-max-w').fill('1099');assert page.locator('#catalog [data-add]').count()==0;page.locator('#catalog-max-w').fill('1100');assert blind.count()==1;page.locator('#catalog-max-w').fill('')
 page.locator('#catalog-scope').select_option('used');assert page.locator('#catalog [data-add]').count()==0
 page.locator('#catalog-scope').select_option('favorites');page.locator('#catalog-configure-toggle').click();blind.click()
 assert page.locator('#library-config-w').get_attribute('min')=='900';assert page.locator('#library-config-d').get_attribute('max')=='700'
 page.locator('#library-config-w').fill('899');assert page.locator('#library-config-use').is_disabled()
 page.locator('#library-config-w').fill('1200');assert page.locator('#library-config-price').get_attribute('data-amount')==''
 page.locator('#library-config-use').click();page.locator('#quick-place').click()
 first=save();p=first['project']['pieces'][0];assert p['type']=='blind-corner-base' and [p['w'],p['d'],p['h']]==[1200,600,820];assert first['history']==before['history']+[before['project']]
 page.locator('#workspace-edit-selected').click();assert page.locator('#interior-front option').count()==1
 assert page.locator('#interior-drawers').get_attribute('readonly') is not None and page.locator('#interior-shelves').get_attribute('max')=='2'
 page.locator('#interior-shelves').fill('2');page.locator('#interior-apply').click();after=save();assert after['project']['pieces'][0]['interior']['shelves']==2
 assert after['history']==first['history']+[first['project']]
 page.locator('#interior-controls').screenshot(path=f'/tmp/elka-v096-blind-corner-interior-{width}-{lang}.png')
 page.locator('#workspace-return-design').click()
 if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
 page.locator('#catalog-category').select_option('all');page.locator('#catalog-scope').select_option('used');assert page.locator('#catalog [data-add]').count()==1 and blind.count()==1
 page.locator('#catalog-scope').select_option('favorites');assert page.locator('#catalog [data-add]').count()==2
 page.locator('#catalog').screenshot(path=f'/tmp/elka-v096-favorites-{width}-{lang}.png')
 page.locator('#nav-collections').click();page.locator('#collections-tab-furniture').click()
 collHeart=page.locator('[data-collection-favorite=blind-corner-base]');assert collHeart.get_attribute('aria-pressed')=='true'
 card=page.locator('[data-collection-product=blind-corner-base]');assert card.locator('.collection-price').get_attribute('data-amount')==''
 if os.environ.get('ELKA_EXPECT_THUMB','1')=='1':
  card.scroll_into_view_if_needed();page.wait_for_function("document.querySelector('[data-collection-detail=blind-corner-base]').dataset.cardPreview==='actual'")
 page.locator('[data-collection-favorite=chair]').click();page.locator('#collection-favorites').click();assert page.locator('[data-collection-product]').count()==1
 page.locator('#collections-return-design').click()
 if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
 assert page.locator('#catalog [data-add]').count()==1 and blind.count()==1
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.collection-favorites.v1'))")==['blind-corner-base']
 assert save()==after
 page.locator('#undo').click();assert save()['project']==first['project'];page.locator('#redo').click();assert save()==after
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: shared favorites/used/search/size, exact blind cabinet config, one revision/UndoRedo, excluded price',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
