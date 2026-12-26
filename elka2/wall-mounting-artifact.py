"""Actual local packaged wall cabinet mounting dimension UI, no GPU or provider."""
import importlib.util,pathlib,sys,os,json,zipfile
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
os.environ['ELKA_FORCE_FALLBACK']='1'
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py')
s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap;pane=s.pane;selected=s.selected
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-mount'));OUT.mkdir(parents=True,exist_ok=True)
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin);ctx.route('blob:'+origin+'/**',lambda r:r.continue_())
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('[data-start=kitchen]').first)
  base=c.save(p);ident=next(x['id'] for x in base['project']['pieces'] if x['type']=='wall');floor=next(x['id'] for x in base['project']['pieces'] if x['type']=='base')
  selected(p,floor);assert not p.locator('#select-panel [data-field=y]').count()
  selected(p,ident);field=p.locator('#select-panel [data-field=y]');assert field.input_value()=='1450' and field.get_attribute('min')=='1' and field.get_attribute('max')=='1980'
  assert '1450–2170' in p.locator('[data-wall-mounting]').inner_text()
  assert '630 mm' in p.locator('[data-wall-mounting-below]').inner_text()
  assert p.locator('[data-wall-mounting-alignment]').get_attribute('data-wall-mounting-alignment')=='rear-edge-aligned'
  field.fill('1600');assert c.save(p)==base
  tap(p,p.locator('#apply-piece'));actual=c.save(p)
  assert next(x for x in actual['project']['pieces'] if x['id']==ident)['y']==1600
  assert actual['history'][-1]==base['project'] and len(actual['history'])==len(base['history'])+1
  assert '1600–2320' in p.locator('[data-wall-mounting]').inner_text()
  assert '780 mm' in p.locator('[data-wall-mounting-below]').inner_text()
  check=p.evaluate("""async v=>{const m=await import('/model.mjs'),r=await import('/render.mjs'),f=r.geometry(v.updated,null,.58).filter(x=>x.id===v.id),ys=f.flatMap(x=>x.vs.map(y=>y[1]));return {old:m.estimate(v.base),quote:m.estimate(v.updated),oldPanels:m.bom(v.base).panels,panels:m.bom(v.updated).panels,mesh:[Math.min(...ys),Math.max(...ys)],errors:m.validate(v.updated),drawing:(await import('/drawing-package.mjs')).buildDrawingPackage(v.updated).manifest.wallMounting}}""",{'base':base['project'],'updated':actual['project'],'id':ident})
  assert not check['errors'] and check['old']==check['quote'] and check['oldPanels']==check['panels'] and check['mesh']==[1600,2320]
  assert next(x for x in check['drawing'] if x['pieceId']==ident)['lowerMm']==1600
  field=p.locator('#select-panel [data-field=y]');field.fill('1981');tap(p,p.locator('#apply-piece'));assert c.save(p)==actual
  field.fill('500');tap(p,p.locator('#apply-piece'));assert c.save(p)==actual
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==base['project'];tap(p,p.locator('#redo'));assert c.save(p)['project']==actual['project']
  selected(p,ident);tap(p,p.locator('#wall-mounting-reset'));assert c.save(p)['project']==base['project']
  pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==actual['project']
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl';selected(p,ident)
  assert '1600–2320' in p.locator('[data-wall-mounting]').inner_text() and 'الخلوص' in p.locator('[data-wall-mounting-below]').inner_text()
  assert 'التركيب غير مسعّر' in p.locator('#select-panel').inner_text()
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'exact wall lower1600 upper2320, rear alignment, gap780, unquoted installation, invalid reset and undo/redo, bilingual; no provider')
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
