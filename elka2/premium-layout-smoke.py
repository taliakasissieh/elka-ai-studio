"""Actual design-first browser journey with richer furniture and 3D handoff."""
import importlib.util, os, pathlib, sys, json, base64
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('interior',APP/'interior-smoke.py')
i=importlib.util.module_from_spec(spec);spec.loader.exec_module(i)
base=i.base;base.APP=APP;click=i.click
OUT=pathlib.Path(os.getenv('ELKA_QA_IMAGES','/tmp/elka-after'));OUT.mkdir(exist_ok=True)
fixtures=[
 ('living',{'w':5000,'d':4200,'h':2700},'sectional'),
 ('bedroom',{'w':5000,'d':4000,'h':2700},'vanity'),
 ('kitchen',{'w':5000,'d':4000,'h':2700},'fridge'),
 ('dining',{'w':4500,'d':4500,'h':2700},'display'),
 ('entryway',{'w':3500,'d':2500,'h':2700},'console')
]
def run(browser,origin,kind,room,wanted):
 ctx,page,external,errors=base.fresh(browser,origin)
 try:
  base.fill_brief(page,kind,room,'luxury',10000)
  page.locator('.brief-card').first.wait_for(state='visible')
  cards=page.locator('.brief-card')
  expected=page.evaluate("""async v=>{const m=await import('/planner.mjs');return m.planOptions(v)}""",{'kind':kind,**room,'style':'luxury','budget':10000})
  assert len(expected)==3 and cards.count()==1 and page.locator('[data-select-option]').count()==3,[(x['id'],[p['type'] for p in x['project']['pieces']]) for x in expected]
  assert len(set(base.fingerprint(o['project']) for o in expected))==3
  found=next((o for o in expected if any(p['type']==wanted for p in o['project']['pieces'])),None)
  assert found is not None,(kind,wanted)
  # Each card is derived from actual project, distinct plan and exact estimate.
  for o in expected:
   assert page.locator(f'[data-select-option="{o["id"]}"]').count()==1
   r=page.evaluate("""async p=>{const m=await import('/model.mjs');return {errors:m.validate(p),estimate:m.estimate(p),bom:m.bom(p)}}""",o['project'])
   assert not r['errors'] and r['estimate']==o['estimate']
   assert r['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
  base.select_brief_option(page,found['id'])
  click(page,page.locator(f'[data-preview-option="{found["id"]}"]'))
  dialog=page.locator('dialog.elka-image-presentation[open]')
  img=dialog.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=60000)
  data=img.get_attribute('src');assert data.startswith('data:image/png;base64,')
  stage=dialog.locator('.elka-image-presentation-stage')
  print(kind,found['id'],len(found['project']['pieces']),stage.get_attribute('data-preview-quality'),flush=True)
  expected_image=page.evaluate("""async p=>{const m=await import('/preview.mjs');return (await m.renderDesignPreview(p,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:true})).dataURL}""",found['project'])
  assert data==expected_image,'Presented image differs from editable model render'
  (OUT/(kind+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
  if stage.get_attribute('data-preview-quality')=='enhanced':
   assert 'staging only' in dialog.inner_text().lower()
   style=dialog.locator('.elka-styling-toggle input')
   assert style.is_checked()
   click(page,style)
   page.wait_for_function("document.querySelector('dialog.elka-image-presentation[open] .elka-image-presentation-stage')?.dataset.styled==='false' && document.querySelector('dialog.elka-image-presentation[open] .elka-image-presentation-stage')?.getAttribute('aria-busy')==='false'",timeout=60000)
   img.wait_for(state='visible',timeout=60000)
   pure=img.get_attribute('src')
   pure_expected=page.evaluate("""async p=>{const m=await import('/preview.mjs');return (await m.renderDesignPreview(p,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:false})).dataURL}""",found['project'])
   assert pure==pure_expected and pure!=data,'Styling toggle did not reveal exact pure model'
   (OUT/(kind+'-pure.png')).write_bytes(base64.b64decode(pure.split(',')[1]))
  click(page,dialog.get_by_role('button',name='Open editable design',exact=True))
  page.locator('#catalog').wait_for(state='visible')
  saved=base.save(page)
  assert saved['project']['pieces']==found['project']['pieces'] and saved['project']['room']==found['project']['room']
  piece=next(p for p in saved['project']['pieces'] if p['type']==('oven-tower' if wanted=='fridge' and any(x['type']=='oven-tower' for x in saved['project']['pieces']) else ('base' if wanted=='fridge' else wanted)))
  click(page,page.locator('#view-plan'))
  page.locator(f'#plan [data-piece="{piece["id"]}"]').first.press('Enter')
  f=page.locator('#select-panel [data-field=finish]')
  f.select_option('oak' if piece['finish']!='oak' else 'walnut')
  click(page,page.locator('#apply-piece'))
  edited=base.save(page)
  assert edited['history'][-1]==saved['project']
  assert base.fingerprint(edited['project'])==base.fingerprint(saved['project'])
  assert next(x for x in edited['project']['pieces'] if x['id']==piece['id'])['finish']!=piece['finish']
  assert i.render_hash(page,edited['project'])['hash']!=i.render_hash(page,saved['project'])['hash']
  click(page,page.locator('#undo'));assert base.save(page)['project']==saved['project']
  click(page,page.locator('#redo'));assert base.save(page)['project']==edited['project']
  page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'));assert base.save(page)==edited
  print('PASS',kind,'actual rendered/edited',wanted,flush=True)
 finally:
  ctx.close();assert not external,external;assert not errors,errors

if __name__=='__main__':
 with base.server() as origin,sync_playwright() as p:
  b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
  for kind,room,wanted in fixtures:
   if len(sys.argv)<3 or kind in sys.argv[2:]: run(b,origin,kind,room,wanted)
  b.close()
 print('PASS selected premium layouts; zero external or AI requests')
