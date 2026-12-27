"""Actual checked batch operations, independent canonical subset and rendered pixels.
Native WebGL / forced Canvas2D, local enhanced capture, no external services.
"""
import importlib.util,pathlib,sys,os,json,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
WIDTH=w.WIDTH;HEIGHT=w.HEIGHT;ENGINE=w.ENGINE;TOUCH=w.TOUCH;OUT=w.OUT;tap=w.tap
FALLBACK=os.getenv('ELKA_BATCH_CANVAS2D')=='1'
def model(p):return c.save(p)
def plan(p,q,kind,operations={}):
 return p.evaluate("""async v=>(await import('/batch-operation.mjs')).planBatchCabinetOperations(v.q,{kind:v.kind,operations:v.operations})""",dict(q=q,kind=kind,operations=operations))
def backing(p):
 return p.evaluate("""async()=>{const canvas=document.querySelector('#viewport'),a=window.__qaBatchPixels;const f=a??{w:canvas.width,h:canvas.height,rgba:new Uint8Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data)};const rgba=f.rgba;let min=255,max=0;for(let i=0;i<rgba.length;i+=4){min=Math.min(min,rgba[i]);max=Math.max(max,rgba[i]);}if(max-min<20)throw Error('Blank backing pixels');const h=await crypto.subtle.digest('SHA-256',rgba);return {w:f.w,h:f.h,hash:Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('')}}""")
def count(p):return int(p.locator('#viewport').get_attribute('data-operated-pieces'))
def apply(p,q,kind,operations={}):
 expected=plan(p,q,kind,operations)
 tap(p,p.locator('#batch-close-all' if kind=='close' else '#batch-open-'+kind))
 summary=expected['summary'];status=p.locator('#batch-operation-status')
 for key,value in summary.items():
  attr='data-'+''.join('-'+x.lower() if x.isupper() else x for x in key)
  assert int(status.get_attribute(attr) or 0)==value,(key,value,status.get_attribute(attr))
 assert count(p)==len(expected['operations'])
 return expected
def exact_render(p,q,operations,label,view='room',pose=None):
 tap(p,p.locator('#walk-capture' if view=='walk' else '#render-current-room'))
 dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
 quality='concept' if FALLBACK else 'enhanced'
 assert stage.get_attribute('data-preview-quality')==quality
 if view=='walk':
  assert stage.get_attribute('data-actual-view')=='walk' and json.loads(stage.get_attribute('data-walk-pose'))==pose
  assert w.pose(p)==pose
 actual=img.evaluate('e=>({w:e.naturalWidth,h:e.naturalHeight,src:e.src})')
 expected=p.evaluate("""async v=>{const m=await import('/preview.mjs');return m.renderDesignPreview(v.q,{width:v.w,height:v.h,view:v.view,az:v.view==='room'?.58:undefined,el:v.view==='room'?.24:undefined,perspective:true,styled:v.view==='room',operations:v.ops,...(v.view==='walk'?{walkPose:v.pose,quality:'feature'}:{})})}""",dict(q=q,w=actual['w'],h=actual['h'],view=view,ops=operations,pose=pose))
 assert expected['dataURL']==actual['src'],(view,quality,expected['quality'])
 assert 'Opened doors and drawers' in dlg.inner_text() if operations else 'Opened doors and drawers' not in dlg.inner_text()
 (OUT/(label+'.png')).write_bytes(base64.b64decode(actual['src'].split(',',1)[1]));dlg.screenshot(path=str(OUT/(label+'-modal.png')))
 p.keyboard.press('Escape');assert count(p)==len(operations)
 if view=='walk':assert w.active(p) and w.pose(p)==pose
 return actual['src']
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 # Observe actual live native draw pixels synchronously while the WebGL
 # drawing buffer is valid. Screenshots can differ by a physical rounding
 # pixel after scrolling, even when the camera/backing pixels are identical.
 p.add_init_script("""(()=>{const proto=globalThis.WebGLRenderingContext?.prototype;if(!proto)return;const original=proto.drawArrays;proto.drawArrays=function(...args){const result=original.apply(this,args);if(this.canvas?.id==='viewport'){const w=this.drawingBufferWidth,h=this.drawingBufferHeight;if(w>0&&h>0){const rgba=new Uint8Array(w*h*4);this.readPixels(0,0,w,h,this.RGBA,this.UNSIGNED_BYTE,rgba);window.__qaBatchPixels={w,h,rgba}}}return result}})()""")
 p.reload(wait_until='domcontentloaded')
 if FALLBACK:
  p.add_init_script("""(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return old.call(this,t,...a)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=kitchen]').first);canvas=p.locator('#viewport');canvas.wait_for(state='visible')
  assert canvas.evaluate("e=>!!e.getContext('webgl')")== (not FALLBACK)
  base=model(p);q=base['project'];before=w.estimate_bom(p,q)
  tap(p,p.locator('#camera-front'));closed=w.frame(p,'native-closed');closed_backing=backing(p)
  assert p.locator('#batch-operation-controls').is_visible() and p.locator('#batch-close-all').is_disabled()
  doors=apply(p,q,'doors');assert doors['summary']['openedParts']==6 and doors['summary']['skippedParts']==0
  repeated=apply(p,q,'doors',doors['operations']);assert repeated['summary']['alreadyParts']==6 and not repeated['changed']
  drawers=apply(p,q,'drawers',doors['operations']);ops=drawers['operations'];assert drawers['summary']['openedParts']==3 and len(ops)==7
  opened=w.frame(p,'native-opened');assert w.changed(closed,opened);assert backing(p)['hash']!=closed_backing['hash']
  p.locator('#batch-operation-controls').evaluate("e=>e.scrollIntoView({block:'end',behavior:'instant'})");p.screenshot(path=str(OUT/'batch-controls.png'))
  drawer=next(x for x in q['pieces'] if x['type']=='drawer');p.locator('#piece-select').select_option(drawer['id']);assert p.locator('#operation-drawers').input_value()=='100'
  tap(p,p.locator('#close-drawers'));assert count(p)==6
  drawers=apply(p,q,'drawers',doors['operations']);assert p.locator('#operation-drawers').input_value()=='100'
  # Exact independent opened room and exact walk capture both consume the complete map.
  full=exact_render(p,q,ops,'opened-render')
  tap(p,p.locator('#walk-toggle'));assert w.active(p) and not p.locator('#batch-operation-controls').is_visible()
  pose=w.pose(p);walk=exact_render(p,q,ops,'opened-walk-capture','walk',pose)
  assert w.active(p) and count(p)==7;tap(p,p.locator('#walk-toggle'));assert count(p)==7
  result=apply(p,q,'close',ops);assert result['summary']['closedPieces']==7 and p.locator('#operation-drawers').input_value()=='0'
  p.locator('#piece-select').select_option('');restored=w.frame(p,'native-restored');restored_backing=backing(p);assert restored_backing==closed_backing,(closed_backing,restored_backing);(OUT/'native-exact-backing.json').write_text(json.dumps({'closed':closed_backing,'restored':restored_backing}))
  assert exact_render(p,q,{},'closed-render')!=full
  assert model(p)==base and w.estimate_bom(p,q)==before
  # Actual living starter blocked sideboard three leaves.
  tap(p,p.locator('#home'));tap(p,p.locator('[data-start=living]').first);living=model(p)
  static=apply(p,living['project'],'doors');assert static['summary']['skippedParts']==3 and not static['operations']
  tap(p,p.locator('#batch-operation-skipped summary'));assert p.locator('[data-batch-skipped][data-reason=STATIC_CLEARANCE]').count()==3
  assert model(p)==living
  # Individually clear consoles facing each other, simultaneously conflicting.
  tap(p,p.locator('#home'));tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
  for x,z in [(1600,1175),(1600,1825)]:
   if not p.locator('#catalog').is_visible():tap(p,p.locator('#studio-library'))
   p.locator('#search').fill('console');tap(p,p.locator('#catalog [data-add=console]'));c.point(p,x,z)
  two=model(p);a,b=two['project']['pieces'];assert (a['x'],a['z'],b['x'],b['z'])==(1000,1000,1000,1650)
  p.locator('#piece-select').select_option(b['id'])
  if not p.locator('#workspace-details').is_visible():tap(p,p.locator('#workspace-tab-details'))
  p.locator('#select-panel [data-field=rotation]').select_option('180');tap(p,p.locator('#apply-piece'))
  if not p.locator('#workspace-design').is_visible():tap(p,p.locator('#workspace-tab-design'))
  tap(p,p.locator('#view-3d'));opp=model(p);qq=opp['project']
  first=apply(p,qq,'drawers');assert first['summary']['openedParts']==2 and first['summary']['skippedParts']==2
  assert all(r['reason']=='POSSIBLE_BATCH_SWEEP' and r['targetId']==a['id'] for r in first['skipped'])
  tap(p,p.locator('#batch-operation-skipped summary'));assert p.locator('[data-batch-skipped][data-reason=POSSIBLE_BATCH_SWEEP]').count()==2
  rep=apply(p,qq,'drawers',first['operations']);assert not rep['changed'] and rep['summary']['alreadyParts']==2
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert p.locator('[data-batch-skipped][data-reason=POSSIBLE_BATCH_SWEEP]').count()==2
  p.locator('#batch-operation-controls').evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})");p.screenshot(path=str(OUT/'batch-conflict-ar.png'))
  assert model(p)==opp
  apply(p,qq,'close',first['operations']);assert count(p)==0
  tap(p,p.locator('#view-plan'));assert p.locator('#batch-operation-controls').is_hidden()
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert model(p)==opp
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS actual batch operation',ENGINE,WIDTH,'canvas2d='+str(FALLBACK),'6 doors+3 drawers, repeat/selected sync, actual native pixels and exact room+walk operation map, static/opposing conflict, closed restore, Arabic/reopen/history/quote/BOM unchanged',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
