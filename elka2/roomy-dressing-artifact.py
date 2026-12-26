"""Actual packaged measured-size warm dressing room guided alternatives, Canvas2D."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c
LANG=os.getenv('ELKA_LANG','en')
def choices(p,budget):
 p.locator('#brief-budget').fill(str(budget));c.tap(p,p.locator('#brief-generate'))
 return p.evaluate("""async budget=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),r=await import('/review.mjs');return planOptions({kind:'dressing',w:5000,d:4000,h:2800,style:'warm',budget}).map(a=>({id:a.id,label:a.label,labelAr:a.labelAr,review:a.review,total:a.estimate.total,room:a.project.room,pieces:a.project.pieces.map(({id,...v})=>v),rects:[...a.project.pieces].sort((a,b)=>(a.y||0)-(b.y||0)).map(v=>{const b=m.bounds(v);return [b.x,b.z,b.w,b.d]}),errors:m.validate(a.project),counts:r.reviewProject(a.project).counts}))}""",budget)
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin);p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  if LANG=='ar':c.tap(p,p.locator('#lang'))
  c.tap(p,p.locator('[data-brief-kind=dressing]'));assert p.locator('#brief-kind').input_value()=='dressing'
  for key,value in [('width','5000'),('depth','4000'),('height','2800')]:p.locator('#brief-'+key).fill(value)
  p.locator('#brief-style').select_option('warm');low=choices(p,5000)
  assert low[0]['id']=='simpler-linear' and low[0]['total']==4084.31 and len({x['review']['topology'] for x in low})==3
  for x in low:
   label=x['labelAr'] if LANG=='ar' else x['label']
   row=p.locator('[data-select-option='+x['id']+']');assert label in row.inner_text()
  rich=choices(p,9000);assert [x['id'] for x in rich]==['linear','corner','double'] and [len(x['pieces']) for x in rich]==[7,8,9]
  assert [x['total'] for x in rich]==[5341.12,6855.81,7405.89] and all(x['review']['withinBudget'] is True and x['review']['pricedSubtotalWithinTarget'] is True and x['review']['fullBudgetFitKnown'] is False and not x['errors'] and x['counts']['errors']==x['counts']['warnings']==0 for x in rich)
  images=[]
  for x in rich:
   row=p.locator('[data-select-option='+x['id']+']');rects=row.locator('svg rect').evaluate_all("""rs=>rs.slice(1).map(e=>['x','y','width','height'].map(k=>Number(e.getAttribute(k))))""");assert rects==x['rects']
   c.tap(p,row);img=p.locator('.brief-render-image');img.wait_for(state='visible');assert img.evaluate('e=>e.naturalWidth>100&&e.naturalHeight>100');images.append(img.get_attribute('src'))
  assert len(set(images))==3
  p.screenshot(path=str(c.OUT/'roomy-dressing-comparison.png'));c.tap(p,p.locator('.brief-choose[data-option=double]'));saved=c.save(p);project=saved['project']
  assert saved['budget']==9000 and project['room']==rich[2]['room'] and [{k:v for k,v in x.items() if k!='id'} for x in project['pieces']]==rich[2]['pieces']
  assert len(project['pieces'])==9 and any(x['type']=='vanity' for x in project['pieces']) and any(x['type']=='chair' for x in project['pieces'])
  assert rich[2]['review']['storage']['longHanging']+rich[2]['review']['storage']['shortHanging']==5
  ident=next(x['id'] for x in project['pieces'] if x['type']=='wardrobe');s.selected(p,ident);p.locator('#select-panel [data-field=finish]').select_option('white');c.tap(p,p.locator('#apply-piece'));edited=c.save(p)
  assert edited['history'][-1]==project and next(x for x in edited['project']['pieces'] if x['id']==ident)['finish']=='white'
  s.pane(p,'design');c.tap(p,p.locator('#undo'));assert c.save(p)['project']==project;c.tap(p,p.locator('#redo'));assert c.save(p)['project']==edited['project']
  assert not errors and not external and not failed,(errors,external,failed);print('PASS',c.ENGINE,c.WIDTH,LANG,'actual distinct 7/8/9-piece rich warm dressing alternatives, low-budget simpler labels, exact previews, five hanging bays canonical edit/UndoRedo, provisional budget incomplete',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
