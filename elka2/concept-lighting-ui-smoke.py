"""Actual bilingual studio + preview lighting UI, forced local Canvas2D fallback.
Use optional packaged directory. No GPU, no provider.
"""
from pathlib import Path
import sys,mimetypes,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://lighting-ui.local/'
def run(browser,width,height,lang):
 page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1180,is_mobile=width<1180)
 errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script("""const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return ['webgl','webgl2','experimental-webgl'].includes(k)?null:old.call(this,k,...args)};""")
 def route(r):
  if not r.request.url.startswith(URL):external.append(r.request.url);r.abort();return
  rel=r.request.url[len(URL):].split('?')[0] or 'index.html';f=ROOT/rel
  if not f.is_file():r.fulfill(status=404,body='not found');return
  typ='text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
  r.fulfill(content_type=typ,body=f.read_bytes())
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 page.locator('[data-start=living]').first.click();canvas=page.locator('#viewport');page.wait_for_function("document.querySelector('#viewport').width>10")
 def live(mode):
  assert canvas.get_attribute('data-lighting-mode')==mode
  assert page.locator('#lighting-'+mode).get_attribute('aria-pressed')=='true'
  assert page.locator('#lighting-'+('day' if mode=='evening' else 'evening')).get_attribute('aria-pressed')=='false'
 def snapshot():
  page.locator('#save').click()
  return page.evaluate("JSON.stringify(Object.entries(localStorage).filter(([k])=>k.includes('project')).map(([k,v])=>[k,JSON.parse(v)]).map(([k,v])=>[k,Array.isArray(v)?v:v.data??v.project??v]))")
 def ready(mode):
  modal=page.locator('dialog.elka-image-presentation[open]');stage=modal.locator('.elka-image-presentation-stage')
  page.wait_for_function("(mode)=>document.querySelector('dialog.elka-image-presentation[open] .elka-image-presentation-stage')?.getAttribute('data-lighting-mode')===mode",arg=mode,timeout=30000)
  assert stage.get_attribute('data-preview-quality')=='concept'
  assert modal.locator('[data-preview-lighting='+mode+']').get_attribute('aria-pressed')=='true'
  src=modal.locator('img.elka-image-presentation-render').get_attribute('src');assert src.startswith('data:image/png;base64,')
  return modal,stage,src
 def wait_draw():page.wait_for_timeout(120)
 live('day');before=snapshot();undos=(page.locator('#undo').is_enabled(),page.locator('#redo').is_enabled())
 day=canvas.evaluate('c=>c.toDataURL()');page.locator('#lighting-evening').click();wait_draw();live('evening');assert canvas.evaluate('c=>c.toDataURL()')!=day
 page.locator('#camera-front').click();live('evening');assert canvas.get_attribute('data-camera-mode')=='front'
 page.locator('#view-plan').click();assert not page.locator('#studio-lighting-controls').is_visible();page.locator('#view-3d').click();live('evening')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 for key in ['day','evening']:assert page.locator('#lighting-'+key).bounding_box()['height']>=44
 page.locator('#render-current-room').click();modal,stage,night=ready('evening')
 modal.locator('[data-preview-lighting=day]').click();modal,stage,day_still=ready('day');assert night!=day_still
 modal.locator('[data-preview-camera=front]').click();ready('day')
 modal.locator('[data-preview-lighting=evening]').click();ready('evening')
 modal.locator('.elka-render-presentation-header > button').click();live('evening')
 page.locator('#walk-toggle').click();assert canvas.get_attribute('data-camera-mode')=='walk'
 pose=tuple(canvas.get_attribute('data-walk-'+k) for k in ['x','y','z','yaw','pitch'])
 page.locator('#lighting-day').click();live('day');assert tuple(canvas.get_attribute('data-walk-'+k) for k in ['x','y','z','yaw','pitch'])==pose
 page.locator('#lighting-evening').click();live('evening')
 page.locator('#walk-capture').click();modal,stage,wn=ready('evening');assert stage.get_attribute('data-actual-view')=='walk'
 modal.locator('[data-preview-lighting=day]').click();modal,stage,wd=ready('day');assert wn!=wd and stage.get_attribute('data-actual-view')=='walk'
 modal.locator('.elka-render-presentation-header > button').click();live('evening');assert tuple(canvas.get_attribute('data-walk-'+k) for k in ['x','y','z','yaw','pitch'])==pose
 page.locator('#walk-toggle').click();assert canvas.get_attribute('data-camera-mode')=='front';live('evening')
 after=snapshot();assert after==before and undos==(page.locator('#undo').is_enabled(),page.locator('#redo').is_enabled()),(before[:800],after[:800],undos,page.locator('#undo').is_enabled(),page.locator('#redo').is_enabled())
 if lang=='ar':assert page.locator('#lighting-evening').inner_text()=='مساء' and page.locator('html').get_attribute('dir')=='rtl'
 assert not errors and not external,(errors,external)
 print(f'PASS {width}×{height} {lang}: actual Canvas2D Day/Evening camera-independent, room and exact walk fallback, snapshot/undo unchanged',flush=True)
 page.close()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in [(820,1180,'en'),(1440,900,'en'),(393,852,'ar')]:run(b,w,h,l)
 b.close()
