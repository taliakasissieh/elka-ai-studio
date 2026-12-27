"""Packaged manual rail position: actual UI, canonical mesh, local persistence/ZIP/SVG.
Optional ELKA_RAIL_GPU=1 verifies actual native and enhanced detail before/after.
No provider, mic, or physical-device claim."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
GPU=os.getenv('ELKA_RAIL_GPU')=='1'
if not GPU:os.environ['ELKA_FORCE_FALLBACK']='1'
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py')
s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
c=s.c;tap=c.tap;pane=s.pane;selected=s.selected
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-rail'));OUT.mkdir(parents=True,exist_ok=True)
def rail(p,ident):
 selected(p,ident)
 details=p.locator('#rail-height-controls')
 assert details.count()==1
 if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
 return p.locator('#rail-height-mm')
def physical(p,project,ident):
 return p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),piece=v.project.pieces.find(x=>x.id===v.id),faces=r.geometry(v.project,null,.58).filter(f=>f.id===v.id&&f.part==='hanging-rail'),ys=faces.flatMap(f=>f.vs.map(x=>x[1]));return {range:m.railHeightRangeMm(piece),plan:m.interiorPlan(piece),mesh:[Math.min(...ys),Math.max(...ys)],quote:m.estimate(v.project),bom:m.bom(v.project),errors:m.validate(v.project)}}""",{'project':project,'id':ident})
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 ctx.route("blob:"+origin+"/**",lambda r:r.continue_())
 if not GPU:p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""")
 if not GPU:p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=wardrobe]').first)
  initial=c.save(p);ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='wardrobe')
  selected(p,ident);p.locator('#select-panel [data-field=h]').fill('2600');tap(p,p.locator('#apply-piece'))
  selected(p,ident);inside=p.locator('#interior-controls')
  if inside.evaluate("e=>e.tagName==='DETAILS'&&!e.open"):tap(p,inside.locator('summary'))
  p.locator('#interior-front').select_option('open')
  p.locator('#interior-shelves').fill('2');p.locator('#interior-shelves').press('Tab')
  p.locator('#interior-drawers').fill('0');p.locator('#interior-drawers').press('Tab')
  p.locator('#interior-hanging').select_option('long')
  tap(p,p.locator('#interior-apply'))
  selected(p,ident);details,inputs=s.fields(p)
  assert inputs.count()==2
  for field,value in zip(inputs.all(),[1800,2200]):field.fill(str(value))
  tap(p,details.locator('button[type=submit]'))
  baseline=c.save(p);before=physical(p,baseline['project'],ident)
  assert before['range']=={'min':1531,'max':1737,'value':1531,'lowerMm':18,'upperMm':1800},before['range']
  def captures(project,label):
   result=p.evaluate("""async v=>{const r=await import('/render.mjs'),p=await import('/preview.mjs'),opts={view:'detail',focusId:v.id,width:840,height:560,quality:'feature',styled:false};const native=r.renderPreview(v.project,opts),enhanced=await p.renderDesignPreview(v.project,opts);return {native,enhanced}}""",dict(project=project,id=ident))
   assert result['enhanced']['quality']=='enhanced' and result['enhanced']['actualView']=='detail',list(result['enhanced'])
   for mode,src in [('native',result['native']),('enhanced',result['enhanced']['dataURL'])]:
    assert src.startswith('data:image/png;base64,')
    (OUT/(label+'-'+mode+'.png')).write_bytes(base64.b64decode(src.split(',',1)[1]))
   return result
  if GPU:before_pixels=captures(baseline['project'],'rail-1531')
  field=rail(p,ident);assert field.get_attribute('min')=='1531' and field.get_attribute('max')=='1737'
  field.fill('1700');assert c.save(p)==baseline
  tap(p,p.locator('#rail-height-apply'))
  actual=c.save(p);piece=next(x for x in actual['project']['pieces'] if x['id']==ident)
  assert piece['railHeightMm']==1700 and piece['shelfHeightsMm']==[1800,2200] and piece['h']==2600
  assert actual['history'][-1]==baseline['project'] and len(actual['history'])==len(baseline['history'])+1
  check=physical(p,actual['project'],ident);assert not check['errors'] and check['mesh']==[1687.5,1712.5],check['mesh']
  assert check['plan']['boxes']==before['plan']['boxes'] and check['plan']['rails'][0]['y']==1700
  assert check['quote']['total']==before['quote']['total']
  assert check['quote']['unquotedRailPositions']==[{'id':ident,'type':'wardrobe','railHeightMm':1700,'reason':'CUSTOM_RAIL_POSITION_SUPPORT_UNQUOTED'}]
  assert check['bom']['panels']==before['bom']['panels'] and check['bom']['nativeImportVerified'] is False
  if GPU:
   after_pixels=captures(actual['project'],'rail-1700');assert before_pixels['native']!=after_pixels['native'] and before_pixels['enhanced']['dataURL']!=after_pixels['enhanced']['dataURL']
  pane(p,'design');tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'))
  canvas=p.locator('#viewport');assert canvas.evaluate("e=>!!e.getContext('webgl')" if GPU else "e=>!!e.getContext('2d')&&!e.getContext('webgl')")
  canvas.screenshot(path=str(OUT/'rail-1700.png'))
  tap(p,p.locator('#undo'));assert c.save(p)['project']==baseline['project']
  tap(p,p.locator('#redo'));restored=c.save(p);assert restored['project']==actual['project']
  field=rail(p,ident);field.fill('1740');tap(p,p.locator('#rail-height-apply'));assert c.save(p)==restored
  assert not field.evaluate('e=>e.validity.valid')
  # Selected measured orthographic SVG is actual download, not generated image.
  tap(p,p.locator('#component-drawing-open'));p.locator('#component-drawing-view').select_option('inside')
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#component-drawing-download'))
  svg=OUT/'rail-1700.svg';download.value.save_as(str(svg));assert 'Rail center from cabinet base (mm): 1700' in svg.read_text()
  tap(p,p.locator('#component-drawing-close'))
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'))
  line=p.locator('[data-quote-line='+json.dumps(ident)+']');en=line.inner_text()
  assert '1700' in en and 'unquoted' in en.lower(),en
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'));pane(p,'design')
  if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):p.locator('#workspace-more-tools summary').click()
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#export-technical'))
  zp=OUT/'rail-1700.zip';download.value.save_as(str(zp))
  with zipfile.ZipFile(zp) as z:
   assert z.testzip() is None
   d=json.loads(z.read('project.json'));assert d['project']==actual['project'] and d['estimate']==check['quote']
   rows=list(csv.reader(io.StringIO(z.read('rail-envelopes.csv').decode())))
   assert rows[1][1:8]==[ident,'hanging-rail','1700','0','4','1156','25'],rows
  assert c.save(p)['project']==actual['project']
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert rail(p,ident).input_value()=='1700'
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'));ar=p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text()
  assert '1700' in ar and 'غير مسعّرة' in ar,ar
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'))
  rail(p,ident);tap(p,p.locator('#rail-height-reset'));assert c.save(p)['project']==baseline['project']
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==actual['project']
  tap(p,p.locator('#redo'));assert c.save(p)['project']==baseline['project']
  tap(p,p.locator('#undo'));assert c.save(p)['project']==actual['project']
  if not GPU:p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-resume'));assert c.save(p)['project']==actual['project']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'actual native/PBR A/B' if GPU else 'Canvas2D','actual rail 1700 mm, EN/AR, exact mesh, quote/ZIP/SVG, invalid/undo/redo/reset/reopen; no provider',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage']+([] if GPU else ['--disable-gpu']))
  try:run(b,origin)
  finally:b.close()
