import asyncio, json
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':900})
        errs=[]
        pg.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
        pg.on('console', lambda m: errs.append(('console', m.text)) if m.type=='error' and '404' not in m.text and 'ERR_' not in m.text else None)
        mock=open('/home/claude/tests/three-mock.js').read()
        await pg.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=mock))
        await pg.goto(URL); await pg.wait_for_timeout(500); await pg.evaluate('ELKA.S._k3default=true; ELKA.S.wsPane={left:true,right:true}')
        S=lambda n: pg.screenshot(path=f'/home/claude/shots/f-{n}.png')
        async def click(sel, i=0):
            await pg.locator(sel).nth(i).click(); await pg.wait_for_timeout(120)
        # consultation
        await pg.evaluate("location.hash='consult'"); await pg.wait_for_timeout(200)
        await click('[data-act=qconsent][data-v="1"]')
        await pg.fill('#q-name','Test Customer (fictional)'); await click('[data-act=qnext]')
        await pg.fill('#q-phone','+962 79 000 0000'); await pg.check('#q-cok'); await click('[data-act=qnext]')
        await click('[data-act=qpick][data-v=kitchen]')
        await pg.fill('#q-L','4.2'); await pg.fill('#q-W','5'); await click('[data-act=qnext]')
        await click('[data-act=qset][data-v="260"]'); await click('[data-act=qnext]')
        await click('[data-act=qnext]')  # doors
        await click('[data-act=qnext]')  # windows
        await click('[data-act=qpick][data-v=N]')
        await click('[data-act=qpick][data-v=ok]')
        await click('[data-act=qpick][data-v=modern]')
        await click('[data-act=qmulti][data-v=walnut]'); await click('[data-act=qnext]')
        await click('[data-act=setmat][data-v=m-oak]'); await click('[data-act=qnext]')
        await click('[data-act=qappl][data-v=micro]'); await click('[data-act=qnext]')
        await click('[data-act=qpick][data-v=high]')
        await pg.fill('#q-budget','6000'); await click('[data-act=qnext]')
        await click('[data-act=qpick][data-v=m3]')
        await click('[data-act=qskip]')
        await S('brief'); await click('[data-act=brief-save]')
        # kitchen
        await pg.evaluate("location.hash='kitchen'"); await pg.wait_for_timeout(400)
        await click('#plan2d g.mod', 2); await S('k-sel')
        await click('[data-act=krot]'); await click('[data-act=knudge][data-v=down]'); await click('[data-act=kdup]'); await click('[data-act=kdel]'); await click('[data-act=kundo]')
        box = await pg.locator('#plan2d g.mod').nth(5).bounding_box()
        await pg.mouse.move(box['x']+box['width']/2, box['y']+box['height']/2); await pg.mouse.down(); await pg.mouse.move(box['x']+120, box['y']+150, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(200)
        await S('k-drag')
        await pg.locator('details.ctl summary', has_text='Layout').click(); await click('[data-act=klay][data-v=island]'); await click('[data-act=ktier][data-v=premium]'); await S('k-island')
        await pg.locator('details.ctl summary', has_text='Cabinets').click(); await click('[data-act=kadd][data-v=tall]')
        await click('[data-act=k3d]'); await pg.wait_for_timeout(4000); await S('k-3d')
        three = await pg.evaluate("[!!window.THREE, !!ELKA._threeFail, ELKA.K3D.available(), window.__renders, window.__meshes]"); print('three', three)
        await click('[data-act=k3p][data-v=top]'); await pg.wait_for_timeout(300); await S('k-3d-top')
        await click('[data-act=k2d]')
        await click('[data-act=kspec]'); await click('[data-act=specjson]'); await S('k-specmodal'); await click('#modal .mdl-x')
        # furniture
        await pg.evaluate("location.hash='furniture'"); await pg.wait_for_timeout(300)
        await click('[data-act=fcat][data-v=wardrobe]')
        await pg.locator('input[type=range][data-fur=w]').fill('300'); await pg.wait_for_timeout(100)
        await click('[data-act=fdoor][data-v=sliding]'); await click('[data-act=ftog][data-f=led]'); await click('[data-act=fstep][data-f=drawers][data-d="1"]')
        await S('fur'); await click('[data-act=fint][data-v="1"]'); await S('fur-int'); await click('[data-act=fadd]')
        await click('[data-act=fcat][data-v=tv]'); await click('[data-act=fadd]'); await click('[data-act=fcat][data-v=office]'); await S('fur-office')
        # materials
        await pg.evaluate("location.hash='materials'"); await pg.wait_for_timeout(300); await S('mat')
        await click('[data-act=m8cmp]',0); await click('[data-act=m8cmp]',3); await click('[data-act=m8open]',0); await S('mat-modal'); await click('#modal [data-act=mapply][data-f=cabMat]')
        # collection
        await pg.evaluate("location.hash='collection'"); await pg.wait_for_timeout(300)
        await pg.fill('#p-q','wardrobe'); await pg.wait_for_timeout(500); await S('coll')
        await click('[data-act=popen]',0); await S('coll-modal'); await click('#modal [data-act=padd]')
        await pg.select_option('#p-sort','price-desc'); await pg.wait_for_timeout(200)
        # quote
        await pg.evaluate("location.hash='quote'"); await pg.wait_for_timeout(300); await S('quote'); await click('[data-act=qsave]'); await S('quote-saved')
        # designer
        await pg.evaluate("location.hash='designer'"); await pg.wait_for_timeout(300)
        await pg.check('#m-consent'); await click('#mform button[type=submit]'); await S('designer-done'); await click('#modal .mdl-x')
        # designs
        await pg.evaluate("location.hash='designs'"); await pg.wait_for_timeout(300); await S('designs')
        # AI guided
        await pg.evaluate("location.hash='ai'"); await pg.wait_for_timeout(300)
        for m in ['I want a modern kitchen with an island','My kitchen is 4 metres by 5 metres','My budget is 6,000 JOD','I want walnut cabinets with cream countertops','Can you make this kitchen less expensive?','Show me a more luxurious alternative','I need additional storage','Design a wardrobe for my bedroom','Can you change the cabinet colours?','How much would this design cost?','Can I see my kitchen in 3D?']:
            await pg.fill('#ai-in', m); await click('#aiform button[type=submit]')
        replies = await pg.evaluate("ELKA.S.chat.filter(m=>m.role==='assistant').map(m=>m.text)")
        print('\n---\n'.join(replies[-11:]))
        await S('ai')
        # staff
        await pg.evaluate("location.hash='staff'"); await pg.wait_for_timeout(200)
        await pg.fill('#pin','1234'); await click('#pinf button'); 
        for tab in ['overview','customers','quotes','catalogue','materials','pricing','company','mfgrules','d2020','data','kiosk','progress']:
            await pg.evaluate("v=>{const b=document.createElement('button');b.dataset.v=v;ELKA.ACT.sftab(b)}", tab); await pg.wait_for_timeout(150); await S('staff-'+tab)
        await click('[data-act=sftab][data-v=overview]'); await click('[data-act=sftab][data-v=quotes]'); 
        n = await pg.locator('[data-act=sfapprove]').count(); print('approvable', n)
        if n: await click('[data-act=sfapprove]'); 
        await click('[data-act=sftab][data-v=pricing]'); await click('[data-act=sftab][data-v=pricing]'); await pg.fill('[data-pr=baseLm]','250'); await click('[data-act=sfprsave]')
        await click('[data-act=sftab][data-v=mfgrules]'); await click('[data-act=sftab][data-v=d2020]'); await click('[data-act=sfestop]')
        await click('[data-act=sftab][data-v=kiosk]'); await click('[data-act=sftab][data-v=kiosk]'); await click('[data-act=kion]'); await pg.wait_for_timeout(300); await S('kiosk-attract')
        await click('[data-act=kistart][data-l=ar]'); await pg.wait_for_timeout(300); await S('kiosk-ar')
        await pg.evaluate("location.hash='kitchen'"); await pg.wait_for_timeout(500); await S('ar-kitchen')
        await pg.evaluate("location.hash='ai'"); await pg.wait_for_timeout(300)
        for m in ['بدي مطبخ مودرن مع جزيرة','مطبخي 4 متر في 5 متر','ميزانيتي 6000 دينار','ممكن تخلّي المطبخ أرخص؟']:
            await pg.fill('#ai-in', m); await click('#aiform button[type=submit]')
        replies = await pg.evaluate("ELKA.S.chat.filter(m=>m.role==='assistant').map(m=>m.text)")
        print('\n---\n'.join(replies[-4:])); await S('ar-ai')
        await pg.evaluate("ELKA.Kiosk.warn()"); await pg.wait_for_timeout(300); await S('kiosk-warn')
        ow = await pg.evaluate("document.documentElement.scrollWidth - innerWidth"); print('overflow', ow)
        print(json.dumps(errs[:30], indent=1, ensure_ascii=False)); print('errors', len(errs))
        await b.close()
asyncio.run(main())
