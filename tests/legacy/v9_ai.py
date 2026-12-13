"""ELKA AI V9 — genuine-AI plumbing with a stand-in for the platform's `sample` capability.
This proves consent, labelling, the system prompt, the tool layer, memory, transactions and the fallback.
It does NOT prove conversation quality: that needs the real model inside Claude (see AI-CAPABILITY-REPORT)."""
import sys
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/index.html'
OK, BAD = [], []
def check(name, cond, info=''):
    (OK if cond else BAD).append(name + ('' if cond else '  -> ' + str(info)[:400]))

MOCK = """()=>{const E=window.ELKA;window._calls=[];window._script=[];window._fail=null;
  E.CAP.sample=async(msgs,opts)=>{ if(window._fail){const f=window._fail;window._fail=null;throw f;}
    const names=(opts.tools||[]).map(t=>t.name), res=[]; window._calls.push({msgs:JSON.parse(JSON.stringify(msgs)),tools:names});
    for(const st of window._script){const tl=opts.tools.find(t=>t.name===st[0]); res.push([st[0], tl?await tl.execute(st[1]):{error:'no tool'}]);}
    window._last=res; const tx=window._reply||'Done.'; opts.onText&&opts.onText({text:tx}); return {text:tx,truncated:false};};}"""

with sync_playwright() as P:
    b = P.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    # outside Claude: no sample -> labelled scripted assistant
    pg.goto(URL + '#studio'); pg.wait_for_timeout(1500)
    st = pg.evaluate("()=>{const n=document.getElementById('ai9-state');return n?n.innerText:''}")
    check('outside Claude: banner says scripted, not AI', 'Scripted assistant' in st and 'not AI' in st, st)
    r = pg.evaluate("async()=>{const m=await window.ELKA.Agent.send('hello, I need a kitchen');return m&&m.src}")
    check('outside Claude: answered by the scripted assistant', r == 'guided', r)
    # inside Claude: genuine AI available -> consent first
    pg.evaluate(MOCK); pg.wait_for_timeout(700)
    pg.evaluate("()=>{const E=window.ELKA;window._script=[['remember_customer_facts',{household:'family of five; grandmother lives with us',cooking:'daily Arabic cooking, a lot of frying',cleaning:'wants surfaces that are easy to clean'}],['update_requirements',{roomLengthCm:500,roomWidthCm:400,cabinetMaterial:'m-walnut',countertopMaterial:'m-quartz',storage:'high'}],['change_island',{action:'add'}],['get_engineering_summary',{}]];window._reply='I have planned a walnut kitchen with a quartz island.';}")
    pg.evaluate("()=>{window._p=window.ELKA.Agent.send('We are a family of five, my mother lives with us. Modern walnut kitchen with a large island, lots of storage, easy to clean.')}")
    pg.wait_for_timeout(600)
    check('consent: asked before the first message goes to Claude', pg.locator('[data-act=ai9yes]').count() == 1)
    check('consent: nothing sent before consent', pg.evaluate("()=>window._calls.length") == 0)
    pg.click('[data-act=ai9yes]'); pg.wait_for_timeout(2500)
    m = pg.evaluate("()=>{const c=window.ELKA.S.chat,m=c[c.length-1];return {src:m.src,text:m.text,diff:m.diff||[]}}")
    check('genuine AI: reply comes from Claude', m['src'] == 'claude', m)
    check('genuine AI: message labelled as AI', 'Claude' in pg.evaluate("()=>{const t=[...document.querySelectorAll('#chatlog .msg.bot .tag')].pop();return t?t.innerText:''}"))
    c0 = pg.evaluate("()=>window._calls[0]")
    sysmsg = c0['msgs'][0]['content']
    check('prompt: designer persona, no repeated self-introduction', 'senior interior designer' in sysmsg and 'never introduce yourself again' in sysmsg)
    check('prompt: asks one question at a time and remembers', 'ONE question' in sysmsg and 'remember_customer_facts' in sysmsg)
    check('prompt: contradictions and changes of mind handled', 'When requests conflict' in sysmsg and 'changes their mind' in sysmsg)
    check('prompt: prices and policies only from tools', 'Never estimate a price yourself' in sysmsg and 'search_company_info' in sysmsg)
    check('prompt: Arabic and English', 'Arabic' in sysmsg and 'English' in sysmsg)
    check('tools: V9 tools offered, 2020 status tool retired', all(t in c0['tools'] for t in ('remember_customer_facts', 'set_cabinet_width', 'get_engineering_summary', 'set_view')) and 'design_software_status' not in c0['tools'], c0['tools'])
    res = pg.evaluate("()=>window._last")
    check('tools: brief remembered', res[0][1].get('stored') and len(res[0][1]['stored']) == 3, res[0])
    check('tools: design built through tools', pg.evaluate("()=>window.ELKA.S.project.modules.length") > 5)
    check('tools: engineering summary returns cabinet codes', res[3][1].get('cabinets') and res[3][1]['cabinets'][0]['code'] == 'C01', res[3][1])
    check('tools: design-changing results carry the revision', 'revision' in res[1][1], res[1])
    check('changes shown to the customer', len(m['diff']) > 0, m)
    # second turn: memory travels with every request
    pg.evaluate("()=>{window._script=[['get_project_summary',{}]];window._reply='Noted.';}")
    pg.evaluate("async()=>{await window.ELKA.Agent.send('What did I tell you about my family?')}"); pg.wait_for_timeout(800)
    c1 = pg.evaluate("()=>window._calls[window._calls.length-1]")
    check('memory: brief included in the next request', 'grandmother' in c1['msgs'][0]['content'], c1['msgs'][0]['content'][-400:])
    check('memory: conversation history included', any('family of five' in (x.get('content') or '') for x in c1['msgs'][1:]), '')
    check('consent: asked only once', pg.locator('[data-act=ai9yes]').count() == 0)
    # transactions: a width that collides is rolled back
    code = pg.evaluate("()=>{const m=window.ELKA.Mfg.model(window.ELKA.S.project);return m.cabs.find(c=>c.run==='N'&&['base','drawer','sink'].includes(c.type)).code}")
    rev0 = pg.evaluate("()=>window.ELKA.Mfg.rev(window.ELKA.S.project)")
    pg.evaluate(f"()=>{{window._script=[['set_cabinet_width',{{cabinet:'{code}',widthMm:1200}}]];window._reply='That width does not fit.';}}")
    pg.evaluate("async()=>{await window.ELKA.Agent.send('Make that cabinet 1200 wide')}"); pg.wait_for_timeout(800)
    res = pg.evaluate("()=>window._last")
    check('transaction: colliding change rolled back and reported', res[0][1].get('rolledBack') and pg.evaluate("()=>window.ELKA.Mfg.rev(window.ELKA.S.project)") == rev0, res)
    tx = pg.evaluate("""()=>{const E=window.ELKA,before=JSON.stringify(E.S.project.modules),f=E.AI9.txn('test',()=>{const m=E.S.project.modules;m[1].x=m[0].x;m[1].y=m[0].y;return {ok:true}});const r=f({});return {r,same:JSON.stringify(E.S.project.modules)===before}}""")
    check('transaction: any tool that breaks a rule is undone', tx['r'].get('rolledBack') and tx['same'], tx)
    tx2 = pg.evaluate("""()=>{const E=window.ELKA,before=JSON.stringify(E.S.project.modules),f=E.AI9.txn('test',()=>{E.S.project.modules.pop();throw new Error('boom')});const r=f({});return {r,same:JSON.stringify(E.S.project.modules)===before}}""")
    check('transaction: a tool that fails half-way is undone', tx2['r'].get('rolledBack') and tx2['same'], tx2)
    # view control by conversation
    pg.evaluate("()=>{window._script=[['set_view',{view:'technical'}]];window._reply='Here are the drawings.';}")
    pg.evaluate("async()=>{await window.ELKA.Agent.send('Show me the technical drawings')}"); pg.wait_for_timeout(900)
    check('view: the AI can open the technical drawings', pg.evaluate("()=>location.hash") == '#mfg')
    pg.goto(URL + '#studio'); pg.wait_for_timeout(800)
    # fallback when Claude is busy
    pg.evaluate("()=>{window._fail={code:'rate_limited'}}")
    fb = pg.evaluate("async()=>{const m=await window.ELKA.Agent.send('How much is it now?');return {src:m.src,why:m.why,text:m.text}}")
    check('fallback: scripted answer when Claude is rate-limited', fb['src'] == 'fallback' and fb['why'] == 'ai9.why.rate' and len(fb['text']) > 10, fb)
    lab = pg.evaluate("()=>{const t=[...document.querySelectorAll('#chatlog .msg.bot')].pop();return t?t.querySelector('.msg-h').innerText:''}")
    check('fallback: clearly labelled with the reason', 'Scripted fallback' in lab and 'busy' in lab, lab)
    pg.evaluate("()=>{window._fail={code:'not_granted'}}")
    fb2 = pg.evaluate("async()=>{const m=await window.ELKA.Agent.send('Add more storage');const m2=await window.ELKA.Agent.send('thanks');return {src:m.src,src2:m2.src,mode:window.ELKA.S.aiMode}}")
    check('fallback: refused access switches to the scripted assistant', fb2['src'] == 'fallback' and fb2['src2'] == 'guided' and fb2['mode'] == 'guided', fb2)
    # declining consent
    pg2 = ctx.new_page(); pg2.goto(URL + '#studio'); pg2.wait_for_timeout(1200)
    pg2.evaluate("()=>localStorage.removeItem('elka.ai9')"); pg2.evaluate(MOCK); pg2.wait_for_timeout(600)
    pg2.evaluate("()=>{window._p=window.ELKA.Agent.send('I need a wardrobe')}"); pg2.wait_for_timeout(500)
    pg2.click('[data-act=ai9no]'); pg2.wait_for_timeout(900)
    d = pg2.evaluate("()=>({src:window.ELKA.S.chat[window.ELKA.S.chat.length-1].src,calls:window._calls.length,dec:localStorage.getItem('elka.ai9')})")
    check('consent declined: nothing sent to Claude, scripted answer, choice remembered', d['src'] == 'guided' and d['calls'] == 0 and d['dec'] == 'guided', d)
    # Arabic
    pg2.evaluate("()=>{const E=window.ELKA;localStorage.setItem('elka.ai9','claude');E.S.aiMode='claude';E.S.aiModeChosen=false;E.S.lang='ar';E.render()}"); pg2.wait_for_timeout(600)
    ar = pg2.evaluate("()=>{const n=document.getElementById('ai9-state');return n?n.innerText:''}")
    check('arabic: AI status translated', 'ذكاء اصطناعي حقيقي' in ar, ar)
    check('no page errors', not errs, errs)
    b.close()

print('\n'.join('PASS ' + x for x in OK)); print('\n'.join('FAIL ' + x for x in BAD))
print('%d passed, %d failed' % (len(OK), len(BAD)))
sys.exit(1 if BAD else 0)
