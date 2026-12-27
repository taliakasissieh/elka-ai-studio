"""Real packaged no-GPU technical export. No external routes, live provider or user image."""
from pathlib import Path
import sys,os,functools,http.server,threading,zipfile,json,io
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
def run(b,w,h,lang):
 p=b.new_page(viewport={'width':w,'height':h},has_touch=w<1180,is_mobile=w<1180);errors=[];external=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return original.call(this,t,...args)}""")
 def route(r):
  if r.request.url.startswith(URL) and '/api/' not in r.request.url and r.request.method in ('GET','HEAD'):return r.continue_()
  if r.request.url.startswith('blob:'+URL):return r.continue_()
  external.append(r.request.url);r.abort()
 p.route('**/*',route);p.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':p.locator('#lang').click()
 p.locator('[data-start=custom]').click();p.locator('#studio-library').click()
 for t in ['wall-cladding','floating-media']:
  if not p.locator('#catalog').is_visible():p.locator('#studio-library').click()
  p.locator('#catalog-category').select_option('all')
  p.locator(f'#catalog [data-add={t}]').click();p.locator('#quick-place').click()
 p.locator('#save').click();snap=p.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))");assert len(snap['project']['pieces'])==2
 if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):p.locator('#workspace-more-tools summary').click()
 checkbox=p.locator('#technical-include-mounted-schedule');assert not checkbox.is_checked()
 for include in [False,True]:
  checkbox.set_checked(include)
  expected=p.evaluate("""async({project,budget,include})=>Array.from((await import('./technical-package.mjs')).buildTechnicalPackage(project,budget,{includeMountedSchedule:include}).bytes)""",{'project':snap['project'],'budget':snap.get('budget'),'include':include})
  with p.expect_download(timeout=90000) as event:p.locator('#export-technical').click()
  data=Path(event.value.path()).read_bytes();assert data==bytes(expected)
  with zipfile.ZipFile(io.BytesIO(data)) as z:
   assert z.testzip() is None and ('mounted-feature-schedule.csv' in z.namelist())==include
   if include:
    report=json.loads(z.read('mounted-feature-schedule.json'));assert report['componentCount']==2 and report['panelCount']==25 and report['structuralApproval'] is False
    assert {m['type'] for run in report['runs'] for m in run['members']}=={'floating-media','wall-cladding'}
    assert {m['priceStatus'] for run in report['runs'] for m in run['members']}=={'excluded'}
    assert all(not x.endswith(('.png','.jpg','.webp')) for x in z.namelist())
 assert p.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snap
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors and not external,(errors,external)
 print(f'PASS {w}x{h} {lang}: actual editable wall cladding + floating cabinet, explicit opt-in local ZIP, exact canonical bytes/CRC, 25 panels and no user images; saved state unchanged',flush=True)
 p.close()
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-gpu','--disable-dev-shm-usage'])
  for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.getenv('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(b,w,h,l)
  b.close()
finally:server.shutdown();server.server_close()
