"""Actual packaged Projects user journey; local provisional quote, no print hardware claim.
Clipboard denied and print function observed through explicit clicks, not OS output.
"""
import importlib.util,pathlib,sys,json,os,re,csv,io
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('collections',SRC/'collections-artifact.py');c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
LEGACY_IDS=json.loads(re.search(r'const legacyIds = (\[.*?\]);',(SRC/'workspace-shell-contract.test.mjs').read_text(),re.S)[1])
WIDTH=c.WIDTH;HEIGHT=c.HEIGHT;ENGINE=c.ENGINE;TOUCH=c.TOUCH;OUT=c.OUT;tap=c.tap
def save(p):return c.save(p)
def unique_legacy(p):
 assert p.evaluate("ids=>ids.filter(id=>document.querySelectorAll('#'+CSS.escape(id)).length!==1)",LEGACY_IDS)==[]
 assert p.locator('#projects-saved-list #projects-mount').count()==1
def qdata(p,data):return p.evaluate("""async s=>{const m=await import('/projects-quote.mjs');return m.buildProjectsQuote(s.project,s.budget??null)}""",data)
def details(p):
 if not p.locator('#workspace-details').is_visible():tap(p,p.locator('#workspace-tab-details'))
 assert p.locator('#workspace-details').is_visible()
def design(p):
 if not p.locator('#workspace-design').is_visible():tap(p,p.locator('#workspace-tab-design'))
 assert p.locator('#workspace-design').is_visible()
def add(p,t,x,z):
 if not p.locator('#catalog').is_visible():tap(p,p.locator('#studio-library'))
 p.locator('#search').fill(t);tap(p,p.locator('#catalog [data-add='+json.dumps(t)+']'));assert p.locator('#plan').is_visible();c.point(p,x,z)
def paper_check(p,q,source):
 paper=p.locator('#projects-quote-paper');assert paper.is_visible()
 assert paper.get_attribute('data-quote-revision')==q['revisionLabel'] and paper.get_attribute('data-quote-source')==source
 assert paper.get_attribute('data-quote-status')=='PROVISIONAL_NOT_AN_OFFER'
 total=paper.locator('.projects-quote-total');assert float(total.get_attribute('data-amount'))==q['total']
 assert total.get_attribute('data-scope-incomplete')==str(q['scopeIncomplete']).lower()
 assert paper.locator('[data-quote-line]').count()==len(q['lines'])
 groups=paper.locator('[data-cost-group]').evaluate_all("els=>els.map(e=>({type:e.dataset.costGroup,amount:Number(e.dataset.amount),count:Number(e.dataset.count),priced:Number(e.dataset.pricedCount),excluded:Number(e.dataset.excludedCount)}))")
 assert len(groups)==len(set(x['type'] for x in q['lines']))
 assert sum(round(g['amount']*100) for g in groups)==round(q['total']*100)
 assert [g['amount'] for g in groups]==sorted((g['amount'] for g in groups),reverse=True)
 for g in groups:
  rows=[x for x in q['lines'] if x['type']==g['type']]
  assert g['count']==len(rows) and g['excluded']==sum(x['priceStatus']=='excluded' for x in rows)
  assert g['priced']+g['excluded']==g['count'] and round(g['amount']*100)==sum(round(x['amount']*100) for x in rows if x['priceStatus']!='excluded')

 text=paper.inner_text();assert q['revisionLabel'] in text and q['revision'] not in text and q['projectId'] not in text
 for x in q['lines']:
  row=paper.locator('[data-quote-line='+json.dumps(x['id'])+']')
  assert row.get_attribute('data-price-status')==x['priceStatus'] and x['id'] not in text
  assert row.get_attribute('data-amount')=='' if x['priceStatus']=='excluded' else float(row.get_attribute('data-amount'))==x['amount']
  assert all(str(x['dimensions'][k]) in row.inner_text() for k in ('w','d','h'))
 return paper
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 # Explicit local copy failure to exercise fallback and instrument print requests only.
 p.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('unavailable')}},configurable:true});window.print=()=>{window.printCalls=(window.printCalls||0)+1};""")
 p.reload(wait_until='domcontentloaded')
 try:
  tap(p,p.locator('#nav-projects'));assert p.locator('#projects-page').is_visible() and p.locator('#welcome').is_hidden()
  unique_legacy(p);assert p.locator('#projects-start-empty').is_visible() and p.locator('#projects-resume').is_disabled()
  p.screenshot(path=str(OUT/'projects-empty.png'));tap(p,p.locator('#projects-start-empty'));assert p.locator('#studio').is_visible()
  add(p,'wardrobe',600,300);add(p,'fridge',3400,350);add(p,'tv',2000,3250)
  saved=save(p);assert len(saved['project']['pieces'])==3
  pid=next(x['id'] for x in saved['project']['pieces'] if x['type']=='wardrobe')
  p.locator('#piece-select').select_option(pid);tap(p,p.locator('#room-columns summary'))
  for key,v in dict(x=2200,z=2200,w=300,d=300).items():p.locator('#column-'+key).fill(str(v))
  tap(p,p.locator('#column-apply'));assert p.locator('#plan [data-column-footprint]').count()==1
  tap(p,p.locator('#room-features summary'));p.locator('#feature-type').select_option('door');p.locator('#feature-wall').select_option('south')
  for key,v in [('offset',0),('width',900),('height',2100)]:p.locator('#feature-'+key).fill(str(v))
  tap(p,p.locator('#feature-apply'));assert p.locator('#plan [data-opening]').count()==1
  details(p);p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'))
  base=save(p);q=qdata(p,base)
  assert q['total']==1626.2 and q['scopeIncomplete'] and q['budget']['fullStatus']=='unknown'
  assert len(q['excludedItems'])==1 and q['excludedItems'][0]['type']=='fridge'
  assert len(q['furnishingExclusions'])==1 and q['furnishingExclusions'][0]['reason']=='SCREEN_SUPPLY_EXCLUDED'
  tap(p,p.locator('#nav-projects'));assert p.locator('#projects-page').is_visible();unique_legacy(p)
  plan=p.locator('#projects-current-plan');assert plan.locator('[data-project-piece]').count()==3 and plan.locator('[data-column-footprint]').count()==1 and plan.locator('[data-opening]').count()==1
  assert float(p.locator('.projects-current-estimate').get_attribute('data-amount'))==q['total']
  assert p.locator('[data-saved-project]').count()==1
  p.evaluate('window.scrollTo(0,0)');p.screenshot(path=str(OUT/'projects-current.png'))
  tap(p,p.locator('#projects-current-quote'));paper=paper_check(p,q,'current');assert 'excluded' in paper.inner_text().lower() and 'not an offer' in paper.inner_text().lower()
  p.locator('#projects-quote-dialog').screenshot(path=str(OUT/'projects-quote.png'))
  tap(p,p.locator('#projects-quote-copy'));copy=p.locator('#projects-quote-copy-fallback');copy.wait_for(state='visible');text=copy.input_value();assert q['revisionLabel'] in text and q['revision'] not in text and q['projectId'] not in text and all(x['id'] not in text for x in q['lines'])
  assert 'screen' in text.lower() and 'excluded' in text.lower()
  with p.expect_download() as dl:tap(p,p.locator('#projects-quote-download'))
  assert dl.value.suggested_filename=='elka-preliminary-estimate.txt' and dl.value.path().read_text()==text
  (OUT/'quote-local.txt').write_text(text)
  with p.expect_download() as dl:tap(p,p.locator('#projects-quote-csv'))
  raw=dl.value.path().read_bytes();assert dl.value.suggested_filename=='elka-preliminary-estimate.csv' and raw.startswith(b'\xef\xbb\xbf')
  records=list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))));summary,*lines=records
  assert summary['row_type']=='summary' and summary['revision']==q['revisionLabel'] and summary['status']=='PROVISIONAL_NOT_AN_OFFER' and summary['total_priced_reference_jod']==f"{q['total']:.2f}" and summary['budget_target_jod']=='7000.00' and summary['full_budget_status']=='unknown'
  assert summary['scope_note']==q['note'] and len(lines)==len(q['lines'])
  for row,line in zip(lines,q['lines']):
   assert row['component_id']==line['id'] and row['label_ar']==line['labelAr'] and row['price_status']==line['priceStatus'] and row['priced_amount_jod']==('' if line['priceStatus']=='excluded' else f"{line['amount']:.2f}") and row['total_priced_reference_jod']==''
  (OUT/'quote-local.csv').write_bytes(raw)

  tap(p,p.locator('#projects-quote-print'));assert p.evaluate('printCalls')==1
  p.emulate_media(media='print');assert paper.is_visible() and not p.locator('#projects-current').is_visible() and not p.locator('.projects-quote-actions').is_visible()
  p.emulate_media(media='screen');tap(p,p.locator('#projects-quote-close'))
  tap(p,p.locator('#projects-current-open'));assert p.locator('#piece-select').input_value()==pid
  # Actual dirty edit: saved and current quotes differ. Closing/copying never commits.
  details(p);p.locator('#select-panel [data-field=finish]').select_option('walnut');tap(p,p.locator('#apply-piece'))
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-quote'))
  current_revision=paper.get_attribute('data-quote-revision');assert current_revision!=q['revisionLabel']
  assert float(paper.locator('.projects-quote-total').get_attribute('data-amount'))==1689.2
  tap(p,p.locator('#projects-quote-close'));tap(p,p.locator('[data-quote-saved]'));paper_check(p,q,'saved');p.keyboard.press('Escape')
  p.once('dialog',lambda d:d.dismiss());tap(p,p.locator('[data-open-saved]'));assert p.locator('#projects-page').is_visible()
  tap(p,p.locator('#projects-current-quote'));assert paper.get_attribute('data-quote-revision')==current_revision;tap(p,p.locator('#projects-quote-close'))
  tap(p,p.locator('#projects-current-open'));assert p.locator('#piece-select').input_value()==pid
  design(p);tap(p,p.locator('#undo'));assert save(p)['project']==base['project'];tap(p,p.locator('#redo'));edited=save(p)
  assert edited['project']['pieces'][0]['finish']=='walnut' and edited['budget']==7000 and len(edited['history'])==len(base['history'])+1
  # Save via dedicated Projects view, then create one more dirty draft and decline replacement.
  tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-current-save'));tap(p,p.locator('#projects-current-quote'));editedq=qdata(p,edited);paper_check(p,editedq,'current');tap(p,p.locator('#projects-quote-close'))
  tap(p,p.locator('#projects-current-open'));details(p);p.locator('#select-panel [data-field=finish]').select_option('white');tap(p,p.locator('#apply-piece'))
  tap(p,p.locator('#nav-projects'));p.once('dialog',lambda d:d.accept());tap(p,p.locator('[data-duplicate-saved]'));assert p.locator('#studio').is_visible()
  duplicate=save(p);assert duplicate['project']['id']!=base['project']['id'] and duplicate['project']['pieces']==edited['project']['pieces'] and duplicate['project']['room']==edited['project']['room'] and not duplicate['history'] and duplicate['budget']==7000
  tap(p,p.locator('#nav-projects'));assert p.locator('[data-saved-project]').count()==2;unique_legacy(p)
  tap(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  tap(p,p.locator('#projects-current-quote'));paper_check(p,qdata(p,duplicate),'current');assert 'ليس عرض سعر' in paper.inner_text()
  p.locator('#projects-quote-dialog').screenshot(path=str(OUT/'projects-quote-ar.png'));tap(p,p.locator('#projects-quote-close'))
  tap(p,p.locator('#nav-collections'));assert p.locator('#collections-page').is_visible() and p.locator('#projects-page').is_hidden()
  tap(p,p.locator('#nav-discover'));tap(p,p.locator('#home-projects-link'));assert p.locator('#projects-page').is_visible()
  p.evaluate('window.scrollTo(0,0)');p.screenshot(path=str(OUT/'projects-saved-ar.png'))
  p.reload(wait_until='domcontentloaded');tap(p,p.locator('#nav-projects'));tap(p,p.locator('#projects-resume'));assert save(p)==duplicate
  assert not errors and not failed and not external,(errors,failed,external)
  print('PASS Projects actual',ENGINE,WIDTH,'canonical current/saved quote exact scope, local text/download+print request/media, no IDs, dirty cancel/duplicate, budget/history/selection, AR/reopen/route, no external',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
