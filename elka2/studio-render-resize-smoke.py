"""Local actual canvas resize/hidden-tab and camera preset continuity regression.

Runs a small renderer-only harness (same module shipped by the studio), using
real keyboard and pointer events and actual pixels. No API or external assets.
Optional UI shell verification may additionally be performed via the separate
packaged studio artifact test.
"""
import functools,http.server,threading,os,pathlib,io,sys
from PIL import Image
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1]).resolve() if len(sys.argv)>1 else pathlib.Path(__file__).parent.resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=browser.new_page(viewport={'width':820,'height':1180},device_scale_factor=2,has_touch=True);errors=[];external=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   u=r.request.url
   if u==origin+'/__studio_resize__':return r.fulfill(content_type='text/html',body='<!doctype html><style>#stage{width:720px;height:500px}#view{width:100%;height:100%;display:block}</style><section id="stage"><canvas id="view"></canvas></section>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  page.route('**/*',route);page.goto(origin+'/__studio_resize__')
  result=page.evaluate("""async ()=>{const {createRenderer}=await import('/render.mjs'),{newProject,estimate,bom}=await import('/model.mjs');const project=newProject('kitchen'),canvas=document.querySelector('#view');window.model=project;window.canonical=JSON.stringify([project,estimate(project),bom(project)]);window.camera='front';window.events=[];window.r=createRenderer(canvas,()=>{}, {pixelRatio:2,preview:true,onViewChange:v=>{window.camera=v;events.push(v)}});window.canvasRef=canvas;r.render(project,null,{camera});return r.backend;}""")
  assert result=='webgl'
  canvas=page.locator('#view')
  def settle(w=720,h=500):
   page.wait_for_function("""([w,h])=>{const e=document.querySelector('#view'),r=e.getBoundingClientRect();return Math.round(r.width)===w&&Math.round(r.height)===h&&e.width===w*2&&e.height===h*2}""",arg=[w,h],timeout=10000)
   page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  def png():
   b=canvas.screenshot();im=Image.open(io.BytesIO(b)).convert('RGB');assert len(im.getcolors(im.width*im.height))>20;return im.crop((6,6,im.width-6,im.height-6)).tobytes()
  settle();front=png();canvas.focus();page.keyboard.press('ArrowLeft');page.wait_for_function("camera==='orbit' && events.length===1");settle();manual=png();assert manual!=front
  # Simulate actual responsive shell: existing canvas retained while ancestor
  # tab is hidden. The app will pass the current camera on reopen.
  page.evaluate("()=>{document.querySelector('#stage').hidden=true;}");page.wait_for_function("document.querySelector('#view').getBoundingClientRect().width===0")
  page.evaluate("()=>{document.querySelector('#stage').hidden=false;r.render(model,null,{camera});}");settle();assert png()==manual,'manual orbit must not reset on reopened tab'
  # Width/aspect change through panel visibility, then exact original layout.
  page.evaluate("()=>{const e=document.querySelector('#stage');e.style.width='560px';e.style.height='420px';}");settle(560,420);png()
  page.evaluate("()=>{const e=document.querySelector('#stage');e.style.width='720px';e.style.height='500px';}");settle();assert png()==manual
  # Real pointer transition from a deliberate side preset, not only keyboard.
  page.evaluate("()=>{camera='right';r.setView('right');r.render(model,null,{camera});}");settle();side=png();box=canvas.bounding_box();x=box['x']+box['width']*.55;y=box['y']+box['height']*.50
  page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+70,y+25,steps=5);page.mouse.up();page.wait_for_function("camera==='orbit' && events.length===2");settle();dragged=png();assert dragged!=side
  page.evaluate("()=>{document.querySelector('#stage').hidden=true;}");page.wait_for_function("document.querySelector('#view').getBoundingClientRect().width===0")
  page.evaluate("()=>{document.querySelector('#stage').hidden=false;r.render(model,null,{camera});}");settle();assert png()==dragged,'manual drag orbit must survive a re-open'
  assert page.evaluate("""async ()=>{const {estimate,bom}=await import('/model.mjs');return document.querySelector('#view')===canvasRef&&JSON.stringify([model,estimate(model),bom(model)])===canonical&&document.querySelectorAll('canvas').length===1}""")
  page.evaluate("()=>r.dispose()");assert not errors and not external,(errors,external)
  print('PASS actual retained WebGL canvas, 2× backing resize, keyboard and pointer preset-to-orbit camera preserved through hidden/reopened tab/layout resize, exact immutable project/quote/BOM')
  # Actual restored studio shell, not only isolated canvas harness.
  if os.getenv('STUDIO_SHELL_TEST','1')=='1':
   page.goto(origin+'/index.html');page.locator('[data-start="kitchen"]').click()
   design=page.locator('#workspace-tab-design');design.click();page.locator('#view-3d').click()
   view=page.locator('#viewport');view.wait_for(state='visible')
   page.evaluate("()=>{window.liveViewport=document.querySelector('#viewport');window.livePlan=document.querySelector('#plan')}")
   def app_settle():
    page.wait_for_function("""()=>{const e=document.querySelector('#viewport'),r=e.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3200000/Math.max(1,r.width*r.height)));return r.width>0&&r.height>0&&e.width===Math.max(1,Math.round(r.width*ratio))&&e.height===Math.max(1,Math.round(r.height*ratio))}""",timeout=12000)
    page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
   def app_shot():
    raw=view.screenshot();im=Image.open(io.BytesIO(raw)).convert('RGB');assert len(im.getcolors(im.width*im.height))>20;return (im.size,im.crop((6,6,im.width-6,im.height-6)).tobytes())
   page.locator('#camera-front').click();app_settle();snap_front=app_shot();view.focus();page.keyboard.press('ArrowLeft');page.wait_for_function("document.querySelector('#viewport').dataset.cameraMode==='orbit'");app_settle();snap_manual=app_shot();assert snap_manual!=snap_front
   state=page.evaluate("()=>({estimate:document.querySelector('#estimate').textContent,undo:document.querySelector('#undo').disabled,redo:document.querySelector('#redo').disabled,pieces:[...document.querySelector('#piece-select').options].map(o=>[o.value,o.text])})")
   for other in ['#workspace-tab-chat','#workspace-tab-details','#studio-library']:
    page.locator(other).click();view.wait_for(state='hidden');design.click();view.wait_for(state='visible');app_settle();assert page.evaluate("()=>document.querySelector('#viewport')===liveViewport&&document.querySelector('#plan')===livePlan");assert app_shot()==snap_manual,'actual restored studio lost camera pose on reopening design'
   # Orientation change must update actual backing dimensions without
   # replacing the existing renderer or changing the canonical camera mode.
   page.set_viewport_size({'width':1180,'height':820});view.wait_for(state='visible');app_settle();app_shot()
   page.set_viewport_size({'width':820,'height':1180});design.click();view.wait_for(state='visible');app_settle();assert app_shot()==snap_manual
   page.locator('#camera-eye').click();app_settle();assert page.locator('#viewport').get_attribute('data-camera-mode')=='eye'
   page.locator('#workspace-tab-chat').click();design.click();app_settle();assert page.locator('#viewport').get_attribute('data-camera-mode')=='eye'
   after=page.evaluate("()=>({estimate:document.querySelector('#estimate').textContent,undo:document.querySelector('#undo').disabled,redo:document.querySelector('#redo').disabled,pieces:[...document.querySelector('#piece-select').options].map(o=>[o.value,o.text])})")
   assert after==state and not errors and not external,(errors,external)
   print('PASS actual restored studio tablet tabs, Library, orientation resize and camera continuity; same canvas/plan identity and unchanged estimate/history/pieces')
  # Actual new media-wall default, separate from the existing render-preview
  # and explicit user camera. Compare the same exact canonical project to the
  # historical .58 azimuth without changing any furniture.
  page.goto(origin+'/__studio_resize__')
  initial=page.evaluate("""async ()=>{const {createRenderer,defaultNativeOrbit}=await import('/render.mjs'),{planOptions}=await import('/planner.mjs'),{estimate,bom}=await import('/model.mjs');const project=planOptions({kind:'living',style:'luxury',w:5000,d:4200,h:2700,budget:10000}).find(o=>o.id==='media').project;window.media=project;window.mediaSnapshot=JSON.stringify([project,estimate(project),bom(project)]);window.camera='orbit';window.r=createRenderer(document.querySelector('#view'),()=>{},{pixelRatio:2,onViewChange:v=>window.camera=v});r.render(project,null,{camera});return{pose:r.getCameraPose(),expected:defaultNativeOrbit(project),backend:r.backend}}""")
  assert initial['backend']=='webgl' and initial['pose']['az']==initial['expected']['az'] and initial['pose']['az']!=.58
  settle();canvas=page.locator('#view');media_new=canvas.screenshot(path='/tmp/elka-v048-native-media-default.png')
  page.evaluate("()=>{camera='front';r.setView('front');r.render(media,null,{camera})}");settle();assert page.evaluate("()=>r.getCameraPose().az===0&&r.getView()==='front'")
  canvas.focus();page.keyboard.press('ArrowLeft');page.wait_for_function("camera==='orbit'");settle();manual_pose=page.evaluate("()=>r.getCameraPose()")
  page.evaluate("()=>r.render(structuredClone(media),null,{camera})");settle();assert page.evaluate("()=>r.getCameraPose()")==manual_pose
  page.evaluate("()=>r.reset()");settle();assert page.evaluate("()=>r.getCameraPose().az")==initial['pose']['az']
  page.evaluate("()=>{camera='eye';r.setView('eye');r.render(media,null,{camera})}");settle();assert page.evaluate("()=>r.getView()==='eye'&&r.getCameraPose().el===0&&r.getCameraPose().az!==0")
  canonical=page.evaluate("""async ()=>{const {estimate,bom}=await import('/model.mjs');return JSON.stringify([media,estimate(media),bom(media)])===mediaSnapshot}""");assert canonical
  page.evaluate("()=>r.dispose()")
  page.goto(origin+'/__studio_resize__');page.evaluate("""async ()=>{const {createRenderer}=await import('/render.mjs'),{planOptions}=await import('/planner.mjs');const p=planOptions({kind:'living',style:'luxury',w:5000,d:4200,h:2700,budget:10000}).find(o=>o.id==='media').project;window.r=createRenderer(document.querySelector('#view'),()=>{},{pixelRatio:2,az:.58});r.render(p,null,{camera:'orbit'});}""");settle();media_old=page.locator('#view').screenshot(path='/tmp/elka-v048-native-media-legacy.png');assert media_new!=media_old;page.evaluate("()=>r.dispose()")
  assert not errors and not external,(errors,external)
  print('PASS actual initial media-wall default, explicit front/eye/custom azimuth, same-ID manual orbit, reset, no model changes; exact native A/B screenshots')
  browser.close()
finally:server.shutdown();server.server_close()
