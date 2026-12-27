"""Local actual model-derived WebGL PBR rich collection/setting regression; no external inference."""
import base64, io, os, sys, pathlib, functools, http.server, threading
from PIL import Image
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)))
threading.Thread(target=httpd.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':1200,'height':850});errors=[];logs=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__render_fixture__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:900px;height:620px"></canvas>')
   if u.startswith(origin+'/') and '/api/' not in u:return r.continue_()
   r.abort()
  pg.route('**/*',route);pg.goto(origin+'/__render_fixture__')
  pg.evaluate("""async()=>{const {newProject,CATALOG,validate,estimate,bom}=await import('/model.mjs');const {renderPhotographicPreview}=await import('/pbr.mjs');const {createRenderer}=await import('/render.mjs');const make=(id,type,x,z,rotation=0,finish='walnut')=>{const c=CATALOG.find(c=>c.type===type);return{id,type,x,z,w:c.w,d:c.d,h:c.h,rotation,finish}};const room={w:6200,d:5000,h:2800};const designs={living:[make('media','media-wall',1800,0,0,'walnut'),make('section','sectional',1400,2750,180,'sand'),make('coffee','coffee-table',2350,1700,0,'oak'),make('side','side-table',4450,3650,0,'oak'),make('chair','lounge-chair',4850,2200,270,'sage'),make('display','display',500,0,0,'walnut')],bedroom:[make('bed','bed',2200,0,0,'sand'),make('left','bedside',1500,200,0,'oak'),make('right','bedside',4300,200,0,'oak'),make('vanity','vanity',5700,2850,270,'oak'),make('dresser','dresser',600,3500,180,'walnut'),make('closet','wardrobe',0,1000,90,'sand')],entryway:[make('console','console',1500,0,0,'walnut'),make('display','display',4000,0,0,'walnut'),make('bench','bench',0,1100,90,'sand'),make('table','side-table',2500,1700,0,'oak')],kitchen:[make('base','base',0,0,0,'sage'),make('drawer','drawer',600,0,0,'sage'),make('sink','sink',1400,0,0,'sage'),make('oven','oven-tower',2300,0,0,'walnut'),make('fridge','fridge',2900,0,0,'white'),make('wall','wall',0,0,0,'sage'),make('island','island',1600,2000,0,'oak')]};window.events=[];window.renderer=createRenderer(document.querySelector('#live'),id=>events.push(id));window.run=(kind,styled=true)=>{const q={...newProject(kind),room:{...room},pieces:designs[kind].map(x=>({...x,...(x.type==='wall'?{y:1450}:{})}))},issues=validate(q);if(issues.length)throw Error(issues.join(','));const before=JSON.stringify([q,estimate(q),bom(q)]),png=renderPhotographicPreview(q,{width:900,height:620,styled});renderer.render(q,null);if(before!==JSON.stringify([q,estimate(q),bom(q)]))throw Error('model changed');return png};}""")
  assert pg.evaluate("renderer.backend")=='webgl'
  for kind in ['living','bedroom','entryway','kitchen']:
   q=pg.evaluate("kind=>run(kind,true)",kind);im=Image.open(io.BytesIO(base64.b64decode(q.split(',')[1]))).convert('RGB');assert im.size==(900,620) and len(im.getcolors(900*620))>100
   if os.getenv('ELKA_RICH_SCREENSHOTS'):im.save('/tmp/elka2-rich-'+kind+'.png')
   clean=pg.evaluate("kind=>run(kind,false)",kind);assert clean!=q
   if os.getenv('ELKA_RICH_SCREENSHOTS'):Image.open(io.BytesIO(base64.b64decode(clean.split(',')[1]))).save('/tmp/elka2-rich-clean-'+kind+'.png')
  pg.locator('#live').focus();pg.keyboard.press('Enter');assert pg.evaluate('events.length')>0
  assert pg.evaluate("document.querySelectorAll('canvas').length")==1
  assert not errors,errors; assert not [m for t,m in logs if t=='error' and ('shader' in m.lower() or 'webgl' in m.lower())],logs
  print('PASS actual Chromium PBR four rich model rooms, styled/clean distinct, nonblank, unchanged quote/BOM, native keyboard pick, no shader errors or orphan canvases')
  b.close()
finally:httpd.shutdown();httpd.server_close()
