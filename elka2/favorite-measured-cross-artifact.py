"""Actual integrated favorites×measured Quick place/Used scope and blind-corner config."""
import os,sys,pathlib,importlib.util,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 def boot():
  if not p.locator('#welcome').is_visible():tap(p,p.locator('#nav-discover'))
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
 def library():
  if not p.locator('#catalog').is_visible():tap(p,p.locator('#studio-library'))
 def scope(v):p.locator('#catalog-scope').select_option(v)
 def types():return p.locator('#catalog [data-add]').evaluate_all('es=>es.map(e=>e.dataset.add)')
 boot()
 for k,v in dict(w=1600,d=1000).items():p.locator('#room-'+k).fill(str(v))
 tap(p,p.locator('#room-apply'));tap(p,p.locator('#room-columns summary'))
 for x,w in [(0,430),(930,670)]:
  for k,v in dict(x=x,z=0,w=w,d=1000).items():p.locator('#column-'+k).fill(str(v))
  tap(p,p.locator('#column-apply'))
 initial=c.save(p);library();scope('used');assert types()==[]
 scope('all');tap(p,p.locator('[data-catalog-favorite=chair]'));assert p.locator('[data-catalog-favorite=chair]').get_attribute('aria-pressed')=='true'
 scope('favorites');assert types()==['chair'] and c.save(p)==initial
 # Shared favorite state across the separate Collections route.
 tap(p,p.locator('#nav-collections'));p.locator('#collection-search').fill('chair')
 assert p.locator('[data-collection-favorite=chair]').get_attribute('aria-pressed')=='true'
 tap(p,p.locator('#collection-favorites'));assert p.locator('[data-collection-product]').count()==1
 tap(p,p.locator('#collections-return-design'));library();scope('favorites');assert types()==['chair']
 tap(p,p.locator('#catalog [data-add=chair]'));tap(p,p.locator('#quick-place'))
 placed=c.save(p);assert len(placed['project']['pieces'])==1 and placed['project']['pieces'][0]['x']==430 and placed['project']['pieces'][0]['z']==0 and placed['history']==initial['history']+[initial['project']]
 library();scope('used');assert types()==['chair'];s.pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==initial['project'];library();assert types()==[]
 scope('favorites');assert types()==['chair'];scope('used');s.pane(p,'design');tap(p,p.locator('#redo'));assert c.save(p)==placed;library();assert types()==['chair']
 # New room Used scope must not leak types from previous design. Favorites
 # remain independent, including the new blind-corner family.
 boot();library();scope('used');assert types()==[]
 scope('all');tap(p,p.locator('[data-catalog-favorite=blind-corner-base]'));scope('favorites');assert set(types())=={'chair','blind-corner-base'}
 b=p.locator('#catalog-configure-toggle')
 if b.get_attribute('aria-pressed')!='true':tap(p,b)
 tap(p,p.locator('#catalog [data-add=blind-corner-base]'))
 for k,v in dict(w='1200',d='600',h='870').items():p.locator('#library-config-'+k).fill(v)
 p.locator('#library-config-rotation').select_option('90');p.locator('#library-config-finish').select_option('walnut')
 assert p.locator('#library-config-price').get_attribute('data-price-status')=='excluded'
 tap(p,p.locator('#library-config-use'));tap(p,p.locator('#quick-place'));blind=c.save(p)
 piece=blind['project']['pieces'][0];assert (piece['type'],piece['w'],piece['d'],piece['h'],piece['rotation'],piece['finish'])==('blind-corner-base',1200,600,870,90,'walnut')
 assert p.evaluate("p=>(import('/model.mjs').then(m=>m.estimate(p).items[0].priceStatus))",blind['project'])=='excluded'
 library();scope('used');assert types()==['blind-corner-base'];s.pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']['pieces']==[];library();assert types()==[]
 scope('favorites');assert set(types())=={'chair','blind-corner-base'}
 assert p.evaluate("JSON.parse(localStorage.getItem('elka2.collection-favorites.v1')).sort()") == ['blind-corner-base','chair']
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'shared favorites/Used scope actual off-grid x430 placement UndoRedo, new project no stale type, configured rotated blind-corner exact unquoted geometry, favorites independent')
 ctx.close()
with c.a.serve(DIST) as origin,sync_playwright() as pw:
 b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
 try:run(b,origin)
 finally:b.close()
