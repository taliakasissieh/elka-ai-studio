"""Actual packaged/source static catalogue preview images: no GPU, no external requests.
Local asset failure keeps schematic; all successful cards decode an exact 320x320 WebP.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import mimetypes,os,json,sys
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
URL='http://thumbnail-local.test/'
manifest=json.loads((ROOT/'assets/catalogue/manifest.json').read_text())['entries']
assert len(manifest)==39
def run(browser,width,height,lang,fail=None):
 page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<1180,is_mobile=width<1180)
 errors=[];external=[];requests=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.add_init_script("""window.canvasContextCalls=[];const prior=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...args){canvasContextCalls.push(kind);return prior.call(this,kind,...args)};""")
 def route(r):
  if not r.request.url.startswith(URL):external.append(r.request.url);r.abort();return
  rel=r.request.url[len(URL):].split('?')[0] or 'index.html';f=ROOT/rel
  if rel.startswith('assets/catalogue/'):requests.append(rel)
  if fail and rel==f'assets/catalogue/{fail}.webp':r.fulfill(status=404,body='missing preview');return
  if not f.is_file():r.fulfill(status=404,body='not found');return
  typ='text/javascript' if f.suffix in ('.mjs','.js') else mimetypes.guess_type(f.name)[0] or 'application/octet-stream';r.fulfill(content_type=typ,body=f.read_bytes())
 page.route('**/*',route);page.goto(URL,wait_until='domcontentloaded')
 if lang=='ar':page.locator('#lang').click()
 initial=page.evaluate('canvasContextCalls.slice()')
 page.locator('#nav-collections').click();assert page.locator('#collections-products').is_visible()
 cards=page.locator('[data-collection-product]');assert cards.count()==39
 first=cards.evaluate_all("(nodes)=>nodes.slice(0,8).map(n=>n.dataset.collectionProduct)")
 assert first==['sofa','bed','platform-bed','dining-table','wardrobe','island','desk','console'],first
 # Explicit scrolling only: browser lazy-loads each static image as approached.
 for i in range(39):
  card=cards.nth(i);kind=card.get_attribute('data-collection-product');art=card.locator('[data-collection-detail]')
  art.scroll_into_view_if_needed()
  if kind==fail:
   page.wait_for_function("id=>{const a=document.querySelector('[data-collection-detail='+id+']');return a.dataset.cardPreview==='schematic'&&!a.querySelector('.collection-product-image')}",arg=kind)
   assert art.locator('.catalog-schematic').is_visible()
   assert 'Schematic preview' in art.inner_text() if lang=='en' else 'رسم توضيحي' in art.inner_text()
  else:
   page.wait_for_function("id=>document.querySelector('[data-collection-detail='+id+']').dataset.cardPreview==='actual'",arg=kind)
   img=art.locator('.collection-product-image');assert img.get_attribute('src')==manifest[kind]['path']
   assert img.get_attribute('loading')=='lazy' and img.get_attribute('decoding')=='async'
   assert img.evaluate("(e)=>e.naturalWidth===320&&e.naturalHeight===320&&getComputedStyle(e).objectFit==='contain'")
   assert (('Actual default' in img.get_attribute('alt')) if lang=='en' else ('معاينة النموذج' in img.get_attribute('alt')))
   assert 'Actual 3D model preview' in art.inner_text() if lang=='en' else 'معاينة النموذج ثلاثي الأبعاد الفعلي' in art.inner_text()
   assert not art.locator('.catalog-schematic').is_visible()
  assert card.locator('[data-collection-add]').bounding_box()['height']>=44
  assert card.locator('[data-collection-favorite]').bounding_box()['height']>=44
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
 assert page.evaluate('canvasContextCalls.slice()')==initial
 assert len({r for r in requests if r.endswith('.webp')})==39
 assert not external and not errors,(external,errors)
 page.evaluate('window.scrollTo(0,0)');page.screenshot(path=f'/tmp/elka-v050-catalogue-thumbs-{width}-{lang}'+('-fallback' if fail else '')+'.png')
 print(f'PASS {width}×{height} {lang}: all39 canonical cards, {38 if fail else 39} decoded local actual previews, {'one deliberate fallback' if fail else 'no fallback'}, mixed Featured, lazy loading, no runtime contexts, no external/errors',flush=True)
 page.close()
if __name__=='__main__':
 with sync_playwright() as p:
  wk=os.getenv('ELKA_BROWSER')=='webkit'
  b=p.webkit.launch() if wk else p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
  if wk:run(b,393,852,'en');run(b,820,1180,'ar','wall-cladding')
  else:run(b,393,852,'en');run(b,820,1180,'ar','sofa');run(b,1440,900,'en')
  b.close()
