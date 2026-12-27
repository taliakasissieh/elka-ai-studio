"""Local actual clear cabinet glass reflection A/B. No external provider.
 Chromium: four captures assert behind-camera actual furniture edit appears only
 with real reflection. WebKit: fresh process before/after exact same project.
"""
import base64,functools,http.server,threading,pathlib,sys,os,io,json
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
ENGINE=os.getenv('ELKA_BROWSER','chromium');MODE=os.getenv('GLASS_CAPTURE_ONLY','');assert MODE in ('','before','after')
OUT=pathlib.Path(os.getenv('GLASS_PROOF_DIR',str(pathlib.Path(__file__).parent/'glass-reflection-proof'/ENGINE)));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':750});errors=[];external=[];shaderErrors=[]
  pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:shaderErrors.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webgl' in m.text.lower()) else None)
  def route(r):
   if r.request.url==origin+'/__glass__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Actual clear glass reflection A/B</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__glass__')
  saved=json.loads((OUT/'fixture.json').read_text()) if MODE=='after' else None
  fixture=pg.evaluate("""async existing=>{const {validate,estimate,bom,applyEdit}=await import('/model.mjs'),{geometry}=await import('/render.mjs'),{walkPoseValid}=await import('/walk-camera.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');await preloadMaterialMaps();
   const q=existing??{id:'glass-reflection-test',name:'Measured concept room',kind:'custom',room:{w:5000,d:4300,h:2700},pieces:[{id:'display',type:'display',x:1700,z:0,w:1200,d:450,h:2200,rotation:0,finish:'walnut',interior:{front:'glass',shelves:4,drawers:0,hanging:'none',panelMm:18}},{id:'sofa',type:'sofa',x:950,z:3300,w:2400,d:850,h:850,rotation:180,finish:'sand'}]},pose={x:2250,y:1550,z:2000,yaw:Math.PI,pitch:-.05};if(validate(q).length||!walkPoseValid(q,pose))throw Error('Invalid canonical glass reflection fixture');const changed=applyEdit(q,{op:'update',id:'sofa',patch:{finish:'charcoal'}}),models={original:q,changed};
   window.run=({mode,variant})=>{const p=models[variant],before=JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]),start=performance.now(),dataURL=renderPhotographicPreview(p,{view:'walk',walkPose:pose,width:840,height:560,quality:'feature',styled:false,glassSceneReflections:mode}),ms=performance.now()-start,info=lastPhotographicRenderInfo();if(JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)])!==before||document.querySelectorAll('canvas').length)throw Error('Canonical model/canvas changed');return {dataURL,ms,info,pose,estimateJOD:estimate(p).total};};return q;}""",saved)
  if saved is not None:assert saved==fixture
  else:(OUT/'fixture.json').write_text(json.dumps(fixture,indent=2))
  cases=[('original',False),('original',True),('changed',False),('changed',True)] if not MODE else [('original',MODE=='after')]
  captures={}
  for variant,mode in cases:
   out=pg.evaluate("v=>run(v)",{'variant':variant,'mode':mode});name=variant+('-after' if mode else '-before')
   im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
   im.save(OUT/(name+'.png'));info=out['info'];captures[name]={k:v for k,v in out.items() if k!='dataURL'};(OUT/(name+'.json')).write_text(json.dumps(captures[name],indent=2))
   if mode:assert info.get('glassReflection',{}).get('rendered')==1 and info['glassReflection']['mode']=='scene-planar-clear' and info['glassReflection']['paneCount']==2 and info['glassReflection']['maxTargets']==1,info
   else:assert not info.get('glassReflection'),info
   print(ENGINE,name,round(out['ms']),'ms',info.get('glassReflection','ordinary'),flush=True)
  assert not errors and not external and not shaderErrors,(errors,external,shaderErrors)
  def delta(a,b):
   im=ImageChops.difference(Image.open(OUT/(a+'.png')).convert('RGB'),Image.open(OUT/(b+'.png')).convert('RGB'));return {'pixels':sum(v!=(0,0,0) for v in im.getdata()),'mean':ImageStat.Stat(im).mean,'bbox':im.getbbox()}
  if MODE!='before':
   a=delta('original-before','original-after');assert a['pixels']>100 and max(a['mean'])>.01,a
   proof={'A/B':a,'pass':True}
   if not MODE:
    b0=delta('original-before','changed-before');b1=delta('original-after','changed-after');assert b0['pixels']==0 and b1['pixels']>100 and max(b1['mean'])>.002,(b0,b1);proof.update({'behind-camera-off':b0,'behind-camera-on':b1})
   (OUT/'metrics.json').write_text(json.dumps(proof,indent=2));print('PASS actual clear cabinet glass A/B',proof,flush=True)
  b.close()
finally:server.shutdown();server.server_close()
