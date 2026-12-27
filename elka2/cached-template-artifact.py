"""Actual reused guided template and full-render edit, independent project identity, noGPU."""
import os,sys,pathlib,importlib.util,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 tap(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('wardrobe')
 p.locator('#brief-budget').fill('7000');tap(p,p.locator('#brief-generate'));img=p.locator('.brief-card .brief-render img');img.wait_for(state='visible',timeout=90000)
 opt=p.locator('[data-option]').get_attribute('data-option');src=img.get_attribute('src')
 tap(p,p.locator('[data-option]'));first=c.save(p);ident=first['project']['id'];assert first['budget']==7000 and not first['history'] and not first['future']
 key='elka2.saved-project.v1.'+ident
 raw=p.evaluate('k=>localStorage.getItem(k)',key)
 # Retained names are deliberately tied to the first project only.
 if not p.locator('#workspace-left-history').is_visible():tap(p,p.locator('#workspace-open-chat'))
 tap(p,p.locator('#workspace-left-history'));p.locator('#checkpoint-name').fill('Original only');tap(p,p.locator('#checkpoint-save'));assert p.locator('#checkpoint-status').get_attribute('data-reason')=='SAVED'
 checkpoint='elka2.revision-checkpoints.v1.'+ident;checkpoint_raw=p.evaluate('k=>localStorage.getItem(k)',checkpoint)
 tap(p,p.locator('#nav-discover'));assert p.locator('[data-option]').get_attribute('data-option')==opt and img.get_attribute('src')==src
 # Full-render Edit must also open an independent exact copy.
 tap(p,p.locator('[data-preview-option]'));dialog=p.locator('dialog.elka-image-presentation[open]');dialog.locator('.elka-image-presentation-render').wait_for(state='visible',timeout=90000)
 edit=dialog.locator('footer button.primary');assert edit.count()==1;edit.wait_for(state='visible');tap(p,edit)
 second=c.save(p);new=second['project']['id'];assert new!=ident and second['budget']==7000 and not second['history'] and not second['future']
 assert {k:v for k,v in second['project'].items() if k!='id'}=={k:v for k,v in first['project'].items() if k!='id'}
 assert p.evaluate("async ([a,b])=>{const m=await import('/model.mjs');const A=m.bom(a),B=m.bom(b);return A.projectId===a.id&&B.projectId===b.id&&JSON.stringify(m.estimate(a))===JSON.stringify(m.estimate(b))&&JSON.stringify({...A,projectId:null})===JSON.stringify({...B,projectId:null})}",[first['project'],second['project']])
 assert p.evaluate('k=>localStorage.getItem(k)',key)==raw and p.evaluate('k=>localStorage.getItem(k)',checkpoint)==checkpoint_raw
 assert p.evaluate("k=>localStorage.getItem(k)",'elka2.revision-checkpoints.v1.'+new) is None
 # Actual dirty cancel preserves second design and prevents accidental replacement.
 first_piece=second['project']['pieces'][0];s.selected(p,first_piece['id']);finish='white' if first_piece['finish']!='white' else 'sage'
 p.locator('#select-panel [data-field=finish]').select_option(finish);tap(p,p.locator('#apply-piece'))
 tap(p,p.locator('#nav-discover'));p.once('dialog',lambda d:d.dismiss());tap(p,p.locator('[data-option]'));assert p.locator('#welcome').is_visible()
 tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-open'));changed=c.save(p)
 assert changed['project']['id']==new and changed['project']['pieces'][0]['finish']==finish and changed['history']==[second['project']]
 # Explicitly remove first saved copy, retain its named checkpoint. Another
 # cached-template selection must not resurrect the removed project ID.
 tap(p,p.locator('#nav-projects'));p.once('dialog',lambda d:d.accept());tap(p,p.locator('[data-remove-saved='+json.dumps(ident)+']'))
 assert p.evaluate('k=>localStorage.getItem(k)',key) is None and p.evaluate('k=>localStorage.getItem(k)',checkpoint)==checkpoint_raw
 tap(p,p.locator('#nav-discover'));assert p.locator('[data-option]').get_attribute('data-option')==opt and img.get_attribute('src')==src
 tap(p,p.locator('[data-option]'));third=c.save(p);assert third['project']['id'] not in (ident,new)
 assert {k:v for k,v in third['project'].items() if k!='id'}=={k:v for k,v in first['project'].items() if k!='id'} and third['budget']==7000 and not third['history']
 # Storage verification failure must not replace current design.
 tap(p,p.locator('#nav-discover'))
 p.evaluate("()=>{window.oldGet=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(String(k).startsWith('elka2.saved-project.v1.'))throw Error('unavailable');return window.oldGet.call(this,k)}}")
 tap(p,p.locator('[data-option]'));assert p.locator('#welcome').is_visible() and p.locator('#welcome-status').get_attribute('data-error')=='true'
 p.evaluate('()=>{Storage.prototype.getItem=window.oldGet}')
 tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==2
 tap(p,p.locator('#projects-current-open'));assert c.save(p)==third
 tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==2
 p.screenshot(path=str(c.OUT/'independent-template-projects.png'))
 assert p.evaluate('k=>localStorage.getItem(k)',checkpoint)==checkpoint_raw
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual cached direct+full-render Edit, exact independent geometry/budget, dirty cancel, original/retained checkpoint preserved, deleted ID not resurrected')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
