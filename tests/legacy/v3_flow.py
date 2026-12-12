"""v3 flow: home -> ask -> studio; the example sentence; change requests; history; tabs; EN and AR."""
import json, sys
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8765/index.html'
EX_EN = 'I want a modern walnut kitchen with a large island, cream countertops, hidden appliances and plenty of storage. My room is five by four metres, and my budget is 7,000 JOD.'
EX_AR = 'أريد مطبخ مودرن من خشب الجوز مع جزيرة كبيرة وسطح كريمي وأجهزة مخفية وتخزين كثير. الغرفة خمسة في أربعة أمتار، والميزانية 7,000 دينار.'
STATE = "(p=>({L:p.room.L,W:p.room.W,budget:p.budget,style:p.style,cab:p.cabMat,top:p.counterMat,layout:p.layout,island:(p.modules.find(m=>m.type==='island')||{}).w||0,hidden:p.hidden,storage:p.storage,talls:p.modules.filter(m=>m.type==='tall').length,coffee:p.modules.some(m=>m.type==='coffee'),light:p.lighting,total:ELKA.total(p),hist:(p.history||[]).length,asked:p.asked}))(ELKA.S.project)"
errs = []
def run(lang, vw, vh, tag, seq):
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': vw, 'height': vh})
        pg.on('pageerror', lambda e: errs.append(f'{tag}: {e}'))
        pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append(f'{tag}: {m.text}'))
        pg.goto(BASE + '#welcome'); pg.wait_for_timeout(600)
        pg.evaluate("l => ELKA.setLang(l)", lang); pg.wait_for_timeout(1800)
        pg.screenshot(path=f'/home/claude/shots/v3/{tag}-home.png')
        print(tag, 'hero kind:', pg.evaluate("document.querySelector('.h4-media').classList.contains('photo')?'photo':'board'"), 'slides:', pg.evaluate("document.querySelectorAll('.h-slide').length"))
        pg.fill('#h-in', EX_AR if lang == 'ar' else EX_EN); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
        print(tag, 'route', pg.evaluate('ELKA.S.route'), json.dumps(pg.evaluate(STATE), ensure_ascii=False))
        print(tag, 'reply:', pg.evaluate("ELKA.S.chat[ELKA.S.chat.length-1].text").replace('\n', ' ')[:400])
        pg.screenshot(path=f'/home/claude/shots/v3/{tag}-studio.png')
        for s in seq:
            pg.fill('#ai-in', s); pg.keyboard.press('Enter'); pg.wait_for_timeout(700)
            m = pg.evaluate("(m=>({t:m.text.replace(/\\n/g,' ').slice(0,160),d:(m.diff||[]).length}))(ELKA.S.chat[ELKA.S.chat.length-1])")
            st = pg.evaluate(STATE)
            print(tag, '>', s, '|', m['d'], 'changes |', m['t'], '| total', st['total'], 'layout', st['layout'], 'island', st['island'], 'coffee', st['coffee'], 'hist', st['hist'])
        pg.screenshot(path=f'/home/claude/shots/v3/{tag}-studio2.png')
        b.close()
EN_SEQ = ['Make it more luxurious', 'Make it cheaper', 'Add more storage', 'Enlarge the island', 'Change the countertop', 'Hide the refrigerator', 'Add a coffee station', 'Add lighting', 'Show me a different layout', 'Make the wardrobe larger']
AR_SEQ = ['اجعله أفخم', 'اجعله أرخص', 'أريد تخزين أكثر', 'كبر الجزيرة', 'غير السطح', 'خبي الثلاجة', 'أضف ركن قهوة', 'أضف إضاءة', 'جرب توزيعة مختلفة', 'كبر الخزانة']
which = sys.argv[1] if len(sys.argv) > 1 else 'all'
if which in ('all', 'en'): run('en', 1440, 900, 'en-desk', EN_SEQ)
if which in ('all', 'ar'): run('ar', 1440, 900, 'ar-desk', AR_SEQ)
print('ERRORS', errs)
