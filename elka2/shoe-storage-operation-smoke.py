"""Actual selected shoe cabinet hinge operated view, local native and enhanced."""
import base64,functools,http.server,threading,pathlib,sys,os,io,json
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve();OUT=pathlib.Path(os.getenv('SHOE_OPERATION_PROOF','/tmp/elka-shoe-storage-operation'));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1100,'height':750});errors=[];external=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__island__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Actual selected shoe cabinet</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__island__')
  pg.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,validate}=await import('/model.mjs'),{geometry,detailGeometry,renderPreview}=await import('/render.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{cabinetOperationPlan}=await import('/cabinet-operation.mjs');const project=planOptions({kind:'entryway',w:5000,d:4000,h:2700,style:'luxury',budget:6000}).find(o=>o.id==='storage').project,piece=project.pieces.find(p=>p.type==='shoe-storage'),focusId=piece.id;if(validate(project).length)throw Error('bad fixture');
   const before=JSON.stringify([project,estimate(project),bom(project),geometry(project,null,.58)]);
   window.run=async({open,native})=>{const operations=open?{[focusId]:{door:1,doorParts:['door-1']}}:undefined,detail=detailGeometry(project,{focusId,operations}),opts={view:'detail',focusId,operations,width:840,height:560,quality:'feature',styled:false},op=cabinetOperationPlan(piece,operations?.[focusId]??{});if(open&&(Object.keys(op.transforms).length!==1||detail.faces.filter(f=>f.part==='door-1').length!==6))throw Error('actual hinged door not rendered');
    const start=performance.now(),result=native?{quality:'concept',dataURL:renderPreview(project,opts)}:await renderDesignPreview(project,opts);if(!native&&result.quality!=='enhanced')throw Error('not enhanced');if(before!==JSON.stringify([project,estimate(project),bom(project),geometry(project,null,.58)])||document.querySelectorAll('canvas').length)throw Error('canonical drift');
    return {...result,ms:performance.now()-start,faces:detail.faces.length,travel:Math.abs(op.transforms['door-1']?.angleRadians??0)*180/Math.PI,piece};};}""")
  for open,native in [(False,False),(True,False),(True,True)]:
   out=pg.evaluate("v=>run(v)",{'open':open,'native':native});name=('open' if open else 'closed')+('-native' if native else '-pbr');im=Image.open(io.BytesIO(base64.b64decode(out.pop('dataURL').split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100;im.save(OUT/(name+'.png'));(OUT/(name+'.json')).write_text(json.dumps(out,indent=2));print(name,round(out['ms']),'ms',out['faces'],'faces',out['travel'],'degrees',flush=True)
  assert not errors and not external,(errors,external);assert ImageChops.difference(Image.open(OUT/'closed-pbr.png'),Image.open(OUT/'open-pbr.png')).getbbox();b.close()
finally:server.shutdown();server.server_close()
