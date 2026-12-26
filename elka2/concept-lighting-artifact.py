"""Packaged user-entry native/real PBR Day and Evening, exact view-only model and pose."""
import importlib.util,pathlib,sys,os,json,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
WIDTH=w.WIDTH;ENGINE=w.ENGINE;OUT=w.OUT;tap=w.tap
FALLBACK=os.getenv('ELKA_LIGHTING_CANVAS2D')=='1'
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 if FALLBACK:
  p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...a)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=living]').first);canvas=p.locator('#viewport')
  assert canvas.evaluate("e=>!!e.getContext('webgl')")== (not FALLBACK)
  before=c.save(p);q=before['project'];quote=w.estimate_bom(p,q)
  def live(mode):
   assert canvas.get_attribute('data-lighting-mode')==mode
   assert p.locator('#lighting-'+mode).get_attribute('aria-pressed')=='true'
  live('day');day=w.frame(p,'native-day')
  tap(p,p.locator('#lighting-evening'));live('evening');evening=w.frame(p,'native-evening');assert w.changed(day,evening)
  tap(p,p.locator('#camera-front'));live('evening');assert canvas.get_attribute('data-camera-mode')=='front'
  tap(p,p.locator('#view-plan'));assert not p.locator('#studio-lighting-controls').is_visible();tap(p,p.locator('#view-3d'));live('evening')
  def capture(mode,label,view='room',pose=None):
   dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage')
   p.wait_for_function("(mode)=>document.querySelector('dialog.elka-image-presentation[open] .elka-image-presentation-stage')?.getAttribute('data-lighting-mode')===mode",arg=mode,timeout=90000)
   img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
   assert stage.get_attribute('data-preview-quality')==('concept' if FALLBACK else 'enhanced')
   assert dlg.locator('[data-preview-lighting='+mode+']').get_attribute('aria-pressed')=='true'
   actual=img.evaluate('e=>({w:e.naturalWidth,h:e.naturalHeight,src:e.src})')
   assert actual['w']>=500 and actual['h']>=300
   if view=='walk':
    assert stage.get_attribute('data-actual-view')=='walk' and json.loads(stage.get_attribute('data-walk-pose'))==pose
    assert w.pose(p)==pose
   # Independent actual preview consumes exact current model and same lighting mode.
   expected=p.evaluate("""async v=>{const m=await import('/preview.mjs');return m.renderDesignPreview(v.q,{width:v.w,height:v.h,view:v.view,az:v.view==='room'?.58:undefined,el:v.view==='room'?.24:undefined,perspective:true,styled:v.view==='room',lightingMode:v.mode,...(v.view==='walk'?{walkPose:v.pose,quality:'feature'}:{})})}""",dict(q=q,w=actual['w'],h=actual['h'],view=view,mode=mode,pose=pose))
   assert actual['src']==expected['dataURL'],(view,mode,expected['quality'])
   (OUT/(label+'.png')).write_bytes(base64.b64decode(actual['src'].split(',',1)[1]));dlg.screenshot(path=str(OUT/(label+'-modal.png')))
   return actual['src']
  tap(p,p.locator('#render-current-room'));night=capture('evening','night-room')
  tap(p,p.locator('[data-preview-lighting=day]'));assert capture('day','day-room')!=night
  p.keyboard.press('Escape');live('evening');assert canvas.get_attribute('data-camera-mode')=='front'
  tap(p,p.locator('#walk-toggle'));assert w.active(p);pose=w.pose(p)
  tap(p,p.locator('#lighting-day'));live('day');assert w.pose(p)==pose
  tap(p,p.locator('#lighting-evening'));live('evening');assert w.pose(p)==pose
  tap(p,p.locator('#walk-capture'));capture('evening','walk-evening','walk',pose)
  p.keyboard.press('Escape');assert w.active(p) and w.pose(p)==pose;live('evening')
  tap(p,p.locator('#walk-toggle'));assert canvas.get_attribute('data-camera-mode')=='front';live('evening')
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl' and p.locator('#lighting-evening').inner_text()=='مساء';live('evening')
  assert c.save(p)==before and w.estimate_bom(p,q)==quote
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',ENGINE,WIDTH,'actual mode lighting native+same-model exact room/walk capture, independent modal, pose/price/BOM/history unchanged, Arabic, fallback='+str(FALLBACK),flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
