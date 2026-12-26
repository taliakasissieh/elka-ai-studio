"""Actual local Heritage History: canonical edit/undo/redo, measured snapshot and priced deltas.
No provider or GPU needed. Optional static package path and Chromium executable.
"""
from pathlib import Path
import sys,mimetypes,json,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://revision-history.local/'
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
 page.locator('[data-start=custom]').click();page.locator('#studio-library').click();page.locator('#catalog [data-add=base]').click();page.locator('#quick-place').click();page.locator('#save').click()
 def save():
  page.locator('#save').click()
  return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 initial=save();piece=initial['project']['pieces'][0]
 page.locator('#workspace-edit-selected').click();select=page.locator('#door-hinge');assert select.input_value()=='left'
 assert page.locator('#door-hinge-apply').is_disabled()
 select.select_option('right');assert page.locator('#door-hinge-diagram [data-hinge-side=right]').count()==1 and not page.locator('#door-hinge-apply').is_disabled()
 assert save()==initial
 page.locator('#door-hinge-apply').click();changed=save()
 assert changed['project']['pieces'][0]['doorHinge']=='right' and changed['history'][-1]==initial['project']
 assert page.locator('#estimate [data-unquoted-door-hinges=true]').is_visible()
 assert page.locator('#studio-estimate-link').get_attribute('data-incomplete')=='true'
 data=page.evaluate("""async ({a,b})=>{const m=await import('./model.mjs'),q=m.estimate(b);return {before:m.estimate(a).total,after:q.total,unquoted:q.unquotedDoorHinges}}""",{'a':initial['project'],'b':changed['project']})
 assert data['before']==data['after'] and len(data['unquoted'])==1
 page.locator('#door-hinge-controls').scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v062-hinge-{width}-{lang}.png')
 # Incompatible width leaves canonical project unchanged with right hinge.
 page.locator('#select-panel [data-field=w]').fill('1200');page.locator('#apply-piece').click()
 assert save()==changed
 # Standard reset removes custom field and unquoted subtotal flag.
 page.locator('#door-hinge').select_option('left');page.locator('#door-hinge-apply').click();restored=save()
 assert restored['project']==initial['project']
 assert page.locator('#estimate [data-unquoted-door-hinges=true]').count()==0
 page.locator('#workspace-return-design').click();page.locator('#workspace-open-chat').click();page.locator('#workspace-left-history').click()
 current=page.locator('[data-revision-kind=current]');current.locator('summary').click();current.locator('[data-field=doorHinge]').wait_for(state='visible');assert current.locator('[data-field=doorHinge]').count()==1
 page.locator('#workspace-history-undo').click();assert save()['project']==changed['project']
 page.locator('#workspace-history-redo').click();assert save()['project']==initial['project']
 # Multi-leaf wardrobe excluded.
 page.locator('#workspace-return-design').click() if page.locator('#workspace-return-design').is_visible() else page.locator('#workspace-tab-design').click()
 page.locator('#studio-library').click();page.locator('#catalog [data-add=wardrobe]').click();page.locator('#quick-place').click();page.locator('#workspace-edit-selected').click()
 assert page.locator('#door-hinge-controls').count()==0
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: single hinge draft, right apply, price disclosure, invalid width rollback, standard reset, history and multi-leaf exclusion',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
