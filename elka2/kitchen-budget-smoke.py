"""Budget conflict: never prefer an incomplete kitchen as if complete, top warnings visible."""
import importlib.util,os,pathlib,sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('measured',APP/'measured-brief-smoke.py')
q=importlib.util.module_from_spec(spec);spec.loader.exec_module(q);r=q.r;r.base.APP=APP
def core(o):return 'hob-base' in {p['type'] for p in o['project']['pieces']} and 'sink' in {p['type'] for p in o['project']['pieces']}
def run(browser,origin,measured=False):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,False,True)
 try:
    q.open_brief(page)
    features=[]
    if measured:
      q.add(page,'window','north',1500,1600,1200,950);q.add(page,'door','south',2000,900,2100)
      ids=page.locator('[data-edit-opening]').evaluate_all('(e)=>e.map(x=>x.dataset.editOpening)')
      features=[{'id':ids[0],'type':'window','wall':'north','offsetMm':1500,'widthMm':1600,'sillMm':950,'heightMm':1200},{'id':ids[1],'type':'door','wall':'south','offsetMm':2000,'widthMm':900,'sillMm':0,'heightMm':2100}]
    page.locator('#brief-budget').fill('3000')
    brief={**q.BRIEF,'budget':3000,**({'features':features} if features else {})}
    options=page.evaluate("""async b=>{const {planOptions}=await import('/planner.mjs');return planOptions(b)}""",brief)
    first=options[0];assert core(first),first['id']
    assert first['estimate']['total']>3000 and first['estimate']['total']==min(o['estimate']['total'] for o in options if core(o))
    partial=next(o for o in options if not core(o) and o['estimate']['total']<=3000)
    q.click(page,page.locator('#brief-generate'))
    fig=q.ready(page);assert page.locator('[data-option]').get_attribute('data-option')==first['id']
    alert=page.locator('.brief-budget-alert')
    assert alert.is_visible() and 'over budget by' in alert.inner_text()
    gap=page.evaluate("(n)=>new Intl.NumberFormat('en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:2}).format(n)",first['estimate']['total']-3000)
    assert gap in alert.inner_text()
    assert alert.evaluate("(e)=>!!(e.compareDocumentPosition(document.querySelector('.brief-render')) & Node.DOCUMENT_POSITION_FOLLOWING)")
    assert page.locator('.brief-card [data-partial-kitchen]').count()==0
    alt=page.locator(f'[data-select-option="{partial["id"]}"]')
    assert 'partial compromise' in alt.inner_text().lower() and 'missing' in alt.inner_text().lower()
    q.click(page,alt);q.ready(page)
    warning=page.locator('[data-partial-kitchen=true]')
    assert warning.is_visible() and 'not a complete working kitchen' in warning.inner_text().lower()
    assert warning.evaluate("(e)=>!!(e.compareDocumentPosition(document.querySelector('.brief-primary-actions')) & Node.DOCUMENT_POSITION_FOLLOWING)")
    assert 'cooking' in warning.inner_text().lower()
    assert 'excluded' in page.locator('.brief-price').inner_text().lower()
    print('PASS budget 3000',('measured' if measured else 'unmeasured'),'complete first',first['id'],first['estimate']['total'],'over, partial compromise',partial['id'],partial['estimate']['total'],'warning before selection')
 finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    run(b,origin);run(b,origin,True);b.close()
