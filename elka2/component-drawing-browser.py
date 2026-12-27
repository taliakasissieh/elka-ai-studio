"""Actual local Heritage History: canonical edit/undo/redo, measured snapshot and priced deltas.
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
 page.add_init_script('window.print=()=>{window.__prints=(window.__prints||0)+1}')
 page.evaluate('()=>{window.__prints=0;window.print=()=>{window.__prints++}}')
 page.locator('[data-start=custom]').click()
 page.locator('#studio-library').click();page.locator('#catalog [data-add=wardrobe]').click();page.locator('#quick-place').click()
 page.locator('#save').click()
 snapshot=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))");piece=snapshot['project']['pieces'][0]
 page.locator('#workspace-edit-selected').click();page.locator('#component-drawing-open').click()
 dialog=page.locator('#component-drawing-dialog');assert dialog.is_visible()
 img=dialog.locator('#component-drawing-image')
 try:img.wait_for(state='visible',timeout=15000)
 except Exception:
  page.screenshot(path=str(PROOF/f'component-failed-{width}-{lang}.png'));print('DRAWING FAILURE',page.locator('#component-drawing-status').text_content(),errors,external,img.get_attribute('src'),flush=True);raise
 assert dialog.locator('#component-drawing-view option').count()==2
 for mode in ['closed','inside']:
  page.locator('#component-drawing-view').select_option(mode)
  page.wait_for_function("(mode)=>document.querySelector('#component-drawing-paper').dataset.drawingView===mode",arg=mode)
  assert img.evaluate('x=>x.naturalWidth>0&&x.naturalHeight>0')
  expected=page.evaluate("""async ({project,id,view,lang})=>{const m=await import('./component-drawing.mjs');return m.buildComponentDrawing(project,id,{view,lang}).svg}""",{'project':snapshot['project'],'id':piece['id'],'view':mode,'lang':lang})
  with page.expect_download() as event:page.locator('#component-drawing-download').click()
  file=event.value
  assert file.suggested_filename.endswith('-'+mode+'.svg') and Path(file.path()).read_text()==expected
  file.save_as(str(PROOF/f'component-{width}-{lang}-{mode}.svg'))
  page.locator('#component-drawing-print').click()
  page.screenshot(path=str(PROOF/f'component-{width}-{lang}-{mode}.png'))
 assert page.evaluate('window.__prints')==2,page.evaluate('window.__prints')
 page.emulate_media(media='print')
 assert not page.locator('#studio').is_visible() and img.is_visible() and not page.locator('#component-drawing-print').is_visible()
 page.emulate_media(media='screen')
 page.locator('#component-drawing-close').click();assert not dialog.is_visible()
 assert page.locator('#component-drawing-open').evaluate('e=>e===document.activeElement')
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 page.locator('#workspace-return-design').click();page.locator('#studio-library').click();page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click()
 page.locator('#workspace-edit-selected').click();page.locator('#component-drawing-open').click();img.wait_for(state='visible')
 assert dialog.locator('#component-drawing-view option').count()==1
 page.keyboard.press('Escape');assert not dialog.is_visible()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: actual closed/inside SVG exact byte downloads, print media, no changes, focus, unsupported chair',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
