"""Actual locally rendered optional wardrobe props, no model/BOM/price changes."""
import base64,io,os,sys,pathlib,functools,http.server,threading
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=httpd.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':393,'height':852},has_touch=True,device_scale_factor=3);errors=[];external=[];logs=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__wardrobe__':return r.fulfill(content_type='text/html',body='<!doctype html><body></body>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__wardrobe__')
  for scenario in os.getenv('WARDROBE_CASES','curated,open,opaque').split(','):
   result=pg.evaluate("""async scenario=>{const {newProject,estimate,bom,validate}=await import('/model.mjs'),{planOptions}=await import('/planner.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{geometry,renderPreview}=await import('/render.mjs');let q;if(scenario==='curated')q=structuredClone(planOptions({kind:'dressing',w:4000,d:3300,h:2800,style:'luxury',budget:10000})[0].project);else {q=structuredClone(newProject('wardrobe'));q.room={w:4000,d:3300,h:2700};q.pieces=[{id:'ward',type:'wardrobe',x:1200,z:0,w:1600,d:600,h:2400,rotation:0,finish:'oak',interior:{front:scenario==='opaque'?'hinged':'open',shelves:2,drawers:0,hanging:'long',panelMm:18}}];}if(validate(q).length)throw Error(validate(q).join(','));const original=JSON.stringify([q,estimate(q),bom(q)]),faces=geometry(q,null,.58,{styledFurniture:true}).filter(f=>f.part?.startsWith('wardrobe-style-'));await preloadMaterialMaps();const opts={width:840,height:560,quality:'feature',view:'room',styled:true};let t=performance.now(),before=renderPhotographicPreview(q,{...opts,wardrobeStyling:false}),msBefore=performance.now()-t,beforeInfo=lastPhotographicRenderInfo();t=performance.now();const after=renderPhotographicPreview(q,opts),msAfter=performance.now()-t,info=lastPhotographicRenderInfo();let pure=null,pureInfo=null,detail=null,detailInfo=null;if(scenario==='curated'){pure=renderPhotographicPreview(q,{...opts,styled:false});pureInfo=lastPhotographicRenderInfo();detail=renderPhotographicPreview(q,{...opts,view:'detail',focusId:q.pieces.find(p=>p.type==='wardrobe').id});detailInfo=lastPhotographicRenderInfo();}return{before,after,pure,detail,info,beforeInfo,pureInfo,detailInfo,msBefore,msAfter,faces:faces.length,same:original===JSON.stringify([q,estimate(q),bom(q)]),canvases:document.querySelectorAll('canvas').length};}""",scenario)
   print(scenario,{k:v for k,v in result.items() if k not in ['before','after','pure','detail']},flush=True)
   assert result['same'] and result['canvases']==0 and result['beforeInfo']['wardrobeStyling']['pieces']==0
   assert result['info']['ambientOcclusion']=='geometry-depth'
   if scenario=='opaque':assert result['before']==result['after'] and result['info']['wardrobeStyling']['pieces']==0
   else:assert result['before']!=result['after'] and result['info']['wardrobeStyling']['garments']>0 and result['info']['wardrobeStyling']['foldedStacks']>0
   if scenario=='curated':assert result['pureInfo']['wardrobeStyling']['pieces']==0 and result['detailInfo']['wardrobeStyling']['pieces']==0
   images={}
   for key in ['before','after','pure','detail']:
    if not result[key]:continue
    im=Image.open(io.BytesIO(base64.b64decode(result[key].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100;images[key]=im
    if os.getenv('WARDROBE_STYLING_SCREENSHOTS'):im.save('/tmp/elka-wardrobe-style-'+scenario+'-'+key+'.png')
   if scenario!='opaque':print('Actual mean pixel change',ImageStat.Stat(ImageChops.difference(images['before'],images['after'])).mean,flush=True)
  assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  b.close()
finally:httpd.shutdown();httpd.server_close()
