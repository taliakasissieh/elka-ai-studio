"""Real local PBR comparison of canonical rectangular and rounded tables."""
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
   if u==origin+'/__table__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  page.route('**/*',route);page.goto(origin+'/__table__')
  for kind in os.getenv('TABLE_PROFILE_CASES','dining,living').split(','):
   result=page.evaluate("""async kind=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,applyEdit}=await import('/model.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');const dining=kind==='dining',project=planOptions({kind,style:'luxury',w:dining?4500:5000,d:dining?4500:4200,h:2700,budget:10000}).find(o=>o.id===(dining?'service':'media')).project;const id=project.pieces.find(p=>p.type===(dining?'dining-table':'coffee-table')).id,snapshot=JSON.stringify([project,estimate(project),bom(project)]),rounded=applyEdit(project,{op:'update',id,patch:{tableProfile:'rounded'}}),snap2=JSON.stringify([rounded,estimate(rounded),bom(rounded)]);await preloadMaterialMaps();const opts={width:840,height:560,quality:'feature',az:.58,el:.24,styled:true},out={};for(const [key,p] of [['before',project],['after',rounded]]){out[key]={detail:renderPhotographicPreview(p,{...opts,view:'detail',focusId:id}),detailInfo:lastPhotographicRenderInfo()};out[key].room=renderPhotographicPreview(p,{...opts,width:1400,height:900,quality:'full',view:'room'});out[key].roomInfo=lastPhotographicRenderInfo();}return{...out,same:snapshot===JSON.stringify([project,estimate(project),bom(project)])&&snap2===JSON.stringify([rounded,estimate(rounded),bom(rounded)]),price:estimate(project).total===estimate(rounded).total,unquoted:estimate(rounded).unquotedTableProfiles,canvases:document.querySelectorAll('canvas').length,restored:JSON.stringify(applyEdit(rounded,{op:'update',id,patch:{tableProfile:'rectangular'}}))===JSON.stringify(project)}}""",kind)
   assert result['same'] and result['price'] and result['restored'] and result['unquoted'] and result['canvases']==0
   print(kind,{k:v for k,v in result.items() if k not in ['before','after']},flush=True)
   for view,size in [('detail',(840,560)),('room',(1400,900))]:
    images=[]
    for key in ['before','after']:
     data=result[key];assert data[view+'Info']['ambientOcclusion']=='geometry-depth'
     im=Image.open(io.BytesIO(base64.b64decode(data[view].split(',')[1]))).convert('RGB');assert im.size==size and len(im.getcolors(size[0]*size[1]))>100;images.append(im)
     im.save(f'/tmp/elka-rounded-{kind}-{view}-{key}.png')
    delta=ImageStat.Stat(ImageChops.difference(*images)).mean;assert max(delta)>.01
    print(view,'actual RGB difference',delta,'style diagnostics',result['after'][view+'Info']['tableStyling'],flush=True)
  assert not errors and not external,(errors,external)
  browser.close()
finally:server.shutdown();server.server_close()
