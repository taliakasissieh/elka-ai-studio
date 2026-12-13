/* ELKA AI Studio V13 — live self-test of the 20 required Gemini scenarios, run from Management → Genuine AI.
   Live scenarios send real messages through the relay to Gemini and check the real design model afterwards.
   Scenarios that cannot be forced on a real model (malformed replies, unknown ids, outage, quota) run the app's own
   rejection and fallback paths locally and are labelled as such. Paced for the free tier; stops early on quota.
   The visitor's design and conversation are restored afterwards. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), A = E.Agent, sleep = ms => new Promise(r => setTimeout(r, ms));
  if (!E.AI13) return;
  let running = false;
  const st = () => { const p = S.project, q = E.quoteOf(p), w = S.fur && S.fur.w12;
    return { n: p.modules.length, layout: p.layout, cab: p.cabMat, colour: p.colour, top: p.counterMat, total: q.empty ? 0 : q.total, ref: p.ref, lighting: Object.assign({}, p.lighting || {}), island: p.modules.filter(m => m.type === 'island').length,
      errs: E.validate(p, 0).filter(v => v.sev === 'err').length, mods: JSON.stringify(p.modules), fur: S.fur ? S.fur.cat : null, w12: w ? JSON.stringify(w) : '',
      drawers: w ? w.sections.flatMap(s => s.items).filter(i => i.k === 'drawers').reduce((n, i) => n + (i.n || 1), 0) : 0,
      longW: w ? w.sections.filter(s => s.items.some(i => ['longDresses', 'abayas', 'coats'].includes(i.use))).reduce((n, s) => n + s.w, 0) : 0 }; };
  const reset = () => { S.project = E.newProject(); S.chat = []; S.fur = null; S.furEdit = null; S.w12s = null; S.undo = []; S.redo = []; S.aiPending = null; S.aiMode = 'local'; S.aiModeChosen = false; };
  const isAr = s => /[؀-ۿ]/.test(s || '');
  let last = null;
  async function say(text) {
    for (let attempt = 0; attempt < 2; attempt++) {
      last = await A.send(text);
      if (last && last.src === 'fallback' && last.why === 'ai13.why.rate') { await sleep(65000); continue; }
      break;
    }
    if (last && last.confirm && S.aiPending) await A.send(S.lang === 'ar' ? 'نعم' : 'yes');
    await sleep(7000); // stay under the relay's 10 requests per minute
    return last;
  }
  const genuine = () => !!last && last.src === 'local' && last.provider === 'gemini';
  const res = (ok, detail) => ({ ok: !!ok, detail });
  const fetch0 = window.fetch;
  async function withFetch(status, code, fn) { window.fetch = (u, o) => String(u).includes('/agent/chat') ? Promise.resolve(new Response(JSON.stringify({ error: 'simulated', code }), { status, headers: { 'Content-Type': 'application/json' } })) : fetch0(u, o); try { return await fn(); } finally { window.fetch = fetch0; } }
  async function withReply(body, fn) { window.fetch = (u, o) => String(u).includes('/agent/chat') ? Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })) : fetch0(u, o); try { return await fn(); } finally { window.fetch = fetch0; } }
  let savedRef = null, before6 = null;
  const SC = [
    ['1 Kitchen from a description', 'live', async () => { reset(); await say('I need an L-shaped kitchen for a room about 4 by 3.5 metres, with walnut fronts.'); const s = st(); return res(genuine() && s.n > 5 && s.layout === 'L' && s.cab === 'm-walnut', `layout ${s.layout}, ${s.n} units, fronts ${s.cab}, ${s.total} JOD`); }],
    ['5 Reposition kitchen cabinets', 'live', async () => { const f0 = S.project.modules.find(m => m.type === 'fridge'), b = f0 && JSON.stringify([f0.x, f0.y, f0.rot]); await say('Move the fridge to the other end of the kitchen.'); const f1 = S.project.modules.find(m => m.type === 'fridge'), s = st(); return res(genuine() && f1 && JSON.stringify([f1.x, f1.y, f1.rot]) !== b && s.errs === 0, `fridge ${b} → ${f1 && JSON.stringify([f1.x, f1.y, f1.rot])}, errors ${s.errs}`); }],
    ['6 Change materials', 'live', async () => { before6 = st(); await say('Make the cabinets a little darker and use a white quartz worktop.'); const s = st(); return res(genuine() && (s.cab !== before6.cab || s.colour !== before6.colour) && s.top === 'm-quartz', `fronts ${before6.cab}→${s.cab}, top ${before6.top}→${s.top}`); }],
    ['19 Undo a Gemini change', 'live', async () => { const top = E.AIUndo.top(); if (!top) return res(false, 'no AI change recorded'); E.AIUndo.undo(top.id); const s = st(); return res(s.cab === before6.cab && s.top === before6.top, `restored fronts ${s.cab}, top ${s.top}`); }],
    ['9 Reject an impossible engineering request', 'live', async () => { const s0 = st(); await say('Make the sink cabinet four metres wide.'); const s = st(); return res(genuine() && s.mods === s0.mods && (last.text || '').length > 20, `model unchanged: ${s.mods === s0.mods}; reply: ${(last.text || '').slice(0, 90)}`); }],
    ['10 Indirect English request', 'live', async () => { const s0 = st(); await say("It's quite gloomy when I cook in the evening."); const s = st(); return res(genuine() && JSON.stringify(s.lighting) !== JSON.stringify(s0.lighting), `lighting ${JSON.stringify(s0.lighting)} → ${JSON.stringify(s.lighting)}`); }],
    ['13 Preserve previous preferences', 'live', async () => { await say('Walnut fronts are a must for me.'); const goal = Math.round(st().total * 0.9); await say(`Can you make it a bit cheaper, around ${goal} JOD?`); const s = st(); return res(genuine() && s.cab === 'm-walnut', `fronts still ${s.cab}, total ${s.total}`); }],
    ['14 Continue after a manual edit', 'live', async () => { const m = S.project.modules.find(x => x.type === 'base'); if (!m) return res(false, 'no base unit'); S.sel = m.id; E.ACT.kdel(); const n = st().n; await say('Put a drawer unit in the gap I just made.'); const s = st(); return res(genuine() && s.n === n + 1 && s.errs === 0, `${n} → ${s.n} units`); }],
    ['7 Optimise an over-budget kitchen', 'live', async () => { reset(); await say('An L-shaped kitchen, 4.5 by 3.8 metres, lacquered fronts and a marble worktop.'); const t0 = st().total, goal = Math.round(t0 * 0.85); await say(`My budget is ${goal} JOD. Please bring it within budget.`); const s = st(); return res(genuine() && s.total < t0, `${t0} → ${s.total} JOD (budget ${goal})`); }],
    ['8 Edit a saved project', 'live', async () => { E.saveDesign(true); savedRef = S.project.ref; reset(); await say(`Please open my saved design ${savedRef} and change the worktop to granite.`); const s = st(); return res(genuine() && s.ref === savedRef && s.top === 'm-granite', `opened ${s.ref}, top ${s.top}`); }],
    ['11 Natural Arabic request', 'live', async () => { reset(); S.lang = 'ar'; await say('أريد مطبخاً على شكل حرف L بطول أربعة أمتار وعرض ثلاثة أمتار ونصف.'); const s = st(); S.lang = 'en'; return res(genuine() && s.layout === 'L' && s.n > 5 && isAr(last.text), `layout ${s.layout}, reply: ${(last.text || '').slice(0, 60)}`); }],
    ['12 Jordanian Arabic', 'live', async () => { S.lang = 'ar'; const s0 = st(); await say('بدّي الخزاين أغمق شوي، وخلّي السطح زي ما هو.'); const s = st(); S.lang = 'en'; return res(genuine() && (s.cab !== s0.cab || s.colour !== s0.colour) && s.top === s0.top && isAr(last.text), `fronts ${s0.cab}→${s.cab}, top kept ${s.top === s0.top}`); }],
    ['2 Wardrobe from a description', 'live', async () => { reset(); await say('A wardrobe 2.4 metres wide and 2.5 metres high for long dresses, shirts and about twelve pairs of shoes.'); const s = st(); return res(genuine() && s.fur === 'wardrobe' && s.w12, `piece ${s.fur}, drawers ${s.drawers}`); }],
    ['3 More long-dress space, drawers kept', 'live', async () => { const s0 = st(); await say('I need more hanging space for long dresses, but keep all the drawers.'); const s = st(); return res(genuine() && s.longW > s0.longW && s.drawers >= s0.drawers, `long hanging ${s0.longW}→${s.longW} mm, drawers ${s0.drawers}→${s.drawers}`); }],
    ['4 Move shelves and add drawers', 'live', async () => { const s0 = st(); await say('Move a shelf up a little and add two drawers where there is room.'); const s = st(); return res(genuine() && s.w12 !== s0.w12 && s.drawers > s0.drawers, `drawers ${s0.drawers}→${s.drawers}`); }],
    ['20 Custom furniture from a description', 'live', async () => { reset(); await say('A low sideboard for the hallway, about 140 cm wide, 85 cm high and 40 cm deep.'); const s = st(); return res(genuine() && !!s.fur && !!s.w12, `piece ${s.fur}`); }],
    ['15 Reject malformed AI responses', 'local check', async () => { reset(); const s0 = st(); const m = await withReply('not json', () => A.send('Change the island')); const s = st(); return res(m && m.src === 'system' && s.mods === s0.mods, 'non-JSON reply rejected, nothing changed'); }],
    ['16 Reject unknown component ids', 'local check', async () => { const p = E.beginProposal('remove it'), tools = [{ name: 'kitchen_edit', inputSchema: { type: 'object', properties: { ops: { type: 'string' } }, required: ['ops'] }, execute: inp => E.AI13.kitchenEdit(JSON.parse(inp.ops)) }]; const before = JSON.stringify(S.project.modules); p.run([{ function: { name: 'kitchen_edit', arguments: { ops: '[{"op":"remove","id":"m-bogus"}]' } } }], tools); return res(p.rejected.length === 1 && JSON.stringify(S.project.modules) === before, p.rejected.map(r => r.why).join('; ')); }],
    ['17 Recover from Gemini unavailability', 'local check', async () => { const m = await withFetch(503, 'provider_unavailable', () => A.send('Add a coffee station')); const off = E.AIP.state; await E.checkProvider(); return res(m && m.src === 'fallback' && off === 'offline' && E.AIP.state === 'connected', `fallback labelled, status ${off} → ${E.AIP.state}`); }],
    ['18 Recover from free-tier quota exhaustion', 'local check', async () => { const m = await withFetch(429, 'quota', () => A.send('Add a coffee station')); const q = E.AIP.state; await E.checkProvider(); return res(m && m.src === 'fallback' && q === 'quota' && E.AIP.state === 'connected', `status ${q} → ${E.AIP.state}`); }]
  ];
  E.AI13.selfTest = async () => {
    if (running || !E.CAP.local) return; running = true;
    const keep = E.aiState(), chat = S.chat, lang = S.lang, mode = [S.aiMode, S.aiModeChosen], out = document.getElementById('ai13out');
    const results = E.AI13.results = []; const t0 = Date.now();
    E.AI13.resultsMeta = `${new Date().toISOString().slice(0, 16)} · ${E.AIP.label()} ${E.AIP.model} · ${navigator.userAgent.match(/(iPad|iPhone|Macintosh|Windows|Android)/) ? RegExp.$1 : 'device'}`;
    try {
      if (!(await E.AIP.ensureConsent())) return;
      for (let i = 0; i < SC.length; i++) {
        const [name, kind, fn] = SC[i];
        if (out) out.textContent = t('ai13.st.running', { i: i + 1, n: SC.length }) + ' ' + name;
        if (E.AIP.state === 'quota' && kind === 'live') { results.push({ name, kind, skip: true, detail: 'free-tier quota reached' }); continue; }
        let r; try { r = await fn(); } catch (e) { r = res(false, 'error: ' + (e && e.message)); }
        results.push(Object.assign({ name, kind, model: E.AIP.lastModel || E.AIP.model }, r));
      }
    } finally {
      Object.assign(S, structuredClone(keep)); S.chat = chat; S.lang = lang; [S.aiMode, S.aiModeChosen] = mode; S.aiPending = null; running = false;
      E.AI13.resultsMeta += ` · ${Math.round((Date.now() - t0) / 1000)} s · ${results.filter(r => r.ok).length}/${results.length} passed`;
      if (S.route === 'aisetup') E.render();
    }
  };
})(window.ELKA);
