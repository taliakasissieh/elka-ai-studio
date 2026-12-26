"""Actual concave room editor, furniture obstruction, exact enhanced/fallback walk."""
import importlib.util,pathlib,sys,os,json,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
WIDTH=w.WIDTH;ENGINE=w.ENGINE;OUT=w.OUT;tap=w.tap
FALLBACK=os.getenv('ELKA_FORCE_FALLBACK')=='1'
def place(p,typ,x,z,expected=True):
 if not p.locator('#catalog').is_visible():tap(p,p.locator('#studio-library'))
 p.locator('#search').fill(typ);tap(p,p.locator('#catalog [data-add='+typ+']'));c.point(p,x,z)
def design(p):
 if not p.locator('#workspace-design').is_visible():tap(p,p.locator('#workspace-tab-design'))
def details(p):
 if not p.locator('#workspace-details').is_visible():tap(p,p.locator('#workspace-tab-details'))
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 try:
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'));tap(p,p.locator('#room-footprint summary'))
  p.locator('#footprint-shape').select_option('notch');p.locator('#footprint-corner').select_option('north-west');p.locator('#footprint-w').fill('1300');p.locator('#footprint-d').fill('1600');tap(p,p.locator('#footprint-apply'))
  base=c.save(p);assert base['project']['room']['notch']==dict(corner='north-west',w=1300,d=1600)
  assert p.locator('#plan [data-room-outline=notch]').get_attribute('points')=='1300,0 5000,0 5000,4000 0,4000 0,1600 1300,1600'
  # Real catalogue placement: the missing corner refuses a piece, then valid same pending placement.
  place(p,'console',600,175);assert c.save(p)==base
  c.point(p,600,1875);now=c.save(p);assert len(now['project']['pieces'])==1
  console=now['project']['pieces'][0];assert (console['x'],console['z'])==(0,1700)
  p.locator('#piece-select').select_option(console['id']);details(p);p.locator('#select-panel [data-field=rotation]').select_option('180');tap(p,p.locator('#apply-piece'));design(p)
  place(p,'wardrobe',3500,300);place(p,'sofa',3500,3450);place(p,'coffee-table',3500,2300)
  final=c.save(p);q=final['project'];assert len(q['pieces'])==4
  quote=w.estimate_bom(p,q)
  check=p.evaluate("""async q=>{const {geometry}=await import('/render.mjs'),{validate}=await import('/model.mjs'),{roomFloorRectangles}=await import('/room-footprint.mjs');const f=geometry(q,null,.58),r=roomFloorRectangles(q.room);return {errors:validate(q),floor:r,missing:f.filter(x=>x.part==='room-floor').some(x=>x.vs.some(v=>v[0]>0&&v[0]<1300&&v[2]>0&&v[2]<1600)),walls:f.filter(x=>x.part==='room-wall-notch-horizontal'||x.part==='room-wall-notch-vertical').length}}""",q)
  assert not check['errors'] and not check['missing'] and check['walls']==12
  assert sum(x['w']*x['d'] for x in check['floor'])==5000*4000-1300*1600
  p.screenshot(path=str(OUT/'actual-concave-plan.png'));tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-top'));w.frame(p,'native-concave-top')
  # Actual obstructed drawer cannot open via checked pick.
  fields=p.locator('#front-pick-fields')
  if not fields.evaluate('e=>e.open'):tap(p,fields.locator('summary'))
  p.locator('#front-pick-piece').select_option(console['id']);p.locator('#front-pick-part').select_option('console-drawer-body-0');tap(p,p.locator('#front-pick-open'))
  assert p.locator('#front-pick-status').get_attribute('data-reason')=='STATIC_CLEARANCE'
  assert p.locator('#viewport').get_attribute('data-operated-pieces')=='0'
  assert c.save(p)==final
  def ready(label,view,pose=None):
   dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
   assert stage.get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
   actual=img.evaluate('e=>({w:e.naturalWidth,h:e.naturalHeight,src:e.src})')
   assert actual['w']>=500
   note=dlg.locator('.elka-image-presentation-status').text_content()
   if view=='room' and not FALLBACK:
    assert stage.get_attribute('data-notch-styling-omitted')=='true' and stage.get_attribute('data-styled')=='false'
    assert 'Optional room styling was withheld for the measured L-shaped footprint.' in note
   elif view=='overhead':assert stage.get_attribute('data-actual-view')=='overhead'
   elif view=='walk':
    assert stage.get_attribute('data-actual-view')=='walk' and json.loads(stage.get_attribute('data-walk-pose'))==pose and w.pose(p)==pose
    expected=p.evaluate("""async v=>{const m=await import('/preview.mjs');return m.renderDesignPreview(v.q,{width:v.w,height:v.h,view:'walk',perspective:true,styled:false,walkPose:v.pose,quality:'feature'})}""",dict(q=q,w=actual['w'],h=actual['h'],pose=pose))
    assert actual['src']==expected['dataURL']
   (OUT/(label+'.png')).write_bytes(base64.b64decode(actual['src'].split(',',1)[1]));(OUT/(label+'-notes.txt')).write_text(note or '');dlg.screenshot(path=str(OUT/(label+'-modal.png')))
   return actual['src']
  tap(p,p.locator('#render-current-room'));ready('concave-room','room')
  tap(p,p.locator('[data-preview-camera=overhead]'));ready('concave-overhead','overhead');p.keyboard.press('Escape')
  tap(p,p.locator('#walk-toggle'));assert w.active(p);pose=w.pose(p)
  assert p.evaluate("async ({q,pose})=>(await import('/walk-camera.mjs')).walkPoseValid(q,pose)",dict(q=q,pose=pose))
  tap(p,p.locator('#walk-capture'));ready('concave-walk','walk',pose);p.keyboard.press('Escape');assert w.active(p) and w.pose(p)==pose
  tap(p,p.locator('#walk-toggle'));assert c.save(p)==final and w.estimate_bom(p,q)==quote
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',ENGINE,WIDTH,'actual measured concave plan, rejected notch placement and drawer sweep, enhanced room/overhead/exact walk with correct staging disclosure, unchanged model/quote/BOM/history fallback='+str(FALLBACK),flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
