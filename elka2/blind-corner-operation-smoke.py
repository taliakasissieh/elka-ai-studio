"""Local actual blind-corner cabinet closed/open same model, room and selected detail."""
import base64,functools,http.server,threading,pathlib,sys,os,io,json
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve();ENGINE=os.getenv('ELKA_BROWSER','chromium');MODE=os.getenv('BLIND_CAPTURE_ONLY','');assert MODE in ('','before','after')
OUT=pathlib.Path(os.getenv('BLIND_PROOF_DIR',str(ROOT/'blind-corner-proof'/ENGINE)));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1100,'height':750});errors=[];external=[];shaderErrors=[]
  pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:shaderErrors.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webgl' in m.text.lower()) else None)
  def route(r):
   if r.request.url==origin+'/__blind__':return r.fulfill(content_type='text/html',body='<!doctype html><title>Actual blind-corner operation</title>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__blind__')
  saved=json.loads((OUT/'fixture.json').read_text()) if MODE=='after' else None
  fixture=pg.evaluate("""async existing=>{const {newProject,applyEdit,estimate,bom,validate,blindCornerPlan}=await import('/model.mjs'),{geometry,detailGeometry,renderPreview}=await import('/render.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{cabinetOperationPlan,cabinetOperationClearance}=await import('/cabinet-operation.mjs'),{resolveOperablePart}=await import('/part-operation.mjs');
   let q={...newProject('custom'),kind:'kitchen',room:{w:4000,d:3500,h:2700}};for(const p of [{id:'blind',type:'blind-corner-base',x:0,z:0,w:1100,h:820,d:600,rotation:0,finish:'walnut'},{id:'side',type:'base',x:0,z:600,w:800,h:820,d:550,rotation:90,finish:'walnut'},{id:'base',type:'base',x:1100,z:0,w:800,h:820,d:600,rotation:0,finish:'walnut'}])q=applyEdit(q,{op:'add',piece:p});q=existing??q;const piece=q.pieces.find(p=>p.id==='blind'),focusId=piece.id,pose={x:1900,y:1550,z:2300,yaw:-2.50,pitch:-.36},openOps={blind:{door:1,doorParts:['door-1']}};if(validate(q).length||cabinetOperationClearance(q,'blind',openOps.blind).warnings.length||resolveOperablePart(piece,'blind-front')||resolveOperablePart(piece,'door-1')?.part!=='door-1')throw Error('invalid actual corner/operation');
   const invariant=()=>JSON.stringify([q,estimate(q),bom(q),geometry(q,null,.58)]),baseline=invariant(),fixed=geometry(q,null,.58).filter(f=>f.id!=='blind'||f.part!=='door-1'),moved=geometry(q,null,.58,{operations:openOps});if(JSON.stringify(fixed)!==JSON.stringify(moved.filter(f=>f.id!=='blind'||f.part!=='door-1')))throw Error('fixed part moved');
   window.run=async({open,kind})=>{const operations=open?openOps:undefined,opts={view:kind==='detail'?'detail':'walk',focusId,walkPose:pose,operations,width:840,height:560,quality:'feature',styled:false},start=performance.now(),result=kind==='native'?{quality:'concept',dataURL:renderPreview(q,opts)}:await renderDesignPreview(q,opts);if(kind!=='native'&&result.quality!=='enhanced')throw Error('not enhanced');if(kind==='room'&&(result.actualView!=='walk'||JSON.stringify(result.walkPose)!==JSON.stringify(pose)))throw Error('actual pose mismatch');if(invariant()!==baseline||document.querySelectorAll('canvas').length)throw Error('canonical drift');
    return {...result,ms:performance.now()-start,faces:detailGeometry(q,{focusId,operations}).faces.length,angle:Math.abs(cabinetOperationPlan(piece,operations?.blind??{}).transforms['door-1']?.angleRadians??0)*180/Math.PI,summary:blindCornerPlan(piece),price:estimate(q).total};};return q;}""",saved)
  # The exact same canonical model and walk camera are used for both renders.
  if saved is not None:assert saved==fixture
  else:(OUT/'fixture.json').write_text(json.dumps(fixture,indent=2))
  cases=[(False,'room'),(True,'room'),(False,'detail'),(True,'detail'),(True,'native')] if not MODE else [(MODE=='after','room')]
  for opened,kind in cases:
   out=pg.evaluate("v=>run(v)",{'open':opened,'kind':kind});name=('after' if opened else 'before')+'-'+kind
   im=Image.open(io.BytesIO(base64.b64decode(out['dataURL'].split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
   im.save(OUT/(name+'.png'));(OUT/(name+'.json')).write_text(json.dumps({k:v for k,v in out.items() if k!='dataURL'},indent=2));print(ENGINE,name,round(out['ms']),'ms',out['faces'],'actual faces',out['angle'],'degrees',flush=True)
  assert not errors and not external and not shaderErrors,(errors,external,shaderErrors)
  if MODE!='before':
   d=ImageChops.difference(Image.open(OUT/'before-room.png').convert('RGB'),Image.open(OUT/'after-room.png').convert('RGB'));proof={'pixels':sum(a!=(0,0,0) for a in d.getdata()),'mean':ImageStat.Stat(d).mean,'bbox':d.getbbox()};assert proof['pixels']>1000
   print('PASS actual blind-corner operation',proof,flush=True);(OUT/'metrics.json').write_text(json.dumps(proof,indent=2))
  b.close()
finally:server.shutdown();server.server_close()
