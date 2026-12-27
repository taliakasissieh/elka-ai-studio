"""Actual console drawer inspection in native and PBR previews; immutable assembly concept."""
import base64,io,os,sys,pathlib,functools,http.server,threading
from PIL import Image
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
   if u==origin+'/__console__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:380px;height:560px"></canvas>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__console__')
  result=pg.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,validate,consoleConceptPlan}=await import('/model.mjs'),{cabinetOperationPlan}=await import('/cabinet-operation.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{renderPreview,createRenderer}=await import('/render.mjs');const q=planOptions({kind:'entryway',style:'luxury',w:3500,d:2500,h:2700,budget:10000}).find(o=>o.id==='welcome').project,piece=q.pieces.find(p=>p.type==='console');if(validate(q).length)throw Error(validate(q).join(','));const original=JSON.stringify([q,estimate(q),bom(q)]),plan=consoleConceptPlan(piece);await preloadMaterialMaps();const picked=[],renderer=createRenderer(document.querySelector('#live'),id=>picked.push(id));window.r=renderer;window.q=q;window.id=piece.id;window.geometry=(await import('/render.mjs')).geometry;window.picked=picked;
  const snapshots=[],native=[],infos=[],times=[];for(const [fraction,part] of [[0,'console-drawer-body-0'],[.55,'console-drawer-body-0'],[1,'console-drawer-body-0'],[1,'console-drawer-body-1'],[0,'console-drawer-body-1']]){const operations={[piece.id]:{drawer:fraction,drawerParts:[part]}},opts={width:840,height:560,view:'detail',focusId:piece.id,quality:'feature',styled:false,operations};const t=performance.now();snapshots.push(renderPhotographicPreview(q,opts));times.push(performance.now()-t);infos.push(lastPhotographicRenderInfo());native.push(renderPreview(q,opts));renderer.render(q,piece.id,{camera:'orbit',operations});}
  window.ops={[piece.id]:{drawer:1,drawerParts:['console-drawer-body-1']}};renderer.render(q,piece.id,{camera:'front',operations:ops});
  return {snapshots,native,infos,times,backend:renderer.backend,same:original===JSON.stringify([q,estimate(q),bom(q)]),canvases:document.querySelectorAll('canvas').length,drawers:plan.drawers,op:cabinetOperationPlan(piece,ops[piece.id])};}""")
  assert result['same'] and result['backend']=='webgl' and result['canvases']==1 and len(result['drawers'])==2
  assert result['snapshots'][0]==result['snapshots'][4] and result['native'][0]==result['native'][4]
  assert len(set(result['snapshots']))==4 and len(set(result['native']))==4
  assert all(info['ambientOcclusion']=='geometry-depth' for info in result['infos'])
  assert set(result['op']['transforms'])=={'console-drawer-body-1','console-drawer-1'}
  for k in ['snapshots','native']:
   for state,shot in zip(['closed','partial-left','open-left','open-right','restored'],result[k]):
    im=Image.open(io.BytesIO(base64.b64decode(shot.split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
    if os.getenv('CONSOLE_OPERATION_SCREENSHOTS'):im.save('/tmp/elka-console-operation-'+k+'-'+state+'.png')
  # Front orthographic picking uses actual moved face projection (native model),
  # not a hidden proxy. Its X/Y are unchanged under the drawer translation.
  point=pg.evaluate("""()=>{const f=geometry(q,null,0,{operations:ops}).find(f=>f.id===id&&f.part==='console-drawer-1'&&f.n[2]>.9);const v=f.vs.reduce((a,b)=>a.map((n,i)=>n+b[i]/4),[0,0,0]),r=document.querySelector('#live').getBoundingClientRect(),s=Math.min(r.width*.89/q.room.w,r.height*.89/q.room.h);return [r.left+r.width/2+(v[0]-q.room.w/2)*s,r.top+r.height/2-(v[1]-q.room.h/2)*s]}""")
  pg.mouse.click(*point);assert pg.evaluate('picked.at(-1)')==pg.evaluate('id')
  pg.evaluate("r.dispose()");assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  print('PASS real native/PBR console closed/partial-left/open-left/open-right/exact restored; actual moved front picking, immutable project/quote/BOM, no extra canvases or external API. Actual enhanced ms:',[round(x) for x in result['times']],flush=True)
  b.close()
finally:httpd.shutdown();httpd.server_close()
