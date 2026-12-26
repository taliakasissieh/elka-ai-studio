"""Local actual model PBR A/B, no provider. One browser per fixture if needed.
 Usage: TAILORED_FIXTURE=living|detail|sectional (default living) python tailored-upholstery-smoke.py [artifact-root]
 Each A/B uses same canonical project, camera, dimensions, quote and geometry budget.
"""
import base64,functools,http.server,threading,pathlib,sys,os,io,json
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
FIXTURE=os.getenv('TAILORED_FIXTURE','living');ENGINE=os.getenv('ELKA_BROWSER','chromium')
OUT=pathlib.Path(os.getenv('TAILORED_PROOF_DIR',str(pathlib.Path(__file__).parent/'tailored-proof')));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':750});errors=[];external=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__tailored__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Tailored actual model A/B</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__tailored__')
  pg.evaluate(r"""async fixture=>{const {planOptions}=await import('/planner.mjs'),{collectionConcept}=await import('/collection-catalogue.mjs'),{estimate,bom}=await import('/model.mjs'),{geometry}=await import('/render.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');await preloadMaterialMaps();const isDetail=fixture!=='living',q=isDetail?collectionConcept(fixture==='sectional'?'sectional':'sofa').project:planOptions({kind:'living',style:'luxury',w:5000,d:4200,h:2700,budget:10000})[0].project,focusId=isDetail?q.pieces[0].id:undefined;
  const invariant=()=>JSON.stringify([q,estimate(q),bom(q)]),before=invariant(),old=geometry(q,null,.58,{tailoredUpholstery:false}),improved=geometry(q,null,.58),changed=f=>f.material===4&&/^(sofa|sectional|lounge-chair)-(seat-|back-(?:cushion-)?\d+$)/.test(f.part||'');if(old.length!==improved.length||JSON.stringify(old.filter(f=>!changed(f)))!==JSON.stringify(improved.filter(f=>!changed(f))))throw Error('Unrelated geometry changed');
  window.run=mode=>{const start=performance.now(),dataURL=renderPhotographicPreview(q,{view:isDetail?'detail':'room',focusId,width:840,height:560,quality:'feature',styled:!isDetail,tailoredUpholstery:mode,seatingFocus:!isDetail}),ms=performance.now()-start,info=lastPhotographicRenderInfo();if(invariant()!==before||document.querySelectorAll('canvas').length)throw Error('Canonical state or canvas changed');return {dataURL,ms,info,faces:improved.length,priceJOD:estimate(q).total};};}""",FIXTURE)
  imgs=[];captures=[]
  for mode in [False,True]:
   out=pg.evaluate("v=>run(v)",mode);im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
   name=f'{ENGINE}-{FIXTURE}-'+('after' if mode else 'before')+'.png';im.save(OUT/name);imgs.append(im);captures.append({k:v for k,v in out.items() if k!='dataURL'})
   print(FIXTURE,'after' if mode else 'before',round(out['ms']),'ms',flush=True)
  diff=ImageChops.difference(*imgs);assert diff.getbbox();pixels=sum(v!=(0,0,0) for v in diff.getdata());mean=ImageStat.Stat(diff).mean;assert pixels>1000 and max(mean)>.02
  assert not errors and not external,(errors,external)
  (OUT/f'{ENGINE}-{FIXTURE}-metrics.json').write_text(json.dumps({'fixture':FIXTURE,'engine':ENGINE,'captures':captures,'changedPixels':pixels,'meanRGBDiff':mean,'pass':True},indent=2))
  print('PASS actual PBR tailored cushion A/B, pixels',pixels,'mean difference',mean,'canonical model/price/BOM stable, no unrelated geometry change, no orphan canvas/external/page errors',flush=True);b.close()
finally:server.shutdown();server.server_close()
