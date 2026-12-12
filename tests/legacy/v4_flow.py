"""v4: empty start, assumptions, change cards, proposals, products in chat, options A/B/C, collections, inspiration, projects, nav; EN+AR."""
import json, sys
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8765/index.html'
errs = []
def last(pg): return pg.evaluate("(m=>({t:m.text.replace(/\\n/g,' ').slice(0,200),card:m.card&&m.card.type,diff:(m.diff||[]).length,prods:(m.products||[]).length}))(ELKA.S.chat[ELKA.S.chat.length-1])")
def say(pg, s, w=700): pg.fill('#ai-in', s); pg.keyboard.press('Enter'); pg.wait_for_timeout(w); return last(pg)
lang = sys.argv[1] if len(sys.argv) > 1 else 'en'
EX = {'en': ['I would like a modern walnut kitchen with an island', 'My room is five by four metres', 'Add a coffee station', 'Show me a different layout', 'Do you have sofas?'],
      'ar': ['أريد مطبخ مودرن من خشب الجوز مع جزيرة', 'الغرفة خمسة في أربعة أمتار', 'أضف ركن قهوة', 'جرب توزيعة مختلفة', 'عندكم كنب؟']}[lang]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1440, 'height': 900})
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load' not in m.text and errs.append(m.text))
    pg.goto(BASE + '#welcome'); pg.wait_for_timeout(500); pg.evaluate("l=>ELKA.setLang(l)", lang); pg.wait_for_timeout(2500)
    pg.screenshot(path=f'/home/claude/shots/v3/v4-home-{lang}.png'); pg.screenshot(path=f'/home/claude/shots/v3/v4-home-full-{lang}.png', full_page=True)
    print('nav', pg.evaluate("[...document.querySelectorAll('.nav3 a')].map(a=>a.textContent).join(' | ')"))
    pg.goto(BASE + '#studio'); pg.wait_for_timeout(800)
    print('draft', pg.evaluate('ELKA.isDraft(ELKA.S.project)'), 'empty view', pg.evaluate("!!document.querySelector('.ws-empty')"), 'price', pg.evaluate("document.querySelector('#wsEst').textContent.trim()"))
    pg.screenshot(path=f'/home/claude/shots/v3/v4-empty-{lang}.png')
    for s in EX:
        r = say(pg, s, 1000); print('>', s, '|', json.dumps(r, ensure_ascii=False)); 
        print('   draft', pg.evaluate('ELKA.isDraft(ELKA.S.project)'), 'layout', pg.evaluate('ELKA.S.project.layout'), 'total', pg.evaluate('ELKA.total(ELKA.S.project)'))
    pg.wait_for_timeout(1500); pg.screenshot(path=f'/home/claude/shots/v3/v4-chat-{lang}.png')
    if pg.locator('[data-act=propapply]').count(): pg.locator('[data-act=propapply]').last.click(); pg.wait_for_timeout(600); print('after apply layout', pg.evaluate('ELKA.S.project.layout'))
    if pg.locator('[data-act=cardundo]').count(): t0 = pg.evaluate('ELKA.total(ELKA.S.project)'); pg.locator('[data-act=cardundo]').last.click(); pg.wait_for_timeout(500); print('undo', t0, '->', pg.evaluate('ELKA.total(ELKA.S.project)'))
    pg.goto(BASE + '#options'); pg.wait_for_timeout(2500)
    print('options', pg.evaluate("[...document.querySelectorAll('.o4')].map(o=>o.querySelector('h2').textContent+' / '+o.querySelector('.o4 header .mute').textContent+' / '+o.querySelector('.o4-price b').textContent)"))
    pg.screenshot(path=f'/home/claude/shots/v3/v4-options-{lang}.png')
    pg.locator('[data-act=o4apply]').nth(1).click(); pg.wait_for_timeout(800); print('applied B ->', pg.evaluate('ELKA.S.route'), pg.evaluate('ELKA.S.project.layout'), pg.evaluate('ELKA.S.project.islandOn'))
    pg.goto(BASE + '#collection'); pg.wait_for_timeout(2500); print('products', pg.evaluate("document.querySelectorAll('.pc4').length"), 'imgs', pg.evaluate("[...document.querySelectorAll('.pc4 img')].filter(i=>i.src).length"))
    pg.screenshot(path=f'/home/claude/shots/v3/v4-coll-{lang}.png')
    pg.click('[data-act=ccat][data-v=living]'); pg.wait_for_timeout(1200); print('living', pg.evaluate("document.querySelectorAll('.pc4').length"))
    pg.click('[data-act=cfilters]'); pg.wait_for_timeout(500); pg.screenshot(path=f'/home/claude/shots/v3/v4-filters-{lang}.png'); pg.click('#modal [data-act=mclose]')
    pg.locator('.pc4 [data-act=popen]').first.click(); pg.wait_for_timeout(1500); pg.screenshot(path=f'/home/claude/shots/v3/v4-product-{lang}.png')
    pg.locator('#modal [data-act=pfin]').nth(1).click(); pg.wait_for_timeout(1200); print('finish swapped', pg.evaluate("!!document.querySelector('#modal .pd4-img').src"))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.goto(BASE + '#inspiration'); pg.wait_for_timeout(800); pg.screenshot(path=f'/home/claude/shots/v3/v4-insp-{lang}.png')
    pg.locator('[data-act=styleapply][data-v=japandi]').click(); pg.wait_for_timeout(800); print('style applied', pg.evaluate('[ELKA.S.route, ELKA.S.project.cabMat, ELKA.S.project.counterMat, ELKA.S.project.inspiration]'))
    pg.goto(BASE + '#designs'); pg.wait_for_timeout(800); pg.screenshot(path=f'/home/claude/shots/v3/v4-projects-{lang}.png'); print('dashboard panels', pg.evaluate("document.querySelectorAll('.pj-grid .panel').length"))
    pg.goto(BASE + '#assist'); pg.wait_for_timeout(500); print('assist cards', pg.evaluate("document.querySelectorAll('.as-c').length"))
    ph = b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True); ph.on('pageerror', lambda e: errs.append('phone ' + str(e)))
    ph.goto(BASE + '#studio'); ph.wait_for_timeout(500); ph.evaluate("l=>ELKA.setLang(l)", lang); ph.wait_for_timeout(500)
    ph.fill('#ai-in', EX[1]); ph.keyboard.press('Enter'); ph.wait_for_timeout(1500); ph.screenshot(path=f'/home/claude/shots/v3/v4-phone-chat-{lang}.png')
    print('tabbar', ph.evaluate("[...document.querySelectorAll('#tabbar a')].map(a=>a.textContent).join(' | ')"), 'overflow', ph.evaluate('document.documentElement.scrollWidth-innerWidth'))
    ph.click('#wst-design'); ph.wait_for_timeout(1800); ph.screenshot(path=f'/home/claude/shots/v3/v4-phone-3d-{lang}.png')
    b.close()
print('ERRORS', errs)
