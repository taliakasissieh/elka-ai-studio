"""Real two local browser tabs sharing one isolated localStorage, no GPU/provider.
Optimistic saved-copy guard, actual edits, Save/Delete/export/import, no atomic lock claim.
"""
import os,sys,pathlib,importlib.util,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en');LEG='elka2.project.v1';PREFIX='elka2.saved-project.v1.'
def stores(p):return p.evaluate("""()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k==='elka2.project.v1'||k.startsWith('elka2.saved-project.v1.')).sort().map(k=>[k,localStorage.getItem(k)]))""")
def edit(p,base,finish,budget):
 piece=base['project']['pieces'][0];assert finish!=piece['finish'];s.selected(p,piece['id']);p.locator('#select-panel [data-field=finish]').select_option(finish);tap(p,p.locator('#apply-piece'));p.locator('#studio-budget').fill(str(budget));tap(p,p.locator('#studio-budget-apply'))
 return p.evaluate("""async v=>(await import('/model.mjs')).applyEdit(v.project,{op:'update',id:v.id,patch:{finish:v.finish}})""",dict(project=base['project'],id=piece['id'],finish=finish))
def refused(p,selector='#status'):
 status=p.locator(selector);assert status.get_attribute('data-error')=='true';assert ('تبويب آخر' if LANG=='ar' else 'another tab') in status.inner_text(),status.inner_text()
def export(p,name):
 s.pane(p,'design')
 group=p.locator('#workspace-more-tools')
 if group.locator('summary').is_visible() and not group.evaluate('e=>e.open'):tap(p,group.locator('summary'))
 with p.expect_download(timeout=90000) as ev:tap(p,p.locator('#export'))
 path=c.OUT/name;ev.value.save_as(str(path));return json.loads(path.read_text())
def run(browser,origin):
 ctx,a,errors,external,failed=c.context(browser,origin)
 ctx.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""")
 a.reload(wait_until='domcontentloaded')
 try:
  if LANG=='ar':tap(a,a.locator('#lang'))
  tap(a,a.locator('[data-start=wardrobe]').first);base=c.save(a);ident=base['project']['id'];key=PREFIX+ident
  assert base['project']['pieces'][0]['finish'] not in ('white','sage')
  b=ctx.new_page();b.on('pageerror',lambda e:errors.append(str(e)));b.on('response',lambda r:failed.append((r.status,r.url)) if r.status>=400 else None);b.goto(origin+'/',wait_until='domcontentloaded')
  tap(b,b.locator('#nav-projects'));tap(b,b.locator('#projects-resume'));assert b.locator('html').get_attribute('lang')==LANG
  a_white=edit(a,base,'white',7100);latest=c.save(a);assert latest['project']==a_white and latest['budget']==7100 and latest['history']==[base['project']]
  b_sage=edit(b,base,'sage',7200);before=stores(a);tap(b,b.locator('#save'));refused(b);assert stores(a)==before
  b.locator('#status').scroll_into_view_if_needed();b.screenshot(path=str(c.OUT/'stale-save-refused.png'))
  actual=export(b,'stale-working-copy.json');assert actual['project']==b_sage and actual['budgetJOD']==7200 and stores(a)==before
  tap(b,b.locator('#nav-projects'));dirty='تعديلات غير محفوظة' if LANG=='ar' else 'Unsaved changes';assert dirty in b.locator('.projects-current-meta').first.inner_text()
  # The currently rendered saved card is from A's white revision. A makes
  # a newer edit while that exact card is still displayed in B.
  a_walnut=edit(a,latest,'walnut',7300);newest=c.save(a);assert newest['project']==a_walnut and newest['history']==[base['project'],a_white];before=stores(a)
  dialogs=[]
  def unwanted(d):dialogs.append(d.message);d.dismiss()
  b.on('dialog',unwanted)
  tap(b,b.locator('[data-remove-saved='+json.dumps(ident)+']'));refused(b,'#projects-status');assert not dialogs and stores(a)==before
  b.locator('#projects-status').scroll_into_view_if_needed();b.screenshot(path=str(c.OUT/'stale-remove-refused.png'))
  b.remove_listener('dialog',unwanted)
  # Explicitly reopen the refreshed latest copy, preserving A's changes.
  accept=[]
  b.once('dialog',lambda d:(accept.append(d.message),d.accept()));tap(b,b.locator('[data-open-saved='+json.dumps(ident)+']'));assert accept and b.locator('#studio').is_visible()
  assert c.save(b)==newest
  # A's explicit deletion while B has the latest opened working copy.
  tap(a,a.locator('#nav-projects'));a.once('dialog',lambda d:d.accept());tap(a,a.locator('[data-remove-saved='+json.dumps(ident)+']'));assert key not in stores(a) and LEG not in stores(a)
  stale=edit(b,newest,'oak' if a_walnut['pieces'][0]['finish']!='oak' else 'white',7400)
  before=stores(a);tap(b,b.locator('#save'));refused(b);assert stores(a)==before
  packet=export(b,'removed-working-copy.json');assert packet['project']==stale and packet['budgetJOD']==7400
  tap(b,b.locator('#nav-projects'));b.once('dialog',lambda d:d.accept());b.locator('#import-concept-file').set_input_files(dict(name='working-copy.json',mimeType='application/json',buffer=json.dumps(packet).encode()));b.locator('#studio').wait_for(state='visible')
  recovered=c.save(b);assert recovered['project']['id']!=ident and recovered['project']['room']==stale['room'] and recovered['project']['pieces']==stale['pieces'] and recovered['budget']==7400 and not recovered['history'] and not recovered['future']
  assert key not in stores(a) and list(k for k in stores(a) if k.startswith(PREFIX))==[PREFIX+recovered['project']['id']]
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,LANG,'actual two tabs stale Save and stale Remove refused, exact newer geometry/history/budget, stale deleted record not resurrected, active working export and independent import recovery',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  browser=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(browser,origin)
  finally:browser.close()
