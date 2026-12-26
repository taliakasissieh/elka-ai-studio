"""Actual packaged guided measured columns, canonical handoff, no-fit and manual continuation."""
import importlib.util,json,pathlib,os,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('movement',SRC/'plan-movement-artifact.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
r=m.r;d=m.d;tap=m.tap;save=m.snap_saved;OUT=m.OUT
KIND=os.getenv('ELKA_KIND','kitchen')
def setup(p,kind,w,depth,h):
 tap(p,p.locator('#brief-start'))
 p.locator('#brief-kind').select_option(kind)
 for k,v in [('width',w),('depth',depth),('height',h)]:p.locator('#brief-'+k).fill(str(v))
 p.locator('#brief-style').select_option('warm');p.locator('#brief-budget').fill('')
def column(p,x,z,w,depth,submit=True):
 for k,v in [('x',x),('z',z),('w',w),('d',depth)]:p.locator('#brief-column-'+k).fill(str(v))
 if submit:tap(p,p.locator('#brief-column-add'))
def door(p,offset):
 tap(p,p.locator('#brief-openings summary'))
 p.locator('#brief-opening-type').select_option('door');p.locator('#brief-opening-wall').select_option('south')
 for k,v in [('offset',offset),('width',900),('height',2100)]:p.locator('#brief-opening-'+k).fill(str(v))
 tap(p,p.locator('#brief-opening-add'))
 return p.locator('[data-edit-opening]').get_attribute('data-edit-opening')
def rect(p,selector,c):
 loc=p.locator(selector+' [data-column-footprint='+json.dumps(c['id'])+']').first
 assert [float(loc.get_attribute(k)) for k in ('x','y','width','height')]==[c[k] for k in ('x','z','w','d')]
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,m.FALLBACK,False,m.TOUCH)
 try:
  w,depth,h=5000,4000,2700
  setup(p,KIND,w,depth,h);did=door(p,2000)
  p.locator('#brief-opening-type').select_option('window');p.locator('#brief-opening-wall').select_option('north')
  for k,v in [('offset',1500),('width',1600),('height',1200),('sill',950)]:p.locator('#brief-opening-'+k).fill(str(v))
  tap(p,p.locator('#brief-opening-add'));wid=p.locator('[data-edit-opening]').last.get_attribute('data-edit-opening')
  p.locator('#brief-budget').fill('7000')
  tap(p,p.locator('#brief-columns summary'))
  column(p,4900,3900,300,300);assert p.locator('#brief-column-status').get_attribute('data-error')=='true'
  tap(p,p.locator('#brief-generate'));assert p.locator('.brief-card').count()==0
  tap(p,p.locator('#brief-column-discard'))
  column(p,2100,3350,300,300);assert p.locator('#brief-column-status').get_attribute('data-error')=='true'
  tap(p,p.locator('#brief-column-discard'))
  column(p,2200,1000,300,300)
  cid=p.locator('[data-edit-column]').get_attribute('data-edit-column')
  c={'id':cid,'x':2200,'z':1000,'w':300,'d':300}
  column(p,2250,1050,150,150);assert p.locator('#brief-column-status').get_attribute('data-error')=='true' and p.locator('[data-edit-column]').count()==1
  tap(p,p.locator('#brief-column-discard'))
  tap(p,p.locator('[data-edit-column='+json.dumps(cid)+']'));column(p,2200,1000,300,300)
  assert p.locator('[data-edit-column]').get_attribute('data-edit-column')==cid
  rect(p,'.brief-column-diagram',c)
  assert p.locator('.brief-opening-diagram').count()==1
  features=[{'id':did,'type':'door','wall':'south','offsetMm':2000,'widthMm':900,'heightMm':2100,'sillMm':0},{'id':wid,'type':'window','wall':'north','offsetMm':1500,'widthMm':1600,'heightMm':1200,'sillMm':950}]
  brief={'kind':KIND,'w':w,'d':depth,'h':h,'style':'warm','budget':7000,'features':features,'columns':[c]}
  options=p.evaluate("""async b=>{const {planOptions}=await import('/planner.mjs'),m=await import('/model.mjs'),g=await import('/render.mjs');return planOptions(b).map(o=>({...o,errors:m.validate(o.project),quote:m.estimate(o.project),bom:m.bom(o.project),columnFaces:g.geometry(o.project,null,.58).filter(f=>String(f.part||'').includes(b.columns[0].id))}))}""",brief)
  assert len(options)==3,brief
  if KIND=='kitchen':
   assert [(o['id'],len(o['project']['pieces']),o['estimate']['total']) for o in options]==[('galley-r90',18,4163.27),('wall-r90',8,1841.58),('galley-r270',18,4163.27)]
   assert options[0]['review']['kitchenCompleteness']['completeCore'] and not options[1]['review']['kitchenCompleteness']['completeCore']
  elif KIND=='wardrobe':
   assert [(o['id'],len(o['project']['pieces']),o['estimate']['total']) for o in options]==[('linear-r90',3,2445.44),('double-r90',4,3485.44),('linear-r270',3,2445.44)]
  for o in options:
   assert not o['errors'] and o['quote']==o['estimate'],o['errors']
   assert o['project']['room']['columns']==[c] and o['project']['room']['features']==features
   assert all(v['meetsPlanningMinimum'] for v in o['review']['clearances'])
   assert len(o['columnFaces'])==6 and all(f['id'] is None for f in o['columnFaces'])
   assert all(x['id']!=cid for x in o['quote']['items']) and all(x['id']!=cid for x in o['bom']['pieces'])
  first=options[0]
  assert len({json.dumps([(x['type'],x['x'],x['z'],x['rotation']) for x in o['project']['pieces']]) for o in options})==3
  print('canonical options',[(o['id'],len(o['project']['pieces']),o['estimate']['total']) for o in options],flush=True)
  tap(p,p.locator('#brief-generate'));fig=p.locator('.brief-card .brief-render');img=fig.locator('img');img.wait_for(state='visible',timeout=90000)
  quality='concept' if m.FALLBACK else 'enhanced'
  assert fig.get_attribute('data-preview-quality')==quality
  assert p.locator('[data-option]').get_attribute('data-option')==first['id']
  assert p.locator('[data-select-option]').count()==len(options)
  for o in options:
   rect(p,'[data-select-option='+json.dumps(o['id'])+']',c)
  if KIND=='kitchen':
   partial=p.locator('[data-select-option=wall-r90]')
   assert 'partial' in partial.inner_text().lower() and 'cooking' in partial.inner_text().lower()
  assert p.locator('.brief-measured-columns-count').is_visible()
  assert fig.get_attribute('data-column-styling-omitted')==str(not m.FALLBACK).lower()
  data=img.get_attribute('src');(OUT/'guided-column.png').write_bytes(base64.b64decode(data.split(',')[1]))
  (OUT/'guided-options.json').write_text(json.dumps(options,indent=2))
  p.locator('.brief-card').screenshot(path=str(OUT/'guided-card.png'))
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert img.get_attribute('src')==data
  tap(p,p.locator('#lang'));tap(p,p.locator('[data-option]'))
  p.locator('#workspace-design').wait_for(state='visible');saved=save(p)
  assert saved['project']['room']==first['project']['room'] and saved['project']['pieces']==first['project']['pieces']
  tap(p,p.locator('#view-plan'));rect(p,'#plan',c)
  assert d.state(p,saved['project'])['quote']==first['quote'] and d.state(p,saved['project'])['bom']=={**first['bom'],'projectId':saved['project']['id']}
  p.locator('#plan').screenshot(path=str(OUT/'guided-plan.png'))
  tap(p,p.locator('#render-current-room'));dlg=p.locator('dialog.elka-image-presentation[open]');view=dlg.locator('.elka-image-presentation-render');view.wait_for(state='visible',timeout=90000)
  stage=dlg.locator('.elka-image-presentation-stage');assert stage.get_attribute('data-preview-quality')==quality
  assert stage.get_attribute('data-column-styling-omitted')==str(not m.FALLBACK).lower()
  bounds=dlg.evaluate("""d=>{const a=d.querySelector('.elka-image-viewport').getBoundingClientRect(),b=d.querySelector('.elka-image-presentation-render').getBoundingClientRect(),z=d.getBoundingClientRect();return {visibleH:Math.max(0,Math.min(a.bottom,b.bottom,z.bottom,innerHeight)-Math.max(a.top,b.top,z.top,0))}}""")
  assert bounds['visibleH']>=100,bounds
  (OUT/'guided-room.png').write_bytes(base64.b64decode(view.get_attribute('src').split(',')[1]));dlg.screenshot(path=str(OUT/'guided-room-modal.png'))
  tap(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert save(p)==saved
  x=saved['project']['pieces'][0];m.select(p,x['id']);m.show_details(p);p.locator('#select-panel [data-field=finish]').select_option('oak' if x['finish']!='oak' else 'walnut');tap(p,p.locator('#apply-piece'))
  edited=save(p);assert edited['project']['room']==saved['project']['room'] and edited['history'][-1]==saved['project']
  tap(p,p.locator('#undo'));assert save(p)['project']==saved['project'];tap(p,p.locator('#redo'));assert save(p)==edited
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert save(p)==edited
  print('PASS guided columns actual',m.ENGINE,m.WIDTH,KIND,quality,'visible',bounds['visibleH'],'exact handoff/edit/UndoRedo/reopen/AR',flush=True)
 finally:ctx.close();assert not external and not errors,(external,errors)
def blocked(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,m.FALLBACK,False,m.TOUCH)
 try:
  setup(p,'kitchen',2500,2500,2700);tap(p,p.locator('#brief-columns summary'));column(p,0,0,2500,2500)
  cid=p.locator('[data-edit-column]').get_attribute('data-edit-column')
  tap(p,p.locator('#brief-generate'));p.locator('#brief-manual-room').wait_for(state='visible')
  assert p.locator('.brief-card').count()==0
  tap(p,p.locator('#brief-manual-room'));p.locator('#workspace-design').wait_for(state='visible');saved=save(p)
  assert not saved['project']['pieces'] and saved['project']['room']['columns']==[{'id':cid,'x':0,'z':0,'w':2500,'d':2500}]
  tap(p,p.locator('#view-plan'));rect(p,'#plan',saved['project']['room']['columns'][0])
  print('PASS measured blocked room truthful no-fit and exact empty manual handoff',flush=True)
 finally:ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if m.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin);blocked(b,origin)
  finally:b.close()
