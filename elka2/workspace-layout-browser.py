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
 # Open the actual curated living-room model via the real local import action.
 packet=page.evaluate("""async()=>{const {planOptions}=await import('./planner.mjs');const q=planOptions({kind:'living',w:5000,d:4200,h:2700,style:'luxury'}).find(v=>v.id==='media');return {format:'ELKA-2.0-concept-v1',manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',project:q.project,budgetJOD:null}}""")
 page.locator('#nav-projects').click();page.once('dialog',lambda d:d.accept());page.locator('#import-concept-file').set_input_files({'name':'living-design-synthetic.json','mimeType':'application/json','buffer':json.dumps(packet).encode()})
 studio=page.locator('#studio');studio.wait_for(state='visible')
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 before=save();assert before['project']['pieces']==packet['project']['pieces'] and len(before['project']['pieces'])==9
 plan=page.locator('#plan');canvas=page.locator('#viewport');view=page.locator('.viewport-wrap')
 page.evaluate("()=>{window.__actualCanvas=document.querySelector('#viewport');window.__actualPlan=document.querySelector('#plan')}")
 def layout(key):return page.locator('button[data-workspace-layout="'+key+'"]')
 def same_nodes():assert page.evaluate("window.__actualCanvas===document.querySelector('#viewport')&&window.__actualPlan===document.querySelector('#plan')")
 assert page.locator('#workspace-render-actions').evaluate("e=>e.previousElementSibling.id==='quick-place'")
 assert page.locator('#view-controls-mount').evaluate("e=>e.previousElementSibling.id==='workspace-render-actions'")
 assert studio.get_attribute('data-workspace-layout')=='studio' and layout('studio').get_attribute('aria-pressed')=='true'
 page.locator('#view-plan').click();box=view.bounding_box();assert page.locator('.workspace-heading').bounding_box()['height']<160 if width>=1180 else True
 page.evaluate('window.scrollTo(0,0)');page.screenshot(path=f'/tmp/elka-offline-studio-{width}-{lang}.png')
 if width>=1180:
  assert page.locator('#workspace-chat').is_visible() and page.locator('#workspace-details').is_visible()
  layout('consultation').click();assert page.locator('#workspace-chat').is_visible() and not page.locator('#workspace-details').is_visible()
  assert view.bounding_box()['width']>box['width']*1.15
  layout('details').click();assert not page.locator('#workspace-chat').is_visible() and page.locator('#workspace-details').is_visible()
  layout('focus').click();assert not page.locator('#workspace-chat').is_visible() and not page.locator('#workspace-details').is_visible()
  focused=view.bounding_box();assert focused['width']>box['width']*1.45 and focused['height']>box['height']
 else:
  assert not layout('consultation').is_visible() and not layout('details').is_visible()
  layout('focus').click();assert view.bounding_box()['height']>box['height']*1.12
  assert page.locator('#workspace-tab-chat').is_visible() and page.locator('#workspace-tab-details').is_visible()
 assert layout('focus').get_attribute('aria-pressed')=='true'
 same_nodes();page.wait_for_timeout(100);page.screenshot(path=f'/tmp/elka-offline-studio-focus-{width}-{lang}.png')
 page.locator('#view-3d').click();same_nodes();page.locator('#camera-front').click();assert canvas.get_attribute('data-camera-mode')=='front'
 layout('studio').click();assert canvas.get_attribute('data-camera-mode')=='front'
 same_nodes();layout('focus').click();assert canvas.get_attribute('data-camera-mode')=='front'
 # Existing actual tools reveal the pane where they operate, and no model
 # or camera state is replaced when the panes are collapsed.
 page.locator('#studio-library').click();assert page.locator('#workspace-library').is_visible()
 if width>=1180:assert studio.get_attribute('data-workspace-layout')=='consultation'
 else:assert studio.get_attribute('data-workspace-layout')=='studio'
 page.locator('#studio-estimate-link').click();assert page.locator('#workspace-details').is_visible() and page.locator('#estimate').is_visible()
 if width>=1180:assert studio.get_attribute('data-workspace-layout')=='details'
 page.locator('#workspace-return-design').click();page.locator('#view-plan').click()
 first=before['project']['pieces'][0];glyph=page.locator('#plan [data-piece="'+first['id']+'"]')
 glyph.click();layout('focus').click();page.locator('#workspace-edit-selected').click()
 assert page.locator('#select-panel form').is_visible()
 assert page.locator('#select-panel [data-field=finish]').is_visible()
 if width>=1180:assert studio.get_attribute('data-workspace-layout')=='details'
 assert save()==before
 current=page.locator('#select-panel [data-field=finish]').input_value();new='sage' if current!='sage' else 'oak'
 page.locator('#select-panel [data-field=finish]').select_option(new);page.locator('#apply-piece').click();after=save()
 assert len(after['history'])==len(before['history'])+1 and after['project']['pieces'][0]['finish']==new
 page.locator('#workspace-return-design').click();page.locator('#undo').click();assert save()['project']==before['project'];page.locator('#redo').click();assert save()==after
 same_nodes()
 # All old manual tools remain real and reachable as layout is changed.
 page.locator('#view-plan').click();assert page.locator('#plan-camera-controls').is_visible() and page.locator('#plan-reference-controls').is_visible()
 assert page.locator('#plan-group-controls').is_visible()
 page.locator('#view-3d').click();assert page.locator('#render-current-room').is_visible()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: actual curated living project, pane/focus dimensions, same canvas/preset, auto-reveal library/details, unchanged local project and real edit/UndoRedo',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en'),(1180,820,'ar')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1180,820,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
