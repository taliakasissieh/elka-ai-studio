"""Actual explicit Compare render and depth-aware AO diagnostics on same canonical project."""
import importlib.util,os,pathlib,sys,base64,json
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('d',APP/'selected-detail-smoke.py')
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-ambient-occlusion'));OUT.mkdir(exist_ok=True)
def measure(page,project,opts):
 return page.evaluate("""async ({p,opts})=>{
  const {renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),
        {renderDesignPreview}=await import('/preview.mjs'),m=await import('/model.mjs'),r=await import('/render.mjs');
  await preloadMaterialMaps();
  const state=JSON.stringify({p,quote:m.estimate(p),bom:m.bom(p),faces:r.geometry(p,null,.58,{styledFurniture:false})});
  const active=await renderDesignPreview(p,opts),activeInfo=lastPhotographicRenderInfo();
  const direct=renderPhotographicPreview(p,{...opts,ambientOcclusion:true}),directInfo=lastPhotographicRenderInfo();
  const off=renderPhotographicPreview(p,{...opts,ambientOcclusion:false}),offInfo=lastPhotographicRenderInfo();
  const pixels=async src=>{const im=new Image();im.src=src;await im.decode();const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');x.drawImage(im,0,0);return x.getImageData(0,0,c.width,c.height).data};
  const a=await pixels(direct),b=await pixels(off);
  let changed=0,lumA=0,lumB=0,blackA=0,blackB=0,darker=0,lighter=0,delta=0,n=a.length/4;
  for(let i=0;i<a.length;i+=4){const la=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2],lb=.2126*b[i]+.7152*b[i+1]+.0722*b[i+2];lumA+=la;lumB+=lb;if(la<8)blackA++;if(lb<8)blackB++;if(Math.abs(la-lb)>1)changed++;if(la<lb-1)darker++;if(la>lb+1)lighter++;delta+=Math.abs(la-lb)}
  return {active,direct,off,activeInfo,directInfo,offInfo,stats:{n,changed,darker,lighter,meanA:lumA/n,meanB:lumB/n,meanDelta:delta/n,blackA,blackB},unchanged:state===JSON.stringify({p,quote:m.estimate(p),bom:m.bom(p),faces:r.geometry(p,null,.58,{styledFurniture:false})})};
 }""",{'p':project,'opts':opts})
def check(result,expected):
 assert result['unchanged'],'AO modified design/quote/BOM/mesh geometry'
 assert result['active']['quality']=='enhanced' and result['active']['actualView']=='room'
 assert expected==result['active']['dataURL']==result['direct'],'Actual UI image is not exact same model/render path'
 if result['activeInfo']['ambientOcclusion']=='standard-fallback':
  assert os.getenv('ELKA_BROWSER')=='webkit','AO unexpectedly failed in Chromium'
  assert result['directInfo']['ambientOcclusion']=='standard-fallback' and result['offInfo']['ambientOcclusion']=='not-requested'
  assert expected==result['off'],'Standard enhanced fallback differs from independently rendered standard model'
  return {**result['stats'],'ambientOcclusion':'standard-fallback'}
 assert result['activeInfo']['ambientOcclusion']=='geometry-depth' and result['directInfo']['ambientOcclusion']=='geometry-depth',result['activeInfo']
 assert result['activeInfo']['sampleCount']==12 and result['directInfo']['sampleCount']==12
 assert result['offInfo']['ambientOcclusion']=='not-requested'
 assert result['direct']!=result['off'],'AO did not alter rendered pixels'
 s=result['stats'];assert s['changed']>s['n']*.001 and s['meanA']>30 and s['blackA']<s['n']*.35,s
 # AO is restrained contact darkening, not a global filter or crushed exposure.
 assert abs(s['meanA']-s['meanB'])<20,s
 return {**s,'ambientOcclusion':'geometry-depth'}
def run(browser,origin):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
  d.click(page,page.locator('#brief-start'));page.locator('#brief-kind').select_option('kitchen')
  for f,v in [('width',5000),('depth',4000),('height',2700)]:page.locator('#brief-'+f).fill(str(v))
  page.locator('#brief-style').select_option('luxury');page.locator('#brief-budget').fill('')
  assert page.evaluate('window.__glContexts.length')==0
  d.click(page,page.locator('#brief-generate'))
  fig=page.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=60000)
  assert fig.get_attribute('data-preview-quality')=='enhanced' and page.evaluate('window.__glContexts.length')==1
  key=page.locator('[data-option]').get_attribute('data-option')
  p=page.evaluate("""async id=>{const m=await import('/planner.mjs');return m.planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'luxury'}).find(o=>o.id===id).project}""",key)
  src=img.get_attribute('src');size=img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  opt={'width':size[0],'height':size[1],'view':'room','quality':'feature'}
  card=measure(page,p,opt);stats=check(card,src)
  print(('PASS exact explicit feature AO' if stats['ambientOcclusion']=='geometry-depth' else 'LIMITATION feature uses standard enhanced fallback (no depth AO)'),size,stats)
  (OUT/'feature-ao.png').write_bytes(base64.b64decode(src.split(',')[1]));(OUT/'feature-no-ao.png').write_bytes(base64.b64decode(card['off'].split(',')[1]))
  d.click(page,page.locator('[data-preview-option]'))
  dialog=page.locator('dialog.elka-image-presentation[open]');img=dialog.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=60000)
  src=img.get_attribute('src');size=img.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  opt={'width':size[0],'height':size[1],'view':'room','az':.58,'el':.24,'perspective':True,'styled':True}
  full=measure(page,p,opt);stats2=check(full,src)
  print(('PASS exact full enhanced AO' if stats2['ambientOcclusion']=='geometry-depth' else 'LIMITATION full uses standard enhanced fallback (no depth AO)'),size,stats2)
  (OUT/'full-ao.png').write_bytes(base64.b64decode(src.split(',')[1]));(OUT/'full-no-ao.png').write_bytes(base64.b64decode(full['off'].split(',')[1]))
  (OUT/'ao-stats.json').write_text(json.dumps({'feature':stats,'full':stats2},indent=2))
  d.click(page,dialog.get_by_role('button',name='Open editable design',exact=True));page.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(page);assert saved['project']['pieces']==p['pieces'] and saved['project']['room']==p['room'] and saved['history']==[] and saved['future']==[]
  assert page.evaluate('window.__glContexts.every(c=>c.isContextLost())')
 finally:ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
