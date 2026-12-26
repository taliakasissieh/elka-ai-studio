"""Exact packaged plan camera + zoomed movement regression.
Real Chromium CDP touch and desktop mouse, WebKit native mouse plus touchscreen taps.
Playwright WebKit touchscreen does not expose swipe/drag: no synthetic trusted events.
"""
import importlib.util,math,json,os,pathlib,sys,unicodedata
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(DIST)]
spec=importlib.util.spec_from_file_location('movement',SRC/'plan-movement-artifact.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
r=m.r;d=m.d;tap=m.tap;arm=m.arm;set_grid=m.set_grid;place=m.place;point=m.plan_point;drag=m.drag;save=m.snap_saved;piece=m.model_piece
ENGINE=m.ENGINE;TOUCH=m.TOUCH;WIDTH=m.WIDTH;HEIGHT=m.HEIGHT;FALLBACK=m.FALLBACK;OUT=m.OUT
def view(p):
 return [float(x) for x in p.locator('#plan').get_attribute('viewBox').replace(',',' ').split()]
def exact(p,expected,zoom):
 got=view(p);assert len(got)==4 and all(math.isclose(a,b,abs_tol=.001) for a,b in zip(got,expected)),(got,expected)
 text=p.locator('#plan-zoom-status').inner_text()
 digits=''.join(str(unicodedata.digit(c)) for c in text if c.isdigit())
 assert digits==str(round(zoom*100)),(text,zoom)
 assert p.locator('#plan-camera-controls').is_visible()
 return got
def action(p,name):tap(p,p.locator('#plan-'+name))
def max_zoom(p):
 while p.locator('#plan-zoom-in').is_enabled():action(p,'zoom-in')
def bounds_disabled(p):
 assert p.locator('#plan-zoom-out').is_disabled()
 assert all(p.locator('#plan-pan-'+v).is_disabled() for v in ('left','right','up','down'))
def log_view(p,label,views):
 views.append({'label':label,'viewBox':view(p),'zoom':p.locator('#plan-zoom-status').inner_text()})
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,TOUCH)
 views=[]
 p.evaluate("""()=>{window.__planPointerLog=[];document.addEventListener('pointerdown',e=>{if(e.target?.closest?.('#plan'))window.__planPointerLog.push({type:e.pointerType,trusted:e.isTrusted})},true)}""")
 try:
  tap(p,p.locator('[data-start=custom]').first);p.locator('#workspace-design').wait_for(state='visible')
  assert p.locator('#plan-camera-controls').is_hidden()
  tap(p,p.locator('#view-plan'));fit=[-260,-260,5520,4520];exact(p,fit,1);bounds_disabled(p)
  assert p.locator('#plan-center-selected').is_disabled()
  # Actual catalog insertion and measured north door. All future drag origins
  # use the current SVG screen matrix and the canonical rotated footprint.
  place(p,'console',2000,1375);place(p,'display',3500,1560)
  tap(p,p.locator('#room-features summary'));p.locator('#feature-type').select_option('door');p.locator('#feature-wall').select_option('north')
  for key,value in [('offset',1800),('width',900),('height',2100)]:p.locator('#feature-'+key).fill(str(value))
  tap(p,p.locator('#feature-apply'));assert p.locator('#plan [data-opening]').count()==1
  initial=save(p);assert len(initial['project']['pieces'])==2
  ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='console');ob=next(x['id'] for x in initial['project']['pieces'] if x['type']=='display')
  assert (piece(initial,ident)['x'],piece(initial,ident)['z'])==(1400,1200)
  assert (piece(initial,ob)['x'],piece(initial,ob)['z'])==(3000,1350)
  q=point(p,2000,1375);p.touchscreen.tap(*q) if TOUCH else p.mouse.click(*q)
  assert p.locator('#piece-select').input_value()==ident
  assert p.locator('#plan-center-selected').is_enabled()
  exact(p,fit,1);log_view(p,'fit',views)
  # Keyboard-accessible center changes only view and zoom; no new design revision.
  p.locator('#plan-center-selected').press('Enter');exact(p,[620,245,2760,2260],2);log_view(p,'center',views)
  assert save(p)==initial and d.state(p,initial['project'])==d.state(p,save(p)['project'])
  action(p,'fit');exact(p,fit,1);bounds_disabled(p)
  action(p,'zoom-in');exact(p,[660,493.3333333333,3680,3013.3333333333],1.5);log_view(p,'150%',views)
  action(p,'zoom-in');v2=[1120,870,2760,2260];exact(p,v2,2)
  action(p,'pan-left');exact(p,[457.6,870,2760,2260],2)
  action(p,'pan-right');exact(p,v2,2)
  p.locator('#plan-pan-up').press('Space');panned=[1120,327.6,2760,2260];exact(p,panned,2);log_view(p,'200% noncentral pan',views)
  assert save(p)==initial
  # Actual view-only 2D/3D mode preserves camera; no history or pricing change.
  tap(p,p.locator('#view-3d'));assert p.locator('#plan-camera-controls').is_hidden()
  tap(p,p.locator('#view-plan'));exact(p,panned,2);assert save(p)==initial
  # Off-mode gesture can scroll the page on real Chromium touch, despite zoom.
  arm(p,False);g=m.Gesture(ctx,p,'cdp' if ENGINE=='chromium' and TOUCH else 'mouse')
  if g.kind=='cdp':
   q=point(p,3400,2200);y0=p.evaluate('scrollY');g.event('down',*q);g.move(q,(q[0],q[1]-100));g.event('up',q[0],q[1]-100)
   p.wait_for_timeout(300);assert p.evaluate('scrollY')>y0+15,(y0,p.evaluate('scrollY'))
  exact(p,panned,2);assert save(p)==initial
  # At 2× and noncentral pan, actual pointer moves correct mm using frozen CTM.
  arm(p,True);set_grid(p,50,False)
  drag(p,g,ident,(1800,1800),screenshot='zoom2-valid-ghost.png')
  moved=save(p);assert piece(moved,ident)==dict(piece(initial,ident),x=1800,z=1800)
  assert len(moved['history'])==len(initial['history'])+1 and moved['history'][-1]==initial['project']
  assert piece(moved,ob)==piece(initial,ob)
  old=d.state(p,initial['project']);new=d.state(p,moved['project'])
  assert old['quote']==new['quote'] and old['bom']['panels']==new['bom']['panels']
  assert next(x for x in new['bom']['pieces'] if x['id']==ident)['position']['x']==1800
  exact(p,panned,2)
  drag(p,g,ident,(2800,1400),valid=False,screenshot='zoom2-collision-ghost.png');assert save(p)==moved
  exact(p,panned,2)
  drag(p,g,ident,(1800,400),valid=False,screenshot='zoom2-opening-ghost.png');assert save(p)==moved
  # User requests another camera view while holding a real pointer. No ghost
  # may survive or be committed when pointer subsequently releases.
  before=m.rect(p,ident);ox=before['w']*.38;oz=before['d']*.6
  start=point(p,before['x']+ox,before['z']+oz);end=point(p,1500+ox,2100+oz,False)
  g.event('down',*start);g.move(start,end);p.wait_for_timeout(120);m.ghost(p,True)
  p.locator('#plan-zoom-out').press('Enter')
  p.locator('#plan .plan-move-ghost').wait_for(state='detached',timeout=3000)
  g.event('up',*end);assert save(p)==moved
  assert math.isclose(view(p)[2],3680,abs_tol=.001)
  log_view(p,'zoom cancels active move',views)
  # Undo/redo edits remain one action; camera state does not become history.
  tap(p,p.locator('#undo'));assert save(p)['project']==initial['project']
  tap(p,p.locator('#redo'));assert save(p)==moved
  arm(p,False);m.select(p,ident);m.show_details(p);p.locator('#select-panel [data-field=rotation]').select_option('90');tap(p,p.locator('#apply-piece'))
  rotated=save(p);m.show_design(p);assert piece(rotated,ident)['rotation']==90
  action(p,'fit');exact(p,fit,1)
  p.locator('#plan-center-selected').press('Enter')
  expected=[595,1270,2760,2260];exact(p,expected,2);log_view(p,'rotated center',views)
  assert save(p)==rotated
  max_zoom(p);assert p.locator('#plan-zoom-in').is_disabled();assert math.isclose(view(p)[2],1380,abs_tol=.001)
  while p.locator('#plan-pan-left').is_enabled():action(p,'pan-left')
  assert math.isclose(view(p)[0],-260,abs_tol=.001) and p.locator('#plan-pan-left').is_disabled()
  while p.locator('#plan-pan-up').is_enabled():action(p,'pan-up')
  assert math.isclose(view(p)[1],-260,abs_tol=.001)
  assert save(p)==rotated;log_view(p,'400% clamped',views)
  # RTL pan controls are still physical screen directions, not text direction.
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert p.locator('#plan-pan-left').evaluate("e=>e.getBoundingClientRect().left")<p.locator('#plan-pan-right').evaluate("e=>e.getBoundingClientRect().left")
  assert p.locator('#plan-pan-right').get_attribute('aria-label') not in ('Pan right','')
  assert p.locator('#plan-camera-controls').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  previous=view(p);action(p,'pan-right');assert view(p)[0]>previous[0]
  assert save(p)==rotated
  p.locator('#plan-camera-controls').scroll_into_view_if_needed();p.screenshot(path=str(OUT/'workspace-rtl-camera.png'))
  action(p,'fit');exact(p,fit,1)
  action(p,'zoom-in');p.locator('#room-w').fill('5500');tap(p,p.locator('#room-apply'));wide=save(p)
  assert wide['project']['room']['w']==5500 and wide['history'][-1]==rotated['project']
  exact(p,[-260,-260,6020,4520],1);tap(p,p.locator('#undo'));assert save(p)['project']==rotated['project'];exact(p,fit,1)
  # Do not carry camera state across a reopened project.
  before_reopen=save(p);action(p,'zoom-in');action(p,'zoom-in');assert view(p)!=fit
  ptr=p.evaluate('window.__planPointerLog');assert any(x['trusted'] and x['type']==('touch' if TOUCH else 'mouse') for x in ptr)
  if ENGINE=='webkit' and TOUCH:assert any(x['trusted'] and x['type']=='mouse' for x in ptr)
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert save(p)==before_reopen
  tap(p,p.locator('#view-plan'));exact(p,fit,1);bounds_disabled(p)
  arm(p,False);action(p,'zoom-in');tap(p,p.locator('#home'));tap(p,p.locator('[data-start=custom]').first)
  tap(p,p.locator('#view-plan'));exact(p,fit,1);assert not save(p)['project']['pieces']
  (OUT/'viewbox-log.json').write_text(json.dumps(views,indent=2));(OUT/'pointer-types.json').write_text(json.dumps(ptr,indent=2))
  print('PASS packaged plan camera '+ENGINE+' '+str(WIDTH)+' '+g.kind+' fallback='+str(FALLBACK)+': exact Fit/150/200/400 and pan bounds, keyboard selection center, actual 2x zoomed movement/collision/opening, zoom cancellation, no view edits, RTL, room/reopen/new reset. WebKit native mouse+taps only.',flush=True)
 finally:ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if ENGINE=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
