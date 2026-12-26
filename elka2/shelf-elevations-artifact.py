"""Actual packaged exact wardrobe shelf edit, local history/quotes/ZIP.
Forces Canvas2D for no-GPU test; no provider, physical-device or factory claim."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile
from PIL import Image
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('collections',SRC/'collections-artifact.py')
c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
tap=c.tap;OUT=c.OUT
def pane(p,name):
 if not p.locator('#workspace-'+name).is_visible():tap(p,p.locator('#workspace-tab-'+name))
def selected(p,ident):
 pane(p,'design');p.locator('#piece-select').select_option(ident);pane(p,'details')
def fields(p):
 details=p.locator('details').filter(has=p.locator('form[aria-label="Shelf elevations"],form[aria-label="ارتفاعات الرفوف"]'))
 assert details.count()==1
 if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
 return details,details.locator('input[type=number]')
def physical(p,project,ident):
 return p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),piece=v.project.pieces.find(x=>x.id===v.id),faces=r.geometry(v.project,null,.58).filter(f=>f.id===v.id),shelves=m.interiorPlan(piece).boxes.filter(b=>/^shelf-/.test(b.part));return {heights:m.shelfElevationsMm(piece),quote:m.estimate(v.project),bom:m.bom(v.project),errors:m.validate(v.project),meshes:shelves.map(b=>{const ys=faces.filter(f=>f.part===b.part).flatMap(f=>f.vs.map(x=>x[1]));return [Math.min(...ys),Math.max(...ys)]})}}""",{'project':project,'id':ident})
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=wardrobe]').first)
  initial=c.save(p);ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='wardrobe')
  selected(p,ident)
  inside=p.locator('#interior-controls')
  if inside.evaluate("e=>e.tagName==='DETAILS'&&!e.open"):tap(p,inside.locator('summary'))
  p.locator('#interior-front').select_option('open')
  p.locator('#interior-shelves').fill('3');p.locator('#interior-shelves').press('Tab')
  p.locator('#interior-drawers').fill('0');p.locator('#interior-drawers').press('Tab')
  p.locator('#interior-hanging').select_option('none')
  tap(p,p.locator('#interior-apply'))
  baseline=c.save(p);before=physical(p,baseline['project'],ident)
  selected(p,ident);details,inputs=fields(p)
  assert inputs.count()==3
  for field,value in zip(inputs.all(),[300,700,1300]):field.fill(str(value))
  assert c.save(p)==baseline,'Draft shelf edit must not mutate model'
  tap(p,details.locator('button[type=submit]'))
  actual=c.save(p);piece=next(x for x in actual['project']['pieces'] if x['id']==ident)
  assert piece['shelfHeightsMm']==[300,700,1300]
  assert actual['history'][-1]==baseline['project'] and len(actual['history'])==len(baseline['history'])+1
  check=physical(p,actual['project'],ident)
  assert not check['errors'] and check['heights']==[300,700,1300] and check['meshes']==[[300,318],[700,718],[1300,1318]]
  assert check['quote']['total']==before['quote']['total'] and check['quote']['unquotedShelfPositions'][0]['shelfHeightsMm']==[300,700,1300]
  assert check['bom']['nativeImportVerified'] is False
  assert p.locator('[data-unquoted-shelf-positions]').is_visible()
  # Actual native Canvas2D open-front view, not an AI-render or synthetic image.
  pane(p,'design');tap(p,p.locator('#view-3d'));tap(p,p.locator('#camera-front'))
  canvas=p.locator('#viewport');assert canvas.evaluate("e=>!!e.getContext('2d')&&!e.getContext('webgl')")
  canvas.scroll_into_view_if_needed();raw=canvas.screenshot(path=str(OUT/'custom-shelves-300.png'))
  im=Image.open(io.BytesIO(raw)).convert('RGB');assert im.width>100 and im.height>100 and len(im.getcolors(im.width*im.height))>12
  tap(p,p.locator('#undo'));assert c.save(p)['project']==baseline['project']
  tap(p,p.locator('#redo'));restored=c.save(p);assert restored['project']==actual['project']
  # Invalid draft is refused atomically (100mm clear gap is mandatory).
  selected(p,ident);details,inputs=fields(p);inputs.nth(1).fill('350');tap(p,details.locator('button[type=submit]'))
  assert c.save(p)==restored
  # Actual local Projects estimate has exact heights and manufacturing exclusion.
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'))
  line=p.locator('[data-quote-line='+json.dumps(ident)+']');en=line.inner_text()
  assert '300, 700, 1300' in en and 'unquoted' in en.lower(),en
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'))
  if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):p.locator('#workspace-more-tools summary').click()
  pane(p,'design');button=p.locator('#export-technical')
  with p.expect_download(timeout=90000) as download:tap(p,button)
  path=OUT/'custom-shelves.zip';download.value.save_as(str(path))
  with zipfile.ZipFile(path) as z:
   assert z.testzip() is None
   d=json.loads(z.read('project.json'));assert d['project']==actual['project'] and d['estimate']==check['quote']
   rows=list(csv.DictReader(io.StringIO(z.read('panel-envelopes.csv').decode())))
   assert [int(r['shelf_underside_elevation_mm']) for r in rows if r['component_id']==ident and r['part'].startswith('shelf-')]==[300,700,1300]
  assert c.save(p)['project']==actual['project']
  # Switch to Arabic and verify actual values and scope remain accessible.
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  selected(p,ident);details,inputs=fields(p);assert [int(x.input_value()) for x in inputs.all()]==[300,700,1300]
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'));ar=p.locator('[data-quote-line='+json.dumps(ident)+']').inner_text()
  assert '300, 700, 1300' in ar and 'غير مسعّرة' in ar,ar
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'))
  assert c.save(p)['project']==actual['project'];assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'Canvas2D exact 300mm shelf controls, canonical geometry/quote/BOM/history, ZIP CRC and real bilingual quote; no provider',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
