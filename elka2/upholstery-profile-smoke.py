"""Actual native/enhanced same-project upholstery profile comparison, local maps."""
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
   if u==origin+'/__fabric__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  page.route('**/*',route);page.goto(origin+'/__fabric__')
  for option in os.getenv('UPHOLSTERY_CASES','media,corner').split(','):
   result=page.evaluate("""async option=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,applyEdit}=await import('/model.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{renderPreview}=await import('/render.mjs'),{materialMapKey}=await import('/pbr-materials.mjs');let project=planOptions({kind:'living',style:'luxury',w:5000,d:4200,h:2700,budget:10000}).find(o=>o.id===option).project;const selections=option==='media'?[['sofa','linen-charcoal'],['lounge-chair','boucle-taupe']]:[['sectional','linen-ivory']];const ids=selections.map(([type,profile])=>({id:project.pieces.find(p=>p.type===type).id,type,profile}));for(const {id,type}of ids){project=applyEdit(project,{op:'update',id,patch:{upholsteryProfile:'standard',...(type==='sectional'?{sectionalHand:'right'}:{})}});}
   const snapshot=JSON.stringify([project,estimate(project),bom(project)]);let next=project;for(const {id,profile}of ids)next=applyEdit(next,{op:'update',id,patch:{upholsteryProfile:profile}});const snap2=JSON.stringify([next,estimate(next),bom(next)]),maps=await preloadMaterialMaps(),opts={width:840,height:560,quality:'feature',az:.58,el:.24,styled:true},out={};
   for(const [key,p] of [['standard',project],['custom',next]]){const o=out[key]={};for(const {id,type}of ids){o[type]=renderPhotographicPreview(p,{...opts,view:'detail',focusId:id});o[type+'Info']=lastPhotographicRenderInfo();o[type+'Native']=renderPreview(p,{width:840,height:560,view:'detail',focusId:id});}
    o.room=renderPhotographicPreview(p,{...opts,width:1400,height:900,quality:'full',view:'room'});o.roomInfo=lastPhotographicRenderInfo();}
   let restored=next;for(const {id}of ids)restored=applyEdit(restored,{op:'update',id,patch:{upholsteryProfile:'standard'}});
   return{...out,ids,maps,actualMaps:ids.map(({id,profile})=>({profile,map:materialMapKey(4,next.pieces.find(p=>p.id===id))})),same:snapshot===JSON.stringify([project,estimate(project),bom(project)])&&snap2===JSON.stringify([next,estimate(next),bom(next)]),price:estimate(project).total===estimate(next).total,unquoted:estimate(next).unquotedUpholsteryProfiles,canvases:document.querySelectorAll('canvas').length,restored:JSON.stringify(restored)===JSON.stringify(project)}}""",option)
   print(option,{k:v for k,v in result.items() if k not in ['standard','custom']},flush=True)
   assert result['same'] and result['price'] and result['restored'] and result['canvases']==0 and 'linen' in result['maps'] and 'boucle' in result['maps']
   for m in result['actualMaps']:assert m['map']==m['profile'].split('-')[0]
   for view in ['room']+[i['type'] for i in result['ids']]+[i['type']+'Native' for i in result['ids']]:
    size=(1400,900) if view=='room' else (840,560);images=[]
    for key in ['standard','custom']:
     data=result[key]
     if not view.endswith('Native'):assert data[view+'Info']['ambientOcclusion']=='geometry-depth'
     img=Image.open(io.BytesIO(base64.b64decode(data[view].split(',')[1]))).convert('RGB');assert img.size==size and len(img.getcolors(size[0]*size[1]))>100;images.append(img);img.save(f'/tmp/elka-upholstery-{option}-{view}-{key}.png')
    delta=ImageStat.Stat(ImageChops.difference(*images)).mean;assert max(delta)>.01;print(view,'actual mean RGB difference',delta,flush=True)
  assert not errors and not external,(errors,external)
  browser.close()
finally:server.shutdown();server.server_close()
