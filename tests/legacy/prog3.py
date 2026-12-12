from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for lang in ['en','ar']:
        pg = b.new_page(viewport={'width': 1180, 'height': 820}); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:8765/index.html#staff'); pg.wait_for_timeout(600)
        pg.evaluate("l=>{ELKA.setLang(l);ELKA.S.staff.authed=true;ELKA.S.staff.tab='progress';ELKA.render()}", lang); pg.wait_for_timeout(500)
        print(lang, 'rows', pg.evaluate("document.querySelectorAll('.prog li').length"), 'over', pg.evaluate("document.documentElement.scrollWidth-innerWidth"))
        pg.screenshot(path=f'/home/claude/shots/v3/progress-{lang}.png', full_page=False)
        pg.evaluate("ELKA.S.staff.tab='media';ELKA.render()"); pg.wait_for_timeout(300); pg.screenshot(path=f'/home/claude/shots/v3/media-{lang}.png')
    b.close()
print('errors', errs)
