"""Actual local measured elevations: canonical room shape, utility markers and exact SVG downloads.
No provider or GPU needed. Optional static package path and Chromium executable.
"""
from pathlib import Path
import sys,mimetypes,json,os,functools,http.server,threading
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
 page.evaluate('()=>{window.__prints=0;window.print=()=>{window.__prints++}}')
 page.locator('[data-start=custom]').click()
 page.locator('#room-footprint summary').click();page.locator('#footprint-shape').select_option('notch');page.locator('#footprint-corner').select_option('north-west')
 page.locator('#footprint-w').fill('1300');page.locator('#footprint-d').fill('1200');page.locator('#footprint-apply').click()
 page.locator('#room-utilities summary').click();page.locator('#utility-type').select_option('water');page.locator('#utility-wall').select_option('east')
 page.locator('#utility-offsetMm').fill('1500');page.locator('#utility-heightMm').fill('400');page.locator('#utility-apply').click()
 page.locator('#studio-library').click();page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click();page.locator('#save').click()
 snapshot=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 page.locator('#room-elevation-open').click()
 dialog=page.locator('#room-elevation-dialog');assert dialog.is_visible()
 assert dialog.locator('#room-elevation-wall option').count()==4
 img=dialog.locator('#room-elevation-image');img.wait_for(state='visible')
 for wall in ['north','east','south','west']:
  dialog.locator('#room-elevation-wall').select_option(wall)
  page.wait_for_function("(wall)=>document.querySelector('#room-elevation-paper').dataset.wallId===wall",arg=wall)
  assert img.evaluate('x=>x.naturalWidth>0&&x.naturalHeight>0')
  expected=page.evaluate("""async ({project,wall,lang})=>{const m=await import('./room-elevation.mjs');return m.buildRoomElevation(project,{wall,lang}).svg}""",{'project':snapshot['project'],'wall':wall,'lang':lang})
  with page.expect_download() as event:page.locator('#room-elevation-download').click()
  file=event.value;assert file.suggested_filename.endswith('.svg') and Path(file.path()).read_text()==expected
  file.save_as(str(PROOF/f'room-elevation-{width}-{lang}-{wall}.svg'))
  src=img.get_attribute('src');page.locator('#room-elevation-zoom').click()
  assert img.get_attribute('src')==src and page.locator('#room-elevation-viewport').evaluate('x=>x.scrollWidth>x.clientWidth*1.5')
  page.locator('#room-elevation-fit').click();assert img.get_attribute('src')==src
  if wall=='north':page.screenshot(path=str(PROOF/f'room-elevation-{width}-{lang}.png'))
 page.locator('#room-elevation-print').click();assert page.evaluate('window.__prints')==1
 page.emulate_media(media='print');assert not page.locator('#studio').is_visible() and img.is_visible() and not page.locator('#room-elevation-print').is_visible()
 page.emulate_media(media='screen')
 page.locator('#room-elevation-close').click();assert not dialog.is_visible()
 assert page.locator('#room-elevation-open').evaluate('x=>x===document.activeElement')
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 page.locator('#workspace-edit-selected').click();page.locator('#component-drawing-open').click();page.locator('#component-drawing-image').wait_for(state='visible');page.keyboard.press('Escape')
 assert not page.locator('#component-drawing-dialog').is_visible()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: 4 measured wall SVGs exact, notch + utility, same-sheet zoom, print CSS/action, immutable snapshot, selected drawing still works',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(1440,900,'en')] if os.environ.get('ELKA_ONLY_DESKTOP')=='1' else [(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
