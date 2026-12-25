"""Measured site aperture renderer regression, actual local Chromium WebGL/PBR."""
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
   if u==origin+'/__site__':return r.fulfill(content_type='text/html',body='<!doctype html><canvas id="live" style="width:380px;height:580px"></canvas>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__site__')
  result=pg.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs');const {estimate,bom,validate}=await import('/model.mjs');const {renderPhotographicPreview,preloadMaterialMaps}=await import('/pbr.mjs');const {createRenderer,geometry}=await import('/render.mjs');const features=[{id:'window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},{id:'door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}],rows=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm',budget:7000,features});const selected=rows.find(r=>r.project.pieces.some(p=>p.type==='hob-base'))||rows[0];if(!selected)throw Error('No valid measured options');const p=selected.project;if(validate(p).length)throw Error(validate(p).join(','));window.p=p;const before=JSON.stringify([p,estimate(p),bom(p)]);const site=geometry(p,null,.58,{fullWalls:true}).filter(f=>f.part?.startsWith('site-'));if(!site.some(f=>f.material===13)||!site.some(f=>f.part.startsWith('site-door-')))throw Error('Missing actual frames');const r=createRenderer(document.querySelector('#live'));r.render(p,null,{camera:'eye'});window.r=r;const loaded=await preloadMaterialMaps(),t=performance.now(),styled=renderPhotographicPreview(p,{width:880,height:640,view:'room',styled:true}),time=performance.now()-t,pure=renderPhotographicPreview(p,{width:880,height:640,view:'room',styled:false});return {id:selected.id,pieces:p.pieces.length,loaded,styled,pure,time,site:site.length,same:before===JSON.stringify([p,estimate(p),bom(p)]),canvases:document.querySelectorAll('canvas').length,backend:r.backend};}""")
  assert result['same'] and result['canvases']==1 and result['backend']=='webgl' and result['styled']!=result['pure'];assert len(result['loaded'])==8
  for name,data in [('styled',result['styled']),('pure',result['pure'])]:
   im=Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB');assert im.size==(880,640) and len(im.getcolors(880*640))>100
   if os.getenv('ELKA_SITE_SCREENSHOTS'):im.save('/tmp/elka2-site-measured-'+name+'.png')
  if os.getenv('ELKA_SITE_SCREENSHOTS'):pg.locator('#live').screenshot(path='/tmp/elka2-site-measured-native.png')
  assert not errors and not external,(errors,external);assert not [m for t,m in logs if t=='error' and ('shader' in m.lower() or 'webgl' in m.lower())],logs
  print('PASS actual measured kitchen',result['id'],result['pieces'],'pieces,',result['site'],'site faces, native WebGL + styled/pure PBR, unchanged model/quote/BOM, no external requests or orphan canvases; enhanced render',round(result['time']),'ms in mobile-size Chromium')
  b.close()
finally:httpd.shutdown();httpd.server_close()
