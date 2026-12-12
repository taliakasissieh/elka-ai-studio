"""V8 checks: photograph library rules, product pages, material library, sample box, mood board, galleries,
visual recommendations. Photographs used here are generated test images (flat colour) - they test the workflow only."""
import json
from playwright.sync_api import sync_playwright
B = 'http://127.0.0.1:8765/index.html'
out = {}; errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1440, 'height': 900}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and 'net::' not in m.text and 'Failed to load' not in m.text and errs.append(m.text))
    pg.goto(B + '#collection'); pg.wait_for_timeout(1500)
    out['cards'] = pg.evaluate("()=>({cards:document.querySelectorAll('.pc4').length, concept:document.querySelectorAll('.pc4 .a8-concept').length})")
    pg.evaluate("()=>window.ELKA.ACT.popen({dataset:{id:'DEMO-F-801'}})"); pg.wait_for_timeout(1500)
    out['product'] = pg.evaluate("()=>({pd8:!!document.querySelector('.pd8'),drawing:!!document.querySelector('.pd8 .dr8'),facts:document.querySelectorAll('.pd8-facts dt').length,acts:[...document.querySelectorAll('.pd8-acts .btn,.pd8-links .link')].map(x=>x.textContent.trim()).join('|'),concept:!!document.querySelector('.pd8-cap .a8-concept'),img:!!(document.querySelector('.pd8-img')||{}).src})")
    pg.screenshot(path='/home/claude/shots/v8/product-concept.png')
    pg.evaluate("()=>window.ELKA.closeModal()")
    # library upload with a generated test image
    r = pg.evaluate("""async()=>{const E=window.ELKA,A=E.A8; const c=document.createElement('canvas');c.width=2000;c.height=1500;const g=c.getContext('2d');g.fillStyle='#6b4a32';g.fillRect(0,0,2000,1500);g.fillStyle='#d9cbb5';g.fillRect(300,300,1400,900);
      const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9)); const f=new File([blob],'DEMO-F-801__main.jpg',{type:'image/jpeg'}); const res=await A.upload([f]); const a=res.out[0];
      const before=A.public(a); a.desc={en:'Test image (workflow test, not a product photograph)',ar:'صورة اختبار'}; const ok=A.setApproved(a,true);
      const ref=(await A.upload([new File([blob],'x.jpg',{type:'image/jpeg'})],{type:'inspiration',id:'kitchens',role:'photo',prov:'reference'})).out[0]; ref.desc={en:'ref',ar:'مرجع'}; const refNoLic=A.setApproved(ref,true); ref.source='Example photographer'; ref.licence='CC0'; const refOk=A.setApproved(ref,true);
      const cr=(await A.upload([new File([blob],'craft-joinery__photo.jpg',{type:'image/jpeg'})])).out[0]; cr.prov='reference'; cr.source='stock';cr.licence='CC0'; cr.desc={en:'x',ar:'x'}; const crStock=A.setApproved(cr,true);
      return {assigned:a.target, files:Object.keys(a.files).length, w:a.w, before, approved:ok, refNoLic, refOk, crStock, craftTarget:cr.target}}""")
    out['library'] = r
    pg.goto(B + '#collection'); pg.wait_for_timeout(1500)
    out['cardPhoto'] = pg.evaluate("()=>{const c=[...document.querySelectorAll('.pc4')].find(x=>x.querySelector('[data-id=\"DEMO-F-801\"]'));return c?{a8:!!c.querySelector('img[data-a8]'),src:!!(c.querySelector('img[data-a8]')||{}).src,concept:!!c.querySelector('.a8-concept')}:null}")
    pg.goto(B + '#materials'); pg.wait_for_timeout(1200)
    out['materials'] = pg.evaluate("()=>({groups:document.querySelectorAll('.ml8-h').length,cards:document.querySelectorAll('.ml8-c').length,digital:document.querySelectorAll('.ml8 .a8-concept').length,note:!!document.querySelector('.ml8 .note')})")
    for mid in ('m-walnut', 'm-marble', 'm-quartz'):
        pg.evaluate(f"()=>window.ELKA.ACT.m8cmp({{dataset:{{id:'{mid}'}}}})"); pg.evaluate(f"()=>window.ELKA.ACT.m8box({{dataset:{{id:'{mid}'}}}})")
    pg.wait_for_timeout(300); pg.screenshot(path='/home/claude/shots/v8/materials.png')
    pg.evaluate("()=>window.ELKA.ACT.m8cmpgo()"); pg.wait_for_timeout(500); out['compare'] = pg.evaluate("()=>document.querySelectorAll('.cmp8 figure').length"); pg.evaluate("()=>window.ELKA.closeModal()")
    pg.goto(B + '#samples'); pg.wait_for_timeout(800)
    out['samples'] = pg.evaluate("()=>({n:document.querySelectorAll('.sb8-s').length,pairs:document.querySelectorAll('.sb8-pair').length,policy:(document.querySelector('.sb8 .help')||{}).textContent})")
    pg.evaluate("()=>window.ELKA.ACT.sb8req()"); pg.fill('#sb8n', 'Test Customer (fictional)'); pg.evaluate("()=>window.ELKA.ACT.sb8send()"); pg.wait_for_timeout(200)
    out['sampleNoConsent'] = pg.evaluate("()=>window.ELKA.S.records.filter(r=>r.kind==='samples').length"); pg.check('#sb8ok'); pg.evaluate("()=>window.ELKA.ACT.sb8send()"); pg.wait_for_timeout(200)
    out['sampleReq'] = pg.evaluate("()=>window.ELKA.S.records.filter(r=>r.kind==='samples').map(r=>r.samples.length)"); pg.evaluate("()=>window.ELKA.closeModal()")
    pg.screenshot(path='/home/claude/shots/v8/samples.png')
    # design, mood board, recommendations
    pg.goto(B + '#studio'); pg.wait_for_timeout(800)
    rec = pg.evaluate("""async()=>{const E=window.ELKA; await E.Agent.send('I want an L-shaped kitchen 4.5 by 4 metres in walnut with a cream quartz countertop and an island'); await new Promise(r=>setTimeout(r,800));
      const o={}; let m=await E.Agent.send('What would look beautiful with walnut cabinets?'); o.pair={card:m&&m.card8&&m.card8.type,ids:m&&m.card8&&m.card8.ids,text:m&&m.text};
      m=await E.Agent.send('Show me a dining table that matches this kitchen'); o.prod={card:m&&m.card8&&m.card8.type,ids:m&&m.card8&&m.card8.ids,text:m&&m.text};
      m=await E.Agent.send('I prefer something lighter'); o.lighter={ids:m&&m.card8&&m.card8.ids,fin:m&&m.card8&&m.card8.fin,text:m&&m.text};
      m=await E.Agent.send('Show me my mood board'); o.mood={card:m&&m.card8&&m.card8.type}; return o}""")
    out['recommend'] = rec; pg.wait_for_timeout(1200); pg.screenshot(path='/home/claude/shots/v8/chat-recs.png')
    pg.goto(B + '#moodboard'); pg.wait_for_timeout(1000); out['mood'] = pg.evaluate("()=>[...document.querySelectorAll('.mb8-t')].map(f=>f.className.replace('mb8-t mb8-',''))"); pg.screenshot(path='/home/claude/shots/v8/moodboard.png')
    pg.goto(B + '#inspiration'); pg.wait_for_timeout(1000); out['inspiration'] = pg.evaluate("()=>({photos:document.querySelectorAll('.in8-f').length,tags:[...document.querySelectorAll('.in8-f .a8-tag')].map(x=>x.textContent)})")
    pg.goto(B + '#portfolio'); pg.wait_for_timeout(500); out['portfolioEmpty'] = pg.evaluate("()=>!!document.querySelector('.in8-empty')")
    pg.goto(B + '#craft'); pg.wait_for_timeout(500); out['craftShownStock'] = pg.evaluate("()=>document.querySelectorAll('.cr8-row figure').length")
    # staff
    pg.goto(B + '#staff'); pg.wait_for_timeout(600)
    if pg.query_selector('#pin'): pg.fill('#pin', '1234'); pg.click('#pinf button'); pg.wait_for_timeout(500)
    pg.evaluate("()=>window.ELKA.ACT.sftab({dataset:{v:'media'}})"); pg.wait_for_timeout(600); out['staffMedia'] = pg.evaluate("()=>({cards:document.querySelectorAll('.a8c').length})"); pg.screenshot(path='/home/claude/shots/v8/staff-library.png')
    pg.evaluate("()=>window.ELKA.ACT.sftab({dataset:{v:'photos'}})"); pg.wait_for_timeout(500); out['dash'] = pg.evaluate("()=>({kpis:[...document.querySelectorAll('.a8k')].map(k=>k.textContent.trim().slice(0,40)).slice(0,4),rows:document.querySelectorAll('.tbl tbody tr').length,shot:window.ELKA.A8.shotList().split('\\n').length})"); pg.screenshot(path='/home/claude/shots/v8/staff-dashboard.png')
    b.close()
print(json.dumps(out, ensure_ascii=False, indent=1)); print('ERRORS', errs[:6])
