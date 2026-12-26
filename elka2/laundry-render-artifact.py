"""Actual guided premium laundry entry and enhanced room/detail, with exact exclusions."""
import importlib.util,pathlib,sys,os,json,base64,io
from PIL import Image
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
WIDTH=w.WIDTH;ENGINE=w.ENGINE;OUT=w.OUT;tap=w.tap
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 try:
  tap(p,p.locator('[data-brief-kind=laundry]'));assert p.locator('#brief-kind').input_value()=='laundry'
  p.locator('#brief-budget').fill('7000');tap(p,p.locator('#brief-generate'))
  p.locator('.brief-choose').first.wait_for(timeout=90000)
  figure=p.locator('.brief-render');p.wait_for_function("document.querySelector('.brief-render')?.dataset.previewState==='ready'",timeout=90000)
  assert figure.get_attribute('data-preview-quality')=='enhanced'
  assert p.locator('[data-laundry-excluded=true]').first.is_visible()
  src=figure.locator('img').evaluate('e=>e.src');im=Image.open(io.BytesIO(base64.b64decode(src.split(',',1)[1]))).convert('RGB');assert im.width>=840 and len(im.getcolors(im.width*im.height))>100
  im.save(OUT/'laundry-guided.png');p.screenshot(path=str(OUT/'laundry-guided-ui.png'))
  tap(p,p.locator('.brief-choose').first);before=c.save(p);q=before['project'];quote=w.estimate_bom(p,q)
  assert q['kind']=='laundry' and len(q['pieces'])==7
  assert len(quote[0]['excludedItems'])==2
  assert {x['type'] for x in q['pieces']} >= {'washer-space','dryer-space'}
  for i in quote[0]['items']:
   if i['type'] in ('washer-space','dryer-space'):assert i['priceStatus']=='excluded' and i['amount']==0
  tap(p,p.locator('#render-current-room'));dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
  assert stage.get_attribute('data-preview-quality')=='enhanced'
  actual=img.evaluate('e=>({w:e.naturalWidth,h:e.naturalHeight,src:e.src})')
  assert actual['w']>=880 and actual['h']>=560
  (OUT/'laundry-room.png').write_bytes(base64.b64decode(actual['src'].split(',',1)[1]))
  note=dlg.locator('.elka-image-presentation-status');note.wait_for(state='visible')
  scope='Washing machine and dryer shapes represent editable space allowances only, not supplied appliance models. Actual supply, services and installation require separate site and supplier review.'
  content=note.text_content();(OUT/'laundry-render-disclosure.txt').write_text(content or '')
  dlg.screenshot(path=str(OUT/'laundry-room-modal.png'))
  assert scope in content,(content,p.locator('html').get_attribute('lang'),q['kind'],[x['type'] for x in q['pieces']])
  assert note.evaluate('e=>e.getBoundingClientRect().height>0&&e.scrollHeight>0')
  dlg.screenshot(path=str(OUT/'laundry-room-modal.png'));p.keyboard.press('Escape')
  for typ in ['washer-space','dryer-space']:
   ident=next(x['id'] for x in q['pieces'] if x['type']==typ);p.locator('#piece-select').select_option(ident)
   tap(p,p.locator('#render-selected-detail'));img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
   assert stage.get_attribute('data-actual-view')=='detail' and stage.get_attribute('data-focus-id')==ident and stage.get_attribute('data-preview-quality')=='enhanced'
   (OUT/(typ+'-detail.png')).write_bytes(base64.b64decode(img.evaluate('e=>e.src').split(',',1)[1]))
   p.keyboard.press('Escape')
  assert c.save(p)==before and w.estimate_bom(p,q)==quote
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',ENGINE,WIDTH,'actual guided and enhanced full laundry, each actual appliance allowance detail, supply excluded, canonical price/BOM/history unchanged, no external',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
