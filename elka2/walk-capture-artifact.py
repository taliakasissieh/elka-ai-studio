"""Exact packaged UI walkthrough snapshot: real enhanced/native at the actual live pose.
Only local actual model rendering, no provider or external traffic. Synthetic fail-closed
presentation responses are isolated and clearly distinct from real captures.
"""
import importlib.util,pathlib,sys,json,os,base64,math
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('collections',SRC/'collections-artifact.py');c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
WIDTH=c.WIDTH;HEIGHT=c.HEIGHT;ENGINE=c.ENGINE;TOUCH=c.TOUCH;OUT=c.OUT;tap=c.tap;FALLBACK=c.FALLBACK
PREMIUM=os.getenv('ELKA_WALK_PREMIUM')=='1'
def pose(p):return {k:float(p.locator('#viewport').get_attribute('data-walk-'+k)) for k in ('x','y','z','yaw','pitch')}
def state(p,q):return p.evaluate("async q=>{const m=await import('/model.mjs');return [m.estimate(q),m.bom(q)]}",q)
def step(p,a):tap(p,p.locator('[data-walk-action='+a+']'))
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 try:
  if PREMIUM:
   tap(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('living')
   for k,v in [('width',5000),('depth',4200),('height',2700)]:p.locator('#brief-'+k).fill(str(v))
   p.locator('#brief-style').select_option('luxury');tap(p,p.locator('#brief-generate'));p.locator('.brief-render img').wait_for(state='visible',timeout=90000)
   assert p.locator('[data-option]').get_attribute('data-option')=='media';tap(p,p.locator('[data-option]'))
  else:tap(p,p.locator('[data-start=living]').first)
  canvas=p.locator('#viewport');canvas.wait_for(state='visible');p.wait_for_function("document.querySelector('#viewport').width>100")
  assert canvas.evaluate("e=>!!e.getContext('webgl')"),'Native live canvas must be WebGL; enhanced fallback only disables WebGL2'
  capture=p.locator('#walk-capture');assert not capture.is_visible()
  base=c.save(p);quote=state(p,base['project']);assert len(base['project']['pieces'])==(9 if PREMIUM else 5)
  tap(p,p.locator('#walk-toggle'));assert capture.is_visible() and capture.is_enabled() and capture.bounding_box()['height']>=44
  initial=pose(p)
  def snapshot(label,arabic=False,via_escape=False):
   actual_pose=pose(p);dims=canvas.evaluate('e=>[e.width,e.height]')
   canvas.evaluate("e=>e.scrollIntoView({block:'center',inline:'center',behavior:'instant'})");p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
   assert canvas.evaluate("""e=>{const r=e.getBoundingClientRect();return [[r.left+10,r.top+10],[r.right-10,r.bottom-10]].every(([x,y])=>document.elementFromPoint(x,y)===e)}""")
   canvas.screenshot(path=str(OUT/(label+'-live.png')))
   contexts=p.evaluate('window.__qaCollectionsContexts.length')
   tap(p,capture);dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage');img=dlg.locator('.elka-image-presentation-render')
   p.wait_for_function("document.querySelector('dialog[open] .elka-image-presentation-stage')?.dataset.actualView==='walk'",timeout=90000)
   img.wait_for(state='visible',timeout=90000);quality='concept' if FALLBACK else 'enhanced'
   assert stage.get_attribute('data-preview-quality')==quality and stage.get_attribute('data-styled')=='false'
   assert json.loads(stage.get_attribute('data-walk-pose'))==actual_pose and pose(p)==actual_pose and canvas.get_attribute('data-camera-mode')=='walk'
   assert dlg.locator('[data-preview-camera=walk]').get_attribute('aria-pressed')=='true'
   assert dlg.locator('.elka-styling-toggle').is_hidden()
   assert p.evaluate('window.__qaCollectionsContexts.length')==contexts+(0 if FALLBACK else 1)
   actual=img.evaluate('e=>({w:e.naturalWidth,h:e.naturalHeight,src:e.src})')
   assert abs(actual['w']/actual['h']-dims[0]/dims[1])<.003
   assert [int(stage.get_attribute('data-preview-'+k)) for k in ('width','height')]==[actual['w'],actual['h']]
   visible=dlg.evaluate("""d=>{const a=d.querySelector('.elka-image-viewport').getBoundingClientRect(),b=d.querySelector('.elka-image-presentation-render').getBoundingClientRect(),z=d.getBoundingClientRect();return Math.max(0,Math.min(a.bottom,b.bottom,z.bottom,innerHeight)-Math.max(a.top,b.top,z.top,0))}""")
   assert visible>=100,visible
   text=dlg.inner_text();assert (('تم الاحتفاظ بزاوية التجوّل المحددة' if arabic else 'Exact viewpoint retained') if FALLBACK else ('تم التقاط نقطة الوقوف والاتجاه والتأطير نفسها' if arabic else 'Captured the same standing position, direction and framing')) in text
   if FALLBACK:
    independently=p.evaluate("""async v=>{const r=await import('/render.mjs');return r.renderPreview(v.q,{view:'walk',walkPose:v.pose,width:v.w,height:v.h,perspective:true,styled:false})}""",dict(q=base['project'],pose=actual_pose,w=actual['w'],h=actual['h']))
    assert independently==actual['src'],'Exact model-native image from same camera and dimensions'
   else:
    info=p.evaluate("async()=> (await import('/pbr.mjs')).lastPhotographicRenderInfo()")
    assert info['walkPose']==actual_pose,info
    viewinfo=p.evaluate("async v=>(await import('/pbr.mjs')).photographicViewInfo(v.q,{view:'walk',walkPose:v.pose,width:v.w,height:v.h})",dict(q=base['project'],pose=actual_pose,w=actual['w'],h=actual['h']))
    assert viewinfo['actualView']=='walk' and viewinfo['inside'] and viewinfo['walkPose']==actual_pose
   (OUT/(label+'.png')).write_bytes(base64.b64decode(actual['src'].split(',',1)[1]));dlg.screenshot(path=str(OUT/(label+'-modal.png')))
   with p.expect_download(timeout=30000) as dl:tap(p,dlg.locator('[data-preview-save]'))
   assert dl.value.suggested_filename=='ELKA-render.png' and dl.value.path().read_bytes()==base64.b64decode(actual['src'].split(',',1)[1])
   contexts2=p.evaluate('window.__qaCollectionsContexts.length')
   tap(p,dlg.locator('[data-preview-zoom=actual]'));assert img.get_attribute('src')==actual['src'] and p.evaluate('window.__qaCollectionsContexts.length')==contexts2
   tap(p,dlg.locator('[data-preview-zoom=fit]'));assert img.get_attribute('src')==actual['src']
   if via_escape:p.keyboard.press('Escape')
   else:tap(p,dlg.get_by_role('button',name='العودة إلى التجوّل' if arabic else 'Return to walkthrough',exact=True))
   assert not dlg.is_visible() and pose(p)==actual_pose and canvas.get_attribute('data-camera-mode')=='walk'
   assert p.locator('#walk-toggle').get_attribute('aria-pressed')=='true'
   return actual['src'],actual_pose
  # Real first-person movement before capturing.
  step(p,'turn-left');step(p,'look-up');a,pa=snapshot('captured-a',via_escape=True)
  assert pa!=initial
  if TOUCH:
   for key in ('turn-right','turn-right','right','look-down'):step(p,key)
  else:
   tap(p,p.locator('#walk-focus'));canvas.press('ArrowRight');canvas.press('d');canvas.press('PageDown')
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  bimg,pb=snapshot('captured-b-ar',arabic=True)
  assert pa!=pb and a!=bimg
  # Refuse an out-of-room viewpoint before allocating a new render.
  rejected=p.evaluate("""async v=>{const r=await import('/preview.mjs');try{await r.renderDesignPreview(v.q,{view:'walk',walkPose:{...v.pose,x:-50},width:500,height:350});return false}catch{return true}}""",dict(q=base['project'],pose=pb))
  assert rejected
  # Real presentation component synthetic mismatched result: no counterfeit image/Save.
  failclosed=p.evaluate("""async v=>{const {mountPresentation}=await import('/presentation.mjs');let calls=0;const m=mountPresentation({renderPreview:async()=>{calls++;return {dataURL:v.src,quality:'enhanced',view:'walk',actualView:'walk',walkPose:{...v.pose,x:v.pose.x+1}}}});try{const ok=await m.show(v.q,'test fixture',{existing:true,initialView:'walk',walkPose:v.pose,walkFrame:{width:800,height:600}}),d=[...document.querySelectorAll('dialog[open]')].at(-1),s=d.querySelector('.elka-image-presentation-stage');return !ok&&calls===2&&s.dataset.actualView===''&&d.querySelector('.elka-image-presentation-render').hidden&&d.querySelector('[data-preview-save]').disabled&&d.innerText.includes('No substitute image')}finally{m.dispose()}}""",dict(q=base['project'],pose=pb,src=bimg))
  assert failclosed
  assert pose(p)==pb and c.save(p)==base and state(p,base['project'])==quote
  tap(p,p.locator('#walk-toggle'));assert not capture.is_visible()
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS actual walk capture',ENGINE,WIDTH,'quality='+('concept' if FALLBACK else 'enhanced'),'two exact moved poses/aspects/pixels, native fallback verified, exact PNG Save/Fit, escape/Return/live preservation, invalid pose+synthetic wrong metadata refused, AR, immutable project/quote/BOM/history, no external',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  browser=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(browser,origin)
  finally:browser.close()
