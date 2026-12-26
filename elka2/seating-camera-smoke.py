"""Actual same-model seating/ordinary camera A/B, local rendering only."""
import base64,io,os,pathlib,functools,http.server,threading
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(__file__).parent.resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  errors=[];external=[];page=browser.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   u=r.request.url
   if u==origin+'/__seat__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  page.route('**/*',route);page.goto(origin+'/__seat__')
  for option in os.getenv('SEATING_CASES','media,corner').split(','):
   result=page.evaluate("""async option=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,applyEdit}=await import('/model.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo,photographicViewInfo,photographicCameraPose}=await import('/pbr.mjs');let project=planOptions({kind:'living',style:'luxury',w:5000,d:4200,h:2700,budget:10000}).find(o=>o.id===option).project;const id=project.pieces.find(p=>p.type===(option==='media'?'sofa':'sectional')).id;project=applyEdit(project,{op:'update',id,patch:{upholsteryProfile:option==='media'?'linen-charcoal':'linen-ivory',...(option==='corner'?{sectionalHand:'right'}:{})}});const snapshot=JSON.stringify([project,estimate(project),bom(project)]);await preloadMaterialMaps();const out={};
    for(const [width,height]of [[840,560],[880,560],[1400,900]]){const key=width+'x'+height,opts={width,height,quality:width>=1000?'full':'feature',az:.58,el:.24,view:'room',styled:true};out[key]={};for(const focus of [false,true]){const k=focus?'seating':'ordinary',o={...opts,seatingFocus:focus};out[key][k]={data:renderPhotographicPreview(project,o),info:lastPhotographicRenderInfo(),pose:photographicCameraPose(project,o),view:photographicViewInfo(project,o)};}}
    return{out,same:snapshot===JSON.stringify([project,estimate(project),bom(project)]),canvases:document.querySelectorAll('canvas').length}}""",option)
   assert result['same'] and result['canvases']==0
   for size,data in result['out'].items():
    images=[];w,h=map(int,size.split('x'))
    for key in ['ordinary','seating']:
     x=data[key];assert x['info']['ambientOcclusion']=='geometry-depth'
     if key=='seating':assert x['view']['actualView']=='room' and x['view']['seatingFocus']==x['pose']['seatingFocus']==x['info']['seatingFocus'] and x['pose']['seatingFocus']['seatFit']==1
     else:assert x['pose']['seatingFocus'] is None and x['info']['seatingFocus'] is None
     img=Image.open(io.BytesIO(base64.b64decode(x['data'].split(',')[1]))).convert('RGB');assert img.size==(w,h) and len(img.getcolors(w*h))>100;images.append(img);img.save(f'/tmp/elka-seating-{option}-{size}-{key}.png')
    delta=ImageStat.Stat(ImageChops.difference(*images)).mean;assert max(delta)>.01;print(option,size,'mean RGB delta',delta,'pose',data['seating']['pose'],flush=True)
  assert not errors and not external,(errors,external)
  browser.close()
finally:server.shutdown();server.server_close()
