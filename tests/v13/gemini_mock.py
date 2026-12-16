"""V13 — the studio's side of Gemini, with SIMULATED model replies (tests/v13/mock_relay.py).
Covers the 20 required scenarios at the protocol level: what reaches the relay, how tool calls are validated and
applied, what is refused, confirmation, undo, labels, quota and outage fallbacks. It does not measure Gemini's own
understanding: the in-app self-test (Management → Genuine AI) runs the same scenarios against the real model.
Run with the site served on port 8765: python3 tests/v13/gemini_mock.py"""
import json
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from mock_relay import Relay, RELAY, MODEL, init_script, context  # noqa: E402

BASE = 'http://127.0.0.1:8765/index.html'
CHROME = os.environ.get('CHROMIUM_PATH', '/usr/bin/google-chrome')
OK, BAD = [], []


def check(name, cond, info=''):
    (OK if cond else BAD).append(name + ('' if cond else '  →  ' + str(info)[:300]))


SEND = """async t => { const m = await ELKA.Agent.send(t); return m && {id:m.id, src:m.src, provider:m.provider||null, text:m.text, why:m.why||null,
  confirm:m.confirm||null, rejected:m.rejected||null, note:m.note||null, aiUndo:m.aiUndo||null, diff:m.diff||[]}; }"""
STATE = """() => { const E=ELKA,S=E.S,p=S.project,q=E.quoteOf(p),w=S.fur&&S.fur.w12;
  const dr=w?w.sections.flatMap(s=>s.items).filter(i=>i.k==='drawers').reduce((n,i)=>n+(i.n||1),0):0;
  return {modules:p.modules.map(m=>({id:m.id,type:m.type,w:m.w,x:m.x,y:m.y,rot:m.rot,run:m.run})), layout:p.layout, cab:p.cabMat, colour:p.colour, top:p.counterMat,
    total:q.empty?0:q.total, budget:p.budget||0, ref:p.ref, lighting:p.lighting||{}, locks:p.locks||{}, island:p.modules.filter(m=>m.type==='island').length,
    errs:E.validate(p,0).filter(v=>v.sev==='err').length, fur:S.fur?{cat:S.fur.cat,w:S.fur.w,sections:w?w.sections.map(s=>({id:s.id,kind:s.kind,items:s.items.map(i=>({id:i.id,k:i.k,y:i.y,use:i.use||'',n:i.n||0}))})):[]}:null,
    drawers:dr, aiState:E.AIP.state, pending:!!S.aiPending, undo:E.AIUndo.stack.length, chip:(document.getElementById('ai9-state')||{}).innerText||'' }; }"""


def run():
    relay = Relay()
    relay.public = os.getenv("ELKA_PUBLIC_TEST") == "1"
    with sync_playwright() as P:
        args = ['--disable-webgl'] if os.getenv('ELKA_TEST_WEBGL') == '0' else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        b = P.chromium.launch(executable_path=CHROME, args=args)
        ctx = b.new_context(viewport={'width': 1280, 'height': 900})
        ctx.route('**/js/ai-config.js', lambda route: route.fulfill(content_type='application/javascript',
            body="window.ELKA.AI_CONFIG={relay:" + json.dumps(RELAY) + ",provider:'gemini',publicSessions:" + str(relay.public).lower() + "};"))
        if not relay.public:
            ctx.add_init_script(init_script(True))
        ctx.route(RELAY + '/**', relay.handle)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append(m.text))
        pg.on('dialog', lambda d: (errs.append('native dialog: ' + d.message), d.dismiss()))

        def fresh(route='#studio'):
            if relay.queue: BAD.append('leftover scripted replies before reload: %d' % len(relay.queue))
            relay.queue.clear()
            pg.goto(BASE + route); pg.wait_for_function("ELKA.AIP && ELKA.AIP.state==='connected'", timeout=8000)
            pg.evaluate("() => { const E=ELKA; E.Kiosk.reset(); document.querySelector('#idle').hidden=true; sessionStorage.setItem('elka.ai13.consent','yes'); E.AIP.consented=true; E.S.aiMode='local'; E.S.aiModeChosen=false; E.go('studio'); }")
            pg.wait_for_timeout(400)

        send = lambda text: pg.evaluate(SEND, text)
        state = lambda: pg.evaluate(STATE)
        fresh()
        st = state()
        if relay.public:
            check('public session starts from a fresh browser without a showroom code', relay.sessions == 1 and not pg.evaluate("sessionStorage.getItem('elka.ai13.session-access')"))
        check('status: "Gemini connected" only after the relay verified the key', 'Gemini connected' in st['chip'] and st['aiState'] == 'connected', st['chip'])

        # 1 — kitchen from a natural-language description
        relay.script({'calls': [('update_requirements', {'projectType': 'kitchen', 'roomLengthCm': 400, 'roomWidthCm': 350, 'layout': 'L', 'cabinetMaterial': 'm-walnut'}), ('plan_kitchen_layout', {'layout': 'L'})]},
                     {'content': 'Your L-shaped walnut kitchen is drawn: the sink sits under the window run and the hob on the side wall.'})
        relay.expire_next_chat = relay.public
        m = send('I want an L-shaped kitchen, about 4 by 3.5 metres, with walnut fronts')
        st = state(); req = relay.requests[-1]
        if relay.public:
            check('expired session renews once and retries before any Gemini work', relay.sessions == 2 and len(relay.requests) == 2, relay.sessions)
        check('1 kitchen created from a description (validated tools changed the model)', len(st['modules']) > 5 and st['layout'] == 'L' and st['cab'] == 'm-walnut' and st['errs'] == 0, st)
        check('1 reply labelled as Gemini genuine AI', m['src'] == 'local' and m['provider'] == 'gemini' and 'Gemini' in pg.inner_text('#chatlog .msg.bot:last-child .tag'), m)
        check('1 tool results returned to the model in order, with signatures kept', [x['tool_name'] for x in relay.tool_results()] == ['update_requirements', 'plan_kitchen_layout'] and req['messages'][-3]['tool_calls'][0]['thought_signature'] == 'sig-0', relay.tool_results())
        check('continuation retains the exact model that emitted the signed tool calls', req.get('model') == MODEL, req.get('model'))
        names = [t['function']['name'] for t in req['tools']]
        check('1 the model gets kitchen, wardrobe, saved-design and undo tools, never a code tool', all(n in names for n in ['kitchen_edit', 'wardrobe_edit', 'open_saved_design', 'undo_last_ai_change', 'configure_furniture']) and not any('script' in n or 'eval' in n for n in names), names)
        check('1 an AI change can be undone in one tap', m['aiUndo'] and pg.locator('[data-act=ai13undo]').count() == 1, m)
        kitchen0 = st

        # 5 — reposition kitchen cabinets (swap two equal units on the side wall)
        def swap(body):
            mods = context(body)['modulePositionsCm']
            a = next(x for x in mods if x['type'] == 'drawer' and x['wall'] == 'W')
            c = next(x for x in mods if x['type'] == 'base' and x['wall'] == 'W' and x['w'] == a['w'])
            relay.swapped = (a['id'], c['id'], a['y'], c['y'])
            return {'calls': [('kitchen_edit', {'ops': json.dumps([{'op': 'swap', 'id': a['id'], 'with': c['id']}])})]}
        relay.script(swap, {'content': 'I swapped the drawer unit and the cupboard so the drawers sit beside the hob.'})
        m = send('Put the drawers right next to the hob instead')
        st = state(); a, c, ya, yc = relay.swapped
        moved = {x['id']: x for x in st['modules']}
        check('5 kitchen cabinets repositioned through kitchen_edit, still valid', moved[a]['y'] == yc and moved[c]['y'] == ya and st['errs'] == 0, (moved.get(a), moved.get(c)))

        # 6 — change materials; 19 — undo it
        before6 = state()
        relay.script({'calls': [('update_requirements', {'cabinetMaterial': 'm-fumed', 'countertopMaterial': 'm-quartz'})]}, {'content': 'Darker fumed-oak fronts with a pale quartz worktop.'})
        m = send('Make the cabinets darker and the worktop a light quartz')
        st = state()
        check('6 materials changed by Gemini through validated tools', st['cab'] == 'm-fumed' and st['top'] == 'm-quartz' and m['diff'], (st['cab'], st['top']))
        pg.click('[data-act=ai13undo]'); pg.wait_for_timeout(300)
        st = state()
        check('19 undo restores the design before the Gemini change', st['cab'] == before6['cab'] and st['top'] == before6['top'] and json.dumps(st['modules']) == json.dumps(before6['modules']), (st['cab'], st['top']))
        pg.click('[data-act=ai13redo]'); pg.wait_for_timeout(300)
        check('19 redo re-applies it', state()['cab'] == 'm-fumed')

        # 9 — impossible engineering request is refused and explained; the model is unchanged
        before = state()
        def huge(body):
            mods = context(body)['modulePositionsCm']; base = next(x for x in mods if x['type'] == 'base')
            return {'calls': [('kitchen_edit', {'ops': json.dumps([{'op': 'resize', 'id': base['id'], 'widthCm': 400}])})]}
        relay.script(huge, {'content': 'A single 4-metre cabinet is not possible: ELKA base units go up to 120 cm. I can combine two 90 cm drawer units instead.'})
        m = send('Make that cupboard four metres wide')
        st = state(); tr = json.loads(relay.tool_results()[0]['content'])
        check('9 impossible change rejected: model unchanged, reason returned to Gemini and shown', json.dumps(st['modules']) == json.dumps(before['modules']) and tr.get('rejected') and m['rejected'] and 'between' in m['rejected'][0]['why'], (tr, m['rejected']))

        # 16 — unknown component identifiers are rejected
        relay.script({'calls': [('kitchen_edit', {'ops': json.dumps([{'op': 'remove', 'id': 'm-does-not-exist'}])}), ('set_cabinet_width', {'cabinet': 'C99', 'widthMm': 600})]}, {'content': 'I could not find those units.'})
        m = send('Remove the cabinet by the door')
        st = state()
        check('16 unknown ids rejected, nothing removed', json.dumps(st['modules']) == json.dumps(before['modules']) and m['rejected'] and len(m['rejected']) == 2 and 'Unknown component id' in m['rejected'][0]['why'], m['rejected'])

        # 15 — malformed replies are rejected without touching the design
        malformed = [({'message': {'role': 'assistant', 'content': 42}}, False), ('this is not json', False), ({'message': {'role': 'assistant', 'content': '', 'tool_calls': 'oops'}}, False),
                     ({'message': {'role': 'assistant', 'content': '', 'tool_calls': [{'id': 'x', 'function': {'name': 'update_requirements', 'arguments': '{bad json'}}]}}, True),
                     ({'message': {'role': 'assistant', 'content': '', 'tool_calls': [{'id': 'y', 'function': {'name': 'run_javascript', 'arguments': {'code': 'alert(1)'}}}]}}, True)]
        for raw, tool_level in malformed:
            relay.script({'raw': raw}, *([{'content': 'That did not work; nothing changed.'}] if tool_level else []))
            m = send('Change the island')
            st = state()
            check('15 malformed reply rejected (%s)' % str(raw)[:48], json.dumps(st['modules']) == json.dumps(before['modules']) and st['cab'] == before['cab'] and (m['src'] == 'system' if not tool_level else bool(m['rejected'])), m)
        relay.queue.clear()

        # destructive change waits for the customer: Apply, then No
        def remove_one(body):
            mods = context(body)['modulePositionsCm']; x = next(x for x in mods if x['type'] == 'wall')
            relay.removed = x['id']; return {'calls': [('kitchen_edit', {'ops': json.dumps([{'op': 'remove', 'id': x['id']}])})]}
        relay.script(remove_one, {'content': 'I have prepared the change: one wall cabinet comes out to open the corner.'})
        m = send('Take out one wall cabinet, it feels heavy')
        st = state()
        check('confirm: removing a cabinet waits for a yes (not applied yet)', m['confirm'] and 'removes' in m['confirm']['reasons'] and any(x['id'] == relay.removed for x in st['modules']) and st['pending'], m['confirm'])
        check('confirm: card offers Apply / Keep', pg.locator('.ai13confirm.live [data-act=ai13apply]').count() == 1)
        pg.click('.ai13confirm.live [data-act=ai13apply]'); pg.wait_for_timeout(400)
        st = state()
        check('confirm: Apply applies it', not any(x['id'] == relay.removed for x in st['modules']) and not st['pending'], len(st['modules']))
        relay.script(remove_one, {'content': 'Prepared: another wall cabinet out.'})
        send('And another one'); n0 = len(state()['modules'])
        r = send('No')
        check('confirm: "No" keeps the current design', len(state()['modules']) == n0 and not state()['pending'] and r['src'] == 'system', r)

        # 10 — indirect English request
        relay.script({'calls': [('update_requirements', {'lighting': {'inCabinet': True, 'plinth': True}})]}, {'content': 'I added soft in-cabinet and plinth lighting so the worktop is bright in the evening.'})
        send("It's quite gloomy when I cook in the evening")
        check('10 indirect request acted on (lighting added)', state()['lighting'].get('inside') and state()['lighting'].get('plinth'), state()['lighting'])

        # 14 — continue after a manual edit: Gemini sees the edited model
        n_before = len(state()['modules'])
        removed = pg.evaluate("() => { const E=ELKA,S=E.S; const m=S.project.modules.find(x=>x.type==='base'); S.sel=m.id; E.ACT.kdel(); return {run:m.run,w:m.w}; }")
        def add_back(body):
            relay.seen = len(context(body)['modulePositionsCm'])
            return {'calls': [('kitchen_edit', {'ops': json.dumps([{'op': 'add', 'type': 'drawer', 'wall': removed['run'], 'widthCm': removed['w']}])})]}
        relay.script(add_back, {'content': 'I filled the gap with a drawer unit of the same width.'})
        m14 = send('Put a narrow drawer unit in the gap I just made')
        check('14 Gemini receives the manually edited model and edits on top of it', relay.seen == n_before - 1 and len(state()['modules']) == n_before and state()['errs'] == 0, (relay.seen, n_before, len(state()['modules']), m14['rejected'], m14['confirm'], relay.tool_results()))

        # 13 — preserve earlier preferences
        relay.script({'content': 'Walnut it is — I will keep it.'})
        send('I definitely want walnut fronts, that is not negotiable')
        relay.script({'calls': [('update_requirements', {'cabinetMaterial': 'm-walnut'})]}, {'content': 'Walnut fronts are back.'})
        send('Use walnut for the fronts please'); assert_cab = state()['cab']
        relay.script({'calls': [('fit_to_budget', {'targetJOD': int(state()['total'] * 0.9)})]}, {'content': 'I trimmed the cost but kept your walnut fronts.'})
        m = send('Make it a bit cheaper')
        if m['confirm']: send('yes')
        st = state()
        check('13 locked preference (walnut fronts) kept while optimising', assert_cab == 'm-walnut' and st['cab'] == 'm-walnut' and st['locks'].get('cabMat'), (st['cab'], st['locks']))

        # 17 — Gemini unavailable: labelled scripted fallback, then recovery
        relay.fail = (503, 'provider_unavailable')
        m = send('Add a coffee station')
        st = state()
        check('17 outage: scripted fallback clearly labelled, status says offline', m['src'] == 'fallback' and m['why'] == 'ai13.why.provider_unavailable' and st['aiState'] == 'offline' and 'Offline guided mode' in st['chip'], (m['src'], m['why'], st['chip']))
        relay.fail = None
        pg.evaluate('ELKA.checkProvider()'); pg.wait_for_timeout(500)
        relay.script({'content': 'Gemini is back and answering.'})
        m = send('Are you back?')
        check('17 recovery: Gemini answers again after the relay recovers', m['src'] == 'local' and state()['aiState'] == 'connected', m['src'])

        # 18 — free-tier quota exhausted
        relay.fail = (429, 'quota')
        m = send('Make the island bigger')
        st = state()
        check('18 quota: status "Free usage limit reached", scripted fallback labelled', m['src'] == 'fallback' and m['why'] == 'ai13.why.quota' and st['aiState'] == 'quota' and 'Free usage limit reached' in st['chip'], (m['why'], st['chip']))
        relay.fail = None
        pg.evaluate('ELKA.checkProvider()'); pg.wait_for_timeout(500)
        check('18 quota: connection check restores Gemini when allowed again', state()['aiState'] == 'connected')

        # 8 — edit a previously saved project
        saved = pg.evaluate("() => { const E=ELKA; const r=E.saveDesign(true); const ref=E.S.project.ref; E.S.project=E.newProject(); E.S.chat=[]; E.render(); return ref; }")
        relay.script({'calls': [('open_saved_design', {'ref': saved}), ('update_requirements', {'countertopMaterial': 'm-marble'})]}, {'content': 'I opened %s and changed the worktop to marble.' % saved})
        m = send('Open my saved kitchen %s and change the worktop to marble' % saved)
        if m['confirm']: send('yes')
        st = state()
        check('8 saved project reopened by reference and edited', st['ref'] == saved and st['top'] == 'm-marble' and len(st['modules']) > 5, (st['ref'], st['top'], m['rejected'], m['confirm'], m['note'], [x['content'][-300:] for x in relay.tool_results()]))
        relay.script({'calls': [('open_saved_design', {'ref': 'ELKA-NOPE1'})]}, {'content': 'I could not find that reference.'})
        m = send('Open ELKA-NOPE1')
        check('8 unknown saved reference rejected', m['rejected'] and state()['ref'] == saved, (m['rejected'], state()['ref'], saved))

        # 7 — optimise an over-budget kitchen (no locked materials)
        fresh()
        relay.script({'calls': [('update_requirements', {'projectType': 'kitchen', 'roomLengthCm': 450, 'roomWidthCm': 380, 'layout': 'L', 'cabinetMaterial': 'm-lacquer', 'countertopMaterial': 'm-marble'}), ('plan_kitchen_layout', {'layout': 'L'})]}, {'content': 'Drawn.'})
        send('An L-shaped kitchen for a room 4.5 by 3.8 metres')
        total = state()['total']; goal = int(total * 0.85)
        relay.script({'calls': [('update_requirements', {'budgetJOD': goal}), ('fit_to_budget', {})]}, {'content': 'I kept the layout and chose finishes that fit your budget.'})
        m = send('My budget is %d JOD, can you bring it down?' % goal)
        if m['confirm']: send('yes')
        st = state()
        check('7 over-budget kitchen optimised through the pricing engine', st['total'] < total and st['budget'] == goal, (total, st['total'], st['budget'], m['rejected'], relay.tool_results()))

        # 11, 12 — Arabic and Jordanian Arabic
        fresh()
        relay.script({'calls': [('update_requirements', {'projectType': 'kitchen', 'roomLengthCm': 500, 'roomWidthCm': 400, 'layout': 'U'}), ('plan_kitchen_layout', {'layout': 'U'})]},
                     {'content': 'رسمت لك مطبخاً على شكل حرف U بطول خمسة أمتار وعرض أربعة. هل تفضّل الخشب أم الواجهات المطلية؟'})
        m = send('أريد مطبخاً على شكل حرف U، طوله خمسة أمتار وعرضه أربعة')
        check('11 natural Arabic request applied (U layout), Arabic reply kept', state()['layout'] == 'U' and len(state()['modules']) > 5 and 'مطبخ' in m['text'], m['text'][:60])
        relay.script({'calls': [('change_island', {'action': 'add'})]}, {'content': 'حطّيت جزيرة بالنص، وتركت مسافة مريحة حواليها.'})
        m = send('بدّي جزيرة بالنص إذا بتزبط')
        if m['confirm']:
            check('12 replacing units waits for the customer (confirmation card)', len(m['confirm']['reasons']) > 0, m['confirm'])
            send('نعم')
        st = state()
        check('12 Jordanian Arabic request applied (island added or explained)', st['island'] >= 1 or m['rejected'], (st['island'], m['rejected'], m['confirm'], m['note'], relay.tool_results()))

        # 2, 3, 4, 20 — wardrobes and custom furniture
        fresh()
        relay.script({'calls': [('configure_furniture', {'category': 'wardrobe', 'widthCm': 240, 'heightCm': 250, 'depthCm': 60}),
                                ('wardrobe_plan', {'profiles': json.dumps([{'who': 'adult', 'items': {'longDresses': 8, 'shirts': 20}, 'shoes': 12, 'seasonal': 2}])})]},
                     {'content': 'Your 2.4 m wardrobe has a long-dress section, shirts over drawers, and a shoe tower.'})
        send('A wardrobe 2.4 metres wide for dresses, shirts and about twelve pairs of shoes')
        st = state()
        check('2 wardrobe created from a description (W12 model)', st['fur'] and st['fur']['cat'] == 'wardrobe' and st['fur']['w'] == 240 and len(st['fur']['sections']) >= 2, (st['fur'], pg.evaluate("ELKA.S.chat.slice(-3).map(m=>m.src+':'+(m.text||'').slice(0,80)+':'+JSON.stringify(m.rejected||m.confirm||m.note||''))"), relay.tool_results()[:1]))
        drawers0 = st['drawers']
        def longer(body):
            secs = context(body)['editablePiece']['sections']
            long = next(s for s in secs if any(i.get('use') == 'longDresses' for i in s['items']))
            relay.long = (long['id'], long['widthMm'])
            return {'calls': [('wardrobe_edit', {'ops': json.dumps([{'op': 'setSectionW', 'sec': long['id'], 'w': long['widthMm'] + 200}])})]}
        relay.script(longer, {'content': 'I turned the shelf tower into a second long-dress section; the drawers stay as they are.'})
        m = send('I need more hanging space for long dresses, but keep all my drawers')
        if m['confirm']: pg.click('.ai13confirm.live [data-act=ai13apply]'); pg.wait_for_timeout(400)
        st = state()
        if not st['fur']: BAD.append('3 wardrobe vanished: %s' % json.dumps(m)[:300]); raise RuntimeError('no wardrobe')
        wide = pg.evaluate("id => (ELKA.S.fur.w12.sections.find(s=>s.id===id)||{}).w", relay.long[0])
        check('3 long-dress space increased while drawers preserved', wide == relay.long[1] + 200 and st['drawers'] == drawers0, (wide, relay.long, st['drawers'], drawers0, m['rejected']))
        def shelves(body):
            secs = context(body)['editablePiece']['sections']
            sec = next(s for s in secs if any(i['k'] == 'shoe' for i in s['items']) and not any(i['k'] in ('drawers', 'rail') for i in s['items']))
            shoe = next(i for i in sec['items'] if i['k'] == 'shoe'); shelf = next(i for i in sec['items'] if i['k'] == 'shelf')
            relay.shelf = (shelf['id'], shelf['y'])
            return {'calls': [('wardrobe_edit', {'ops': json.dumps([{'op': 'removeItem', 'id': shoe['id']}, {'op': 'addDrawers', 'sec': sec['id'], 'n': 2}])}), ('wardrobe_edit', {'ops': json.dumps([{'op': 'moveItem', 'id': shelf['id'], 'dy': 40}])})]}
        relay.script(shelves, {'content': 'I raised that shelf and added a fourth drawer.'})
        m = send('Swap the shoe rack for two drawers and raise that shelf a little')
        if m['confirm']: send('yes')
        st = state(); sid, sy = relay.shelf
        item = next(i for s in st['fur']['sections'] for i in s['items'] if i['id'] == sid)
        check('4 shelf moved and drawers added in the wardrobe model', item['y'] != sy and st['drawers'] > drawers0, (item, st['drawers'], m['rejected'], m['confirm'], m['note'], [x['content'][:200] for x in relay.tool_results(-2 if m['confirm'] else -1)]))
        fresh()
        relay.script({'calls': [('configure_furniture', {'category': 'custom', 'widthCm': 140, 'heightCm': 90, 'depthCm': 40})]}, {'content': 'A 140 cm sideboard for the hallway is ready to refine.'})
        send('A low sideboard for the hallway, about 140 by 90, 40 deep')
        st = state()
        check('20 custom furniture created from a description', st['fur'] and st['fur']['cat'] == 'custom' and st['fur']['w'] == 140, st['fur'])

        # privacy and safety of what is sent
        relay.script({'content': 'Noted without contact details.'})
        send('My number is 0791234567')
        sent = json.dumps(relay.requests[-1])
        check('no key or credential is ever sent from the page', 'GEMINI_API_KEY' not in sent and 'x-goog-api-key' not in sent.lower())
        check('phone numbers are removed in the page before anything is sent', '0791234567' not in sent and '[number removed]' in sent, sent[-300:])
        check('no native browser dialogs and no page errors', not [e for e in errs if 'ERR_TUNNEL' not in e], errs)
        check('mock relay scripts ran without errors', not relay.errors, relay.errors)
        b.close()


try:
    run()
except Exception as e:
    import traceback; traceback.print_exc(); BAD.append('test crashed: ' + repr(e)[:200])
print('\n'.join('PASS ' + x for x in OK)); print('\n'.join('FAIL ' + x for x in BAD))
print('%d passed, %d failed' % (len(OK), len(BAD)))
sys.exit(1 if BAD else 0)
