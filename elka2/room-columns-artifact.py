"""Actual packaged measured site columns, canonical room edits and rendering; no services."""
import importlib.util,json,pathlib,sys,os,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('movement',SRC/'plan-movement-artifact.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
r=m.r;d=m.d;tap=m.tap;save=m.snap_saved;piece=m.model_piece;OUT=m.OUT
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,m.FALLBACK,False,m.TOUCH);quality='concept' if m.FALLBACK else 'enhanced'
 try:
  tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
  m.place(p,'console',1100,775);m.place(p,'wall',3300,175)
  tap(p,p.locator('#room-features summary'));p.locator('#feature-type').select_option('door');p.locator('#feature-wall').select_option('south')
  for k,v in [('offset',600),('width',900),('height',2100)]:p.locator('#feature-'+k).fill(str(v))
  tap(p,p.locator('#feature-apply'));base=save(p);q=base['project'];state=d.state(p,q)
  console_id=next(x['id'] for x in q['pieces'] if x['type']=='console')
  wall_id=next(x['id'] for x in q['pieces'] if x['type']=='wall')
  assert piece(base,console_id)['x']==500 and piece(base,console_id)['z']==600
  assert piece(base,wall_id)['x']==3000 and piece(base,wall_id)['z']==0 and piece(base,wall_id).get('y',1450)==1450
  assert 'columns' not in q['room']
  p.locator('#plan').screenshot(path=str(OUT/'before-column-plan.png'))
  def rendered(name):
   tap(p,p.locator('#render-current-room'));dlg=p.locator('dialog.elka-image-presentation[open]');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=60000);stage=dlg.locator('.elka-image-presentation-stage')
   assert stage.get_attribute('data-preview-quality')==quality
   omitted=(name=='added-column' and not m.FALLBACK)
   assert stage.get_attribute('data-column-styling-omitted')==str(omitted).lower()
   if omitted:assert stage.get_attribute('data-styled')=='false' and 'column' in dlg.inner_text().lower()
   source=img.get_attribute('src');(OUT/(name+'.png')).write_bytes(base64.b64decode(source.split(',')[1]))
   bounds=dlg.evaluate("""d=>{const a=d.querySelector('.elka-image-viewport').getBoundingClientRect(),b=d.querySelector('.elka-image-presentation-render').getBoundingClientRect(),z=d.getBoundingClientRect();return {h:a.height,visibleH:Math.max(0,Math.min(a.bottom,b.bottom,z.bottom,innerHeight)-Math.max(a.top,b.top,z.top,0))}}""")
   assert bounds['visibleH']>=100,bounds;(OUT/(name+'-bounds.json')).write_text(json.dumps(bounds));dlg.screenshot(path=str(OUT/(name+'-modal.png')))
   tap(p,dlg.locator('[data-preview-camera=perspective]'));p.wait_for_function("()=>{const s=document.querySelector('dialog[open] .elka-image-presentation-stage');return s?.getAttribute('aria-busy')==='false'&&s.dataset.actualView==='perspective'}",timeout=60000)
   full=img.get_attribute('src');(OUT/(name+'-full-model.png')).write_bytes(base64.b64decode(full.split(',')[1]))
   tap(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));return source
  old=rendered('before-column');assert save(p)==base
  box=p.locator('#room-columns');tap(p,box.locator(':scope > summary'))
  def fields(x,z,w,depth):
   for key,val in [('x',x),('z',z),('w',w),('d',depth)]:p.locator('#column-'+key).fill(str(val))
  def add(x,z,w,depth):
   fields(x,z,w,depth);tap(p,p.locator('#column-apply'))
  add(1900,1400,450,450);added=save(p);aq=added['project'];ast=d.state(p,aq);cid=aq['room']['columns'][0]['id']
  assert aq['room']['columns']==[{'id':cid,'x':1900,'z':1400,'w':450,'d':450}]
  assert aq['pieces']==q['pieces'] and aq['room']['features']==q['room']['features'] and added['history'][-1]==q
  assert ast['quote']==state['quote'] and ast['bom']['pieces']==state['bom']['pieces'] and ast['bom']['panels']==state['bom']['panels']
  def footprint(x,z,w,depth):
   rect=p.locator('#plan [data-column-footprint='+json.dumps(cid)+']')
   assert [float(rect.get_attribute(k)) for k in ('x','y','width','height')]==[x,z,w,depth]
   assert p.locator('#plan [data-room-column='+json.dumps(cid)+']').count()==1
  footprint(1900,1400,450,450);box.screenshot(path=str(OUT/'column-controls.png'));p.locator('#plan').screenshot(path=str(OUT/'column-plan.png'))
  addedimg=rendered('added-column');assert addedimg!=old and save(p)==added
  assert (OUT/'before-column-full-model.png').read_bytes()!=(OUT/'added-column-full-model.png').read_bytes()
  assert p.locator('#room-columns').evaluate('e=>e.open')
  # Exact canonical non-furniture site mesh full height; no existing furniture face changes.
  g=p.evaluate("""async v=>{const r=await import('/render.mjs'),a=r.geometry(v.old,null,.58,{styledFurniture:false}),b=r.geometry(v.q,null,.58,{styledFurniture:false});const col=b.filter(f=>String(f.part||'').includes(v.id)),coords=col.flatMap(f=>f.vs);return {sameFurniture:JSON.stringify(a.filter(f=>f.id))===JSON.stringify(b.filter(f=>f.id)),parts:col.map(f=>({part:f.part,id:f.id})),bounds:coords.length?[0,1,2].map(i=>[Math.min(...coords.map(v=>v[i])),Math.max(...coords.map(v=>v[i]))]):[]}}""",{'old':q,'q':aq,'id':cid})
  assert g['sameFurniture'] and g['bounds']==[[1900,2350],[0,2700],[1400,1850]] and all(x['id'] is None for x in g['parts']),g
  detail=p.evaluate("""async v=>{const r=await import('/render.mjs');return JSON.stringify(r.detailGeometry(v.old,{focusId:v.id}))===JSON.stringify(r.detailGeometry(v.q,{focusId:v.id}))}""",{'old':q,'q':aq,'id':console_id});assert detail
  (OUT/'column-geometry.json').write_text(json.dumps(g,indent=2))
  # Invalid new columns must never alter saved geometry/history.
  for invalid in [(500,600,300,300),(3050,0,300,300),(800,3400,250,250),(2100,1600,250,250),(4900,3900,250,250)]:
   add(*invalid);assert save(p)==added
   assert p.locator('#column-status').get_attribute('data-error')=='true' and p.locator('#column-status').inner_text().strip()
   assert p.locator('[data-room-column-row]').count()==1
  # An actual invalid manual edit and actual pointer drag into the obstruction.
  m.select(p,console_id);m.show_details(p);p.locator('#select-panel [data-field=x]').fill('1900');p.locator('#select-panel [data-field=z]').fill('1400');tap(p,p.locator('#apply-piece'));assert save(p)==added
  m.show_design(p);m.arm(p,True);m.set_grid(p,50,False);gesture=m.Gesture(ctx,p,'cdp' if m.ENGINE=='chromium' and m.TOUCH else 'mouse')
  m.drag(p,gesture,console_id,(1900,1400),valid=False,screenshot='column-move-conflict.png');assert save(p)==added;m.arm(p,False)
  # Room column edit keeps same ID, exact measured bounds, one revision.
  tap(p,p.locator('[data-column-edit='+json.dumps(cid)+']'));fields(2000,1500,500,450);tap(p,p.locator('#column-apply'))
  edited=save(p);eq=edited['project'];assert eq['room']['columns']==[{'id':cid,'x':2000,'z':1500,'w':500,'d':450}] and edited['history'][-1]==aq
  footprint(2000,1500,500,450);assert eq['pieces']==q['pieces'] and d.state(p,eq)['quote']==state['quote']
  tap(p,p.locator('#undo'));assert save(p)['project']==aq;tap(p,p.locator('#redo'));assert save(p)==edited
  # Explicit cancel discards form draft; the persisted exact column survives.
  tap(p,p.locator('[data-column-edit='+json.dumps(cid)+']'));fields(2500,2000,700,700);tap(p,p.locator('#column-cancel'));assert save(p)==edited
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl' and box.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  box.screenshot(path=str(OUT/'column-ar-controls.png'))
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert save(p)==edited
  tap(p,p.locator('#view-plan'));footprint(2000,1500,500,450)
  # Duplicate saved project, not a furniture item; same measured column ID,
  # separate project identity and no inherited editing history.
  pid=eq['id'];tap(p,p.locator('#nav-projects'));tap(p,p.locator('[data-duplicate-saved='+json.dumps(pid)+']'));dupe=save(p)
  assert dupe['project']['id']!=pid and dupe['project']['room']==eq['room'] and dupe['project']['pieces']==eq['pieces'] and not dupe['history']
  tap(p,p.locator('#view-plan'));footprint(2000,1500,500,450)
  if not box.evaluate('e=>e.open'):tap(p,box.locator(':scope > summary'))
  tap(p,p.locator('[data-column-remove='+json.dumps(cid)+']'));removed=save(p)
  assert 'columns' not in removed['project']['room'] and removed['history'][-1]==dupe['project']
  assert p.locator('#plan [data-room-column]').count()==0 and d.state(p,removed['project'])['quote']==state['quote']
  tap(p,p.locator('#undo'));assert save(p)['project']==dupe['project'];tap(p,p.locator('#redo'));assert save(p)==removed
  # The actual UI enforces the upper bound; 12 measured, separated
  # columns in duplicate only, no price or furniture records added.
  if not box.evaluate('e=>e.open'):tap(p,box.locator(':scope > summary'))
  for j in range(12):
   add(100+j*300,2200,100,100)
   assert p.locator('[data-room-column-row]').count()==j+1
  capped=save(p);assert len(capped['project']['room']['columns'])==12 and capped['project']['pieces']==q['pieces']
  if p.locator('#column-apply').is_visible() and p.locator('#column-apply').is_enabled():
   add(3800,2200,100,100);assert save(p)==capped
  assert d.state(p,capped['project'])['quote']==state['quote']
  # Original independently saved project retains the column after duplicate removal.
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('[data-open-saved='+json.dumps(pid)+']'));assert save(p)==edited
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged measured columns '+m.ENGINE+' '+str(m.WIDTH)+' fallback='+str(m.FALLBACK)+'; exact site geometry/plan/image, unchanged price/furniture BOM, invalid floor/raised/door/column/outside + drag rollback, edit/cancel/remove/UndoRedo, Arabic/reopen/duplicate',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if m.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
