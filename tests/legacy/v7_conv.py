"""V7 conversation tests: real customer phrasing in English and Arabic against the guided (scripted) runtime.
Checks memory, no repeated questions, real design changes, prices, locks, invalid designs, interruptions,
and that each reply is spoken once (simulated speech engine)."""
import json, sys, re
from playwright.sync_api import sync_playwright
MOCK = r"""(() => { window.__utt = []; const ss = { speaking: false, getVoices: () => [{ name: 'Mock', lang: 'en-GB', localService: true }, { name: 'MockAr', lang: 'ar-SA', localService: true }], speak(u) { window.__utt.push({ t: u.text, at: Date.now() }); ss.speaking = true; setTimeout(() => u.onstart && u.onstart({}), 5); setTimeout(() => { ss.speaking = false; u.onend && u.onend({}); }, 60); }, cancel() { ss.speaking = false; window.__cancel = (window.__cancel || 0) + 1; }, pause() { }, resume() { } };
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; })();"""
EN = ["I want a modern walnut kitchen with cream countertops, a large island, plenty of storage and a budget of 7,000 JOD. My room is five by four metres.",
      "Actually, make it cheaper.", "Don't change the island.", "Keep the walnut but change the countertop.", "Show me what it looks like from inside.",
      "Add more storage without increasing the budget.", "Can you show me another layout?", "Stop speaking.", "Repeat your last answer."]
AR = ["بدي مطبخ مودرن خشب جوز مع سطح كريمي وجزيرة كبيرة وتخزين كثير، والميزانية 7,000 دينار. الغرفة 5 في 4 متر.",
      "خليه أرخص.", "لا تغير الجزيرة.", "خلي الجوز بس غير السطح.", "ورجيني كيف شكله من الداخل.", "زيد التخزين بدون ما يزيد السعر.", "ممكن تورجيني مخطط ثاني؟", "اسكت", "كرر"]
def run(lang, turns):
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = b.new_context(viewport={'width': 1366, 'height': 900}); ctx.add_init_script(MOCK); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('http://127.0.0.1:8765/index.html#studio'); pg.wait_for_timeout(900)
        if lang == 'ar': pg.evaluate("()=>window.ELKA.setLang('ar')"); pg.wait_for_timeout(600)
        pg.evaluate("()=>{const E=window.ELKA;E.S.vx.activated=true;E.S.vx.auto=true;E.Voice.setMode('live')}")
        for i, tx in enumerate(turns):
            st = pg.evaluate("""async(tx)=>{const E=window.ELKA,p=E.S.project,n0=E.S.chat.length,u0=window.__utt.length,b={total:E.total(p),cab:p.cabMat,top:p.counterMat,lay:p.layout,isl:(p.modules.find(m=>m.type==='island'&&!m.pen)||{}).w||0,st:p.modules.filter(m=>['tall','coffee'].includes(m.type)).length+p.modules.filter(m=>m.type!=='island').reduce((a,m)=>a+m.w,0)/1000};
               const m=await E.Agent.send(tx); await new Promise(r=>setTimeout(r,900));
               const a={total:E.total(p),cab:p.cabMat,top:p.counterMat,lay:p.layout,isl:(p.modules.find(m=>m.type==='island'&&!m.pen)||{}).w||0,st:p.modules.filter(m=>['tall','coffee'].includes(m.type)).length+p.modules.filter(m=>m.type!=='island').reduce((a,m)=>a+m.w,0)/1000};
               const sp=E.Voice.events.filter(e=>e.k==='speak').map(e=>e.v.split(' ')[0]); const dupIds=sp.filter((x,i)=>x&&sp.indexOf(x)!==i);
               return {msgs:E.S.chat.length-n0,reply:m?m.text:null,steps:m&&m.steps?m.steps.map(s=>s.k+':'+s.s).join(','):'',b,a,locks:Object.keys(p.locks||{}).join(','),k3:!!E.S.k3,route:E.S.route,errs:E.validate(p,0).filter(x=>x.sev==='err').length,dupSpoken:dupIds,utt:window.__utt.length-u0,state:E.Voice.state}}""", tx)
            out.append((tx, st))
        res = {'errors': errs[:3]}
        b.close()
    return out, res
for lang, turns in (('en', EN), ('ar', AR)):
    o, r = run(lang, turns)
    print('=====', lang, r)
    for tx, s in o:
        print('>', tx[:70]); print('   msgs', s['msgs'], '| locks', s['locks'], '| route', s['route'], 'k3', s['k3'], '| invalid', s['errs'], '| spoken dup', s['dupSpoken'], '| utt', s['utt'])
        print('   before', s['b']); print('   after ', s['a']); print('   steps', s['steps']); print('   reply', (s['reply'] or '—').replace('\n', ' ')[:330])
