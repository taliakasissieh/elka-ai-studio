import asyncio, json, sys
from playwright.async_api import async_playwright
URL='http://localhost:8765/index.html'
ROUTES=['welcome','consult','ai','kitchen','furniture','materials','collection','room','designs','quote','designer','staff']
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        errs=[]
        for vw,vh,tag in [(1280,900,'d'),(390,844,'m')]:
            pg = await b.new_page(viewport={'width':vw,'height':vh})
            pg.on('pageerror', lambda e: errs.append(('pageerror', str(e))))
            pg.on('console', lambda m: errs.append(('console', m.text)) if m.type=='error' and 'fonts.g' not in m.text and 'ERR_' not in m.text and 'status of 404' not in m.text else None)
            pg.on('response', lambda r: errs.append(('http', r.status, r.url)) if r.status >= 400 and 'favicon' not in r.url and 'fonts.g' not in r.url else None)
            await pg.goto(URL); await pg.wait_for_timeout(600)
            for lang in ['en','ar']:
                if lang=='ar':
                    await pg.evaluate("ELKA.setLang('ar')")
                for r in ROUTES:
                    await pg.evaluate(f"location.hash='{r}'"); await pg.wait_for_timeout(250)
                    ow = await pg.evaluate("document.documentElement.scrollWidth - window.innerWidth")
                    if ow>2: errs.append(('overflow', f'{tag} {lang} {r} +{ow}px'))
                    if lang=='en' or r in ('welcome','kitchen','consult'):
                        await pg.screenshot(path=f'/home/claude/shots/{tag}-{lang}-{r}.png', full_page=False)
                await pg.evaluate("ELKA.setLang('en')")
            await pg.close()
        print(json.dumps(errs[:40], indent=1)); print('errors:', len(errs))
        await b.close()
asyncio.run(main())
