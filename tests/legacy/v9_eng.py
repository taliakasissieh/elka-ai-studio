"""ELKA AI V9 — engineering consistency, manufacturing outputs, approvals and revision protection.
Everything is produced by the running application from a design made through the assistant. Nothing is hardcoded."""
import json, sys
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/index.html'
OK, BAD = [], []
def check(name, cond, info=''):
    (OK if cond else BAD).append(name + ('' if cond else '  -> ' + str(info)[:400]))

SNAP = """()=>{const E=window.ELKA,p=E.S.project,M=E.Mfg,m=M.model(p),n=M.nest(m),b=M.bom(m,n);
  return {rev:m.rev,total:E.total(p),cabs:m.cabs.map(c=>({code:c.code,type:c.type,W:c.W,H:c.H,D:c.D,run:c.run,mid:c.mid})),
    parts:m.parts.map(x=>({id:x.id,L:x.L,W:x.W,T:x.T,qty:x.qty,mat:x.mat,grain:x.grain})),nPanels:m.parts.reduce((a,x)=>a+x.qty,0),
    sheets:n.groups.map(g=>[g.mat,g.T,g.sheets.length,g.pieces]),nestErr:n.errors,tops:m.runs.tops.map(w=>[w.id,w.L,w.D]),hw:b.hw.map(h=>[h.k,h.n]),
    cut:M.cutCSV(m),sched:M.schedCSV(m),blend:M.blenderScene(p).boxes.length,valid:m.valid,mods:p.modules.map(x=>[x.id,x.type,x.w,x.x,x.y]),
    state:M.state(p).map(s=>[s.stage,s.ok,s.outdated])}}"""

def nest_valid(pg):
    return pg.evaluate("""()=>{const E=window.ELKA,M=E.Mfg,m=M.model(E.S.project),n=M.nest(m),R=m.rules,SL=R.sheetL-2*R.sheetMargin,SW=R.sheetW-2*R.sheetMargin,k=R.kerf,out=[];
      let placed=0; const grain={}; m.parts.forEach(x=>{grain[x.id]=!!x.grain});
      n.groups.forEach(g=>g.sheets.forEach(sh=>{const it=sh.items; placed+=it.length;
        it.forEach(a=>{ if(a.x<0||a.y<0||a.x+a.w>SL+0.01||a.y+a.h>SW+0.01) out.push('outside '+a.id); if(a.rot&&a.grain) out.push('grain rotated '+a.id);
          it.forEach(b=>{ if(a===b) return; const ox=Math.min(a.x+a.w+k,b.x+b.w+k)-Math.max(a.x,b.x), oy=Math.min(a.y+a.h+k,b.y+b.h+k)-Math.max(a.y,b.y);
            if(ox>k+0.01&&oy>k+0.01) out.push('overlap '+a.id+' '+b.id); }); }); }));
      const want=m.parts.reduce((a,x)=>a+x.qty,0)-n.errors.length; if(placed!==want) out.push('placed '+placed+' of '+want); return out.slice(0,8);}""")

def svgs_valid(pg):
    return pg.evaluate("""()=>{const bad=[];document.querySelectorAll('svg.td9').forEach((s,i)=>{const d=new DOMParser().parseFromString(s.outerHTML,'image/svg+xml');
      if(d.querySelector('parsererror')) bad.push(i); if(/<span|undefined|NaN/.test(s.outerHTML)) bad.push('text'+i);}); return {n:document.querySelectorAll('svg.td9').length,bad};}""")

with sync_playwright() as P:
    b = P.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 900}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#studio'); pg.wait_for_timeout(1200)
    pg.evaluate("()=>{window.ELKA._saved=[];window.ELKA.saveFile=(f,d)=>{window.ELKA._saved.push([f,typeof d==='string'?d:'[blob]'])}}")
    # 1) the demonstration project through the real assistant
    pg.evaluate("async()=>{await window.ELKA.Agent.send('I want a modern walnut kitchen with cream quartz countertops and a large island. The room is 5 by 4 metres.');}"); pg.wait_for_timeout(2500)
    s0 = pg.evaluate(SNAP)
    check('demo: kitchen designed through the assistant', len(s0['cabs']) >= 10, s0['cabs'])
    check('demo: island present and split into factory-size units', sum(1 for c in s0['cabs'] if c['type'] == 'island') >= 2, [c for c in s0['cabs'] if c['type'] == 'island'])
    check('demo: no engineering errors', not [v for v in s0['valid'] if v['sev'] == 'err'], s0['valid'])
    check('demo: every panel fits a sheet', not s0['nestErr'], s0['nestErr'])
    check('demo: cutting layouts are valid guillotine placements', not nest_valid(pg), nest_valid(pg))
    check('demo: walnut fronts carry grain', all(x['grain'] for x in s0['parts'] if x['mat'].startswith('FRONT-WALNUT') and not x['id'].endswith('-DW')), '')
    check('demo: cut list has one row per panel', s0['cut'].count('\n') - 1 == len(s0['parts']), (s0['cut'].count('\n'), len(s0['parts'])))
    check('demo: Blender scene built from the same panels', s0['blend'] > 100, s0['blend'])
    # 2) one cabinet width: every output follows
    base = next(c for c in s0['cabs'] if c['type'] in ('drawer', 'base') and c['run'] in ('W', 'N', 'E', 'S'))
    code = base['code']
    r = pg.evaluate(f"()=>window.ELKA.Mfg.setWidth('{code}', {base['W'] - 100})")
    s1 = pg.evaluate(SNAP)
    c1 = next(c for c in s1['cabs'] if c['code'] == code)
    check('width: change applied', r.get('ok') and c1['W'] == base['W'] - 100, r)
    check('width: revision changed', s1['rev'] != s0['rev'])
    check('width: module (3D geometry source) changed', next(m for m in s1['mods'] if m[0] == base['mid'])[2] * 10 == base['W'] - 100)
    p0 = {x['id']: x for x in s0['parts'] if x['id'].startswith(code + '-')}; p1 = {x['id']: x for x in s1['parts'] if x['id'].startswith(code + '-')}
    check('width: bottom panel 100 mm narrower', p1[code + '-BT']['L'] == p0[code + '-BT']['L'] - 100, (p0.get(code + '-BT'), p1.get(code + '-BT')))
    check('width: fronts narrower', all(p1[k]['W' if '-DR' in k else 'L'] < p0[k]['W' if '-DR' in k else 'L'] for k in p1 if '-DR' in k or '-DF' in k), '')
    check('width: price changed', s1['total'] != s0['total'], (s0['total'], s1['total']))
    check('width: countertop length follows', s1['tops'] != s0['tops'], (s0['tops'], s1['tops']))
    check('width: cut list changed', s1['cut'] != s0['cut'])
    check('width: cabinet schedule changed', s1['sched'] != s0['sched'])
    pg.goto(URL + '#mfg'); pg.wait_for_timeout(500)
    pg.evaluate("()=>{window.ELKA.S.m9tab='drawings';window.ELKA.render()}"); pg.wait_for_timeout(500)
    sv = svgs_valid(pg); check('drawings: all SVG drawings are well-formed', sv['n'] >= 3 and not sv['bad'], sv)
    el = pg.evaluate(f"()=>[...document.querySelectorAll('svg.td9')].some(s=>s.textContent.includes('{code}')&&s.textContent.includes('{base['W'] - 100}'))")
    check('width: elevation shows the new width', el)
    pg.evaluate("()=>{window.ELKA.S.m9tab='cabinets';window.ELKA.render()}"); pg.wait_for_timeout(300)
    sv = svgs_valid(pg); check('drawings: cabinet front/section/exploded well-formed', sv['n'] >= 1 and not sv['bad'], sv)
    # 3) invalid widths are refused; colliding widths are rolled back
    r_rng = pg.evaluate(f"()=>window.ELKA.Mfg.setWidth('{code}', 90)")
    r_no = pg.evaluate("()=>window.ELKA.Mfg.setWidth('C99', 600)")
    nb = next(c for c in s1['cabs'] if c['run'] == 'N' and c['type'] in ('base', 'drawer', 'sink'))
    r_col = pg.evaluate(f"()=>window.ELKA.Mfg.setWidth('{nb['code']}', 1200)")
    s2 = pg.evaluate(SNAP)
    check('invalid: width below minimum refused', r_rng.get('error') == 'range', r_rng)
    check('invalid: unknown cabinet refused', r_no.get('error') == 'noCabinet', r_no)
    check('invalid: colliding width rolled back', r_col.get('error') == 'invalid' and r_col.get('rolledBack') and s2['rev'] == s1['rev'], r_col)
    # 4) island resize
    r_is = pg.evaluate("()=>window.ELKA.Agent.Tools.island({action:'resize',widthCm:180})")
    s3 = pg.evaluate(SNAP)
    isl0 = [c for c in s1['cabs'] if c['type'] == 'island']; isl1 = [c for c in s3['cabs'] if c['type'] == 'island']
    check('island: resize changes the island units', sum(c['W'] for c in isl1) == 1800 and sum(c['W'] for c in isl0) != 1800, (isl0, isl1, r_is))
    ti0 = [t for t in s1['tops'] if t[0].startswith('W-I')]; ti1 = [t for t in s3['tops'] if t[0].startswith('W-I')]
    check('island: island countertop follows', ti1 and ti1[0][1] == 1800 + 40, (ti0, ti1))
    check('island: cutting still valid', not nest_valid(pg) and not s3['nestErr'], (nest_valid(pg), s3['nestErr']))
    # 5) whole room
    pg.evaluate("()=>window.ELKA.Agent.Tools.update({roomLengthCm:600,roomWidthCm:450})")
    s4 = pg.evaluate(SNAP)
    check('room: new room regenerates cabinets and every output', s4['rev'] != s3['rev'] and s4['cut'] != s3['cut'] and s4['total'] != s3['total'], (len(s3['cabs']), len(s4['cabs'])))
    check('room: still no engineering errors', not [v for v in s4['valid'] if v['sev'] == 'err'], s4['valid'])
    # 6) material change
    pg.evaluate("()=>window.ELKA.Agent.Tools.update({cabinetMaterial:'m-oak'})")
    s5 = pg.evaluate(SNAP)
    check('material: front codes follow the material', any(x['mat'].startswith('FRONT-OAK') for x in s5['parts']) and not any(x['mat'].startswith('FRONT-WALNUT') for x in s5['parts']))
    check('material: cutting groups follow', any(g[0].startswith('FRONT-OAK') for g in s5['sheets']))
    check('material: price follows', s5['total'] != s4['total'])
    pg.evaluate("()=>window.ELKA.Agent.Tools.update({cabinetMaterial:'m-lacquer',cabinetColour:'ivory'})")
    s5b = pg.evaluate(SNAP)
    check('material: painted fronts have no grain', not any(x['grain'] for x in s5b['parts'] if x['mat'].startswith('FRONT-')), '')
    pg.evaluate("()=>window.ELKA.Agent.Tools.update({cabinetMaterial:'m-walnut'})")
    # 7) approvals and revision protection
    a = pg.evaluate("()=>{const E=window.ELKA,M=E.Mfg,p=E.S.project; E.S.staff.authed=false; const out={};out.site0=M.approve(p,'site');out.cust=M.approve(p,'customer');out.site1=M.approve(p,'site');out.st=M.state(p).map(s=>[s.stage,s.ok]);return out}")
    check('approval: site check cannot come before the customer', a['site0'].get('error') == 'order', a['site0'])
    check('approval: customer approval works without staff', a['cust'].get('ok'), a['cust'])
    check('approval: site verification needs staff', a['site1'].get('error') == 'staff', a['site1'])
    check('approval: customer approval alone does not release', not dict(a['st'])['released'], a['st'])
    s6 = pg.evaluate(SNAP); cb = next(c for c in s6['cabs'] if c['type'] in ('drawer', 'base') and c['run'] in ('W', 'N', 'E', 'S'))
    pg.evaluate(f"()=>window.ELKA.Mfg.setWidth('{cb['code']}', {cb['W'] - 50})")
    st = pg.evaluate("()=>window.ELKA.Mfg.state(window.ELKA.S.project).map(s=>[s.stage,s.ok,s.outdated])")
    check('revision: a change makes the customer approval outdated', st[1][1] is False and st[1][2] is True, st)
    # staff path through the real PIN screen
    pg.goto(URL + '#staff'); pg.wait_for_timeout(500); pg.fill('#pin', '1234'); pg.click('#pinf button'); pg.wait_for_timeout(500)
    # V11 rule kept in V12: the demo PIN cannot approve; only a real staff account on the showroom server can
    d0 = pg.evaluate("()=>window.ELKA.Mfg.approve(window.ELKA.S.project,'site')")
    check('approval: demo PIN alone cannot approve manufacturing stages', not d0.get('ok'), d0)
    pg.evaluate("()=>{const E=window.ELKA;E._envSave=[E.ENV.mode,E.Store.mode];E.ENV.mode='local';E.Store.mode='server';E.S.staff.user={username:'test-designer',role:'designer'}}")
    a2 = pg.evaluate("()=>{const E=window.ELKA,M=E.Mfg,p=E.S.project,o={};['customer','site','technical','mfgspec'].forEach(s=>o[s]=M.approve(p,s));o.rel=M.approve(p,'released');return o}")
    check('approval: staff stages approved in order', all(a2[k].get('ok') for k in ('customer', 'site', 'technical', 'mfgspec')), a2)
    check('approval: release blocked while rules are demonstration values', a2['rel'].get('error') == 'demoRules', a2['rel'])
    pg.evaluate("()=>{const E=window.ELKA;E.S.settings.mfgRules=Object.assign({},E.S.settings.mfgRules||{},{confirmedBy:'TEST ONLY — not a real confirmation',confirmedAt:Date.now()})}")
    a3 = pg.evaluate("()=>{const E=window.ELKA,M=E.Mfg,p=E.S.project,r=M.approve(p,'released'),wo=M.workOrder(p);return {r,wo:wo&&{id:wo.id,rev:wo.rev,status:wo.data.status,cabs:wo.data.cabinets.length},rev:M.rev(p),mm:!!M.mismatch(p)}}")
    check('release: work order created for the approved revision', a3['r'].get('ok') and a3['wo'] and a3['wo']['rev'] == a3['rev'] and a3['wo']['status'] == 'released' and not a3['mm'], a3)
    s7 = pg.evaluate(SNAP); cc = next(c for c in s7['cabs'] if c['type'] in ('drawer', 'base') and c['run'] in ('W', 'N', 'E', 'S'))
    pg.evaluate(f"()=>window.ELKA.Mfg.setWidth('{cc['code']}', {cc['W'] + 50})")
    a4 = pg.evaluate("()=>{const E=window.ELKA,M=E.Mfg,p=E.S.project;return {mm:!!M.mismatch(p),st:M.state(p).map(s=>[s.stage,s.ok,s.outdated])}}")
    check('revision: a change after release flags the work order as mismatched', a4['mm'], a4)
    check('revision: all approvals after the change are outdated', all(not s[1] for s in a4['st'][1:]) and a4['st'][5][2], a4['st'])
    pg.goto(URL + '#mfg'); pg.wait_for_timeout(500)
    check('revision: mismatch banner shown', pg.locator('.err9').count() > 0)
    pg.evaluate("()=>{const E=window.ELKA;delete E.S.settings.mfgRules.confirmedBy}")
    pg.evaluate("()=>{const E=window.ELKA;if(E._envSave){E.ENV.mode=E._envSave[0];E.Store.mode=E._envSave[1];}}")
    # 8) exports
    pg.evaluate("()=>{const A=window.ELKA.ACT;['cut','bom','hw','sched','nest'].forEach(v=>A.m9csv({dataset:{v}}));A.m9json();A.m9pkg();A.m9pdf();A.m9blend()}"); pg.wait_for_timeout(300)
    saved = pg.evaluate("()=>window.ELKA._saved.map(([f,d])=>[f,d.length,d.slice(0,120)])")
    names = [x[0] for x in saved]
    check('exports: CSV, JSON, package, drawings and Blender scene saved', len(saved) >= 9 and any(n.endswith('cut-list.csv') for n in names) and any(n.endswith('manufacturing.json') for n in names) and any(n.endswith('production-package.html') for n in names) and any(n.endswith('blender-scene.json') for n in names), names)
    js = pg.evaluate("()=>JSON.parse(window.ELKA._saved.find(x=>x[0].endsWith('manufacturing.json'))[1])")
    check('exports: JSON is preliminary, in mm, with no machine code', js['status'] == 'preliminary' and js['units'] == 'mm' and 'CNC' in js['note'], {k: js[k] for k in ('status', 'units', 'note')})
    pk = pg.evaluate("()=>window.ELKA._saved.find(x=>x[0].endsWith('production-package.html'))[1]")
    check('exports: package marked preliminary and lists every cabinet', 'NOT RELEASED' in pk and all(c['code'] in pk for c in pg.evaluate(SNAP)['cabs']))
    # 9) Arabic
    pg.evaluate("()=>{const E=window.ELKA;E.S.lang='ar';document.documentElement.lang='ar';document.documentElement.dir='rtl';for(const t of ['overview','cabinets','drawings','parts','cutting','workorder']){E.S.m9tab=t;E.render(); if(/m9\\.|ai9\\.|r9\\./.test(document.querySelector('main')?document.querySelector('main').innerText:document.body.innerText)) {window._arMiss=t;break;}}}")
    check('arabic: every technical tab translated', pg.evaluate("()=>!window._arMiss"), pg.evaluate("()=>window._arMiss"))
    pg.screenshot(path='/home/claude/shots/v9/mfg-ar.png')
    check('no page errors', not errs, errs)
    b.close()

print('\n'.join('PASS ' + x for x in OK)); print('\n'.join('FAIL ' + x for x in BAD))
print('%d passed, %d failed' % (len(OK), len(BAD)))
sys.exit(1 if BAD else 0)
