"""Read-only actual guided planning -> actual local enhanced preview."""
import base64,io,os,pathlib,functools,http.server,threading,json
from PIL import Image
from playwright.sync_api import sync_playwright
APP=pathlib.Path(__file__).resolve().parent
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  errors=[];external=[];page=browser.new_page(viewport={'width':393,'height':852},device_scale_factor=1,has_touch=True);page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   u=r.request.url
   if u==origin+'/__guided__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  page.route('**/*',route);page.goto(origin+'/__guided__')
  default_cases=[
   {'brief':{'kind':'kitchen','style':'warm','w':5000,'d':4000,'h':2700,'budget':7000,'features':[{'id':'measured-window','type':'window','wall':'north','offsetMm':1500,'widthMm':1600,'sillMm':950,'heightMm':1200},{'id':'measured-door','type':'door','wall':'south','offsetMm':2000,'widthMm':900,'sillMm':0,'heightMm':2100}],'columns':[{'id':'measured-column','x':2200,'z':1000,'w':300,'d':300}]},'width':840,'height':560,'option':'galley-r90'},
   {'brief':{'kind':'living','style':'luxury','w':6000,'d':5000,'h':2700,'columns':[{'id':'measured-column','x':2600,'z':2300,'w':300,'d':300}]},'width':1400,'height':900,'option':'media'}]
  for case in json.loads(os.environ.get('GUIDED_COLUMN_CASES',json.dumps(default_cases))):
   result=page.evaluate("""async ({brief,width,height,option})=>{const {planOptions}=await import('/planner.mjs'),{validate,estimate,bom}=await import('/model.mjs'),{renderDesignPreview}=await import('/preview.mjs'),{photographicCameraPose,lastPhotographicRenderInfo}=await import('/pbr.mjs');const rows=planOptions(brief);if(!rows.length)throw Error('No valid guided options');const r=option?rows.find(o=>o.id===option):rows[0];if(!r)throw Error('Option missing');const p=r.project,before=JSON.stringify([p,estimate(p),bom(p)]),opts={width,height,quality:width>=1000?'full':'feature',view:'room',styled:true};if(validate(p).length)throw Error(validate(p).join(','));const preview=await renderDesignPreview(p,opts);return {preview,pose:photographicCameraPose(p,opts),info:lastPhotographicRenderInfo(),same:before===JSON.stringify([p,estimate(p),bom(p)]),columns:p.room.columns,rows:rows.map(o=>({id:o.id,count:o.project.pieces.length,total:o.estimate.total})),selected:r.id,canvases:document.querySelectorAll('canvas').length}}""",case)
   print({k:v for k,v in result.items() if k!='preview'},flush=True);a=result['preview'];assert a['quality']=='enhanced' and a['columnStylingOmitted'] and not a['styled'];assert result['same'] and result['canvases']==0 and result['columns']==case['brief']['columns'];assert a['actualView']==('room' if result['pose']['inside'] else 'room-cutaway')
   im=Image.open(io.BytesIO(base64.b64decode(a['dataURL'].split(',')[1]))).convert('RGB');assert im.size==(case['width'],case['height']) and len(im.getcolors(case['width']*case['height']))>100;im.save(f"/tmp/elka-guided-column-{case['brief']['kind']}-{case['width']}x{case['height']}.png")
   print('actual',case['brief']['kind'],result['selected'],a['actualView'],'render captured',flush=True)
  assert not errors and not external,(errors,external)
  browser.close()
finally:server.shutdown();server.server_close()
