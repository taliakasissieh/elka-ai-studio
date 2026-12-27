"""Real browser sliding and mirror wardrobe detail renders; isolated actual geometry, no live AI."""
import base64,io,os,sys,pathlib,functools,http.server,threading
from PIL import Image
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=httpd.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{httpd.server_port}'
try:
 with sync_playwright() as p:
  engine=os.getenv('BROWSER','chromium')
  b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  pg=b.new_page(viewport={'width':393,'height':852},has_touch=True,device_scale_factor=3);errors=[];external=[];pg.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   u=r.request.url
   if u==origin+'/__sliding__':return r.fulfill(content_type='text/html',body='<!doctype html><body></body>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  pg.route('**/*',route);pg.goto(origin+'/__sliding__')
  result=pg.evaluate("""async ()=>{const {newProject,validate,estimate,bom}=await import('/model.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{renderPreview}=await import('/render.mjs');
 const q=newProject('wardrobe'),p={...q.pieces[0],x:800,z:800,w:1600,d:650,h:2300,finish:'walnut',rotation:90,interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'short',panelMm:18}},other={...q.pieces[1],x:3500,z:0};const project={...q,room:{w:6000,d:5000,h:2800},pieces:[p,other]};
 if(validate(project).length)throw Error(validate(project).join(','));const before=JSON.stringify([project,estimate(project),bom(project)]);
 const options={view:'detail',focusId:p.id,width:900,height:760,quality:'full'};
 const pose=(door,part)=>({[p.id]:{door,drawer:0,doorParts:[part]}});
 const closed=await renderDesignPreview(project,{...options,operations:pose(0,'door-1')}),left=await renderDesignPreview(project,{...options,operations:pose(1,'door-1')}),right=await renderDesignPreview(project,{...options,operations:pose(1,'door-2')}),restored=await renderDesignPreview(project,{...options,operations:pose(0,'door-1')});
 const same=before===JSON.stringify([project,estimate(project),bom(project)]);p.interior.front='sliding';const timber=await renderDesignPreview(project,{...options,operations:pose(1,'door-1')});
 p.interior.front='sliding-mirror';const native=renderPreview(project,{...options,operations:pose(1,'door-2')});const room=await renderDesignPreview(project,{view:'room',width:900,height:760,quality:'full',operations:pose(1,'door-2')});
 const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:original.call(this,k,...args)};
 const fallback=await renderDesignPreview(project,{...options,operations:pose(1,'door-2')});HTMLCanvasElement.prototype.getContext=original;
 return {closed,left,right,restored,timber,room,native,fallback,same,canvases:document.querySelectorAll('canvas').length};}""")
  assert result['same'] and result['canvases']==0
  assert result['closed']['dataURL']==result['restored']['dataURL']
  assert len({result[x]['dataURL'] for x in ['closed','left','right','timber','room']})==5
  for key in ['closed','left','right','timber','room','fallback']:
   row=result[key];assert row['actualView']=='detail' if key!='room' else row['actualView'] in ['room','room-cutaway']
   if key!='fallback':assert row['quality']=='enhanced',row
   else:assert row['quality']=='concept' and row['dataURL']==result['native']
   im=Image.open(io.BytesIO(base64.b64decode(row['dataURL'].split(',')[1]))).convert('RGB')
   assert im.size==(900,760) and len(im.getcolors(900*760))>100
   if os.getenv('ELKA_SLIDING_SCREENSHOTS'):im.save('/tmp/elka2-sliding-'+key+'.png')
  assert not errors and not external,(errors,external)
  print('PASS',engine,'sliding mirror closed/left/right/timber/restore/room + exact native fallback, model fixed, no external requests/canvas leaks')
  b.close()
finally:httpd.shutdown();httpd.server_close()
