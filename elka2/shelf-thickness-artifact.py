"""Actual packaged manual 18/25/36 mm shelf board settings, no GPU/provider."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
os.environ['ELKA_FORCE_FALLBACK']='1'
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
c=s.c;tap=c.tap;pane=s.pane;selected=s.selected
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-thickness'));OUT.mkdir(parents=True,exist_ok=True)
def shelves(p,ident,values):
 selected(p,ident);details,inputs=s.fields(p);assert inputs.count()==len(values)
 for field,value in zip(inputs.all(),values):field.fill(str(value))
 tap(p,details.locator('button[type=submit]'))
def thickness(p,ident):
 selected(p,ident);details=p.locator('#shelf-thickness-controls')
 if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
 return p.locator('#shelf-thickness-mm')
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=wardrobe]').first);initial=c.save(p);ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='wardrobe')
  selected(p,ident);inside=p.locator('#interior-controls')
  if inside.evaluate("e=>e.tagName==='DETAILS'&&!e.open"):tap(p,inside.locator('summary'))
  p.locator('#interior-front').select_option('open');p.locator('#interior-shelves').fill('3');p.locator('#interior-shelves').press('Tab')
  p.locator('#interior-drawers').fill('0');p.locator('#interior-drawers').press('Tab');p.locator('#interior-hanging').select_option('none');tap(p,p.locator('#interior-apply'))
  shelves(p,ident,[300,418,536]);tight=c.save(p)
  field=thickness(p,ident);assert field.input_value()=='18';field.select_option('25');tap(p,p.locator('#shelf-thickness-apply'));assert c.save(p)==tight
  shelves(p,ident,[300,700,1300]);baseline=c.save(p)
  field=thickness(p,ident);field.select_option('36');assert c.save(p)==baseline
  tap(p,p.locator('#shelf-thickness-apply'));actual=c.save(p);piece=next(x for x in actual['project']['pieces'] if x['id']==ident)
  assert piece['shelfThicknessMm']==36 and piece['shelfHeightsMm']==[300,700,1300]
  assert actual['history'][-1]==baseline['project'] and len(actual['history'])==len(baseline['history'])+1
  before=s.physical(p,baseline['project'],ident);check=s.physical(p,actual['project'],ident)
  assert not check['errors'] and check['heights']==[300,700,1300] and check['meshes']==[[300,336],[700,736],[1300,1336]]
  assert check['quote']['total']==before['quote']['total']
  assert check['quote']['unquotedShelfThicknesses']==[{'id':ident,'type':'wardrobe','shelfThicknessMm':36,'reason':'CUSTOM_SHELF_THICKNESS_CONFIGURATION_UNQUOTED'}]
  assert all(x['thickness']==36 for x in check['bom']['panels'] if x['pieceId']==ident and x['part'].startswith('shelf-'))
  pane(p,'design');tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'));canvas=p.locator('#viewport');assert canvas.evaluate("e=>!!e.getContext('2d')&&!e.getContext('webgl')");canvas.screenshot(path=str(OUT/'shelf36.png'))
  tap(p,p.locator('#undo'));assert c.save(p)['project']==baseline['project'];tap(p,p.locator('#redo'));assert c.save(p)['project']==actual['project']
  selected(p,ident);tap(p,p.locator('#component-drawing-open'));p.locator('#component-drawing-view').select_option('inside')
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#component-drawing-download'))
  svg=OUT/'shelf36.svg';download.value.save_as(str(svg));assert 'Shelf board envelope thickness (mm): 36' in svg.read_text()
  tap(p,p.locator('#component-drawing-close'));tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'))
  en=p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text();assert '36 mm' in en and 'unquoted' in en.lower(),en
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'));pane(p,'design')
  more=p.locator("#workspace-more-tools");
  if not more.evaluate("e=>e.open"):tap(p,more.locator("summary"))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#export-technical'))
  zp=OUT/'shelf36.zip';download.value.save_as(str(zp))
  with zipfile.ZipFile(zp) as z:
   assert z.testzip() is None;d=json.loads(z.read('project.json'));assert d['project']==actual['project'] and d['estimate']==check['quote']
   rows=list(csv.DictReader(io.StringIO(z.read('panel-envelopes.csv').decode())))
   assert [(int(x['shelf_underside_elevation_mm']),int(x['thickness_mm'])) for x in rows if x['component_id']==ident and x['part'].startswith('shelf-')]==[(300,36),(700,36),(1300,36)]
   rows=list(csv.DictReader(io.StringIO(z.read('components.csv').decode())));assert next(x for x in rows if x['id']==ident)['custom_shelf_board_thickness_mm']=='36'
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl';assert thickness(p,ident).input_value()=='36'
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'));ar=p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text();assert '36 mm' in ar and 'غير مسعّرة' in ar,ar
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'))
  field=thickness(p,ident);field.select_option('18');tap(p,p.locator('#shelf-thickness-apply'));assert c.save(p)['project']==baseline['project']
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==actual['project'];p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-resume'));assert c.save(p)['project']==actual['project']
  selected(p,ident);p.locator('#studio-budget').fill('100000');tap(p,p.locator('#studio-budget-apply'))
  panel=p.locator('#finish-comparison')
  if not panel.evaluate('e=>e.open'):tap(p,panel.locator('summary').first)
  tap(p,p.locator('#finish-compare-selected'));assert p.locator('.finish-comparison-option').count()>0
  assert 'سماكة ألواح الرفوف المخصصة' in p.locator('.finish-comparison-exclusions').inner_text()
  assert all(x.get_attribute('data-budget')=='unknown' for x in p.locator('.finish-comparison-option').all())
  tap(p,p.locator('#lang'))
  if p.locator('.finish-comparison-option').count()==0:tap(p,p.locator('#finish-compare-selected'))
  assert 'Custom shelf board thickness' in p.locator('.finish-comparison-exclusions').inner_text()
  assert c.save(p)['project']==actual['project']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'actual 36mm shelves at 300/700/1300, invalid25 at tight spacing, EN/AR quote, SVG/ZIP, reset/UndoRedo/reload; no GPU/provider')
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
