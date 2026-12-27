"""Actual local PBR material fabric A/B, no provider. Optional artifact path.
Runs one room at a time with FABRIC_ROOMS=bedroom,living (default bedroom,living).
"""
import base64,functools,http.server,threading,pathlib,sys,os,io,time,json,hashlib
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1]).resolve()
ENGINE=os.getenv('ELKA_BROWSER','chromium')
assert ENGINE in ('chromium','webkit')
OUT=pathlib.Path(os.getenv('FABRIC_PROOF_DIR',str(pathlib.Path(__file__).parent/'fabric-proof'/ENGINE))).resolve();OUT.mkdir(parents=True,exist_ok=True)
captureOnly=os.getenv('FABRIC_CAPTURE_ONLY','');assert captureOnly in ('','before','after');
metrics={'engine':ENGINE,'pbrSha256':hashlib.sha256((APP/'pbr.mjs').read_bytes()).hexdigest(),'rooms':[]}
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':750});errors=[];external=[]
  pg.set_default_timeout(90000);pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__fabric__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Material fabric actual model A/B</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__fabric__')
  pg.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,applyEdit}=await import('/model.mjs'),{geometry}=await import('/render.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');await preloadMaterialMaps();const fixtures=new Map();window.run=({kind,mode,project})=>{if(project)fixtures.set(kind,project);if(!fixtures.has(kind)){const options=planOptions({kind,style:'luxury',w:5000,d:kind==='bedroom'?4000:4200,h:2700,budget:10000});let q=options[0].project;if(kind==='bedroom'){const bed=q.pieces.find(p=>p.type==='bed');if(!bed)throw Error('Missing actual bed');q=applyEdit(q,{op:'update',id:bed.id,patch:{finish:'charcoal'}});}else {const sofa=q.pieces.find(p=>p.type==='sofa'||p.type==='sectional');if(sofa)q=applyEdit(q,{op:'update',id:sofa.id,patch:{upholsteryProfile:'boucle-taupe'}});}fixtures.set(kind,q);}const q=fixtures.get(kind),before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),start=performance.now(),dataURL=renderPhotographicPreview(q,{view:'room',width:840,height:560,quality:'feature',styled:true,fabricSheen:mode,seatingFocus:kind==='living'}),ms=performance.now()-start,info=lastPhotographicRenderInfo();if(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)])!==before||document.querySelectorAll('canvas').length)throw Error('Model or canvas changed');return {dataURL,ms,info,project:q,componentCount:q.pieces.length,estimateJOD:estimate(q).total};};}""")
  for kind in os.getenv('FABRIC_ROOMS','bedroom,living').split(','):
   imgs=[];times=[];captures=[]
   for mode in ([captureOnly=='after'] if captureOnly else [False,True]):
    fixture=OUT/(kind+'-fixture.json')
    project=json.loads(fixture.read_text()) if captureOnly=='after' else None
    out=pg.evaluate("v=>run(v)",{'kind':kind,'mode':mode,'project':project})
    if project is not None:assert out['project']==project
    if captureOnly=='before':fixture.write_text(json.dumps(out['project'],sort_keys=True))
    im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
    name=kind+('-after' if mode else '-before')+'.png';im.save(OUT/name);captures.append({'mode':mode,'ms':out['ms'],'file':name,'info':out['info'],'components':out['componentCount'],'estimateJOD':out['estimateJOD']})
    imgs.append(im);times.append(out['ms'])
    if mode:assert out["info"]["fabricSurface"]["mode"]=="scaled-cloth-sheen" and out["info"]["fabricSurface"]["pieces"]>0,out["info"]
    print(kind,'after' if mode else 'before','render ms',round(out['ms']),'fabric',out['info'].get('fabricSurface','legacy'),flush=True)
   if captureOnly:
    if captureOnly=='before':
     (OUT/(kind+'-before-info.json')).write_text(json.dumps(captures[0],indent=2));continue
    old=Image.open(OUT/(kind+'-before.png')).convert('RGB')
    captures.insert(0,json.loads((OUT/(kind+'-before-info.json')).read_text()));imgs.insert(0,old);times.insert(0,captures[0]['ms'])
    assert captures[0]['components']==captures[1]['components'] and captures[0]['estimateJOD']==captures[1]['estimateJOD']
   diff=ImageChops.difference(*imgs);assert diff.getbbox()
   pixels=sum(v!=(0,0,0) for v in diff.getdata());mean=ImageStat.Stat(diff).mean;assert pixels>1000 and max(mean)>.02;metrics['rooms'].append({'kind':kind,'captures':captures,'changedPixels':pixels,'meanRGBDiff':mean,'timingRatio':times[1]/times[0]});(OUT/'metrics.json').write_text(json.dumps(metrics,indent=2));print(kind,'changed pixels',pixels,'mean diff',mean,'ratio',times[1]/times[0],flush=True)
  assert not errors and not external,(errors,external)
  metrics['pass']=True;(OUT/('baseline-metrics.json' if captureOnly=='before' else 'metrics.json')).write_text(json.dumps(metrics,indent=2));print('PASS actual PBR material fabric A/B, immutable canonical model/price/BOM/mesh, no orphan canvas/external/page errors',flush=True)
  b.close()
finally:server.shutdown();server.server_close()
