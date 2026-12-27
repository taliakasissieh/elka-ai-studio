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
 for t in ['chair','chair','console']:
  if not page.locator('#catalog').is_visible():page.locator('#studio-library').click()
  page.locator(f'#catalog [data-add={t}]').click();page.locator('#quick-place').click()
 def save():
  page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 before=save();a,b,c=before['project']['pieces']
 page.locator('#view-plan').click()
 group=page.locator('#plan-group-controls');group.locator('summary').click()
 group.locator('[data-piece-id="'+c['id']+'"]').wait_for()
 page.locator('#plan-group-clear-members').click()
 assert group.locator('input:checked').count()==0
 toggle=page.locator('#plan-group-pick-toggle');toggle.click()
 assert page.locator('#plan-group-pick-banner').is_visible() and toggle.get_attribute('aria-pressed')=='true'
 def glyph(p):return page.locator('#plan [data-piece="'+p['id']+'"]')
 glyph(a).click();assert glyph(a).get_attribute('aria-pressed')=='true'
 glyph(b).focus();page.keyboard.press('Enter');assert glyph(b).get_attribute('aria-pressed')=='true'
 assert group.locator('input:checked').count()==2
 assert page.locator('#plan .plan-group-member').count()==2
 # The primary single piece remains c; pick only changes transient membership.
 assert page.locator('#piece-select').input_value()==c['id']
 page.locator('#plan').screenshot(path=f'/tmp/elka-v097-group-pick-{width}-{lang}.png')
 swatch=page.locator('[data-group-finish-swatch=white]');swatch.click();assert page.locator('#plan-group-finish').input_value()=='white' and swatch.get_attribute('aria-pressed')=='true'
 page.locator('#plan-group-finish-preview').click();status=page.locator('#plan-group-finish-status')
 expected=page.evaluate("""async ({p,ids})=>{const m=await import('./batch-finish.mjs');return m.proposeBatchFinish(p,ids,'white')}""",{'p':before['project'],'ids':[a['id'],b['id']]})
 assert expected['valid'] and expected['changed']
 assert page.locator('#plan-group-finish-changes li').count()==2
 for attr,key in [('data-before-jod','beforeJOD'),('data-after-jod','afterJOD'),('data-price-delta','deltaJOD')]:assert float(status.get_attribute(attr))==expected[key]
 assert save()==before
 glyph(c).click();assert page.locator('#plan-group-finish-apply').is_disabled() and group.locator('input:checked').count()==3
 glyph(c).click();assert group.locator('input:checked').count()==2
 page.locator('#plan-group-finish-preview').click();page.locator('[data-group-finish-swatch=sage]').click();assert page.locator('#plan-group-finish-apply').is_disabled()
 swatch.click();page.locator('#plan-group-finish-preview').click()
 page.locator('.plan-group-finish').screenshot(path=f'/tmp/elka-v097-group-material-{width}-{lang}.png')
 page.locator('#plan-group-pick-exit').click();assert not page.locator('#plan-group-pick-banner').is_visible() and toggle.get_attribute('aria-pressed')=='false'
 assert group.locator('input:checked').count()==2 and page.locator('#plan-group-finish-apply').is_enabled()
 page.locator('#plan-group-finish-apply').click();after=save()
 assert after['project']==expected['nextProject'] and after['history']==before['history']+[before['project']] and after['project']['pieces'][2]==c
 page.locator('#undo').click();assert save()['project']==before['project'];page.locator('#redo').click();assert save()==after
 # Explicit mode exit on camera change; ordinary selection remains single.
 if not group.evaluate('e=>e.open'):group.locator('summary').click()
 toggle.click();assert page.locator('#plan-group-pick-banner').is_visible()
 page.locator('#view-3d').click();assert not page.locator('#plan-group-pick-banner').is_visible()
 page.locator('#view-plan').click();assert toggle.get_attribute('aria-pressed')=='false'
 glyph(a).click();assert page.locator('#piece-select').input_value()==a['id'] and glyph(a).get_attribute('aria-pressed')=='true'
 assert save()==after
 if width>=1180:
  # A detached synthetic measured project is opened through the real JSON importer.
  packet=page.evaluate("""async()=>{const {newProject,applyEdit}=await import('./model.mjs');let p=newProject('custom');for(let i=0;i<21;i++)p=applyEdit(p,{op:'add',piece:{id:'cap-'+i,type:'chair',x:100+(i%7)*650,z:100+Math.floor(i/7)*700,w:500,d:550,h:840,finish:'oak',rotation:0}});return {format:'ELKA-2.0-concept-v1',manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',project:p,budgetJOD:null}}""")
  page.locator('#nav-projects').click();page.once('dialog',lambda d:d.accept());page.locator('#import-concept-file').set_input_files({'name':'synthetic-group-limit.json','mimeType':'application/json','buffer':json.dumps(packet).encode()})
  page.locator('#studio').wait_for(state='visible');page.locator('#view-plan').click();cap=save();assert len(cap['project']['pieces'])==21
  group.locator('summary').click();toggle.click()
  for x in cap['project']['pieces'][:20]:glyph(x).click()
  assert group.locator('input:checked').count()==20
  last=cap['project']['pieces'][20];assert group.locator('[data-piece-id="'+last['id']+'"]').is_disabled()
  glyph(last).click();assert group.locator('input:checked').count()==20 and glyph(last).get_attribute('aria-pressed')=='false'
  glyph(cap['project']['pieces'][0]).click();glyph(last).click()
  assert group.locator('input:checked').count()==20 and glyph(last).get_attribute('aria-pressed')=='true'
  assert save()==cap
  page.locator('#plan-group-pick-exit').click()
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: direct group touch/keyboard, swatch canonical preview/price, membership and swatch stale, one edit UndoRedo, exit and ordinary selection',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
