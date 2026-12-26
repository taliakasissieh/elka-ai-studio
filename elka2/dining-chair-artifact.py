"""Actual packaged chair geometry/render and editable design regression; no live services."""
import importlib.util,os,pathlib,sys,base64,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('dining',SRC/'premium-dining-camera-artifact.py')
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
r=a.r;d=a.d;click=a.click;FALLBACK=a.FALLBACK;OUT=a.OUT
def run(b,origin):
 ctx,p,external,errors,console=r.context_page(b,origin,FALLBACK,False,True)
 quality='concept' if FALLBACK else 'enhanced'
 try:
  a.form(p,4500,4500,2700,'luxury');click(p,p.locator('#brief-generate'))
  fig,img=a.card(p,'service',not FALLBACK)
  a.store('formal-card',img.get_attribute('src'))
  click(p,p.locator('[data-preview-option]'));dlg,im,stage=a.ready(p,1400,900,not FALLBACK)
  a.store('formal-full',im.get_attribute('src'));a.check_label(dlg,not FALLBACK)
  if not FALLBACK:assert stage.get_attribute('data-table-styling')=='true' and stage.get_attribute('data-display-styling')=='true'
  click(p,dlg.get_by_role('button',name='Open editable design',exact=True));p.locator('#catalog').wait_for(state='visible')
  saved=r.base.save(p);q=saved['project'];state=d.state(p,q)
  assert len(q['pieces'])==10 and state['quote']['total']==4816.96
  for w,h,el in [(840,560,.47),(880,560,.24),(1400,900,.24)]:a.assert_focus(q,a.pose(p,q,w,h,el),6)
  chair=next(x for x in q['pieces'] if x['type']=='chair');ident=chair['id'];d.choose(p,ident)
  # The real geometry of this selected chair is exactly the same in full room and isolated detail.
  geo=p.evaluate("""async v=>{const r=await import('/render.mjs'),detail=r.detailGeometry(v.q,{focusId:v.id}),whole=r.geometry(v.q,null,detail.az,{styledFurniture:false}).filter(f=>f.id===v.id);return {same:JSON.stringify(detail.faces)===JSON.stringify(whole),parts:[...new Set(detail.faces.map(f=>f.part))],count:detail.faces.length,seatFaces:detail.faces.filter(f=>f.part==='chair-seat').length,backFaces:detail.faces.filter(f=>f.part==='chair-back').length}}""",{'q':q,'id':ident})
  assert geo['same'] and geo['count']>0 and 'chair-seat' in geo['parts'] and 'chair-back' in geo['parts'] and geo['seatFaces']>100 and geo['backFaces']>100,geo
  (OUT/'chair-geometry.json').write_text(json.dumps(geo,indent=2))
  click(p,p.locator('#render-selected-detail'));dlg,im,stage=d.ready(p,quality,ident);raw=im.get_attribute('src');dims=im.evaluate('e=>[e.naturalWidth,e.naturalHeight]')
  assert stage.get_attribute('data-dining-focus')=='false' and stage.get_attribute('data-table-styling')=='false'
  assert d.expected(p,q,ident,{},width=dims[0],height=dims[1])['dataURL']==raw
  a.store('chair-detail',raw)
  click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(p)==saved
  # Existing real dimensions and finish edit is a canonical transaction.
  p.locator('#select-panel [data-field=w]').fill('480');p.locator('#select-panel [data-field=finish]').select_option('walnut');click(p,p.locator('#apply-piece'))
  edited=r.base.save(p);newchair=next(x for x in edited['project']['pieces'] if x['id']==ident)
  assert newchair==dict(chair,w=480,finish='walnut')
  assert len(edited['history'])==len(saved['history'])+1 and edited['history'][-1]==q
  assert edited['project']['room']==q['room']
  assert [x for x in edited['project']['pieces'] if x['id']!=ident]==[x for x in q['pieces'] if x['id']!=ident]
  assert d.state(p,edited['project'])['quote']['total']==4827.76
  d.choose(p,ident);click(p,p.locator('#render-selected-detail'));dlg,im,stage=d.ready(p,quality,ident);changed=im.get_attribute('src')
  assert changed!=raw and d.expected(p,edited['project'],ident,{},width=dims[0],height=dims[1])['dataURL']==changed;a.store('chair-detail-edited',changed)
  click(p,dlg.get_by_role('button',name='Return to editable studio',exact=True));assert r.base.save(p)==edited
  click(p,p.locator('#undo'));assert r.base.save(p)['project']==q
  click(p,p.locator('#redo'));assert r.base.save(p)==edited
  click(p,p.locator('#lang'));assert p.locator('html').get_attribute('dir')=='rtl'
  d.choose(p,ident);click(p,p.locator('#render-selected-detail'));dlg=p.locator('dialog.elka-image-presentation[open]');dlg.locator('.elka-image-presentation-render').wait_for(state='visible',timeout=60000)
  assert dlg.get_attribute('dir')=='rtl' and dlg.locator('.elka-image-presentation-stage').get_attribute('data-focus-id')==ident
  click(p,dlg.get_by_role('button',name='العودة إلى الاستوديو القابل للتعديل',exact=True))
  assert r.base.save(p)==edited
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  p.reload(wait_until='domcontentloaded');click(p,p.locator('#resume-project'));assert r.base.save(p)==edited
  assert p.evaluate('window.__glContexts.every(c=>c.isContextLost())')
  print('PASS actual packaged dining chair '+quality+'; formal room/table staging, exact selected detail geometry/image, actual dimension/finish edit, quote/history, Arabic and reload',flush=True)
 finally:ctx.close();assert not errors and not external,(errors,external)
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage'])
  try:run(b,origin)
  finally:b.close()
