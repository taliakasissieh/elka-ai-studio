"""Actual studio card pricing/filter/placement in bilingual local browser, no GPU/provider."""
from pathlib import Path
import sys,mimetypes,os
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://studio-catalog-price.local/'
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
 page.locator('[data-start=custom]').click();page.locator('#studio-library').click()
 entries=page.evaluate("""async()=>Object.fromEntries((await import('./collection-catalogue.mjs')).COLLECTION_CATALOGUE.map(e=>[e.type,e]))""")
 cards=page.locator('#catalog [data-add]');assert cards.count()==39
 for card in cards.all():
  e=entries[card.get_attribute('data-add')];price=card.locator('.catalog-base-price');scope=card.locator('.catalog-price-scope')
  assert price.get_attribute('data-price-status')==e['priceStatus']
  assert price.get_attribute('data-default-finish')=='oak'
  if e['priceStatus']=='excluded':
   assert price.get_attribute('data-amount')==''
   assert (('unquoted' if lang=='en' else 'غير مسعّرين') if e['type'] in ['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'] else ('excluded' if lang=='en' else 'مستثنى')) in price.inner_text()
  else:
   assert float(price.get_attribute('data-amount'))==e['amount']
   assert ('provisional estimate' if lang=='en' else 'تقدير مبدئي') in scope.inner_text()
  if e['incomplete']:assert (e['scopeNote'] if lang=='en' else e['scopeNoteAr']) in scope.inner_text()
  assert card.locator('svg.catalog-figure').count()==1
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 # Existing category and search remain genuine, no different insertion path.
 page.locator('#catalog-category').select_option('living')
 assert {c.get_attribute('data-add') for c in cards.all()}=={e['type'] for e in entries.values() if e['category']=='living' or e['type']=='room-divider'}
 page.locator('#catalog-category').select_option('all')
 page.locator('#search').fill('wardrobe' if lang=='en' else 'خزانة ملابس')
 wardrobe=page.locator('#catalog [data-add=wardrobe]');assert wardrobe.is_visible()
 amount=float(wardrobe.locator('.catalog-base-price').get_attribute('data-amount'))
 page.screenshot(path=f'/tmp/elka-v057-card-pricing-{width}-{lang}.png')
 wardrobe.click();page.locator('#quick-place').click();page.locator('#save').click()
 actual=page.evaluate("""async()=>{const {estimate}=await import('./model.mjs');const p=JSON.parse(localStorage.getItem('elka2.project.v1')).project;return {finish:p.pieces[0].finish,amount:estimate(p).items[0].amount}}""")
 assert actual=={'finish':'oak','amount':amount}
 assert not errors,errors;assert not external,external
 print(f'PASS {width}×{height} {lang}: all39 exact card prices/scopes, unchanged filters and actual default placement',flush=True)
 page.close()
with sync_playwright() as p:
 browser=p.webkit.launch() if os.environ.get('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--disable-dev-shm-usage','--no-sandbox'])
 for w,h,l in ([(820,1180,'ar'),(393,852,'en')] if os.environ.get('ELKA_BROWSER')=='webkit' else [(393,852,'en'),(393,852,'ar'),(820,1180,'en')]):run(browser,w,h,l)
 browser.close()
