"""Actual dining room focus, exact previous camera A/B."""
import base64,io,os,pathlib,functools,http.server,threading
from PIL import Image
from playwright.sync_api import sync_playwright
APP=pathlib.Path(__file__).parent.resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=browser.new_page();errors=[];external=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__camera__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if not r.request.url.startswith(origin+'/') or '/api/' in r.request.url:external.append(r.request.url);return r.abort()
   r.continue_()
  page.route('**/*',route);page.goto(origin+'/__camera__')
  for case in os.getenv('DINING_CASES','service:840x560,service:880x560,service:1400x900,four:840x560,six:840x560').split(','):
   option,size=case.split(':');width,height=map(int,size.split('x'))
   result=page.evaluate("""async ({option,width,height})=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom}=await import('/model.mjs'),{photographicCameraPose,photographicViewInfo,renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');const project=planOptions({kind:'dining',style:'luxury',w:4500,d:4500,h:2700,budget:10000}).find(o=>o.id===option).project,snapshot=JSON.stringify([project,estimate(project),bom(project)]);await preloadMaterialMaps();const opts={width,height,view:'room',quality:width>=1000?'full':'feature',az:.58,el:.24,styled:true};const before=renderPhotographicPreview(project,{...opts,diningFocus:false});const after=renderPhotographicPreview(project,opts);return{before,after,pose:photographicCameraPose(project,opts),beforePose:photographicCameraPose(project,{...opts,diningFocus:false}),view:photographicViewInfo(project,opts),info:lastPhotographicRenderInfo(),same:snapshot===JSON.stringify([project,estimate(project),bom(project)]),canvases:document.querySelectorAll('canvas').length}}""",dict(option=option,width=width,height=height))
   print(case,{k:v for k,v in result.items() if k not in ['before','after']},flush=True)
   assert result['same'] and result['canvases']==0 and result['before']!=result['after']
   assert result['pose']['inside'] and result['view']['actualView']=='room' and result['pose']['diningFocus']==result['view']['diningFocus']==result['info']['diningFocus']
   for key in ['before','after']:
    im=Image.open(io.BytesIO(base64.b64decode(result[key].split(',')[1]))).convert('RGB');assert im.size==(width,height) and len(im.getcolors(width*height))>100
    if os.getenv('DINING_SCREENSHOTS'):im.save('/tmp/elka-dining-'+option+'-'+size+'-'+key+'.png')
  assert not errors and not external,(errors,external)
  browser.close()
finally:server.shutdown();server.server_close()
