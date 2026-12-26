"""Packaged plan movement QA, no external traffic or inference.
Desktop native mouse; Chromium trusted CDP touch on tablet. WebKit uses
native mouse drag in a touch-enabled tablet viewport and real touchscreen taps;
its public Playwright touchscreen API has no swipe/drag method. No synthetic
pointer capture, and no claim of native WebKit touch dragging.
"""
import importlib.util,json,math,os,pathlib,sys
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py');d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST
ENGINE=os.getenv('ELKA_BROWSER','chromium');FALLBACK=os.getenv('ELKA_FORCE_FALLBACK')=='1';TOUCH=os.getenv('ELKA_TOUCH','1')=='1';WIDTH=int(os.getenv('ELKA_WIDTH','820' if TOUCH else '1280'));HEIGHT=int(os.getenv('ELKA_HEIGHT','1180' if TOUCH else '900'))
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-plan-movement'));OUT.mkdir(exist_ok=True)
def tap(p,l):
 l.tap() if TOUCH else l.click()
def show_design(p):
 if not p.locator('#workspace-design').is_visible():tap(p,p.locator('#workspace-tab-design'))
 assert p.locator('#workspace-design').is_visible()
def show_details(p):
 if not p.locator('#workspace-details').is_visible():tap(p,p.locator('#workspace-tab-details'))
 assert p.locator('#workspace-details').is_visible()
def show_library(p):
 if not p.locator('#catalog').is_visible():tap(p,p.locator('#studio-library'))
 assert p.locator('#catalog').is_visible()
def plan_point(p,x,z,scroll=True):
 if scroll:p.locator('#plan').scroll_into_view_if_needed()
 q=p.evaluate("""v=>{const svg=document.querySelector('#plan'),m=svg.getScreenCTM(),pt=svg.createSVGPoint();pt.x=v[0];pt.y=v[1];const q=pt.matrixTransform(m);return [q.x,q.y]}""",[x,z])
 assert 0<=q[0]<WIDTH and 0<=q[1]<HEIGHT,(x,z,q)
 return q
def rect(p,ident):
 return p.locator(f'#plan [data-piece="{ident}"] rect').evaluate("e=>({x:Number(e.getAttribute('x')),z:Number(e.getAttribute('y')),w:Number(e.getAttribute('width')),d:Number(e.getAttribute('height'))})")
def model_piece(saved,ident):
 return next(x for x in saved['project']['pieces'] if x['id']==ident)
def snap_saved(p):
 return r.base.save(p)
def select(p,ident):
 show_design(p);tap(p,p.locator('#view-plan'));p.locator('#piece-select').select_option(ident)
 assert p.locator('#piece-select').input_value()==ident
def arm(p,on):
 t=p.locator('#plan-move-toggle')
 if (t.get_attribute('aria-pressed')=='true')!=on:tap(p,t)
 assert (t.get_attribute('aria-pressed')=='true')==on
 assert p.locator('#plan-move-settings').is_visible()==on
 assert p.locator('#plan').evaluate("e=>getComputedStyle(e).touchAction")==('none' if on else 'auto')
def set_grid(p,value,edges):
 p.locator('#plan-move-grid').select_option(str(value));e=p.locator('#plan-move-edges')
 if e.is_checked()!=edges:e.check() if edges else e.uncheck()
class Gesture:
 def __init__(self,context,page,kind):
  self.page=page;self.kind=kind;self.id=77
  self.cdp=context.new_cdp_session(page) if kind=='cdp' else None
 def event(self,kind,x=None,y=None):
  if self.kind=='cdp':
   self.cdp.send('Input.dispatchTouchEvent',{'type':{'down':'touchStart','move':'touchMove','up':'touchEnd','cancel':'touchCancel'}[kind],'touchPoints':[] if kind in ('up','cancel') else [{'x':x,'y':y,'id':self.id,'radiusX':2,'radiusY':2,'force':1}]})
  elif self.kind=='mouse':
   if kind=='down':self.page.mouse.move(x,y);self.page.mouse.down()
   elif kind=='move':self.page.mouse.move(x,y,steps=8)
   elif kind=='up':self.page.mouse.up()
   else:self.page.keyboard.press('Escape');self.page.mouse.up()
  else:raise ValueError('Unsupported gesture driver')
 def move(self,from_pt,to_pt):
  for j in range(1,5):self.event('move',from_pt[0]+(to_pt[0]-from_pt[0])*j/4,from_pt[1]+(to_pt[1]-from_pt[1])*j/4)
def ghost(p,valid):
 g=p.locator('#plan .plan-move-ghost[data-valid='+str(valid).lower()+']');g.wait_for(state='visible',timeout=3000)
 assert g.get_attribute('data-valid')==str(valid).lower(),(g.get_attribute('data-valid'),p.locator('#plan-move-hint').inner_text())
 assert g.evaluate("e=>getComputedStyle(e).pointerEvents")=='none'
 return g
def drag(p,g,ident,target,valid=True,cancel=False,screenshot=None):
 before=rect(p,ident)
 # Noncenter grab verifies offsets survive the move, including rotation.
 ox=before['w']*.38;oz=before['d']*.6
 start=plan_point(p,before['x']+ox,before['z']+oz)
 end=plan_point(p,target[0]+ox,target[1]+oz,False)
 g.event('down',*start);g.move(start,end)
 p.wait_for_timeout(120)
 preview=ghost(p,valid)
 assert p.locator('#plan').get_attribute('data-dragging')=='true'
 assert p.locator('#plan-move-hint').get_attribute('data-error')==str(not valid).lower()
 assert rect(p,ident)==before,'Move preview mutated original model DOM before release'
 if screenshot:
  p.locator('#plan').screenshot(path=str(OUT/screenshot));p.screenshot(path=str(OUT/('workspace-'+screenshot)));(OUT/(screenshot+'.txt')).write_text(p.locator('#plan-move-hint').inner_text())
 g.event('cancel' if cancel else 'up',*end)
 p.locator('#plan .plan-move-ghost').wait_for(state='detached',timeout=3000)
 return before
def place(p,typ,x,z):
 show_library(p);p.locator('#search').fill(typ);tap(p,p.locator(f'#catalog [data-add="{typ}"]'));q=plan_point(p,x,z)
 if TOUCH:p.touchscreen.tap(*q)
 else:p.mouse.click(*q)
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,TOUCH)
 assert p.viewport_size=={'width':WIDTH,'height':HEIGHT} or (not TOUCH and p.viewport_size=={'width':1280,'height':900})
 p.add_init_script("""window.__planPointerLog=[];document.addEventListener('pointerdown',e=>{if(e.target?.closest?.('#plan'))window.__planPointerLog.push({type:e.pointerType,trusted:e.isTrusted})},true)""")
 # Init-script attaches only on navigations, so install current too.
 p.evaluate("""()=>{window.__planPointerLog=[];document.addEventListener('pointerdown',e=>{if(e.target?.closest?.('#plan'))window.__planPointerLog.push({type:e.pointerType,trusted:e.isTrusted})},true)}""")
 try:
  tap(p,p.locator('[data-start=custom]').first);p.locator('#workspace-design').wait_for(state='visible')
  tap(p,p.locator('#view-plan'));assert p.locator('#plan-move-controls').is_visible()
  arm(p,False);assert p.locator('#plan-move-grid').input_value()=='10' and p.locator('#plan-move-edges').is_checked()
  # Actual catalog insertion by click/tap in SVG, not quick-place.
  place(p,'console',1100,775);place(p,'display',3100,810)
  tap(p,p.locator('#room-features summary'));p.locator('#feature-type').select_option('door');p.locator('#feature-wall').select_option('south')
  for key,value in [('offset',600),('width',900),('height',2100)]:p.locator('#feature-'+key).fill(str(value))
  tap(p,p.locator('#feature-apply'));assert p.locator('#plan [data-opening]').count()==1
  base=snap_saved(p);assert len(base['project']['pieces'])==2
  ident=next(x['id'] for x in base['project']['pieces'] if x['type']=='console');ob=next(x['id'] for x in base['project']['pieces'] if x['type']=='display')
  assert model_piece(base,ident)['x']==500 and model_piece(base,ident)['z']==600
  assert model_piece(base,ob)['x']==2600 and model_piece(base,ob)['z']==600
  q=plan_point(p,1100,775);p.touchscreen.tap(*q) if TOUCH else p.mouse.click(*q)
  assert p.locator('#piece-select').input_value()==ident
  g=Gesture(ctx,p,'cdp' if ENGINE=='chromium' and TOUCH else 'mouse')
  # Off mode: desktop drag cannot change furniture; real Chromium touch swipe
  # on a blank area can scroll, as it should when no move is armed.
  if g.kind=='cdp':
   q=plan_point(p,4200,2300);y0=p.evaluate('scrollY');g.event('down',*q);g.move(q,(q[0],q[1]-140));g.event('up',q[0],q[1]-140)
   p.wait_for_timeout(300);assert p.evaluate('scrollY')>y0+20,(y0,p.evaluate('scrollY'))
  else:
   q=plan_point(p,1100,775);end=(q[0]+30,q[1]+30);g.event('down',*q);g.move(q,end);g.event('up',*end)
  assert snap_saved(p)==base and p.locator('#plan .plan-move-ghost').count()==0
  arm(p,True);set_grid(p,50,False)
  drag(p,g,ident,(1000,1300),screenshot='valid-ghost.png')
  moved=snap_saved(p);assert len(moved['history'])==len(base['history'])+1 and moved['history'][-1]==base['project']
  assert model_piece(moved,ident)==dict(model_piece(base,ident),x=1000,z=1300)
  assert model_piece(moved,ob)==model_piece(base,ob)
  old=d.state(p,base['project']);new=d.state(p,moved['project'])
  assert old['quote']==new['quote'] and old['bom']['panels']==new['bom']['panels']
  # Existing pieces/quote unchanged except actual BOM position.
  assert next(x for x in new['bom']['pieces'] if x['id']==ident)['position']['x']==1000
  arm(p,True);set_grid(p,50,False)
  drag(p,g,ident,(2600,600),valid=False,screenshot='collision-ghost.png')
  assert snap_saved(p)==moved
  arm(p,True);set_grid(p,50,False)
  drag(p,g,ident,(-300,1300),valid=False,screenshot='outside-ghost.png')
  assert snap_saved(p)==moved
  arm(p,True);set_grid(p,50,False)
  drag(p,g,ident,(500,3200),valid=False,screenshot='opening-ghost.png')
  assert snap_saved(p)==moved
  arm(p,True);set_grid(p,50,False)
  drag(p,g,ident,(1500,1700),cancel=True)
  assert snap_saved(p)==moved
  # A normal tap in armed mode is still only selection, not a history entry.
  q=plan_point(p,3100,810);p.touchscreen.tap(*q) if TOUCH else p.mouse.click(*q)
  assert p.locator('#piece-select').input_value()==ob and snap_saved(p)==moved
  tap(p,p.locator('#undo'));assert snap_saved(p)['project']==base['project']
  tap(p,p.locator('#redo'));assert snap_saved(p)==moved
  select(p,ident);show_details(p);p.locator('#select-panel [data-field=rotation]').select_option('90');tap(p,p.locator('#apply-piece'))
  rotated=snap_saved(p);show_design(p);assert model_piece(rotated,ident)['rotation']==90 and rect(p,ident)['w']==350 and rect(p,ident)['d']==1200
  arm(p,True);set_grid(p,50,False);drag(p,g,ident,(4500,1400))
  near=snap_saved(p);assert model_piece(near,ident)==dict(model_piece(rotated,ident),x=4500,z=1400)
  arm(p,True);set_grid(p,1,True);drag(p,g,ident,(4630,1400),screenshot='edge-snap-ghost.png')
  edge=snap_saved(p);assert model_piece(edge,ident)['x']==4650 and abs(model_piece(edge,ident)['z']-1400)<=5,model_piece(edge,ident)
  assert len(edge['history'])==len(near['history'])+1 and edge['history'][-1]==near['project']
  assert not p.evaluate("""async q=>(await import('/model.mjs')).validate(q)""",edge['project'])
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  arm(p,True);assert 'حرّك الأثاث' in p.locator('#plan-move-toggle').inner_text()
  assert p.locator('#plan-move-hint').inner_text()
  # WebKit receives a trusted native mouse drag and trusted touchscreen taps,
  # not a fabricated touch pointer or a claim of physical Safari drag.
  ptr=p.evaluate('window.__planPointerLog');assert any(x['trusted'] and x['type']==('touch' if TOUCH else 'mouse') for x in ptr),ptr
  if ENGINE=='webkit' and TOUCH:assert any(x['type']=='mouse' and x['trusted'] for x in ptr),ptr
  arm(p,False);tap(p,p.locator('#view-3d'));assert p.locator('#plan-move-controls').is_hidden() and p.locator('#plan').is_hidden()
  tap(p,p.locator('#view-plan'));arm(p,False)
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert snap_saved(p)==edge
  tap(p,p.locator('#view-plan'));arm(p,False);assert rect(p,ident)['x']==4650 and rect(p,ident)['w']==350
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='ltr'
  (OUT/'pointer-types.json').write_text(json.dumps(ptr,indent=2))
  print('PASS packaged '+ENGINE+' '+str(WIDTH)+' move '+g.kind+' fallback='+str(FALLBACK)+': catalog tap, off mode/scroll, atomic drag, collision/outside/measured opening/cancel rollback, grid and wall snap, rotated footprint, actual quote/BOM/history, AR, reload. WebKit native mouse and touchscreen taps verified; native touch drag not exposed by Playwright.',flush=True)
 finally:ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if ENGINE=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
