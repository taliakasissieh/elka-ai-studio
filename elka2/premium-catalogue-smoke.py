"""Real editor catalogue regression for twelve expanded furniture types."""
import importlib.util, os, pathlib, sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('interior',APP/'interior-smoke.py')
i=importlib.util.module_from_spec(spec);spec.loader.exec_module(i);base=i.base;base.APP=APP;click=i.click
types=['sectional','dresser','vanity','console','bench','display','media-wall','side-table','fridge','oven-tower','hob-base','dishwasher']
def run(browser,origin):
 ctx,page,external,errors=base.fresh(browser,origin)
 try:
  click(page,page.locator('[data-start=custom]').first);page.locator('#catalog').wait_for(state='visible')
  page.locator('#room-w').fill('10000');page.locator('#room-d').fill('7000');click(page,page.locator('#room-apply'))
  for t in types:
   page.locator('#search').fill(t)
   click(page,page.locator(f'#catalog [data-add="{t}"]'))
   click(page,page.locator('#quick-place'))
   saved=base.save(page)
   assert any(p['type']==t for p in saved['project']['pieces']),t
  assert [p['type'] for p in saved['project']['pieces']]==types
  r=page.evaluate("""async p=>{const m=await import('/model.mjs');return {errors:m.validate(p),estimate:m.estimate(p),bom:m.bom(p)}}""",saved['project'])
  assert not r['errors'] and len(r['estimate']['items'])==len(types) and len(r['bom']['pieces'])==len(types)
  assert next(x for x in r['estimate']['items'] if x['type']=='fridge')['amount']==0
  assert next(x for x in r['estimate']['items'] if x['type']=='oven-tower')['priceStatus']=='cabinet-only'
  assert next(x for x in r['estimate']['items'] if x['type']=='hob-base')['priceStatus']=='cabinet-only'
  assert next(x for x in r['estimate']['items'] if x['type']=='dishwasher')['priceStatus']=='worktop-only'
  assert r['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
  display=next(x for x in saved['project']['pieces'] if x['type']=='display')
  i.select_piece(page,display['id'])
  assert page.locator('#interior-controls').is_visible()
  target='open' if page.locator('#interior-front').input_value()=='glass' else 'glass'
  page.locator('#interior-front').select_option(target)
  click(page,page.locator('#interior-apply'))
  edited=base.save(page)
  assert next(x for x in edited['project']['pieces'] if x['id']==display['id'])['interior']['front']==target
  assert edited['history'][-1]==saved['project']
  click(page,page.locator('#undo'));assert base.save(page)['project']==saved['project']
  click(page,page.locator('#redo'));assert base.save(page)['project']==edited['project']
  click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert base.save(page)==edited
  print('PASS all twelve expanded types manually placed from actual catalogue, validated geometry and estimate/BOM, editable display front, history and reload')
 finally:
  ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  run(b,origin);b.close()
