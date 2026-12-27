"""Actual packaged plinth geometry and fixed-bank validation; no GPU/provider."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
os.environ['ELKA_FORCE_FALLBACK']='1'
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
c=s.c;tap=c.tap;pane=s.pane;selected=s.selected
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-plinth'));OUT.mkdir(parents=True,exist_ok=True)
def field(p,ident):
 selected(p,ident);details=p.locator('#plinth-height-controls')
 if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
 return p.locator('#plinth-height-mm')
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=kitchen]').first);starter=c.save(p);ident=next(x['id'] for x in starter['project']['pieces'] if x['type']=='base');drawer=next(x['id'] for x in starter['project']['pieces'] if x['type']=='drawer')
  selected(p,drawer);details=p.locator('#drawer-opening-controls')
  if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
  inputs=details.locator('[data-drawer-opening-index]')
  for x,v in zip(inputs.all(),[231,271,251]):x.fill(str(v))
  tap(p,p.locator('#drawer-opening-apply'));base=c.save(p)
  f=field(p,drawer);f.select_option('100');tap(p,p.locator('#plinth-height-apply'));assert c.save(p)==base
  f=field(p,ident);assert f.input_value()=='0';f.select_option('100');assert c.save(p)==base
  tap(p,p.locator('#plinth-height-apply'));actual=c.save(p);piece=next(x for x in actual['project']['pieces'] if x['id']==ident);assert piece['plinthHeightMm']==100
  assert actual['history'][-1]==base['project'] and len(actual['history'])==len(base['history'])+1
  check=p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),before=v.base.pieces.find(x=>x.id===v.id),piece=v.actual.pieces.find(x=>x.id===v.id),faces=r.geometry(v.actual,null,.58).filter(f=>f.id===v.id&&f.part?.startsWith('plinth-'));return {before:m.estimate(v.base),quote:m.estimate(v.actual),oldWorktop:m.worktopPlan(before),worktop:m.worktopPlan(piece),plan:m.plinthPlan(piece),mesh:faces.flatMap(f=>f.vs),errors:m.validate(v.actual)}}""",{'base':base['project'],'actual':actual['project'],'id':ident})
  assert not check['errors'] and check['before']['total']==check['quote']['total'];assert check['oldWorktop']==check['worktop'] and check['plan']=={'heightMm':100,'setbackMm':70,'boardThicknessMm':18,'bodyHeightMm':690}
  assert min(v[1] for v in check['mesh'])==0 and max(v[1] for v in check['mesh'])==100
  assert check['quote']['unquotedPlinths'][0]['plinthHeightMm']==100
  selected(p,ident);p.locator('#select-panel [data-field=d]').fill('299');tap(p,p.locator('#apply-piece'));assert c.save(p)==actual
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)['project']==actual['project']
  selected(p,ident);tap(p,p.locator('#component-drawing-open'))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#component-drawing-download'))
  svg=OUT/'plinth100.svg';download.value.save_as(str(svg));assert 'Plinth height / front setback / body height (mm): 100 / 70 / 690' in svg.read_text()
  tap(p,p.locator('#component-drawing-close'));tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'))
  en=p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text();assert '100 mm' in en and 'unquoted' in en.lower(),en
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'));pane(p,'design');more=p.locator('#workspace-more-tools')
  if not more.evaluate('e=>e.open'):tap(p,more.locator('summary'))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#export-technical'))
  zp=OUT/'plinth100.zip';download.value.save_as(str(zp))
  with zipfile.ZipFile(zp) as z:
   assert z.testzip() is None;d=json.loads(z.read('project.json'));assert d['project']==actual['project'] and d['estimate']==check['quote']
   rows=list(csv.DictReader(io.StringIO(z.read('plinth-envelopes.csv').decode())));assert [rows[0][k] for k in ['height_mm','front_setback_mm','board_thickness_mm','cabinet_body_height_mm']]==['100','70','18','690']
   panels=list(csv.DictReader(io.StringIO(z.read('panel-envelopes.csv').decode())));assert len([x for x in panels if x['component_id']==ident and x['part'].startswith('plinth-')])==4
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl';assert field(p,ident).input_value()=='100'
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'));ar=p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text();assert '100 mm' in ar and 'غير مسعّرة' in ar,ar
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'));f=field(p,ident);f.select_option('0');tap(p,p.locator('#plinth-height-apply'));assert c.save(p)['project']==base['project']
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==actual['project'];p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-resume'));assert c.save(p)['project']==actual['project']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'actual plinth100/setback70/body690, fixed drawer bank rejected, EN/AR quote, SVG/ZIP, reset/UndoRedo/reopen; no GPU/provider')
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
