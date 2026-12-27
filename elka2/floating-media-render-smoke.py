"""Local actual floating-media geometry PBR A/B, native and styled witness. No provider."""
import base64,functools,http.server,threading,pathlib,sys,os,io,json
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
ENGINE=os.getenv('ELKA_BROWSER','chromium');MODE=os.getenv('FLOAT_CAPTURE_ONLY','');assert MODE in ('','before','after')
OUT=pathlib.Path(os.getenv('FLOAT_PROOF_DIR',str(pathlib.Path(__file__).parent/'floating-media-proof'/ENGINE)));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1100,'height':750});errors=[];external=[];shaderErrors=[]
  pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:shaderErrors.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webgl' in m.text.lower()) else None)
  def route(r):
   if r.request.url==origin+'/__floating__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Actual measured cladding A/B</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__floating__')
  saved=json.loads((OUT/'fixture.json').read_text()) if MODE=='after' else None
  fixture=pg.evaluate("""async existing=>{const {newProject,applyEdit,estimate,bom,validate,interiorPlan}=await import('/model.mjs'),{geometry,renderPreview}=await import('/render.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{walkPoseValid}=await import('/walk-camera.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{architecturalContext}=await import('/architectural-scene.mjs');await preloadMaterialMaps();
   let q={...newProject('custom'),kind:'living',room:{w:5000,d:4200,h:2700}};for(const p of [{type:'sofa',id:'sofa',x:1300,z:0,w:2400,h:800,d:950,rotation:0,finish:'sand'},{type:'coffee-table',id:'table',x:1900,z:1550,w:1200,d:620,h:380,rotation:0,finish:'oak'}])q=applyEdit(q,{op:'add',piece:p});const a=applyEdit(q,{op:'add',piece:{type:'floating-media',id:'float',x:1400,z:3750,w:2200,d:450,h:500,y:350,rotation:180,finish:'walnut'}}),models=existing??{before:q,after:a},pose={x:1400,z:1400,y:1550,yaw:.43,pitch:-.20};for(const p of Object.values(models))if(validate(p).length||!walkPoseValid(p,pose))throw Error('invalid model/pose');
   const oldFaces=geometry(models.before,null,.58).filter(f=>f.id),newFaces=geometry(models.after,null,.58).filter(f=>f.id&&f.id!=='float'),clad=geometry(models.after,null,.58).filter(f=>f.id==='float');if(JSON.stringify(oldFaces)!==JSON.stringify(newFaces)||clad.length!==interiorPlan(models.after.pieces.at(-1)).boxes.length*6||estimate(models.before).total!==estimate(models.after).total||!estimate(models.after).excludedItems.some(i=>i.id==='float')||clad.some(f=>f.vs.some(v=>v[1]<350)))throw Error('actual model mismatch');
   if(architecturalContext(models.after,.58,true).mediaScreens.length)throw Error('fake screen');
   window.run=async({variant,kind})=>{const p=models[variant],before=JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]),opts={view:'walk',walkPose:pose,width:840,height:560,quality:'feature',styled:false},start=performance.now();let dataURL,info={};
    if(kind==='native')dataURL=renderPreview(p,opts);else if(kind==='open'){const r=await renderDesignPreview(p,{...opts,view:'detail',focusId:'float',operations:{float:{door:1}}});if(r.quality!=='enhanced')throw Error('Enhanced detail unavailable');dataURL=r.dataURL;}else if(kind==='styled'){const r=await renderDesignPreview(p,{...opts,view:'room',styled:true});if(r.quality!=='enhanced'||r.actualView!=='room')throw Error('Enhanced styled room unavailable');dataURL=r.dataURL;}else{dataURL=renderPhotographicPreview(p,opts);info=lastPhotographicRenderInfo();}
    if(JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)])!==before||document.querySelectorAll('canvas').length)throw Error('canonical change or leaked canvas');
    return {dataURL,ms:performance.now()-start,info,pose,price:estimate(p).total,floatingFaces:variant==='after'?clad.length:0};};return models;}""",saved)
  if saved is not None:assert saved==fixture
  else:(OUT/'fixture.json').write_text(json.dumps(fixture,indent=2))
  cases=[('before','pbr'),('after','pbr'),('after','native'),('after','styled'),('after','open')] if not MODE else [(MODE,'pbr')]
  for variant,kind in cases:
   out=pg.evaluate("v=>run(v)",{'variant':variant,'kind':kind});name=variant+'-'+kind
   im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
   im.save(OUT/(name+'.png'));(OUT/(name+'.json')).write_text(json.dumps({k:v for k,v in out.items() if k!='dataURL'},indent=2))
   print(ENGINE,name,round(out['ms']),'ms',out['floatingFaces'],'actual floating cabinet faces',flush=True)
  assert not errors and not external and not shaderErrors,(errors,external,shaderErrors)
  if MODE!='before':
   d=ImageChops.difference(Image.open(OUT/'before-pbr.png').convert('RGB'),Image.open(OUT/'after-pbr.png').convert('RGB'));proof={'pixels':sum(a!=(0,0,0) for a in d.getdata()),'mean':ImageStat.Stat(d).mean,'bbox':d.getbbox()};assert proof['pixels']>1000
   print('PASS floating cabinet A/B',proof,flush=True);(OUT/'metrics.json').write_text(json.dumps(proof,indent=2))
  b.close()
finally:server.shutdown();server.server_close()
