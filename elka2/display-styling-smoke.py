"""Actual original local shelf props in editable rooms, not model/BOM/price."""
import base64,io,os,sys,pathlib,functools,http.server,threading
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=httpd.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':393,'height':852},has_touch=True,device_scale_factor=3);errors=[];external=[];logs=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__display__':return r.fulfill(content_type='text/html',body='<!doctype html><body></body>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__display__')
  cases={'living':('living',5000,4200,'media'),'dining':('dining',4500,4500,'service'),'office':('office',3800,3200,'focus'),'foyer':('entryway',3500,2500,'gallery'),'opaque':('living',5000,4200,'media')}
  for scenario in os.getenv('DISPLAY_CASES','living,dining,office,opaque').split(','):
   kind,w,d,option=cases[scenario]
   result=pg.evaluate("""async ({scenario,kind,w,d,option})=>{const {estimate,bom,validate}=await import('/model.mjs'),{planOptions}=await import('/planner.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{architecturalContext}=await import('/architectural-scene.mjs'),{renderPreview}=await import('/render.mjs');const q=structuredClone(planOptions({kind,w,d,h:2700,style:'luxury',budget:10000}).find(o=>o.id===option).project);if(scenario==='opaque')for(const p of q.pieces)if(['display','shelving'].includes(p.type))p.interior={...(p.interior||{shelves:4,drawers:0,hanging:'none',panelMm:18}),front:'hinged'};if(validate(q).length)throw Error(validate(q).join(','));const original=JSON.stringify([q,estimate(q),bom(q)]);await preloadMaterialMaps();const opts={width:840,height:560,quality:'feature',view:'room',styled:true};let t=performance.now(),before=renderPhotographicPreview(q,{...opts,displayStyling:false}),msBefore=performance.now()-t,beforeInfo=lastPhotographicRenderInfo();t=performance.now();const after=renderPhotographicPreview(q,opts),msAfter=performance.now()-t,info=lastPhotographicRenderInfo();let gates={};if(scenario==='living'){const id=q.pieces.find(p=>p.type==='display').id;for(const [name,patch]of [['pure',{styled:false}],['detail',{view:'detail',focusId:id}],['open',{operations:{[id]:{door:1,doorParts:['door-1']}}}]]){const data=renderPhotographicPreview(q,{...opts,...patch});gates[name]={data,info:lastPhotographicRenderInfo()};}const a=renderPreview(q,opts),b=renderPreview(q,{...opts,displayStyling:false});gates.nativeSame=a===b;}return{before,after,info,beforeInfo,msBefore,msAfter,gates,planned:architecturalContext(q).displayProps.length,same:original===JSON.stringify([q,estimate(q),bom(q)]),canvases:document.querySelectorAll('canvas').length};}""",{'scenario':scenario,'kind':kind,'w':w,'d':d,'option':option})
   print(scenario,{k:v for k,v in result.items() if k not in ['before','after','gates']},flush=True)
   assert result['same'] and result['canvases']==0 and result['beforeInfo']['displayStyling']['pieces']==0
   assert result['info']['ambientOcclusion']=='geometry-depth',result['info']
   if scenario=='opaque':assert result['before']==result['after'] and result['info']['displayStyling']['objects']==0
   else:assert result['before']!=result['after'] and result['info']['displayStyling']['pieces']>0 and result['info']['displayStyling']['objects']==result['planned']
   if scenario=='living':
    assert result['gates']['nativeSame'];assert all(result['gates'][g]['info']['displayStyling']['pieces']==0 for g in ['pure','detail','open'])
   images={}
   for key in ['before','after']:
    im=Image.open(io.BytesIO(base64.b64decode(result[key].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100;images[key]=im
    if os.getenv('DISPLAY_SCREENSHOTS'):im.save('/tmp/elka-display-style-'+scenario+'-'+key+'.png')
   if scenario!='opaque':print('Actual mean pixel change',ImageStat.Stat(ImageChops.difference(images['before'],images['after'])).mean,flush=True)
  assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  b.close()
finally:httpd.shutdown();httpd.server_close()
