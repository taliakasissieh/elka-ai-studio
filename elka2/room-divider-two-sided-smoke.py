"""Actual both-sided native and enhanced open divider, no external provider."""
import base64, functools,http.server,threading,pathlib,sys,os,io,json
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve();OUT=pathlib.Path(__file__).parent/'partitioned-office-context-proof'/'both-sides';OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=s.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{s.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page();external=[];errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__fixture__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Actual both-sided divider</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__fixture__')
  pg.evaluate("""async()=>{const {collectionConcept}=await import('/collection-catalogue.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{estimate,bom,bounds,validate}=await import('/model.mjs'),{geometry,renderPreview}=await import('/render.mjs'),{project,piece}=collectionConcept('room-divider'),bb=bounds(piece),before=JSON.stringify([project,estimate(project),bom(project),geometry(project,null,.58)]);
   window.run=async({side,native})=>{const pose={x:bb.x+bb.w/2,y:1550,z:bb.z+bb.d/2+side*1600,yaw:side>0?Math.PI:0,pitch:-.12},opts={view:'walk',walkPose:pose,width:640,height:480,styled:false,quality:'feature'},start=performance.now(),r=native?{dataURL:renderPreview(project,opts),actualView:'walk'}:await renderDesignPreview(project,opts);if(validate(project).length||JSON.stringify([project,estimate(project),bom(project),geometry(project,null,.58)])!==before||document.querySelectorAll('canvas').length)throw Error('canonical mutation');return {...r,ms:performance.now()-start};};}""")
  for side in [-1,1]:
   for native in [False,True]:
    r=pg.evaluate('v=>run(v)',{'side':side,'native':native});assert r['actualView']=='walk' and (native or r['quality']=='enhanced'),r
    img=Image.open(io.BytesIO(base64.b64decode(r['dataURL'].split(',')[1]))).convert('RGB');assert img.size==(640,480) and len(img.getcolors(640*480))>100
    name=('front' if side>0 else 'back')+('-native' if native else '-pbr');img.save(OUT/(name+'.png'));print(name,round(r['ms']),'ms',flush=True)
  assert not external and not errors,(external,errors);b.close()
finally:s.shutdown();s.server_close()
