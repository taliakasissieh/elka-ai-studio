"""Same editable bedroom, actual enhanced room camera and native model, no external calls."""
import base64,io,os,sys,pathlib,functools,http.server,threading,subprocess
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
baseline=os.getenv('BASELINE_REF')
old=subprocess.check_output(['git','show',baseline+':elka2/pbr.mjs'],cwd=APP).decode() if baseline else None
pbr=old
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=httpd.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':393,'height':852},has_touch=True,device_scale_factor=3);errors=[];logs=[];external=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__bed__':return r.fulfill(content_type='text/html',body='<!doctype html><body></body>')
   if old and u==origin+'/pbr-before.mjs':return r.fulfill(content_type='text/javascript',body=pbr)
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__bed__')
  for option in os.getenv('BEDROOM_CASES','rest,suite,storage').split(','):
   view='room'
   result=pg.evaluate("""async ({view,baseline,option,width,height})=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,validate}=await import('/model.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo,photographicCameraPose}=await import('/pbr.mjs'); const {renderPreview}=await import('/render.mjs');const {project}=planOptions({kind:'bedroom',w:5000,d:4000,h:2700,style:'luxury',budget:10000}).find(r=>r.id===option);const bed=project.pieces.find(p=>p.type==='bed');if(validate(project).length)throw Error(validate(project).join(',')); const original=JSON.stringify([project,estimate(project),bom(project)]);await preloadMaterialMaps();const opts={view,width,height,quality:width>=1000?'full':'feature',styled:view==='room',...(view==='detail'?{focusId:bed.id,az:.3,el:.22}:{})};let before=null,msBefore=0;if(baseline){const v=await import('/pbr-before.mjs');const t=performance.now();before=v.renderPhotographicPreview(project,opts);msBefore=performance.now()-t;}const t=performance.now(),after=renderPhotographicPreview(project,opts),msAfter=performance.now()-t,info=lastPhotographicRenderInfo(),native=renderPreview(project,opts);return {before,after,native,msBefore,msAfter,info,pose:photographicCameraPose(project,opts),same:original===JSON.stringify([project,estimate(project),bom(project)]),canvases:document.querySelectorAll('canvas').length};}""",{'view':view,'baseline':bool(old),'option':option,'width':int(os.getenv('BEDROOM_WIDTH','840')),'height':int(os.getenv('BEDROOM_HEIGHT','560'))})
   assert result['same'] and result['canvases']==0
   if option in ('rest','suite'):
    assert result['pose']['inside'] and result['pose']['bedroomFocus']['headboardVisible']
   assert result['info']['ambientOcclusion']=='geometry-depth',result['info']
   images={}
   for key in ('before','after','native'):
    if not result[key]:continue
    im=Image.open(io.BytesIO(base64.b64decode(result[key].split(',')[1]))).convert('RGB');assert im.size==(int(os.getenv('BEDROOM_WIDTH','840')),int(os.getenv('BEDROOM_HEIGHT','560'))) and len(im.getcolors(im.width*im.height))>100
    images[key]=im
    if os.getenv('ELKA_BED_SCREENSHOTS'):im.save('/tmp/elka-bedroom-camera-'+option+'-'+key+'.png')
   if old:
    diff=ImageChops.difference(images['before'],images['after']);print('changed?',bool(diff.getbbox()))
    if option in ('rest','suite'):assert diff.getbbox()
    print('mean absolute RGB difference',ImageStat.Stat(diff).mean,flush=True)
   print(option,{k:v for k,v in result.items() if k not in ['before','after','native']},flush=True)
  assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  b.close()
finally:httpd.shutdown();httpd.server_close()
