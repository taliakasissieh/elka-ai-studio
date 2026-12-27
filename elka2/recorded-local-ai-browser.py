"""Verify a recorded genuine local-model example opens as exact editable copies; zero online AI."""
from pathlib import Path
import json,os,sys,functools,http.server,threading
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
proof=Path(os.environ.get('ELKA_RECORDED_PROOF','/tmp/elka-v1-release-proof'));proof.mkdir(exist_ok=True,parents=True)
with sync_playwright() as p:
 name=os.environ.get('ELKA_BROWSER','chromium')
 browser=p.webkit.launch() if name=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--no-sandbox'])
 for w,h,lang in ([(393,852,'en'),(1440,900,'en')] if name=='chromium' else [(820,1180,'ar')]):
  context=browser.new_context(viewport={'width':w,'height':h},has_touch=w<1000,accept_downloads=True)
  page=context.new_page();errors=[];external=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url.startswith(url) and '/api/' not in r.request.url and r.request.method in ('GET','HEAD'):return r.continue_()
   external.append(r.request.url);r.abort()
  context.route('**/*',route)
  page.goto(url,wait_until='domcontentloaded')
  if lang=='ar':page.locator('#lang').click()
  page.locator('#nav-discover').wait_for(state='visible');assert page.locator('.atelier-release').inner_text()
  page.screenshot(path=str(proof/f'ELKA-0.102-home-{name}-{w}-{lang}.png'))
  # Home V1 design retains action and disclosure; actual recorded demonstration is separate.
  section=page.locator('#recorded-local-ai');section.wait_for(state='visible')
  assert section.locator('[data-recorded-ai-turn]').count()==2
  assert 'Qwen3-4B' in section.inner_text()
  assert ('not a live AI chat' in section.inner_text() if lang=='en' else 'ليس محادثة ذكاء اصطناعي مباشرة' in section.inner_text())
  section.locator('header').evaluate("e=>e.scrollIntoView({block:'start'})")
  page.screenshot(path=str(proof/f'ELKA-0.102-recorded-{name}-{w}-{lang}.png'))
  evidence=page.evaluate("async()=>{const d=(await import('./recorded-local-ai-data.mjs')).recordedLocalAIData;return d.turns;}")
  def open_turn(i):
   page.locator('[data-recorded-ai-turn="'+str(i)+'"]').click()
   page.locator('#studio').wait_for(state='visible')
   page.locator('#save').click()
   return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
  initial=open_turn(0)
  assert initial['project']['pieces']==evidence[0]['project']['pieces'] and initial['project']['room']==evidence[0]['project']['room']
  assert initial['project']['id']!=evidence[0]['project']['id']
  assert '5,332' in page.locator('#studio-estimate-total').inner_text() or lang=='ar'
  if w>=1180:
   page.locator('#view-3d').click();page.evaluate('window.scrollTo(0,0)');page.screenshot(path=str(proof/'ELKA-0.102-actual-recorded-kitchen.png'))
  page.locator('#home').click()
  follow=open_turn(1)
  assert follow['project']['pieces']==evidence[1]['project']['pieces'] and follow['project']['room']==evidence[1]['project']['room']
  assert follow['project']['id']!=initial['project']['id']
  changes=[(a,b) for a,b in zip(initial['project']['pieces'],follow['project']['pieces']) if a!=b]
  assert len(changes)==1 and changes[0][0]['type']=='island' and changes[0][0]['finish']=='walnut' and changes[0][1]['finish']=='oak'
  assert {**changes[0][0],'finish':'oak'}==changes[0][1]
  assert '5,220' in page.locator('#studio-estimate-total').inner_text() or lang=='ar'
  if w>=1180:
   page.locator('#view-3d').click();page.evaluate('window.scrollTo(0,0)');page.screenshot(path=str(proof/'ELKA-0.102-actual-recorded-followup.png'))
  assert not errors,errors;assert not external,external
  print(f'PASS {name} {w}×{h} {lang}: recorded real local model initial and follow-up opened as independent validated editable copies, exact component/room continuity, no online requests.',flush=True)
  context.close()
 browser.close()
server.shutdown()
