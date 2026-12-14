import asyncio, json
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text and '404' not in m.text else None)
        await pg.goto(URL); await pg.wait_for_timeout(500)
        S=lambda n: pg.screenshot(path=f'/home/claude/shots/p2-{n}.png')
        # conversation
        await pg.evaluate("location.hash='ai'"); await pg.wait_for_timeout(300)
        msgs=["I'd like a warm modern kitchen with an island, about 4 by 5 metres, walnut cabinets and cream stone countertops, budget 8,000 JOD",
              "Make the island bigger", "Remove the island", "Add an island", "Can you make the cabinets olive green?", "I need additional storage",
              "Can you fit it within my budget?", "Bring it under 6000 JOD", "Show me three options", "What is your warranty?", "Show me a more luxurious alternative"]
        for m in msgs:
            count = await pg.evaluate("ELKA.S.chat.length")
            await pg.fill('#ai-in', m)
            await pg.click('#aiform button[type=submit]')
            await pg.wait_for_function("n => ELKA.S.chat.length > n && ELKA.S.chat.at(-1)?.role === 'assistant' && !ELKA.S.chat.at(-1).pending && !!ELKA.S.chat.at(-1).text && !ELKA.Agent.busy() && !ELKA.Run?.running", arg=count)
        out = await pg.evaluate("ELKA.S.chat.filter(m=>m.role==='assistant').slice(-11).map(m=>m.text+'\\n   CHANGES: '+(m.diff||[]).join(' | '))")
        for o in out: print('<', o)
        await S('ai')
        # options
        await pg.evaluate("location.hash='options'"); await pg.wait_for_timeout(3500); await S('options')
        print('thumb imgs', await pg.locator('.opt-vis img').count())
        await pg.locator('[data-act=o4apply][data-v=B]').first.click(); await pg.wait_for_timeout(300)
        # staff setup + KB
        await pg.evaluate("location.hash='staff'"); await pg.wait_for_timeout(200); await pg.fill('#pin','1234'); await pg.press('#pin','Enter'); await pg.wait_for_timeout(300); await S('setup')
        await pg.locator('[data-act=kbedit]').first.click(); await pg.select_option('#kb-cat','warranty'); await pg.fill('#kb-title','Warranty (TEST TEXT)'); await pg.fill('#kb-text','TEST ENTRY: Cabinets carry a sample warranty for testing only. Hinges and runners are covered as written by staff.'); await pg.locator('[data-act=kbsave]').click(); await pg.wait_for_timeout(200)
        await pg.locator('[data-act=sftab][data-v=setup]').first.click()
        # CSV with odd headers -> mapping modal
        await pg.evaluate("""(()=>{const dt=new DataTransfer(); dt.items.add(new File(['Code,Product Name,Category,Price (JOD),Width\\nX-1,Oak base 60,base,210,60\\nX-2,Walnut tall,tall,780,60'],'cat.csv',{type:'text/csv'})); const i=document.querySelector('[data-csvfile]'); i.files=dt.files; i.dispatchEvent(new Event('change',{bubbles:true}));})()""")
        await pg.wait_for_timeout(400); await S('csvmap')
        await pg.locator('[data-act=csvmapgo]').click(); await pg.wait_for_timeout(200); await pg.locator('#modal [data-act=mconfirm]').click(); await pg.wait_for_timeout(200)
        print('catalogue after map:', await pg.evaluate("ELKA.cfg.products.map(p=>p.id+':'+p.name.en+':'+p.price+':'+p.cat).join(' / ')"))
        await pg.locator('[data-official=prices]').check(); await pg.wait_for_timeout(200)
        print('estimate tag:', await pg.evaluate("ELKA.estimateTag()"))
        await S('setup2')
        await pg.locator('[data-act=sftab][data-v=pricing]').first.click(); await pg.locator('[data-act=sftab][data-v=progress]').click(); await pg.wait_for_timeout(200); await S('progress')
        await pg.locator('[data-act=sfout]').click()
        # warranty question again with KB
        await pg.evaluate("location.hash='ai'"); await pg.wait_for_timeout(300)
        await pg.fill('#ai-in','How long is the warranty on cabinets?'); await pg.press('#ai-in','Enter'); await pg.wait_for_timeout(150)
        print('KB answer:', await pg.evaluate("ELKA.S.chat[ELKA.S.chat.length-1].text"))
        # demo
        await pg.evaluate("location.hash='demo'"); await pg.wait_for_timeout(400)
        for i in range(12):
            await pg.evaluate(f"ELKA.ACT.dmgo({{dataset:{{i:{i}}}}})"); await pg.wait_for_timeout(1600 if i in (3,4,5,6,7,8) else 500); await S(f'demo{i}')
        print('demo project customer:', await pg.evaluate("ELKA.S.project.customer.name"))
        await pg.locator('[data-act=dmexit]').first.click(); await pg.wait_for_timeout(300)
        print('after exit customer:', await pg.evaluate("ELKA.S.project.customer.name"), 'route', await pg.evaluate("ELKA.S.route"))
        print('errors', errs); await b.close()
asyncio.run(main())
