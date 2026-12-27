"""Actual local Heritage History: canonical edit/undo/redo, measured snapshot and priced deltas.
No provider or GPU needed. Optional static package path and Chromium executable.
"""
from pathlib import Path
import sys,mimetypes,json,os,functools,http.server,threading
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
 page.add_init_script("""window.__dict={checks:0,starts:0,aborts:0,last:null};class Mock{static async available(o){window.__dict.checks++;window.__dict.options=o;return 'available'}start(){window.__dict.starts++;window.__dict.last=this;this.onstart?.()}abort(){window.__dict.aborts++}};Mock.prototype.processLocally=false;Object.defineProperty(window,'SpeechRecognition',{value:Mock,configurable:true});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true});""")
 if os.environ.get('ELKA_DICTATION_UNSUPPORTED')=='1':page.add_init_script("Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true});")
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 page.locator('[data-start=custom]').first.click()
 page.evaluate("""async()=>{const {newProject,applyEdit}=await import('/model.mjs');const {createProjectShelf}=await import('/project-shelf.mjs');let p=applyEdit(newProject('custom'),{op:'add',piece:{type:'chair',id:'browser-fixture-chair',x:1000,z:1000,w:500,d:550,rotation:0}});p=applyEdit(p,{op:'room',patch:{features:[{id:'fixed-opening',type:'window',wall:'north',offsetMm:3000,widthMm:700,sillMm:900,heightMm:1000}],utilities:[{id:'fixed-service',type:'electrical',wall:'north',offsetMm:2000,heightMm:500}]}});createProjectShelf(localStorage).save({project:p});}""")
 if not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 page.on('dialog',lambda d:d.accept());page.locator('#load').click()
 page.locator('#view-plan').click()
 choices=page.locator('#piece-select option').evaluate_all('(els)=>els.filter(e=>e.value).map(e=>e.value)')
 page.locator('#save').click()
 before=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1')).project")
 original=before['room']['w'];assert original==5000;target=5200
 page.locator('#workspace-open-chat').click()
 card=page.locator('#local-dictation');card.locator('summary').click()
 page.locator('#dictation-check').click();page.wait_for_function("document.querySelector('#local-dictation').dataset.dictationState==='ready'")
 assert page.evaluate('__dict.starts')==0
 page.locator('#dictation-start').click()
 command='غيّر عرض الغرفة إلى ٥٢٠ سم' if lang=='ar' else 'Set room width to 5200 mm'
 page.evaluate("(text)=>{const r=[{transcript:text}];r.isFinal=true;__dict.last.onresult({results:[r]})}",command)
 page.locator('#dictation-use').click();assert page.locator('.designer-prompt').input_value()==command
 assert page.locator('.local-finish-review').is_hidden()
 page.locator('.designer-request').click();assert page.locator('.local-finish-review').is_visible()
 assert ('ليس ذكاءً اصطناعياً' if lang=='ar' else 'NOT AI') in page.locator('.local-finish-review h4').inner_text()
 assert page.locator('.local-rotation-preview svg').is_visible()
 assert page.locator('.local-rotation-preview .centered-rotation-old').get_attribute('width')=='5000'
 assert page.locator('.local-rotation-preview [data-project-piece] rect').first.get_attribute('x')=='1000'
 assert page.locator('.local-rotation-preview .centered-rotation-center').count()==0
 page.locator('#save').click();assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1')).project")==before
 page.locator('.local-finish-apply').click();page.locator('#save').click()
 after=page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1')).project")
 assert after['room']['w']==target and after['room']['d']==before['room']['d'] and after['room']['h']==before['room']['h']
 assert after['pieces']==before['pieces'] and after['room']['features']==before['room']['features'] and after['room']['utilities']==before['room']['utilities']
 page.locator('#undo').click();page.locator('#save').click();assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1')).project")==before
 assert not errors and not external,(errors,external)
 print(f'PASS {width}×{height} {lang}: local mock dictation → detached manual review → explicit one measured room resize → actual Undo, no provider',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for l in ['en','ar']:run(browser,1440,900,l)
 browser.close()
