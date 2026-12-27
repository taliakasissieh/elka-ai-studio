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
 assert not records()
 page.locator('#save').click();initial=saved();assert initial['project']['pieces']==[]
 design();page.locator('#studio-library').click();page.locator('#catalog [data-add=chair]').click();page.locator('#quick-place').click()
 piece_id=page.locator('#piece-select').input_value()
 page.locator('#workspace-edit-selected').click();page.locator('#studio-budget').fill('7000');page.locator('#studio-budget-apply').click();page.locator('#workspace-return-design').click()
 history();assert page.locator('#checkpoint-name').is_enabled()
 page.locator('#checkpoint-name').fill('Oak milestone' if lang=='en' else 'مرحلة السنديان')
 page.locator('#checkpoint-save').click()
 status=page.locator('#checkpoint-status');assert status.get_attribute('data-reason')=='SAVED'
 rows=records();assert len(rows)==1 and rows[0]['project']['pieces'][0]['id']==piece_id
 assert rows[0]['project']['pieces'][0]['finish']=='oak';assert 'budget' not in rows[0] and 'history' not in rows[0]
 assert saved()==initial # checkpoint did not silently Save project
 card=page.locator('[data-checkpoint-id]');assert card.count()==1
 assert card.locator('[data-checkpoint-restore]').is_disabled()
 card.locator('[data-checkpoint-preview]').click();dialog=page.locator('#checkpoint-preview-dialog')
 assert dialog.is_visible() and dialog.locator('[data-checkpoint-plan] [data-project-piece]').count()==1
 assert dialog.locator('#checkpoint-preview-close').bounding_box()['height']>=44
 page.screenshot(path=f'/tmp/elka-v058-checkpoint-preview-{width}-{lang}.png')
 dialog.locator('#checkpoint-preview-close').click();assert saved()==initial
 # Duplicate name rejected, existing stored record preserved.
 page.locator('#checkpoint-name').fill('Oak milestone' if lang=='en' else 'مرحلة السنديان');page.locator('#checkpoint-save').click()
 assert status.get_attribute('data-reason')=='DUPLICATE_NAME' and records()==rows
 if width==393 and lang=='en':
  page.evaluate("""()=>{window.oldCheckpointSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(String(k).startsWith('elka2.revision-checkpoints.v1.'))throw Error('quota');return window.oldCheckpointSet.call(this,k,v)};}""")
  page.locator('#checkpoint-name').fill('Quota test');page.locator('#checkpoint-save').click();assert status.get_attribute('data-reason')=='STORAGE_WRITE_FAILED';assert records()==rows
  page.evaluate("()=>{Storage.prototype.setItem=window.oldCheckpointSet;}")
 # Edit canonical model and current budget after named save.
 design();page.locator('#workspace-edit-selected').click();page.locator('#select-panel [data-field=finish]').select_option('white');page.locator('#apply-piece').click()
 page.locator('#studio-budget').fill('8000');page.locator('#studio-budget-apply').click();page.locator('#workspace-return-design').click()
 page.locator('#save').click();newer=saved();assert newer['budget']==8000;assert newer['project']['pieces'][0]['finish']=='white'
 history();restore=page.locator('[data-checkpoint-restore]');assert restore.is_enabled()
 page.once('dialog',lambda d:d.dismiss());restore.click();assert status.get_attribute('data-reason')=='CANCELLED'
 assert page.locator('[data-checkpoint-id]').get_attribute('data-current')=='false'
 page.once('dialog',lambda d:d.accept());restore.click();assert status.get_attribute('data-reason')=='RESTORED'
 assert page.locator('[data-checkpoint-id]').get_attribute('data-current')=='true'
 page.locator('#save').click();after=saved()
 assert after['project']==rows[0]['project'];assert after['budget']==8000
 assert len(after['history'])==len(newer['history'])+1 and after['history'][-1]==newer['project']
 page.locator('#workspace-history-undo').click();page.locator('#save').click();undo=saved();assert undo['project']==newer['project'] and undo['budget']==8000
 page.locator('#workspace-history-redo').click();page.locator('#save').click();assert saved()==after
 assert records()==rows
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.locator('#checkpoint-name').fill('');page.locator('#revision-checkpoints').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v058-checkpoints-{width}-{lang}.png')
 # Explicit main save / reopen preserves checkpoint identity, no cloud.
 page.locator('#home').click();page.locator('#resume-project').click();history()
 assert page.locator('[data-checkpoint-id]').count()==1 and page.locator('[data-checkpoint-id]').get_attribute('data-current')=='true'
 assert records()==rows
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: explicit local checkpoint, preview, duplicate/storage guard, one restore revision, current budget/undo/reopen preserved',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(1440,900,'en')]):run(browser,w,h,l)
 browser.close()
