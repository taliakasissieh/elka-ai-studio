"""Actual touch showroom: lazy quick cards, explicit higher-detail image, same editable model."""
import importlib.util,os,pathlib,sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.base.APP=APP
def click(page,loc):
 (loc.tap() if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches") else loc.click())
def run(browser,origin,force_fallback=False):
 ctx,page,external,errors,console=r.context_page(browser,origin,force_fallback,False,True)
 try:
    click(page,page.locator('#showroom-start'))
    card=page.locator('#collection-living');card.scroll_into_view_if_needed()
    figure=card.locator('.showroom-render')
    image=figure.locator('img');image.wait_for(state='visible',timeout=60000)
    assert figure.get_attribute('data-preview-quality')=='concept' and figure.get_attribute('data-preview-reason')=='mobile-quick'
    assert page.evaluate('window.__glContexts.length')==0
    quick=image.get_attribute('src')
    btn=card.locator('[data-showroom-enhance=living]');assert btn.is_visible()
    click(page,btn)
    page.wait_for_function("""()=>{const e=document.querySelector('#collection-living .showroom-render');return e?.dataset.previewState==='ready'&&e.dataset.previewReason!=='mobile-quick'}""",timeout=60000)
    image.wait_for(state='visible',timeout=60000);enhanced=image.get_attribute('src')
    if not force_fallback:
      assert figure.get_attribute('data-preview-quality')=='enhanced',figure.inner_text()
      assert enhanced!=quick and page.evaluate('window.__glContexts.length')==1
      assert page.evaluate('window.__glContexts.every(x=>x.isContextLost())')
      assert btn.is_hidden()
    else:
      assert figure.get_attribute('data-preview-quality')=='concept' and figure.get_attribute('data-preview-reason')=='enhanced-unavailable'
      assert 'fallback' in figure.inner_text().lower() and page.evaluate('window.__glContexts.length')==0
    # Open the chosen exact room and compare both original and upgraded PNGs with canonical render.
    click(page,card.locator('[data-showroom-kind=living]'))
    page.locator('#catalog').wait_for(state='visible')
    saved=r.base.save(page);model=saved['project']
    actual=page.evaluate("""async p=>{const {renderDesignPreview}=await import('/preview.mjs');return {quick:(await renderDesignPreview(p,{width:640,height:440,view:'room',quality:'thumbnail'})).dataURL,enhanced:(await renderDesignPreview(p,{width:640,height:440,view:'room',quality:'enhanced'})).dataURL}}""",model)
    assert actual['quick']==quick
    assert actual['enhanced']==enhanced or (force_fallback and enhanced==quick)
    print('PASS actual touch showroom explicit inline '+('honest WebGL1 fallback' if force_fallback else 'enhanced one context')+', exact image/model handoff, no automatic PBR')
 finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    run(b,origin);run(b,origin,True);b.close()
