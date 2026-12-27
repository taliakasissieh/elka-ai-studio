"""Regenerate only three actual cushions catalogue concepts after verified visual A/B. Preserve all unaffected images and original provenance. No network/provider."""
import base64, functools, hashlib, http.server, io, json, os, pathlib, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
APP=pathlib.Path(__file__).resolve().parent
OUT=APP/'assets'/'catalogue'
SIZE=(320,320)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
manifest_path=OUT/'manifest.json'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=browser.new_page(viewport={'width':1200,'height':850})
  errors=[]; external=[]; shaders=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m:shaders.append(m.text) if m.type=='error' and ('shader' in m.text.lower() or 'webgl' in m.text.lower()) else None)
  def route(r):
   url=r.request.url
   if url==origin+'/__thumb_fixture__': return r.fulfill(content_type='text/html',body='<!doctype html><title>Offline catalogue render fixture</title>')
   if url.startswith(origin+'/') and '/api/' not in url:return r.continue_()
   external.append(url);r.abort()
  page.route('**/*',route);page.goto(origin+'/__thumb_fixture__')
  types=page.evaluate("""async()=>{const {COLLECTION_CATALOGUE}=await import('/collection-catalogue.mjs');return COLLECTION_CATALOGUE.map(e=>e.type)}""")
  chosen=['sofa','sectional','lounge-chair']
  assert len(set(chosen))==len(chosen) and all(t in types for t in chosen), 'Invalid component selection'
  fingerprint=hashlib.sha256(b''.join((APP/n).read_bytes() for n in ('model.mjs','collection-catalogue.mjs','render.mjs','preview.mjs','pbr.mjs','pbr-materials.mjs'))).hexdigest()
  manifest=json.loads(manifest_path.read_text())
  assert manifest.get('size')==list(SIZE) and set(manifest['entries'])==set(types)
  previous=json.loads(json.dumps(manifest))
  untouched={t:hashlib.sha256((OUT/(t+'.webp')).read_bytes()).hexdigest() for t in types if t not in chosen}
  replacements={}
  OUT.mkdir(parents=True,exist_ok=True)
  for kind in chosen:
   result=page.evaluate("""async({type,width,height})=>{const {collectionConcept}=await import('/collection-catalogue.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{detailGeometry}=await import('/render.mjs'),{validate,estimate,bom}=await import('/model.mjs');const {project,piece}=collectionConcept(type),before=JSON.stringify([project,estimate(project),bom(project)]),mesh=detailGeometry(project,{focusId:piece.id});if(validate(project).length||!mesh.faces.length||mesh.faces.some(f=>f.id!==piece.id))throw Error('Invalid isolated geometry');const geometry=JSON.stringify(mesh.faces),result=await renderDesignPreview(project,{view:'detail',focusId:piece.id,width,height,quality:'thumbnail',styled:false});if(JSON.stringify([project,estimate(project),bom(project)])!==before||geometry!==JSON.stringify(detailGeometry(project,{focusId:piece.id}).faces)||document.querySelectorAll('canvas').length)throw Error('Preview mutated model or leaked canvas');return {quality:result.quality,actualView:result.actualView,dataURL:result.dataURL,piece,faceCount:mesh.faces.length,geometry,price:estimate(project).total};}""",{'type':kind,'width':SIZE[0],'height':SIZE[1]})
   assert result['quality']=='enhanced' and result['actualView']=='detail', f"{kind}: enhanced unavailable; no asset saved"
   image=Image.open(io.BytesIO(base64.b64decode(result['dataURL'].split(',',1)[1]))).convert('RGB')
   assert image.size==SIZE and len(image.getcolors(SIZE[0]*SIZE[1]))>100, f'{kind}: unexpected image'
   assert not errors and not external and not shaders,(errors,external,shaders)
   buf=io.BytesIO();image.save(buf,format='WEBP',quality=88,method=6);raw=buf.getvalue()
   assert len(raw)<90000, f'{kind}: asset too large'
   asset=OUT/(kind+'.webp');replacements[kind]=raw
   manifest['entries'][kind]={'path':'assets/catalogue/'+asset.name,'width':SIZE[0],'height':SIZE[1],'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'geometrySha256':hashlib.sha256(result['geometry'].encode()).hexdigest(),'faceCount':result['faceCount'],'piece':result['piece'],'priceJOD':result['price'],'quality':'enhanced','actualView':'detail','rendererSha256':fingerprint}
   old=previous['entries'][kind];new=manifest['entries'][kind]
   assert new['piece']==old['piece'] and new['priceJOD']==old['priceJOD'] and new['faceCount']==old['faceCount']
   assert new['geometrySha256']!=old['geometrySha256'] and new['sha256']!=old['sha256']

   print(f"PASS {kind}: enhanced detail, {len(raw)} bytes, {result['faceCount']} faces",flush=True)
  browser.close()
  assert all(manifest['entries'][t]==previous['entries'][t] for t in untouched)
  assert all(hashlib.sha256((OUT/(t+'.webp')).read_bytes()).hexdigest()==v for t,v in untouched.items())
  for kind,raw in replacements.items(): (OUT/(kind+'.webp')).write_bytes(raw)
  manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2,sort_keys=True)+'\n')

  print('Completed',len(chosen),'actual local concept thumbnails; total manifest entries',len(manifest['entries']))
finally:server.shutdown();server.server_close()
