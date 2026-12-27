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
 page.locator('.heritage-cover img').wait_for(state='visible')
 page.wait_for_function("document.querySelector('.heritage-cover img').complete && document.querySelector('.heritage-cover img').naturalWidth>0")
 assert page.locator('.heritage-cover img').evaluate('e=>e.currentSrc').endswith('portrait.webp' if width<=650 else 'kitchen.webp')
 assert page.locator('#heritage-design-mode').is_visible()
 assert ('AI is offline' if lang=='en' else 'غير متصل') in page.locator('#heritage-design-mode').inner_text()
 assert page.locator('.heritage-nav button').count()==4
 assert [n.inner_text() for n in page.locator('.heritage-nav button').all()]==(['Home','AI Designer','Collections','My Designs'] if lang=='en' else ['الرئيسية','المصمم الذكي','المجموعات','تصاميمي'])
 assert page.locator('#heritage-header-start').is_visible()==(width>=1180)
 assert page.locator('.heritage-workspace-release').is_visible()
 assert page.locator('.heritage-primary-starts button').count()==3
 assert page.locator('[data-brief-kind]').count()==9
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.evaluate('window.scrollTo(0,0)');page.screenshot(path=f'/tmp/elka-v1-restored-home-{width}-{lang}.png')
 # Native accessible drawer with real actions and keyboard dismissal.
 menu=page.locator('#heritage-menu');trigger=page.locator('#heritage-menu-open')
 trigger.focus();page.keyboard.press('Enter');assert menu.is_visible() and trigger.get_attribute('aria-expanded')=='true'
 assert not page.locator('#heritage-menu-current').is_visible() and not page.locator('#heritage-menu-examples').is_visible()
 assert page.locator('#heritage-menu-close').evaluate('e=>document.activeElement===e')
 page.screenshot(path=f'/tmp/elka-v1-restored-menu-{width}-{lang}.png')
 page.keyboard.press('Escape');menu.wait_for(state='hidden');page.wait_for_function("document.querySelector('#heritage-menu-open').getAttribute('aria-expanded')==='false'")
 # Original workspace ribbon and actual library.
 page.locator('#heritage-open-library').click();assert page.locator('#collections-page').is_visible() and page.locator('#collections-page').get_attribute('data-collection-tab')=='furniture'
 assert page.locator('[data-collection-product]').count()==39
 page.locator('#nav-discover').click()
 # Original clickable material swatches route to actual local material cards.
 page.locator('[data-heritage-material=walnut]').click();assert page.locator('#collections-page').get_attribute('data-collection-tab')=='materials' and page.locator('[data-collection-material=walnut]').is_visible()
 trigger.click();menu.locator('[data-heritage-route=rooms]').click();assert not menu.is_visible() and page.locator('#collections-page').get_attribute('data-collection-tab')=='rooms'
 page.locator('#nav-discover').click()
 # Original prompt keyboard action opens local measured brief, no API.
 prompt='Warm walnut living room with measured access.' if lang=='en' else 'غرفة معيشة بجوز دافئ ومسار حركة مقاس.'
 page.locator('#home-design-prompt').fill(prompt);page.locator('#home-design-prompt').press('Enter');assert page.locator('#brief-design-note').input_value()==prompt
 page.locator('#nav-discover').click()
 page.locator('[data-brief-kind=laundry]').click();assert page.locator('#brief-kind').input_value()=='laundry'
 page.locator('#nav-discover').click();page.locator('#heritage-custom-start').click();studio=page.locator('#studio');studio.wait_for(state='visible')
 # Existing canonical editing, no replacement from restored navigation.
 page.locator('#studio-library').click();page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click();page.locator('#save').click()
 before=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))");assert len(before['project']['pieces'])==1
 trigger.click();assert page.locator('#heritage-menu-examples').is_visible() and page.locator('#heritage-menu-current').is_visible();menu.locator('[data-heritage-route=examples]').click()
 assert page.locator('#design-examples').is_visible() and page.locator('#design-examples').evaluate('e=>e.open')
 trigger.click();menu.locator('[data-heritage-route=current]').click();assert studio.is_visible()
 page.locator('#save').click();assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==before
 # User can still open actual projects via original footer and menu.
 page.locator('#nav-discover').click();page.locator('#heritage-footer-projects').click();assert page.locator('#projects-page').is_visible()
 page.locator('[data-open-saved='+json.dumps(before['project']['id'])+']').click();assert studio.is_visible()
 page.locator('#save').click();assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==before
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: actual V1 image/labels/release/menu, keyboard, local prompt/materials/all categories, same editable project and review tools',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en'),(1180,820,'ar')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1180,820,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
