"""Actual optional local measured dining place settings and coffee styling."""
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
   if u==origin+'/__table__':return r.fulfill(content_type='text/html',body='<!doctype html><body></body>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__table__')
  cases={'formal':('dining',4500,4500,'service',6,0),'four':('dining',4500,4500,'four',4,0),'living':('living',5000,4200,'media',0,1),'misaligned':('dining',4500,4500,'service',5,0)}
  for scenario in os.getenv('TABLE_CASES','formal,four,living,misaligned').split(','):
   kind,w,d,option,seats,coffee=cases[scenario];width,height=map(int,os.getenv('TABLE_SIZE','840x560').split('x'))
   result=pg.evaluate("""async ({scenario,kind,w,d,option,width,height})=>{const {estimate,bom,validate,applyEdit}=await import('/model.mjs'),{planOptions}=await import('/planner.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{tableStylingPlan}=await import('/architectural-scene.mjs'),{renderPreview}=await import('/render.mjs');let q=structuredClone(planOptions({kind,w,d,h:2700,style:'luxury',budget:10000}).find(o=>o.id===option).project);if(scenario==='misaligned'){const chair=q.pieces.find(p=>p.type==='chair');q=applyEdit(q,{op:'update',id:chair.id,patch:{rotation:(chair.rotation+180)%360}});}if(validate(q).length)throw Error(validate(q).join(','));const original=JSON.stringify([q,estimate(q),bom(q)]),plan=tableStylingPlan(q);await preloadMaterialMaps();const opts={width,height,quality:width>=1000?'full':'feature',view:'room',styled:true};let t=performance.now(),before=renderPhotographicPreview(q,{...opts,tableStyling:false}),msBefore=performance.now()-t,beforeInfo=lastPhotographicRenderInfo();t=performance.now();const after=renderPhotographicPreview(q,opts),msAfter=performance.now()-t,info=lastPhotographicRenderInfo();let gates={};if(scenario==='formal'){const id=q.pieces.find(p=>p.type==='display').id,table=q.pieces.find(p=>p.type==='dining-table').id;for(const [name,patch]of [['pure',{styled:false}],['detail',{view:'detail',focusId:table}],['open',{operations:{[id]:{door:1,doorParts:['door-1']}}}]]){renderPhotographicPreview(q,{...opts,...patch});gates[name]=lastPhotographicRenderInfo();}const a=renderPreview(q,opts),b=renderPreview(q,{...opts,tableStyling:false});gates.nativeSame=a===b;}return{before,after,info,beforeInfo,msBefore,msAfter,gates,planned:plan.props.length,same:original===JSON.stringify([q,estimate(q),bom(q)]),canvases:document.querySelectorAll('canvas').length};}""",{'scenario':scenario,'kind':kind,'w':w,'d':d,'option':option,'width':width,'height':height})
   print(scenario,{k:v for k,v in result.items() if k not in ['before','after','gates']},flush=True)
   assert result['same'] and result['canvases']==0 and result['beforeInfo']['tableStyling']['pieces']==0
   info=result['info'];assert info['ambientOcclusion']=='geometry-depth' and info['tableStyling']['settings']==seats and info['tableStyling']['coffeeTables']==coffee and info['tableStyling']['objects']==result['planned']
   assert info['displayStyling']==result['beforeInfo']['displayStyling'],'Display styling independent'
   assert result['before']!=result['after']
   if scenario=='formal':assert result['gates']['nativeSame'] and all(result['gates'][g]['tableStyling']['pieces']==0 for g in ['pure','detail','open'])
   images={}
   for key in ['before','after']:
    im=Image.open(io.BytesIO(base64.b64decode(result[key].split(',')[1]))).convert('RGB');assert im.size==(width,height) and len(im.getcolors(width*height))>100;images[key]=im
    if os.getenv('TABLE_SCREENSHOTS'):im.save('/tmp/elka-table-style-'+scenario+'-'+key+'.png')
   print('Actual mean pixel change',ImageStat.Stat(ImageChops.difference(images['before'],images['after'])).mean,flush=True)
  assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  b.close()
finally:httpd.shutdown();httpd.server_close()
