import json, sys
from playwright.sync_api import sync_playwright
EN = ["My kitchen is 5 by 4 metres. I love warm walnut and cream colours, but I don't want the space to feel dark. I have children, so I need easy-to-clean materials, plenty of hidden storage and a practical island. My budget is 7,000 JOD. Use your professional judgement to design the best kitchen for me and show me the 3D design.",
      "This isn't quite what I asked for. I specifically wanted warm walnut cabinetry, and you've exceeded my budget by 1,088 JOD. Please reconsider your design choices, keep the island, introduce natural walnut finishes and bring the total within 7,000 JOD. Explain what you changed and why."]
AR = ["مطبخي 5 في 4 متر. بحب لون الجوز الدافئ والكريمي، بس ما بدي المكان يكون معتم. عندي أولاد، فبحتاج خامات سهلة التنظيف، وتخزين مخفي كثير، وجزيرة عملية. ميزانيتي 7000 دينار. استخدم خبرتك وصمم لي أفضل مطبخ وورجيني التصميم ثلاثي الأبعاد.",
      "هذا مش اللي طلبته بالضبط. أنا طلبت خزائن جوز دافئ، والتصميم زاد عن ميزانيتي ب 1088 دينار. لو سمحت راجع اختياراتك، خلي الجزيرة، استخدم تشطيبات جوز طبيعي، وخلي المجموع ضمن 7000 دينار. اشرح شو غيرت وليش."]
res = {}
with sync_playwright() as P:
    b = P.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for lang, turns in (('en', EN), ('ar', AR)):
        pg = b.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:8765/index.html#studio'); pg.wait_for_timeout(1000)
        if lang == 'ar': pg.evaluate("()=>{window.ELKA.S.lang='ar'}")
        out = []
        for tx in turns:
            r = pg.evaluate("async t=>{const E=window.ELKA;const before=E.Mfg?E.Mfg.rev(E.S.project):'';const m=await E.Agent.send(t);const p=E.S.project;return {budget:p.budget,total:E.total(p),cab:p.cabMat,isl:(p.modules.find(x=>x.type==='island')||{}).w||0,mods:p.modules.length,rev:(p.modules.length?E.Mfg.rev(p):''),src:m&&m.src,reply:m&&m.text||''}}", tx)
            pg.wait_for_timeout(300); out.append(r)
        res[lang] = {'turns': out, 'errors': errs}; pg.close()
    b.close()
json.dump(res, open('/tmp/t10/mandatory.json', 'w'), ensure_ascii=False, indent=1)
for lang in res:
    for i, r in enumerate(res[lang]['turns']):
        print(lang, i + 1, 'budget', r['budget'], 'total', r['total'], 'cab', r['cab'], 'island', r['isl'], 'src', r['src'], 'rev', r['rev'][:8]); print('   ', r['reply'][:700].replace('\n', ' / '))
    print(lang, 'errors', res[lang]['errors'])
