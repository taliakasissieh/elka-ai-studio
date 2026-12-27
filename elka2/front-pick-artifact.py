"""Packaged actual 3D front selection and explicit checked operation; no external services."""
import importlib.util,pathlib,sys,os,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
WIDTH=w.WIDTH;HEIGHT=w.HEIGHT;ENGINE=w.ENGINE;TOUCH=w.TOUCH;OUT=w.OUT;tap=w.tap
FALLBACK=os.getenv('ELKA_PICK_CANVAS2D')=='1'
def place(p,typ,x,z):
 if not p.locator('#catalog').is_visible():tap(p,p.locator('#studio-library'))
 p.locator('#search').fill(typ);tap(p,p.locator('#catalog [data-add='+typ+']'));c.point(p,x,z)
def details(p):
 if not p.locator('#workspace-details').is_visible():tap(p,p.locator('#workspace-tab-details'))
def design(p):
 if not p.locator('#workspace-design').is_visible():tap(p,p.locator('#workspace-tab-design'))
def pick_point(p,q,id,part):
 p.locator('#viewport').evaluate("e=>e.scrollIntoView({block:'center',inline:'center',behavior:'instant'})")
 p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 xy=p.evaluate("""async ({q,id,part})=>{const {geometry}=await import('/render.mjs');const f=geometry(q,null,0).find(f=>f.id===id&&f.part===part&&f.n[2]>.99);if(!f)throw Error('No actual front face '+part);const [x,y]=[0,1].map(i=>f.vs.reduce((n,v)=>n+v[i],0)/f.vs.length),e=document.querySelector('#viewport'),b=e.getBoundingClientRect(),scale=Math.min(b.width*.89/q.room.w,b.height*.89/q.room.h);return [b.left+b.width/2+(x-q.room.w/2)*scale,b.top+b.height/2-(y-q.room.h/2)*scale]}""",dict(q=q,id=id,part=part))
 assert p.evaluate("xy=>document.elementFromPoint(...xy)?.id==='viewport'",xy),xy
 if TOUCH:p.touchscreen.tap(*xy)
 else:p.mouse.click(*xy)
 return xy
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 if FALLBACK:
  p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...a)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'));place(p,'wardrobe',2300,1300)
  base=c.save(p);id=base['project']['pieces'][0]['id'];p.locator('#piece-select').select_option(id);details(p)
  p.locator('#interior-front').select_option('glass');p.locator('#interior-drawers').fill('2');p.locator('#interior-hanging').select_option('short');tap(p,p.locator('#interior-apply'));design(p);tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'))
  base=c.save(p);q=base['project'];assert q['pieces'][0]['interior']['front']=='glass' and q['pieces'][0]['interior']['drawers']==2
  quote=w.estimate_bom(p,q);canvas=p.locator('#viewport');controls=p.locator('#front-pick-controls');status=p.locator('#front-pick-status');sel=p.locator('#front-pick-selection');toggle=p.locator('#front-pick-toggle')
  assert canvas.evaluate("e=>!!e.getContext('webgl')")== (not FALLBACK)
  count=lambda:int(canvas.get_attribute('data-operated-pieces'))
  selected=lambda:controls.get_attribute('data-picked-part')
  def manual(part):
   if not p.locator('#front-pick-piece').is_visible():tap(p,p.locator('#front-pick-fields summary'))
   p.locator('#front-pick-piece').select_option(id);p.locator('#front-pick-part').select_option(part)
  if not FALLBACK:
   p.locator('#piece-select').select_option('');pick_point(p,q,id,'door-1');assert p.locator('#piece-select').input_value()==id and count()==0 and selected() in ('',None)
   tap(p,toggle);assert canvas.get_attribute('data-front-pick-active')=='true'
   pick_point(p,q,id,'door-1');assert selected()=='door-1' and controls.get_attribute('data-pick-source')=='canvas' and count()==0
  else:
   assert toggle.is_disabled() and 'unavailable' in p.locator('#front-pick-note').inner_text();manual('door-1');assert controls.get_attribute('data-pick-source')=='manual'
  closed=w.frame(p,'closed');assert count()==0
  tap(p,p.locator('#front-pick-open'));assert count()==1 and sel.get_attribute('data-fraction')=='1' and status.get_attribute('data-reason')=='OPENED'
  assert p.locator('[data-operation-part=door-1]').is_checked() and not p.locator('[data-operation-part=door-2]').is_checked()
  opened=w.frame(p,'selected-door-open');assert w.changed(closed,opened)
  tap(p,p.locator('#front-pick-close'));assert count()==0
  if not FALLBACK:pick_point(p,q,id,'drawer-front-1');assert selected()=='drawer-1' and controls.get_attribute('data-pick-source')=='canvas'
  else:manual('drawer-1')
  assert count()==0
  tap(p,p.locator('#front-pick-open'));assert count()==1 and sel.get_attribute('data-fraction')=='1';assert w.changed(closed,w.frame(p,'selected-drawer-open'))
  tap(p,p.locator('#batch-close-all'));assert count()==0 and sel.get_attribute('data-fraction')=='0'
  assert c.save(p)==base and w.estimate_bom(p,q)==quote
  # Actual foreground upholstery blocks direct hits, nothing opens.
  tap(p,p.locator('#view-plan'));assert not controls.is_visible();place(p,'sofa',2300,2950);tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'))
  occluded=c.save(p);qq=occluded['project'];assert len(qq['pieces'])==2
  if not FALLBACK:
   tap(p,toggle);xy=pick_point(p,qq,id,'drawer-front-1');assert count()==0 and selected() in ('',None) and status.get_attribute('data-reason')=='unsupported-face',status.inner_text()
   w.frame(p,'occluded-drawer')
   p.mouse.move(*xy);p.mouse.down();p.mouse.move(xy[0]+60,xy[1]-20,steps=5);p.mouse.up();assert canvas.get_attribute('data-camera-mode')=='orbit' and count()==0
   p.keyboard.press('Escape');assert canvas.get_attribute('data-front-pick-active')=='false'
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl';manual('door-1');assert count()==0
  p.locator('#front-pick-controls').evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})");p.screenshot(path=str(OUT/'front-controls-ar.png'))
  assert c.save(p)==occluded
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS actual front pick',ENGINE,WIDTH,'Canvas2D='+str(FALLBACK),'canonical direct/manual fronts, explicit door/drawer movement, actual pixels, batch sync, true occlusion/orbit, Arabic/quote/BOM/history',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
