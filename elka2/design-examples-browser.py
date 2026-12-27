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
 # Open a real curated synthetic project through the existing local importer.
 packet=page.evaluate("""async()=>{const {planOptions}=await import('./planner.mjs');const q=planOptions({kind:'living',w:5000,d:4200,h:2700,style:'luxury'}).find(v=>v.id==='media');return {format:'ELKA-2.0-concept-v1',manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',project:{...q.project,name:'Private synthetic example name'},budgetJOD:7000}}""")
 page.locator('#nav-projects').click();page.once('dialog',lambda d:d.accept());page.locator('#import-concept-file').set_input_files({'name':'synthetic-living.json','mimeType':'application/json','buffer':json.dumps(packet).encode()})
 studio=page.locator('#studio');studio.wait_for(state='visible')
 def save():page.locator('#save').click();return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 before=save();assert len(before['project']['pieces'])==9
 storage=page.evaluate("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))")
 def brief():
  if width<1180:page.locator('#workspace-tab-chat').click()
  page.locator('#workspace-left-brief').click()
  section=page.locator('#design-examples')
  if not section.evaluate('e=>e.open'):section.locator('summary').click()
  return section
 section=brief();assert section.is_visible() and '5000 × 4200 × 2700' in page.locator('#design-examples-context').inner_text()
 add=page.locator('#design-example-add');confirm=page.locator('#design-example-confirm')
 assert add.is_disabled() and page.locator('#design-examples-download').is_disabled() and page.locator('#design-examples-import').is_disabled()
 generic='Framed media lounge study' if lang=='en' else 'دراسة غرفة معيشة'
 reason='Balance the media wall with open circulation and a generous sofa group.' if lang=='en' else 'وازن جدار التلفاز مع ممر مفتوح ومجموعة جلوس مريحة.'
 page.locator('#design-example-title').fill(generic);page.locator('#design-example-style').select_option('luxury');page.locator('#design-example-source').select_option('manual-study')
 page.locator('#design-example-intent').fill('Keep measured circulation clear.' if lang=='en' else 'حافظ على مسار حركة واضح.')
 page.locator('#design-example-reason').fill(reason);page.locator('#design-example-lessons').fill('Avoid crowding the passage.' if lang=='en' else 'تجنب ازدحام الممر.')
 page.locator('#design-example-corrections').fill('Review shelf access and finish samples.' if lang=='en' else 'راجع الوصول إلى الأرفف وعينات الخامات.')
 assert add.is_disabled()
 confirm.check();assert add.is_enabled()
 page.locator('#design-example-corrections').fill('Review shelf access and physical finish samples.' if lang=='en' else 'راجع الوصول إلى الأرفف وعينات الخامات الفعلية.')
 assert not confirm.is_checked() and add.is_disabled()
 confirm.check();section.screenshot(path=f'/tmp/elka-offline-example-form-{width}-{lang}.png');add.click()
 cards=page.locator('#design-examples-list [data-design-example-index]');assert cards.count()==1
 assert cards.first.locator('[data-review-status]').get_attribute('data-review-status')=='requires-management-review'
 assert cards.first.locator('h4').inner_text()==generic
 cards.first.locator('details summary').click();assert reason in cards.first.inner_text()
 assert page.evaluate("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))")==storage
 assert page.locator('#design-examples-download').is_disabled()
 page.locator('#design-examples-export-confirm').check()
 with page.expect_download() as downloaded:page.locator('#design-examples-download').click()
 raw=Path(downloaded.value.path()).read_bytes();out=json.loads(raw);assert len(out)==1
 example=out[0];assert example['title']==generic and example['schema']=='elka-design-example/1' and example['reviewStatus']=='requires-management-review'
 assert example['project']['id']=='example-project' and example['project']['name']=='ELKA living example'
 assert 'Private synthetic example name' not in raw.decode() and before['project']['id'] not in raw.decode()
 assert all(x['id']=='example-component-'+str(i+1) for i,x in enumerate(example['project']['pieces']))
 assert [{k:v for k,v in p.items() if k!='id'} for p in example['project']['pieces']]==[{k:v for k,v in p.items() if k!='id'} for p in before['project']['pieces']]
 assert example['estimateReference']['provisional'] is True and example['estimateReference']['total']==page.evaluate("async p=>(await import('./model.mjs')).estimate(p).total",before['project'])
 assert example['bomReference']['nativeImportVerified'] is False
 assert page.evaluate("async t=>(await import('./design-examples.mjs')).importDesignExamples(t).length",raw.decode())==1
 assert page.locator('#design-examples-download').is_disabled()
 # Obvious synthetic contact pattern is refused by the model even after the
 # user checks the privacy box; no private test data enters the review list.
 page.locator('#design-example-reason').fill('Contact example@example.invalid')
 confirm.check();add.click();assert cards.count()==1 and page.locator('#design-examples-status').get_attribute('data-error')=='true'
 page.locator('#design-example-reason').fill('')
 file=page.locator('#design-examples-import');ic=page.locator('#design-examples-import-confirm')
 def import_packet(raw):
  ic.check();assert file.is_enabled();file.set_input_files({'name':'review.json','mimeType':'application/json','buffer':raw})
  page.wait_for_function("document.querySelector('#design-examples-import').disabled && !document.querySelector('#design-examples-import-confirm').checked")
  page.wait_for_timeout(150)
 import_packet(b'not JSON');assert cards.count()==1 and page.locator('#design-examples-status').get_attribute('data-error')=='true'
 if width>=1180:
  import_packet(b' '*2000001);assert cards.count()==1 and page.locator('#design-examples-status').get_attribute('data-error')=='true'
 tampered=json.loads(raw);tampered[0]['reviewStatus']='approved';import_packet(json.dumps(tampered).encode());assert cards.count()==1 and page.locator('#design-examples-status').get_attribute('data-error')=='true'
 imported=json.loads(raw);imported[0]['estimateReference']['total']=-999;import_packet(json.dumps(imported).encode());assert cards.count()==1 and page.locator('#design-examples-status').get_attribute('data-error')=='true'
 import_packet(raw);assert cards.count()==2 and page.locator('#design-examples-status').get_attribute('data-error')=='false'
 page.locator('[data-design-example-remove="1"]').click();assert cards.count()==1
 page.locator('#design-examples-list').screenshot(path=f'/tmp/elka-offline-example-review-{width}-{lang}.png')
 assert page.evaluate("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))")==storage
 assert save()==before
 # Actual edit changes geometry/revision, invalidates the draft confirmation,
 # while explicitly collected examples remain untouched.
 page.locator('#design-example-reason').fill(reason);confirm.check();assert add.is_enabled()
 page.locator('#workspace-brief-design').click();page.locator('#view-plan').click()
 first=before['project']['pieces'][0];page.locator('#plan [data-piece="'+first['id']+'"]').click();page.locator('#workspace-edit-selected').click()
 finish=page.locator('#select-panel [data-field=finish]');new='sage' if finish.input_value()!='sage' else 'oak';finish.select_option(new);page.locator('#apply-piece').click()
 section=brief();assert not confirm.is_checked() and add.is_disabled() and cards.count()==1
 edits=save();assert edits['history']==before['history']+[before['project']]
 # Refresh/reopen the saved actual design; example memory must not persist.
 page.reload(wait_until='domcontentloaded');page.locator('#nav-projects').click();page.locator('[data-open-saved='+json.dumps(before['project']['id'])+']').click()
 section=brief();assert cards.count()==0 and page.locator('#design-examples-download').is_disabled()
 assert save()==edits
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: curated editable geometry, privacy confirms, exact local JSON, rejected tampering/no replacement, session-only, no project mutation',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
