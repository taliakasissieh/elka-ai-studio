"""Real UI test for editable worktops; no providers or external network."""
import importlib.util, json, os, pathlib, sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('interior_smoke',APP/'interior-smoke.py')
interior=importlib.util.module_from_spec(spec);spec.loader.exec_module(interior)
base=interior.base;base.APP=APP
click=interior.click

def select(page,ident):
    click(page,page.locator('#view-plan'))
    page.locator(f'#plan [data-piece="{ident}"]').first.press('Enter')
    page.locator('#select-panel [data-field=w]').wait_for(state='visible')

def review(page,p,ident):
    return page.evaluate("""async v=>{
      const m=await import('/model.mjs');const r=await import('/render.mjs');const piece=v.project.pieces.find(p=>p.id===v.id);
      const plan=m.worktopPlan(piece), bom=m.bom(v.project);
      const faces=r.geometry(v.project,null,.58).filter(f=>f.id===v.id&&f.part?.startsWith('worktop'));return {piece,plan,faces,body:m.interiorPlan(piece),quote:m.estimate(v.project),bom,errors:m.validate(v.project)};
    }""",{'project':p,'id':ident})

def set_worktop(page,material,thickness):
    page.locator('#worktop-material').select_option(material)
    page.locator('#worktop-thickness').select_option(str(thickness))
    assert page.locator('#worktop-apply').is_enabled()
    click(page,page.locator('#worktop-apply'))

def verify_worktop(result,material,thickness):
    p=result['piece'];plan=result['plan']
    assert not result['errors']
    assert plan['config']=={'material':material,'thicknessMm':thickness}
    assert all(box['h']==thickness and box['y']+thickness/2==p['h'] for box in plan['boxes'])
    panels=[x for x in result['bom']['panels'] if x['pieceId']==p['id'] and x['part']=='worktop']
    assert len(panels)==1,panels
    slab=panels[0]
    assert (slab['w'],slab['h'],slab['thickness'],slab['material'],slab['cutout'])==(p['w'],p['d'],thickness,material,plan['cutout'])
    assert {f['part'] for f in result['faces']}=={b['part'] for b in plan['boxes']}
    assert all(f['material']=={'quartz':2,'granite':8,'laminate':9}[material] for f in result['faces'])
    assert min(v[1] for f in result['faces'] for v in f['vs'])==p['h']-thickness
    assert max(v[1] for f in result['faces'] for v in f['vs'])==p['h']
    assert result['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
    assert not result['bom']['nativeImportVerified']
    assert result['quote']['provisional'] and result['quote']['currency']=='JOD'
    return result

def run(browser,origin):
    ctx,page,external,errors=base.fresh(browser,origin)
    try:
        click(page,page.locator('[data-start=kitchen]').first)
        page.locator('#catalog').wait_for(state='visible')
        initial=base.save(page)
        p=next(p for p in initial['project']['pieces'] if p['type']=='base')
        ident=p['id'];select(page,ident)
        page.locator('#worktop-controls').wait_for(state='visible')
        assert page.locator('#worktop-material').input_value()=='quartz'
        assert page.locator('#worktop-thickness').input_value()=='30'
        assert page.locator('#worktop-apply').is_disabled()
        default=verify_worktop(review(page,initial['project'],ident),'quartz',30)
        default_img=interior.render_hash(page,initial['project'])
        page.locator('#worktop-material').select_option('granite')
        page.locator('#worktop-thickness').select_option('40')
        assert base.save(page)==initial,'Draft mutated saved project'
        click(page,page.locator('#worktop-apply'))
        granite=base.save(page)
        g=verify_worktop(review(page,granite['project'],ident),'granite',40)
        assert granite['history'][-1]==initial['project']
        assert base.fingerprint(granite['project'])==base.fingerprint(initial['project'])
        assert g['piece']['worktop']=={'material':'granite','thicknessMm':40}
        for item in granite['project']['pieces']:
            if item['id']!=ident:assert item==next(x for x in initial['project']['pieces'] if x['id']==item['id'])
        assert g['quote']['total']==round(default['quote']['total']+33*p['w']*p['d']/1e6,2)
        assert all(b['y']+b['h']/2<=p['h']-40 for b in g['body']['boxes'])
        gimg=interior.render_hash(page,granite['project'])
        assert gimg['colors']>12 and gimg['hash']!=default_img['hash']
        select(page,ident);set_worktop(page,'laminate',20)
        laminate=base.save(page)
        l=verify_worktop(review(page,laminate['project'],ident),'laminate',20)
        assert l['quote']['total']==round(default['quote']['total']-43*p['w']*p['d']/1e6,2)
        assert l['piece']['h']==p['h'] and laminate['history'][-1]==granite['project']
        limg=interior.render_hash(page,laminate['project'])
        assert limg['colors']>12 and limg['hash'] not in {default_img['hash'],gimg['hash']}
        click(page,page.locator('#undo'));assert base.save(page)['project']==granite['project']
        click(page,page.locator('#redo'));assert base.save(page)['project']==laminate['project']
        # Sink geometry has four slab segments but one BOM envelope with cutout.
        sink=next(x for x in laminate['project']['pieces'] if x['type']=='sink')
        select(page,sink['id']);set_worktop(page,'granite',40)
        sink_saved=base.save(page);s=verify_worktop(review(page,sink_saved['project'],sink['id']),'granite',40)
        assert len(s['plan']['boxes'])==4 and s['plan']['cutout']=={'w':round(sink['w']*.60),'d':round(sink['d']*.54),'x':0,'z':0}
        assert sum(b['w']*b['d'] for b in s['plan']['boxes'])==sink['w']*sink['d']-s['plan']['cutout']['w']*s['plan']['cutout']['d']
        tall=next(x for x in sink_saved['project']['pieces'] if x['type']=='tall')
        select(page,tall['id']);assert page.locator('#worktop-controls').count()==0 or not page.locator('#worktop-controls').is_visible()
        # Untrusted direct edits must fail atomically too.
        count=page.evaluate("""async v=>{const m=await import('/model.mjs'),before=JSON.stringify(v.p);let n=0;
        for(const [id,worktop] of [[v.id,{thicknessMm:25}],[v.id,{material:'marble'}],[v.id,{price:0}],[v.tall,{material:'granite'}],[v.id,{thicknessMm:null}]]){
        try{m.applyEdit(v.p,{op:'update',id,patch:{worktop}})}catch{n++}if(JSON.stringify(v.p)!==before)throw Error('mutation')}
        return n}""",{'p':sink_saved['project'],'id':ident,'tall':tall['id']})
        assert count==5
        page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'))
        select(page,ident)
        assert page.locator('#worktop-material').input_value()=='laminate'
        assert page.locator('#worktop-thickness').input_value()=='20'
        assert base.save(page)==sink_saved
        click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
        assert page.locator('#worktop-material').input_value()=='laminate'
        assert any('\u0600'<=c<='\u06ff' for c in page.locator('#worktop-controls').inner_text())
        click(page,page.locator('#lang'))
        if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
        with page.expect_download() as event:click(page,page.locator('#export'))
        packet=json.loads(pathlib.Path(event.value.path()).read_text())
        assert packet['project']==sink_saved['project'] and packet['estimate']==s['quote'] and packet['bom']==s['bom']
        print('PASS worktop explicit draft/apply, granite40/laminate20 real render/price/body, sink cutout+one BOM envelope, invalid rollback, undo/redo, reload/export/AR')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

if __name__=='__main__':
    with base.server() as origin,sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        run(b,origin);b.close()
    print('PASS worktop workflow, zero API/external requests')
