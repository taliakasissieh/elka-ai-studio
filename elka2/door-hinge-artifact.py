"""Actual selected single leaf hinge side, obstacle sweep, native/PBR, ZIP/SVG."""
import importlib.util,pathlib,sys,os,json,base64,zipfile,csv,io
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
spec=importlib.util.spec_from_file_location('pick',SRC/'front-pick-artifact.py');f=importlib.util.module_from_spec(spec);spec.loader.exec_module(f)
WIDTH=w.WIDTH;ENGINE=w.ENGINE;OUT=w.OUT;tap=w.tap
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 try:
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'));f.place(p,'base',1800,1700);left=c.save(p);q=left['project'];part=q['pieces'][0];ident=part['id'];assert (part['x'],part['z'],part['w'],part['d'])==(1500,1400,600,600)
  tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'));canvas=p.locator('#viewport');assert canvas.evaluate("e=>!!e.getContext('webgl')")
  p.locator('#piece-select').select_option(ident)
  def capture(label,opened=False):
   tap(p,p.locator('#render-selected-detail'));dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
   assert stage.get_attribute('data-preview-quality')=='enhanced' and stage.get_attribute('data-actual-view')=='detail' and stage.get_attribute('data-focus-id')==ident
   src=img.evaluate('e=>e.src');note=dlg.locator('.elka-image-presentation-status').text_content()
   assert ('Opened doors and drawers are visual operation only' in note)==opened
   (OUT/(label+'.png')).write_bytes(base64.b64decode(src.split(',',1)[1]));(OUT/(label+'-notes.txt')).write_text(note or '');dlg.screenshot(path=str(OUT/(label+'-modal.png')))
   p.keyboard.press('Escape');return src,note
  def select_front(project):
   tap(p,p.locator('#camera-front'))
   if p.locator('#front-pick-toggle').get_attribute('aria-pressed')!='true':tap(p,p.locator('#front-pick-toggle'))
   f.pick_point(p,project,ident,'door-1')
   controls=p.locator('#front-pick-controls');assert controls.get_attribute('data-picked-part')=='door-1' and controls.get_attribute('data-pick-source')=='canvas'
   assert canvas.get_attribute('data-operated-pieces')=='0'
  leftclosed=w.frame(p,'left-closed-native');lc,_=capture('left-closed')
  select_front(q);tap(p,p.locator('#front-pick-open'));assert p.locator('#front-pick-status').get_attribute('data-reason')=='OPENED'
  assert canvas.get_attribute('data-operated-pieces')=='1';lo,_=capture('left-open',True);assert lo!=lc
  assert w.changed(leftclosed,w.frame(p,'left-open-native'));tap(p,p.locator('#batch-close-all'));assert canvas.get_attribute('data-operated-pieces')=='0'
  # Measured column placed on standard left sweep, not right sweep.
  tap(p,p.locator('#view-plan'));w.add_column(p,1520,2400,100,100)
  blocked=c.save(p);qq=blocked['project'];col=qq['room']['columns'][0];assert (col['x'],col['z'])==(1520,2400)
  tap(p,p.locator('#view-3d'));select_front(qq);tap(p,p.locator('#front-pick-open'))
  assert p.locator('#front-pick-status').get_attribute('data-reason')=='STATIC_CLEARANCE' and canvas.get_attribute('data-operated-pieces')=='0';assert c.save(p)==blocked
  p.keyboard.press('Escape');p.locator('#piece-select').select_option(ident);f.details(p)
  p.locator('#door-hinge').select_option('right');assert c.save(p)==blocked;tap(p,p.locator('#door-hinge-apply'))
  right=c.save(p);qr=right['project'];assert qr['pieces'][0]['doorHinge']=='right' and right['history'][-1]==blocked['project']
  model=p.evaluate("""async v=>{const m=await import('/model.mjs'),g=await import('/render.mjs'),o=await import('/cabinet-operation.mjs'),a=v.left.pieces[0],b=v.right.pieces[0],state={door:1,doorParts:['door-1']};return {left:o.cabinetOperationPlan(a,state).doors[0],right:o.cabinetOperationPlan(b,state).doors[0],blocked:o.cabinetOperationClearance(v.left,a.id,state).warnings,clear:o.cabinetOperationClearance(v.right,b.id,state).warnings,leftGrip:g.geometry(v.left,null,.58).filter(f=>f.id===a.id&&f.part==='door-1'&&f.grip).map(f=>f.grip),rightGrip:g.geometry(v.right,null,.58).filter(f=>f.id===b.id&&f.part==='door-1'&&f.grip).map(f=>f.grip),before:m.estimate(v.left),after:m.estimate(v.right),bom:m.bom(v.right)}}""",dict(left=qq,right=qr))
  assert model['left']['pivotX']<model['right']['pivotX'] and model['left']['maxAngleRadians']<0<model['right']['maxAngleRadians']
  assert any(x['targetId']==col['id'] for x in model['blocked']) and not model['clear']
  assert model['leftGrip']==[2] and model['rightGrip']==[3] and model['before']['total']==model['after']['total'] and len(model['after']['unquotedDoorHinges'])==1
  assert p.locator('#estimate [data-unquoted-door-hinges=true]').is_visible()
  f.design(p);tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'));rightclosed=w.frame(p,'right-closed-native')
  rc,note=capture('right-closed');assert 'Custom right-side hinge hardware and installation are unquoted' in note and rc!=lc
  select_front(qr);tap(p,p.locator('#front-pick-open'));assert p.locator('#front-pick-status').get_attribute('data-reason')=='OPENED'
  ro,note=capture('right-open',True);assert ro!=rc and ro!=lo
  assert w.changed(rightclosed,w.frame(p,'right-open-native'));tap(p,p.locator('#batch-close-all'));assert c.save(p)==right
  # Actual technical ZIP, its canonical hinge row and exact SVG drawing.
  if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):p.locator('#workspace-more-tools summary').click()
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#export-technical'))
  zip_path=OUT/'right-hinge-technical.zip';download.value.save_as(str(zip_path))
  with zipfile.ZipFile(zip_path) as z:
   assert z.testzip() is None;data=json.loads(z.read('project.json'));assert data['project']==qr and data['estimate']==model['after'] and data['bom']==model['bom']
   rows=list(csv.DictReader(io.StringIO(z.read('panel-envelopes.csv').decode())))
   assert any(x['part']=='door-1' and x['hinge_side_concept']=='right' for x in rows)
  f.details(p);tap(p,p.locator('#component-drawing-open'));img=p.locator('#component-drawing-image');img.wait_for(state='visible');expected=p.evaluate("""async v=>(await import('/component-drawing.mjs')).buildComponentDrawing(v.q,v.id,{view:'closed',lang:'en'}).svg""",dict(q=qr,id=ident))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#component-drawing-download'))
  svg_path=OUT/'right-hinge-drawing.svg';download.value.save_as(str(svg_path));assert svg_path.read_text()==expected
  tap(p,p.locator('#component-drawing-close'));assert c.save(p)==right
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',ENGINE,WIDTH,'actual left/right closed/open PBR and native, actual direct selected door, measured column blocks left only, opposite pivot and grip, exact unquoted quote/history/ZIP/drawing, no external',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
