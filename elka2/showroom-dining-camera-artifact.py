"""Exact packaged showroom dining focus: no automatic enhanced render, explicit true interior, EN/AR, canonical handoff."""
import importlib.util,pathlib,sys,os,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve();sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('pbr',SRC/'pbr-smoke.py');r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.base.APP=DIST
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-showroom-dining'));OUT.mkdir(exist_ok=True)
with r.base.server() as origin,sync_playwright() as p:
 b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage']);ctx,page,external,errors,console=r.context_page(b,origin,False,False,True)
 try:
  page.locator('#showroom-start').tap();card=page.locator('#collection-dining');card.scroll_into_view_if_needed();fig=card.locator('.showroom-render')
  img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
  assert fig.get_attribute('data-preview-quality')=='concept' and fig.get_attribute('data-dining-focus')=='false'
  assert page.evaluate('window.__glContexts.length')==0
  quick=img.get_attribute('src');card.locator('[data-showroom-enhance=dining]').tap()
  page.wait_for_function("""()=>{const e=document.querySelector('#collection-dining .showroom-render');return e?.dataset.previewState==='ready'&&e.dataset.previewQuality==='enhanced'&&e.dataset.diningFocus==='true'}""",timeout=60000)
  assert fig.get_attribute('data-actual-view')=='room' and 'dining focus; Full model' in fig.inner_text()
  enhanced=img.get_attribute('src');assert enhanced!=quick and page.evaluate('window.__glContexts.length')==1
  (OUT/'dining-inline.png').write_bytes(base64.b64decode(enhanced.split(',')[1]));card.screenshot(path=str(OUT/'dining-card.png'))
  page.locator('#lang').tap();assert 'تركيز على منطقة الطعام' in fig.inner_text() and img.get_attribute('src')==enhanced
  page.locator('#lang').tap();card.locator('[data-showroom-kind=dining]').tap();page.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(page);assert len(saved['project']['pieces'])==10
  exact=page.evaluate("""async p=>{const {renderDesignPreview}=await import('/preview.mjs');return {quick:(await renderDesignPreview(p,{width:640,height:440,view:'room',quality:'thumbnail'})).dataURL,enhanced:await renderDesignPreview(p,{width:640,height:440,view:'room',quality:'enhanced'})}}""",saved['project'])
  assert exact['quick']==quick and exact['enhanced']['dataURL']==enhanced and exact['enhanced']['diningFocus'] and not saved['history']
  assert page.evaluate('window.__glContexts.every(x=>x.isContextLost())')
  print('PASS actual dining showroom quick false, one explicit enhanced inside focus true EN/AR, exact model/image handoff, no network or mutation')
 finally:ctx.close();b.close();assert not external and not errors,(external,errors)
