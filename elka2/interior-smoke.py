"""ELKA 2.0 editable cabinet interiors: actual geometry, price/BOM and history."""
import importlib.util,json,os,pathlib,sys,hashlib
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/elka2-repo/elka2').resolve()
spec=importlib.util.spec_from_file_location('guided_smoke',APP/'guided-smoke.py')
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base);base.APP=APP

def click(page,locator):
    if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches"):locator.tap()
    else:locator.click()

def select_piece(page,ident):
    click(page,page.locator('#view-plan'))
    page.locator(f'#plan [data-piece="{ident}"]').first.press('Enter')
    page.locator('#interior-controls').wait_for(state='visible')

def set_config(page,front,shelves,drawers,hanging):
    page.locator('#interior-front').select_option(front)
    for field,n in [('shelves',shelves),('drawers',drawers)]:
        q=page.locator('#interior-'+field);q.fill(str(n));q.press('Tab')
    page.locator('#interior-hanging').select_option(hanging)
    q=page.locator('#interior-apply')
    assert q.is_enabled(),'Interior apply unexpectedly disabled after editing'
    click(page,q)

def model_review(page,project,ident):
    return page.evaluate("""async v=>{
      const m=await import('/model.mjs');const r=await import('/render.mjs');
      const p=v.project,piece=p.pieces.find(x=>x.id===v.id);
      const clean=r.geometry(p,null,.58),inside=r.geometry(p,null,.58,{inspectId:v.id});
      const summarize=faces=>faces.filter(x=>x.id===v.id).map(x=>({part:x.part??null,material:x.material,vs:x.vs}));
      return {errors:m.validate(p),quote:m.estimate(p),bom:m.bom(p),piece,plan:typeof m.interiorPlan==='function'?m.interiorPlan(piece):null,clean:summarize(clean),inside:summarize(inside)};
    }""",{'project':project,'id':ident})

def render_hash(page,project,inspect_id=None):
    return page.evaluate("""async v=>{
      const {renderDesignPreview}=await import('/preview.mjs');
      const opts={width:480,height:320,view:'perspective'};if(v.inspectId)opts.inspectId=v.inspectId;
      const r=await renderDesignPreview(v.project,opts);
      const im=new Image();im.src=r.dataURL;await im.decode();
      const c=document.createElement('canvas');c.width=100;c.height=66;const x=c.getContext('2d');x.drawImage(im,0,0,100,66);
      const px=x.getImageData(0,0,100,66).data,colors=new Set();let h=2166136261;
      for(let i=0;i<px.length;i++){h^=px[i];h=Math.imul(h,16777619);if(i%4===0)colors.add([px[i]>>3,px[i+1]>>3,px[i+2]>>3].join(','))}
      return {hash:h>>>0,colors:colors.size,quality:r.quality};
    }""",{'project':project,'inspectId':inspect_id})

def validate_review(result,expected):
    assert not result['errors'],result['errors']
    assert result['piece']['interior']==expected,result['piece']
    assert result['quote']['provisional'] and result['quote']['currency']=='JOD' and result['quote']['total']>0
    assert result['bom']['status']=='PRELIMINARY_NOT_FOR_PRODUCTION'
    assert result['bom']['nativeImportVerified'] is False
    assert result['plan'] is not None,'No authoritative interior plan exported'
    assert not result['plan'].get('issues',[]),result['plan']
    ident=result['piece']['id'];panels=[x for x in result['bom']['panels'] if x['pieceId']==ident]
    assert set(x['part'] for x in panels)==set(b['part'] for b in result['plan']['boxes'] if b['material']!='drawer')
    assert any(i['id']==ident and i['code']=='HANGING_HARDWARE_TEMPLATE_REQUIRED' for i in result['bom']['issues'])
    return result

def scenario(browser,origin):
    ctx,page,external,errors=base.fresh(browser,origin)
    try:
        click(page,page.locator('[data-start=wardrobe]').first)
        page.locator('#catalog').wait_for(state='visible')
        initial=base.save(page)
        piece=next(p for p in initial['project']['pieces'] if p['type']=='wardrobe')
        ident=piece['id']
        select_piece(page,ident)
        # Suggested storage presets populate a draft only; final Apply is explicit.
        click(page,page.locator('[data-interior-preset=mixed]'))
        assert page.locator('#interior-shelves').input_value()=='2'
        assert page.locator('#interior-drawers').input_value()=='2'
        assert page.locator('#interior-hanging').input_value()=='short'
        assert 'draft only' in page.locator('.interior-status').inner_text().lower()
        assert base.save(page)==initial,'Draft preset committed before Apply'
        click(page,page.locator('[data-interior-preset=long]'))
        assert page.locator('#interior-shelves').input_value()=='1'
        assert page.locator('#interior-drawers').input_value()=='0'
        assert page.locator('#interior-hanging').input_value()=='long'
        assert base.save(page)==initial,'Long hanging preset committed before Apply'
        set_config(page,'open',2,0,'long')
        opened=base.save(page)
        cfg={'front':'open','shelves':2,'drawers':0,'hanging':'long','panelMm':18}
        data=validate_review(model_review(page,opened['project'],ident),cfg)
        assert len(opened['history'])==len(initial['history'])+1
        assert opened['history'][-1]==initial['project']
        assert base.fingerprint(opened['project'])==base.fingerprint(initial['project']),'Interior edit changed exterior geometry'
        parts={f['part'] for f in data['clean'] if f['part']}
        assert any('shelf' in p for p in parts),parts
        assert any('rail' in p for p in parts),parts
        assert not any(p.startswith('door-') or p.startswith('drawer-front-') for p in parts),parts
        assert len(data['plan']['rails'])==1,data['plan']
        initial_price=model_review(page,initial['project'],ident)['quote']['total']
        opened_price=data['quote']['total']
        assert opened_price==round(initial_price-25*piece['w']*piece['h']/1e6,2),'Interior open-front estimate mismatch'
        open_render=render_hash(page,opened['project'])
        assert open_render['colors']>12,open_render
        select_piece(page,ident);set_config(page,'glass',2,0,'long')
        glazed=base.save(page)
        cfg_glass={**cfg,'front':'glass'}
        data_glass=validate_review(model_review(page,glazed['project'],ident),cfg_glass)
        assert glazed['history'][-1]==opened['project']
        assert data_glass['quote']['total']==round(initial_price+45*piece['w']*piece['h']/1e6,2)
        assert any(i['id']==ident and i['code']=='GLASS_TEMPLATE_REQUIRED' for i in data_glass['bom']['issues'])
        door_parts={f['part'] for f in data_glass['clean'] if f['part'] and f['part'].startswith('door-')}
        assert door_parts, data_glass['clean']
        assert any(f['material']==5 for f in data_glass['clean'] if f['part'] in door_parts),'Glass material not transparent-class'
        assert not any(f['part'] in door_parts for f in data_glass['inside'])
        assert any(f['material']==6 for f in data_glass['inside'] if 'rail' in (f['part'] or '')),'Metal hanging rail not rendered'
        glass_render=render_hash(page,glazed['project'])
        glass_inspect=render_hash(page,glazed['project'],ident)
        assert glass_render['hash']!=open_render['hash'],'Front type did not change actual render'
        assert glass_inspect['hash']!=glass_render['hash'],'Inspect option did not change actual render'
        # Real inspection UI acts on native editable viewport, never history or project.
        click(page,page.locator('#view-3d'));page.locator('#viewport').wait_for(state='visible')
        page.wait_for_timeout(250);before=hashlib.sha256(page.locator('#viewport').screenshot()).hexdigest()
        click(page,page.locator('#inspect-selected'))
        assert page.locator('#inspect-selected').get_attribute('aria-pressed')=='true'
        assert page.locator('#interior-inspect').get_attribute('aria-pressed')=='true'
        page.wait_for_timeout(250);after=hashlib.sha256(page.locator('#viewport').screenshot()).hexdigest()
        assert before!=after,'Inside inspection failed to change visible geometry'
        assert base.save(page)==glazed,'Inspection mutated saved model/history/quote'
        # Actual studio Presentation must carry the active inside-inspection ID
        # into its enhanced room render without committing a design edit.
        click(page,page.locator('#presentation'))
        dialog=page.locator('dialog.elka-image-presentation[open]')
        img=dialog.locator('.elka-image-presentation-render');img.wait_for(state='visible')
        expected=page.evaluate("""async v=>{const {renderDesignPreview}=await import('/preview.mjs');return (await renderDesignPreview(v.project,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,inspectId:v.id})).dataURL}""",{'project':glazed['project'],'id':ident})
        assert img.get_attribute('src')==expected,'Presentation omitted active inside inspection'
        click(page,dialog.get_by_role('button',name='Return to editable studio',exact=True))
        assert base.save(page)==glazed,'Presentation changed saved history/model'
        assert page.locator('#interior-inspect').get_attribute('aria-pressed')=='true'
        click(page,page.locator('#interior-inspect'))
        assert page.locator('#interior-inspect').get_attribute('aria-pressed')=='false'
        assert page.locator('#inspect-selected').get_attribute('aria-pressed')=='false'
        # Rejected infeasible hanging/shelf/drawer configuration preserves last accepted state.
        select_piece(page,ident)
        for field,n in [('shelves',12),('drawers',6)]:
            q=page.locator('#interior-'+field);q.fill(str(n));q.press('Tab')
        q=page.locator('#interior-apply')
        if q.is_enabled():click(page,q)
        rejected=base.save(page);assert rejected==glazed,'Invalid interior changed project or history'
        # Actual undo/redo and reload preserve full interior config and exact estimate.
        click(page,page.locator('#undo'));assert base.save(page)['project']==opened['project']
        click(page,page.locator('#redo'));assert base.save(page)['project']==glazed['project']
        page.reload(wait_until='domcontentloaded');click(page,page.locator('#resume-project'))
        select_piece(page,ident)
        assert page.locator('#interior-front').input_value()=='glass'
        assert page.locator('#interior-shelves').input_value()=='2'
        assert page.locator('#interior-drawers').input_value()=='0'
        assert page.locator('#interior-hanging').input_value()=='long'
        assert base.save(page)==glazed
        click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='rtl'
        assert page.locator('#interior-hanging').input_value()=='long'
        assert any('\u0600'<=ch<='\u06ff' for ch in page.locator('#interior-controls').inner_text())
        click(page,page.locator('#lang'));assert page.locator('html').get_attribute('dir')=='ltr'
        # Export exact project, provisional quote and BOM: no production-ready claim.
        if page.locator('#workspace-more-tools summary').is_visible() and not page.locator('#workspace-more-tools').evaluate('e=>e.open'):page.locator('#workspace-more-tools summary').click()
        with page.expect_download() as event:click(page,page.locator('#export'))
        download=event.value;packet=json.loads(pathlib.Path(download.path()).read_text())
        assert packet['project']==glazed['project'] and packet['estimate']==data_glass['quote'] and packet['bom']==data_glass['bom']
        assert packet['manufacturingStatus']=='PRELIMINARY_NOT_FOR_PRODUCTION'
        print('PASS editable wardrobe interior long hanging, two shelves/no drawers, open/glass, actual inside render, price/BOM/export, invalid rollback, undo/redo, save/reopen, EN/AR')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def main():
    with base.server() as origin,sync_playwright() as p:
        b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        scenario(b,origin);b.close()
    print('PASS interior workflow, zero API/external requests')
if __name__=='__main__':main()
