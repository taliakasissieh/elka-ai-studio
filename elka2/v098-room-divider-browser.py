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
 before=save();card=page.locator('#catalog [data-add=room-divider]')
 for category in ['living','office','storage']:
  page.locator('#catalog-category').select_option(category);assert card.count()==1
 for query in ['room divider','فاصل غرفة']:
  page.locator('#search').fill(query);assert page.locator('#catalog [data-add]').count()==1 and card.count()==1
 page.locator('#search').fill('')
 assert card.locator('.catalog-base-price').get_attribute('data-amount')==''
 assert ('unquoted' if lang=='en' else 'غير مسعّرين') in card.locator('.catalog-base-price').inner_text()
 page.locator('#catalog-configure-toggle').click();card.click()
 assert page.locator('#library-config-w').get_attribute('min')=='900' and page.locator('#library-config-d').get_attribute('max')=='500' and page.locator('#library-config-h').get_attribute('max')=='2400'
 page.locator('#library-config-w').fill('899');assert page.locator('#library-config-use').is_disabled()
 page.locator('#library-config-w').fill('1800');page.locator('#library-config-d').fill('450');page.locator('#library-config-h').fill('2000');page.locator('#library-config-rotation').select_option('90');page.locator('#library-config-finish').select_option('walnut')
 assert page.locator('#library-config-price').get_attribute('data-amount')=='' and page.locator('#library-config-use').is_enabled()
 page.locator('#library-config-use').click()
 plan=page.locator('#plan');plan.scroll_into_view_if_needed()
 def screen(x,z):return plan.evaluate("(svg,p)=>{const q=svg.createSVGPoint();q.x=p[0];q.y=p[1];const a=q.matrixTransform(svg.getScreenCTM());return [a.x,a.y]}",[x,z])
 x,y=screen(2475,2000)
 if width<1180:page.touchscreen.tap(x,y)
 else:page.mouse.click(x,y)
 first=save();p=first['project']['pieces'][0];assert [p[k] for k in ['type','w','d','h','rotation','finish','x','z']]==['room-divider',1800,450,2000,90,'walnut',2250,1100]
 assert first['history']==before['history']+[before['project']]
 page.locator('#workspace-edit-selected').click()
 assert page.locator('#interior-front option').count()==1 and page.locator('#interior-front').input_value()=='open'
 assert page.locator('#interior-drawers').get_attribute('readonly') is not None and page.locator('#interior-drawers').input_value()=='0'
 assert page.locator('#interior-shelves').get_attribute('min')=='1' and page.locator('#interior-shelves').get_attribute('max')=='6'
 for selector in ['#back-thickness-controls','#partition-controls','#plinth-height-controls','#drawer-opening-controls','#interior-lighting','#interior-hanging','#interior-inspect','#inspect-selected']:
  assert not page.locator(selector).is_visible(),selector
 page.locator('#interior-shelves').fill('7');page.locator('#interior-apply').click();assert save()==first
 page.locator('#interior-shelves').fill('4');page.locator('#interior-apply').click();second=save();assert second['project']['pieces'][0]['interior']['shelves']==4
 assert second['history']==first['history']+[first['project']]
 page.locator('#shelf-thickness-controls summary').click();page.locator('#shelf-thickness-mm').select_option('25');page.locator('#shelf-thickness-apply').click();third=save();assert third['project']['pieces'][0]['shelfThicknessMm']==25
 assert third['history']==second['history']+[second['project']]
 page.locator('#select-panel [data-field=rotation]').select_option('180');page.locator('#select-panel [data-field=finish]').select_option('sage');page.locator('#apply-piece').click()
 after=save();piece=after['project']['pieces'][0];assert piece['rotation']==180 and piece['finish']=='sage' and piece['interior']['shelves']==4 and piece['shelfThicknessMm']==25
 assert after['history']==third['history']+[third['project']]
 page.locator('#interior-controls').screenshot(path=f'/tmp/elka-v098-room-divider-interior-{width}-{lang}.png')
 page.locator('#workspace-return-design').click();page.locator('#undo').click();assert save()['project']==third['project'];page.locator('#redo').click();assert save()==after
 page.locator('#nav-collections').click();page.locator('#collections-tab-furniture').click();page.locator('#collection-category').select_option('living');page.locator('#collection-search').fill('فاصل غرفة')
 prod=page.locator('[data-collection-product=room-divider]');assert prod.count()==1 and prod.locator('.collection-price').get_attribute('data-amount')==''
 prod.scroll_into_view_if_needed();page.wait_for_function("document.querySelector('[data-collection-detail=room-divider]').dataset.cardPreview==='actual'")
 prod.screenshot(path=f'/tmp/elka-v098-room-divider-collection-{width}-{lang}.png')
 page.locator('#collections-return-design').click()
 if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
 page.locator('#catalog-category').select_option('living');page.locator('#catalog-configure-toggle').click()
 if width>=1180:
  # Actual browser drag to the 2D plan; target lies away from the configured divider.
  page.locator('#view-plan').click();plan.scroll_into_view_if_needed();b=plan.bounding_box();x,y=screen(1000,500)
  card.drag_to(plan,target_position={'x':x-b['x'],'y':y-b['y']})
 else:
  card.click();plan.scroll_into_view_if_needed();x,y=screen(1000,500);page.touchscreen.tap(x,y)
 added=save();assert len(added['project']['pieces'])==2 and added['project']['pieces'][1]['type']=='room-divider'
 assert added['project']['pieces'][0]==piece and added['history']==after['history']+[after['project']]
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: bilingual catalogue/filter/thumb, exact configured tap, shelf levels/thickness, finish/rotation, unquoted and UndoRedo/default placement',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
