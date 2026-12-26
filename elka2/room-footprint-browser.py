"""Actual local Heritage History: canonical edit/undo/redo, measured snapshot and priced deltas.
No provider or GPU needed. Optional static package path and Chromium executable.
"""
from pathlib import Path
import sys,mimetypes,json,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://revision-history.local/'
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

 page.locator('#room-footprint summary').click()
 page.locator('#footprint-shape').select_option('notch');page.locator('#footprint-corner').select_option('north-west')
 page.locator('#footprint-w').fill('1300');page.locator('#footprint-d').fill('1200')
 assert page.locator('#footprint-preview [data-footprint-draft=true]').count()==1
 page.locator('#footprint-apply').click();page.locator('#view-plan').click()
 polygon=page.locator('#plan [data-room-outline=notch]');assert polygon.count()==1
 assert polygon.get_attribute('points')=='1300,0 5000,0 5000,4000 0,4000 0,1200 1300,1200'
 page.locator('#save').click()
 snapshot=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 assert snapshot['project']['room']['notch']==dict(corner='north-west',w=1300,d=1200)
 page.locator('#workspace-open-chat').click();page.locator('#workspace-left-history').click()
 current=page.locator('[data-revision-kind=current]');current.locator('summary').click()
 assert current.get_attribute('data-price-delta')=='0';assert current.locator('[data-room-outline=notch]').get_attribute('points')==polygon.get_attribute('points')
 for key in ['roomShape','notchCorner','notchW','notchD']:assert current.locator('[data-field='+key+']').count()==1
 page.locator('#workspace-history-undo').click();assert current.locator('[data-room-outline=notch]').count()==0
 page.locator('#workspace-history-redo').click()
 page.locator('#save').click();assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 page.locator('#nav-projects').click();assert page.locator('#projects-current-plan [data-room-outline=notch]').get_attribute('points')==polygon.get_attribute('points')
 page.locator('#projects-current-open').click();page.locator('#workspace-tab-design').click() if page.locator('#workspace-tab-design').is_visible() else None
 if not page.locator('#room-footprint').evaluate('e=>e.open'):page.locator('#room-footprint summary').click()
 page.locator('#footprint-w').fill('4999');assert page.locator('#footprint-apply').is_disabled()
 page.locator('#footprint-w').fill('1300')
 page.screenshot(path=f'/tmp/elka-v060-footprint-{width}-{lang}.png')
 page.locator('#footprint-shape').select_option('rectangle');page.locator('#footprint-apply').click()
 assert page.locator('#plan [data-room-outline=notch]').count()==0
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: real notch draft/apply/history/project plan, invalid guard, rectangle restoration',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
