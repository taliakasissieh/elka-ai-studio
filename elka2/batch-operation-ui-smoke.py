"""Actual native Canvas2D room-wide inspection controls, no live provider or GPU.
Optional packaged artifact path. Separate 3D specialist tests operated render geometry.
"""
from pathlib import Path
import sys,mimetypes,json
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://batch-ui.local/'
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
 page.locator('[data-start=kitchen]').click()
 canvas=page.locator('#viewport');page.wait_for_function("document.querySelector('#viewport').width>10")
 controls=page.locator('#batch-operation-controls');status=page.locator('#batch-operation-status')
 def total():return int(canvas.get_attribute('data-operated-pieces'))
 def attr(k):return int(status.get_attribute('data-'+k) or 0)
 def snapshot():
  page.locator('#save').click();return page.evaluate("localStorage.getItem('elka2.project.v1')")
 before=snapshot();quote=page.locator('#studio-estimate-total').inner_text()
 page.locator('#camera-front').click()
 assert controls.is_visible() and canvas.get_attribute('data-camera-mode')=='front'
 assert page.locator('#batch-close-all').is_disabled()
 assert page.locator('#piece-select').input_value()==''
 for b in page.locator('[data-batch-operation]').all():
  box=b.bounding_box();assert box['height']>=44 and box['width']>=44
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.locator('#batch-open-doors').click()
 assert total()==6 and attr('opened-pieces')==6 and attr('opened-parts')==6 and attr('skipped-parts')==0
 assert canvas.get_attribute('data-camera-mode')=='front'
 page.locator('#batch-open-doors').click()
 assert total()==6 and attr('opened-parts')==0 and attr('already-parts')==6
 page.locator('#batch-open-drawers').click()
 assert total()==7 and attr('opened-pieces')==1 and attr('opened-parts')==3
 page.locator('#batch-operation-controls').scroll_into_view_if_needed()
 page.screenshot(path=f'/tmp/elka-v053-batch-open-{width}-{lang}.png')
 # Individual operation controls remain synchronized with the room-wide map.
 drawer=next(p for p in json.loads(before)['project']['pieces'] if p['type']=='drawer')
 page.locator('#piece-select').select_option(drawer['id'])
 assert page.locator('#operation-drawers').input_value()=='100'
 page.locator('#close-drawers').click()
 assert total()==6
 assert status.inner_text()==''
 page.locator('#batch-open-drawers').click();assert total()==7
 assert page.locator('#operation-drawers').input_value()=='100'
 # Existing render uses the exact multi-piece operation map.
 page.locator('#render-current-room').click()
 dialog=page.locator('dialog.elka-image-presentation[open]')
 img=dialog.locator('.elka-image-presentation-render')
 img.wait_for(state='visible',timeout=25000)
 opened_src=img.get_attribute('src')
 assert ('Opened doors and drawers' if lang=='en' else 'فتح الدرف والأدراج') in dialog.locator('.elka-image-presentation-status').inner_text()
 page.keyboard.press('Escape');assert total()==7
 page.locator('#batch-close-all').click();assert total()==0 and attr('closed-pieces')==7
 assert page.locator('#operation-drawers').input_value()=='0'
 assert page.locator('#batch-close-all').is_disabled()
 assert canvas.get_attribute('data-camera-mode')=='front'
 page.locator('#render-current-room').click();img.wait_for(state='visible',timeout=25000)
 assert img.get_attribute('src')!=opened_src
 assert ('Opened doors and drawers' if lang=='en' else 'فتح الدرف والأدراج') not in dialog.locator('.elka-image-presentation-status').inner_text()
 page.keyboard.press('Escape')
 assert snapshot()==before and page.locator('#studio-estimate-total').inner_text()==quote
 assert page.locator('#undo').is_disabled() and page.locator('#redo').is_disabled()
 # No valid front opening in the starter living sideboard due actual clearance.
 page.locator('#home').click();page.locator('[data-start=living]').click()
 before_living=snapshot()
 page.locator('#batch-open-doors').click()
 assert total()==0 and attr('opened-parts')==0 and attr('skipped-parts')==3 and attr('skipped-pieces')==1
 assert page.locator('#batch-close-all').is_disabled()
 page.locator('#batch-operation-skipped summary').click()
 rows=page.locator('[data-batch-skipped][data-reason=STATIC_CLEARANCE]')
 assert rows.count()==3
 assert all('Door ' in row.inner_text() if lang=='en' else 'درفة ' in row.inner_text() for row in rows.all())
 assert all('Possible modeled obstruction' in row.inner_text() if lang=='en' else 'عائق محتمل' in row.inner_text() for row in rows.all())
 assert not page.locator('#batch-open-drawers').is_enabled()
 page.locator('#batch-operation-controls').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v053-batch-skipped-{width}-{lang}.png')
 assert snapshot()==before_living
 page.locator('#view-plan').click();assert not controls.is_visible()
 page.locator('#view-3d').click();assert controls.is_visible()
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: exact batch door/drawer subset, individual sync, actual opened/closed render, skipped reasons and unchanged project',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]:run(browser,w,h,l)
 browser.close()
