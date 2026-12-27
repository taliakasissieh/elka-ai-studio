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
 page.locator('[data-start=custom]').click();page.locator('#studio-library').click();page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click()
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 before=save();p=before['project']['pieces'][0]
 page.locator('#workspace-edit-selected').click()
 panel=page.locator('#measured-copy-controls');panel.locator('summary').click()
 assert page.locator('#duplicate-piece').is_visible()
 page.locator('#measured-copy-direction').select_option('north');page.locator('#measured-copy-gap').fill('1000');page.locator('#measured-copy-preview').click()
 assert page.locator('#measured-copy-apply').is_disabled() and save()==before
 page.locator('#measured-copy-direction').select_option('east');page.locator('#measured-copy-gap').fill('125');page.locator('#measured-copy-preview').click()
 status=page.locator('#measured-copy-status');assert status.get_attribute('data-valid')=='true'
 assert status.get_attribute('data-copy-x')==str(p['x']+p['w']+125) and status.get_attribute('data-copy-z')==str(p['z'])
 proposal=panel.locator('.measured-copy-highlight');assert proposal.count()==1;cid=proposal.get_attribute('data-project-piece')
 assert panel.locator('.measured-copy-original').get_attribute('data-project-piece')==p['id']
 expected=page.evaluate("""async({p,id,cid})=>{const m=await import('./measured-copy.mjs');return m.proposeMeasuredCopy(p,id,cid,{direction:'east',gapMm:125})}""",{'p':before['project'],'id':p['id'],'cid':cid})
 assert float(status.get_attribute('data-price-delta'))==expected['deltaJOD']
 assert save()==before
 page.locator('#measured-copy-gap').fill('126');assert page.locator('#measured-copy-apply').is_disabled() and proposal.count()==0
 page.locator('#measured-copy-gap').fill('125');page.locator('#measured-copy-preview').click()
 cid=panel.locator('.measured-copy-highlight').get_attribute('data-project-piece')
 expected=page.evaluate("""async({p,id,cid})=>{const m=await import('./measured-copy.mjs');return m.proposeMeasuredCopy(p,id,cid,{direction:'east',gapMm:125})}""",{'p':before['project'],'id':p['id'],'cid':cid})
 panel.screenshot(path=f'/tmp/elka-v089-measured-copy-{width}-{lang}.png')
 page.locator('#measured-copy-apply').click();after=save()
 assert after['project']==expected['nextProject'] and len(after['history'])==len(before['history'])+1 and after['history'][-1]==before['project']
 assert page.locator('#piece-select').input_value()==cid
 page.locator('#undo').click();assert save()['project']==before['project']
 page.locator('#redo').click();assert save()==after
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: exact measured clone, actual mini-plan price, invalid/stale refusal, one revision, selected copy, Undo/Redo',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
