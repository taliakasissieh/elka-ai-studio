"""Actual bounded planar reflection proof on editable rooms, no external calls."""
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
   if u==origin+'/__mirror__':return r.fulfill(content_type='text/html',body='<!doctype html><body></body>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__mirror__')
  for scenario in os.getenv('MIRROR_CASES','vanity,sliding,curated,no-mirror').split(','):
   result=pg.evaluate("""async scenario=>{const {newProject,estimate,bom,validate}=await import('/model.mjs'),{planOptions}=await import('/planner.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo,photographicCameraPose}=await import('/pbr.mjs');let q=structuredClone(newProject('dressing'));q.room={w:4000,d:3300,h:2700};const vanity={id:'v',type:'vanity',x:1400,z:0,w:1200,d:500,h:1800,rotation:0,finish:'oak'},wardrobe={id:'v',type:'wardrobe',x:1200,z:0,w:1600,d:600,h:2400,rotation:0,finish:'walnut',interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'short',panelMm:18}},chair={id:'c',type:'chair',x:1750,z:1900,w:500,d:550,h:840,rotation:180,finish:'sage'},storage={id:'s',type:'sideboard',x:1100,z:2820,w:1800,d:480,h:800,rotation:180,finish:'walnut'};q.pieces=[scenario==='sliding'?wardrobe:vanity,chair,storage,{id:'reflect-target',type:'shelving',x:0,z:1000,w:1150,d:350,h:2200,rotation:90,finish:'walnut'}];if(scenario==='no-mirror')q=structuredClone(planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm',budget:10000})[0].project);if(scenario==='curated')q=structuredClone(planOptions({kind:'dressing',w:4000,d:3300,h:2700,style:'luxury',budget:10000})[0].project);if(validate(q).length)throw Error(validate(q).join(','));const snapshot=JSON.stringify([q,estimate(q),bom(q)]);await preloadMaterialMaps();const opts={width:840,height:560,quality:'feature',view:'room',styled:false};let t=performance.now(),before=renderPhotographicPreview(q,{...opts,sceneReflections:false}),msBefore=performance.now()-t,beforeInfo=lastPhotographicRenderInfo();t=performance.now();const after=renderPhotographicPreview(q,opts),msAfter=performance.now()-t,info=lastPhotographicRenderInfo(),pose=photographicCameraPose(q,opts);let changed=null,changedInfo=null,detail=null,detailInfo=null;let mirrorBounds=null,mirrorOuter=null;if(scenario==='vanity'){const THREE=await import('/vendor/three.module.min.js'),{geometry}=await import('/render.mjs'),cam=new THREE.PerspectiveCamera(pose.fov,840/560,.035,30);cam.position.fromArray(pose.position);cam.quaternion.fromArray(pose.quaternion);cam.updateMatrixWorld();const verts=geometry(q,null,.58).filter(f=>f.part==='vanity-mirror'&&f.n[2]>.9).flatMap(f=>f.vs).map(v=>new THREE.Vector3(...v.map(x=>x/1000)).project(cam));const xs=verts.map(v=>(v.x+1)*420),ys=verts.map(v=>(1-v.y)*280),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);mirrorOuter=[Math.floor(x0)-3,Math.floor(y0)-3,Math.ceil(x1)+3,Math.ceil(y1)+3];mirrorBounds=[Math.round(x0+(x1-x0)*.26),Math.round(y0+(y1-y0)*.26),Math.round(x1-(x1-x0)*.26),Math.round(y1-(y1-y0)*.26)];const clone=structuredClone(q);clone.pieces.find(p=>p.id==='reflect-target').finish='white';changed=renderPhotographicPreview(clone,opts);changedInfo=lastPhotographicRenderInfo();detail=renderPhotographicPreview(q,{...opts,view:'detail',focusId:'v'});detailInfo=lastPhotographicRenderInfo();}return{before,after,changed,detail,info,beforeInfo,changedInfo,detailInfo,mirrorBounds,mirrorOuter,pose,msBefore,msAfter,same:snapshot===JSON.stringify([q,estimate(q),bom(q)]),canvases:document.querySelectorAll('canvas').length};}""",scenario)
   print(scenario,{k:v for k,v in result.items() if k not in ['before','after','changed','detail']},flush=True)
   assert result['same'] and result['canvases']==0 and result['beforeInfo']['reflectionMode']==('standard' if scenario=='no-mirror' else 'studio-example')
   if scenario=='no-mirror':assert result['before']==result['after'] and result['info']['reflectionMode']=='standard'
   if scenario not in ('curated','no-mirror'):
    assert result['info']['reflectionMode']=='scene-planar' and result['info']['mirrorReflection']['rendered']>=1,result['info']
    assert result['before']!=result['after']
   if scenario=='vanity':assert result['changed']!=result['after'] and result['changedInfo']['reflectionMode']=='scene-planar' and result['detailInfo']['reflectionMode']=='studio-example'
   images={}
   for key in ['before','after','changed','detail']:
    if not result[key]:continue
    im=Image.open(io.BytesIO(base64.b64decode(result[key].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
    images[key]=im
    if os.getenv('MIRROR_SCREENSHOTS'):im.save('/tmp/elka-mirror-'+scenario+'-'+key+'.png')
   if scenario=='vanity':
    roi=tuple(result['mirrorBounds']);delta=ImageChops.difference(images['after'].crop(roi),images['changed'].crop(roi));mean=ImageStat.Stat(delta).mean;assert sum(mean)/3>12,(roi,mean);print('Actual mirror interior-only ROI',roi,'mean changed RGB',mean,flush=True)
    outside=ImageChops.difference(images['before'],images['after']);outside.paste((0,0,0),tuple(result['mirrorOuter']));outsideMean=ImageStat.Stat(outside).mean;assert sum(outsideMean)/3<1.0,outsideMean;print('Outside actual mirror bounds mean abs RGB',outsideMean,flush=True)
  assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  b.close()
finally:httpd.shutdown();httpd.server_close()
