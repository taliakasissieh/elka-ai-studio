"""Actual new two-sided open divider: measured room collision, configuration, group movement, quote/ZIP and reopen."""
import os,sys,pathlib,importlib.util,zipfile,csv,io,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent;DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('shelves',SRC/'shelf-elevations-artifact.py');s=importlib.util.module_from_spec(spec);spec.loader.exec_module(s);c=s.c;tap=c.tap
LANG=os.getenv('ELKA_LANG','en')
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 p.add_init_script("(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)}})()");p.reload(wait_until='domcontentloaded')
 if LANG=='ar':tap(p,p.locator('#lang'))
 tap(p,p.locator('[data-start=custom]').first);tap(p,p.locator('#view-plan'))
 panel=p.locator('#room-features');tap(p,panel.locator('summary'))
 for k,v in dict(type='door',wall='north',offset=2000,width=900,height=2100).items():
  f=p.locator('#feature-'+k)
  if k in ('type','wall'):f.select_option(str(v))
  else:f.fill(str(v))
 tap(p,p.locator('#feature-apply'));tap(p,p.locator('#room-columns summary'))
 for k,v in dict(x=3000,z=1800,w=400,d=400).items():p.locator('#column-'+k).fill(str(v))
 tap(p,p.locator('#column-apply'));base=c.save(p);assert not base['project']['pieces'] and len(base['project']['room']['features'])==len(base['project']['room']['columns'])==1
 tap(p,p.locator('#studio-library'));tap(p,p.locator('#catalog-configure-toggle'));tap(p,p.locator('#catalog [data-add=room-divider]'))
 p.locator('#library-config-rotation').select_option('90');p.locator('#library-config-finish').select_option('walnut')
 assert p.locator('#library-config-price').get_attribute('data-price-status')=='excluded'
 tap(p,p.locator('#library-config-use'))
 for x,z in [(2450,800),(3200,2000)]:
  c.point(p,x,z);assert p.locator('#status').get_attribute('data-error')=='true' and p.locator('#configured-placement-panel').is_visible() and c.save(p)==base
 c.point(p,1400,2000);first=c.save(p);divider=first['project']['pieces'][0]
 assert (divider['type'],divider['x'],divider['z'],divider['rotation'],divider['w'],divider['h'],divider['d'],divider['finish'])==('room-divider',1200,1200,90,1600,1800,400,'walnut')
 assert first['history']==base['history']+[base['project']]
 s.selected(p,divider['id']);assert p.locator('#interior-front').locator('option').count()==1 and p.locator('#interior-front').input_value()=='open'
 assert p.locator('#interior-drawers').get_attribute('readonly') is not None and p.locator('#interior-drawers').input_value()=='0'
 assert not p.locator('#inspect-selected').is_visible()
 p.locator('#interior-shelves').fill('4');tap(p,p.locator('#interior-apply'));four=c.save(p)
 detail=p.locator('#shelf-thickness-controls')
 if not detail.evaluate('e=>e.open'):tap(p,detail.locator('summary'))
 p.locator('#shelf-thickness-mm').select_option('25');tap(p,p.locator('#shelf-thickness-apply'));custom=c.save(p)
 assert custom['project']['pieces'][0]['shelfThicknessMm']==25 and custom['project']['pieces'][0]['interior']['shelves']==4 and custom['history']==four['history']+[four['project']]
 assert p.locator('[data-room-divider-excluded=true]').is_visible() and p.locator('#studio-estimate-link').get_attribute('data-incomplete')=='true'
 p.locator('#studio-budget').fill('7000');tap(p,p.locator('#studio-budget-apply'));custom=c.save(p)
 # Exact open access on both local Z sides: all actual frame/shelf faces
 # span full depth, no back or door panels, and no fictitious operation.
 assert p.evaluate("""async p=>{const m=await import('/model.mjs'),o=await import('/cabinet-operation.mjs'),d=p.pieces[0],r=m.roomDividerPlan(d),ip=m.interiorPlan(d),b=m.bom(p),q=m.estimate(p);return r.accessSides.join(',')==='local-positive-z,local-negative-z'&&r.shelfLevels===4&&r.shelfBoardThicknessMm===25&&ip.boxes.length===13&&ip.boxes.every(x=>x.d===400&&x.z===0)&&!o.cabinetOperationPlan(d).supported&&b.panels.length===13&&q.excludedItems[0].reason==='ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED'}""",custom['project'])
 s.pane(p,'design');tap(p,p.locator('#studio-library'))
 b=p.locator('#catalog-configure-toggle')
 if b.get_attribute('aria-pressed')=='true':tap(p,b)
 tap(p,p.locator('#catalog [data-add=chair]'));c.point(p,2650,1500);before=c.save(p);chair=before['project']['pieces'][1]
 # Actual plan group pick, then a measured column collision rejects both.
 gp=p.locator('#plan-group-controls');tap(p,gp.locator('summary'))
 clear=p.locator('#plan-group-clear-members')
 if clear.is_enabled():tap(p,clear)
 tap(p,p.locator('#plan-group-pick-toggle'));c.point(p,1400,2000);c.point(p,chair['x']+chair['w']/2,chair['z']+chair['d']/2)
 assert p.locator('#plan-group-pieces input:checked').count()==2
 p.locator('#plan-group-dx').fill('1800');p.locator('#plan-group-dz').fill('0');tap(p,p.locator('#plan-group-preview'))
 assert p.locator('.plan-group-ghost[data-valid=false]').count()==2 and p.locator('#plan-group-apply').is_disabled() and c.save(p)==before
 p.locator('#plan-group-dx').fill('200');tap(p,p.locator('#plan-group-preview'));assert p.locator('.plan-group-ghost[data-valid=true]').count()==2;tap(p,p.locator('#plan-group-apply'));after=c.save(p)
 assert after['project']['pieces']==[{**x,'x':x['x']+200} for x in before['project']['pieces']] and after['history']==before['history']+[before['project']]
 assert after['project']['room']==base['project']['room'] and after['budget']==7000 and p.locator('#plan-group-pieces input:checked').count()==0
 tap(p,p.locator('#undo'));assert c.save(p)['project']==before['project'];tap(p,p.locator('#redo'));assert c.save(p)==after
 p.locator('#plan').screenshot(path=str(c.OUT/'room-divider-measured-group.png'))
 more=p.locator('#workspace-more-tools')
 if more.locator('summary').is_visible() and not more.evaluate('e=>e.open'):tap(p,more.locator('summary'))
 with p.expect_download() as d:tap(p,p.locator('#export-technical'))
 with zipfile.ZipFile(d.value.path()) as z:
  assert json.loads(z.read('project.json'))['project']==after['project']
  rows=list(csv.DictReader(io.StringIO(z.read('room-divider-envelopes.csv').decode())))
  assert len(rows)==1 and rows[0]['access_sides']=='local-positive-z; local-negative-z' and rows[0]['shelf_board_thickness_mm']=='25' and rows[0]['shelf_levels_per_bay']=='4'
 p.reload(wait_until='domcontentloaded');tap(p,p.locator('#resume-project'));assert c.save(p)==after
 assert not errors and not external and not failed,(errors,external,failed)
 print('PASS',c.ENGINE,c.WIDTH,LANG,'actual divider rotated two-sided open, measured door/column collisions reject, 4 shelves/25mm unquoted, group collision and exact +200, UndoRedo/reopen, technical access sides')
 ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path='/tmp/chromium',args=['--disable-dev-shm-usage','--disable-gpu'])
  try:run(b,origin)
  finally:b.close()
