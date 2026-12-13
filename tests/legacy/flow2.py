import asyncio, json
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        errs=[]
        pg = await b.new_page(viewport={'width':1280,'height':900})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.evaluate("location.hash='ai'"); await pg.wait_for_timeout(300)
        for m in ['hello','I want a modern kitchen with an island','My kitchen is 4 metres by 5 metres','My budget is 6,000 JOD','I want walnut cabinets with cream countertops','Can you make this kitchen less expensive?','Show me a more luxurious alternative','I need additional storage','Can you change the cabinet colours?']:
            await pg.fill('#ai-in', m); await pg.press('#ai-in','Enter'); await pg.wait_for_timeout(80)
        await pg.locator('[data-act=ai-chip][data-k=col]').nth(0).click()
        await pg.fill('#ai-in','How much would this design cost?'); await pg.press('#ai-in','Enter')
        r = await pg.evaluate("ELKA.S.chat.map(m=>(m.role==='user'?'> ':'< ')+m.text+(m.chips&&m.chips.length?'  ['+m.chips.map(c=>c[2]).join(' | ')+']':'')).join('\\n')")
        print(r)
        # staff CSV paste + backup + wipe
        await pg.evaluate("location.hash='staff'"); await pg.wait_for_timeout(200); await pg.fill('#pin','1234'); await pg.press('#pin','Enter'); await pg.wait_for_timeout(200)
        await pg.locator('[data-act=sftab][data-v=catalogue]').first.click()
        await pg.locator('details.ctl summary').click()
        await pg.fill('#csvpaste','id,category,name_en,name_ar,description_en,description_ar,width_cm,height_cm,depth_cm,price_jod,unit,materials,lead_weeks,availability,ref_2020\nELKA-T-1,base,"Test base, 60",خزانة,"Desc ""quoted""",,60,82,58,199,unit,m-oak;m-walnut,3,stock,\n,base,bad,,,,,,,x,,,,,')
        await pg.locator('[data-act=sfcsvpaste]').click(); await pg.wait_for_timeout(200)
        print('csv modal:', await pg.locator('#modal .mdl-t').inner_text())
        await pg.locator('#modal [data-act=mconfirm]').click(); await pg.wait_for_timeout(200)
        print('products now:', await pg.evaluate("ELKA.cfg.products.map(p=>p.id+':'+p.name.en+':'+p.price+':'+p.desc.en).join(' / ')"))
        await pg.locator('[data-act=sfcatreset]').click(); await pg.locator('#modal [data-act=mconfirm]').click()
        print('reset products:', await pg.evaluate("ELKA.cfg.products.length"))
        print('store mode:', await pg.evaluate("ELKA.Store.mode"), 'records', await pg.evaluate("ELKA.S.records.length"))
        # kiosk reset privacy
        await pg.evaluate("ELKA.S.project.customer.name='Private Person'; ELKA.saveDesign(true);")
        await pg.evaluate("ELKA.Kiosk.on(true); ELKA.Kiosk.reset()"); await pg.wait_for_timeout(300)
        print('after reset:', await pg.evaluate("[ELKA.S.project.customer.name, ELKA.S.chat.length, ELKA.S.records.filter(r=>r.session===ELKA.S.session).length, ELKA.S.staff.authed]"))
        await pg.evaluate("ELKA.Kiosk.on(false)")
        await pg.close()
        # mobile screens
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        for r in ['welcome','furniture','ai','quote','staff','consult','materials','collection']:
            await pg.evaluate(f"location.hash='{r}'"); await pg.wait_for_timeout(250)
            if r=='quote':
                pass
            await pg.screenshot(path=f'/home/claude/shots/m2-{r}.png')
            ow = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            if ow>1: errs.append(f'overflow {r} {ow}')
        await pg.evaluate("location.hash='kitchen'"); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/home/claude/shots/m2-kitchen.png')
        await pg.evaluate("ELKA.setLang('ar')"); await pg.evaluate("location.hash='welcome'"); await pg.wait_for_timeout(300); await pg.screenshot(path='/home/claude/shots/m2-ar-welcome.png')
        print('errors', errs)
        await b.close()
asyncio.run(main())
