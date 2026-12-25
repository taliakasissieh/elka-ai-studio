"""Actual vanity drawer inspection in native and PBR previews; immutable assembly concept."""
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
   if u==origin+'/__vanity__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:380px;height:560px"></canvas>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__vanity__')
  result=pg.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,validate,vanityConceptPlan}=await import('/model.mjs'),{cabinetOperationPlan}=await import('/cabinet-operation.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{renderPreview,createRenderer}=await import('/render.mjs');const q=planOptions({kind:'dressing',style:'luxury',w:4000,d:3300,h:2700,budget:10000}).find(o=>o.id==='linear').project,piece=q.pieces.find(p=>p.type==='vanity');if(validate(q).length)throw Error(validate(q).join(','));const original=JSON.stringify([q,estimate(q),bom(q)]),plan=vanityConceptPlan(piece);await preloadMaterialMaps();const picked=[],renderer=createRenderer(document.querySelector('#live'),id=>picked.push(id));window.r=renderer;window.q=q;window.id=piece.id;window.geometry=(await import('/render.mjs')).geometry;window.picked=picked;
  const snapshots=[],native=[],infos=[],times=[];for(const [fraction,part] of [[0,'vanity-drawer-body-0'],[.55,'vanity-drawer-body-1'],[1,'vanity-drawer-body-0'],[1,'vanity-drawer-body-1'],[1,'vanity-drawer-body-2'],[0,'vanity-drawer-body-2']]){const operations={[piece.id]:{drawer:fraction,drawerParts:[part]}},opts={width:840,height:560,view:'detail',focusId:piece.id,quality:'feature',styled:false,operations};const t=performance.now();snapshots.push(renderPhotographicPreview(q,opts));times.push(performance.now()-t);infos.push(lastPhotographicRenderInfo());native.push(renderPreview(q,opts));renderer.render(q,piece.id,{camera:'orbit',operations});}
  window.ops={[piece.id]:{drawer:1,drawerParts:['vanity-drawer-body-2']}};renderer.render(q,piece.id,{camera:'left',operations:ops});
  return {snapshots,native,infos,times,backend:renderer.backend,same:original===JSON.stringify([q,estimate(q),bom(q)]),canvases:document.querySelectorAll('canvas').length,drawers:plan.drawers,op:cabinetOperationPlan(piece,ops[piece.id])};}""")
  assert result['same'] and result['backend']=='webgl' and result['canvases']==1 and len(result['drawers'])==3
  assert result['snapshots'][0]==result['snapshots'][5] and result['native'][0]==result['native'][5]
  assert len(set(result['snapshots']))==5 and len(set(result['native']))==5
  assert all(info['ambientOcclusion']=='geometry-depth' for info in result['infos'])
  assert set(result['op']['transforms'])=={'vanity-drawer-body-2','vanity-drawer-2'}
  for k in ['snapshots','native']:
   for state,shot in zip(['closed','partial-middle','open-bottom','open-middle','open-top','restored'],result[k]):
    im=Image.open(io.BytesIO(base64.b64decode(shot.split(',')[1]))).convert('RGB');assert im.size==(840,560) and len(im.getcolors(840*560))>100
    if os.getenv('VANITY_OPERATION_SCREENSHOTS'):im.save('/tmp/elka-vanity-operation-'+k+'-'+state+'.png')
  # Left orthographic picking uses actual moved face projection (native model),
  # not a hidden proxy. Its X/Y are unchanged under the drawer translation.
  point=pg.evaluate("""()=>{const f=geometry(q,null,0,{operations:ops}).find(f=>f.id===id&&f.part==='vanity-drawer-2'&&f.n[0]<-.9);const v=f.vs.reduce((a,b)=>a.map((n,i)=>n+b[i]/4),[0,0,0]),r=document.querySelector('#live').getBoundingClientRect(),s=Math.min(r.width*.89/q.room.d,r.height*.89/q.room.h);return [r.left+r.width/2+(v[2]-q.room.d/2)*s,r.top+r.height/2-(v[1]-q.room.h/2)*s]}""")
  pg.mouse.click(*point);assert pg.evaluate('picked.at(-1)')==pg.evaluate('id')
  pg.evaluate("r.dispose()");assert not errors and not external,(errors,external)
  assert not [l for t,l in logs if t=='error' and ('shader' in l.lower() or 'webgl' in l.lower())],logs
  print('PASS real native/PBR vanity closed/partial-middle/open-bottom/middle/top/exact restored; actual moved front picking, immutable project/quote/BOM, no extra canvases or external API. Actual enhanced ms:',[round(x) for x in result['times']],flush=True)
  b.close()
finally:httpd.shutdown();httpd.server_close()
