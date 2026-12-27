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
 page.locator('[data-start=custom]').click();page.locator('#studio-library').click();page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click();page.locator('#view-plan').click()
 import struct,zlib
 def chunk(t,d):return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
 raw=b''.join(b'\0'+bytes([210,155,110])*80+bytes([60,80,90])*80 for _ in range(100))
 png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',160,100,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 before=save();panel=page.locator('#plan-reference-controls');panel.locator('summary').click()
 file=page.locator('#plan-reference-file');file.set_input_files({'name':'private-plan.png','mimeType':'image/png','buffer':png})
 page.locator('#plan-reference-fields').wait_for(state='visible')
 assert page.locator('#plan-reference-image-size').inner_text()=='160 × 100 px'
 image=page.locator('#plan image[data-reference-underlay=image]')
 assert image.count()==0
 for k,v in [('w','4200'),('d','3000'),('x','100'),('z','200')]:page.locator('#plan-reference-'+k).fill(v)
 page.locator('#plan-reference-apply').click();assert image.count()==1
 assert [image.get_attribute(k) for k in ['x','y','width','height','opacity']]==['100','200','4200','3000','0.4']
 assert image.get_attribute('href').startswith('data:image/png;base64,')
 piece=page.locator('#plan [data-piece]').first
 assert page.evaluate("()=>!!(document.querySelector('#plan image[data-reference-underlay]').compareDocumentPosition(document.querySelector('#plan [data-piece]'))&Node.DOCUMENT_POSITION_FOLLOWING)")
 piece.click();assert piece.get_attribute('aria-pressed')=='true' and image.count()==1
 assert page.evaluate("""()=>{const p=document.querySelector('#plan'),i=p.querySelector('image[data-reference-underlay]'),g=p.querySelector('[fill="url(#draft-grid)"]');return !!(i.compareDocumentPosition(g)&Node.DOCUMENT_POSITION_FOLLOWING)&&getComputedStyle(i).pointerEvents==='none'}""")
 page.locator('#plan-reference-opacity').fill('65');assert image.get_attribute('opacity')=='0.65'
 page.locator('#plan').screenshot(path=f'/tmp/elka-v095-reference-plan-{width}-{lang}.png')
 panel.screenshot(path=f'/tmp/elka-v095-reference-panel-{width}-{lang}.png')
 href=image.get_attribute('href');page.locator('#plan-reference-w').fill('0');page.locator('#plan-reference-apply').click();assert page.locator('#plan-reference-status').get_attribute('data-error')=='true' and image.get_attribute('width')=='4200'
 file.set_input_files({'name':'bad.svg','mimeType':'image/svg+xml','buffer':b'<svg xmlns="http://www.w3.org/2000/svg"></svg>'});page.wait_for_function("document.querySelector('#plan-reference-status').textContent.includes('PNG')")
 assert image.get_attribute('href')==href
 page.locator('#plan-reference-visible').uncheck();assert image.count()==0;page.locator('#plan-reference-visible').check();assert image.count()==1
 page.locator('#plan-zoom-in').click();assert image.get_attribute('width')=='4200'
 page.locator('#view-3d').click();assert not panel.is_visible();page.locator('#view-plan').click();assert image.is_visible()
 assert save()==before
 assert page.evaluate("""()=>Object.keys(localStorage).every(k=>!localStorage.getItem(k).includes('data:image/png;base64,')&&!localStorage.getItem(k).includes('private-plan.png'))""")
 page.locator('#plan-reference-clear').click();assert image.count()==0;assert not page.locator('#plan-reference-fields').is_visible()
 from PIL import Image
 for fmt,mime in [('JPEG','image/jpeg'),('WEBP','image/webp')]:
  stream=io.BytesIO();Image.new('RGB',(100,80),(100,130,160)).save(stream,format=fmt)
  file.set_input_files({'name':'reference.'+fmt.lower(),'mimeType':mime,'buffer':stream.getvalue()});page.locator('#plan-reference-fields').wait_for(state='visible')
  assert page.locator('#plan-reference-image-size').inner_text()=='100 × 80 px'
  page.locator('#plan-reference-apply').click();assert image.get_attribute('href').startswith('data:image/png;base64,')
  page.locator('#plan-reference-clear').click();assert image.count()==0
 file.set_input_files({'name':'private-plan.png','mimeType':'image/png','buffer':png});page.locator('#plan-reference-fields').wait_for(state='visible');page.locator('#plan-reference-apply').click();assert image.count()==1
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 with page.expect_download() as downloaded: page.locator('#export-technical').click()
 path=downloaded.value.path()
 with zipfile.ZipFile(path) as zz:
  assert json.loads(zz.read('project.json'))['project']==before['project']
  assert all(b'data:image/png;base64,' not in zz.read(n) and b'private-plan.png' not in zz.read(n) for n in zz.namelist())
 page.locator('#nav-projects').click();page.locator('#projects-current-open').click();page.locator('#view-plan').click();assert image.count()==1
 # Reopen a saved project explicitly: local reference must not follow it.
 page.locator('#nav-projects').click()
 cards=page.locator('[data-project-open]')
 if cards.count():cards.first.click()
 else:
  page.locator('#projects-current-open').click()
  if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
  page.locator('#load').click()
 page.locator('#view-plan').click();assert image.count()==0
 assert save()==before
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: local raster/calibration/order, invalid preserves, opacity visibility, storage/export isolation, clear/reopen',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
