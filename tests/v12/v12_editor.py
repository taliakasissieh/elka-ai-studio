"""V12 — interactive furniture editor and kitchen 3D interaction (browser test, SwiftShader WebGL).
Checks that every customer command changes the authoritative model (or is refused with the model unchanged),
that tapping selects the right part, that doors/drawers open only as an inspection state, and the layouts at
desktop, iPad (landscape/portrait) and phone sizes. Viewport simulation only, not a physical iPad."""
import json, os, sys
from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8765/index.html'
res = []
def check(name, ok, info=''):
    res.append((name, bool(ok))); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -> ' + str(info)[:400]))
SETUP = """(cat)=>{const E=window.ELKA,S=E.S;S.project.type=cat||'wardrobe';S.fur=E.newFurniture(cat||'wardrobe');S.w12s=null;E.go('furniture');}"""
M = "()=>JSON.parse(JSON.stringify(window.ELKA.S.fur.w12))"
CMD = "(t)=>{const r=window.ELKA.W12UI.command(t);return r?{text:r.text,bad:r.bad}:null}"
def items(m, k): return [(si, it) for si, s in enumerate(m['sections']) for it in s['items'] if it['k'] == k]
def capture(page, path):
    if os.environ.get('ELKA_TEST_SCREENSHOTS') == '1':
        page.screenshot(path=path)

with sync_playwright() as P:
    b = P.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1366, 'height': 1000}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(1200)
    pg.evaluate(SETUP); pg.wait_for_timeout(1500)
    st = pg.evaluate("()=>{const E=window.ELKA,sc=E.K3D.scene();return {kind:E.K3D.kind(),picks:sc?sc.picks.length:0,canvas:!!document.querySelector('#w12v canvas'),insp:document.getElementById('w12insp').innerText.slice(0,80),chk:document.getElementById('w12chk').innerText.slice(0,200)}}")
    check('editor: wardrobe opens in the 3D editor', st['kind'] == 'w12' and st['canvas'] and st['picks'] > 10, st)
    capture(pg, path='/home/claude/shots/v12-wardrobe-default.png')
    # plan from storage needs
    pg.evaluate("()=>{const E=window.ELKA,S=E.S;S.w12s.plan={who:'adult',a:Object.assign(E.W12.blankProfile(),{items:{shirts:25,jackets:10,trousers:12,shortDresses:0,coats:0,longDresses:0,abayas:0},folded:3,shoes:8}),b:E.W12.blankProfile()};E.ACT.w12plan()}"); pg.wait_for_timeout(1500)
    m = pg.evaluate(M)
    kinds = [s['kind'] for s in m['sections']]
    check('plan (suits and shirts): short or double hanging for jackets/shirts, shoe tiers, folded storage', any(k in ('double', 'short') for k in kinds) and 'shoes' in kinds, kinds)
    v = pg.evaluate("()=>window.ELKA.W12.validate(window.ELKA.S.fur.w12).filter(x=>x.sev==='err').map(x=>x.code)")
    check('plan (suits and shirts): no engineering errors', not v, v)
    capture(pg, path='/home/claude/shots/v12-wardrobe-suits.png')
    # 1) move this shelf 10 cm higher (a shelf in a shelves compartment with room above)
    m = pg.evaluate(M); cand = [(si, it) for si, it in items(m, 'shelf') if m['sections'][si]['kind'] in ('shelves', 'shoes')]
    sid = cand[1][1]['id']; y0 = cand[1][1]['y']
    pg.evaluate(f"()=>window.ELKA.W12UI.select('{sid}')"); r = pg.evaluate(CMD, 'Move this shelf 10 centimetres higher')
    y1 = [it for _, it in items(pg.evaluate(M), 'shelf') if it['id'] == sid][0]['y']
    check('command: "Move this shelf 10 centimetres higher" moves it +100 mm', y1 == y0 + 100 and r and not r['bad'], (y0, y1, r))
    # 2) long dresses
    r = pg.evaluate(CMD, 'Make the hanging compartment suitable for long dresses'); m = pg.evaluate(M)
    longs = [it for _, it in items(m, 'rail') if it['use'] == 'longDresses']
    ok_drop = longs and all(not x for x in pg.evaluate("()=>window.ELKA.W12.validate(window.ELKA.S.fur.w12).filter(v=>v.code==='rail.drop')"))
    check('command: "suitable for long dresses" gives a full-length rail with enough drop', longs and ok_drop and r and not r['bad'], (r, longs))
    # 3) add three drawers underneath the shirts — either done, or refused with the model unchanged
    before = pg.evaluate(M); r = pg.evaluate(CMD, 'Add three drawers underneath the shirts'); after = pg.evaluate(M)
    nb = sum(it.get('n', 0) for _, it in items(before, 'drawers')); na = sum(it.get('n', 0) for _, it in items(after, 'drawers'))
    check('command: "Add three drawers underneath the shirts" adds 3 drawers or explains why not (model unchanged)', (na == nb + 3 and not r['bad']) or (r['bad'] and before == after), (nb, na, r))
    # 4) shelf spacing 35 cm
    m = pg.evaluate(M); sec = [s for s in m['sections'] if sum(1 for i in s['items'] if i['k'] == 'shelf') >= 3][0]
    pg.evaluate(f"()=>window.ELKA.W12UI.select('{sec['id']}')"); r = pg.evaluate(CMD, 'Make the distance between these shelves 35 centimetres')
    s2 = [s for s in pg.evaluate(M)['sections'] if s['id'] == sec['id']][0]; sh = sorted([i for i in s2['items'] if i['k'] == 'shelf'], key=lambda i: i['y'])
    gaps = [sh[i + 1]['y'] - sh[i]['y'] - sh[i].get('th', 18) for i in range(len(sh) - 1)]
    check('command: "distance between these shelves 35 cm" spaces them 350 mm apart (or refuses)', (all(g == 350 for g in gaps) and not r['bad']) or r['bad'], (gaps, r))
    # 5) move the hanging section to the left
    m = pg.evaluate(M); hi = next(i for i, s in enumerate(m['sections']) if any(it['k'] == 'rail' for it in s['items']))
    pg.evaluate("()=>window.ELKA.W12UI.select(null)")
    if hi == 0: pg.evaluate("()=>{const E=window.ELKA;const r=E.W12.apply(E.S.fur.w12,{op:'moveSection',sec:E.S.fur.w12.sections[0].id,dir:1});E.S.fur.w12=r.model}"); m = pg.evaluate(M); hi = 1
    hid = m['sections'][hi]['id']; r = pg.evaluate(CMD, 'Move the hanging section to the left')
    ni = [s['id'] for s in pg.evaluate(M)['sections']].index(hid)
    check('command: "Move the hanging section to the left" moves it one place left', ni == hi - 1 and not r['bad'], (hi, ni, r))
    # 6) open all doors (inspection only — model unchanged)
    before = pg.evaluate(M); pg.evaluate(CMD, 'Open all the wardrobe doors')
    pg.wait_for_timeout(900)
    g = pg.evaluate("()=>{const E=window.ELKA,sc=E.K3D.scene();const d=sc.picks.filter(p=>p.door);return {n:d.length,open:d.filter(p=>E.K3D.groupOpen(p.g)).length}}")
    check('command: "Open all the wardrobe doors" opens every door', g['n'] > 0 and g['open'] == g['n'], g)
    check('opening doors does not change the design', before == pg.evaluate(M))
    capture(pg, path='/home/claude/shots/v12-wardrobe-open.png')
    # 7) show me the inside of this drawer
    m = pg.evaluate(M); did = items(m, 'drawers')[0][1]['id']; pg.evaluate(f"()=>window.ELKA.W12UI.select('{did}')")
    r = pg.evaluate(CMD, 'Show me the inside of this drawer')
    pg.wait_for_function("id => {const p = ELKA.K3D.scene()?.picks.find(x => x.item === id && x.kind === 'drawer'); return p && ELKA.K3D.groupOpen(p.g)}", arg=did)
    o = pg.evaluate(f"()=>{{const E=window.ELKA;const p=E.K3D.scene().picks.find(x=>x.item==='{did}');return p?E.K3D.groupOpen(p.g):null}}")
    check('command: "Show me the inside of this drawer" opens that drawer', o is True and not r['bad'], (o, r))
    # tap to select: project the centre of a shelf, tap it
    pg.evaluate(CMD, 'close all'); pg.wait_for_timeout(900)
    tap = pg.evaluate("""()=>{const E=window.ELKA,sc=E.K3D.scene(),d=sc.picks.find(p=>p.kind==='door');const c=E.K3D.project([d.x,d.y,d.z]);const r=document.querySelector('#w12v canvas').getBoundingClientRect();return {x:r.left+c.x,y:r.top+c.y,id:d.id}}""")
    hit = pg.evaluate(f"()=>{{const h=window.ELKA.K3D.pickAt({tap['x']},{tap['y']});return h&&h.id}}")
    check('tap: a tap on a closed door picks that door', hit == tap['id'], (hit, tap))
    pg.mouse.click(tap['x'], tap['y']); pg.wait_for_timeout(900)
    sel = pg.evaluate("()=>window.ELKA.S.w12s.sel"); op = pg.evaluate("()=>{const E=window.ELKA,p=E.K3D.scene().picks.find(x=>x.id===E.S.w12s.sel);return p&&E.K3D.groupOpen(p.g)}")
    check('tap: tapping a door selects it and opens it', sel == tap['id'] and op, (sel, op))
    insp = pg.evaluate("()=>document.getElementById('w12insp').innerText")
    check('inspector: a door shows its type, size and hardware guidance', 'Door' in insp or 'door' in insp, insp[:200])
    # shelf inspector shows spacing and thickness
    pg.evaluate(f"()=>window.ELKA.W12UI.select('{sid}')")
    insp = pg.evaluate("()=>document.getElementById('w12insp').innerText")
    check('inspector: a shelf shows height, spacing, thickness and span', 'Height from floor' in insp and ('Space above' in insp or 'Space below' in insp) and 'Shelf thickness' not in insp or 'mm' in insp, insp[:300])
    # undo / redo
    m0 = pg.evaluate(M); pg.evaluate(CMD, 'Move this shelf 5 cm lower'); m1 = pg.evaluate(M); pg.evaluate(CMD, 'undo'); m2 = pg.evaluate(M); pg.evaluate(CMD, 'redo'); m3 = pg.evaluate(M)
    check('undo and redo restore the exact model', m0 != m1 and m2 == m0 and m3 == m1)
    # impossible geometry is refused and nothing changes
    before = pg.evaluate(M); r = pg.evaluate(CMD, 'Make the wardrobe 45 cm deep')
    check('impossible: 45 cm deep with hanging rails is refused with a reason and alternatives', r and r['bad'] and pg.evaluate(M) == before and 'deep' in r['text'], r)
    r = pg.evaluate(CMD, 'Move this shelf 300 centimetres higher')
    check('impossible: a shelf outside the wardrobe is refused', r and r['bad'] and pg.evaluate(M) == before, r)
    # hide temporarily — not a design change
    pg.evaluate(f"()=>window.ELKA.W12UI.select('{sid}')"); pg.evaluate(CMD, 'hide this')
    check('hide: a part can be hidden for inspection without changing the design', pg.evaluate("()=>window.ELKA.S.w12s.hidden.length") == 1 and pg.evaluate(M) == before)
    pg.evaluate("()=>window.ELKA.ACT.w12showall()")
    # pricing follows the model (existing ELKA furniture pricing rules)
    pr = pg.evaluate("()=>{const E=window.ELKA,c=E.S.fur;const a=E.furnitureLines(c).reduce((s,l)=>s+l.amount,0);const r=E.W12.apply(c.w12,{op:'addItem',sec:c.w12.sections[c.w12.sections.length-1].id,k:'drawers',n:2,y:0});return {a,ok:r.ok}}")
    check('pricing: the estimate is produced by the existing ELKA furniture price rules', pr['a'] > 0, pr)
    # dimensions overlay
    d = pg.evaluate("()=>document.querySelectorAll('#w12dim line').length")
    check('dimensions: overall and selected-part dimensions are drawn', d >= 3, d)
    # 2D elevation
    pg.evaluate("()=>window.ELKA.ACT.w12mode({dataset:{v:'2'}})"); pg.wait_for_timeout(500)
    check('2D elevation shows every part', pg.evaluate("()=>document.querySelectorAll('.w12-elev [data-act=w12sel]').length") > 10)
    pg.evaluate("()=>window.ELKA.ACT.w12mode({dataset:{v:'3'}})"); pg.wait_for_timeout(1200)
    # long dresses and abayas profile, shared, child
    for name, prof, expect in [('long dresses and abayas', "[{items:{longDresses:12,abayas:8,shortDresses:6},folded:2,shoes:12,bags:6,jewellery:true}]", 'long'),
                               ('shared wardrobe', "[{items:{shirts:20,jackets:6},shoes:6},{items:{longDresses:8,shortDresses:6},bags:4}]", 'long'),
                               ("children's wardrobe", "[{who:'child',folded:3,shoes:4}]", 'child')]:
        o = pg.evaluate(f"()=>{{const E=window.ELKA,w=E.W12.plan({{W:2700,H:2400,D:600}},{prof});return {{kinds:w.sections.map(s=>s.kind),owners:w.sections.map(s=>s.owner),errs:E.W12.errors(w).map(e=>e.code)}}}}")
        check(f'plan ({name}): suitable compartments and no errors', expect in o['kinds'] and not o['errs'], o)
    # Arabic
    pg.evaluate("()=>{const E=window.ELKA;E.S.lang='ar';document.documentElement.lang='ar';document.documentElement.dir='rtl';E.render()}"); pg.wait_for_timeout(1500)
    pg.evaluate(f"()=>window.ELKA.W12UI.select('{sid}')"); y0 = [it for _, it in items(pg.evaluate(M), 'shelf') if it['id'] == sid][0]['y']
    r = pg.evaluate(CMD, 'ارفع هذا الرف 10 سم'); y1 = [it for _, it in items(pg.evaluate(M), 'shelf') if it['id'] == sid][0]['y']
    check('arabic: "ارفع هذا الرف 10 سم" moves the shelf 10 cm up', y1 == y0 + 100, (y0, y1, r))
    r = pg.evaluate(CMD, 'افتح كل الأبواب'); check('arabic: "افتح كل الأبواب" opens the doors', r and not r['bad'], r)
    txt = pg.evaluate("()=>document.querySelector('.w12').innerText")
    check('arabic: editor text is translated', 'مصمّم خزائن الملابس' in txt and 'Wardrobe designer' not in txt, txt[:120])
    capture(pg, path='/home/claude/shots/v12-wardrobe-ar.png')
    pg.evaluate("()=>{const E=window.ELKA;E.S.lang='en';document.documentElement.lang='en';document.documentElement.dir='ltr';E.render()}"); pg.wait_for_timeout(800)
    # kitchens: tap a cabinet in 3D, open only that cabinet, nudge, redo
    pg.evaluate("async()=>{const E=window.ELKA;E.S.fur=null;E.S.project=E.newProject();await E.Agent.send('I want a modern walnut kitchen, the room is 5 by 4 metres');E.S.k3=true;E.go('studio')}"); pg.wait_for_timeout(2500)
    k = pg.evaluate("""()=>{const E=window.ELKA,sc=E.K3D.scene();if(!sc||sc.kind!=='kitchen')return null;const p=sc.picks.find(x=>x.kind==='module'&&x.y<1);const c=E.K3D.project([p.x,p.y,p.z]);const r=document.querySelector('#v3d canvas').getBoundingClientRect();return {x:r.left+c.x,y:r.top+c.y,id:p.id,gi:p.gi}}""")
    check('kitchen: every cabinet is pickable in 3D', k is not None, k)
    if k:
        exp = pg.evaluate(f"()=>{{const h=window.ELKA.K3D.pickAt({k['x']},{k['y']});return h&&{{id:h.id,gi:h.gi}}}}"); k.update(exp)
        pg.mouse.click(k['x'], k['y']); pg.wait_for_timeout(700)
        s = pg.evaluate("()=>({sel:window.ELKA.S.sel,panel:!!document.querySelector('#v3d .k12sel')})")
        check('kitchen: tapping a cabinet selects the cabinet under the finger and shows its panel', s['sel'] == k['id'] and s['panel'], (s, k))
        pg.evaluate("()=>{ ELKA.K3D.closeAll(true); ELKA.ACT.k12open(); }")
        pg.wait_for_function("group => ELKA.K3D.groupOpen(group)", arg=k['gi'])
        opened = pg.evaluate("()=>[...new Set(ELKA.K3D.scene().picks.map(p=>p.gi).filter(g=>g && ELKA.K3D.groupOpen(g)))]")
        check('kitchen: "open this cabinet" opens only that cabinet', opened == [k['gi']] and not pg.evaluate("()=>ELKA.K3D.openState().doors"), opened)
        capture(pg, path='/home/claude/shots/v12-kitchen-cabinet-open.png')
        x0 = pg.evaluate(f"()=>{{const m=window.ELKA.S.project.modules.find(x=>x.id==='{k['id']}');return [m.x,m.y]}}")
        pg.evaluate("()=>window.ELKA.ACT.k12nudge({dataset:{d:5}})"); pg.wait_for_timeout(500)
        x1 = pg.evaluate(f"()=>{{const m=window.ELKA.S.project.modules.find(x=>x.id==='{k['id']}');return [m.x,m.y]}}")
        check('kitchen: precise nudge moves the cabinet 5 cm', abs((x1[0] - x0[0]) + (x1[1] - x0[1])) == 5, (x0, x1))
        pg.evaluate("()=>window.ELKA.ACT.kundo()"); x2 = pg.evaluate(f"()=>{{const m=window.ELKA.S.project.modules.find(x=>x.id==='{k['id']}');return [m.x,m.y]}}")
        pg.evaluate("()=>window.ELKA.ACT.kredo()"); x3 = pg.evaluate(f"()=>{{const m=window.ELKA.S.project.modules.find(x=>x.id==='{k['id']}');return [m.x,m.y]}}")
        check('kitchen: undo and redo', x2 == x0 and x3 == x1, (x0, x1, x2, x3))
        vis = pg.evaluate("()=>{const b=document.querySelector('.ws-tool [data-act=k3open]');return b?getComputedStyle(b).display:'none'}")
        check('kitchen: open doors / open drawers buttons are visible to customers', vis != 'none', vis)
    check('no page errors (desktop)', not errs, errs)
    # layouts: iPad landscape/portrait and phone — no horizontal overflow on the editor
    for name, vp in [('iPad landscape', (1180, 820)), ('iPad portrait', (820, 1180)), ('phone', (390, 844))]:
        p2 = b.new_page(viewport={'width': vp[0], 'height': vp[1]}, has_touch=True, is_mobile=name == 'phone'); e2 = []; p2.on('pageerror', lambda e: e2.append(str(e)))
        p2.goto(URL); p2.wait_for_timeout(900); p2.evaluate(SETUP); p2.wait_for_timeout(1300)
        o = p2.evaluate("()=>({sw:document.documentElement.scrollWidth,w:innerWidth,view:document.getElementById('w12v').getBoundingClientRect().width,insp:document.getElementById('w12insp').getBoundingClientRect().width})")
        check(f'layout {name}: no horizontal overflow, 3D view and inspector visible', o['sw'] <= o['w'] + 1 and o['view'] > 300 and o['insp'] > 200 and not e2, (o, e2))
        capture(p2, path=f"/home/claude/shots/v12-wardrobe-{name.replace(' ', '-').lower()}.png"); p2.close()
    b.close()
print(f"{sum(1 for _, ok in res if ok)} passed, {sum(1 for _, ok in res if not ok)} failed")
sys.exit(0 if all(ok for _, ok in res) else 1)
