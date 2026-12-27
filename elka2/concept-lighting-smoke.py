"""Offline actual day/evening render A/B including same-pose walkthrough/fallback."""
import base64,functools,http.server,threading,pathlib,sys,os,io
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
BASE=APP.parent/'elka-v054-work'
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP.parent)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=browser.new_page(viewport={'width':1000,'height':750},device_scale_factor=1);errors=[];external=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  root='/'+APP.name+'/'
  def route(r):
   if r.request.url==origin+'/__lighting__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:840px;height:560px"></canvas>')
   if r.request.url.startswith(origin+root) or r.request.url.startswith(origin+'/'+BASE.name+'/'):return r.continue_()
   external.append(r.request.url);r.abort()
  page.route('**/*',route);page.goto(origin+'/__lighting__')
  page.evaluate("""async root=>{const {planOptions}=await import(root+'planner.mjs'),{estimate,bom}=await import(root+'model.mjs'),{createRenderer,renderPreview}=await import(root+'render.mjs'),{renderDesignPreview}=await import(root+'preview.mjs');window.q=planOptions({kind:'living',style:'luxury',w:6000,d:5000,h:2700,budget:10000,features:[{id:'w',wall:'east',type:'window',offsetMm:1300,widthMm:1600,sillMm:1000,heightMm:1100}]})[0].project;window.before=JSON.stringify([q,estimate(q),bom(q)]);window.unchanged=()=>before===JSON.stringify([q,estimate(q),bom(q)]);window.r=createRenderer(document.querySelector('#live'));r.render(q,null,{camera:'orbit'});
  window.capture=async(mode,view='room',force=false)=>{const old=HTMLCanvasElement.prototype.getContext,opts={width:840,height:560,view,quality:'feature',styled:view==='room',...(mode?{lightingMode:mode}:{}),...(view==='walk'?{walkPose:r.getWalkState().pose}:{})};if(force)HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:old.call(this,k,...args)};try{const res=await renderDesignPreview(q,opts);if(mode&&res.lightingMode!==mode)throw Error('lighting mismatch');if(!unchanged()||document.querySelectorAll('canvas').length!==1)throw Error('model or canvas changed');return res}finally{HTMLCanvasElement.prototype.getContext=old;}};
  window.fallback2d=()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl'?null:old.call(this,k,...args)};try{return ['day','evening'].map(lightingMode=>renderPreview(q,{view:'walk',walkPose:r.getWalkState().pose,width:840,height:560,lightingMode}))}finally{HTMLCanvasElement.prototype.getContext=old;}};}""",root)
  assert page.evaluate('r.backend')=='webgl';canvas=page.locator('#live')
  def load(res,name):
   img=Image.open(io.BytesIO(base64.b64decode(res['dataURL'].split(',',1)[1]))).convert('RGB');assert img.size==(840,560) and len(img.getcolors(840*560))>100
   img.save('/tmp/elka-v055-'+name+'.png');return img
  def different(a,b):assert ImageChops.difference(a,b).getbbox()
  canvas.screenshot(path='/tmp/elka-v055-native-day.png')
  pose=page.evaluate('r.getCameraPose()');assert page.evaluate("r.setLightingMode('evening')");page.wait_for_timeout(150);canvas.screenshot(path='/tmp/elka-v055-native-evening.png')
  assert page.evaluate('r.getCameraPose()')==pose
  assert page.evaluate("r.setLightingMode('day')");page.wait_for_timeout(150);canvas.screenshot(path='/tmp/elka-v055-native-day-restored.png')
  a=Image.open('/tmp/elka-v055-native-day.png').convert('RGB');b=Image.open('/tmp/elka-v055-native-evening.png').convert('RGB');different(a,b)
  assert ImageChops.difference(a,Image.open('/tmp/elka-v055-native-day-restored.png').convert('RGB')).getbbox() is None
  day=page.evaluate("capture('day')");night=page.evaluate("capture('evening')");assert day['quality']==night['quality']=='enhanced';da=load(day,'room-day');ni=load(night,'room-evening');different(da,ni)
  # Compare Day to immediately previous renderer in a separate local module graph.
  if BASE.is_dir():
   prev=page.evaluate("""async base=>{const {renderDesignPreview}=await import(base+'preview.mjs');return renderDesignPreview(q,{width:840,height:560,view:'room',quality:'feature',styled:true})}""",'/'+BASE.name+'/')
   assert prev['dataURL']==day['dataURL'], 'Day changed vs v054'
  assert page.evaluate('r.enterWalk()')
  walk=page.evaluate('r.getWalkState().pose');wd=page.evaluate("capture('day','walk')");wn=page.evaluate("capture('evening','walk')");assert wd['quality']==wn['quality']=='enhanced' and wd['walkPose']==wn['walkPose']==walk;different(load(wd,'walk-day'),load(wn,'walk-evening'))
  fb=page.evaluate("capture('evening','walk',true)");assert fb['quality']=='concept' and fb['lightingMode']=='evening' and fb['walkPose']==walk;load(fb,'walk-fallback')
  assert page.evaluate('r.getWalkState().pose')==walk
  a,b=page.evaluate('fallback2d()');assert a!=b;load({'dataURL':a},'canvas2d-day');load({'dataURL':b},'canvas2d-evening')
  assert page.evaluate('unchanged()') and not errors and not external,(errors,external)
  print('PASS exact prior Day pixels, native Day restored, actual PBR room+walk Day/Evening, native/2D fallback, exact pose/quote/BOM, no errors/external',flush=True)
  print('Room mean RGB Day',ImageStat.Stat(da).mean,'Evening',ImageStat.Stat(ni).mean,flush=True)
  browser.close()
finally:server.shutdown();server.server_close()
