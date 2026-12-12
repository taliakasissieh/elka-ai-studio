import asyncio, json
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
CASES=[('L','modern','m-walnut','m-quartz','h-champ','corner'),('island','luxury','m-fumed','m-marble','h-push','corner'),('U','classic','m-lacquer','m-granite','h-knob','front'),('galley','minimal','m-acrylic','m-porcelain','h-profile','top')]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':900}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        for lay,st,cab,top,hd,view in CASES:
            await pg.evaluate(f"Object.assign(ELKA.S.project,{{layout:'{lay}',style:'{st}',cabMat:'{cab}',counterMat:'{top}',handle:'{hd}',colour:'olive'}}); ELKA.regen('force'); ELKA.S.k3=true; location.hash='kitchen'; ELKA.render();")
            await pg.wait_for_timeout(1200); await pg.evaluate(f"ELKA.K3D.preset('{view}')"); await pg.wait_for_timeout(300)
            await pg.locator('#v3d').screenshot(path=f'/home/claude/shots/gl2-{lay}.png')
            print(lay, await pg.evaluate("JSON.stringify(ELKA.K3D.lastCheck)"))
        print('errors', errs); await b.close()
asyncio.run(main())
