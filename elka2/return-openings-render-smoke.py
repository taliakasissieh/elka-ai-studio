"""Local actual native and PBR measured inner-return openings. No provider.
 Run each view in a fresh browser for bounded WebKit resources.
 ELKA_BROWSER=chromium|webkit RETURN_VIEW=walk|overhead python return-openings-render-smoke.py [root]
"""
import base64,functools,http.server,threading,pathlib,sys,os,io,json
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
ENGINE=os.getenv('ELKA_BROWSER','chromium');VIEW=os.getenv('RETURN_VIEW','walk')
OUT=pathlib.Path(os.getenv('RETURN_PROOF_DIR',str(pathlib.Path(__file__).parent/'return-render-proof'/ENGINE)));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':750});errors=[];external=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__return__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Measured return openings</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__return__')
  result=pg.evaluate("""async view=>{const {newProject,validate,estimate,bom}=await import('/model.mjs'),{createRenderer,geometry,renderPreview}=await import('/render.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{lastPhotographicRenderInfo}=await import('/pbr.mjs'),{walkPoseValid,moveWalkPose}=await import('/walk-camera.mjs');const piece=(id,type,x,z,w,d,h,rotation=0,finish='oak')=>({id,type,x,z,w,d,h,rotation,finish});
   const q={...newProject('custom'),room:{w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1800,d:1800},features:[{id:'return-window',type:'window',wall:'notch-horizontal',offsetMm:200,widthMm:1200,sillMm:900,heightMm:1200},{id:'return-door',type:'door',wall:'notch-vertical',offsetMm:200,widthMm:900,sillMm:0,heightMm:2100}]},pieces:[piece('sideboard','sideboard',250,1900,1150,350,750,0,'walnut'),piece('wardrobe','wardrobe',3500,0,1200,600,2300),piece('bench','bench',3500,3200,1200,450,480)]};
   if(validate(q).length)throw Error(validate(q).join(';'));const pose={x:2800,y:1550,z:2650,yaw:Math.atan2(1300-2800,1400-2650),pitch:-.03};if(!walkPoseValid(q,pose))throw Error('Fixture walk invalid');
   const gate={x:2180,y:1550,z:650,yaw:-Math.PI/2,pitch:0},step=moveWalkPose(q,gate,{forwardMm:800});if(!walkPoseValid(q,gate)||step.reason!=='wall-boundary'||!step.blocked)throw Error('Notch boundary bypassed');
   const snapshot=JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),opts={view,width:840,height:560,quality:'feature',styled:false,...(view==='walk'?{walkPose:pose}:{})};
   const canvas=document.createElement('canvas');canvas.width=840;canvas.height=560;document.body.appendChild(canvas);const native=createRenderer(canvas,()=>{},{preview:true,pixelRatio:1,walkPose:view==='walk'?pose:undefined,camera:view==='overhead'?'top':'walk'});native.render(q,null,{camera:view==='overhead'?'top':'walk'});const backend=native.backend,nativeURL=canvas.toDataURL('image/png');native.dispose();canvas.remove();if(backend!=='webgl')throw Error('Actual native WebGL unavailable');
   const original=HTMLCanvasElement.prototype.getContext;let fallback;try{HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl2'?null:original.call(this,kind,...args);};fallback=await renderDesignPreview(q,opts);}finally{HTMLCanvasElement.prototype.getContext=original;}
   const enhanced=await renderDesignPreview(q,opts),info=lastPhotographicRenderInfo();if(JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)])!==snapshot||document.querySelectorAll('canvas').length)throw Error('Model or canvas changed');
   if(view==='walk'&&(JSON.stringify(enhanced.walkPose)!==JSON.stringify(pose)||JSON.stringify(fallback.walkPose)!==JSON.stringify(pose)||info.roomIllumination!=='measured-window-bounce'))throw Error('Walk pose/actual measured daylight not preserved: '+JSON.stringify(info));
   return {nativeURL,backend,fallback,enhanced,info,pose,componentCount:q.pieces.length,estimateJOD:estimate(q).total};}""",VIEW)
  assert result['backend']=='webgl' and result['fallback']['quality']=='concept' and result['enhanced']['quality']=='enhanced'
  assert result['fallback']['actualView']==VIEW and result['enhanced']['actualView']==VIEW
  for name,url in [('native',result['nativeURL']),('fallback',result['fallback']['dataURL']),('enhanced',result['enhanced']['dataURL'])]:
   im=Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100;im.save(OUT/f'{VIEW}-{name}.png')
  assert not errors and not external,(errors,external)
  metrics={k:v for k,v in result.items() if k not in ('nativeURL','fallback','enhanced')};metrics.update({'fallbackQuality':result['fallback']['quality'],'enhancedQuality':result['enhanced']['quality'],'pass':True});(OUT/f'{VIEW}-metrics.json').write_text(json.dumps(metrics,indent=2))
  print(ENGINE,VIEW,'PASS actual native WebGL, PBR and forced fallback, no missing-corner access, exact model/estimate/BOM/pose',flush=True);b.close()
finally:server.shutdown();server.server_close()
