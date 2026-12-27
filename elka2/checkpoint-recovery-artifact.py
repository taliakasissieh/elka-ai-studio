"""Actual named checkpoint recovery after saved-copy removal/reload. Local only, no GPU."""
import os,sys,pathlib,importlib.util,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en');LEG='elka2.project.v1';PREFIX='elka2.saved-project.v1.';CP='elka2.revision-checkpoints.v1.'
def stores(p):return p.evaluate("""()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k==='elka2.project.v1'||k.startsWith('elka2.saved-project.v1.')||k.startsWith('elka2.revision-checkpoints.v1.')).sort().map(k=>[k,localStorage.getItem(k)]))""")
def history(p):
 if not p.locator('#workspace-left-history').is_visible():s.pane(p,'chat')
 tap(p,p.locator('#workspace-left-history'));p.locator('#revision-history').wait_for(state='visible')
def checkpoint(p,name):
 history(p);p.locator('#checkpoint-name').fill(name);tap(p,p.locator('#checkpoint-save'));assert p.locator('#checkpoint-status').get_attribute('data-reason')=='SAVED'
def finish(p,ident,value):
 s.selected(p,ident);p.locator('#select-panel [data-field=finish]').select_option(value);tap(p,p.locator('#apply-piece'))
def choose(p,name):
 opt=p.locator('#projects-recovery-choice option').filter(has_text=name);assert opt.count()==1
 p.locator('#projects-recovery-choice').select_option(opt.get_attribute('value'))
def answer(p,ok):
 messages=[]
 def handler(d):messages.append(d.message);d.accept() if ok else d.dismiss()
 p.once('dialog',handler);tap(p,p.locator('#projects-recover-checkpoint'));assert messages
 return messages[0]
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  if LANG=='ar':tap(p,p.locator('#lang'))
  tap(p,p.locator('[data-start=wardrobe]').first);base=c.save(p);pid=base['project']['id'];ident=base['project']['pieces'][0]['id']
  s.selected(p,ident);p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'));finish(p,ident,'white');white=c.save(p);checkpoint(p,'Ivory milestone')
  finish(p,ident,'sage');sage=c.save(p);checkpoint(p,'Sage milestone')
  rec=stores(p);raw=rec[CP+pid];rows=json.loads(raw)['records'];assert len(rows)==2 and white['project']==rows[0]['project'] and sage['project']==rows[1]['project']
  tap(p,p.locator('#nav-projects'));recovery=p.locator('#projects-checkpoint-recovery');assert recovery.is_hidden()
  p.once('dialog',lambda d:d.accept());tap(p,p.locator('[data-remove-saved='+json.dumps(pid)+']'));assert stores(p)=={CP+pid:raw}
  assert recovery.is_hidden(),'Current working design still available; detached recovery only after leaving'
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==0 and recovery.is_visible()
  assert p.locator('#projects-recovery-choice option').count()==2 and pid not in recovery.inner_text() and all(x['id'] not in recovery.inner_text() for x in rows)
  assert p.locator('#projects-recovery-choice').bounding_box()['height']>=44 and p.locator('#projects-recover-checkpoint').bounding_box()['height']>=44 and p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  choose(p,'Ivory milestone');recovery.scroll_into_view_if_needed();p.screenshot(path=str(c.OUT/'retained-checkpoints.png'))
  # Active meaningful unsaved design, cancel explicit recovery confirmation.
  tap(p,p.locator('#nav-discover'));tap(p,p.locator('[data-start=living]').first);tap(p,p.locator('#nav-projects'));working=p.locator('.projects-current-estimate').get_attribute('data-amount')
  choose(p,'Ivory milestone');msg=answer(p,False);assert 'Ivory milestone' in msg and ('غير المحفوظة' if LANG=='ar' else 'Unsaved changes') in msg and stores(p)=={CP+pid:raw}
  assert p.locator('.projects-current-estimate').get_attribute('data-amount')==working
  # Synthetic valid storage replacement after the recovery list was rendered.
  # The stale observed checkpoint must not be opened; no confirm or writes.
  p.evaluate("""async v=>{const m=await import('/model.mjs'),x=JSON.parse(localStorage.getItem(v.key));x.records[0].project=m.applyEdit(x.records[0].project,{op:'update',id:v.id,patch:{finish:'walnut'}});localStorage.setItem(v.key,JSON.stringify(x))}""",dict(key=CP+pid,id=ident))
  changed=stores(p);unexpected=[]
  def unwanted(d):unexpected.append(d.message);d.dismiss()
  p.on('dialog',unwanted);tap(p,p.locator('#projects-recover-checkpoint'));p.remove_listener('dialog',unwanted)
  assert not unexpected and p.locator('#projects-status').get_attribute('data-error')=='true' and stores(p)==changed
  assert p.locator('.projects-current-estimate').get_attribute('data-amount')==working
  p.evaluate("""v=>localStorage.setItem(v.key,v.raw)""",dict(key=CP+pid,raw=raw));tap(p,p.locator('#nav-projects'));choose(p,'Ivory milestone')
  msg=answer(p,True);assert 'Ivory milestone' in msg and p.locator('#studio').is_visible() and stores(p)=={CP+pid:raw}
  assert ('فُتحت نسخة مستقلة' if LANG=='ar' else 'Independent checkpoint copy opened') in p.locator('#status').inner_text()
  # No implicit save, no inherited budget or history; independent canonical ID.
  tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==0 and recovery.is_visible()
  assert ('تعديلات غير محفوظة' if LANG=='ar' else 'Unsaved changes') in p.locator('.projects-current-meta').first.inner_text()
  tap(p,p.locator('#projects-current-save'));copy=json.loads(stores(p)[LEG]);cid=copy['project']['id']
  assert cid!=pid and copy['project']['room']==white['project']['room'] and copy['project']['pieces']==white['project']['pieces'] and not copy['history'] and not copy['future'] and 'budget' not in copy
  assert stores(p)[CP+pid]==raw and PREFIX+pid not in stores(p)
  tap(p,p.locator('#projects-current-open'));finish(p,ident,'walnut');edited=c.save(p);assert edited['history']==[copy['project']]
  s.pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==copy['project'];tap(p,p.locator('#redo'));assert c.save(p)==edited
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));assert recovery.is_visible();tap(p,p.locator('[data-open-saved='+json.dumps(cid)+']'));assert c.save(p)==edited and stores(p)[CP+pid]==raw
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,LANG,'actual two named checkpoints retained after remove/reload; stale changed record and dirty cancel safe; selected older Ivory exact independent geometry, no budget/history/implicit save; original bytes unchanged, edit UndoRedo/reopen',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
