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
 page.locator('#room-footprint summary').click();page.locator('#footprint-shape').select_option('notch');page.locator('#footprint-corner').select_option('north-west')
 page.locator('#footprint-w').fill('1300');page.locator('#footprint-d').fill('1200');page.locator('#footprint-apply').click()
 page.locator('#room-features summary').click()
 page.locator('#feature-type').select_option('window');page.locator('#feature-wall').select_option('notch-vertical')
 page.locator('#feature-offset').fill('200');page.locator('#feature-width').fill('600');page.locator('#feature-sill').fill('800');page.locator('#feature-height').fill('1100');page.locator('#feature-apply').click()
 page.locator('#studio-library').click();page.locator('#catalog [data-add=wardrobe]').click();page.locator('#quick-place').click();page.locator('#save').click()
 snapshot=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))");piece=snapshot['project']['pieces'][0]
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 page.locator('#drawing-package-open').click();dialog=page.locator('#drawing-package-dialog');assert dialog.is_visible()
 assert not page.locator('#drawing-package-include-selected').is_checked()
 for include in [False,True]:
  page.locator('#drawing-package-include-selected').set_checked(include)
  page.locator('#drawing-package-include-site-survey').set_checked(include)
  expected=page.evaluate("""async({project,lang,id,include})=>{const {buildDrawingPackage}=await import('./drawing-package.mjs');return Array.from(buildDrawingPackage(project,{lang,componentIds:include?[id]:[],includeSiteSurvey:include}).bytes)}""",{'project':snapshot['project'],'lang':lang,'id':piece['id'],'include':include})
  with page.expect_download(timeout=90000) as event:page.locator('#drawing-package-download').click()
  file=event.value;assert file.suggested_filename==f'elka-drawing-review-{lang}.zip'
  data=Path(file.path()).read_bytes();assert data==bytes(expected)
  (PROOF/f'drawings-{width}-{lang}-{int(include)}.zip').write_bytes(data)
  with zipfile.ZipFile(io.BytesIO(data)) as z:
   assert z.testzip() is None
   names=z.namelist();assert sum(x.endswith('.svg') for x in names)==(8 if include else 5),names
   assert any(x.endswith('.json') for x in names)
   assert ('site-survey.svg' in names)==include
   if include:
    survey=json.loads(z.read('site-survey.json'));assert len(survey['wallRuns'])==6 and not survey['structuralApproval'];assert 'site-survey.csv' in names
    run=next(r for r in survey['wallRuns'] if r['id']=='notch-vertical');f=run['openings'][0];assert (f['startFromRunMm'],f['endToRunMm'],f['headMm'],f['apertureAreaMm2'])==(200,400,1900,660000)
    assert b'PRELIMINARY_NOT_FOR_PRODUCTION' in z.read('site-survey.csv')
  assert page.locator('#drawing-package-status').get_attribute('data-error')=='false'
 page.screenshot(path=str(PROOF/f'drawing-package-{width}-{lang}.png'))
 page.locator('#drawing-package-close').click();assert not dialog.is_visible()
 assert page.locator('#drawing-package-open').evaluate('e=>e===document.activeElement')
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==snapshot
 # Original technical ZIP remains a separate actual action.
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 with page.expect_download() as event:page.locator('#export-technical').click()
 with zipfile.ZipFile(event.value.path()) as z:assert z.testzip() is None and 'project.json' in z.namelist() and 'site-survey.csv' not in z.namelist()
 page.locator('#technical-include-site-survey').check()
 with page.expect_download() as event:page.locator('#export-technical').click()
 with zipfile.ZipFile(event.value.path()) as z:
  assert z.testzip() is None and 'site-survey.csv' in z.namelist() and 'site-survey.json' in z.namelist()
  assert json.loads(z.read('site-survey.json'))['wallRuns']==survey['wallRuns']
 page.locator('#technical-include-site-survey').uncheck()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: explicit optional site survey + selected drawings, exact ZIP bytes and CRC, old Technical ZIP retained, unchanged model',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
