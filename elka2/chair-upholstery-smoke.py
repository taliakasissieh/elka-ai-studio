"""Actual old/new chair shape PBR from exact same editable project.
Requires the historical baseline commit in local Git history; fetch it or
explicitly set ELKA_BASELINE_REF to the pre-change render revision.
"""
import base64,io,os,pathlib,functools,http.server,threading,subprocess
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(__file__).parent.resolve()
old=subprocess.check_output(['git','show',os.getenv('ELKA_BASELINE_REF','b25a27f076f0fbf34cc2b88bd0c2fd3101352935')+':elka2/render.mjs'],cwd=APP).decode()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  errors=[];external=[];results={}
  for before in [True,False]:
   page=browser.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
   def route(r):
    u=r.request.url
    if u==origin+'/__chair__':return r.fulfill(content_type='text/html',body='<!doctype html>')
    if before and u==origin+'/render.mjs':return r.fulfill(content_type='text/javascript',body=old)
    if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
    r.continue_()
   page.route('**/*',route);page.goto(origin+'/__chair__')
   result=page.evaluate("""async previous=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom}=await import('/model.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs');const project=previous||planOptions({kind:'dining',style:'luxury',w:4500,d:4500,h:2700,budget:10000}).find(o=>o.id==='service').project;const id=project.pieces.find(p=>p.type==='chair').id,snapshot=JSON.stringify([project,estimate(project),bom(project)]);await preloadMaterialMaps();const opts={width:840,height:560,quality:'feature',az:.58,el:.24,styled:true};const detail=renderPhotographicPreview(project,{...opts,view:'detail',focusId:id}),detailInfo=lastPhotographicRenderInfo();const room=renderPhotographicPreview(project,{...opts,width:1400,height:900,quality:'full',view:'room'}),roomInfo=lastPhotographicRenderInfo();return{detail,room,detailInfo,roomInfo,snapshot,project,same:snapshot===JSON.stringify([project,estimate(project),bom(project)]),canvases:document.querySelectorAll('canvas').length}}""",None if before else results["before"]["project"])
   assert result['same'] and result['canvases']==0
   key='before' if before else 'after';results[key]=result
   for view,size in [('detail',(840,560)),('room',(1400,900))]:
    im=Image.open(io.BytesIO(base64.b64decode(result[view].split(',')[1]))).convert('RGB');assert im.size==size and len(im.getcolors(size[0]*size[1]))>100
    im.save(f'/tmp/elka-chair-{view}-{key}.png')
   print(key,{k:v for k,v in result.items() if k not in ['detail','room','snapshot','project']},flush=True)
   page.close()
  assert results['before']['snapshot']==results['after']['snapshot']
  for view in ['detail','room']:
   assert results['before'][view]!=results['after'][view]
   a,b=[Image.open(f'/tmp/elka-chair-{view}-{key}.png') for key in ['before','after']]
   print(view,'actual pixel delta',ImageStat.Stat(ImageChops.difference(a,b)).mean,flush=True)
  assert not errors and not external,(errors,external)
  browser.close()
finally:server.shutdown();server.server_close()
