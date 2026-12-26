"""Actual packaged editable vertical divider; no GPU, provider or factory claim."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
os.environ['ELKA_FORCE_FALLBACK']='1'
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s)
c=s.c;tap=c.tap;pane=s.pane;selected=s.selected
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-partition'));OUT.mkdir(parents=True,exist_ok=True)
def field(p,ident):
 selected(p,ident);details=p.locator('#partition-controls')
 if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
 return p.locator('#partition-center-mm')
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=wardrobe]').first);initial=c.save(p);ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='wardrobe')
  selected(p,ident);assert not p.locator('#partition-controls').count()
  inside=p.locator('#interior-controls')
  if inside.evaluate("e=>e.tagName==='DETAILS'&&!e.open"):tap(p,inside.locator('summary'))
  p.locator('#interior-front').select_option('open');p.locator('#interior-shelves').fill('2');p.locator('#interior-shelves').press('Tab');p.locator('#interior-drawers').fill('0');p.locator('#interior-drawers').press('Tab');p.locator('#interior-hanging').select_option('none');tap(p,p.locator('#interior-apply'))
  selected(p,ident);details,inputs=s.fields(p)
  for x,v in zip(inputs.all(),[300,1300]):x.fill(str(v))
  tap(p,details.locator('button[type=submit]'));base=c.save(p)
  f=field(p,ident);assert f.input_value()=='600' and f.get_attribute('min')=='227' and f.get_attribute('max')=='973'
  f.fill('226');tap(p,p.locator('#partition-apply'));assert c.save(p)==base
  f.fill('500');assert '473 / 673' in p.locator('#partition-clear-bays').inner_text();assert c.save(p)==base
  tap(p,p.locator('#partition-apply'));actual=c.save(p);piece=next(x for x in actual['project']['pieces'] if x['id']==ident);assert piece['partitionCenterMm']==500 and piece['shelfHeightsMm']==[300,1300]
  assert actual['history'][-1]==base['project'] and len(actual['history'])==len(base['history'])+1
  check=p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),piece=v.actual.pieces.find(x=>x.id===v.id),faces=r.geometry(v.actual,null,.58).filter(f=>f.id===v.id);return {before:m.estimate(v.base),quote:m.estimate(v.actual),plan:m.partitionPlan(piece),panels:m.bom(v.actual).panels.filter(x=>x.pieceId===v.id),mesh:faces.filter(f=>f.part==='partition-vertical').flatMap(f=>f.vs),heights:m.shelfElevationsMm(piece),errors:m.validate(v.actual)}}""",{'base':base['project'],'actual':actual['project'],'id':ident})
  assert not check['errors'] and check['before']['total']==check['quote']['total'] and check['heights']==[300,1300]
  assert check['plan']=={'centerMm':500,'thicknessMm':18,'leftClearMm':473,'rightClearMm':673}
  assert max(v[0] for v in check['mesh'])-min(v[0] for v in check['mesh'])==18
  assert len([x for x in check['panels'] if x['part'].startswith('shelf-')])==4
  assert check['quote']['unquotedPartitions'][0]['partitionCenterMm']==500
  pane(p,'details');assert '500' in p.locator('[data-unquoted-partitions]').inner_text()
  selected(p,ident);inside=p.locator('#interior-controls')
  if inside.evaluate("e=>e.tagName==='DETAILS'&&!e.open"):tap(p,inside.locator('summary'))
  p.locator('#interior-front').select_option('hinged');tap(p,p.locator('#interior-apply'));assert c.save(p)==actual
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)['project']==actual['project']
  selected(p,ident);tap(p,p.locator('#component-drawing-open'));p.locator('#component-drawing-view').select_option('inside')
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#component-drawing-download'))
  svg=OUT/'divider.svg';download.value.save_as(str(svg));assert 'Divider center from left (mm): 500' in svg.read_text()
  tap(p,p.locator('#component-drawing-close'));pane(p,'design');more=p.locator('#workspace-more-tools')
  if not more.evaluate('e=>e.open'):tap(p,more.locator('summary'))
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#export-technical'))
  zp=OUT/'divider.zip';download.value.save_as(str(zp))
  with zipfile.ZipFile(zp) as z:
   assert z.testzip() is None;d=json.loads(z.read('project.json'));assert d['project']==actual['project'] and d['estimate']==check['quote']
   rows=list(csv.DictReader(io.StringIO(z.read('partition-envelopes.csv').decode())));assert [rows[0][k] for k in ['center_from_local_left_mm','divider_thickness_mm','left_clear_bay_mm','right_clear_bay_mm']]==['500','18','473','673']
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'))
  assert '500' in p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text()
  assert p.locator('.projects-quote-total').get_attribute('data-scope-incomplete')=='true'
  with p.expect_download(timeout=90000) as download:tap(p,p.locator('#projects-quote-csv'))
  rows=list(csv.DictReader(io.StringIO(download.value.path().read_bytes().decode('utf-8-sig'))))
  line=next(x for x in rows if x['component_id']==ident);assert line['partition_center_from_left_mm']=='500' and 'CUSTOM_VERTICAL_PARTITION_CONFIGURATION_UNQUOTED' in line['scope_codes']
  assert rows[0]['total_priced_reference_jod']==f"{check['quote']['total']:.2f}"
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'))
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl';assert field(p,ident).input_value()=='500';assert 'غير مسعّرة' in p.locator('[data-unquoted-partitions]').inner_text()
  tap(p,p.locator('#partition-reset'));assert c.save(p)['project']==base['project']
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==actual['project'];p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-resume'));assert c.save(p)['project']==actual['project']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'actual divider 500mm 18mm thickness, bays473/673, invalid/unsupported rollback, EN/AR, SVG/ZIP, reset/UndoRedo/reopen; no GPU/provider')
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
