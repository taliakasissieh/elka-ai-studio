"""Actual same-millisecond project Save ordering, rollback clock and denied compatibility writes. Synthetic clock and storage failures only."""
import os,sys,pathlib,importlib.util,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en');LEG='elka2.project.v1';PREFIX='elka2.saved-project.v1.'
def records(p):return p.evaluate("()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k==='elka2.project.v1'||k.startsWith('elka2.saved-project.v1.')).sort().map(k=>[k,localStorage.getItem(k)]))")
def mode(p,kind):p.evaluate("""kind=>{if(!window.__origSet)window.__origSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if((kind==='shelf'&&String(k).startsWith('elka2.saved-project.v1.'))||(kind==='legacy'&&k==='elka2.project.v1'))throw Error('test quota');return window.__origSet.call(this,k,v)}}""",kind)
def clear(p):p.evaluate("()=>{if(window.__origSet)Storage.prototype.setItem=window.__origSet}")
def edit(p,data):
 piece=data['project']['pieces'][0];ident=piece['id'];finish='white' if piece['finish']!='white' else 'walnut';s.selected(p,ident);p.locator('#select-panel [data-field=finish]').select_option(finish);tap(p,p.locator('#apply-piece'))
 return p.evaluate("""async v=>(await import('/model.mjs')).applyEdit(v.project,{op:'update',id:v.id,patch:{finish:v.finish}})""",dict(project=data['project'],id=ident,finish=finish))
def quote(p,project,budget):return p.evaluate("""async v=>(await import('/projects-quote.mjs')).buildProjectsQuote(v.project,v.budget)""",dict(project=project,budget=budget))
def paper(p,q,source):
 x=p.locator('#projects-quote-paper');assert x.is_visible() and x.get_attribute('data-quote-source')==source and x.get_attribute('data-quote-revision')==q['revisionLabel'];assert float(x.locator('.projects-quote-total').get_attribute('data-amount'))==q['total']
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin);p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 p.evaluate("Date.now=()=>1700000000000")
 try:
  if LANG=='ar':tap(p,p.locator('#lang'))
  tap(p,p.locator('[data-start=wardrobe]').first);a=c.save(p);aid=a['project']['id'];old=records(p);ax=edit(p,a);assert ax!=a['project'];mode(p,'shelf');tap(p,p.locator('#save'));assert p.locator('#status').get_attribute('data-error')=='true';assert ('تعذّر الحفظ' if LANG=='ar' else 'Could not save') in p.locator('#status').inner_text();assert records(p)==old
  tap(p,p.locator('#nav-projects'));assert ('تعديلات غير محفوظة' if LANG=='ar' else 'Unsaved changes') in p.locator('.projects-current-meta').first.inner_text();tap(p,p.locator('#projects-current-quote'));paper(p,quote(p,ax,None),'current');tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('[data-quote-saved='+json.dumps(aid)+']'));paper(p,quote(p,a['project'],None),'saved');tap(p,p.locator('#projects-quote-close'))
  seen=[];p.once('dialog',lambda d:(seen.append(d.message),d.dismiss()));tap(p,p.locator('[data-open-saved='+json.dumps(aid)+']'));assert seen and p.locator('#projects-page').is_visible() and records(p)==old
  clear(p);tap(p,p.locator('#projects-current-save'));assert p.locator('#projects-status').get_attribute('data-error')=='false';a2=json.loads(records(p)[LEG]);assert a2['project']==ax and a2['history'][-1]==a['project'];a_record=records(p)[PREFIX+aid]
  tap(p,p.locator('#nav-discover'));tap(p,p.locator('[data-start=living]').first);b0=c.save(p);bid=b0['project']['id'];assert bid!=aid;s.selected(p,b0['project']['pieces'][0]['id']);p.locator('#studio-budget').fill('8000');tap(p,p.locator('#studio-budget-apply'));b=c.save(p);assert b['budget']==8000
  bx=edit(p,b);old2=records(p);p.evaluate("Date.now=()=>1699999999999");mode(p,'legacy');tap(p,p.locator('#save'));assert p.locator('#status').get_attribute('data-error')=='false';assert ('مساحة الاستئناف السريع ممتلئة' if LANG=='ar' else 'quick resume storage was full') in p.locator('#status').inner_text();stored=records(p);assert stored[LEG]==old2[LEG] and stored[PREFIX+aid]==a_record;assert json.loads(stored[PREFIX+bid])['savedAt']==1699999999999 and json.loads(stored[PREFIX+aid])['savedAt']==1700000000000;assert json.loads(stored[PREFIX+bid])['saveOrder']>json.loads(stored[PREFIX+aid])['saveOrder'];latest=json.loads(stored[PREFIX+bid])['data'];assert latest['project']==bx and latest['budget']==8000 and latest['history'][-1]==b['project']
  clear(p);p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==2;tap(p,p.locator('#projects-resume'));assert c.save(p)==latest;tap(p,p.locator('#undo'));undo=c.save(p);assert undo['project']==b['project'] and undo['budget']==8000 and undo['future'][-1]==bx;tap(p,p.locator('#redo'));assert c.save(p)==latest and records(p)[PREFIX+aid]==a_record
  assert not errors and not external and not failed,(errors,external,failed);print('PASS',c.ENGINE,c.WIDTH,LANG,'actual same-millisecond saves, rollback clock, denied compatibility write, correct newest shelf/reload, exact other project and UndoRedo',flush=True)
 finally:
  clear(p);ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
