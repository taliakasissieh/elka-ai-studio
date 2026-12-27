"""Actual handleless appearance, same model geometry and sweep, exact technical exports."""
import importlib.util,pathlib,sys,os,json,base64,zipfile,csv,io
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
spec=importlib.util.spec_from_file_location('pick',SRC/'front-pick-artifact.py');f=importlib.util.module_from_spec(spec);spec.loader.exec_module(f)
WIDTH=w.WIDTH;ENGINE=w.ENGINE;OUT=w.OUT;tap=w.tap
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 try:
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'));f.place(p,'base',1800,1700);base=c.save(p);part=base['project']['pieces'][0];ident=part['id']
  p.locator('#piece-select').select_option(ident);f.details(p);p.locator('#door-hinge').select_option('right');tap(p,p.locator('#door-hinge-apply'));standard=c.save(p);q=standard['project']
  f.design(p);tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'));canvas=p.locator('#viewport');assert canvas.evaluate("e=>!!e.getContext('webgl')")
  def capture(label,opened=False):
   tap(p,p.locator('#render-selected-detail'));dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
   assert stage.get_attribute('data-preview-quality')=='enhanced' and stage.get_attribute('data-actual-view')=='detail' and stage.get_attribute('data-focus-id')==ident
   src=img.evaluate('e=>e.src');note=dlg.locator('.elka-image-presentation-status').text_content()
   assert ('Opened doors and drawers are visual operation only' in note)==opened
   (OUT/(label+'.png')).write_bytes(base64.b64decode(src.split(',',1)[1]));(OUT/(label+'-notes.txt')).write_text(note or '');dlg.screenshot(path=str(OUT/(label+'-modal.png')))
   p.keyboard.press('Escape');return src,note
  def open_door(project):
   tap(p,p.locator('#camera-front'))
   if p.locator('#front-pick-toggle').get_attribute('aria-pressed')!='true':tap(p,p.locator('#front-pick-toggle'))
   f.pick_point(p,project,ident,'door-1');controls=p.locator('#front-pick-controls')
   assert controls.get_attribute('data-picked-part')=='door-1' and controls.get_attribute('data-pick-source')=='canvas' and canvas.get_attribute('data-operated-pieces')=='0'
   tap(p,p.locator('#front-pick-open'));assert p.locator('#front-pick-status').get_attribute('data-reason')=='OPENED' and canvas.get_attribute('data-operated-pieces')=='1'
  def native_detail(project,label,opened=False):
   src=p.evaluate("""async v=>(await import('/render.mjs')).renderPreview(v.q,{view:'detail',focusId:v.id,width:840,height:560,operations:v.opened?{[v.id]:{door:1,doorParts:['door-1']}}:{}})""",dict(q=project,id=ident,opened=opened))
   (OUT/(label+'.png')).write_bytes(base64.b64decode(src.split(',',1)[1]));return src
  standard_native=w.frame(p,'standard-closed-native');sd=native_detail(q,'standard-closed-native-detail');sc,_=capture('standard-closed')
  open_door(q);so,_=capture('standard-open',True);assert so!=sc;w.frame(p,'standard-open-native');tap(p,p.locator('#batch-close-all'))
  p.locator('#piece-select').select_option(ident);f.details(p);p.locator('#handle-system').select_option('push-to-open');assert c.save(p)==standard;tap(p,p.locator('#handle-system-apply'))
  push=c.save(p);qp=push['project'];assert qp['pieces'][0]['handleSystem']=='push-to-open' and qp['pieces'][0]['doorHinge']=='right' and push['history'][-1]==q
  check=p.evaluate("""async v=>{const m=await import('/model.mjs'),g=await import('/render.mjs'),o=await import('/cabinet-operation.mjs'),a=v.a.pieces[0],b=v.b.pieces[0],strip=faces=>faces.map(({grip,...x})=>x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);let poses=[];for(const amount of [0,.4,1]){const state={door:amount,doorParts:['door-1']},op={[a.id]:state},x=g.geometry(v.a,null,.58,{operations:op}),y=g.geometry(v.b,null,.58,{operations:op});poses.push({geometry:same(strip(x),strip(y)),onlyGrip:same(x.filter(f=>f.id!==a.id||f.part!=='door-1'),y.filter(f=>f.id!==a.id||f.part!=='door-1')),gripsBefore:x.filter(f=>f.id===a.id&&f.part==='door-1'&&f.grip).map(f=>f.grip),gripsAfter:y.filter(f=>f.id===a.id&&f.part==='door-1'&&f.grip).map(f=>f.grip),sweep:same(o.cabinetOperationPlan(a,state),o.cabinetOperationPlan(b,state)),clearance:same(o.cabinetOperationClearance(v.a,a.id,state),o.cabinetOperationClearance(v.b,b.id,state))})}return {poses,before:m.estimate(v.a),after:m.estimate(v.b),bom:m.bom(v.b)}}""",dict(a=q,b=qp))
  assert all(x['geometry'] and x['onlyGrip'] and x['sweep'] and x['clearance'] and x['gripsBefore']==[3] and not x['gripsAfter'] for x in check['poses'])
  assert check['before']['total']==check['after']['total'] and len(check['after']['unquotedHandleSystems'])==1 and len(check['after']['unquotedDoorHinges'])==1
  assert p.locator('#estimate [data-unquoted-handle-systems=true]').is_visible()
  f.design(p);tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'))
  push_native=w.frame(p,'push-closed-native');pd=native_detail(qp,'push-closed-native-detail');assert pd!=sd,'Actual high-res native selected grip not visible'
  (OUT/'native-room-grip-visibility.txt').write_text('whole-room phone native pixels differ: '+str(w.changed(standard_native,push_native))+'; exact high-resolution actual detail differs: '+str(pd!=sd))
  pc,note=capture('push-closed');assert pc!=sc and 'Handleless appearance is conceptual' in note
  open_door(qp);po,note=capture('push-open',True);assert po!=pc
  w.frame(p,'push-open-native');tap(p,p.locator('#batch-close-all'));assert c.save(p)==push
  if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):p.locator('#workspace-more-tools summary').click()
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#export-technical'))
  zip_path=OUT/'handleless-technical.zip';download.value.save_as(str(zip_path))
  with zipfile.ZipFile(zip_path) as z:
   assert z.testzip() is None;data=json.loads(z.read('project.json'));assert data['project']==qp and data['estimate']==check['after'] and data['bom']==check['bom']
   rows=list(csv.DictReader(io.StringIO(z.read('panel-envelopes.csv').decode())))
   assert any(x['part']=='door-1' and x['handle_system_concept']=='push-to-open' and x['hinge_side_concept']=='right' for x in rows)
  f.details(p);tap(p,p.locator('#component-drawing-open'));img=p.locator('#component-drawing-image');img.wait_for(state='visible');expected=p.evaluate("""async v=>(await import('/component-drawing.mjs')).buildComponentDrawing(v.q,v.id,{view:'closed',lang:'en'}).svg""",dict(q=qp,id=ident))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#component-drawing-download'))
  svg_path=OUT/'handleless-drawing.svg';download.value.save_as(str(svg_path));assert svg_path.read_text()==expected
  tap(p,p.locator('#component-drawing-close'));assert c.save(p)==push
  # Reset only handle system, actual native/PBR closed visuals and canonical project exact restore.
  p.locator('#handle-system').select_option('standard');tap(p,p.locator('#handle-system-apply'));restored=c.save(p);assert restored['project']==q
  f.design(p);tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'));rc,_=capture('standard-restored');assert rc==sc
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',ENGINE,WIDTH,'actual standard/handleless closed/open native+PBR, exact unchanged mesh/sweep/clearance, grip removed, chosen door and right hinge preserved, unquoted baseline, ZIP/SVG, standard exact pixel reset',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
