"""Actual local measured column A/B, separate bounded captures for easy diagnosis."""
import base64,io,os,pathlib,functools,http.server,threading
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
APP=pathlib.Path(__file__).parent.resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(APP)));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  browser=p.webkit.launch() if os.getenv('BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  errors=[];external=[];page=browser.new_page(viewport={'width':393,'height':852},device_scale_factor=1,has_touch=True);page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   u=r.request.url
   if u==origin+'/__column__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  page.route('**/*',route);page.goto(origin+'/__column__')
  setup=page.evaluate("""async ()=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,validate,applyEdit}=await import('/model.mjs'),{preloadMaterialMaps}=await import('/pbr.mjs');const p=planOptions({kind:'living',style:'luxury',w:5000,d:4200,h:2700,budget:10000}).find(o=>o.id==='media').project,q=applyEdit(p,{op:'room',patch:{columns:[{id:'pillar',x:3800,z:3000,w:350,d:350}]}});if(validate(q).length)throw Error(validate(q).join(','));await preloadMaterialMaps();window.projects={plain:p,column:q};return JSON.stringify(p.pieces)===JSON.stringify(q.pieces)&&JSON.stringify(estimate(p))===JSON.stringify(estimate(q));}""")
  assert setup;print('Exact project furniture/price preserved',flush=True)
  modes=os.getenv('COLUMN_MODES','phone,full,native').split(',')
  for view in modes:
   width,height={'room':(1400,900),'phone':(640,440),'full':(840,560),'native':(840,560),'seating':(840,560),'detail':(840,560)}[view];images=[];payload=[]
   for key in ['plain','column']:
    result=page.evaluate("""async ({key,view,width,height})=>{const {estimate,bom}=await import('/model.mjs'),{renderPhotographicPreview,lastPhotographicRenderInfo,photographicCameraPose}=await import('/pbr.mjs'),{renderPreview}=await import('/render.mjs');const p=window.projects[key],id=p.pieces.find(p=>p.type==='sofa').id,snapshot=JSON.stringify([p,estimate(p),bom(p)]),opts={width,height,quality:width>=1000?'full':'feature',az:.58,el:.24,view:view==='full'?'perspective':view==='detail'?'detail':'room',focusId:view==='detail'?id:undefined,styled:key==='column'&&['room','phone'].includes(view),seatingFocus:view==='seating'};const data=view==='native'?renderPreview(p,{width,height,view:'perspective'}):renderPhotographicPreview(p,opts);return {data,info:view==='native'?null:lastPhotographicRenderInfo(),pose:view==='seating'?photographicCameraPose(p,opts):null,same:snapshot===JSON.stringify([p,estimate(p),bom(p)]),canvases:document.querySelectorAll('canvas').length};}""",dict(key=key,view=view,width=width,height=height))
    assert result['same'] and result['canvases']==0
    if view!='native':assert result['info']['ambientOcclusion']=='geometry-depth'
    if key=='column' and view in ['room','phone']:assert result['info']['columnStylingOmitted']
    im=Image.open(io.BytesIO(base64.b64decode(result['data'].split(',')[1]))).convert('RGB');assert im.size==(width,height) and len(im.getcolors(width*height))>100;im.save(f'/tmp/elka-column-{view}-{key}.png');images.append(im);payload.append(result)
    print(view,key,'captured',flush=True)
   delta=ImageStat.Stat(ImageChops.difference(*images)).mean;print(view,'RGB delta',delta,flush=True)
   if view=='detail':assert payload[0]['data']==payload[1]['data']
   else:assert max(delta)>.01
   if view=='seating':assert payload[0]['pose']['position']!=payload[1]['pose']['position']
  tight=page.evaluate("""async ()=>{const {photographicViewInfo}=await import('/pbr.mjs'),{createRenderer}=await import('/render.mjs');const p={id:'tight',name:'No inside camera',kind:'custom',room:{w:1200,d:1200,h:2700,columns:[{id:'solid',x:0,z:0,w:1200,d:900}]},pieces:[]},canvas=document.createElement('canvas');canvas.style.width='360px';canvas.style.height='480px';document.body.append(canvas);const r=createRenderer(canvas);r.render(p,null,{camera:'eye'});const eye=r.getEyePose(),backend=r.backend;r.dispose();canvas.remove();return{view:photographicViewInfo(p,{width:840,height:560}),eye,backend}}""")
  assert tight['view']['actualView']=='room-cutaway' and not tight['eye']['inside'] and tight['backend']=='webgl';print('Impossible camera',tight,flush=True)
  assert not errors and not external,(errors,external)
  browser.close()
finally:server.shutdown();server.server_close()
