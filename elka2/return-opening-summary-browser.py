"""Actual ELKA text summary of measured return openings; no mic/audio/provider."""
from pathlib import Path
import os,sys,mimetypes
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1] if len(sys.argv)>1 else Path(__file__).parent).resolve()
URL='http://return-summary.local/'
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':900});errors=[];external=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script("""window.__voiceCalls=0;Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices:()=>[],speak(){window.__voiceCalls++;throw Error('unexpected speech')},cancel(){},addEventListener(){},removeEventListener(){}}});for(const k of ['SpeechRecognition','webkitSpeechRecognition'])Object.defineProperty(window,k,{configurable:true,value:class{constructor(){window.__voiceCalls++;throw Error('unexpected mic')}}});const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){return ['webgl','webgl2','experimental-webgl'].includes(kind)?null:g.call(this,kind,...args)};""")
 def route(r):
  u=r.request.url
  if not u.startswith(URL) or '/api/' in u or r.request.method!='GET':external.append(u);return r.abort()
  f=ROOT/(u[len(URL):].split('?')[0] or 'index.html')
  if not f.is_file():return r.fulfill(status=404,body='not found')
  return r.fulfill(content_type='text/javascript' if f.suffix in ('.js','.mjs') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream',body=f.read_bytes())
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded');page.locator('[data-start=custom]').first.click()
 page.evaluate("""async()=>{const {newProject,applyEdit}=await import('/model.mjs');const {createProjectShelf}=await import('/project-shelf.mjs');const p=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner:'south-east',w:1500,d:1400},features:[{id:'private-h',type:'window',wall:'notch-horizontal',offsetMm:100,widthMm:1000,sillMm:900,heightMm:1000},{id:'private-v',type:'door',wall:'notch-vertical',offsetMm:150,widthMm:850,sillMm:0,heightMm:2100}]}});createProjectShelf(localStorage).save({project:p});}""")
 if not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 page.on('dialog',lambda d:d.accept());page.locator('#load').click()
 caption=page.locator('#reader-summary-text');page.locator('#reader-summary-label').click()
 assert 'horizontal inner return: doors 0, windows 1; vertical inner return: doors 1, windows 0' in caption.inner_text()
 assert 'not structural or accessibility approval' in caption.inner_text()
 assert page.locator('#read-design').is_disabled()
 page.locator('#lang').click()
 assert 'الجدار الداخلي الأفقي للزاوية المستقطعة: الأبواب ٠، النوافذ ١؛ الجدار الداخلي العمودي للزاوية المستقطعة: الأبواب ١، النوافذ ٠' in caption.inner_text()
 assert 'اتجاه فتح الأبواب والخلوص الفعلي في الموقع' in caption.inner_text()
 assert page.evaluate('window.__voiceCalls')==0 and not errors and not external,(errors,external)
 print('PASS actual saved project return-opening EN/AR caption, no local voice fallback, zero speech/mic/provider/network, exact physical-site cautions.')
 b.close()
