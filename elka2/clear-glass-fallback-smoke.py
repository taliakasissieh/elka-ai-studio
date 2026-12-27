"""Optional QA: actual Chrome enhanced ordinary clear/custom glass parity with
reflection option on/off, including simulated missing float framebuffer.
Manual run after GPU grant. No runtime/provider changes.
"""
import functools,http.server,threading,pathlib,sys,os
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page();errors=[];external=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__glass_guard__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__glass_guard__')
  result=pg.evaluate("""async()=>{const {applyEdit,estimate,bom}=await import('/model.mjs'),{geometry}=await import('/render.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');await preloadMaterialMaps();
   const q={id:'glass-guard-test',name:'Clear glass conceptual room',kind:'custom',room:{w:5000,d:4300,h:2700},pieces:[{id:'display',type:'display',x:1700,z:0,w:1200,d:450,h:2200,rotation:0,finish:'walnut',interior:{front:'glass',shelves:4,drawers:0,hanging:'none',panelMm:18}},{id:'sofa',type:'sofa',x:950,z:3300,w:2400,d:850,h:850,rotation:180,finish:'sand'}]},pose={x:2250,y:1550,z:2000,yaw:Math.PI,pitch:-.05};
   const run=(p,hideFloat)=>{const old=WebGL2RenderingContext.prototype.getExtension,snapshot=JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]),out=[];try{if(hideFloat)WebGL2RenderingContext.prototype.getExtension=function(k){return k==='EXT_color_buffer_float'?null:old.call(this,k);};for(const mode of [false,true]){const img=renderPhotographicPreview(p,{view:'walk',walkPose:pose,width:840,height:560,quality:'feature',styled:false,ambientOcclusion:false,glassSceneReflections:mode}),info=lastPhotographicRenderInfo();if(info.glassReflection||!img.startsWith('data:image/png;base64,')||document.querySelectorAll('canvas').length)throw Error('Reflection guard/fallback failed');out.push(img);}return out[0]===out[1]&&JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)])===snapshot;}finally{WebGL2RenderingContext.prototype.getExtension=old;}};
   return {unsupported:run(q,true),custom:run(applyEdit(q,{op:'update',id:'display',patch:{glazingProfile:'bronze-smoked'}}),false)};}""")
  assert result=={'unsupported':True,'custom':True} and not errors and not external,(result,errors,external);print('PASS actual unsupported float and bronze pane exact ordinary image parity',result,flush=True);b.close()
finally:server.shutdown();server.server_close()
