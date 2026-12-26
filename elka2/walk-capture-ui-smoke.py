"""Actual local native walkthrough capture with WebGL disabled; PBR separately verified.
No provider/network requests. Optional packaged artifact path.
"""
from pathlib import Path
import sys,mimetypes,json,base64
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://walk-capture.local/'
def run(browser,width,height,lang):
 page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1180,is_mobile=width<1180,accept_downloads=True)
 errors=[];external=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl'||kind==='webgl2'||kind==='experimental-webgl')return null;return original.call(this,kind,...args)};""")
 def route(r):
  if not r.request.url.startswith(URL):external.append(r.request.url);r.abort();return
  rel=r.request.url[len(URL):].split('?')[0] or 'index.html'
  f=ROOT/rel
  if not f.is_file():r.fulfill(status=404,body='not found');return
  typ='text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
  r.fulfill(content_type=typ,body=f.read_bytes())
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 page.locator('[data-start=living]').click()
 canvas=page.locator('#viewport')
 page.wait_for_function("document.querySelector('#viewport').width>10")
 capture=page.locator('#walk-capture')
 assert not capture.is_visible()
 page.locator('#save').click()
 before=page.evaluate("localStorage.getItem('elka2.project.v1')")
 estimate=page.locator('#studio-estimate-total').inner_text()
 undo=page.locator('#undo').is_enabled();redo=page.locator('#redo').is_enabled()
 page.locator('#walk-toggle').click()
 assert capture.is_visible() and capture.is_enabled()
 assert capture.bounding_box()['height']>=44
 def pose():return {a:float(canvas.get_attribute('data-walk-'+a)) for a in ['x','y','z','yaw','pitch']}
 page.locator('[data-walk-action=turn-left]').click()
 page.locator('[data-walk-action=look-up]').click()
 p=pose()
 frame=canvas.evaluate('(e)=>({w:e.width,h:e.height})')
 capture.click()
 dialog=page.locator('dialog.elka-image-presentation[open]')
 stage=dialog.locator('.elka-image-presentation-stage');img=dialog.locator('.elka-image-presentation-render')
 save=dialog.locator('[data-preview-save]')
 assert dialog.is_visible()
 page.wait_for_function("document.querySelector('dialog[open] .elka-image-presentation-stage')?.dataset.actualView==='walk'",timeout=25000)
 assert stage.get_attribute('data-preview-quality')=='concept'
 assert json.loads(stage.get_attribute('data-walk-pose'))==p
 assert canvas.get_attribute('data-camera-mode')=='walk' and pose()==p
 actual=img.evaluate('(e)=>({w:e.naturalWidth,h:e.naturalHeight,src:e.src})')
 assert abs(actual['w']/actual['h']-frame['w']/frame['h'])<.003
 assert actual['src'].startswith('data:image/png;base64,')
 assert int(stage.get_attribute('data-preview-width'))==actual['w']
 assert int(stage.get_attribute('data-preview-height'))==actual['h']
 assert img.bounding_box()['height']>=100
 assert ('Exact viewpoint retained' if lang=='en' else 'تم الاحتفاظ بزاوية التجوّل المحددة') in dialog.locator('.elka-image-presentation-status').inner_text()
 page.screenshot(path=f'/tmp/elka-v052-walk-capture-{width}-{lang}.png')
 with page.expect_download() as dl:save.click()
 file=dl.value
 assert file.suggested_filename=='ELKA-render.png'
 assert Path(file.path()).read_bytes()==base64.b64decode(actual['src'].split(',')[1])
 # Fit/100% should inspect the exact same decoded image; not capture again.
 dialog.locator('[data-preview-zoom=actual]').click();assert img.get_attribute('src')==actual['src']
 dialog.locator('[data-preview-zoom=fit]').click();assert img.get_attribute('src')==actual['src']
 page.keyboard.press('Escape')
 assert not dialog.is_visible() and canvas.get_attribute('data-camera-mode')=='walk' and pose()==p
 capture.click();page.wait_for_function("document.querySelector('dialog[open] .elka-image-presentation-stage')?.dataset.actualView==='walk'",timeout=25000)
 dialog.get_by_role('button',name='Return to walkthrough' if lang=='en' else 'العودة إلى التجوّل',exact=True).click()
 assert not dialog.is_visible() and canvas.get_attribute('data-camera-mode')=='walk' and pose()==p
 assert page.locator('#undo').is_enabled()==undo and page.locator('#redo').is_enabled()==redo
 assert page.locator('#studio-estimate-total').inner_text()==estimate
 page.locator('#save').click()
 assert page.evaluate("localStorage.getItem('elka2.project.v1')")==before
 page.locator('#walk-toggle').click()
 assert not capture.is_visible()
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: exact local native viewpoint, aspect, PNG bytes and pose preserved',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]:run(browser,w,h,l)
 browser.close()
