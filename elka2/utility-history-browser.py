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
 page.locator('[data-start=custom]').click()

 def set_utility(kind,wall,offset,height,uid=None):
  page.locator('#workspace-return-design').click() if page.locator('#workspace-return-design').is_visible() else None
  editor=page.locator('#room-utilities')
  if not editor.evaluate('e=>e.open'):editor.locator('summary').click()
  if uid:editor.locator('[data-utility-edit="'+uid+'"]').click()
  page.locator('#utility-type').select_option(kind);page.locator('#utility-wall').select_option(wall)
  page.locator('#utility-offsetMm').fill(str(offset));page.locator('#utility-heightMm').fill(str(height));page.locator('#utility-apply').click()
 def save():
  page.locator('#save').click()
  return page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")
 def history():
  page.locator('#workspace-open-chat').click();page.locator('#workspace-left-history').click()
  page.locator('#revision-history').wait_for(state='visible')
 set_utility('water','north',1500,400);initial=save();uid=initial['project']['room']['utilities'][0]['id']
 set_utility('drain','west',2200,125,uid);changed=save()
 page.locator('[data-utility-remove="'+uid+'"]').click();removed=save()
 history()
 current=page.locator('[data-revision-kind=current]');past=page.locator('[data-revision-kind=past][data-revision-offset="1"]');first=page.locator('[data-revision-kind=past][data-revision-offset="2"]')
 for card in [current,past,first]:
  if not card.locator('details').evaluate('e=>e.open'):card.locator('summary').click()
  card.locator('[data-revision-plan]').wait_for(state='visible');assert card.get_attribute('data-price-delta')=='0'
 assert current.locator('[data-revision-change=removed][data-component="'+uid+'"]').count()==1
 assert past.locator('[data-revision-change=modified][data-component="'+uid+'"]').count()==1
 assert first.locator('[data-revision-change=added][data-component="'+uid+'"]').count()==1
 for field in ['type','wall','offsetMm','heightMm']:assert past.locator('[data-field='+field+']').count()==1
 assert current.locator('[data-room-utility]').count()==0
 for card,coords in [(past,[0,2200,125]),(first,[1500,0,400])]:
  marker=card.locator('[data-room-utility="'+uid+'"]');assert marker.count()==1
  assert [int(marker.get_attribute(a)) for a in ['data-utility-x','data-utility-z','data-utility-height-mm']]==coords
 assert ('Height above floor' if lang=='en' else 'الارتفاع عن الأرض') in past.locator('[data-field=heightMm]').inner_text()
 assert ('do not confirm working services' if lang=='en' else 'ولا تؤكد عمل الخدمات') in past.inner_text()
 past.scroll_into_view_if_needed();page.screenshot(path=f'/tmp/elka-v059-utility-history-{width}-{lang}.png')
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==removed
 page.locator('#workspace-history-undo').click();assert save()['project']==changed['project']
 page.locator('#workspace-history-redo').click();assert save()==removed
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: utility add/edit/remove exact history and markers, zero price delta, undo/redo, no mutation',flush=True)
 page.close()
with sync_playwright() as p:
 executable=os.environ.get('CHROMIUM','/tmp/chromium')
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=executable,args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
