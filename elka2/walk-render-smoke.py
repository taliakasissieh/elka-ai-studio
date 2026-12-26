"""Actual isolated native WebGL walkthrough smoke, offline, same canonical model.
Use optional stage/artifact path; no site deployment or provider calls.
"""
import functools,http.server,threading,os,sys,pathlib
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1000,'height':750});errors=[];external=[]
  pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__walk__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:940px;height:680px"></canvas>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__walk__')
  pg.evaluate("""async()=>{const {newProject,estimate,bom,validate}=await import('/model.mjs'),{createRenderer}=await import('/render.mjs'),{walkPoseValid}=await import('/walk-camera.mjs');const piece=(id,type,x,z,w,d,h,rotation=0,finish='oak')=>({id,type,x,z,w,d,h,rotation,finish});
   window.q={...newProject('custom'),room:{w:5000,d:4000,h:2700,columns:[{id:'pillar',x:3200,z:2500,w:300,d:300}],features:[{id:'window',type:'window',wall:'north',offsetMm:2200,widthMm:1200,sillMm:1000,heightMm:1100}]},pieces:[piece('wardrobe','wardrobe',300,0,1600,600,2300),piece('desk','desk',0,1000,1600,600,750,90),piece('sofa','sofa',1000,3050,2200,900,850,180,'sand'),piece('display','display',4000,400,900,420,2200,270,'walnut')]};
   if(validate(q).length)throw Error(validate(q).join(';'));window.before=JSON.stringify([q,estimate(q),bom(q)]);window.events=[];window.r=createRenderer(document.querySelector('#live'),()=>{},{onWalkChange:s=>events.push(s)});r.render(q,null,{camera:'front'});window.walkValid=()=>walkPoseValid(q,r.getWalkState().pose);window.unchanged=()=>before===JSON.stringify([q,estimate(q),bom(q)]);}""")
  assert pg.evaluate('r.backend')=='webgl'
  canvas=pg.locator('#live');prior=pg.evaluate('r.getCameraPose()')
  canvas.screenshot(path='/tmp/elka-v051-walk-prior.png')
  assert pg.evaluate('r.enterWalk()') and pg.evaluate('walkValid()')
  pg.wait_for_timeout(220);start=pg.evaluate('r.getWalkState()');assert start['pose']['y']==1550
  canvas.screenshot(path='/tmp/elka-v051-walk-start.png')
  pg.evaluate("r.walkStep('forward');r.walkStep('turn-left');r.walkStep('look-down')")
  assert pg.evaluate('walkValid()') and pg.evaluate('r.getWalkState()')!=start
  pg.wait_for_timeout(220);canvas.screenshot(path='/tmp/elka-v051-walk-moved.png')
  # Actual walk pose retained through same model redraw; explicit exit restores prior.
  moved=pg.evaluate('r.getWalkState()');pg.evaluate("r.render(structuredClone(q),null,{camera:'walk'})");assert pg.evaluate('r.getWalkState()')==moved
  assert pg.evaluate('r.exitWalk()');pg.wait_for_timeout(220)
  assert pg.evaluate('r.getCameraPose()')==prior
  canvas.screenshot(path='/tmp/elka-v051-walk-restored.png')
  assert pg.evaluate('unchanged()') and not errors and not external,(errors,external)
  for name in ('start','moved'):
   im=Image.open('/tmp/elka-v051-walk-'+name+'.png').convert('RGB');assert len(im.getcolors(im.width*im.height))>100
  assert ImageChops.difference(Image.open('/tmp/elka-v051-walk-start.png').convert('RGB'),Image.open('/tmp/elka-v051-walk-moved.png').convert('RGB')).getbbox()
  assert ImageChops.difference(Image.open('/tmp/elka-v051-walk-prior.png').convert('RGB'),Image.open('/tmp/elka-v051-walk-restored.png').convert('RGB')).getbbox() is None
  print('PASS actual WebGL room walkthrough, measured wall/column, 1550mm, pose movement, same-ID redraw, exact prior pixel restoration, model/quote/BOM unchanged',flush=True)
  b.close()
finally:server.shutdown();server.server_close()
