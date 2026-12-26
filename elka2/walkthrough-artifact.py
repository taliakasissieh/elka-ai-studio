"""Actual packaged walk UI, conservative collisions, retained prior pixels/state.
Trusted touchscreen taps / desktop keyboard, no physical-device claim or external services.
"""
import importlib.util,pathlib,sys,os,json,io,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('collections',SRC/'collections-artifact.py');c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
WIDTH=c.WIDTH;HEIGHT=c.HEIGHT;ENGINE=c.ENGINE;TOUCH=c.TOUCH;OUT=c.OUT;tap=c.tap
FALLBACK=os.getenv('ELKA_WALK_CANVAS2D')=='1'
def pose(p):
 return {k:float(p.locator('#viewport').get_attribute('data-walk-'+k)) for k in ('x','y','z','yaw','pitch')}
def same(a,b):return all(math.isclose(a[k],b[k],abs_tol=1e-6) for k in a)
def active(p):return p.locator('#walk-toggle').get_attribute('aria-pressed')=='true'
def step(p,a):tap(p,p.locator('[data-walk-action='+a+']'))
def frame(p,name):
 canvas=p.locator('#viewport')
 canvas.evaluate("e=>e.scrollIntoView({block:'center',inline:'center',behavior:'instant'})")
 p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
 assert canvas.evaluate("""e=>{const r=e.getBoundingClientRect();return [[r.left+10,r.top+10],[r.right-10,r.bottom-10]].every(([x,y])=>document.elementFromPoint(x,y)===e)}"""),'Canvas screenshot must not include sticky workspace overlays'
 raw=canvas.screenshot(path=str(OUT/(name+'.png')));im=Image.open(io.BytesIO(raw)).convert('RGB')
 assert im.width>=100 and im.height>=100 and len(im.getcolors(im.width*im.height))>20
 return im.crop((5,5,im.width-5,im.height-5))
def changed(a,b):return a.size!=b.size or bool(ImageChops.difference(a,b).getbbox())
def add_column(p,x,z,w,d):
 if not p.locator('#room-columns').evaluate('e=>e.open'):tap(p,p.locator('#room-columns summary'))
 for k,v in dict(x=x,z=z,w=w,d=d).items():p.locator('#column-'+k).fill(str(v))
 tap(p,p.locator('#column-apply'))
def estimate_bom(p,q):return p.evaluate("async q=>{const m=await import('/model.mjs');return [m.estimate(q),m.bom(q)]}",q)
def expect_pose(p,q,operations={}):
 return p.evaluate("""async v=>{const m=await import('/walk-camera.mjs'),g=await import('/render.mjs');const ids=Object.keys(v.operations),faces=g.geometry(v.q,null,0,{operations:v.operations}),extraObstacles=ids.map(id=>{const vs=faces.filter(f=>f.id===id).flatMap(f=>f.vs),lo=[0,1,2].map(i=>Math.min(...vs.map(a=>a[i]))),hi=[0,1,2].map(i=>Math.max(...vs.map(a=>a[i])));return {x:lo[0],y:lo[1],z:lo[2],w:hi[0]-lo[0],h:hi[1]-lo[1],d:hi[2]-lo[2]}});let pos=m.initialWalkPose(v.q,{extraObstacles}),steps=[];if(pos)for(let i=0;i<40;i++){const r=m.moveWalkPose(v.q,pos,{forwardMm:200,extraObstacles});steps.push({...r,without:m.moveWalkPose(v.q,pos,{forwardMm:200})});pos=r.pose;if(r.blocked)break;}return {initial:m.initialWalkPose(v.q,{extraObstacles}),steps,extraObstacles}}""",{'q':q,'operations':operations})
def walk_to_obstacle(p,q,ops={},expected_hit='obstacle'):
 expected=expect_pose(p,q,ops);assert same(pose(p),expected['initial'])
 for e in expected['steps']:
  step(p,'forward');assert same(pose(p),e['pose']),(pose(p),e)
  assert (p.locator('#walk-status').get_attribute('data-blocked')=='true')==e['blocked']
  assert p.evaluate("""async v=>(await import('/walk-camera.mjs')).walkPoseValid(v.q,v.pose,{extraObstacles:v.extra})""",dict(q=q,pose=pose(p),extra=expected['extraObstacles']))
 assert expected['steps'][-1]['blocked'] and expected['steps'][-1]['reason']==expected_hit
 if ops:assert not expected['steps'][-1]['without']['blocked'],'Actual operable envelope must block earlier than closed footprint'
 return expected
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 if FALLBACK:
  p.add_init_script("""(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return old.call(this,t,...a)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=custom]').first);canvas=p.locator('#viewport');canvas.wait_for(state='visible')
  assert canvas.evaluate("e=>!!e.getContext('webgl')")== (not FALLBACK),'Verify actual native backend, not inferred from screenshot'
  tap(p,p.locator('#camera-front'));p.wait_for_function("document.querySelector('#viewport').width>100")
  q0=c.save(p);orig=estimate_bom(p,q0['project']);prior=frame(p,'prior-front')
  tap(p,p.locator('#walk-toggle'));assert active(p) and pose(p)['y']==1550
  start=pose(p);w0=frame(p,'empty-walk-start')
  assert changed(prior,w0)
  step(p,'turn-left');step(p,'look-up');assert pose(p)['yaw']!=start['yaw'] and pose(p)['pitch']>start['pitch']
  if not TOUCH:
   tap(p,p.locator('#walk-focus'));canvas.press('ArrowRight');canvas.press('w');assert pose(p)['x']!=start['x'] or pose(p)['z']!=start['z']
  else:step(p,'forward')
  w1=frame(p,'empty-walk-moved');assert changed(w0,w1)
  tap(p,p.locator('#walk-reset'));assert same(pose(p),start)
  walk_to_obstacle(p,q0['project'],expected_hit='wall-boundary')
  blocked=pose(p);step(p,'back');assert not same(pose(p),blocked)
  if TOUCH:tap(p,p.locator('#walk-toggle'))
  else:canvas.press('Escape')
  assert not active(p) and canvas.get_attribute('data-camera-mode')=='front' and canvas.get_attribute('data-walk-x') is None
  restored=frame(p,'restored-front');assert not changed(prior,restored),'Exact restored camera pixels'
  assert c.save(p)==q0 and estimate_bom(p,q0['project'])==orig
  # Measured fixed column alone is the only obstacle, exact world pose must stop at its reserve.
  tap(p,p.locator('#view-plan'));add_column(p,2200,1700,600,600)
  col=c.save(p);assert len(col['project']['room']['columns'])==1 and col['project']['pieces']==[]
  tap(p,p.locator('#view-3d'));tap(p,p.locator('#walk-toggle'))
  assert active(p);expectcol=walk_to_obstacle(p,col['project']);(OUT/'column-path.json').write_text(json.dumps(expectcol))
  frame(p,'walk-column-blocked');p.locator('#walk-panel').scroll_into_view_if_needed();p.screenshot(path=str(OUT/'walk-controls-blocked.png'))
  assert c.save(p)==col
  tap(p,p.locator('#view-plan'));assert not active(p) and p.locator('#walk-panel').is_hidden()
  # Add actual wardrobe through library and plan tap. Closed path separately measured.
  tap(p,p.locator('#studio-library'));p.locator('#search').fill('wardrobe');tap(p,p.locator('#catalog [data-add=wardrobe]'));c.point(p,2500,300)
  closed=c.save(p);wardrobe=closed['project']['pieces'][0];ident=wardrobe['id'];assert wardrobe['x']==1900 and wardrobe['z']==0
  assert closed['history'][-1]==col['project']
  tap(p,p.locator('#view-3d'));tap(p,p.locator('#walk-toggle'));expected_closed=walk_to_obstacle(p,closed['project'])
  frame(p,'walk-wardrobe-closed');tap(p,p.locator('#walk-toggle'));assert c.save(p)==closed
  # Open actual wardrobe doors, no edit. The true operated geometry must block earlier.
  tap(p,p.locator('#open-doors'));assert p.locator('#operation-doors').input_value()=='100'
  tap(p,p.locator('#walk-toggle'));expected_open=walk_to_obstacle(p,closed['project'],{ident:{'door':1,'drawer':0}})
  assert len(expected_open['steps'])<len(expected_closed['steps'])
  frame(p,'walk-wardrobe-open');(OUT/'operation-path.json').write_text(json.dumps(expected_open))
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert active(p) and p.locator('#walk-status').get_attribute('data-blocked')=='true'
  assert p.locator('[data-walk-action=left]').bounding_box()['x']<p.locator('[data-walk-action=right]').bounding_box()['x']
  for b in p.locator('[data-walk-action]').all():assert b.bounding_box()['width']>=44 and b.bounding_box()['height']>=44
  p.locator('#walk-panel').scroll_into_view_if_needed();p.screenshot(path=str(OUT/'walk-ar.png'))
  tap(p,p.locator('#walk-toggle'));assert p.locator('#operation-doors').input_value()=='100'
  tap(p,p.locator('#close-doors'));assert c.save(p)==closed
  # Navigation must exit walk without editing project. Restoring original view and selection.
  tap(p,p.locator('#camera-eye'));tap(p,p.locator('#walk-toggle'));assert active(p)
  tap(p,p.locator('#nav-projects'));assert not active(p)
  tap(p,p.locator('#projects-current-open'));assert canvas.get_attribute('data-camera-mode')=='eye'
  tap(p,p.locator('#camera-orbit'));assert canvas.get_attribute('data-camera-mode')=='orbit'
  assert c.save(p)==closed
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==closed and not active(p)
  # New compact room wholly blocked by a valid measured column: actual refusal.
  tap(p,p.locator('#home'));tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
  p.locator('#room-w').fill('1000');p.locator('#room-d').fill('1000');tap(p,p.locator('#room-apply'));add_column(p,200,200,600,600)
  tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'));tap(p,p.locator('#walk-toggle'))
  assert not active(p) and canvas.get_attribute('data-camera-mode')=='front' and p.locator('#walk-status').get_attribute('data-blocked')=='true'
  assert not p.locator('#walk-controls').is_visible() and 'لا توجد نقطة وقوف' in p.locator('#walk-status').inner_text()
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS actual walkthrough',ENGINE,WIDTH,'canvas2d='+str(FALLBACK),'touch/keyboard, real changed/restored pixels, exact wall/column/furniture/operated envelope path, immutable quote/BOM/history, AR/no-fit/nav/reopen',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
