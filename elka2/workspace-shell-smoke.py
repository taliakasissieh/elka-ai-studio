"""Actual stage app responsive V1-style shell, canonical interactions without WebGL.
GPU quality is tested separately. No network or live AI service.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, mimetypes, sys
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://workspace-shell.local/'
def run(browser,width,height,lang):
 page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1180,is_mobile=width<1180)
 errors=[];external=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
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
 assert page.locator('#studio').is_visible();assert page.locator('#viewport').is_visible()
 assert page.evaluate('()=>document.documentElement.scrollWidth<=innerWidth')
 assert page.locator('#studio-library').bounding_box()['height']>=44
 page.evaluate("window.canvasNode=document.querySelector('#viewport');window.planNode=document.querySelector('#plan')")
 mobile=width<1180
 if mobile:
  assert page.locator('#workspace-tab-design').is_visible() and page.locator('#workspace-tab-design').get_attribute('aria-selected')=='true'
  assert not page.locator('#workspace-chat').is_visible() and not page.locator('#workspace-details').is_visible()
 else:
  assert all(page.locator('#workspace-'+v).is_visible() for v in ('chat','design','details'))
 # actual chat panel and local navigation, no service
 page.locator('#workspace-open-chat').click()
 assert page.locator('#ai-panel').is_visible()
 assert 'not connected' in page.locator('#ai-panel').inner_text().lower() if lang=='en' else 'غير متصل' in page.locator('#ai-panel').inner_text()
 # No selection and no target must produce actionable guidance, not a fabricated result.
 page.locator('[data-local-action=materials]').click()
 assert page.locator('#piece-select').is_visible()
 assert 'Select furniture' in page.locator('#status').inner_text() if lang=='en' else 'اختر أثاثاً' in page.locator('#status').inner_text()
 page.locator('#workspace-open-chat').click();page.locator('[data-local-action=compare]').click()
 assert page.locator('#studio-budget-form').is_visible()
 assert 'No comparison has been calculated' in page.locator('#status').inner_text() if lang=='en' else 'لم تُحسب مقارنة' in page.locator('#status').inner_text()
 assert page.locator('#finish-compare-room').is_disabled()
 page.locator('#studio-budget').fill('7000');page.locator('#studio-budget-apply').click()
 page.locator('#workspace-return-design').click();page.locator('#workspace-open-chat').click();page.locator('[data-local-action=compare]').click()
 assert page.locator('#finish-comparison').evaluate('(e)=>e.open')
 assert page.locator('#finish-compare-room').is_enabled()
 assert page.locator('.finish-comparison-option').count()==0
 page.locator('#workspace-return-design').click();page.locator('#workspace-open-chat').click()
 page.locator('[data-local-action=library]').click()
 assert page.locator('#catalog').is_visible()
 page.locator('#catalog [data-add=chair]').click()
 assert page.locator('#plan').is_visible();assert page.locator('#view-plan').get_attribute('aria-pressed')=='true'
 page.locator('#quick-place').click()
 assert page.locator('#piece-select').input_value()
 assert page.locator('#studio-estimate-total').inner_text() not in ('—','')
 assert page.locator('#undo').is_enabled()
 page.locator('#workspace-edit-selected').click()
 assert page.locator('#select-panel [data-field=w]').is_visible()
 saved_width=page.locator('#select-panel [data-field=w]').input_value()
 page.locator('#select-panel [data-field=w]').fill(str(int(saved_width)+20))
 page.locator('#apply-piece').click()
 assert page.locator('#select-panel [data-field=w]').input_value()==str(int(saved_width)+20)
 page.locator('#workspace-return-design').click();page.locator('#workspace-open-chat').click()
 page.locator('#workspace-left-brief').click();assert page.locator('#workspace-brief-summary').is_visible()
 page.locator('#workspace-left-history').click();assert page.locator('#workspace-history-summary').is_visible()
 page.locator('#workspace-history-undo').click();assert page.locator('#workspace-history-redo').is_enabled()
 page.locator('#workspace-history-redo').click()
 page.locator('#workspace-left-chat').click();page.locator('[data-local-action=estimate]').click()
 assert page.locator('#estimate').is_visible()
 page.locator('#workspace-return-design').click()
 page.locator('#view-3d').click();assert page.locator('#viewport').is_visible()
 assert page.evaluate("window.canvasNode===document.querySelector('#viewport')&&window.planNode===document.querySelector('#plan')")
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 page.locator('#studio-mode').click();assert page.locator('#studio').get_attribute('data-workspace-mode')=='customer'
 page.locator('#view-plan').click();assert not page.locator('#workspace-precision').evaluate('(e)=>e.open')
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 page.locator('#studio-mode').click();assert page.locator('#workspace-precision').evaluate('(e)=>e.open')
 if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
 page.locator('#studio-mode').click()
 page.locator('#view-3d').click()
 assert page.evaluate('()=>document.documentElement.scrollWidth<=innerWidth')
 page.evaluate('window.scrollTo(0,0)');page.screenshot(path=f'/tmp/elka-v048-shell-{width}-{lang}.png')
 page.locator('#save').click();page.locator('#home').click();page.locator('#resume-project').click()
 assert page.locator('#viewport').is_visible()
 assert page.locator('#studio-estimate-total').inner_text() not in ('—','')
 # Actual room architecture and cabinet operations remain reachable in the new shell.
 page.locator('#room-columns summary').click()
 for k,value in dict(x=2200,z=2200,w=300,d=300).items():page.locator('#column-'+k).fill(str(value))
 page.locator('#column-apply').click()
 assert page.locator('[data-room-column-row]').count()==1
 page.locator('#view-plan').click()
 column=page.locator('#plan [data-column-footprint]')
 assert [column.get_attribute(k) for k in ('x','y','width','height')]==['2200','2200','300','300']
 # The explicit library is always available, even when the currently selected pane is Design.
 page.locator('#workspace-quick-library' if mobile else '#studio-library').click()
 assert page.locator('#catalog').is_visible()
 page.locator('#catalog [data-add=wardrobe]').click()
 assert page.locator('#plan').is_visible()
 page.locator('#quick-place').click();assert page.locator('#piece-select').input_value()
 page.locator('#view-3d').click()
 page.locator('#camera-front').click();assert page.locator('#viewport').get_attribute('data-camera-mode')=='front'
 page.locator('#save').click()
 snapshot=page.evaluate("async()=>{const {createProjectShelf}=await import('/project-shelf.mjs');return createProjectShelf(localStorage).load()}")
 page.locator('#open-doors').click();assert page.locator('#operation-doors').input_value()=='100'
 assert page.locator('#viewport').get_attribute('data-operated-pieces')=='1'
 page.locator('#workspace-open-chat').click()
 page.locator('#workspace-left-brief').click();assert page.locator('#workspace-brief-summary').is_visible()
 if mobile:page.locator('#workspace-tab-design').click()
 else:page.locator('#workspace-left-chat').click()
 assert page.locator('#operation-doors').input_value()=='100'
 assert page.locator('#viewport').get_attribute('data-camera-mode')=='front'
 page.locator('#close-doors').click();assert page.locator('#operation-doors').input_value()=='0'
 page.locator('#save').click()
 assert page.evaluate("async()=>{const {createProjectShelf}=await import('/project-shelf.mjs');return createProjectShelf(localStorage).load()}")==snapshot
 assert page.locator('#lang').is_visible()
 page.locator('#lang').click();assert page.locator('#viewport').is_visible();assert page.locator('#operation-doors').input_value()=='0'
 assert not external and not errors,(external,errors)
 print(f'PASS {width}×{height} {lang}: actual app tabs, local action, library/placement, Details edits, history undo/redo, customer/designer display, same canvas/plan, estimate, save/reopen, columns, wardrobe operation and camera maintained',flush=True)
 page.close()
if __name__=='__main__':
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
  for w,h,lang in [(393,852,'en'),(393,852,'ar'),(820,1180,'en'),(820,852,'ar'),(1440,900,'en')]:run(b,w,h,lang)
  b.close()
