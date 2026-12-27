"""Real browser canonical LED lines, visible local diffuse, pure/detail and operation pose."""
import base64,io,os,sys,pathlib,functools,http.server,threading
from PIL import Image
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=httpd.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as p:
  engine=os.getenv('BROWSER','chromium')
  b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':393,'height':852},has_touch=True,device_scale_factor=3);errors=[];external=[];logs=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__light__':return r.fulfill(content_type='text/html',body='<!doctype html><body></body>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__light__')
  for scenario in os.getenv('CASES','glass,closed,opened,openfront,room').split(','):
   result=pg.evaluate("""async scenario=>{const {newProject,validate,estimate,bom,lightingPlan}=await import('/model.mjs'),{planOptions}=await import('/planner.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{renderPreview}=await import('/render.mjs');
    let project,piece,view='detail',operations;
    if(scenario==='room'){project=structuredClone(planOptions({kind:'dressing',w:4000,d:3300,h:2700,style:'luxury',budget:10000})[0].project);for(const p of project.pieces)if(['wardrobe','shelving'].includes(p.type))p.lighting='vertical-led';view='room';}
    else {const q=newProject('wardrobe');piece={...q.pieces[0],x:800,z:800,w:1600,d:650,h:2300,rotation:scenario==='glass'?90:0,finish:'walnut',lighting:'vertical-led',interior:{front:scenario==='glass'?'glass':scenario==='openfront'?'open':'hinged',shelves:2,drawers:0,hanging:'short',panelMm:18}};project={...q,room:{w:6000,d:5000,h:2800},pieces:[piece]};if(scenario==='opened')operations={[piece.id]:{door:1,doorParts:['door-1','door-2']}};}
    if(validate(project).length)throw Error(validate(project).join(','));await preloadMaterialMaps();const off=structuredClone(project);for(const p of off.pieces)if(p.lighting)p.lighting='none';const original=JSON.stringify([project,estimate(project),bom(project)]),opts={view,width:640,height:480,styled:false,quality:'feature',...(piece?{focusId:piece.id}:{}),operations};
    let t=performance.now(),before=renderPhotographicPreview(off,opts),msOff=performance.now()-t;t=performance.now();const after=renderPhotographicPreview(project,opts),msOn=performance.now()-t,info=lastPhotographicRenderInfo(),same=original===JSON.stringify([project,estimate(project),bom(project)]),nativeBefore=renderPreview(off,opts),nativeAfter=renderPreview(project,opts);
    return {before,after,msOff,msOn,info,same,nativeBefore,nativeAfter,canvases:document.querySelectorAll('canvas').length,segments:project.pieces.reduce((n,p)=>n+(lightingPlan(p)?.segments.length||0),0)};}""",scenario)
   info=result['info'];light=info['cabinetLighting']
   print(scenario,{k:v for k,v in result.items() if k not in ['before','after','nativeBefore','nativeAfter']},flush=True)
   assert result['same'] and result['canvases']==0 and result['segments']>0 and light['requested']>=1
   assert info['ambientOcclusion']=='geometry-depth',info
   if scenario=='closed':
    assert light['illuminated']==0 and light['visible']==0 and light['mode']=='surface-lines-only'
    assert result['before']==result['after'] and result['nativeBefore']==result['nativeAfter'],'Opaque closed must show no light'
   else:
    assert light['illuminated']>=1 and light['mode']=='surface-lines+local-diffuse'
    assert result['before']!=result['after']
    # Exact physical 8mm strips can be subpixel or occluded behind actual swung leaves.
    if scenario=='glass':assert result['nativeBefore']!=result['nativeAfter']
    # At a particular concept camera exact 8mm strips may be subpixel or hidden by a gable/leaf.
    # The deterministic mesh test checks their exact dimensions/IDs independently.
   for key in ['before','after','nativeBefore','nativeAfter']:
    im=Image.open(io.BytesIO(base64.b64decode(result[key].split(',')[1]))).convert('RGB')
    assert im.size==(640,480) and len(im.getcolors(640*480))>100
    if os.getenv('ELKA_LED_SCREENSHOTS'):im.save('/tmp/elka-led-'+scenario+'-'+key+'.png')
  assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  b.close()
finally:httpd.shutdown();httpd.server_close()
