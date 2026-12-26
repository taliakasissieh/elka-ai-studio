"""Actual packaged local cabinetry finish-cost calculator, never live AI.
Exact same-geometry priced subtotals, group/selected scopes, unquoted caveats,
explicit manual workflow and stale-result protection in EN/AR.
"""
import importlib.util,json,math,os,pathlib,re,sys,unicodedata
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve();sys.argv=[sys.argv[0],str(SRC)]
spec=importlib.util.spec_from_file_location('detail',SRC/'selected-detail-smoke.py');d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d);r=d.r;r.base.APP=DIST;click=d.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-finish-comparison'));OUT.mkdir(exist_ok=True)
FALLBACK=os.getenv('ELKA_FORCE_FALLBACK')=='1'
def amount(s):
 # Only one currency amount exists in each explicit labeled amount element.
 text=''.join(str(unicodedata.digit(c)) if c.isdigit() else '.' if c=='٫' else '' if c in ',٬\u200e\u200f\u061c' else c for c in s)
 values=re.findall(r'\d+(?:\.\d+)?',text);assert len(values)==1,(s,values)
 return float(values[0])
def compare_data(p,project,budget,index=None):
 return p.evaluate("""async v=>{const c=await import('/ai-contract.mjs'),m=await import('/model.mjs'),a=await import('/ai.mjs');const baseline=JSON.stringify([v.p,m.estimate(v.p),m.bom(v.p),a.projectRevision(v.p)]),focus={budgetJOD:v.b,...(v.i===null?{}:{selectedComponentIndex:v.i})},data=c.finishCostOptions(v.p,focus);const independent=data?.options.map(o=>{const indices=new Set(o.components.map(x=>Number(x.slice(10))-1)),candidate={...v.p,pieces:v.p.pieces.map((x,i)=>indices.has(i)?{...x,finish:o.targetFinish}:x)};return {finish:o.targetFinish,expectedIds:[...indices].map(i=>v.p.pieces[i].id),estimate:m.estimate(candidate),valid:m.validate(candidate),sameGeometry:JSON.stringify(candidate.pieces.map(({finish,...x})=>x))===JSON.stringify(v.p.pieces.map(({finish,...x})=>x)),sameRoom:JSON.stringify(candidate.room)===JSON.stringify(v.p.room),sameBomPanels:JSON.stringify(m.bom(candidate).panels.map(({finish,...x})=>x))===JSON.stringify(m.bom(v.p).panels.map(({finish,...x})=>x))}})??[];return {data,independent,unchanged:baseline===JSON.stringify([v.p,m.estimate(v.p),m.bom(v.p),a.projectRevision(v.p)])}}""",{'p':project,'b':budget,'i':index})
def rows(p,project,budget,index=None):
 expected=compare_data(p,project,budget,index);assert expected['unchanged']
 cards=p.locator('.finish-comparison-option')
 if expected['data'] is None:
  assert cards.count()==0
  return None
 opts=expected['data']['options'];assert cards.count()==len(opts)
 assert amount(p.locator('.finish-comparison-current').inner_text())==d.state(p,project)['quote']['total']
 for o,ind in zip(opts,expected['independent']):
  row=p.locator(f'.finish-comparison-option[data-finish={o["targetFinish"]}]')
  assert row.count()==1 and int(row.get_attribute('data-count'))==len(o['components'])
  assert row.get_attribute('data-scope')==o['scope']
  tag='over' if o['pricedSubtotalJOD']>budget else 'unknown' if o['quoteIncomplete'] or not o['budgetFitKnown'] else 'within'
  assert row.get_attribute('data-budget')==tag
  assert amount(row.locator('.finish-comparison-amount').inner_text())==o['pricedSubtotalJOD']
  assert amount(row.locator('.finish-comparison-saving').inner_text())==o['savingJOD']
  if tag=='over':assert amount(row.locator('.finish-comparison-gap').inner_text())==round(o['pricedSubtotalJOD']-budget,2)
  if o['quoteIncomplete']:assert row.locator('small').is_visible()
  assert not ind['valid'] and ind['sameGeometry'] and ind['sameRoom'] and ind['sameBomPanels']
  assert ind['estimate']['total']==o['pricedSubtotalJOD']
  names=row.locator('.finish-comparison-pieces li');assert names.count()==len(o['components'])
  assert all('component-' not in x and not any(i in x for i in ind['expectedIds']) for x in names.all_text_contents())
 return expected['data']
def set_budget(p,v):
 p.locator('#studio-budget').fill(str(v));click(p,p.locator('#studio-budget-apply'))
def open_panel(p):
 detail=p.locator('#finish-comparison')
 if not detail.evaluate('e=>e.open'):click(p,detail.locator('summary').first)
 assert detail.evaluate('e=>e.open')
 return detail
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True)
 try:
  # User's real 5×4 warm kitchen with target budget 7000 JOD, actual full island.
  click(p,p.locator('#brief-start'));p.locator('#brief-kind').select_option('kitchen')
  for key,val in [('width',5000),('depth',4000),('height',2700),('budget',7000)]:p.locator('#brief-'+key).fill(str(val))
  p.locator('#brief-style').select_option('warm');click(p,p.locator('#brief-generate'))
  p.locator('.brief-card .brief-render img').wait_for(state='visible',timeout=60000)
  assert p.locator('[data-option]').get_attribute('data-option')=='island'
  click(p,p.locator('[data-option]'));p.locator('#catalog').wait_for(state='visible')
  base=r.base.save(p);assert base['budget']==7000 and len(base['project']['pieces'])==16
  baseline=d.state(p,base['project']);assert baseline['quote']['total']==5332.88
  assert p.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  assert 'Appliance supply excluded' in p.locator('#studio-budget-status').inner_text()
  panel=open_panel(p);assert p.locator('.finish-comparison-option').count()==0
  assert p.locator('#finish-compare-selected').is_disabled()
  assert 'Manual calculator, not AI' in panel.inner_text() and 'Nothing is applied automatically' in panel.inner_text()
  click(p,p.locator('#finish-compare-room'))
  data=rows(p,base['project'],7000)
  assert data['scope']=='all-eligible-cabinetry'
  assert [(o['targetFinish'],o['scope'],len(o['components']),o['pricedSubtotalJOD'],o['savingJOD']) for o in data['options']]==[('white','same-finish-cabinet-group',11,5170.99,161.89),('sand','same-finish-cabinet-group',11,5251.94,80.94),('oak','all-eligible-cabinetry',3,5132.14,200.74)]
  assert all(o['quoteIncomplete'] and o['pricedScopeWithinTarget'] is None for o in data['options'])
  assert 'full budget fit cannot be confirmed' in panel.inner_text()
  assert 'Only one group currently in Natural oak; not all cabinetry.' in panel.inner_text()
  oak=panel.locator('[data-finish=oak]');click(p,oak.locator('.finish-comparison-pieces summary'))
  assert oak.locator('.finish-comparison-pieces li:visible').count()==3
  assert 'Oven tower cabinet' in oak.inner_text() and 'Tall pantry' in oak.inner_text() and 'Kitchen island' in oak.inner_text()
  assert len(panel.locator('button').all())==2,'Read-only comparison exposed an apply action'
  panel.screenshot(path=str(OUT/'kitchen-group.png'));oak.scroll_into_view_if_needed();p.screenshot(path=str(OUT/'kitchen-oak-viewport.png'));(OUT/'kitchen-group.txt').write_text(panel.inner_text());(OUT/'kitchen-group.json').write_text(json.dumps(data,indent=2))
  assert r.base.save(p)==base and d.state(p,base['project'])==baseline
  # Real language switch retains same read-only proposal values and exact scopes.
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl' and panel.get_attribute('dir')=='rtl'
  if p.locator('.finish-comparison-option').count()==0:click(p,p.locator('#finish-compare-room'))
  rows(p,base['project'],7000);assert 'لا يمكن تأكيد ملاءمة الميزانية الإجمالية' in panel.inner_text()
  assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1');panel.screenshot(path=str(OUT/'kitchen-group-ar.png'));panel.locator('[data-finish=oak]').scroll_into_view_if_needed();p.screenshot(path=str(OUT/'kitchen-oak-ar-viewport.png'))
  click(p,p.locator('#lang'));assert r.base.save(p)==base
  # Selection changes invalidate scope, and an actual selected comparison is
  # one component only (even when the room has three eligible walnut pieces).
  idx=next(i for i,x in enumerate(base['project']['pieces']) if x['type']=='tall' and x['finish']=='walnut');ident=base['project']['pieces'][idx]['id']
  d.choose(p,ident);assert p.locator('.finish-comparison-option').count()==0
  open_panel(p);click(p,p.locator('#finish-compare-selected'));selected=rows(p,base['project'],7000,idx)
  assert selected['scope']=='selected-component' and all(o['components']==['component-'+str(idx+1)] for o in selected['options'])
  panel.screenshot(path=str(OUT/'kitchen-selected.png'));panel.locator('.finish-comparison-option').first.scroll_into_view_if_needed();p.screenshot(path=str(OUT/'kitchen-selected-viewport.png'));(OUT/'kitchen-selected.json').write_text(json.dumps(selected,indent=2))
  assert r.base.save(p)==base and d.state(p,base['project'])==baseline
  fridge=next(x for x in base['project']['pieces'] if x['type']=='fridge')
  d.choose(p,fridge['id']);assert p.locator('.finish-comparison-option').count()==0
  click(p,p.locator('#finish-compare-selected'));assert rows(p,base['project'],7000,base['project']['pieces'].index(fridge)) is None
  assert 'No lower-cost eligible finish alternative found' in panel.inner_text();assert r.base.save(p)==base
  # Changing budget invalidates prior comparison; over-target remains over,
  # even when full budget is unknown due to unquoted appliances.
  click(p,p.locator('#finish-compare-room'));assert p.locator('.finish-comparison-option').count()>0
  set_budget(p,5232.88);assert p.locator('.finish-comparison-option').count()==0
  low=r.base.save(p);assert low['project']==base['project'] and low['history']==base['history'] and low['budget']==5232.88
  click(p,p.locator('#finish-compare-room'));lowdata=rows(p,base['project'],5232.88)
  assert [(o['targetFinish'],o['pricedScopeGapJOD']) for o in lowdata['options']]==[('white',0),('sand',19.06),('oak',0)]
  assert all(o['quoteIncomplete'] and o['pricedScopeWithinTarget'] is None for o in lowdata['options'])
  panel.screenshot(path=str(OUT/'kitchen-over-budget.png'))
  set_budget(p,7000);assert p.locator('.finish-comparison-option').count()==0 and r.base.save(p)==base
  # Explicit actual finish edit is only available in the existing editor.
  d.choose(p,ident);click(p,p.locator('#finish-compare-selected'));rows(p,base['project'],7000,idx)
  p.locator('#select-panel [data-field=finish]').select_option('oak');click(p,p.locator('#apply-piece'))
  edited=r.base.save(p);assert edited['history'][-1]==base['project'] and len(edited['history'])==len(base['history'])+1
  assert p.locator('.finish-comparison-option').count()==0
  assert edited['project']['pieces'][idx]==dict(base['project']['pieces'][idx],finish='oak')
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==base['project']
  click(p,p.locator('#redo'));assert r.base.save(p)==edited
  p.reload(wait_until='domcontentloaded');click(p,p.locator('#resume-project'));assert r.base.save(p)==edited
  assert p.locator('.finish-comparison-option').count()==0
  # Fresh wardrobe no target: UI cannot invent a budget.
  click(p,p.locator('#home'));click(p,p.locator('[data-start=wardrobe]').first);p.locator('#catalog').wait_for(state='visible')
  wardrobe=r.base.save(p);assert wardrobe.get('budget') is None
  panel=open_panel(p);assert p.locator('#finish-compare-room').is_disabled() and p.locator('#finish-compare-selected').is_disabled()
  assert 'Set a budget target' in panel.inner_text()
  idw=next(x['id'] for x in wardrobe['project']['pieces'] if x['type']=='wardrobe');d.choose(p,idw)
  d.i.set_config(p,'sliding-mirror',2,0,'long')
  p.locator('#interior-lighting').select_option('vertical-led');click(p,p.locator('#interior-apply'))
  set_budget(p,100000);special=r.base.save(p)
  state=d.state(p,special['project']);assert state['quote']['unquotedLighting'] and state['quote']['unquotedFronts']
  assert p.locator('#studio-budget-status').get_attribute('data-state')=='incomplete'
  click(p,p.locator('#finish-compare-room'));specialdata=rows(p,special['project'],100000)
  assert specialdata['exclusions']['unquotedLighting'] and specialdata['exclusions']['unquotedSlidingFronts']
  assert all(o['quoteIncomplete'] and not o['budgetFitKnown'] and o['pricedScopeWithinTarget'] is None for o in specialdata['options'])
  assert r.base.save(p)==special and d.state(p,special['project'])==state
  panel.screenshot(path=str(OUT/'wardrobe-unquoted.png'))
  print('PASS actual packaged local finish comparison: kitchen 7000, exact group and selected savings, no design/history edits or provider, AR, stale-result guards, explicit manual edit/undo/redo/reopen, wardrobe LED+mirror incomplete. Fallback='+str(FALLBACK),flush=True)
 finally:ctx.close();assert not external and not errors,(external,errors)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
