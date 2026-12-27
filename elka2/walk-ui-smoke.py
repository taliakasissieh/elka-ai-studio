"""Actual packaged/source walkthrough UI with Canvas2D fallback, no provider or GPU.
Actual WebGL rendering checked separately. Run optional static artifact directory.
"""
from pathlib import Path
import sys,mimetypes
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://walk-ui.local/'
def run(browser,width,height,lang):
 page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1180,is_mobile=width<1180)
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
 page.locator('[data-start=custom]').click()
 canvas=page.locator('#viewport')
 page.wait_for_function("document.querySelector('#viewport').width>10")
 def attr():return canvas.get_attribute('data-camera-mode')
 def pos():return tuple(float(canvas.get_attribute('data-walk-'+a)) for a in ['x','y','z','yaw','pitch'])
 def active():return page.locator('#walk-toggle').get_attribute('aria-pressed')=='true'
 def snapshot():
  page.locator('#save').click()
  return page.evaluate("localStorage.getItem(\"elka2.project.v1\")")
 page.locator('#camera-front').click()
 assert attr()=='front'
 assert not active() and not page.locator('#walk-controls').is_visible()
 before=snapshot()
 undo=page.locator('#undo').is_enabled();redo=page.locator('#redo').is_enabled()
 page.locator('#walk-toggle').click()
 assert active() and attr()=='walk' and page.locator('#walk-controls').is_visible()
 assert not page.locator('#view-controls-mount').is_visible()
 start=pos();assert start[1]==1550
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 for b in page.locator('[data-walk-action]').all():assert b.bounding_box()['height']>=44 and b.bounding_box()['width']>=44
 assert page.locator('[data-walk-action=left]').bounding_box()['x']<page.locator('[data-walk-action=right]').bounding_box()['x']
 page.locator('[data-walk-action=turn-left]').click();assert pos()[3]!=start[3]
 page.locator('[data-walk-action=look-up]').click();assert pos()[4]>start[4]
 page.locator('#walk-reset').click();assert pos()==start
 page.locator('#walk-focus').click();canvas.press('ArrowLeft');assert pos()[3]!=start[3]
 canvas.press('w');assert pos()[:3]!=start[:3]
 page.locator('#walk-reset').click()
 # A complete series of steps must end at conservative room boundary.
 for _ in range(40):page.locator('[data-walk-action=forward]').click()
 assert page.locator('#walk-status').get_attribute('data-blocked')=='true'
 blocked=pos()
 assert 220<=blocked[0]<=4780 and 220<=blocked[2]<=3780
 page.locator('[data-walk-action=back]').click();assert pos()!=blocked
 page.locator('#walk-reset').click();assert pos()==start
 page.locator('#walk-panel').scroll_into_view_if_needed()
 page.screenshot(path=f'/tmp/elka-v051-walk-ui-{width}-{lang}.png')
 canvas.focus();canvas.press('Escape')
 assert not active() and attr()=='front'
 assert not page.locator('#walk-controls').is_visible()
 assert page.locator('#view-controls-mount').is_visible()
 assert page.locator('#undo').is_enabled()==undo and page.locator('#redo').is_enabled()==redo
 assert snapshot()==before
 page.locator('#walk-toggle').click();assert active()
 page.locator('#view-plan').click();assert not active() and page.locator('#plan').is_visible()
 assert not page.locator('#walk-panel').is_visible()
 page.locator('#view-3d').click();assert attr()=='front'
 # Exact actual model with no conservative clear point.
 page.locator('#room-w').fill('1000');page.locator('#room-d').fill('1000');page.locator('#room-apply').click()
 page.locator('#room-columns summary').click()
 for k,value in dict(x=200,z=200,w=600,d=600).items():page.locator('#column-'+k).fill(str(value))
 page.locator('#column-apply').click();assert page.locator('[data-room-column-row]').count()==1
 page.locator('#walk-toggle').click();assert not active() and attr()=='front'
 assert page.locator('#walk-status').get_attribute('data-blocked')=='true'
 assert not page.locator('#walk-controls').is_visible()
 assert ('No clear standing' if lang=='en' else 'لا توجد نقطة وقوف') in page.locator('#walk-status').inner_text()
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: actual walk controls, blocked boundary, exact restore and no-fit',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]:run(browser,w,h,l)
 browser.close()
