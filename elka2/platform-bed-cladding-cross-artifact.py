"""Actual headboardless platform bed + measured wall cladding, collisions, group and technical envelopes."""
import os,sys,pathlib,importlib.util,zipfile,csv,io,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'));tap(p,p.locator('#room-features summary'))
 for k,v in dict(type='door',wall='north',offset=3000,width=900,height=2100).items():
  f=p.locator('#feature-'+k)
  if k in ('type','wall'):f.select_option(str(v))
  else:f.fill(str(v))
 tap(p,p.locator('#feature-apply'));tap(p,p.locator('#room-columns summary'))
 for k,v in dict(x=3000,z=2300,w=400,d=400).items():p.locator('#column-'+k).fill(str(v))
 tap(p,p.locator('#column-apply'));base=c.save(p);assert len(base['project']['room']['columns'])==len(base['project']['room']['features'])==1
 def configure(t,fields):
  tap(p,p.locator('#studio-library'));b=p.locator('#catalog-configure-toggle')
  if b.get_attribute('aria-pressed')!='true':tap(p,b)
  tap(p,p.locator('#catalog [data-add='+t+']'))
  for k,v in fields.items():
   f=p.locator('#library-config-'+k)
   if k in ('finish','rotation'):f.select_option(str(v))
   else:f.fill(str(v))
  assert p.locator('#library-config-price').get_attribute('data-price-status')=='excluded';tap(p,p.locator('#library-config-use'))
 configure('wall-cladding',dict(w=2200,h=2400,finish='walnut'));c.point(p,250,50);clad=c.save(p);cladding=clad['project']['pieces'][0];assert (cladding['x'],cladding['z'],cladding['w'],cladding['d'])==(0,0,2200,40)
 configure('platform-bed',dict(w=2000,d=2100,h=550,finish='sand'))
 # Full conservative bed footprint must not overlap the thin cladding, the
 # measured door reserve, or the fixed column, even if decorative mesh differs.
 for x,z in [(1100,1050),(4200,1050),(3400,3050)]:
  c.point(p,x,z);assert p.locator('#status').get_attribute('data-error')=='true' and p.locator('#configured-placement-panel').is_visible() and c.save(p)==clad
 c.point(p,1100,1100);placed=c.save(p);bed=placed['project']['pieces'][1]
 assert (bed['type'],bed['x'],bed['z'],bed['w'],bed['d'],bed['h'],bed['finish'])==('platform-bed',100,50,2000,2100,550,'sand')
 assert placed['history']==clad['history']+[clad['project']]
 s.selected(p,bed['id']);assert not p.locator('#interior-controls').is_visible()
 p.locator('#upholstery-profile').select_option('linen-ivory');tap(p,p.locator('#upholstery-profile-apply'));fabric=c.save(p);assert fabric['project']['pieces'][1]['upholsteryProfile']=='linen-ivory'
 p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'));before=c.save(p)
 assert p.locator('[data-platform-bed-excluded=true]').is_visible() and p.locator('[data-cladding-excluded=true]').is_visible() and p.locator('#studio-estimate-link').get_attribute('data-incomplete')=='true'
 assert p.evaluate("""async p=>{const m=await import('/model.mjs'),bed=p.pieces[1],plan=m.platformBedPlan(bed),b=m.bom(p);return !plan.headboard&&plan.boxes.length===6&&plan.baseHeightMm===310&&plan.mattressHeightMm===200&&plan.mattressWidthMm===1900&&plan.mattressDepthMm===2000&&b.panels.every(x=>x.pieceId!==bed.id)&&m.estimate(p).excludedItems.map(x=>x.reason).includes('PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED')}""",before['project'])
 s.pane(p,'design');box=p.locator('#plan-align-controls')
 if not box.evaluate('e=>e.open'):tap(p,box.locator('summary'))
 p.locator('#plan-align-wall').select_option('north');p.locator('#plan-align-gap').fill('0');tap(p,p.locator('#plan-align-preview'));assert p.locator('.plan-align-ghost[data-valid=false]').count()==1 and p.locator('#plan-align-apply').is_disabled() and c.save(p)==before
 p.locator('#plan-align-gap').fill('40');tap(p,p.locator('#plan-align-preview'));assert p.locator('.plan-align-ghost[data-valid=true]').count()==1;tap(p,p.locator('#plan-align-apply'));aligned=c.save(p)
 assert aligned['project']['pieces'][1]['z']==40 and aligned['history']==before['history']+[before['project']]
 # Group selection checkbox is an explicit accessible fallback for thin
 # cladding; invalid movement detaches it, valid same-wall shift atomic.
 gp=p.locator('#plan-group-controls')
 if not gp.evaluate('e=>e.open'):tap(p,gp.locator('summary'))
 for i in (cladding['id'],bed['id']):
  el=p.locator('#plan-group-pieces input[data-piece-id="'+i+'"]')
  if not el.is_checked():tap(p,el)
 assert p.locator('#plan-group-pieces input:checked').count()==2
 p.locator('#plan-group-dz').fill('100');tap(p,p.locator('#plan-group-preview'));assert p.locator('.plan-group-ghost[data-valid=false]').count()==2 and p.locator('#plan-group-apply').is_disabled() and c.save(p)==aligned
 p.locator('#plan-group-dz').fill('0');p.locator('#plan-group-dx').fill('100');tap(p,p.locator('#plan-group-preview'));assert p.locator('.plan-group-ghost[data-valid=true]').count()==2;tap(p,p.locator('#plan-group-apply'));after=c.save(p)
 assert after['project']['pieces']==[{**x,'x':x['x']+100} for x in aligned['project']['pieces']] and after['history']==aligned['history']+[aligned['project']]
 assert after['budget']==7000 and after['project']['room']==base['project']['room']
 tap(p,p.locator('#undo'));assert c.save(p)['project']==aligned['project'];tap(p,p.locator('#redo'));assert c.save(p)==after
 p.locator('#plan').screenshot(path=str(c.OUT/'headboardless-cladding-plan.png'))
 more=p.locator('#workspace-more-tools')
 if more.locator('summary').is_visible() and not more.evaluate('e=>e.open'):tap(p,more.locator('summary'))
 with p.expect_download() as d:tap(p,p.locator('#export-technical'))
 with zipfile.ZipFile(d.value.path()) as z:
  assert json.loads(z.read('project.json'))['project']==after['project']
  rows=list(csv.DictReader(io.StringIO(z.read('platform-bed-assembly-envelopes.csv').decode())))
  assert len(rows)==6 and not any('headboard' in r['part'] for r in rows)
  base_row=next(r for r in rows if r['part']=='platform-base');mattress=next(r for r in rows if r['part']=='platform-mattress')
  assert [base_row[k] for k in ('envelope_width_mm','envelope_height_mm','envelope_depth_mm')]==['2000','310','2100']
  assert [mattress[k] for k in ('envelope_width_mm','envelope_height_mm','envelope_depth_mm')]==['1900','200','2000']
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==after
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual headboardless bed+fluted cladding, three conservative measured collisions, exact 40mm alignment, upholstery unquoted, group detach rejected/same-wall shift, technical six envelopes no headboard, UndoRedo/reopen')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
