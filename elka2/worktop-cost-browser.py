"""Read-only actual packaged worktop pricing, no provider or mic."""
import importlib.util,os,pathlib,sys
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('finish',SRC/'finish-comparison-artifact.py')
f=importlib.util.module_from_spec(spec);spec.loader.exec_module(f)
f.r.base.APP=DIST
from playwright.sync_api import sync_playwright
click=f.click
def pane(p,name):
 if not p.locator('#workspace-'+name).is_visible():click(p,p.locator('#workspace-tab-'+name))
def choose(p,ident):
 pane(p,'design');click(p,p.locator('#view-plan'));p.locator('#piece-select').select_option(ident);pane(p,'details')
def save(p):
 pane(p,'design');data=f.r.base.save(p);pane(p,'details');return data
def run(browser,origin):
 ctx,p,external,errors,console=f.r.context_page(browser,origin,True,False,True)
 try:
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('kitchen')
  for key,val in [('width',5000),('depth',4000),('height',2700),('budget',7000)]:p.locator('#brief-'+key).fill(str(val))
  p.locator('#brief-style').select_option('warm');click(p,p.locator('#brief-generate'))
  p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000);click(p,p.locator('[data-option=island]'))
  p.locator('#studio').wait_for(state='visible');pane(p,'details')
  base=save(p);state=f.d.state(p,base['project']);assert state['quote']['total']==5332.88
  panel=p.locator('#worktop-comparison')
  click(p,panel.locator('summary').first);assert p.locator('#worktop-compare-selected').is_disabled()
  click(p,p.locator('#worktop-compare-room'))
  row=panel.locator('[data-material=laminate]');assert row.count()==1 and row.get_attribute('data-count')=='8'
  assert f.amount(row.locator('.finish-comparison-amount').inner_text())==5165.92
  assert f.amount(row.locator('.finish-comparison-saving').inner_text())==166.96
  assert row.get_attribute('data-budget')=='unknown'
  click(p,row.locator('.finish-comparison-pieces summary'))
  assert row.locator('li:visible').count()==8
  assert 'Retain slab thickness' in row.inner_text()
  assert 'Appliance supply excluded' in panel.inner_text() and 'Do not add these savings' in panel.inner_text()
  assert panel.locator('button').count()==2
  assert save(p)==base and f.d.state(p,base['project'])==state
  click(p,p.locator('#lang'));pane(p,'details');assert panel.get_attribute('dir')=='rtl'
  if not row.count():click(p,p.locator('#worktop-compare-room'))
  assert f.amount(row.locator('.finish-comparison-saving').inner_text())==166.96
  assert 'لا يمكن تأكيد ملاءمة الميزانية الإجمالية' in panel.inner_text()
  click(p,p.locator('#lang'));pane(p,'details')
  idx=next(i for i,x in enumerate(base['project']['pieces']) if x['type']=='sink')
  choose(p,base['project']['pieces'][idx]['id'])
  assert not panel.locator('.finish-comparison-option').count()
  click(p,p.locator('#worktop-compare-selected'));assert row.count()==1 and row.get_attribute('data-count')=='1'
  expected=p.evaluate("""async v=>{const {worktopCostOptions}=await import('/ai-contract.mjs');return worktopCostOptions(v.p,{budgetJOD:7000,selectedComponentIndex:v.i}).options[0]}""",{'p':base['project'],'i':idx})
  assert f.amount(row.locator('.finish-comparison-saving').inner_text())==expected['savingJOD']
  f.set_budget(p,5000);assert not panel.locator('.finish-comparison-option').count()
  click(p,p.locator('#worktop-compare-room'));assert row.get_attribute('data-budget')=='over';assert f.amount(row.locator('.finish-comparison-gap').inner_text())==165.92
  fridge=next(x for x in base['project']['pieces'] if x['type']=='fridge')
  choose(p,fridge['id']);assert p.locator('#worktop-compare-selected').is_disabled()
  f.set_budget(p,7000);assert save(p)==base and f.d.state(p,base['project'])==state
  # New 18 mm construction option never vanishes from the manual calculator.
  cabinet=next(x for x in base['project']['pieces'] if x['type']=='base')
  choose(p,cabinet['id']);controls=p.locator('#back-thickness-controls')
  if not controls.evaluate('e=>e.open'):click(p,controls.locator('summary'))
  p.locator('#back-thickness-mm').select_option('18');click(p,p.locator('#back-thickness-apply'))
  modified=save(p);assert modified['history'][-1]==base['project']
  assert f.d.state(p,modified['project'])['quote']['total']==5332.88
  if not panel.evaluate('e=>e.open'):click(p,panel.locator('summary').first)
  click(p,p.locator('#worktop-compare-room'));assert 'Custom back board' in panel.inner_text() and row.get_attribute('data-budget')=='unknown'
  finish=p.locator('#finish-comparison')
  if not finish.evaluate('e=>e.open'):click(p,finish.locator('summary').first)
  click(p,p.locator('#finish-compare-room'));assert 'Custom back board' in finish.inner_text()
  assert save(p)==modified
  # Actual added 100mm recessed plinth is another unquoted construction.
  choose(p,cabinet['id']);controls=p.locator('#plinth-height-controls')
  if not controls.evaluate('e=>e.open'):click(p,controls.locator('summary'))
  p.locator('#plinth-height-mm').select_option('100');click(p,p.locator('#plinth-height-apply'))
  plinth=save(p);assert plinth['history'][-1]==modified['project']
  exact=f.d.state(p,plinth['project'])
  assert exact['quote']['total']==5332.88 and exact['quote']['unquotedPlinths'][0]['plinthHeightMm']==100
  if not panel.evaluate('e=>e.open'):click(p,panel.locator('summary').first)
  click(p,p.locator('#worktop-compare-room'))
  assert 'Custom recessed plinth' in panel.inner_text() and 'Custom back board' in panel.inner_text()
  assert f.amount(row.locator('.finish-comparison-saving').inner_text())==166.96 and row.get_attribute('data-budget')=='unknown'
  if not finish.evaluate('e=>e.open'):click(p,finish.locator('summary').first)
  click(p,p.locator('#finish-compare-room'));assert 'Custom recessed plinth' in finish.inner_text()
  assert save(p)==plinth
  assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  print('PASS actual local worktop pricing room/selected, exact 5165.92/166.96 JOD, EN/AR, stale budget/selected invalidation, no change to geometry/history/price, no provider',flush=True)
 finally:
  ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with f.r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-gpu','--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
