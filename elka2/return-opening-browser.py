"""Actual local Heritage History: canonical edit/undo/redo, measured snapshot and priced deltas.
No provider or GPU needed. Optional static package path and Chromium executable.
"""
from pathlib import Path
import sys,mimetypes,json,os,functools,http.server,threading,zipfile,io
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
 page.locator('[data-start=custom]').click()
 assert page.locator('#feature-wall option').count()==4
 page.locator('#room-footprint summary').click();page.locator('#footprint-shape').select_option('notch');page.locator('#footprint-corner').select_option('north-west')
 page.locator('#footprint-w').fill('1300');page.locator('#footprint-d').fill('1200');page.locator('#footprint-apply').click()
 assert page.locator('#feature-wall option').count()==6 and page.locator('#utility-wall option[value]:not([value=""])').count()==4,(page.locator('#feature-wall option').all_text_contents(),page.locator('#utility-wall option').all_text_contents(),page.locator('#status').inner_text())
 page.locator('#room-features summary').click()
 def fill(type,wall,offset,width,sill,height):
  page.locator('#feature-type').select_option(type);page.locator('#feature-wall').select_option(wall)
  page.locator('#feature-offset').fill(str(offset));page.locator('#feature-width').fill(str(width))
  if type=='window':page.locator('#feature-sill').fill(str(sill))
  page.locator('#feature-height').fill(str(height))
 fill('window','notch-vertical',200,600,800,1100)
 assert page.locator('#feature-offset').get_attribute('min')=='0' and page.locator('#feature-offset').get_attribute('max')=='1200'
 page.locator('#feature-apply').click()
 fill('door','notch-horizontal',200,900,0,2100);page.locator('#feature-apply').click();page.locator('#save').click()
 snapshot=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))");win,door=snapshot['project']['room']['features']
 assert win['wall']=='notch-vertical' and door['wall']=='notch-horizontal'
 assert snapshot['project']['room']['notch']==dict(corner='north-west',w=1300,d=1200)
 page.locator('#view-plan').click()
 def exact_marker(uid,coords):
  mark=page.locator('#plan [data-opening="'+uid+'"]')
  assert [float(mark.locator('line').first.get_attribute(k)) for k in ['x1','y1','x2','y2']]==coords
  return mark
 exact_marker(win['id'],[1300,200,1300,800]);mark=exact_marker(door['id'],[200,1200,1100,1200])
 assert [float(mark.locator('[data-door-reserve]').get_attribute(k)) for k in ['x','y','width','height']]==[200,1200,900,900]
 page.locator('#plan').screenshot(path=f'/tmp/elka-v085-return-plan-{width}-{lang}.png')
 # Invalid run width is blocked, no mutation.
 fill('window','notch-vertical',1000,600,800,1100);assert page.locator('#feature-width').get_attribute('max')=='200'
 page.locator('#feature-apply').click();page.locator('#save').click()
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 # Shape removal blocked, explicit explanation; no silent relocation.
 page.locator('#footprint-shape').select_option('rectangle')
 assert page.locator('#footprint-apply').is_disabled()
 assert ('Remove' if lang=='en' else 'أزل') in page.locator('#footprint-status').inner_text()
 page.locator('#footprint-shape').select_option('notch')
 page.locator('#room-features').screenshot(path=f'/tmp/elka-v085-return-editor-{width}-{lang}.png')
 # Existing history mini draws actual coordinates and same marker, zero priced delta.
 page.locator('#workspace-open-chat').click();page.locator('#workspace-left-history').click()
 current=page.locator('[data-revision-kind=current]');current.locator('summary').click();current.locator('[data-revision-plan]').wait_for(state='visible')
 assert current.locator('[data-opening="'+door['id']+'"]').count()==1 and current.get_attribute('data-price-delta')=='0'
 assert ('Inner horizontal return' if lang=='en' else 'جدار الرجوع الداخلي الأفقي') in current.inner_text()
 page.locator('#workspace-history-undo').click();page.locator('#workspace-history-redo').click();page.locator('#save').click()
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: return door/window exact lines/reserve, restricted range, shape refusal, history/undo/redo',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
