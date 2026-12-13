import json, sys
from playwright.sync_api import sync_playwright
B='http://localhost:8765/'
errs=[]; out={}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':1440,'height':900})
    pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.on('console',lambda m: errs.append(m.text) if m.type=='error' and 'fonts.g' not in m.text and 'ERR_TUNNEL' not in m.text and 'net::' not in m.text else None)
    pg.goto(B+'#welcome'); pg.wait_for_timeout(1500)
    pg.evaluate("()=>{const i=document.getElementById('idle'); if(i) i.hidden=true}")
    # 1. luxury within a budget (guided engine)
    pg.goto(B+'#studio'); pg.wait_for_timeout(800)
    r=pg.evaluate("""async()=>{const E=window.ELKA;E.S.project=E.newProject();const p=E.S.project;
      await E.Agent.send('I want an L-shaped kitchen 4.2 by 3.6 metres in white melamine with laminate countertop');
      const t0=E.total(p); await E.Agent.send('Make the kitchen more luxurious but keep it under 7,000 JOD');
      const last=E.S.chat[E.S.chat.length-1]; return {t0,t1:E.total(p),cab:p.cabMat,top:p.counterMat,hd:p.handle,light:p.lighting,reply:last.text,undo:E.S.undo.length}}""")
    out['lux']=r
    # exhaustive check: no combination priced by the engine is both <= 7000 and more luxurious than the pick
    chk=pg.evaluate("""()=>{const E=window.ELKA,p=E.S.project; const r=E.Opt.luxuryUnder(p,7000); return {already:!!r.already,fits:r.fits,checked:r.checked,total:E.total(p)}}""")
    out['lux_recheck']=chk
    # impossible budget leaves the design unchanged
    imp=pg.evaluate("""async()=>{const E=window.ELKA,p=E.S.project,b=JSON.stringify([p.cabMat,p.counterMat,p.handle,p.lighting]);await E.Agent.send('more luxurious but under 1,000 JOD');return {same:b===JSON.stringify([p.cabMat,p.counterMat,p.handle,p.lighting]),reply:E.S.chat[E.S.chat.length-1].text}}""")
    out['lux_impossible']=imp
    pg.screenshot(path='/home/claude/shots/v6/studio-lux.png')
    # 2. inventory rules
    inv=pg.evaluate("""()=>{const E=window.ELKA,I=E.Inv;E.S.settings.inventory={items:{},res:[]};I.loadDemo();
      const a=I.available('DEMO-F-1101'); const over=I.reserve('DEMO-F-1101',5,'Test (fictional)',7,true); const ok=I.reserve('DEMO-F-1101',1,'Test (fictional)',7,true);
      const after=I.available('DEMO-F-1101'); const neg=I.set('DEMO-F-1101',{warehouse:-3}); const below=I.set('DEMO-F-1101',{warehouse:1});
      const csvBad=I.importCSV('id,warehouse\\nDEMO-F-1102,-2\\nNOPE,3'); const csvOk=I.importCSV('id,warehouse,incoming,incoming_date\\nDEMO-F-1102,3,2,2027-01-20');
      const txt=I.text(E.prod('DEMO-F-1102')); const stale=(E.S.settings.inventory.items['DEMO-F-1201'].confirmed-=20*864e5, I.text(E.prod('DEMO-F-1201')));
      return {a,over,okRes:!!ok.ok,after,neg,below,csvBad,csvOk,txt,stale,live:/live|مباشر/i.test(txt)}}""")
    out['inv']=inv
    # 3. fit check
    fit=pg.evaluate("""()=>{const E=window.ELKA,F=E.FitRoute,p=E.prod('DEMO-F-1101');
      return {narrow:F.check(p,{doorW:70,doorH:200,hallW:90}).overall, wide:F.check(p,{doorW:100,doorH:210,hallW:120}).overall, missing:F.check(p,{doorW:100}).overall, turn:F.check(p,{doorW:100,doorH:210,hallW:120,turn:true}).overall, src:F.item(p).src}}""")
    out['fit']=fit
    pg.goto(B+'#collection'); pg.wait_for_timeout(900)
    pg.evaluate("()=>window.ELKA.ACT.popen({dataset:{id:'DEMO-F-1101'}})"); pg.wait_for_timeout(500)
    out['sheet']=pg.evaluate("()=>({spec:!!document.querySelector('.sp6'),fitBtn:!!document.querySelector('[data-act=frOpen]'),avail:[...document.querySelectorAll('.pd4-b .dl dd')].map(d=>d.textContent).join(' | ').slice(0,300)})")
    pg.evaluate("()=>document.querySelectorAll('.pd8-more').forEach(d=>d.open=true)"); pg.click('[data-act=frOpen]'); pg.wait_for_timeout(300)
    pg.fill('#fr-doorW','75'); pg.fill('#fr-doorH','200'); pg.fill('#fr-hallW','95'); pg.click('[data-act=frRun]'); pg.wait_for_timeout(200)
    out['fitUI']=pg.inner_text('#frOut')[:400]
    pg.screenshot(path='/home/claude/shots/v6/fit.png')
    # 4. proposal
    pg.evaluate("()=>window.ELKA.closeModal()")
    pg.goto(B+'#proposal'); pg.wait_for_timeout(2500)
    out['prop']=pg.evaluate("()=>({pages:document.querySelectorAll('.pp-page').length,mark:document.querySelectorAll('.pp-mark').length,imgs:document.querySelectorAll('.pp-page img').length,gate:!!document.querySelector('.pp-sign .banner'),sched:document.querySelectorAll('.pp-sched tbody tr').length})")
    pg.screenshot(path='/home/claude/shots/v6/proposal.png',full_page=False)
    pg.evaluate("()=>window.ELKA.setLang('ar')"); pg.wait_for_timeout(1500)
    out['propAR']=pg.evaluate("()=>({dir:document.documentElement.dir,h:document.querySelector('.pp-cover h1')&&document.querySelector('.pp-cover h1').textContent})")
    pg.evaluate("()=>window.ELKA.setLang('en')")
    # 5. staff stock tab
    pg.goto(B+'#staff'); pg.wait_for_timeout(600)
    if pg.query_selector('#pin'):
        pg.fill('#pin','1234'); pg.click('#pinf button'); pg.wait_for_timeout(500)
    pg.evaluate("()=>window.ELKA.ACT.sftab({dataset:{v:'inventory'}})"); pg.wait_for_timeout(500)
    out['staff']=pg.evaluate("()=>({rows:document.querySelectorAll('.inv6 tbody tr').length,banner:!!document.querySelector('.banner'),res:document.querySelectorAll('.res6 li').length,nav:[...document.querySelectorAll('.tabs button, nav button')].map(b=>b.textContent.trim()).filter(Boolean).slice(0,14).join('|')})")
    pg.screenshot(path='/home/claude/shots/v6/staff-stock.png')
    b.close()
print(json.dumps(out,ensure_ascii=False,indent=1)); print('ERRORS',errs[:8])
