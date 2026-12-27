"""Actual bilingual laundry entry, canonical quote, filters and placement. Local only."""
from pathlib import Path
import sys,mimetypes,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://studio-laundry.local/'
def run(browser,w,h,lang):
 page=browser.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
 errors=[];external=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.add_init_script("""const original=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(kind,...args){if(['webgl','webgl2','experimental-webgl'].includes(kind))return null;return original.call(this,kind,...args)};""")
 def route(r):
  if not r.request.url.startswith(URL):external.append(r.request.url);r.abort();return
  f=ROOT/(r.request.url[len(URL):].split('?')[0] or 'index.html')
  if not f.is_file():r.fulfill(status=404,body='not found');return
  typ='text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
  r.fulfill(content_type=typ,body=f.read_bytes())
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 page.locator('[data-brief-kind=laundry]').click()
 assert page.locator('#brief-kind').input_value()=='laundry'
 page.locator('#brief-budget').fill('7000');page.locator('#brief-generate').click()
 page.locator('.brief-choose').first.wait_for()
 assert page.locator('[data-laundry-excluded=true]').first.is_visible()
 critique=page.locator('[data-design-critique=true]');assert critique.is_visible();critique.locator('summary').click();text=critique.inner_text()
 assert ('Model geometry checks passed' in text and 'Washer / dryer supply' in text and 'human judgments' in text) if lang=='en' else ('اجتاز النموذج فحوص الهندسة' in text and 'توريد الغسالة والنشافة' in text and 'أحكام بشرية' in text)
 # Actual distinct candidate selection rerenders the critique; geometry/no-price caveat retained.
 options=page.locator('[data-select-option]');assert options.count()>=2
 original=page.locator('[data-select-option][aria-pressed=true]').get_attribute('data-select-option')
 other=next(i for i in range(options.count()) if options.nth(i).get_attribute('data-select-option')!=original);options.nth(other).click()
 critique=page.locator('[data-design-critique=true]');critique.locator('summary').click();assert ('Model geometry checks passed' if lang=='en' else 'اجتاز النموذج فحوص الهندسة') in critique.inner_text()
 page.locator(f'[data-select-option="{original}"]').click()
 page.screenshot(path=f'/tmp/elka-v058-laundry-brief-{w}-{lang}.png')
 page.locator('.brief-choose').first.click();page.locator('#save').click()
 saved=page.evaluate("""async()=>{const {estimate}=await import('./model.mjs');const p=JSON.parse(localStorage.getItem('elka2.project.v1')).project;return {kind:p.kind,pieces:p.pieces.map(x=>x.type),quote:estimate(p)}}""")
 assert saved['kind']=='laundry' and len(saved['pieces'])==7 and {'washer-space','dryer-space'}<=set(saved['pieces'])
 assert len(saved['quote']['excludedItems'])==2
 page.locator('#workspace-tab-details').click()
 assert page.locator('#estimate [data-laundry-excluded=true]').is_visible()
 assert page.locator('#studio-estimate-link').get_attribute('data-incomplete')=='true'
 page.locator('#nav-projects').click();page.locator('#projects-current-quote').click()
 paper=page.locator('#projects-quote-paper')
 assert paper.is_visible()
 assert 'washer' in paper.inner_text().lower() if lang=='en' else 'غسالة' in paper.inner_text()
 page.locator('#projects-quote-close').click()
 page.locator('#nav-collections').click();page.locator('#collections-tab-furniture').click();page.locator('#collection-category').select_option('laundry')
 assert page.locator('[data-collection-product]').count()==8
 for typ in ['washer-space','dryer-space']:
  card=page.locator(f'[data-collection-product={typ}]');assert card.get_attribute('data-price-status')=='excluded';assert card.locator('.collection-price').get_attribute('data-amount')==''
  card.scroll_into_view_if_needed();page.wait_for_function("(t)=>document.querySelector('[data-collection-detail='+t+']').dataset.cardPreview==='actual'",arg=typ)
 page.screenshot(path=f'/tmp/elka-v058-laundry-collection-{w}-{lang}.png')
 page.locator('#collections-tab-rooms').click();card=page.locator('#collection-laundry');assert card.is_visible();assert card.get_attribute('data-sample-opening')=='false';assert card.locator('[data-laundry-excluded=true]').is_visible()
 page.locator('#nav-discover').click();page.locator('[data-start=custom]').click()
 page.locator('#studio-library').click();page.locator('#catalog-category').select_option('laundry')
 assert page.locator('#catalog [data-add]').count()==8
 dryer=page.locator('#catalog [data-add=dryer-space]');assert dryer.locator('.catalog-base-price').get_attribute('data-amount')==''
 dryer.click();page.locator('#quick-place').click();page.locator('#save').click()
 assert page.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1')).project.pieces[0].type")=='dryer-space'
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert not errors,errors;assert not external,external
 print(f'PASS {w}×{h} {lang}: guided laundry actual 7 pieces, quote exclusions, room and 8 utility references, local thumbnails, canonical placement',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
