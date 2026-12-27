"""Actual recovered measured-notch planner entry: valid/partial/failure options and explicit replacement."""
import importlib.util,pathlib,sys,os,json,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
spec=importlib.util.spec_from_file_location('utility',SRC/'room-utilities-artifact.py');u=importlib.util.module_from_spec(spec);spec.loader.exec_module(u)
WIDTH=w.WIDTH;ENGINE=w.ENGINE;OUT=w.OUT;tap=w.tap
NOGPU=os.getenv('ELKA_NOTCH_NOGPU')=='1';MEASURED=os.getenv('ELKA_NOTCH_CASE')=='measured';AR=os.getenv('ELKA_NOTCH_AR')=='1'
def expand(p,sel):
 x=p.locator(sel)
 if not x.evaluate('e=>e.open'):tap(p,x.locator('summary'))
def notch(p,ww,dd):
 expand(p,'#room-footprint');p.locator('#footprint-shape').select_option('notch');p.locator('#footprint-corner').select_option('north-west');p.locator('#footprint-w').fill(str(ww));p.locator('#footprint-d').fill(str(dd));tap(p,p.locator('#footprint-apply'))
def opening(p,kind,wall,off,width,sill,height):
 expand(p,'#room-features');p.locator('#feature-type').select_option(kind);p.locator('#feature-wall').select_option(wall)
 for k,v in [('offset',off),('width',width),('height',height)]+([('sill',sill)] if kind=='window' else []):p.locator('#feature-'+k).fill(str(v))
 tap(p,p.locator('#feature-apply'))
def compare(p,kind,style):
 expand(p,'#notch-layout-comparison');p.locator('#notch-layout-kind').select_option(kind);p.locator('#notch-layout-style').select_option(style);tap(p,p.locator('#notch-layout-generate'))
 p.wait_for_function("!document.querySelector('#notch-layout-generate').disabled",timeout=90000)
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 if NOGPU:
  p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...a)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  if AR:tap(p,p.locator('#lang'))
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'));notch(p,1000,1000)
  if MEASURED:
   opening(p,'window','north',1500,1600,950,1200);opening(p,'door','south',2000,900,0,2100)
   w.add_column(p,3750,1900,300,300);u.fill(p,'water','north',1500,500);tap(p,p.locator('#utility-apply'))
   if not p.locator('#workspace-details').is_visible():tap(p,p.locator('#workspace-tab-details'))
   p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'))
   if not p.locator('#workspace-design').is_visible():tap(p,p.locator('#workspace-tab-design'))
  else:
   tap(p,p.locator('#studio-library'));tap(p,p.locator('#catalog [data-add=chair]'));tap(p,p.locator('#quick-place'))
  before=c.save(p);room=before['project']['room'];style='warm' if MEASURED else 'luxury'
  assert room['notch']==dict(corner='north-west',w=1000,d=1000)
  if MEASURED:assert len(room['features'])==2 and len(room['columns'])==1 and len(room['utilities'])==1 and before['budget']==7000
  else:assert len(before['project']['pieces'])==1
  compare(p,'kitchen',style)
  cards=p.locator('[data-notch-layout]');assert cards.count()==(1 if MEASURED else 3)
  disclosure=p.locator('#notch-layout-comparison').inner_text();assert ('دون ذكاء اصطناعي مباشر' if AR else 'No live AI') in disclosure
  expected=p.evaluate("""async v=>{const {planNotchedOptions}=await import('/notch-planner.mjs');return planNotchedOptions({kind:'kitchen',style:v.style,...(v.measured?{budget:7000}:{}),...v.room})}""",dict(room=room,style=style,measured=MEASURED))
  assert len(expected)==cards.count()
  mounts=p.evaluate("""async opts=>{const {wallMountingDimensions}=await import('/wall-mounting.mjs');return opts.flatMap(o=>o.project.pieces.filter(x=>x.type==='wall').map(x=>wallMountingDimensions(o.project.room,x,o.project.pieces)))}""",expected)
  assert all(x['status']=='rear-edge-aligned' and x['contactMm']==x['rearWidthMm'] for x in mounts),mounts
  if not MEASURED:assert [x['estimate']['total'] for x in expected]==[5760.34,4627.8,2972.45]

  opts=cards.evaluate_all("els=>els.map(x=>x.dataset.notchLayout)");assert opts==[x['id'] for x in expected]
  choice=expected[0]
  assert choice['review']['kitchenCompleteness']['completeCore']==(not MEASURED)
  if not MEASURED:assert choice['estimate']['total']==5760.34 and len(choice['project']['pieces'])==17
  else:
   assert ('Partial kitchen' if not AR else 'جزئي') in cards.first.inner_text()
   assert ('full fit unconfirmed' if not AR else 'الملاءمة الكاملة غير مؤكدة') in cards.first.inner_text()
  (OUT/'actual-options.json').write_text(json.dumps(expected))
  tap(p,p.locator('[data-notch-preview]').first);dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
  assert stage.get_attribute('data-preview-quality')==('concept' if NOGPU else 'enhanced')
  actual=img.evaluate('e=>e.src');(OUT/'notch-preview.png').write_bytes(base64.b64decode(actual.split(',',1)[1]));dlg.screenshot(path=str(OUT/'notch-preview-modal.png'))
  if not NOGPU:assert stage.get_attribute('data-notch-styling-omitted')=='true' and stage.get_attribute('data-styled')=='false'
  tap(p,dlg.locator('.elka-render-presentation-footer > button.primary'));assert c.save(p)==before
  p.once('dialog',lambda d:d.dismiss());tap(p,p.locator('[data-notch-apply]').first);assert c.save(p)==before
  p.once('dialog',lambda d:d.accept());tap(p,p.locator('[data-notch-apply]').first);after=c.save(p);q=after['project']
  assert q['id']==before['project']['id'] and q['room']==room and q['kind']=='kitchen' and after.get('budget')==before.get('budget')
  assert len(after['history'])==len(before['history'])+1 and after['history'][-1]==before['project']
  strip=lambda pieces:[{k:v for k,v in x.items() if k!='id'} for x in pieces]
  assert strip(q['pieces'])==strip(choice['project']['pieces'])
  assert not (set(x['id'] for x in q['pieces']) & set(x['id'] for x in before['project']['pieces']))
  actual=p.evaluate("""async q=>{const m=await import('/model.mjs'),o=await import('/cabinet-operation.mjs');return {errors:m.validate(q),quote:m.estimate(q),sweeps:q.pieces.flatMap(x=>o.cabinetOperationClearance(q,x.id,{door:1,drawer:1}).warnings)}}""",q)
  assert not actual['errors'] and not actual['sweeps'] and actual['quote']['total']==choice['estimate']['total']
  tap(p,p.locator('#view-plan'));assert p.locator('#plan [data-room-outline=notch]').count()==1
  if MEASURED:assert p.locator('#plan [data-room-utility]').count()==1 and p.locator('#plan [data-column-footprint]').count()==1
  p.screenshot(path=str(OUT/'applied-room.png'))
  tap(p,p.locator('#undo'));assert c.save(p)['project']==before['project']
  tap(p,p.locator('#redo'));assert c.save(p)['project']==after['project']
  # Valid tiny L with no complete prepared layout: no replacement or mutation.
  tap(p,p.locator('#home'));tap(p,p.locator('[data-start=custom]').first)
  p.locator('#room-w').fill('2300');p.locator('#room-d').fill('2300');tap(p,p.locator('#room-apply'));notch(p,1300,1300)
  small=c.save(p);compare(p,'living','warm')
  assert p.locator('[data-notch-layout]').count()==0 and ('لا يوجد تقسيم متوافق' if AR else 'No compatible prepared layout found') in p.locator('#notch-layout-status').inner_text()
  assert c.save(p)==small
  p.screenshot(path=str(OUT/'no-fit-room.png'))
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',ENGINE,WIDTH,'measured='+str(MEASURED),'Arabic='+str(AR),'Canvas2D='+str(NOGPU),'exact offline planner/quote/sweep, preview/decline/apply/UndoRedo, no-fit unchanged, no provider',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage']+(['--disable-gpu'] if NOGPU else []))
  try:run(b,origin)
  finally:b.close()
