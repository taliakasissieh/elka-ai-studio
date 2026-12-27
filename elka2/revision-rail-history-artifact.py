"""Actual local rail edit/history and named checkpoint scope, no GPU/provider."""
import os,sys,pathlib,importlib.util
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('rail',SRC/'rail-position-artifact.py');r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);c=r.c;s=r.s;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def history(p):
 if not p.locator('#workspace-left-history').is_visible():s.pane(p,'chat')
 tap(p,p.locator('#workspace-left-history'));p.locator('#revision-history').wait_for(state='visible')
def simple(v):return v.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩','0123456789')).replace(',','').replace('٬','').replace('\u200e','').replace('\u200f','')
def rail_row(p,card,a,b):
 assert card.get_attribute('data-price-delta')=='0' and card.get_attribute('data-modified')=='1'
 details=card.locator('details.revision-details')
 if not details.evaluate('e=>e.open'):tap(p,details.locator('summary'))
 row=card.locator('[data-field=railHeightMm]');row.wait_for(state='visible')
 assert row.count()==1 and ('ارتفاع مركز قضيب التعليق' if LANG=='ar' else 'Clothes rail centre') in row.inner_text()
 val=simple(row.locator('span').inner_text());assert str(a) in val and str(b) in val and val.index(str(a))<val.index(str(b)),val
 assert ('مم' if LANG=='ar' else 'mm') in val
 assert ('عناصر غير مسعّرة أو مستثناة' if LANG=='ar' else 'Unquoted or excluded items') in card.inner_text()
 return row
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()""");p.reload(wait_until='domcontentloaded')
 try:
  if LANG=='ar':tap(p,p.locator('#lang'))
  tap(p,p.locator('[data-start=wardrobe]').first);initial=c.save(p);ident=next(x['id'] for x in initial['project']['pieces'] if x['type']=='wardrobe')
  s.selected(p,ident);p.locator('#select-panel [data-field=h]').fill('2600');tap(p,p.locator('#apply-piece'))
  s.selected(p,ident);inside=p.locator('#interior-controls')
  if inside.evaluate("e=>e.tagName==='DETAILS'&&!e.open"):tap(p,inside.locator('summary'))
  p.locator('#interior-front').select_option('open');p.locator('#interior-shelves').fill('2');p.locator('#interior-shelves').press('Tab')
  p.locator('#interior-drawers').fill('0');p.locator('#interior-drawers').press('Tab');p.locator('#interior-hanging').select_option('long');tap(p,p.locator('#interior-apply'))
  s.selected(p,ident);details,inputs=s.fields(p);assert inputs.count()==2
  for field,value in zip(inputs.all(),[1800,2200]):field.fill(str(value))
  tap(p,details.locator('button[type=submit]'));p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'))
  baseline=c.save(p);assert r.physical(p,baseline['project'],ident)['range']['value']==1531
  history(p);p.locator('#checkpoint-name').fill('Default rail milestone');tap(p,p.locator('#checkpoint-save'))
  assert p.locator('#checkpoint-status').get_attribute('data-reason')=='SAVED'
  key='elka2.revision-checkpoints.v1.'+baseline['project']['id'];checkpoint=p.evaluate('k=>localStorage.getItem(k)',key)
  field=r.rail(p,ident);field.fill('1700');tap(p,p.locator('#rail-height-apply'));actual=c.save(p);assert actual['history'][-1]==baseline['project'] and actual['budget']==7000
  history(p);current=p.locator('[data-revision-kind=current]');row=rail_row(p,current,1531,1700);row.scroll_into_view_if_needed();p.screenshot(path=str(c.OUT/'rail-history-current.png'))
  assert c.save(p)==actual
  tap(p,p.locator('#workspace-history-undo'));undo=c.save(p);assert undo['project']==baseline['project'] and undo['future'][-1]==actual['project'];rail_row(p,p.locator('[data-revision-kind=future][data-revision-offset="1"]'),1531,1700)
  tap(p,p.locator('#workspace-history-redo'));assert c.save(p)==actual;rail_row(p,p.locator('[data-revision-kind=current]'),1531,1700)
  # A named checkpoint remains read-only until explicit restore as a new revision.
  tap(p,p.locator('[data-checkpoint-preview]'));assert p.locator('#checkpoint-preview-dialog').is_visible();tap(p,p.locator('#checkpoint-preview-close'));assert c.save(p)==actual
  p.once('dialog',lambda d:d.accept());tap(p,p.locator('[data-checkpoint-restore]'));assert p.locator('#checkpoint-status').get_attribute('data-reason')=='RESTORED';restored=c.save(p);assert restored['project']==baseline['project'] and restored['history'][-1]==actual['project'] and restored['budget']==7000
  rail_row(p,p.locator('[data-revision-kind=current]'),1700,1531)
  assert p.evaluate('k=>localStorage.getItem(k)',key)==checkpoint
  tap(p,p.locator('#workspace-history-undo'));assert c.save(p)['project']==actual['project']
  # A fresh, saved bedroom must disclose furnishing omissions in both history and checkpoints.
  tap(p,p.locator('#nav-discover'));tap(p,p.locator('[data-start=bedroom]').first);bedroom=c.save(p);history(p);current=p.locator('[data-revision-kind=current]')
  assert ('عناصر غير مسعّرة أو مستثناة' if LANG=='ar' else 'Unquoted or excluded items') in current.inner_text()
  p.locator('#checkpoint-name').fill('Bedroom milestone');tap(p,p.locator('#checkpoint-save'));tap(p,p.locator('[data-checkpoint-preview]'));dlg=p.locator('#checkpoint-preview-dialog');assert ('تتضمن هذه المراجعة عناصر مستثناة أو غير مسعّرة' if LANG=='ar' else 'This checkpoint includes excluded or unquoted items') in dlg.inner_text()
  dlg.screenshot(path=str(c.OUT/'furnishing-checkpoint.png'));tap(p,p.locator('#checkpoint-preview-close'));assert c.save(p)==bedroom
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,LANG,'actual rail1531→1700 and undo/redo/checkpoint restore reverse delta, exact zero priced change, unchanged history/quote/geometry, furnishing exclusions in bedroom history/checkpoint',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
