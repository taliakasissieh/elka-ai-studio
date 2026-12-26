"""Actual editable entryway furniture composition comparison, same project and zero external requests."""
import base64,io,os,sys,pathlib,functools,http.server,threading,subprocess
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
baseline=os.getenv('BASELINE_REF')
old={}
if baseline:
 for name in ('render.mjs','pbr.mjs','architectural-scene.mjs'):
  old[name]=subprocess.check_output(['git','show',baseline+':elka2/'+name],cwd=APP).decode()
 old['pbr.mjs']=old['pbr.mjs'].replace("from './render.mjs'","from './before-render.mjs'").replace("from './architectural-scene.mjs'","from './before-architectural-scene.mjs'")
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=httpd.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':393,'height':852},has_touch=True,device_scale_factor=3);errors=[];logs=[];external=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__entryway__':return r.fulfill(content_type='text/html',body='<!doctype html><body></body>')
   if u.startswith(origin+'/before-') and u[len(origin+'/before-'):] in old:return r.fulfill(content_type='text/javascript',body=old[u[len(origin+'/before-'):]])
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__entryway__')
  for size in os.getenv('ENTRYWAY_SIZES','840x560,880x560,1400x900').split(','):
   width,height=map(int,size.split('x'))
   result=pg.evaluate("""async ({width,height,baseline,option,roomW,roomD})=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,validate}=await import('/model.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo,photographicCameraPose}=await import('/pbr.mjs'),{renderPreview}=await import('/render.mjs');const {project}=planOptions({kind:'entryway',w:roomW,d:roomD,h:2700,style:'luxury',budget:10000}).find(r=>r.id===option);if(validate(project).length)throw Error(validate(project).join(','));const original=JSON.stringify([project,estimate(project),bom(project)]);await preloadMaterialMaps();const opts={view:'room',width,height,quality:width>=1000?'full':'feature',styled:true,az:.58,el:.24};let before=null;if(baseline){const v=await import('/before-pbr.mjs');before=v.renderPhotographicPreview(project,opts);}const t=performance.now(),after=renderPhotographicPreview(project,opts),ms=performance.now()-t,info=lastPhotographicRenderInfo(),pose=photographicCameraPose(project,opts),pure=width===840?renderPhotographicPreview(project,{...opts,styled:false}):null,native=width===840?renderPreview(project,opts):null;return {before,after,pure,native,ms,info,pose,same:original===JSON.stringify([project,estimate(project),bom(project)]),canvases:document.querySelectorAll('canvas').length,types:project.pieces.map(p=>p.type)};}""",{'width':width,'height':height,'baseline':bool(old) and width==840,'option':os.getenv('ENTRYWAY_OPTION','welcome'),'roomW':int(os.getenv('ENTRYWAY_ROOM_W','3500')),'roomD':int(os.getenv('ENTRYWAY_ROOM_D','2500'))})
   assert result['same'] and result['canvases']==0 and result['pose']['inside'] and result['pose']['entrywayFocus']['principalVisible']
   assert result['info']['ambientOcclusion']=='geometry-depth',result['info']
   for key in ('before','after','pure','native'):
    if not result[key]:continue
    im=Image.open(io.BytesIO(base64.b64decode(result[key].split(',')[1]))).convert('RGB');assert im.size==(width,height) and len(im.getcolors(width*height))>100
    if os.getenv('ENTRYWAY_SCREENSHOTS'):im.save('/tmp/elka-entryway-'+os.getenv('ENTRYWAY_OPTION','welcome')+'-'+size+'-'+key+'.png')
   if result['before']:assert result['before']!=result['after']
   if result['pure']:assert result['pure']!=result['after']
   print(size,{k:v for k,v in result.items() if k not in ['before','after','pure','native']},flush=True)
  assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  b.close()
finally:httpd.shutdown();httpd.server_close()
