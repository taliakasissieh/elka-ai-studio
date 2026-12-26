"""Actual local PBR measured window shadow A/B, no provider. Optional artifact path.
Runs one room at a time with SHADOW_ROOMS=return,exterior (default return,exterior).
"""
import base64,functools,http.server,threading,pathlib,sys,os,io,time,json,hashlib
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1]).resolve()
ENGINE=os.getenv('ELKA_BROWSER','chromium')
assert ENGINE in ('chromium','webkit')
OUT=pathlib.Path(os.getenv('SHADOW_PROOF_DIR',str(pathlib.Path(__file__).parent/'window-shadow-proof'/ENGINE))).resolve();OUT.mkdir(parents=True,exist_ok=True)
captureOnly=os.getenv('SHADOW_CAPTURE_ONLY','');assert captureOnly in ('','before','after');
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
   if r.request.url==origin+'/__grain__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Measured window shadow actual model A/B</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__grain__')
  pg.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,validate}=await import('/model.mjs'),{geometry}=await import('/render.mjs'),{walkPoseValid}=await import('/walk-camera.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');await preloadMaterialMaps();const fixtures=new Map();window.run=({kind,mode,project})=>{if(project)fixtures.set(kind,project);if(!fixtures.has(kind)){const piece=(id,type,x,z,w,d,h,rotation=0,finish='oak')=>({id,type,x,z,w,d,h,rotation,finish});const q=kind==='return'?{id:'test-return-shadow',name:'Measured return',kind:'custom',room:{w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1800,d:1800},features:[{id:'return-window',type:'window',wall:'notch-horizontal',offsetMm:200,widthMm:1200,sillMm:900,heightMm:1200},{id:'return-door',type:'door',wall:'notch-vertical',offsetMm:200,widthMm:900,sillMm:0,heightMm:2100}]},pieces:[piece('sideboard','sideboard',250,1900,1150,350,750,0,'walnut'),piece('wardrobe','wardrobe',3500,0,1200,600,2300),piece('bench','bench',3500,3200,1200,450,480)]}:{id:'test-exterior-shadow',name:'Measured exterior window',kind:'custom',room:{w:5000,d:4200,h:2700,features:[{id:'window',type:'window',wall:'north',offsetMm:650,widthMm:2100,sillMm:950,heightMm:1250}]},pieces:[piece('sideboard','sideboard',750,100,1800,450,780,0,'walnut'),piece('sofa','sofa',1500,3100,2400,950,850,180,'sand'),piece('table','coffee-table',1950,1850,1200,620,380,0,'oak'),piece('display','display',4400,350,900,420,2100,270,'walnut')]};if(kind==='unmeasured')delete q.room.features;if(validate(q).length)throw Error(validate(q).join(';'));fixtures.set(kind,q);}const pose=kind==='return'?{x:2800,y:1550,z:2650,yaw:Math.atan2(1300-2800,1400-2650),pitch:-.03}:{x:3650,y:1550,z:1100,yaw:Math.atan2(1900-3650,1550-1100),pitch:-.10};if(!walkPoseValid(fixtures.get(kind),pose))throw Error('Walk fixture invalid');const q=fixtures.get(kind),noop=kind==='unmeasured'||kind==='evening',before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),start=performance.now(),dataURL=renderPhotographicPreview(q,{view:'walk',walkPose:pose,width:noop?480:840,height:noop?320:560,quality:noop?'thumbnail':'feature',styled:false,...(kind==='evening'?{lightingMode:'evening'}:{}),measuredWindowSoftShadows:mode}),ms=performance.now()-start,info=lastPhotographicRenderInfo();if(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)])!==before||document.querySelectorAll('canvas').length)throw Error('Model or canvas changed');return {dataURL,ms,info,project:q,componentCount:q.pieces.length,estimateJOD:estimate(q).total};};}""")
  for kind in os.getenv('SHADOW_ROOMS','return,exterior').split(','):
   imgs=[];times=[];captures=[]
   for mode in ([captureOnly=='after'] if captureOnly else [False,True]):
    fixture=OUT/(kind+'-fixture.json')
    project=json.loads(fixture.read_text()) if captureOnly=='after' else None
    out=pg.evaluate("v=>run(v)",{'kind':kind,'mode':mode,'project':project})
    if project is not None:assert out['project']==project
    if captureOnly=='before':fixture.write_text(json.dumps(out['project'],sort_keys=True))
    im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==((480,320) if kind in ('unmeasured','evening') else (840,560)) and len(im.getcolors(im.width*im.height))>100
    name=kind+('-after' if mode else '-before')+'.png';im.save(OUT/name);captures.append({'mode':mode,'ms':out['ms'],'file':name,'info':out['info'],'components':out['componentCount'],'estimateJOD':out['estimateJOD']})
    imgs.append(im);times.append(out['ms'])
    if mode and kind not in ('unmeasured','evening'):assert out["info"]["measuredWindowShadows"]["mode"]=="measured-cubic16" and out["info"]["measuredWindowShadows"]["samples"]==16,out["info"]
    print(kind,'after' if mode else 'before','render ms',round(out['ms']),'grain',out['info'].get('measuredWindowShadows','legacy'),flush=True)
   if captureOnly:
    if captureOnly=='before':
     (OUT/(kind+'-before-info.json')).write_text(json.dumps(captures[0],indent=2));continue
    old=Image.open(OUT/(kind+'-before.png')).convert('RGB')
    captures.insert(0,json.loads((OUT/(kind+'-before-info.json')).read_text()));imgs.insert(0,old);times.insert(0,captures[0]['ms'])
    assert captures[0]['components']==captures[1]['components'] and captures[0]['estimateJOD']==captures[1]['estimateJOD']
   diff=ImageChops.difference(*imgs)
   if kind in ('unmeasured','evening'):
    assert diff.getbbox() is None and all('measuredWindowShadows' not in x['info'] for x in captures);metrics['rooms'].append({'kind':kind,'captures':captures,'changedPixels':0});print(kind,'PASS exact legacy pixel parity',flush=True);continue
   assert diff.getbbox()
   pixels=sum(v!=(0,0,0) for v in diff.getdata());mean=ImageStat.Stat(diff).mean;assert pixels>100 and max(mean)>.005;metrics['rooms'].append({'kind':kind,'captures':captures,'changedPixels':pixels,'meanRGBDiff':mean,'timingRatio':times[1]/times[0]});(OUT/'metrics.json').write_text(json.dumps(metrics,indent=2));print(kind,'changed pixels',pixels,'mean diff',mean,'ratio',times[1]/times[0],flush=True)
  assert not errors and not external,(errors,external)
  metrics['pass']=True;(OUT/('baseline-metrics.json' if captureOnly=='before' else 'metrics.json')).write_text(json.dumps(metrics,indent=2));print('PASS actual PBR measured window shadow A/B, immutable canonical model/price/BOM/mesh, no orphan canvas/external/page errors',flush=True)
  b.close()
finally:server.shutdown();server.server_close()
