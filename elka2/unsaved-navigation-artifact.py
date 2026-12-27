"""Actual browser dirty-navigation guard. Browser-native prompts may be suppressed on real mobile devices; no autosave."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()")
 p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 badge=p.locator('#studio-unsaved')
 dialogs=[];decision='dismiss'
 def handler(d):
  dialogs.append(d.type)
  d.accept() if decision=='accept' else d.dismiss()
 p.on('dialog',handler)
 def reload_clean():
  before=len(dialogs);p.reload(wait_until='domcontentloaded');assert len(dialogs)==before,dialogs
 def reload_dirty(accept=False):
  nonlocal decision
  decision='accept' if accept else 'dismiss';before=len(dialogs)
  p.evaluate('()=>setTimeout(()=>location.reload(),50)')
  for _ in range(50):
   p.wait_for_timeout(100)
   if len(dialogs)>before:break
  assert dialogs[before:]==['beforeunload'],dialogs
  if accept:
   p.wait_for_selector('#welcome',state='visible');p.wait_for_load_state('domcontentloaded')
 # Bare untouched custom room does not warrant a leave prompt.
 tap(p,p.locator('[data-start=custom]').first);assert not badge.is_visible();reload_clean()
 # Generated unsaved room is protected immediately.
 tap(p,p.locator('[data-start=wardrobe]').first);assert badge.is_visible()
 assert ('تعديلات غير محفوظة' if LANG=='ar' else 'Unsaved changes') in badge.text_content()
 p.locator('.workspace-heading').scroll_into_view_if_needed();p.screenshot(path=str(c.OUT/'unsaved-indicator.png'))
 reload_dirty();assert badge.is_visible() and p.locator('#studio').is_visible()
 initial=c.save(p);assert not badge.is_visible()
 reload_clean();tap(p,p.locator('#resume-project'));assert not badge.is_visible()
 piece=initial['project']['pieces'][0];s.selected(p,piece['id'])
 finish='white' if piece['finish']!='white' else 'sage'
 p.locator('#select-panel [data-field=finish]').select_option(finish);tap(p,p.locator('#apply-piece'));assert badge.is_visible()
 p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'))
 # No implicit save after editing.
 assert p.evaluate("JSON.parse(localStorage.getItem('elka2.project.v1'))")==initial
 reload_dirty();assert badge.is_visible()
 # Confirming the browser's leave prompt explicitly loses unsaved working state.
 reload_dirty(True);tap(p,p.locator('#resume-project'));p.locator('#studio').wait_for(state='visible');assert not badge.is_visible() and c.save(p)==initial
 # Budget-only edits also dirty; failed Save does not clear the warning.
 s.selected(p,piece['id']);p.locator('#studio-budget').fill('8000');tap(p,p.locator('#studio-budget-apply'));assert badge.is_visible()
 p.evaluate("""()=>{window.oldSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(String(k).startsWith('elka2.saved-project.v1.'))throw Error('quota');return window.oldSet.call(this,k,v)}}""")
 tap(p,p.locator('#save'));assert badge.is_visible()
 reload_dirty();assert badge.is_visible()
 p.evaluate('()=>{Storage.prototype.setItem=window.oldSet}')
 final=c.save(p);assert final['project']==initial['project'] and final['history']==initial['history'] and final['budget']==8000 and not badge.is_visible()
 reload_clean();tap(p,p.locator('#resume-project'));assert c.save(p)==final and not badge.is_visible()
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'horizontal overflow'
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual native leave dialog generated/edit/budget-only/failed save, dismiss preserves, accept explicit discard, no autosave, saved/empty clean no prompt')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
