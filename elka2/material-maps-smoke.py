"""Actual local enhanced material image assets, procedural fallback and mobile lazy load."""
import importlib.util,os,pathlib,sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
pbr=importlib.util.module_from_spec(spec);spec.loader.exec_module(pbr);pbr.base.APP=APP
EXPECTED=['boucle','floor','granite','linen','oak','plaster','quartz','walnut']
def run(browser,origin,missing=False):
    ctx,page,external,errors,console=pbr.context_page(browser,origin,False,True,True)
    requests=[]
    page.on('request',lambda req:requests.append(req.url) if '/assets/finishes/' in req.url else None)
    if missing:ctx.route('**/assets/finishes/oak.jpg',lambda r:r.fulfill(status=404,body='intentional QA missing local asset'))
    try:
      result=page.evaluate("""async v=>{
        const m=await import('/model.mjs'),r=await import('/pbr.mjs'),maps=await import('/pbr-materials.mjs'),w=await import('/preview.mjs'),stats=eval('('+v.stats+')');
        const p=m.newProject('kitchen'),before=JSON.stringify(p),price=m.estimate(p),bom=m.bom(p);
        const opts={width:520,height:340,view:'room'};
        const quick=await w.renderDesignPreview(p,{...opts,quality:'thumbnail'});
        const quickLoaded=maps.loadedMaterialMaps(),quickRequests=performance.getEntriesByType('resource').filter(x=>x.name.includes('/assets/finishes/')).length;
        const baseline=(await stats(r.renderPhotographicPreview(p,opts))).hash;
        const loaded=await maps.preloadMaterialMaps(),actual=maps.loadedMaterialMaps();
        const images=Object.fromEntries(actual.map(k=>{const im=maps.materialMapImage(k);return [k,{width:im.naturalWidth,height:im.naturalHeight,src:im.src}]}));
        const direct=(await stats(r.renderPhotographicPreview(p,opts))).hash;
        const wrapped=await w.renderDesignPreview(p,opts),hash=(await stats(wrapped.dataURL)).hash;
        const again=await maps.preloadMaterialMaps();
        return {quick:quick.quality,reason:quick.reason,quickLoaded,quickRequests,baseline,loaded,actual,images,direct,hash,quality:wrapped.quality,count:wrapped.materialMaps,again,unchanged:before===JSON.stringify(p)&&JSON.stringify(price)===JSON.stringify(m.estimate(p))&&JSON.stringify(bom)===JSON.stringify(m.bom(p))};
      }""",{'stats':pbr.STATS})
      expected=[x for x in EXPECTED if not (missing and x=='oak')]
      assert result['quick']=='concept' and result['reason']=='mobile-quick' and result['quickLoaded']==[] and result['quickRequests']==0
      assert result['actual']==expected and sorted(result['loaded'])==expected and sorted(result['again'])==expected
      assert result['quality']=='enhanced' and result['count']==len(expected)
      assert result['baseline']!=result['direct']==result['hash'],'Real local maps did not alter pixels or direct/wrapper cache differed'
      assert result['unchanged']
      for key,v in result['images'].items():
        assert v['width']>=128 and v['height']>=128 and v['src']==origin+'/assets/finishes/'+key+'.jpg'
      assert sorted(requests)==[origin+'/assets/finishes/'+k+'.jpg' for k in EXPECTED],requests
      print('PASS local visual maps: '+str(len(expected))+'/8 loaded, actual pixels changed vs procedural, exact direct/wrapper, no quick preload/repeat fetch, no model/estimate/BOM mutation'+(' (one intentionally missing)' if missing else ''))
    finally:
      ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
    with pbr.base.server() as origin,sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        run(b,origin);run(b,origin,True);b.close()
