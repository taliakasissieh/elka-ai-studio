"""Actual user-entry measured room point is documentation only; enhanced pixels unchanged."""
import importlib.util,pathlib,sys,os,json,base64
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('walk',SRC/'walkthrough-artifact.py');w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w);c=w.c
spec=importlib.util.spec_from_file_location('utility',SRC/'room-utilities-artifact.py');u=importlib.util.module_from_spec(spec);spec.loader.exec_module(u)
WIDTH=w.WIDTH;ENGINE=w.ENGINE;OUT=w.OUT;tap=w.tap
def run(b,origin):
 ctx,p,errors,external,failed=c.context(b,origin)
 try:
  tap(p,p.locator('[data-start=kitchen]').first);base=c.save(p);q=base['project'];e=u.evaluate(p,q)
  def capture(label):
   tap(p,p.locator('#render-current-room'));dlg=p.locator('dialog.elka-image-presentation[open]');stage=dlg.locator('.elka-image-presentation-stage');img=dlg.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=90000)
   assert stage.get_attribute('data-preview-quality')=='enhanced'
   actual=img.evaluate('e=>({w:e.naturalWidth,h:e.naturalHeight,src:e.src})')
   assert actual['w']>=880 and actual['h']>=560
   (OUT/(label+'.png')).write_bytes(base64.b64decode(actual['src'].split(',',1)[1]));dlg.screenshot(path=str(OUT/(label+'-modal.png')))
   note=dlg.locator('.elka-image-presentation-status').text_content()
   (OUT/(label+'-notes.txt')).write_text(note or '')
   p.keyboard.press('Escape');return actual['src'],note
  before,_=capture('before-measured-utility')
  tap(p,p.locator('#view-plan'));u.fill(p,'water','north',1500,400);tap(p,p.locator('#utility-apply'))
  after=c.save(p);item=after['project']['room']['utilities'][0];assert item['offsetMm']==1500 and item['heightMm']==400
  assert u.evaluate(p,after['project'])==e
  u.marker(p,item['id'],[1500,0,400]);p.screenshot(path=str(OUT/'actual-measured-utility.png'))
  tap(p,p.locator('#view-3d'));after_img,note=capture('after-measured-utility')
  assert after_img==before,'Measured reference must not render installed equipment'
  assert c.save(p)==after
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',ENGINE,WIDTH,'actual enhanced same pixels before/after measured utility; exact 2D marker, geometry/estimate/BOM unchanged, no external',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
