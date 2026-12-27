"""Real local export/import, no network, no provider. Chromium and WebKit."""
import os,sys,pathlib,importlib.util,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en');LEG='elka2.project.v1';PREFIX='elka2.saved-project.v1.'
def records(p):return p.evaluate("()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k==='elka2.project.v1'||k.startsWith('elka2.saved-project.v1.')).sort().map(k=>[k,localStorage.getItem(k)]))")
def select_file(p,raw,answer=None):
 if answer is not None:
  seen=[]
  def handle(d):
   seen.append(d.message);d.accept() if answer else d.dismiss()
  p.once('dialog',handle)
 else:seen=[]
 p.locator('#import-concept-file').set_input_files(dict(name='elka-concept.json',mimeType='application/json',buffer=raw))
 return seen
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""")
 p.reload(wait_until='domcontentloaded')
 try:
  if LANG=='ar':tap(p,p.locator('#lang'))
  tap(p,p.locator('[data-start=wardrobe]').first);a=c.save(p);aid=a['project']['id'];s.selected(p,a['project']['pieces'][0]['id'])
  p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'));a=c.save(p);assert a['budget']==7000
  s.pane(p,'design')
  if p.locator('#workspace-more-tools summary').is_visible() and not p.locator('#workspace-more-tools').evaluate('e=>e.open'):tap(p,p.locator('#workspace-more-tools summary'))
  with p.expect_download(timeout=90000) as dl:tap(p,p.locator('#export'))
  path=c.OUT/'actual-export.json';dl.value.save_as(str(path));raw=path.read_bytes();packet=json.loads(raw)
  assert packet['project']==a['project'] and packet['budgetJOD']==7000 and packet['manufacturingStatus']=='PRELIMINARY_NOT_FOR_PRODUCTION'
  old=records(p);tap(p,p.locator('#nav-projects'));assert p.locator('#import-concept').is_visible()
  select_file(p,b'not JSON');p.wait_for_function("document.querySelector('#projects-status').dataset.error==='true'")
  assert records(p)==old and p.locator('#projects-page').is_visible()
  seen=select_file(p,raw,False);p.wait_for_function("document.querySelector('#projects-status').dataset.error==='false'");assert seen and records(p)==old
  # A different unsaved current revision must be explicitly confirmed before replacement.
  tap(p,p.locator('#projects-current-open'));s.selected(p,a['project']['pieces'][0]['id'])
  changed='white' if a['project']['pieces'][0]['finish']!='white' else 'walnut';p.locator('#select-panel [data-field=finish]').select_option(changed);tap(p,p.locator('#apply-piece'));tap(p,p.locator('#nav-projects'))
  assert ('تعديلات غير محفوظة' if LANG=='ar' else 'Unsaved changes') in p.locator('.projects-current-meta').first.inner_text()
  seen=select_file(p,raw,False);p.wait_for_function("document.querySelector('#projects-status').textContent.includes('cancelled')||document.querySelector('#projects-status').textContent.includes('أُلغي')")
  assert seen and ('غير المحفوظة' if LANG=='ar' else 'Unsaved changes') in seen[0] and records(p)==old
  assert ('تعديلات غير محفوظة' if LANG=='ar' else 'Unsaved changes') in p.locator('.projects-current-meta').first.inner_text()
  # The accepted actual export is deliberately given fake price/BOM claims;
  # the local importer must reprice the canonical geometry and never import them.
  packet['estimate']={'total':-999};packet['bom']={'nativeImportVerified':True};packet['review']={'counts':{'errors':0},'estimate':{'total':1}}
  seen=select_file(p,json.dumps(packet).encode(),True);p.locator('#studio').wait_for(state='visible');assert seen and records(p)==old
  assert ('تم استيراد نسخة مستقلة' if LANG=='ar' else 'Independent editable copy imported') in p.locator('#status').inner_text()
  tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==1
  assert ('تعديلات غير محفوظة' if LANG=='ar' else 'Unsaved changes') in p.locator('.projects-current-meta').first.inner_text()
  tap(p,p.locator('#projects-current-save'));copy=json.loads(records(p)[LEG]);cid=copy['project']['id'];assert cid!=aid and copy['project']['pieces']==a['project']['pieces'] and copy['project']['room']==a['project']['room'] and copy['budget']==7000 and not copy['history'] and not copy['future']
  assert records(p)[PREFIX+aid]==old[PREFIX+aid] and p.locator('[data-saved-project]').count()==2
  total=p.evaluate("""async v=>(await import('/model.mjs')).estimate(v).total""",copy['project']);assert total==p.evaluate("""async v=>(await import('/model.mjs')).estimate(v).total""",a['project']) and total>0
  tap(p,p.locator('#projects-current-quote'));assert float(p.locator('#projects-quote-paper .projects-quote-total').get_attribute('data-amount'))==total
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('#projects-current-open'))
  pid=copy['project']['pieces'][0]['id'];s.selected(p,pid);finish='white' if copy['project']['pieces'][0]['finish']!='white' else 'walnut';p.locator('#select-panel [data-field=finish]').select_option(finish);tap(p,p.locator('#apply-piece'));edited=c.save(p);assert edited['history'][-1]==copy['project']
  s.pane(p,'design');tap(p,p.locator('#undo'));assert c.save(p)['project']==copy['project'];tap(p,p.locator('#redo'));assert c.save(p)['project']==edited['project']
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));tap(p,p.locator('[data-open-saved='+json.dumps(cid)+']'));assert c.save(p)==edited and records(p)[PREFIX+aid]==old[PREFIX+aid]
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,LANG,'actual JSON export/local copy, rejects malformed/cancel, tampered estimate recomputed, exact room/geometry/budget, independent saved projects, edit/UndoRedo/reopen and no network',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
