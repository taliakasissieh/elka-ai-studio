"""Actual draft retention and keyboard revision workflow. No GPU, no provider."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 tap(p,p.locator('[data-start=custom]').first)
 tap(p,p.locator('#studio-library'));tap(p,p.locator('#catalog [data-add=chair]'));tap(p,p.locator('#quick-place'))
 initial=c.save(p);piece=initial['project']['pieces'][0];s.selected(p,piece['id'])
 field=lambda k:p.locator('#select-panel .property-fields [data-field='+k+']')
 w=int(field('w').input_value());finish=field('finish').input_value();new_finish='white' if finish!='white' else 'sage'
 field('w').fill(str(w+10));field('finish').select_option(new_finish)
 # Language is view-only, preserve exact input values and swatch state.
 tap(p,p.locator('#lang'));assert field('w').input_value()==str(w+10) and field('finish').input_value()==new_finish
 assert p.locator('[data-finish-swatch='+new_finish+']').get_attribute('aria-pressed')=='true'
 field('w').scroll_into_view_if_needed();p.screenshot(path=str(c.OUT/'retained-property-draft.png'))
 tap(p,p.locator('#lang'));assert field('w').input_value()==str(w+10)
 # Projects navigation away and back leaves the same canonical model/selected piece.
 tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-open'));s.pane(p,'details')
 assert field('w').input_value()==str(w+10) and field('finish').input_value()==new_finish
 # No active placement: Escape on a noneditable button must not collapse drafts.
 p.locator('#apply-piece').focus();p.keyboard.press('Escape')
 assert field('w').input_value()==str(w+10) and field('finish').input_value()==new_finish
 # Native keyboard undo in focused fields is not prevented by app history.
 p.evaluate("""()=>{window.keyEvents=[];document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey)window.keyEvents.push({key:e.key,tag:e.target.tagName,prevented:e.defaultPrevented})})}""")
 field('w').focus();p.keyboard.press('Control+z');field('finish').focus();p.keyboard.press('Control+z')
 assert p.evaluate('keyEvents.slice(-2).every(e=>!e.prevented)')
 # Browser-specific native field undo may change the draft value; restore chosen draft explicitly.
 field('w').fill(str(w+10));field('finish').select_option(new_finish)
 assert c.save(p)==initial and not p.locator('#studio-unsaved').is_visible()
 # First canonical transaction: exact two changed properties, one revision.
 s.pane(p,'details');tap(p,p.locator('#apply-piece'));first=c.save(p)
 assert first['project']['pieces'][0]['w']==w+10 and first['project']['pieces'][0]['finish']==new_finish
 assert first['history']==initial['history']+[initial['project']] and first['future']==[]
 # A second distinct canonical transaction, then physical keyboard undo/redo.
 field('w').fill(str(w+20));tap(p,p.locator('#apply-piece'));second=c.save(p)
 assert second['history']==first['history']+[first['project']]
 # A fresh unapplied draft must reset on canonical revision travel.
 field('w').fill(str(w+30));p.locator('#apply-piece').focus();p.keyboard.press('Control+z')
 assert field('w').input_value()==str(w+10)
 undone=c.save(p);assert undone['project']==first['project'] and undone['future']==[second['project']]
 p.locator('#apply-piece').focus();p.keyboard.press('Control+Shift+z');assert c.save(p)==second
 p.locator('#apply-piece').focus();p.keyboard.press('Control+z');assert field('w').input_value()==str(w+10)
 field('w').fill(str(w+40));tap(p,p.locator('#apply-piece'));branch=c.save(p)
 assert branch['project']['pieces'][0]['w']==w+40 and branch['future']==[] and p.locator('#redo').is_disabled()
 p.locator('#apply-piece').focus();p.keyboard.press('Control+y');assert c.save(p)==branch
 # Room dimensions are a separate unapplied main form; language/nav redraws preserve them.
 s.pane(p,'design');rw=p.locator('#room-w')
 if not rw.is_visible():p.locator('#room-architecture summary').click()
 rw.fill('5100');tap(p,p.locator('#lang'));assert rw.input_value()=='5100'
 tap(p,p.locator('#lang'));assert rw.input_value()=='5100'
 tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-open'));assert rw.input_value()=='5100'
 # Commit the actual room change as exactly one revision.
 tap(p,p.locator('#room-apply'));room=c.save(p);assert room['project']['room']['w']==5100 and room['history']==branch['history']+[branch['project']]
 # Clean saved reload, no draft persistence.
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==room
 assert not p.locator('#studio-unsaved').is_visible()
 # Selection and real canonical placement invalidate old drafts even if the
 # original component is selected again.
 s.selected(p,piece['id']);field('w').fill(str(w+90))
 s.pane(p,'design');tap(p,p.locator('#studio-library'));tap(p,p.locator('#catalog [data-add=chair]'));tap(p,p.locator('#quick-place'))
 with_other=c.save(p);assert len(with_other['project']['pieces'])==2
 s.selected(p,piece['id']);assert field('w').input_value()==str(w+40)
 assert not p.locator('#studio-unsaved').is_visible() and not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual draft values across language/navigation/Escape, native field keyboard undo unprevented, exact two keyboard revisions/redo and branch invalidation, room draft/commit/save/reopen',flush=True)
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
