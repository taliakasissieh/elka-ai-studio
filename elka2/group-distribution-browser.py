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
 for t in ['chair','chair','chair','console']:
  if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
  page.locator(f'#catalog [data-add={t}]').click();page.locator('#quick-place').click()
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 current=save();a,b,c,d=current['project']['pieces']
 # Move unselected outside the distribution row first; exact positions through real inspector.
 def position(piece,x,z):
  page.locator('#piece-select').select_option(piece['id']);page.locator('#workspace-edit-selected').click()
  page.locator('#select-panel [data-field=x]').fill(str(x));page.locator('#select-panel [data-field=z]').fill(str(z));page.locator('#apply-piece').click()
  page.locator('#workspace-return-design').click()
 position(d,2500,2000);position(c,2001,0);position(b,800,0);position(a,0,0)
 before=save();assert [(x['x'],x['z']) for x in before['project']['pieces']]==[(0,0),(800,0),(2001,0),(2500,2000)]
 page.locator('#view-plan').click()
 group=page.locator('#plan-group-controls');group.locator('summary').click()
 for piece in [a,b,c,d]:group.locator('[data-piece-id="'+piece['id']+'"]').set_checked(piece['id'] in [a['id'],b['id'],c['id']])
 page.locator('#plan-group-distribution-axis').select_option('x');page.locator('#plan-group-distribution-preview').click()
 status=page.locator('#plan-group-distribution-status');assert status.get_attribute('data-valid')=='true'
 expected=page.evaluate("""async ({p,ids})=>{const m=await import('./group-distribution.mjs');return m.proposeGroupDistribution(p,ids,'x')}""",{'p':before['project'],'ids':[a['id'],b['id'],c['id']]})
 assert expected['valid'] and expected['changed'] and json.loads(status.get_attribute('data-gaps'))==[501,500]
 assert page.locator('#plan .plan-distribution-ghost').count()==3
 for move in expected['moves']:
  ghost=page.locator('#plan .plan-distribution-ghost[data-piece-id="'+move['id']+'"]')
  assert float(ghost.get_attribute('data-x'))==move['x'] and float(ghost.get_attribute('data-z'))==move['z']
 assert save()==before
 # Changing selected membership invalidates old preview.
 group.locator('[data-piece-id="'+d['id']+'"]').set_checked(True);assert page.locator('#plan-group-distribution-apply').is_disabled()
 group.locator('[data-piece-id="'+d['id']+'"]').set_checked(False)
 page.locator('#plan-group-distribution-axis').select_option('z');page.locator('#plan-group-distribution-preview').click()
 assert status.get_attribute('data-valid')=='false' and page.locator('#plan-group-distribution-apply').is_disabled() and save()==before
 page.locator('#plan-group-distribution-axis').select_option('x');page.locator('#plan-group-distribution-preview').click()
 page.locator('.plan-group-distribution').screenshot(path=f'/tmp/elka-v090-distribution-{width}-{lang}.png')
 page.locator('#plan').screenshot(path=f'/tmp/elka-v090-distribution-plan-{width}-{lang}.png')
 page.locator('#plan-group-distribution-apply').click();after=save()
 assert after['project']==expected['nextProject'] and after['history']==before['history']+[before['project']]
 assert after['project']['pieces'][0]==before['project']['pieces'][0] and after['project']['pieces'][2:]==before['project']['pieces'][2:]
 page.locator('#undo').click();assert save()['project']==before['project'];page.locator('#redo').click();assert save()==after
 if not group.evaluate('e=>e.open'):group.locator('summary').click()
 for piece in [a,b,c,d]:group.locator('[data-piece-id="'+piece['id']+'"]').set_checked(piece['id'] in [a['id'],b['id'],c['id']])
 page.locator('#plan-group-distribution-preview').click();assert page.locator('#plan-group-distribution-apply').is_disabled()
 # Other group modes invalidate distribution, old group movement remains functional.
 page.locator('#plan-group-dx').fill('100');page.locator('#plan-group-preview').click()
 assert page.locator('#plan .plan-distribution-ghost').count()==0 and page.locator('#plan .plan-group-ghost').count()==3
 page.locator('#plan-group-finish-preview').click();assert page.locator('#plan .plan-group-ghost').count()==0
 assert save()==after
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: exact 501/500 spacing, actual ghosts, invalid/stale/noop, anchored ends, one revision, other modes preserved',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
