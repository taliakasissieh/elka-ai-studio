"""Actual native canvas pointer/touch occlusion test, no provider or deployment.
Run with optional packaged path; local Chromium software WebGL.
"""
import pathlib,sys,os,functools,http.server,threading
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':750},device_scale_factor=1,has_touch=True);errors=[];external=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__part_pick__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:940px;height:680px"></canvas>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__part_pick__')
  pg.evaluate("""async()=>{const {newProject,estimate,bom,validate}=await import('/model.mjs'),{geometry,createRenderer}=await import('/render.mjs');window.q={...newProject('custom'),room:{w:5000,d:4000,h:2700},pieces:[{id:'wardrobe',type:'wardrobe',x:1700,z:1000,w:1600,d:650,h:2300,rotation:0,finish:'oak',interior:{front:'glass',shelves:2,drawers:2,hanging:'short',panelMm:18}}]};if(validate(q).length)throw Error(validate(q).join(';'));
   window.events=[];window.selected=[];window.r=createRenderer(document.querySelector('#live'),id=>selected.push(id),{onPartPick:event=>events.push(event)});r.render(q,null,{camera:'front'});window.before=JSON.stringify([q,estimate(q),bom(q)]);window.unchanged=()=>before===JSON.stringify([q,estimate(q),bom(q)]);
   window.point=(part)=>{const f=geometry(q,null,0).find(f=>f.id==='wardrobe'&&f.part===part&&f.n[2]>.99);if(!f)throw Error('face unavailable');const [x,y]=[0,1].map(i=>f.vs.reduce((n,v)=>n+v[i],0)/f.vs.length),box=document.querySelector('#live').getBoundingClientRect(),scale=Math.min(box.width*.89/q.room.w,box.height*.89/q.room.h);return[x*scale-box.width/2+box.left+(box.width-q.room.w*scale)/2+box.width/2,box.top+box.height/2-(y-q.room.h/2)*scale];};
   window.addBlocker=()=>{const blocker={id:'sofa',type:'sofa',x:1700,z:2500,w:1600,d:900,h:850,rotation:0,finish:'sand'};const p={...q,pieces:[...q.pieces,blocker]};if(validate(p).length)throw Error(validate(p).join(';'));r.render(p,null,{camera:'front'});};
   window.fallback=()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl'?null:old.call(this,k,...args)};try{const c=document.createElement('canvas');c.style.width='400px';c.style.height='300px';document.body.append(c);const rr=createRenderer(c);rr.render(q,null);const out={backend:rr.backend,enabled:rr.setPartPickEnabled(true)};rr.dispose();c.remove();return out}finally{HTMLCanvasElement.prototype.getContext=old;}};}""")
  assert pg.evaluate('r.backend')=='webgl'
  # Begin ordinary selection, then change only opt-in view state.
  pt=pg.evaluate("point('door-1')");pg.touchscreen.tap(*pt)
  assert pg.evaluate("selected.length===1&&selected[0]==='wardrobe'&&events.length===0")
  assert pg.evaluate('r.setPartPickEnabled(true)')
  pg.touchscreen.tap(*pt);assert pg.evaluate("events.at(-1).status==='picked'&&events.at(-1).part==='door-1'&&events.at(-1).kind==='door'&&selected.length===1")
  drawer=pg.evaluate("point('drawer-front-1')");pg.touchscreen.tap(*drawer)
  assert pg.evaluate("events.at(-1).status==='picked'&&events.at(-1).part==='drawer-1'&&events.at(-1).kind==='drawer'&&selected.length===1")
  assert pg.evaluate('unchanged()')
  pg.locator('#live').screenshot(path='/tmp/elka-v054-actual-pick-front.png')
  # A real foreground sofa prevents selecting a drawer behind it.
  pg.evaluate('addBlocker()');pg.touchscreen.tap(*drawer)
  hit=pg.evaluate('events.at(-1)');assert hit['status']=='unavailable' and hit.get('pieceId')=='sofa',hit
  pg.locator('#live').screenshot(path='/tmp/elka-v054-actual-pick-occluded.png')
  # Drag is an orbit gesture, not an operation pick.
  count=pg.evaluate('events.length');pg.mouse.move(*drawer);pg.mouse.down();pg.mouse.move(drawer[0]+65,drawer[1]+25,steps=5);pg.mouse.up()
  assert pg.evaluate('events.length')==count and pg.evaluate("r.getView()==='orbit'")
  assert pg.evaluate('r.enterWalk()');assert not pg.evaluate('r.getPartPickEnabled()');assert not pg.evaluate('r.setPartPickEnabled(true)')
  pg.evaluate('r.exitWalk()');assert pg.evaluate('r.getView()')=='orbit'
  assert pg.evaluate('fallback()')=={'backend':'2d','enabled':False}
  assert not errors and not external,(errors,external)
  print('PASS actual native touch door/drawer picks, foreground actual sofa occlusion, drag orbit, Walk/Canvas2D disallowed, immutable model/quote/BOM, no auto operations',flush=True)
  b.close()
finally:server.shutdown();server.server_close()
