"""Actual local downloadable preliminary ZIP; exact canonical data and CRC, no network."""
import importlib.util,pathlib,sys,os,json,csv,io,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
WIDTH=w.WIDTH;ENGINE=w.ENGINE;OUT=w.OUT;tap=w.tap
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 try:
  tap(p,p.locator('[data-start=kitchen]').first);tap(p,p.locator('#view-plan'))
  w.add_column(p,4200,1600,300,350)
  if not p.locator('#workspace-details').is_visible():tap(p,p.locator('#workspace-tab-details'))
  p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'))
  snap=c.save(p);q=snap['project'];assert q['room']['columns'][0]['w']==300 and snap['budget']==7000
  expected=p.evaluate("""async q=>{const m=await import('/model.mjs'),r=await import('/review.mjs');return {estimate:m.estimate(q),bom:m.bom(q),review:r.reviewProject(q,7000)}}""",q)
  # Real export from visible button, no direct invocation of export function.
  if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):p.locator('#workspace-more-tools summary').click()
  button=p.locator('#export-technical')
  if not button.is_visible() and not p.locator('#workspace-design').is_visible():tap(p,p.locator('#workspace-tab-design'))
  with p.expect_download(timeout=90000) as info:tap(p,button)
  d=info.value;assert d.suggested_filename.endswith('.zip');target=OUT/'technical-package.zip';d.save_as(str(target))
  names={'README.txt','project.json','components.csv','panel-envelopes.csv','room-measurements.csv','review-checks.csv'}
  with zipfile.ZipFile(target) as z:
   assert set(z.namelist())==names and z.testzip() is None
   data=json.loads(z.read('project.json'));assert data['project']==q and data['budgetJOD']==7000
   assert data['estimate']==expected['estimate'] and data['bom']==expected['bom'] and data['review']==expected['review']
   assert data['manufacturingStatus']=='PRELIMINARY_NOT_FOR_PRODUCTION' and not data['nativeImportVerified']
   readme=z.read('README.txt').decode();assert 'NOT A PRODUCTION CUT LIST' in readme and 'NOT A NATIVE CABINET VISION IMPORT' in readme
   comp=list(csv.DictReader(io.StringIO(z.read('components.csv').decode())))
   assert len(comp)==len(q['pieces']) and set(x['id'] for x in comp)==set(x['id'] for x in q['pieces'])
   for r in comp:
    item=next(x for x in q['pieces'] if x['id']==r['id']);line=next(x for x in expected['estimate']['items'] if x['id']==r['id'])
    assert [int(r[k]) for k in ('width_mm','depth_mm','height_mm','x_mm','z_mm','rotation_deg')]==[item[k] for k in ('w','d','h','x','z','rotation')]
    assert float(r['reference_amount_JOD'])==line['amount']
   room=list(csv.DictReader(io.StringIO(z.read('room-measurements.csv').decode())))
   col=next(x for x in room if x['kind']=='existing-column')
   assert [int(col[k]) for k in ('x_mm','z_mm','width_mm','depth_mm','height_mm')]==[4200,1600,300,350,q['room']['h']]
   assert len(list(csv.DictReader(io.StringIO(z.read('panel-envelopes.csv').decode()))))==len(expected['bom']['panels'])
  assert c.save(p)==snap
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  p.screenshot(path=str(OUT/'technical-export-ar.png'))
  with p.expect_download(timeout=90000) as info:tap(p,button)
  ar=OUT/'technical-package-ar.zip';info.value.save_as(str(ar));assert ar.read_bytes()==target.read_bytes()
  assert c.save(p)==snap
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',ENGINE,WIDTH,'actual ZIP download both languages, exact project/quote/BOM/review/budget/site column, CSV dimensions/prices, CRC, unchanged history, no remote services',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
