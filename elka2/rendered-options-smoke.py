"""ELKA 2.0: rendered measured furniture alternatives and exact model handoff."""
import importlib.util,json,os,pathlib,sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/elka2-repo/elka2').resolve()
base_path=APP/'guided-smoke.py'
spec=importlib.util.spec_from_file_location('guided_smoke',base_path)
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
base.APP=APP

ROOMS={
    'kitchen':{'w':5000,'d':4000,'h':2700},
    'wardrobe':{'w':4000,'d':3300,'h':2800},
    'bedroom':{'w':5000,'d':4000,'h':2700},
    'living':{'w':5000,'d':4500,'h':2700},
    'dining':{'w':5000,'d':4500,'h':2700},
    'office':{'w':5000,'d':4000,'h':2700},
    'dressing':{'w':4000,'d':3300,'h':2800},
    'entryway':{'w':3500,'d':2500,'h':2700},
}
# Exact API/card image selectors configured when renderer integration lands.
PREVIEW_SELECTOR='.brief-render[data-preview-state=ready] .brief-render-image'
EXPECTED_QUALITY=os.getenv('ELKA_EXPECT_QUALITY','enhanced')
# Test actual desktop and iPad touch policy rather than emulate desktop touch.
os.environ.setdefault('ELKA_TOUCH','1' if os.getenv('ELKA_BROWSER')=='webkit' else '0')
def expected_thumb_quality(page):
    quick=page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches || matchMedia('(any-pointer:coarse)').matches || innerWidth<=900 || (Number(navigator.deviceMemory)>0 && Number(navigator.deviceMemory)<4)")
    return 'concept' if quick else EXPECTED_QUALITY

def image_stats(page,locator):
    locator.wait_for(state='visible')
    page.wait_for_function("(el)=>el.complete&&el.naturalWidth>0",arg=locator.element_handle())
    return locator.evaluate("""img=>{
      const canvas=document.createElement('canvas');canvas.width=80;canvas.height=50;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,80,50);
      const pixels=ctx.getImageData(0,0,80,50).data,colors=new Set();let opaque=0,hash=2166136261;
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+3]>16)opaque++;
        colors.add([pixels[i]>>3,pixels[i+1]>>3,pixels[i+2]>>3].join(','));
        for(let j=0;j<4;j++){hash^=pixels[i+j];hash=Math.imul(hash,16777619)}
      }
      return {url:img.getAttribute('src'),width:img.naturalWidth,height:img.naturalHeight,colors:colors.size,opaque,hash:hash>>>0}
    }""")

def expected_options(page,kind,room,style='warm',budget=3000):
    base.fill_brief(page,kind,room,style,budget)
    expected=page.evaluate("""async b=>{const m=await import('/planner.mjs');return m.planOptions(b)}""",{'kind':kind,**room,'style':style,'budget':budget})
    assert expected,kind
    page.wait_for_function("(n)=>document.querySelectorAll('[data-select-option]').length===n",arg=len(expected))
    assert len(set(base.fingerprint(o['project']) for o in expected))==len(expected)
    return expected

def preview_hash_for_project(page,project,width,height,az=None,el=None,perspective=None,view='room',quality='thumbnail'):
    return page.evaluate("""async v=>{
      const {renderDesignPreview}=await import('/preview.mjs');
      const opts={width:v.width,height:v.height,view:v.view};if(v.quality!==null)opts.quality=v.quality;if(v.az!==null)opts.az=v.az;if(v.el!==null)opts.el=v.el;if(v.perspective!==null)opts.perspective=v.perspective;
      const result=await renderDesignPreview(v.project,opts),url=result.dataURL;
      const img=new Image();img.src=url;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=80;canvas.height=50;
      const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,80,50);
      const pixels=ctx.getImageData(0,0,80,50).data;let hash=2166136261;
      for(let i=0;i<pixels.length;i++){hash^=pixels[i];hash=Math.imul(hash,16777619)}
      return {url,hash:hash>>>0,quality:result.quality};
    }""",{'project':project,'width':width,'height':height,'az':az,'el':el,'perspective':perspective,'view':view,'quality':quality})

def dialog_preview(page,project,change_angles=False):
    dialog=page.locator('dialog.elka-image-presentation[open]')
    dialog.wait_for(state='visible')
    img=dialog.locator('.elka-image-presentation-render')
    first=image_stats(page,img)
    assert first['width']==1400 and first['height']==900
    result=preview_hash_for_project(page,project,1400,900,.58,.24,True,'room',None);assert result['hash']==first['hash'] and result['quality']==EXPECTED_QUALITY
    stage=dialog.locator('.elka-image-presentation-stage');assert stage.get_attribute('data-preview-quality')==EXPECTED_QUALITY
    assert stage.get_attribute('data-actual-view')==('room' if EXPECTED_QUALITY=='enhanced' else 'perspective')
    assert 'not a photograph' in dialog.inner_text().lower()
    if change_angles:
        dialog.get_by_role('button',name='Full model',exact=True).click()
        full=image_stats(page,img)
        assert full['hash']!=first['hash']
        assert preview_hash_for_project(page,project,1400,900,.58,.47,True,'perspective',None)['hash']==full['hash']
        dialog.get_by_role('button',name='Front',exact=True).click()
        second=image_stats(page,img)
        assert second['hash']!=first['hash']
        assert preview_hash_for_project(page,project,1400,900,0,.2,False,'front',None)['hash']==second['hash']
        dialog.get_by_role('button',name='Top',exact=True).click()
        third=image_stats(page,img)
        assert third['hash'] not in (first['hash'],second['hash'],full['hash'])
        assert preview_hash_for_project(page,project,1400,900,.58,1.47,False,'overhead',None)['hash']==third['hash']
        dialog.get_by_role('button',name='Quick',exact=True).click()
        quick=image_stats(page,img);assert quick['width']==880 and quick['height']==560
        assert preview_hash_for_project(page,project,880,560,.58,1.47,False,'overhead',None)['hash']==quick['hash']
        dialog.get_by_role('button',name='Detailed',exact=True).click()
        detailed=image_stats(page,img);assert detailed['width']==1400 and detailed['height']==900 and detailed['hash']==third['hash']
    return dialog

def scenario(browser,origin,kind):
    ctx,page,external,errors=base.fresh(browser,origin)
    try:
        room=ROOMS[kind]
        options=expected_options(page,kind,room)
        assert len(options)==3,(kind,len(options))
        rendered=[]
        for i,o in enumerate(options):
            base.select_brief_option(page,o['id'])
            card=page.locator('.brief-card');assert card.count()==1
            assert card.locator('[data-option]').get_attribute('data-option')==o['id']
            img=card.locator(PREVIEW_SELECTOR)
            stats=image_stats(page,img)
            assert stats['url'].startswith('data:image/png;base64,'),stats['url'][:60]
            assert stats['width']>=240 and stats['height']>=160
            assert stats['opaque']>3000 and stats['colors']>=12,stats
            actual=preview_hash_for_project(page,o['project'],stats['width'],stats['height'],quality='feature')
            assert actual['hash']==stats['hash'],(kind,o['id'],actual['hash'],stats['hash'])
            assert card.locator('.brief-render').get_attribute('data-preview-quality')==actual['quality']==EXPECTED_QUALITY
            rendered.append(stats)
            assert 'illustrative estimate' in card.locator('.brief-price').inner_text().lower()
            assert card.locator('.brief-plan svg.brief-mini').count()==1
        assert len({x['hash'] for x in rendered})==3,'Rendered alternatives not visually distinct'
        page.locator('#lang').click()
        assert page.locator('html').get_attribute('dir')=='rtl'
        for i,old in enumerate(rendered):
            base.select_brief_option(page,options[i]['id'])
            img=page.locator('.brief-card').locator(PREVIEW_SELECTOR)
            assert image_stats(page,img)['hash']==old['hash'],'Language changed rendered model'
        page.locator('#lang').click()
        o=options[1]
        base.select_brief_option(page,o['id'])
        if kind=='kitchen':
            page.locator(f'[data-preview-option="{o["id"]}"]').click()
            dialog=dialog_preview(page,o['project'],change_angles=True)
            assert page.locator('#studio').is_hidden()
            assert page.evaluate("localStorage.getItem('elka2.project.v1')") is None
            dialog.get_by_role('button',name='Open editable design',exact=True).click()
            assert not page.locator('dialog.elka-image-presentation[open]').count()
        else:page.locator(f'[data-option="{o["id"]}"]').click()
        page.locator('#viewport').wait_for(state='visible')
        saved=base.save(page);selected=saved['project']
        assert saved.get('budget')==3000
        assert selected['kind']==kind and selected['room']==room
        assert base.fingerprint(selected)==base.fingerprint(o['project'])
        assert base.verify_project(page,selected,room)==o['estimate']['total']
        s=rendered[1]
        assert preview_hash_for_project(page,selected,s['width'],s['height'],quality='feature')['hash']==s['hash'],'Chosen model not identical to rendered card'
        # Real editor change, save/reload and undo/redo from existing regression.
        base.edit_save_reload(page,selected)
        edited_state=base.save(page);edited=edited_state['project']
        assert base.fingerprint(edited)==base.fingerprint(selected)
        assert edited!=selected
        assert preview_hash_for_project(page,edited,s['width'],s['height'],quality='feature')['hash']!=s['hash'],'Finish edit did not change actual preview'
        if kind=='kitchen':
            page.locator('#presentation').click()
            dialog=dialog_preview(page,edited)
            dialog.get_by_role('button',name='Return to editable studio',exact=True).click()
            assert base.save(page)==edited_state,'Studio presentation reset design history/budget'
            print('PASS full rendered presentation: four actual camera views and Quick/Detailed, edit handoff, no lost history')
        print(f'PASS {kind}: three real nonblank distinct PNG cards, exact rendered-model handoff, editable/saved result')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def manual_custom(browser,origin):
    ctx,page,external,errors=base.fresh(browser,origin)
    try:
        page.locator('[data-start=custom]').click()
        page.locator('#view-plan').click()
        for key,value in [('w',6000),('d',5000),('h',3000)]:
            page.locator('#room-'+key).fill(str(value))
        page.locator('#room-apply').click()
        types=['sofa','dining-table','coffee-table','chair','lounge-chair']
        targets=[(1500,800),(4300,1000),(1500,2600),(4300,2700),(4500,4200)]
        entries=page.evaluate("""async()=>{const {CATALOG}=await import('/model.mjs');return CATALOG}""")
        by_type={e['type']:e for e in entries}
        assert all(t in by_type for t in types)
        svg=page.locator('#plan')
        for typ,(x,y) in zip(types,targets):
            page.locator(f'#catalog [data-add="{typ}"]').click()
            svg.scroll_into_view_if_needed()
            pt=svg.evaluate("(el,p)=>{const q=el.createSVGPoint();q.x=p[0];q.y=p[1];const t=q.matrixTransform(el.getScreenCTM());return [t.x,t.y]}",[x,y])
            (page.touchscreen.tap(*pt) if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches") else page.mouse.click(*pt))
        saved=base.save(page)['project']
        assert saved['kind']=='custom' and saved['room']=={'w':6000,'d':5000,'h':3000}
        assert len(saved['pieces'])==5,saved
        assert set(p['type'] for p in saved['pieces'])==set(types)
        for p in saved['pieces']:
            e=by_type[p['type']];assert all(p[k]==e[k] for k in ('w','d','h')),(p,e)
        base.verify_project(page,saved,saved['room'])
        page.locator('#view-3d').click()
        page.locator('#viewport').wait_for(state='visible')
        print('PASS custom manual: add sofa/table/coffee table/chair/lounge chair at real positions, measured geometry and provisional quote')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def showroom(browser,origin):
    ctx,page,external,errors=base.fresh(browser,origin)
    try:
        cards=page.locator('#elka-showroom .showroom-card')
        cards.first.wait_for(state='visible')
        assert cards.count()==9,cards.count()
        choices=page.locator('[data-showroom-kind]').evaluate_all('(els)=>els.map(e=>e.dataset.showroomKind)')
        assert set(choices)==set(ROOMS)|{'custom'}
        expected={}
        stats={}
        for i,kind in enumerate(choices):
            card=cards.nth(i);card.scroll_into_view_if_needed()
            if kind=='custom':
                assert card.locator('.showroom-render[data-preview-state=blank]').count()==1
                assert card.locator('img').count()==0
                assert card.locator('.showroom-piece-count').count()==0
                continue
            st=image_stats(page,card.locator('.showroom-render[data-preview-state=ready] .showroom-image'))
            assert st['colors']>=12 and st['opaque']>3000,st
            page.locator(f'[data-showroom-kind={kind}]').click()
            page.locator('#viewport').wait_for(state='visible')
            saved=base.save(page)['project'];expected[kind]=saved
            assert saved['kind']==kind and saved['pieces']
            result=page.evaluate("""async v=>{const p=v.project,{planOptions}=await import('/planner.mjs');const {estimate,validate}=await import('/model.mjs');return {options:planOptions({kind:p.kind,w:p.room.w,d:p.room.d,h:p.room.h,style:'luxury',...(v.front?{frontPreference:v.front}:{})}),quote:estimate(p),errors:validate(p)}}""",{'project':saved,'front':card.get_attribute('data-front-example')})
            if kind=='wardrobe':
                assert card.get_attribute('data-front-example')=='sliding-mirror'
                assert result['quote']['unquotedFronts'] and card.locator('[data-unquoted-fronts=true]').count()==1
                assert all(x['interior']['front']=='sliding-mirror' for x in saved['pieces'] if x['type']=='wardrobe')
            assert not result['errors']
            assert any(base.fingerprint(o['project'])==base.fingerprint(saved) for o in result['options'])
            page.locator('#home').click()
            # Match actual selected model including explicitly marked fictional windows.
            actual=preview_hash_for_project(page,saved,st['width'],st['height']);assert actual['hash']==st['hash']
            if card.get_attribute('data-sample-opening')=='true':
                assert any(f['type']=='window' for f in saved['room']['features'])
                assert 'fictional room example' in card.inner_text().lower()
            assert card.locator('.showroom-render').get_attribute('data-preview-quality')==actual['quality']==expected_thumb_quality(page)
            if expected_thumb_quality(page)=='concept':assert card.locator('.showroom-render').get_attribute('data-preview-reason')=='mobile-quick'
            assert ('actual editable model' in card.inner_text().lower() or 'actual model' in card.inner_text().lower() or 'quick 3d model' in card.inner_text().lower() or 'quick model preview' in card.inner_text().lower())
            stats[kind]=st
        assert len({x['hash'] for x in stats.values()})==len(stats)==8,'Showroom renders unexpectedly repeat'
        page.locator('[data-showroom-preview=living]').click()
        dialog=dialog_preview(page,expected['living'])
        dialog.get_by_role('button',name='Close preview',exact=True).click()
        assert page.locator('#studio').is_hidden()
        page.locator('[data-showroom-kind=living]').click()
        page.locator('#viewport').wait_for(state='visible')
        selected=base.save(page)['project'];assert selected['kind']=='living'
        assert base.fingerprint(selected)==base.fingerprint(expected['living'])
        st=stats['living'];assert preview_hash_for_project(page,selected,st['width'],st['height'])['hash']==st['hash']
        page.locator('#home').click();page.locator('[data-showroom-kind=dressing]').click()
        dressing=base.save(page)['project'];assert dressing['kind']=='dressing'
        assert base.fingerprint(dressing)==base.fingerprint(expected['dressing'])
        assert 'wardrobe' in {p['type'] for p in dressing['pieces']} and any(p['type'] in {'vanity','bench','dresser','shelving'} for p in dressing['pieces'])
        assert base.fingerprint(dressing)!=base.fingerprint(expected['wardrobe'])
        page.locator('#home').click();page.locator('[data-showroom-kind=custom]').click()
        assert base.save(page)['project']['pieces']==[]
        print('PASS showroom: nine real curated cards, blank custom truthful, exact living and dressing project handoff')
    finally:
        ctx.close();assert not external,external;assert not errors,errors

def main():
    with base.server() as origin,sync_playwright() as p:
        browser=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
        selected=sys.argv[2:]
        if not selected or 'showroom' in selected:showroom(browser,origin)
        for kind in ROOMS:
            if not selected or kind in selected:scenario(browser,origin,kind)
        if not selected or 'custom' in selected:manual_custom(browser,origin)
        browser.close()
    print('PASS rendered measured furniture options and no external/API calls')
if __name__=='__main__':main()
