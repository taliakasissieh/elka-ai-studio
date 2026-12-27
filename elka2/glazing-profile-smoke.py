"""Actual glazing appearance A/B, canonical pane geometry, native+PBR."""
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
  errors=[];external=[];logs=[];page=browser.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:logs.append((m.type,m.text)))
  def route(r):
   u=r.request.url
   if u==origin+'/__glazing__':return r.fulfill(content_type='text/html',body='<!doctype html>')
   if not u.startswith(origin+'/') or '/api/' in u:external.append(u);return r.abort()
   r.continue_()
  page.route('**/*',route);page.goto(origin+'/__glazing__')
  for kind in os.getenv('GLAZING_CASES','living,dressing').split(','):
   result=page.evaluate("""async kind=>{const {planOptions}=await import('/planner.mjs'),{estimate,bom,applyEdit}=await import('/model.mjs'),{renderPhotographicPreview,preloadMaterialMaps,lastPhotographicRenderInfo}=await import('/pbr.mjs'),{renderPreview}=await import('/render.mjs');const living=kind==='living',project=planOptions({kind,style:'luxury',w:living?5000:4000,d:living?4200:3300,h:living?2700:2800,budget:10000}).find(o=>o.id===(living?'media':'linear')).project;const id=project.pieces.find(p=>p.type===(living?'display':'wardrobe')&&p.interior?.front==='glass').id,snapshot=JSON.stringify([project,estimate(project),bom(project)]);await preloadMaterialMaps();const opts={width:840,height:560,quality:'feature',az:.58,el:.24,styled:true},out={},profiles=['standard','bronze-smoked','soft-frosted'];
    for(const profile of profiles){const q=applyEdit(project,{op:'update',id,patch:{glazingProfile:profile}}),snap=JSON.stringify([q,estimate(q),bom(q)]),o=out[profile]={price:estimate(q).total,unquoted:estimate(q).unquotedGlazingProfiles,detail:renderPhotographicPreview(q,{...opts,view:'detail',focusId:id}),detailInfo:lastPhotographicRenderInfo()};o.room=renderPhotographicPreview(q,{...opts,width:1400,height:900,quality:'full',view:'room'});o.roomInfo=lastPhotographicRenderInfo();o.native=renderPreview(q,{width:840,height:560,view:'detail',focusId:id});if(profile!=='standard'){o.fallback=renderPhotographicPreview(q,{...opts,view:'detail',focusId:id,glassOptics:false});o.fallbackInfo=lastPhotographicRenderInfo();o.open=renderPhotographicPreview(q,{...opts,view:'detail',focusId:id,operations:{[id]:{door:.7,doorParts:['door-1']}}});o.openInfo=lastPhotographicRenderInfo();}
     const old=HTMLCanvasElement.prototype.getContext;try{HTMLCanvasElement.prototype.getContext=function(kind,...args){if(kind==='webgl')return null;return old.call(this,kind,...args)};o.canvas2d=renderPreview(q,{width:840,height:560,view:'detail',focusId:id});}finally{HTMLCanvasElement.prototype.getContext=old;}
     o.same=snap===JSON.stringify([q,estimate(q),bom(q)]);o.restored=JSON.stringify(applyEdit(q,{op:'update',id,patch:{glazingProfile:'standard'}}))===JSON.stringify(project);}
    return{out,same:snapshot===JSON.stringify([project,estimate(project),bom(project)]),canvases:document.querySelectorAll('canvas').length};}""",kind)
   assert result['same'] and result['canvases']==0
   rows=result['out'];base=rows['standard'];assert all(r['same'] and r['restored'] and r['price']==base['price'] for r in rows.values())
   for key,r in rows.items():
    for view in ['detail','room','native','canvas2d']+([] if key=='standard' else ['fallback','open']):
     w,h=(1400,900) if view=='room' else (840,560);img=Image.open(io.BytesIO(base64.b64decode(r[view].split(',')[1]))).convert('RGB');assert img.size==(w,h) and len(img.getcolors(w*h))>4;img.save(f'/tmp/elka-glazing-{kind}-{view}-{key}.png')
     if view not in ['native','canvas2d']:
      info=r[view+'Info'];assert info['ambientOcclusion']=='geometry-depth';g=info['glazingProfiles'];assert g['pieces']==(0 if key=='standard' else 1);assert g['panes']==g['bronzeSmoked']+g['softFrosted'];assert g['panes']>0 if key!='standard' else g['panes']==0
    if key!='standard':assert r['unquoted'] and r['detail']==r['fallback'] and r['open']!=r['detail']
   for view in ['detail','room','native','canvas2d']:
    imgs=[Image.open(f'/tmp/elka-glazing-{kind}-{view}-{key}.png') for key in rows]
    delta=[ImageStat.Stat(ImageChops.difference(imgs[0],im)).mean for im in imgs[1:]];assert all(max(x)>.05 for x in delta);assert rows['bronze-smoked'][view]!=rows['soft-frosted'][view];print(kind,view,'RGB delta',delta,flush=True)
   print(kind,'actual custom glass diagnostic',rows['bronze-smoked']['detailInfo']['glazingProfiles'],rows['soft-frosted']['detailInfo']['glazingProfiles'],flush=True)
  assert not errors and not external,(errors,external)
  assert not [m for t,m in logs if t=='error' and ('shader' in m.lower() or 'webgl' in m.lower())],logs
  browser.close()
finally:server.shutdown();server.server_close()
