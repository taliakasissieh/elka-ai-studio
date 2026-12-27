"""Actual packaged manual cabinet back board thickness, no GPU/provider."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
os.environ['ELKA_FORCE_FALLBACK']='1'
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
c=s.c;tap=c.tap;pane=s.pane;selected=s.selected
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-back-thickness'));OUT.mkdir(parents=True,exist_ok=True)
def field(p,ident):
 selected(p,ident);details=p.locator('#back-thickness-controls')
 if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
 return p.locator('#back-thickness-mm')
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=wardrobe]').first);base=c.save(p);ident=next(x['id'] for x in base['project']['pieces'] if x['type']=='wardrobe')
  f=field(p,ident);assert f.input_value()=='8';f.select_option('18');assert c.save(p)==base
  tap(p,p.locator('#back-thickness-apply'));actual=c.save(p);piece=next(x for x in actual['project']['pieces'] if x['id']==ident);assert piece['backThicknessMm']==18
  assert actual['history'][-1]==base['project'] and len(actual['history'])==len(base['history'])+1
  check=p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),before=v.base.pieces.find(x=>x.id===v.id),piece=v.actual.pieces.find(x=>x.id===v.id),faces=r.geometry(v.actual,null,.58).filter(f=>f.id===v.id&&f.part==='back');return {before:m.estimate(v.base),quote:m.estimate(v.actual),old:m.interiorPlan(before),plan:m.interiorPlan(piece),mesh:faces.flatMap(f=>f.vs),errors:m.validate(v.actual)}}""",{'base':base['project'],'actual':actual['project'],'id':ident})
  assert not check['errors'] and check['before']['total']==check['quote']['total'];assert max(v[2] for v in check['mesh'])-min(v[2] for v in check['mesh'])==18
  old=next(x for x in check['old']['boxes'] if x['part']=='shelf-1');new=next(x for x in check['plan']['boxes'] if x['part']=='shelf-1');assert new['d']==old['d']-10 and new['z']==old['z']+5
  assert check['quote']['unquotedBackThicknesses'][0]['backThicknessMm']==18
  selected(p,ident);p.locator('#select-panel [data-field=d]').fill('500');tap(p,p.locator('#apply-piece'));assert c.save(p)==actual
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)['project']==actual['project']
  selected(p,ident);tap(p,p.locator('#component-drawing-open'));p.locator('#component-drawing-view').select_option('inside')
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#component-drawing-download'))
  svg=OUT/'back18.svg';download.value.save_as(str(svg));assert 'Back board envelope thickness (mm): 18' in svg.read_text()
  tap(p,p.locator('#component-drawing-close'));tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'))
  en=p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text();assert '18 mm' in en and 'unquoted' in en.lower(),en
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'));pane(p,'design');more=p.locator('#workspace-more-tools')
  if not more.evaluate('e=>e.open'):tap(p,more.locator('summary'))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#export-technical'))
  zp=OUT/'back18.zip';download.value.save_as(str(zp))
  with zipfile.ZipFile(zp) as z:
   assert z.testzip() is None;d=json.loads(z.read('project.json'));assert d['project']==actual['project'] and d['estimate']==check['quote']
   rows=list(csv.DictReader(io.StringIO(z.read('components.csv').decode())));assert next(x for x in rows if x['id']==ident)['custom_back_board_thickness_mm']=='18'
   panels=list(csv.DictReader(io.StringIO(z.read('panel-envelopes.csv').decode())));assert next(x for x in panels if x['component_id']==ident and x['part']=='back')['thickness_mm']=='18'
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl';assert field(p,ident).input_value()=='18'
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'));ar=p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text();assert '18 mm' in ar and 'غير مسعّرة' in ar,ar
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'));f=field(p,ident);f.select_option('8');tap(p,p.locator('#back-thickness-apply'));assert c.save(p)['project']==base['project']
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==actual['project'];p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-resume'));assert c.save(p)['project']==actual['project']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'back18 actual mesh depth, invalid hanging depth rollback, EN/AR quote, SVG/ZIP, reset/UndoRedo/reopen; no GPU/provider')
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
