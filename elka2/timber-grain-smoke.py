"""Actual local PBR material grain A/B, no provider. Optional artifact path.
Runs one room at a time with GRAIN_ROOMS=kitchen,living (default kitchen,living).
"""
import base64,functools,http.server,threading,pathlib,sys,os,io,time
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':750});errors=[];external=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__grain__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Material grain actual model A/B</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__grain__')
  pg.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom}=await import('/model.mjs'),{geometry}=await import('/render.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');await preloadMaterialMaps();const fixtures=new Map();window.run=({kind,mode})=>{if(!fixtures.has(kind)){const options=planOptions({kind,style:'luxury',w:5000,d:kind==='kitchen'?4000:4200,h:2700,budget:10000});fixtures.set(kind,options[0].project);}const q=fixtures.get(kind),before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),start=performance.now(),dataURL=renderPhotographicPreview(q,{view:'room',width:840,height:560,quality:'feature',styled:true,materialGrain:mode,seatingFocus:kind==='living'}),ms=performance.now()-start,info=lastPhotographicRenderInfo();if(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)])!==before||document.querySelectorAll('canvas').length)throw Error('Model or canvas changed');return {dataURL,ms,info};};}""")
  for kind in os.getenv('GRAIN_ROOMS','kitchen,living').split(','):
   imgs=[];times=[]
   for mode in [False,True]:
    out=pg.evaluate("v=>run(v)",{'kind':kind,'mode':mode})
    im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
    im.save('/tmp/elka-v066-grain-'+kind+('-after' if mode else '-before')+'.png')
    imgs.append(im);times.append(out['ms'])
    if mode:assert out["info"]["materialGrain"]["mode"]=="part-local-fibers" and out["info"]["materialGrain"]["parts"]>0,out["info"]
    print(kind,'after' if mode else 'before','render ms',round(out['ms']),'grain',out['info'].get('materialGrain','legacy'),flush=True)
   diff=ImageChops.difference(*imgs);assert diff.getbbox()
   pixels=sum(v!=(0,0,0) for v in diff.getdata());print(kind,'changed pixels',pixels,'mean diff',ImageStat.Stat(diff).mean,'ratio',times[1]/times[0],flush=True)
  assert not errors and not external,(errors,external)
  print('PASS actual PBR material grain A/B, immutable canonical model/price/BOM/mesh, no orphan canvas/external/page errors',flush=True)
  b.close()
finally:server.shutdown();server.server_close()
