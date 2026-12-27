"""Actual packaged three topology laundry guided selection and canonical edit, Canvas2D only."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  if LANG=='ar':c.tap(p,p.locator('#lang'))
  c.tap(p,p.locator('[data-brief-kind=laundry]'));assert p.locator('#brief-kind').input_value()=='laundry'
  for name,val in [('width','3500'),('depth','2700'),('height','2700'),('budget','7000')]:p.locator('#brief-'+name).fill(val)
  p.locator('#brief-style').select_option('warm');c.tap(p,p.locator('#brief-generate'))
  expected=p.evaluate("""async()=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),o=await import('/cabinet-operation.mjs');return planOptions({kind:'laundry',w:3500,d:2700,h:2700,style:'warm',budget:7000}).map(a=>({id:a.id,topology:a.review.topology,total:a.estimate.total,fit:a.review.withinBudget,excluded:a.estimate.excludedItems.map(x=>x.type).sort(),room:a.project.room,pieces:a.project.pieces.map(({id,...v})=>v),rects:[...a.project.pieces].sort((a,b)=>(a.y||0)-(b.y||0)).map(v=>{const b=m.bounds(v);return [b.x,b.z,b.w,b.d]}),errors:m.validate(a.project),warnings:a.project.pieces.flatMap(v=>o.cabinetOperationClearance(a.project,v.id,{door:1,drawer:1}).warnings)}))}""")
  assert [x['id'] for x in expected]==['laundry-linear','laundry-parallel','laundry-corner']
  assert [x['total'] for x in expected]==[1226.7,1386.5,1413.8]
  assert all(x['fit'] is None and not x['errors'] and not x['warnings'] and x['excluded']==['dryer-space','washer-space'] for x in expected)
  options=p.locator('[data-select-option]');assert options.count()==3
  imgs=[]
  for opt in expected:
   row=p.locator('[data-select-option='+opt['id']+']')
   rects=row.locator('svg rect').evaluate_all("""rs=>rs.slice(1).map(e=>['x','y','width','height'].map(k=>Number(e.getAttribute(k))))""")
   assert rects==opt['rects'],(opt['id'],rects,opt['rects'])
   c.tap(p,row);assert row.get_attribute('aria-pressed')=='true'
   image=p.locator('.brief-render-image');image.wait_for(state='visible',timeout=90000)
   assert image.evaluate('e=>e.naturalWidth>100&&e.naturalHeight>100')
   imgs.append(image.get_attribute('src'));assert p.locator('.brief-render').get_attribute('data-preview-quality')=='concept'
   assert p.locator('[data-laundry-excluded=true]').first.is_visible()
  assert len(set(imgs))==3,'Actual three distinct model renders'
  selected=expected[2];p.screenshot(path=str(c.OUT/'laundry-corner-comparison.png'))
  c.tap(p,p.locator('.brief-choose[data-option=laundry-corner]'));saved=c.save(p);project=saved['project']
  assert project['room']==selected['room'] and [{k:v for k,v in x.items() if k!='id'} for x in project['pieces']]==selected['pieces']
  result=p.evaluate("""async q=>{const m=await import('/model.mjs'),r=await import('/render.mjs');const bank=q.pieces.filter(x=>['base','drawer'].includes(x.type)),b=bank.map(m.bounds);return {quote:m.estimate(q),bom:m.bom(q),bank:bank.map(x=>({rotation:x.rotation,worktop:m.worktopFor(x)})),b,surfaces:r.geometry(q,null,.58).filter(f=>bank.some(a=>a.id===f.id)&&f.part==='worktop').length}}""",project)
  assert result['quote']['total']==1413.8 and len(result['quote']['excludedItems'])==2
  a,b=result['b'];assert a['x']==b['x'] and a['z']+a['d']==b['z'] and a['d']+b['d']==1400
  assert all(x['rotation']==270 and x['worktop'] for x in result['bank']) and result['surfaces']>0
  ident=next(x['id'] for x in project['pieces'] if x['type']=='drawer')
  s.selected(p,ident);p.locator('#select-panel [data-field=finish]').select_option('white');c.tap(p,p.locator('#apply-piece'))
  edited=c.save(p);assert edited['history'][-1]==project and next(x for x in edited['project']['pieces'] if x['id']==ident)['finish']=='white'
  s.pane(p,'design');c.tap(p,p.locator('#undo'));assert c.save(p)['project']==project
  c.tap(p,p.locator('#redo'));assert c.save(p)['project']==edited['project']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,LANG,'actual three laundry layouts 1226.70/1386.50/1413.80 JOD, distinct previews, 1400mm contiguous perpendicular folding bank with actual worktops, exact selected canonical project, quote exclusions, editable finish and undo/redo',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  browser=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(browser,origin)
  finally:browser.close()
