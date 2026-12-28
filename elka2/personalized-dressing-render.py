"""Two actual concept renders of an injected-proposal fixture, not live AI inference."""
from pathlib import Path
import functools,http.server,threading,sys,json,base64,io,os
from PIL import Image
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2]).resolve()
out.mkdir(parents=True,exist_ok=True)
fixture=json.loads(Path(sys.argv[3]).read_text())
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox'])
  p=b.new_page(viewport={'width':1440,'height':900});errors=[];external=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__proof__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  p.route('**/*',route);p.goto(origin+'/__proof__')
  rows=p.evaluate("""async f=>{const {estimate,validate,bom}=await import('/model.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{photographicCameraPose}=await import('/pbr.mjs');const rows=[];for(const k of ['before','after']){const p=f[k],original=JSON.stringify(p);if(validate(p).length)throw Error('Invalid geometry');const pose=photographicCameraPose(p,{view:'room',width:960,height:640});const result=await renderDesignPreview(p,{view:'room',quality:'feature',width:960,height:640,styled:true,lightingMode:'day'});if(result.quality!=='enhanced'||result.actualView!=='room')throw Error('Enhanced view unverified');if(original!==JSON.stringify(p))throw Error('Render mutated model');rows.push({key:k,pose,price:estimate(p).total,...result});}return rows;}""",fixture)
  assert rows[0]['pose']['position']==rows[1]['pose']['position']
  assert rows[0]['pose']['target']==rows[1]['pose']['target']
  images=[]
  for r in rows:
   img=Image.open(io.BytesIO(base64.b64decode(r.pop('dataURL').split(',')[1]))).convert('RGB')
   assert img.size==(960,640)
   img.save(out/(r['key']+'.png'));images.append(img.tobytes())
  assert images[0]!=images[1] and not errors and not external,(errors,external)
  (out/'metrics.json').write_text(json.dumps(rows,indent=2))
  print('PASS two actual enhanced concept renders with same camera, no external calls or errors')
  b.close()
finally:server.shutdown();server.server_close()
