"""Actual local native/PBR measured L-shaped room, no provider. Optional artifact path."""
import base64,functools,http.server,threading,pathlib,sys,os,io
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
  pg=b.new_page(viewport={'width':1000,'height':750});errors=[];external=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__notch__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:840px;height:560px"></canvas>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__notch__')
  pg.evaluate("""async()=>{const {newProject,validate,estimate,bom}=await import('/model.mjs'),{createRenderer,geometry}=await import('/render.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{walkPoseValid}=await import('/walk-camera.mjs');const p=(id,type,x,z,w,d,h,rotation=0,finish='oak')=>({id,type,x,z,w,d,h,rotation,finish});
   window.q={...newProject('custom'),room:{w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1500,d:1200},features:[{id:'window',type:'window',wall:'north',offsetMm:2000,widthMm:1200,sillMm:950,heightMm:1100},{id:'door',type:'door',wall:'west',offsetMm:1600,widthMm:900,sillMm:0,heightMm:2100}]},pieces:[p('wardrobe','wardrobe',3500,0,1200,600,2300),p('sofa','sofa',1700,3050,2200,900,850,180,'sand'),p('table','coffee-table',2000,2000,1100,600,380),p('display','display',4300,1200,900,420,2100,270,'walnut')]};if(validate(q).length)throw Error(validate(q).join(';'));window.before=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]);window.r=createRenderer(document.querySelector('#live'));r.render(q,null,{camera:'top'});window.capture=async({view,force=false})=>{const old=HTMLCanvasElement.prototype.getContext;if(force)HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:old.call(this,k,...args)};try{const pose=r.getWalkState().pose,result=await renderDesignPreview(q,{view,width:840,height:560,quality:'feature',styled:true,...(view==='walk'?{walkPose:pose}:{})});if(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)])!==before||document.querySelectorAll('canvas').length!==1)throw Error('Model or canvas changed');if(view==='walk'&&(!walkPoseValid(q,pose)||JSON.stringify(result.walkPose)!==JSON.stringify(pose)))throw Error('Exact walk mismatch');return result;}finally{HTMLCanvasElement.prototype.getContext=old;}};}""")
  assert pg.evaluate('r.backend')=='webgl';canvas=pg.locator('#live');canvas.screenshot(path='/tmp/elka-v060-native-top.png')
  def capture(view,force=False):
   out=pg.evaluate("v=>capture(v)",{'view':view,'force':force})
   assert out['quality']==('concept' if force else 'enhanced'),out['quality'];im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
   im.save('/tmp/elka-v060-notch-'+view+('-fallback' if force else '')+'.png');return out
  top=capture('overhead');assert top['actualView']=='overhead'
  room=capture('room');assert room.get('notchStylingOmitted') is True and room.get('styled') is False
  assert pg.evaluate('r.enterWalk()');pg.wait_for_timeout(180);canvas.screenshot(path='/tmp/elka-v060-native-walk.png');walk=capture('walk');assert walk['actualView']=='walk'
  fallback=capture('walk',True);assert fallback['actualView']=='walk' and fallback['walkPose']==walk['walkPose']
  assert ImageChops.difference(Image.open('/tmp/elka-v060-native-walk.png').convert('RGB'),Image.open('/tmp/elka-v060-notch-walk-fallback.png').convert('RGB')).getbbox() is None
  assert not errors and not external,(errors,external)
  print('PASS actual native top, enhanced overhead/room/exact walk measured L-shaped model, no optional props, exact native fallback pixels, model/quote/BOM unchanged, no external/page errors',flush=True)
  b.close()
finally:server.shutdown();server.server_close()
