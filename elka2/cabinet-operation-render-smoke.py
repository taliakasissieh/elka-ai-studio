"""Actual native WebGL and PBR cabinet operation/camera regression; no external API."""
import base64,io,os,sys,pathlib,functools,http.server,threading
from PIL import Image
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=httpd.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':760});errors=[];logs=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__operation__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:900px;height:660px"></canvas>')
   if u.startswith(origin+'/') and '/api/' not in u:return r.continue_()
   r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__operation__')
  pg.evaluate("""async()=>{const {newProject,estimate,bom,validate}=await import('/model.mjs');const {createRenderer,geometry,renderPreview}=await import('/render.mjs');const {renderPhotographicPreview}=await import('/pbr.mjs');const q=newProject('wardrobe'),piece={...q.pieces[0],x:800,z:800,rotation:0,interior:{front:'glass',shelves:2,drawers:2,hanging:'short',panelMm:18}};window.project={...q,room:{w:4800,d:4000,h:2800},pieces:[piece]};if(validate(project).length)throw Error(validate(project).join(','));window.id=piece.id;window.events=[];window.views=[];window.renderer=createRenderer(document.querySelector('#live'),id=>events.push(id),{onViewChange:k=>views.push(k)});Object.assign(window,{geometry,renderPreview,renderPhotographicPreview,snapshot:()=>JSON.stringify([project,estimate(project),bom(project)])});renderer.render(project,id,{camera:'orbit'});}""")
  assert pg.evaluate("renderer.backend")=='webgl';before=pg.evaluate('snapshot()');canvas=pg.locator('#live')
  closed=canvas.screenshot(path='/tmp/elka2-operation-closed.png')
  pg.evaluate("renderer.render(project,id,{camera:'orbit',operations:{[id]:{door:1,drawer:1,doorParts:['door-1'],drawerParts:['drawer-1']}}})")
  opened=canvas.screenshot(path='/tmp/elka2-operation-open.png');assert opened!=closed
  pg.evaluate("renderer.render(project,id,{camera:'orbit',operations:{[id]:{door:0,drawer:0}}})");assert canvas.screenshot()==closed
  pg.evaluate("window.ops={[id]:{door:1,drawer:1,doorParts:['door-1'],drawerParts:['drawer-1']}};renderer.render(project,id,{camera:'right',operations:ops})")
  # Pick a point on the moved leaf from right orthographic view, not a closed-position proxy.
  point=pg.evaluate("""()=>{const f=geometry(project,null,Math.PI/2,{operations:ops}).find(f=>f.id===id&&f.part==='door-1'&&f.n[0]>.9);const v=f.vs.reduce((a,b)=>a.map((n,i)=>n+b[i]/4),[0,0,0]),r=document.querySelector('#live').getBoundingClientRect(),s=Math.min(r.width*.89/project.room.d,r.height*.89/project.room.h);return [r.left+r.width/2-(v[2]-project.room.d/2)*s,r.top+r.height/2-(v[1]-project.room.h/2)*s]}""")
  pg.mouse.click(*point);assert pg.evaluate('events.at(-1)')==pg.evaluate('id')
  shots={}
  for camera in ['orbit','eye','front','top','left','right','back']:
   pg.evaluate("camera=>renderer.render(project,id,{camera,operations:ops})",camera);shots[camera]=canvas.screenshot(path='/tmp/elka2-operation-'+camera+'.png')
  assert len(set(shots.values()))==7
  pg.evaluate("renderer.render(project,id,{camera:'front',operations:ops})")
  pg.mouse.move(400,320);pg.mouse.down();pg.mouse.move(510,280,steps=6);pg.mouse.up();pg.wait_for_timeout(120);manual=canvas.screenshot();assert manual!=shots['front']
  pg.evaluate("renderer.render(project,id,{camera:'front',operations:ops})");assert canvas.screenshot()==manual
  assert pg.evaluate('views.at(-1)')=='orbit'
  for name in ['renderPreview','renderPhotographicPreview']:
   a=pg.evaluate(f'{name}(project,{{width:800,height:550}})');o=pg.evaluate(f'{name}(project,{{width:800,height:550,operations:ops}})');assert a!=o
   im=Image.open(io.BytesIO(base64.b64decode(o.split(',')[1]))).convert('RGB');assert im.size==(800,550) and len(im.getcolors(800*550))>80;im.save('/tmp/elka2-operation-'+name+'.png')
  assert before==pg.evaluate('snapshot()') and pg.evaluate("document.querySelectorAll('canvas').length")==1
  assert not errors,errors;assert not [m for t,m in logs if t=='error' and ('shader' in m.lower() or 'webgl' in m.lower())],logs
  print('PASS actual WebGL open/close pose restoration, moved-leaf picking, seven distinct camera views, manual orbit persists same camera prop, PBR/native operation PNG, model/quote/BOM unchanged, no leaked canvas')
  b.close()
finally:httpd.shutdown();httpd.server_close()
