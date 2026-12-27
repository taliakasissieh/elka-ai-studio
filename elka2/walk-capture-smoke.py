"""Actual local exact viewpoint capture A/B, model-native fallback, no provider.
Run with optional packaged path. Chromium uses local software WebGL2.
"""
import base64,functools,http.server,io,threading,os,sys,pathlib
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':750},device_scale_factor=1);errors=[];external=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__walk_capture__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:940px;height:680px"></canvas>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__walk_capture__')
  pg.evaluate("""async()=>{const {newProject,estimate,bom,validate}=await import('/model.mjs'),{createRenderer,renderPreview}=await import('/render.mjs'),{renderDesignPreview}=await import('/preview.mjs');const piece=(id,type,x,z,w,d,h,rotation=0,finish='oak')=>({id,type,x,z,w,d,h,rotation,finish});
   window.q={...newProject('custom'),room:{w:5000,d:4000,h:2700,columns:[{id:'pillar',x:3200,z:2500,w:300,d:300}],features:[{id:'window',type:'window',wall:'north',offsetMm:2200,widthMm:1200,sillMm:1000,heightMm:1100}]},pieces:[piece('wardrobe','wardrobe',300,0,1600,600,2300),piece('desk','desk',0,1000,1600,600,750,90),piece('sofa','sofa',1000,3050,2200,900,850,180,'sand'),piece('display','display',4000,400,900,420,2200,270,'walnut')]};
   if(validate(q).length)throw Error(validate(q).join(';'));window.before=JSON.stringify([q,estimate(q),bom(q)]);
   window.r=createRenderer(document.querySelector('#live'),()=>{});r.render(q,null,{camera:'front'});if(!r.enterWalk())throw Error('walk not available');window.capture=async(force=false)=>{const old=HTMLCanvasElement.prototype.getContext,pose=r.getWalkState().pose,opts={view:'walk',walkPose:pose,width:940,height:680,styled:false,quality:'feature'};if(force)HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:old.call(this,k,...args)};
   try{const result=await renderDesignPreview(q,opts);if(result.actualView!=='walk'||JSON.stringify(result.walkPose)!==JSON.stringify(pose)||JSON.stringify(r.getWalkState().pose)!==JSON.stringify(pose)||JSON.stringify([q,estimate(q),bom(q)])!==before||document.querySelectorAll('canvas').length!==1)throw Error('capture mismatch');return {...result,native:force?renderPreview(q,opts):null}}finally{HTMLCanvasElement.prototype.getContext=old;}};}""")
  assert pg.evaluate('r.backend')=='webgl';canvas=pg.locator('#live')
  def save(result,name):
   img=Image.open(io.BytesIO(base64.b64decode(result['dataURL'].split(',',1)[1]))).convert('RGB');assert img.size==(940,680) and len(img.getcolors(940*680))>100
   img.save('/tmp/elka-v052-walk-'+name+'.png');return img
  pg.wait_for_timeout(200);canvas.screenshot(path='/tmp/elka-v052-walk-live-a.png')
  a=pg.evaluate('capture(false)');assert a['quality']=='enhanced',a['quality'];im_a=save(a,'enhanced-a')
  pg.evaluate("r.walkStep('right');r.walkStep('turn-right');r.walkStep('look-up')")
  pg.wait_for_timeout(200);canvas.screenshot(path='/tmp/elka-v052-walk-live-b.png')
  c=pg.evaluate('capture(false)');assert c['quality']=='enhanced' and c['walkPose']!=a['walkPose'];im_b=save(c,'enhanced-b')
  assert ImageChops.difference(im_a,im_b).getbbox()
  fallback=pg.evaluate('capture(true)');assert fallback['quality']=='concept' and fallback['reason']=='enhanced-unavailable' and fallback['walkPose']==c['walkPose']
  assert fallback['dataURL']==fallback['native'];im_fallback=save(fallback,'fallback-b')
  actual_live=Image.open('/tmp/elka-v052-walk-live-b.png').convert('RGB')
  assert ImageChops.difference(actual_live,im_fallback).getbbox() is None, 'Expected exact live-native pixel capture'
  assert not errors and not external,(errors,external)
  print('PASS two actual exact enhanced walk snapshots, same native fallback pixels at identical aspect/pose, unchanged live/project/quote/BOM, no external/page errors',flush=True)
  b.close()
finally:server.shutdown();server.server_close()
