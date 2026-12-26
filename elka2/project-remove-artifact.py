"""Actual saved-copy removal UI; local synthetic capacity data, no GPU/provider.
All deletion is performed only in isolated test browser storage.
"""
import os,sys,pathlib,importlib.util,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en');LEG='elka2.project.v1';PREFIX='elka2.saved-project.v1.'
def stores(p):return p.evaluate("""()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k==='elka2.project.v1'||k.startsWith('elka2.saved-project.v1.')||k.startsWith('elka2.revision-checkpoints.v1.')).sort().map(k=>[k,localStorage.getItem(k)]))""")
def remove(p,ident,ok):
 seen=[]
 def handler(d):seen.append(d.message);d.accept() if ok else d.dismiss()
 p.once('dialog',handler);tap(p,p.locator('[data-remove-saved='+json.dumps(ident)+']'));assert seen
 return seen[0]
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  # Synthetic capacity setup only. Every save/remove/open below is an actual UI action.
  p.evaluate("""async()=>{const m=await import('/model.mjs'),s=await import('/project-shelf.mjs'),r=await import('/revision-checkpoints.mjs');const shelf=s.createProjectShelf(localStorage),checkpoints=r.createRevisionCheckpointStore(localStorage),p=m.newProject('custom');for(let i=0;i<20;i++){const project={...p,id:'seed-'+i,name:'Capacity room '+i};shelf.save({project,history:[],future:[],budget:5000+i});if(i===19)checkpoints.save(project,'Keep this checkpoint');}}""")
  p.reload(wait_until='domcontentloaded')
  if LANG=='ar':tap(p,p.locator('#lang'))
  tap(p,p.locator('[data-start=wardrobe]').first)
  tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==20
  item=p.locator('[data-remove-saved=seed-19]');assert item.bounding_box()['height']>=44 and 'Capacity room 19' in item.get_attribute('aria-label')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  dirty='تعديلات غير محفوظة' if LANG=='ar' else 'Unsaved changes'
  assert dirty in p.locator('.projects-current-meta').first.inner_text()
  initial=stores(p);current=p.locator('.projects-current-estimate').get_attribute('data-amount')
  # New meaningful generated design must not be silently replaced even before edit.
  messages=[]
  p.once('dialog',lambda d:(messages.append(d.message),d.dismiss()))
  tap(p,p.locator('[data-open-saved="seed-0"]'));assert messages and p.locator('#projects-page').is_visible() and stores(p)==initial
  assert p.locator('.projects-current-estimate').get_attribute('data-amount')==current
  # Full shelf cannot save until a copy has explicitly been removed.
  tap(p,p.locator('#projects-current-save'));assert p.locator('#projects-status').get_attribute('data-error')=='true'
  assert ('عشرون مشروعاً' if LANG=='ar' else 'Twenty saved projects') in p.locator('#projects-status').inner_text() and stores(p)==initial
  msg=remove(p,'seed-19',False);assert 'Capacity room 19' in msg and stores(p)==initial
  assert p.locator('[data-saved-project]').count()==20
  # Simulate denied authoritative removal: legacy may be cleaned first, but
  # the selected saved design and its checkpoint are still recoverable.
  p.evaluate("""()=>{window.__origRemove=Storage.prototype.removeItem;Storage.prototype.removeItem=function(k){if(k==='elka2.saved-project.v1.seed-19')throw Error('QA removal blocked');return window.__origRemove.call(this,k)}}""")
  remove(p,'seed-19',True);assert p.locator('#projects-status').get_attribute('data-error')=='true'
  after=stores(p);assert LEG not in after and {k:v for k,v in initial.items() if k!=LEG}==after
  assert p.locator('[data-saved-project]').count()==20 and dirty in p.locator('.projects-current-meta').first.inner_text()
  p.evaluate('()=>{Storage.prototype.removeItem=window.__origRemove}')
  remove(p,'seed-19',True);assert p.locator('#projects-status').get_attribute('data-error')=='false';assert p.locator('[data-saved-project]').count()==19
  assert p.locator('#projects-saved-heading').evaluate('e=>e===document.activeElement')
  p.locator('#projects-saved-heading').scroll_into_view_if_needed();p.screenshot(path=str(c.OUT/'saved-copy-removed.png'))
  after=stores(p);assert {k:v for k,v in initial.items() if k not in (LEG,PREFIX+'seed-19')}==after
  assert p.locator('.projects-current-estimate').get_attribute('data-amount')==current
  tap(p,p.locator('#projects-current-save'));saved=json.loads(stores(p)[LEG]);ident=saved['project']['id'];assert p.locator('[data-saved-project]').count()==20
  assert saved['project']['kind']=='wardrobe' and not saved['history'] and not saved['future']
  # Remove the saved snapshot of the current *dirty* design, then re-save.
  # The active model, its budget and Undo/Redo must survive unchanged.
  tap(p,p.locator('#projects-current-open'));pic=saved['project']['pieces'][0];s.selected(p,pic['id'])
  p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'))
  finish='white' if pic['finish']!='white' else 'walnut';p.locator('#select-panel [data-field=finish]').select_option(finish);tap(p,p.locator('#apply-piece'))
  updated=p.evaluate("""async v=>(await import('/model.mjs')).applyEdit(v.project,{op:'update',id:v.id,patch:{finish:v.finish}})""",dict(project=saved['project'],id=pic['id'],finish=finish))
  tap(p,p.locator('#nav-projects'));assert dirty in p.locator('.projects-current-meta').first.inner_text()
  old=stores(p);remove(p,ident,True);assert p.locator('[data-saved-project]').count()==19 and dirty in p.locator('.projects-current-meta').first.inner_text()
  assert stores(p)=={k:v for k,v in old.items() if k not in (LEG,PREFIX+ident)}
  tap(p,p.locator('#projects-current-open'));actual=c.save(p);assert actual['project']==updated and actual['budget']==7000 and actual['history']==[saved['project']] and actual['future']==[]
  s.pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==saved['project'];tap(p,p.locator('#redo'));assert c.save(p)==actual
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==20;tap(p,p.locator('#projects-resume'));assert c.save(p)==actual
  assert stores(p)['elka2.revision-checkpoints.v1.seed-19']==initial['elka2.revision-checkpoints.v1.seed-19']
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,LANG,'actual save capacity20, generated unsaved guard, explicit cancel/remove, denied authoritative removal recoverable, checkpoints/other saves intact, active dirty design/history/budget/UndoRedo/reload preserved',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
