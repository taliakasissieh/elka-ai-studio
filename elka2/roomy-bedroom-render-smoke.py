"""Actual local enhanced rendering of all three measured bedroom alternatives.
No live AI, external assets, or customer data. Render does not mutate canonical model.
"""
from pathlib import Path
import functools,http.server,threading,sys,os,json,base64,io
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve()
OUT=Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-roomy-bedroom-render'));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
  p=b.new_page(viewport={'width':1440,'height':900});errors=[];external=[];p.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==origin+'/__bedroom_proof__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if r.request.url.startswith(origin+'/') and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);r.abort()
  p.route('**/*',route);p.goto(origin+'/__bedroom_proof__')
  rows=p.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,validate}=await import('/model.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{geometry}=await import('/render.mjs');const opts=planOptions({kind:'bedroom',w:5500,d:4500,h:2700,style:'warm',budget:7000});const out=[];for(const x of opts){const p=x.project,before=JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]);if(validate(p).length||p.pieces.length!==8)throw Error('invalid actual bedroom');const result=await renderDesignPreview(p,{view:'room',quality:'feature',width:960,height:640,styled:true,lightingMode:'day'});if(result.quality!=='enhanced'||result.actualView!=='room')throw Error('Actual enhanced room camera unavailable');if(before!==JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]))throw Error('Render mutated actual model');out.push({id:x.id,label:x.label,price:estimate(p).total,types:p.pieces.map(y=>y.type),...result});}return out;}""")
  assert [x['id'] for x in rows]==['rest','storage','suite']
  assert [x['price'] for x in rows]==[6099.73,6541.17,5742.23]
  hashes=[]
  for row in rows:
   img=Image.open(io.BytesIO(base64.b64decode(row.pop('dataURL').split(',')[1]))).convert('RGB')
   assert img.size==(960,640) and len(img.getcolors(960*640))>500
   img.save(OUT/(row['id']+'.png'));hashes.append(img.tobytes())
  assert len(set(hashes))==3 and not errors and not external,(errors,external)
  (OUT/'bedroom-render-metrics.json').write_text(json.dumps(rows,indent=2))
  print('PASS actual enhanced 3 distinct room renders, canonical prices and geometry unchanged; 960x640 styled concept, no provider',flush=True)
  b.close()
finally:server.shutdown();server.server_close()
