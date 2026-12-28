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
 page.locator('[data-start=custom]').click();page.locator('#workspace-open-chat').click()
 card=page.locator('#local-dictation');card.locator('summary').click()
 assert page.evaluate('window.__dict.starts')==0
 assert page.locator('.designer-request').is_disabled() and page.locator('.designer-prompt').is_enabled()
 page.locator('#dictation-check').click()
 if os.environ.get('ELKA_DICTATION_UNSUPPORTED')=='1':
  assert card.get_attribute('data-dictation-state')=='unsupported';assert page.locator('#dictation-start').is_disabled()
  page.locator('#dictation-transcript').fill('Typed fallback');page.locator('#dictation-use').click()
  assert page.locator('.designer-prompt').input_value()=='Typed fallback' and page.locator('.designer-request').is_disabled()
  assert page.evaluate('window.__dict.starts')==0 and not errors and not external
  print(f'PASS {width}×{height} {lang}: unsupported fail closed, typed fallback, request disabled',flush=True);page.close();return
 page.wait_for_function("document.querySelector('#local-dictation').dataset.dictationState==='ready'")
 assert page.evaluate('window.__dict.options')=={'langs':['ar-JO' if lang=='ar' else 'en-US'],'processLocally':True}
 assert page.evaluate('window.__dict.starts')==0
 page.locator('#dictation-start').click()
 assert card.get_attribute('data-dictation-state')=='listening'
 assert page.evaluate('window.__dict.last.processLocally')==True
 page.evaluate("""()=>{const result=[{transcript:'Local design draft'}];result.isFinal=true;window.__dict.last.onresult({results:[result]})}""")
 assert page.locator('#dictation-transcript').input_value()=='Local design draft'
 # Dictation language is independent of interface language and appends
 # exactly one final phrase to the editable draft, never submits it.
 page.locator('#dictation-language').select_option('en' if lang=='ar' else 'ar')
 assert page.locator('#dictation-transcript').input_value()=='Local design draft'
 assert page.locator('#dictation-start').is_disabled()
 page.locator('#dictation-check').click();page.wait_for_function("document.querySelector('#local-dictation').dataset.dictationState==='ready'")
 assert page.evaluate('window.__dict.options')=={'langs':['en-US' if lang=='ar' else 'ar-JO'],'processLocally':True}
 page.locator('#dictation-start').click()
 page.evaluate("""()=>{const r=[{transcript:'مع رفوف'}];r.isFinal=true;const callback=window.__dict.last.onresult;callback({results:[r]});callback({results:[r]})}""")
 assert page.locator('#dictation-transcript').input_value()=='Local design draft مع رفوف'
 assert page.locator('.designer-prompt').input_value()=='' and page.locator('.designer-request').is_disabled()
 page.locator('#dictation-language').select_option('auto')
 page.locator('#dictation-transcript').fill('Edited local draft')
 page.locator('#dictation-use').click()
 assert page.locator('.designer-prompt').input_value()=='Edited local draft' and page.locator('.designer-request').is_disabled()
 page.locator('#dictation-check').click();page.wait_for_function("document.querySelector('#local-dictation').dataset.dictationState==='ready'");page.locator('#dictation-start').click()
 page.locator('#dictation-stop').click();assert card.get_attribute('data-dictation-state')=='idle'
 assert page.evaluate('window.__dict.last.onresult===null')
 page.locator('#dictation-check').click();page.wait_for_function("document.querySelector('#local-dictation').dataset.dictationState==='ready'");page.locator('#dictation-start').click()
 page.locator('#workspace-tab-design').click();assert page.evaluate('window.__dict.last.onresult===null')
 page.locator('#workspace-open-chat').click()
 assert page.locator('#dictation-transcript').input_value()==''
 page.locator('#dictation-transcript').fill('manual text');page.locator('#dictation-discard').click();assert page.locator('#dictation-transcript').input_value()==''
 page.screenshot(path=f'/tmp/elka-v067-dictation-{width}-{lang}.png')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: mock local only, explicit check/start/transcript edit/use/stop, pane abort, remote AI disabled',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
