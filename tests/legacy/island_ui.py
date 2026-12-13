from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':1280,'height':860}); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html#ai'); pg.wait_for_timeout(900)
    for msg in ['My kitchen is 5 by 6 metres, L-shaped', 'Please add an island', 'Make the island bigger', 'Remove the island']:
        pg.fill('#ai-in', msg); pg.keyboard.press('Enter'); pg.wait_for_timeout(900)
        print(msg, '->', pg.evaluate("(p=>({layout:p.layout,on:!!p.islandOn,island:(p.modules.find(m=>m.type==='island')||{}).w||0,runs:[...new Set(p.modules.map(m=>m.run))].join('')}))(ELKA.S.project)"), '|', pg.evaluate("ELKA.S.chat[ELKA.S.chat.length-1].text").replace('\n',' ')[:160])
        if msg.startswith('Make'):
            pg.goto('http://localhost:8765/index.html#kitchen'); pg.wait_for_timeout(700); pg.click('[data-act=k3d]'); pg.wait_for_timeout(1800)
            pg.screenshot(path='/home/claude/shots/L-island-3d.png'); print('3d', pg.evaluate('ELKA.K3D.lastCheck.ok'))
            pg.goto('http://localhost:8765/index.html#ai'); pg.wait_for_timeout(700)
    print('errors', errs)
    b.close()
