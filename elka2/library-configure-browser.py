"""Actual local configured catalogue placement, bilingual touch, no GPU/provider.
Optional packaged path. Test default placement, canonical quote, blocked tap/retained draft, exact one revision.
"""
from pathlib import Path
import sys,mimetypes,json,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://library-configure.local/'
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
 def library():
  if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
 def snapshot():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 library();assert page.locator('#catalog-configure-toggle').get_attribute('aria-pressed')=='false'
 page.locator('#catalog [data-add=chair]').click();assert not page.locator('#library-config-dialog').is_visible()
 page.locator('#quick-place').click();assert len(snapshot()['project']['pieces'])==1
 page.locator('#undo').click();assert len(snapshot()['project']['pieces'])==0
 # Actual measured fixed obstruction to test placement refusal.
 page.locator('#room-columns summary').click()
 for k,v in dict(x=0,z=0,w=300,d=300).items():page.locator('#column-'+k).fill(str(v))
 page.locator('#column-apply').click();before=snapshot()
 library();page.locator('#catalog-configure-toggle').click()
 assert page.locator('#catalog-configure-toggle').get_attribute('aria-pressed')=='true'
 assert page.locator('#catalog [data-add=wardrobe]').get_attribute('draggable')=='false'
 page.locator('#catalog [data-add=wardrobe]').click()
 dialog=page.locator('#library-config-dialog');use=page.locator('#library-config-use')
 assert dialog.is_visible() and dialog.get_attribute('dir')==('rtl' if lang=='ar' else 'ltr')
 for k in ['w','d','h','rotation','finish','use','reset']:assert page.locator('#library-config-'+k).bounding_box()['height']>=44
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.locator('#library-config-h').fill('3000');assert use.is_disabled()
 assert page.locator('#library-config-status').get_attribute('data-reason')=='ROOM_ENVELOPE'
 page.locator('#library-config-reset').click();assert use.is_enabled()
 # Cancel draft: no placement or model change.
 page.locator('#library-config-close').click();assert not dialog.is_visible();assert snapshot()==before
 library();page.locator('#catalog [data-add=wardrobe]').click()
 for k,v in dict(w='1600',d='700',h='2450').items():page.locator('#library-config-'+k).fill(v)
 page.locator('#library-config-rotation').select_option('90');page.locator('#library-config-finish').select_option('white')
 assert use.is_enabled()
 amount=float(page.locator('#library-config-price').get_attribute('data-amount'))
 assert page.locator('#library-config-price').get_attribute('data-price-status')=='provisional'
 assert '700 × 1600' in page.locator('#library-config-footprint').inner_text()
 page.screenshot(path=f'/tmp/elka-v057-configure-{width}-{lang}.png')
 use.click();assert not dialog.is_visible()
 panel=page.locator('#configured-placement-panel');assert panel.is_visible()
 assert '1600 × 700 × 2450' in page.locator('#configured-placement-summary').inner_text()
 assert snapshot()==before
 # Choose a real SVG point overlapping the actual measured column.
 plan=page.locator('#plan');plan.scroll_into_view_if_needed()
 point=plan.evaluate("""e=>{const p=e.createSVGPoint();p.x=100;p.y=100;const q=p.matrixTransform(e.getScreenCTM());return {x:q.x,y:q.y}}""")
 page.mouse.click(point['x'],point['y'])
 assert panel.is_visible() and snapshot()==before
 # Retry exact same draft through bounded canonical placement.
 page.locator('#quick-place').click();assert not panel.is_visible()
 after=snapshot();assert len(after['project']['pieces'])==1
 p=after['project']['pieces'][0]
 assert (p['type'],p['w'],p['d'],p['h'],p['rotation'],p['finish'])==('wardrobe',1600,700,2450,90,'white')
 assert len(after['history'])==len(before['history'])+1
 assert after['history'][-1]==before['project']
 actual=page.evaluate("""async()=>{const {estimate}=await import('./model.mjs');return estimate(JSON.parse(localStorage.getItem('elka2.project.v1')).project).items[0].amount}""")
 assert actual==amount
 page.locator('#undo').click();assert snapshot()['project']==before['project']
 page.locator('#redo').click();assert snapshot()['project']==after['project']
 # Cancel armed configuration explicitly; no new piece or revision.
 library();page.locator('#catalog [data-add=chair]').click();use.click();assert panel.is_visible()
 page.locator('#configured-placement-cancel').click();assert not panel.is_visible()
 assert snapshot()==after
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: default unchanged, exact configured quote/rotation, blocked placement retained, one transaction, cancellation',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
