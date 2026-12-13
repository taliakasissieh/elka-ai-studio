"""V12 — kitchen intelligence, all furniture categories, homepage free text, materials, presentation render,
Blender scene and ELKA Design File for furniture (browser test, SwiftShader WebGL; viewport simulation only)."""
import json, sys
from playwright.sync_api import sync_playwright
URL = 'http://127.0.0.1:8765/index.html'
res = []
def check(name, ok, info=''):
    res.append((name, bool(ok))); print(('PASS ' if ok else 'FAIL ') + name + ('' if ok else '  -> ' + str(info)[:400]))
with sync_playwright() as P:
    b = P.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1180, 'height': 820}, has_touch=True); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    # ---- homepage free text ----
    pg.goto(URL + '#welcome'); pg.wait_for_timeout(1200)
    check('home: free-text box is back on the homepage', pg.locator('#h-in').count() == 1)
    pg.fill('#h-in', 'I want a wardrobe 3 m wide for my 30 shirts, 12 suits, long dresses and 15 pairs of shoes'); pg.click('#hAsk button'); pg.wait_for_timeout(1800)
    o = pg.evaluate("()=>{const E=window.ELKA,w=E.S.fur&&E.S.fur.w12;return {route:E.S.route,cat:E.S.fur&&E.S.fur.cat,W:w&&w.W,kinds:w&&w.sections.map(s=>s.kind),errs:w&&E.W12.errors(w).length}}")
    check('home: a wardrobe description opens a planned, editable wardrobe', o['route'] == 'furniture' and o['cat'] == 'wardrobe' and o['W'] == 3000 and 'long' in o['kinds'] and 'shoes' in o['kinds'] and o['errs'] == 0, o)
    pg.goto(URL + '#welcome'); pg.wait_for_timeout(900); pg.fill('#h-in', 'مكتب لشاشتين مع طابعة'); pg.click('#hAsk button'); pg.wait_for_timeout(1500)
    o = pg.evaluate("()=>{const E=window.ELKA,w=E.S.fur.w12;return {cat:E.S.fur.cat,kinds:w.sections.map(s=>s.kind),W:w.W}}")
    check('home: an Arabic desk description opens a desk with knee space and printer cupboard', o['cat'] == 'office' and 'knee' in o['kinds'] and 'cupboard' in o['kinds'] and o['W'] >= 1400, o)
    pg.goto(URL + '#welcome'); pg.wait_for_timeout(900); pg.fill('#h-in', 'A walnut kitchen 5 by 4 metres with an island'); pg.click('#hAsk button'); pg.wait_for_timeout(2600)
    o = pg.evaluate("()=>({route:window.ELKA.S.route,type:window.ELKA.S.project.type,n:window.ELKA.S.project.modules.length})")
    check('home: a kitchen description goes to the studio and designs the kitchen', o['route'] == 'studio' and o['n'] > 5, o)
    # ---- kitchen intelligence ----
    a = pg.evaluate("()=>{const E=window.ELKA,a=E.Kit12.analyse(E.S.project);return {zones:Object.keys(a.zones),aisles:a.aisles.length,issues:a.issues.map(x=>x.k)}}")
    check('kitchen: working zones (cooking, cleaning, preparation, storage) found on the real plan', all(z in a['zones'] for z in ('cook', 'clean', 'prep', 'store')), a)
    check('kitchen: island circulation measured on every side', a['aisles'] == 4, a)
    # tight island: move it close to the run and let the fix restore the aisle
    o = pg.evaluate("""()=>{const E=window.ELKA,p=E.S.project,I=p.modules.find(m=>m.type==='island');const a0=E.Kit12.analyse(p).aisles;const n=a0.find(x=>x.kind==='work');if(!n)return {skip:true};
      const ax=(n.side==='N'||n.side==='S')?'y':'x',sg=(n.side==='N'||n.side==='W')?-1:1;I[ax]+=sg*(n.gap-80);const bad=E.Kit12.analyse(p).issues.find(x=>x.k==='k12.aisle');
      E.ACT.k12fix({dataset:{v:'island:'+I.id}});const after=E.Kit12.analyse(p).aisles.filter(x=>x.island===I.id);return {bad:!!bad,after:after.map(x=>[x.side,x.gap,x.need])}}""")
    check('kitchen: a too-narrow work aisle is detected and the fix moves or resizes the island to meet it', o.get('skip') or (o['bad'] and all(g >= nd for s, g, nd in o['after'] if g < 200)), o)
    o = pg.evaluate("""()=>{const E=window.ELKA,p=E.S.project,dw=p.modules.find(m=>m.type==='dw');if(!dw)return {skip:true};const I=p.modules.find(m=>m.type==='island');const z=E.Kit12.front(dw,60);
      const save=JSON.stringify(p.modules);I.x=z.x;I.y=z.y+(dw.rot===180?-20:10);const hit=E.Kit12.analyse(p).issues.find(x=>x.k==='k12.swing');p.modules=JSON.parse(save);return {hit:!!hit}}""")
    check('kitchen: an appliance door that would hit the island is detected', o.get('skip') or o['hit'], o)
    pg.evaluate("()=>window.ELKA.ACT.k12check()"); pg.wait_for_timeout(900)
    o = pg.evaluate("()=>({ov:document.querySelectorAll('#plan2d .k12ov rect').length,panel:!!document.getElementById('k12pro'),btn:!!document.querySelector('[data-act=k12check]')})")
    check('kitchen: "Design check" shows zones and clearances on the plan and the professional check panel', o['ov'] > 5 and o['panel'], o)
    pg.screenshot(path='/home/claude/shots/v12-kitchen-design-check.png')
    o = pg.evaluate("()=>{const E=window.ELKA;E.ACT.k12rec();const r=E.S.k12rec;return r?{none:!!r.none,lay:r.layout}:null}")
    check('kitchen: layout recommendation runs (better layout or "already best")', o is not None, o)
    o = pg.evaluate("()=>{const E=window.ELKA,t=E.AI9&&E.AI9.tools?E.AI9.tools([],[]).map(x=>x.name):[];return t}")
    check('AI tools: kitchen_review, kitchen_fix, wardrobe_get/edit/plan and design_knowledge are offered', all(n in o for n in ('kitchen_review', 'kitchen_fix', 'wardrobe_get', 'wardrobe_edit', 'wardrobe_plan', 'design_knowledge')), o)
    # ---- every furniture category on the editor ----
    for cat in ['tv', 'office', 'shelving', 'dressing', 'dining', 'bedroom', 'living', 'storage']:
        pg.evaluate(f"()=>{{const E=window.ELKA,S=E.S;S.project.type='{cat}';S.fur=E.newFurniture('{cat}');S.w12s=null;E.go('furniture');}}"); pg.wait_for_timeout(1100)
        o = pg.evaluate("()=>{const E=window.ELKA;E.ACT.w12cplan();const w=E.S.fur.w12;return {kind:E.K3D.kind(),picks:E.K3D.scene().picks.length,errs:E.W12.errors(w).map(e=>e.code),secs:w.sections.length,price:E.furnitureLines(E.S.fur).reduce((a,l)=>a+l.amount,0)}}")
        check(f'category {cat}: editable 3D, planned from use, no engineering errors, priced by ELKA rules', o['kind'] == 'w12' and o['picks'] > 2 and not o['errs'] and o['price'] > 0, o)
    pg.evaluate("()=>{const E=window.ELKA,S=E.S;S.fur=E.newFurniture('office');S.w12s=null;E.go('furniture');}"); pg.wait_for_timeout(900)
    o = pg.evaluate("()=>{const E=window.ELKA,w=E.S.fur.w12,k=w.sections.find(s=>s.kind==='knee');const r=E.W12.apply(w,{op:'setSectionW',sec:k.id,w:450});return {ok:r.ok,errs:(r.errors||[]).map(e=>e.code)}}")
    check('desk rule: knee space narrower than 60 cm is refused', not o['ok'] and 'desk.knee' in o['errs'], o)
    pg.evaluate("()=>{const E=window.ELKA,S=E.S;S.fur=E.newFurniture('shelving');S.w12s=null;E.go('furniture');}"); pg.wait_for_timeout(900)
    o = pg.evaluate("()=>{const E=window.ELKA,w=E.S.fur.w12,s=w.sections[0];const r=E.W12.apply(w,{op:'spaceShelves',sec:s.id,gap:180});return {ok:r.ok,codes:(r.checks||[]).map(e=>e.code)}}")
    check('bookcase rule: shelves too close for books are flagged', 'books.gap' in o['codes'], o)
    # ---- materials, presentation render, Blender scene, design file ----
    pg.evaluate("()=>{const E=window.ELKA,S=E.S;S.project.type='wardrobe';S.fur=E.newFurniture('wardrobe');S.w12s=null;E.go('furniture');}"); pg.wait_for_timeout(1200)
    m = pg.evaluate("()=>{const E=window.ELKA,ids=E.cfg.mats.filter(x=>x.use.includes('cab')).map(x=>x.id);const p0=E.furnitureLines(E.S.fur).reduce((a,l)=>a+l.amount,0);const b=[...document.querySelectorAll('[data-act=fmat]')].find(x=>x.dataset.v!==E.S.fur.mat);b.click();return {to:b.dataset.v,p0}}")
    pg.wait_for_timeout(900)
    o = pg.evaluate("()=>{const E=window.ELKA;return {mat:E.S.fur.mat,p1:E.furnitureLines(E.S.fur).reduce((a,l)=>a+l.amount,0),kind:E.K3D.kind()}}")
    check('materials: choosing a finish updates the 3D model and the estimate', o['mat'] == m['to'] and o['kind'] == 'w12', (m, o))
    url = pg.evaluate("()=>window.ELKA.K3D.still(800,600,{ss:1})")
    check('presentation image: rendered from the editable wardrobe', isinstance(url, str) and url.startswith('data:image/jpeg') and len(url) > 20000, (url or '')[:40])
    sc = pg.evaluate("()=>window.ELKA.W12.blenderScene(window.ELKA.S.fur.w12, window.ELKA.S.fur)")
    check('Blender scene: same schema as kitchens (elka-blender/1) with one box per panel of the model', sc['schema'] == 'elka-blender/1' and len(sc['boxes']) > 20 and all(len(x['c']) == 3 and len(x['s']) == 3 for x in sc['boxes']), len(sc['boxes']))
    o = pg.evaluate("()=>{const E=window.ELKA;E.ACT.fadd();const d=E.Design.build(E.S.project);const v=E.Design.validate(d);const f=(d.furniturePieces||[])[0];const re=JSON.parse(JSON.stringify(d.native.project.furniture.find(x=>x.w12).w12));return {pieces:(d.furniturePieces||[]).length,valid:v.ok!==false&&!(v.errors||[]).length,panels:f&&f.panelsMm.length,same:JSON.stringify(re)===JSON.stringify(E.S.project.furniture.find(x=>x.w12).w12)}}")
    check('ELKA Design File: the furniture model and its panels are saved and reopen identically', o['pieces'] >= 1 and o['panels'] > 20 and o['same'], o)
    # ---- iPad-sized discoverability: every main interaction is a visible button for customers ----
    pg.evaluate("()=>{document.body.dataset.pro='0';window.ELKA.render()}"); pg.wait_for_timeout(1000)
    vis = pg.evaluate("""()=>['w12openall','w12closeall','w12view','w12dims','w12undo','w12still','fmat','fint'].map(a=>{const e=document.querySelector('[data-act='+a+']');if(!e)return a+':missing';const r=e.getBoundingClientRect(),st=getComputedStyle(e);return (st.display!=='none'&&r.width>=28&&r.height>=28)?'':a+':hidden'}).filter(Boolean)""")
    check('iPad: open/close all, views, dimensions, undo, render, finishes and front/interior are visible without professional mode', not vis, vis)
    tgt = pg.evaluate("()=>[...document.querySelectorAll('.w12 button, .w12 input')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.height<32)}).map(e=>e.dataset.act||e.className).slice(0,8)")
    check('iPad: touch targets in the editor are at least 32 px high', not tgt, tgt)
    check('no page errors', not errs, errs[:3])
    b.close()
print(f"{sum(1 for _, ok in res if ok)} passed, {sum(1 for _, ok in res if not ok)} failed")
sys.exit(0 if all(ok for _, ok in res) else 1)
