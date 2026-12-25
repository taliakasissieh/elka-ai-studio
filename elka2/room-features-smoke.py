"""Actual room opening editor and measured wall/quote/history regression."""
import importlib.util, os, pathlib, sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('interior_smoke',APP/'interior-smoke.py')
interior=importlib.util.module_from_spec(spec);spec.loader.exec_module(interior)
base=interior.base;base.APP=APP
click=interior.click
def edit(page,kind,wall,offset,width,sill,height):
    page.locator('#feature-type').select_option(kind)
    page.locator('#feature-wall').select_option(wall)
    for name,value in [('offset',offset),('width',width),('height',height)]+([('sill',sill)] if kind=='window' else []):
        page.locator('#feature-'+name).fill(str(value))
    click(page,page.locator('#feature-apply'))
def review(page,p):
    return page.evaluate("""async p=>{const m=await import('/model.mjs'),r=await import('/room-features.mjs'),g=await import('/render.mjs');return {faces:g.geometry(p,null,.58,{fullWalls:true}).filter(f=>f.part?.startsWith('room-wall-')),quote:m.estimate(p),errors:m.validate(p),segments:Object.fromEntries(r.WALLS.map(w=>[w,r.wallSegments(p.room,w)]))}}""",p)
def run(browser,origin):
    ctx,page,external,errors=base.fresh(browser,origin)
    try:
        click(page,page.locator('[data-start=kitchen]').first)
        page.locator('#catalog').wait_for(state='visible')
        initial=base.save(page)
        click(page,page.locator('#room-features summary'))
        edit(page,'door','south',100,900,0,2100)
        door=base.save(page)
        assert door['history'][-1]==initial['project']
        assert len(door['project']['room']['features'])==1
        f=door['project']['room']['features'][0]
        assert f=={'id':f['id'],'type':'door','wall':'south','offsetMm':100,'widthMm':900,'sillMm':0,'heightMm':2100}
        edit(page,'window','east',1200,1200,1100,1200)
        glazed=base.save(page)
        assert len(glazed['project']['room']['features'])==2 and glazed['history'][-1]==door['project']
        assert glazed['project']['pieces']==initial['project']['pieces']
        r=review(page,glazed['project'])
        assert not r['errors'] and r['quote']==review(page,initial['project'])['quote']
        for wall,span in [('south',5000),('east',4000)]:
            f=next(f for f in glazed['project']['room']['features'] if f['wall']==wall)
            assert sum(s['widthMm']*s['heightMm'] for s in r['segments'][wall])==span*2700-f['widthMm']*f['heightMm']
            faces=[a for a in r['faces'] if a['part']=='room-wall-'+wall]
            assert len(faces)==6*len(r['segments'][wall]),'Actual wall mesh is not segmented'
            for face in faces:
                along=[v[0 if wall=='south' else 2] for v in face['vs']]
                yy=[v[1] for v in face['vs']]
                assert not (min(along)<f['offsetMm']+f['widthMm'] and max(along)>f['offsetMm'] and min(yy)<f['sillMm']+f['heightMm'] and max(yy)>f['sillMm']),'Face crosses measured aperture'
        click(page,page.locator('#view-plan'))
        assert page.locator('#plan [data-opening]').count()==2
        for f in glazed['project']['room']['features']:
            line=page.locator(f'#plan [data-opening="{f["id"]}"] line').first
            n=lambda key:int(line.get_attribute(key))
            if f['wall']=='south':assert (n('x1'),n('x2'),n('y1'),n('y2'))==(100,1000,4000,4000)
            else:assert (n('x1'),n('x2'),n('y1'),n('y2'))==(5000,5000,1200,2400)
        a=interior.render_hash(page,initial['project'])
        b=interior.render_hash(page,glazed['project'])
        assert a['hash']!=b['hash'] and b['colors']>12
        edit(page,'door','north',0,900,0,2100)
        assert 'blocks' in page.locator('#status').inner_text().lower()
        assert base.save(page)==glazed
        edit(page,'window','east',3600,1200,1100,1200)
        assert base.save(page)==glazed
        click(page,page.locator('#undo'));assert base.save(page)['project']==door['project']
        click(page,page.locator('#redo'));assert base.save(page)['project']==glazed['project']
        page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'))
        assert base.save(page)==glazed
        click(page,page.locator('#view-plan'));assert page.locator('#plan [data-opening]').count()==2
        click(page,page.locator('#room-features summary'))
        f=glazed['project']['room']['features'][1]
        click(page,page.get_by_role('button',name='Edit '+f['id'],exact=True))
        page.locator('#feature-width').fill('1000')
        click(page,page.locator('#feature-apply'))
        revised=base.save(page)
        assert next(a for a in revised['project']['room']['features'] if a['id']==f['id'])['widthMm']==1000
        click(page,page.get_by_role('button',name='Remove '+f['id'],exact=True))
        removed=base.save(page);assert removed['project']['room']['features']==door['project']['room']['features']
        click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
        assert any('\u0600'<=c<='\u06ff' for c in page.locator('#room-features').inner_text())
        print('PASS measured door/window, exact wall segment and plan, price unchanged, blocked/out-of-wall rollback, undo/redo/reopen/edit/remove/AR')
    finally:
        ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
    with base.server() as origin,sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        run(b,origin);b.close()
    print('PASS room feature workflow, zero API/external requests')
