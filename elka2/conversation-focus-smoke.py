"""Actual local A/B room context, no provider. Mode allows fresh WebKit browser."""
import base64,functools,http.server,threading,pathlib,sys,os,io,json
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
ENGINE=os.getenv('ELKA_BROWSER','chromium');MODE=os.getenv('CONVERSATION_CAPTURE_ONLY','');OPT=os.getenv('CONVERSATION_OPTION','');assert MODE in ('','before','after')
OUT=pathlib.Path(os.getenv('CONVERSATION_PROOF_DIR',str(pathlib.Path(__file__).parent/'conversation-focus-proof'/ENGINE)));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1100,'height':750});errors=[];external=[];shaderErrors=[]
  pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:shaderErrors.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webgl' in m.text.lower()) else None)
  def route(r):
   if r.request.url==origin+'/__conversation__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Actual conversation focus A/B</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__conversation__')
  saved=json.loads((OUT/'fixture.json').read_text()) if MODE=='after' else None
  fixture=pg.evaluate("""async existing=>{const {estimate,bom,validate}=await import('/model.mjs'),{geometry}=await import('/render.mjs'),{planOptions}=await import('/planner.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo,photographicCameraPose}=await import('/pbr.mjs');await preloadMaterialMaps();const arr=planOptions({kind:'living',w:6000,d:5000,h:2700,style:'warm',budget:9000}),models=existing??Object.fromEntries(arr.map(x=>[x.id,x.project]));if(Object.values(models).some(p=>validate(p).length))throw Error('invalid models');
   window.run=({mode,variant,size})=>{const p=models[variant],before=JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]),opts={view:'room',width:Number(size[0]),height:Number(size[1]),quality:'feature',styled:true,lightingMode:'day',conversationFocus:mode},start=performance.now(),dataURL=renderPhotographicPreview(p,opts),ms=performance.now()-start,info=lastPhotographicRenderInfo(),pose=photographicCameraPose(p,opts);if(JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)])!==before||document.querySelectorAll('canvas').length)throw Error('canonical change');return {dataURL,ms,info,pose,estimateJOD:estimate(p).total};};return models;}""",saved)
  if saved is not None:assert saved==fixture
  else:(OUT/'fixture.json').write_text(json.dumps(fixture,indent=2))
  variants=[OPT] if OPT else ['conversation']
  size=tuple(map(int,os.getenv('CONVERSATION_SIZE','960,640').split(',')))
  cases=[(v,m) for v in variants for m in ([False,True] if not MODE else [MODE=='after'])]
  for variant,mode in cases:
   out=pg.evaluate("v=>run(v)",{'variant':variant,'mode':mode,'size':size});name=variant+('-after' if mode else '-before')
   im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==size and len(im.getcolors(size[0]*size[1]))>100
   im.save(OUT/(name+'.png'));info=out['info'];(OUT/(name+'.json')).write_text(json.dumps({k:v for k,v in out.items() if k!='dataURL'},indent=2))
   assert bool(info.get('conversationFocus'))==mode,(variant,mode,info)
   assert out['pose']['inside'] and out['pose']['position'][1]==1.55
   print(ENGINE,name,round(out['ms']),'ms',info.get('conversationFocus','ordinary'),flush=True)
  assert not errors and not external and not shaderErrors,(errors,external,shaderErrors)
  for v in variants:
   if MODE=='before':continue
   d=ImageChops.difference(Image.open(OUT/(v+'-before.png')).convert('RGB'),Image.open(OUT/(v+'-after.png')).convert('RGB'));proof={'pixels':sum(a!=(0,0,0) for a in d.getdata()),'mean':ImageStat.Stat(d).mean,'bbox':d.getbbox()};assert proof['pixels']>1000
   print('PASS',v,proof,flush=True);(OUT/(v+'-metrics.json')).write_text(json.dumps(proof,indent=2))
  b.close()
finally:server.shutdown();server.server_close()
