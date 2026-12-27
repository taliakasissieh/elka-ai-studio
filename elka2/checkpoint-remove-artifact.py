"""Actual named local checkpoints, canonical restore as one Undo, no budget or history overwrite.
Optional packaged path, no GPU/provider.
"""
from pathlib import Path
import sys,mimetypes,json,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://revision-checkpoint.local/'
def run(browser,width,height,lang):
 page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1180,is_mobile=width<1180)
 errors=[];external=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl'||kind==='webgl2'||kind==='experimental-webgl')return null;return original.call(this,kind,...args)};""")
 def route(r):
  if not r.request.url.startswith(URL):external.append(r.request.url);r.abort();return
  rel=r.request.url[len(URL):].split('?')[0] or 'index.html'
  f=ROOT/rel
  if not f.is_file():r.fulfill(status=404,body='not found');return
  typ='text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
  r.fulfill(content_type=typ,body=f.read_bytes())
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 page.locator('[data-start=custom]').click()
 def history():
  if not page.locator('#workspace-left-history').is_visible():page.locator('#workspace-open-chat').click()
  page.locator('#workspace-left-history').click()
 def design():
  if not page.locator('#viewport').is_visible() and not page.locator('#plan').is_visible():page.locator('#workspace-tab-design').click()
 def saved():return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 def records():return page.evaluate("""()=>Object.keys(localStorage).filter(k=>k.startsWith('elka2.revision-checkpoints.v1.')).map(k=>JSON.parse(localStorage.getItem(k)))[0]?.records??[]""")
 history();assert page.locator('#checkpoint-save').is_disabled()
 page.locator('#save').click()
 design();page.locator('#studio-library').click();page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click()
 page.locator('#workspace-edit-selected').click();page.locator('#studio-budget').fill('7000');page.locator('#studio-budget-apply').click();page.locator('#workspace-return-design').click()
 page.locator('#save').click();original=saved()
 history()
 for i in range(12):
  page.locator('#checkpoint-name').fill('Milestone '+str(i));page.locator('#checkpoint-save').click();assert page.locator('#checkpoint-status').get_attribute('data-reason')=='SAVED'
 assert len(records())==12 and page.locator('#checkpoint-save').is_disabled()
 before=records();target=next(r for r in before if r['name']=='Milestone 0')
 button=page.locator('[data-checkpoint-remove="'+target['id']+'"]')
 assert button.bounding_box()['height']>=44
 status=page.locator('#checkpoint-status')
 page.once('dialog',lambda d:d.dismiss());button.click();assert status.get_attribute('data-reason')=='REMOVE_CANCELLED';assert records()==before
 # Simulated second tab changes observed checkpoint before the stale click.
 page.evaluate("""id=>{const k=Object.keys(localStorage).find(k=>k.startsWith('elka2.revision-checkpoints.v1.'));const v=JSON.parse(localStorage.getItem(k));v.records.find(r=>r.id===id).name='Changed milestone';localStorage.setItem(k,JSON.stringify(v))}""",target['id'])
 changed=records();button.click();assert status.get_attribute('data-reason')=='CHECKPOINT_CHANGED';assert records()==changed
 # Simulate denied storage write; actual confirmation still required.
 page.evaluate("""()=>{window.oldCheckpointSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(String(k).startsWith('elka2.revision-checkpoints.v1.'))throw Error('quota');return window.oldCheckpointSet.call(this,k,v)}}""")
 page.once('dialog',lambda d:d.accept());button.click();assert status.get_attribute('data-reason')=='REMOVE_WRITE_FAILED';assert records()==changed
 page.evaluate("()=>{Storage.prototype.setItem=window.oldCheckpointSet}")
 page.once('dialog',lambda d:d.accept());button.click();assert status.get_attribute('data-reason')=='REMOVED';assert records()==[r for r in changed if r['id']!=target['id']]
 assert page.locator('#checkpoint-name').is_enabled()
 page.locator('#checkpoint-name').fill('New approved milestone');page.locator('#checkpoint-save').click();assert status.get_attribute('data-reason')=='SAVED' and len(records())==12
 page.locator('#save').click();assert saved()==original
 page.locator('#home').click();page.locator('#resume-project').click();history()
 assert len(records())==12 and page.locator('[data-checkpoint-id]').count()==12 and page.locator('[data-checkpoint-remove="'+target['id']+'"]').count()==0
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.locator('#revision-checkpoints').scroll_into_view_if_needed()
 page.screenshot(path=f'/tmp/elka-v091-checkpoint-remove-{width}-{lang}.png')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: checkpoint quota12, cancel/stale/denied write, remove one, resave, canonical budget/history exact',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en')]):run(browser,w,h,l)
 browser.close()
