"""Actual packaged fixed-bank drawer opening control; no GPU/provider."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
os.environ['ELKA_FORCE_FALLBACK']='1'
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
c=s.c;tap=c.tap;pane=s.pane;selected=s.selected
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-drawer-opening'));OUT.mkdir(parents=True,exist_ok=True)
def fields(p,ident):
 selected(p,ident);details=p.locator('#drawer-opening-controls')
 if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
 return details.locator('[data-drawer-opening-index]')
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=kitchen]').first);base=c.save(p);ident=next(x['id'] for x in base['project']['pieces'] if x['type']=='drawer')
  inputs=fields(p,ident);assert [int(x.input_value()) for x in inputs.all()]==[251,251,251]
  inputs.nth(0).fill('231');assert '733 / 753' in p.locator('#drawer-opening-total').inner_text();tap(p,p.locator('#drawer-opening-apply'));assert c.save(p)==base
  inputs=fields(p,ident)
  for x,v in zip(inputs.all(),[231,271,251]):x.fill(str(v))
  assert c.save(p)==base;tap(p,p.locator('#drawer-opening-apply'));actual=c.save(p)
  assert next(x for x in actual['project']['pieces'] if x['id']==ident)['drawerOpeningHeightsMm']==[231,271,251]
  assert actual['history'][-1]==base['project'] and len(actual['history'])==len(base['history'])+1
  check=p.evaluate(r"""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),piece=v.actual.pieces.find(x=>x.id===v.id),faces=r.geometry(v.actual,null,.58,{operations:{[v.id]:{drawer:1}}});return {before:m.estimate(v.base),quote:m.estimate(v.actual),heights:m.drawerOpeningHeightsFor(piece),meshes:m.interiorPlan(piece).boxes.filter(b=>/^drawer-(?:front-)?\d+$/.test(b.part)).map(b=>{const ys=faces.filter(f=>f.id===v.id&&f.part===b.part).flatMap(f=>f.vs.map(v=>v[1]));return [b.part,Math.max(...ys)-Math.min(...ys)]}),errors:m.validate(v.actual)}}""",{'base':base['project'],'actual':actual['project'],'id':ident})
  assert not check['errors'] and check['before']['total']==check['quote']['total'] and check['heights']==[231,271,251]
  assert check['meshes']==[['drawer-1',219],['drawer-front-1',227],['drawer-2',259],['drawer-front-2',267],['drawer-3',239],['drawer-front-3',247]],check['meshes']
  assert check['quote']['unquotedDrawerOpeningHeights'][0]['drawerOpeningHeightsMm']==[231,271,251]
  pane(p,'details');assert '231, 271, 251' in p.locator('[data-unquoted-drawer-openings]').inner_text()
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)['project']==actual['project']
  selected(p,ident);tap(p,p.locator('#component-drawing-open'))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#component-drawing-download'))
  svg=OUT/'drawer-openings.svg';download.value.save_as(str(svg));assert 'Drawer openings bottom to top (mm): 231, 271, 251' in svg.read_text()
  tap(p,p.locator('#component-drawing-close'));pane(p,'design');more=p.locator('#workspace-more-tools')
  if not more.evaluate('e=>e.open'):tap(p,more.locator('summary'))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#export-technical'))
  zp=OUT/'drawer-openings.zip';download.value.save_as(str(zp))
  with zipfile.ZipFile(zp) as z:
   assert z.testzip() is None;d=json.loads(z.read('project.json'));assert d['project']==actual['project'] and d['estimate']==check['quote']
   rows=list(csv.DictReader(io.StringIO(z.read('drawer-envelopes.csv').decode())));assert [(x['part'],int(x['opening_height_mm']),int(x['envelope_height_mm'])) for x in rows]==[('drawer-1',231,219),('drawer-front-1',231,227),('drawer-2',271,259),('drawer-front-2',271,267),('drawer-3',251,239),('drawer-front-3',251,247)]
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl';assert [int(x.input_value()) for x in fields(p,ident).all()]==[231,271,251]
  pane(p,'details');assert 'غير مسعّرة' in p.locator('[data-unquoted-drawer-openings]').inner_text()
  fields(p,ident);tap(p,p.locator('#drawer-opening-reset'));assert c.save(p)['project']==base['project']
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==actual['project'];p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-resume'));assert c.save(p)['project']==actual['project']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'fixed bank 753, exact 231/271/251, invalid sum, actual mesh/quote/SVG/ZIP, EN/AR, reset/UndoRedo/reopen; no GPU/provider')
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
