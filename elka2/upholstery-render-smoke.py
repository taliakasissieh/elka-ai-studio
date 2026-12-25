"""Actual curated full-room rendering, local mobile-size Chromium; no live AI or external assets."""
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
  pg=b.new_page(viewport={'width':393,'height':852},has_touch=True,device_scale_factor=3);errors=[];logs=[];external=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__upholstery__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:380px;height:580px"></canvas>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__upholstery__')
  for kind,dim,option in [('bedroom',[5000,4000,2700],'rest'),('living',[5000,4200,2700],'media'),('dressing',[4000,3300,2700],'linear')]:
   result=pg.evaluate("""async ({kind,dim,option})=>{const {planOptions}=await import('/planner.mjs');const {estimate,bom,validate}=await import('/model.mjs');const {renderDesignPreview}=await import('/preview.mjs');const {createRenderer,geometry}=await import('/render.mjs');const rows=planOptions({kind,w:dim[0],d:dim[1],h:dim[2],style:'warm',budget:10000,storageIntent:kind==='dressing'?'balanced':undefined});const chosen=rows.find(r=>r.id===option)||rows[0];if(!chosen)throw Error('No actual option');const p=chosen.project;if(validate(p).length)throw Error(validate(p).join(','));const before=JSON.stringify([p,estimate(p),bom(p)]);if(!window.r)window.r=createRenderer(document.querySelector('#live'));r.render(p,null,{camera:'eye'});const t=performance.now(),styled=await renderDesignPreview(p,{width:1200,height:800,view:'room',quality:'full',styled:true}),time=performance.now()-t,pure=await renderDesignPreview(p,{width:1200,height:800,view:'room',quality:'full',styled:false});return{id:chosen.id,types:p.pieces.map(p=>p.type),styled,pure,time,same:before===JSON.stringify([p,estimate(p),bom(p)]),canvases:document.querySelectorAll('canvas').length,backend:r.backend};}""",{'kind':kind,'dim':dim,'option':option})
   assert result['same'] and result['canvases']==1 and result['backend']=='webgl'
   assert result['styled']['quality']=='enhanced' and result['pure']['quality']=='enhanced',result
   assert result['styled']['actualView']=='room' and result['pure']['actualView']=='room',result['styled']['actualView']
   assert result['styled']['dataURL']!=result['pure']['dataURL']
   for name,data in [('styled',result['styled']['dataURL']),('pure',result['pure']['dataURL'])]:
    im=Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB');assert im.size==(1200,800) and len(im.getcolors(1200*800))>100
    if os.getenv('ELKA_UPHOLSTERY_SCREENSHOTS'):im.save('/tmp/elka2-upholstery-'+kind+'-'+name+'.png')
   if os.getenv('ELKA_UPHOLSTERY_SCREENSHOTS'):pg.locator('#live').screenshot(path='/tmp/elka2-upholstery-'+kind+'-native.png')
   print('PASS actual',kind,result['id'],result['types'],'styled/pure PBR+native, exact model/quote/BOM and no orphan canvases,',round(result['time']),'ms')
  assert not errors and not external,(errors,external)
  assert not [m for t,m in logs if t=='error' and ('shader' in m.lower() or 'webgl' in m.lower())],logs
  b.close()
finally:httpd.shutdown();httpd.server_close()
