/* ELKA AI V10 — customer requirements: the single owner of what the customer asked for.
   Every engine (scripted, Claude, local model) passes through here:
   1) before a turn, the customer's words are parsed into structured requirements. Every amount gets a ROLE (budget, target,
      over-by, reduce-by, price) and is never taken as a budget unless the customer states a budget. Materials, the island and
      the layout the customer asks for become LOCKED requirements unless they say they are flexible;
   2) after a turn, the design is checked against the requirements. A broken requirement is repaired (or the budget restored)
      and any budget conflict is explained with engine prices and concrete options.
   Requirements are what the customer said. Calculated values (estimate, over-by amount) are never stored as requirements. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), money = n => E.m(n);
  const R = E.Req = {};
  const AR_D = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬،]/g, ',');

  /* ---------------- amounts and their roles ---------------- */
  const CUR = '(?:jod|jd|dinars?|دنانير|دينار|د\\.?\\s?أ)';
  const AMT = new RegExp('(\\d{1,3}(?:[,\\s]\\d{3})+|\\d+(?:\\.\\d+)?)\\s*(k|thousand|الف|ألف|آلاف)?\\s*(' + CUR + ')?', 'gi');
  const OVERW = /\b(over|above|exceed\w*|more than|too much|higher than|beyond|surpass\w*)\b|أعلى|اعلى|زيادة|زياده|زايد|زدت|زِدت|زاد|زادت|فوق|أكثر|اكثر|تجاوز|تجاوزت|يتجاوز|تتجاوز|متجاوز|طلع|طالع/i;
  const RX = {
    overBy: /(?:\bby|(?:^|\s)ب)\s*$/i,                                                 /* "... over budget by", "أعلى ب" */
    overAfter: /^\s*(?:jod|jd|dinars?|دينار|دنانير)?\s*(?:over|above|more than|too much|beyond|in excess|زيادة|زياده|أكثر|اكثر|فوق|زايد)/i,
    reduce: /(?:reduce|cut|lower|drop|save|knock off|take off|bring (?:it |the (?:price|cost|total) )?down)\s*(?:it |the (?:price|cost|total) )?(?:by)?\s*(?:about|around)?\s*$|(?:نزّل|نزل|خفّض|خفض|وفّر|وفر|قلّل|قلل)[^\d]{0,15}$/i,
    budgetL: /(?:(?:my|our|the|a|total|overall|new|revised|maximum|max)\s+)?budget\s*(?:is|of|=|:|was|will be|would be|is now|now|limit(?: is)?|is only|is about|is around|is roughly|is approximately|around|about|up to)?\s*(?:about|around|roughly|approximately|only|just|up to)?\s*$|(?:can|could|want to|willing to|able to|happy to|prepared to|plan to)\s+(?:spend|afford|pay|invest)\s*(?:up to|about|around|max(?:imum)?|at most)?\s*$|(?:increase|raise|lift|change|set|move|update|lower|reduce|cut|drop)\s+(?:my |our |the )?budget\s+(?:to|at)\s*$|ميزاني(?:ت|ة)(?:ي|نا|كم)?\s*(?:هي|حوالي|تقريبا|تقريباً|بحدود|=|:|الجديدة|صارت)?\s*$|(?:معي|معاي|معنا|بقدر ادفع|بقدر أدفع|بدي ادفع|بدي أدفع)\s*(?:حوالي|تقريبا)?\s*$|(?:زوّد|زود|ارفع|غيّر|غير|خلّي|خلي)\s+(?:ال)?ميزاني(?:ة|ت)(?:ي|نا)?\s+(?:ل|إلى|الى)\s*$/i,
    budgetR: /^\s*(?:jod|jd|dinars?|دينار|دنانير)?\s*(?:budget|ميزانية|ميزانيتي)/i,
    target: /(?:within|under|below|at most|max(?:imum)?|no more than|not more than|less than|up to|cap(?:ped)? at|bring (?:it |the (?:price|cost|total) )?(?:down )?to|get (?:it |the (?:price|cost|total) )?(?:down )?to|keep (?:it |the (?:price|cost|total) )?(?:under|below|within|at)|reduce (?:it |the (?:price|cost|total) )?to|make it|fit (?:it )?(?:in|into|within)?|to)\s*(?:jod|jd)?\s*$|(?:ضمن|تحت|أقل من|اقل من|حدود|بحدود|ما يزيد عن|لا يتجاوز|ما يتجاوز|ل|إلى|الى)\s*$/i,
    price: /(?:costs?|price(?: is)?|total(?: is)?|came to|comes to|quoted|estimate(?: is)?|it(?:'s| is) now|now at|currently)\s*(?:of|at|about)?\s*$|(?:سعره|السعر|المجموع|التكلفة|صار)\s*$/i
  };
  R.money = text => { const s = AR_D(text), out = []; let m; AMT.lastIndex = 0;
    while ((m = AMT.exec(s))) { let v = parseFloat(m[1].replace(/[,\s]/g, '')); if (m[2]) v *= 1000; if (!(v >= 100)) continue; if (!m[3] && /^\s*(?:cm|mm|m\b|metres?|meters?|centimet\w*|سم|ملم|م\b|متر|سنتي\w*|x|×|by\b|في\b)/i.test(s.slice(m.index + m[0].length, m.index + m[0].length + 12))) continue;
      const left = s.slice(Math.max(0, m.index - 60), m.index), right = s.slice(m.index + m[0].length, m.index + m[0].length + 40), clause = s.slice(Math.max(0, m.index - 60), m.index + m[0].length + 40);
      let role = 'unknown';
      if (/(?:زدت|زادت|زاد|تجاوزت|تخطيت)\s+(?:عن\s+)?(?:ال)?ميزاني(?:تي|تنا|ة)\s*$/i.test(left) || (RX.overBy.test(left) && OVERW.test(clause)) || RX.overAfter.test(right)) role = 'over';
      else if (RX.reduce.test(left)) role = 'reduce';
      else if (RX.budgetL.test(left) || RX.budgetR.test(right)) role = 'budget';
      else if (RX.target.test(left)) role = 'target';
      else if (RX.price.test(left)) role = 'price';
      out.push({ value: Math.round(v), role, raw: m[0].trim(), cur: !!m[3] }); }
    return out; };

  /* ---------------- materials, island, layout the customer asks for ---------------- */
  const CAB = [[/walnut|جوز/i, 'm-walnut'], [/fumed|smoked oak|مدخن/i, 'm-fumed'], [/\boak\b|سنديان|بلوط/i, 'm-oak'], [/\bash\b|دردار/i, 'm-ash'], [/lacquer|painted|لاكر|دهان/i, 'm-lacquer'], [/melamine|ميلامين/i, 'm-melamine'], [/acrylic|أكريليك|اكريليك/i, 'm-acrylic']];
  const TOP = [[/quartz|كوارتز/i, 'm-quartz'], [/marble|رخام/i, 'm-marble'], [/granite|جرانيت|غرانيت/i, 'm-granite'], [/porcelain|بورسلان|بورسلين/i, 'm-porcelain'], [/\bhpl\b|laminate|لامينيت/i, 'm-hpl']];
  const TOPK = /counter|worktop|work top|top\b|سطح|أسطح|اسطح|كاونتر/i;
  const FLEX = /if possible|ideally|prefer(?:ably|red)?|maybe|perhaps|or (?:something )?similar|open to|not sure|flexible|doesn'?t have to|not necessarily|nice to have|إذا أمكن|اذا امكن|يفضل|يُفضّل|ممكن|مش ضروري|مو ضروري|لو أمكن|لو امكن/i;
  const NEG = /\b(?:no|not|without|instead of|rather than|don'?t want|hate|dislike)\b[^,.;]{0,18}$|(?:بدون|بلا|مش|ما بدي|لا أريد|لا اريد|بدل)\s*[^,.;،]{0,12}$/i;
  const CHANGE = /\b(?:change|switch|swap|make (?:it|them|the \w+)|go with|use|instead|replace|try)\b|غيّر|غير|بدّل|بدل|خلّيه|خليه|حوّل|حول|استخدم|استبدل/i;
  const ISL = /island|جزيرة|جزيره/i, NOISL = /\b(?:no|without|remove|drop|delete|get rid of|lose)\b[^,.;]{0,14}island|بدون جزير|بلا جزير|شيل الجزير|احذف الجزير|ما بدي جزير/i;
  const BIGISL = /(?:large|big|bigger|generous|long|spacious)\w*\s+island|island[^,.;]{0,12}(?:large|big)|جزيرة كبير|جزيره كبير/i;
  const LAY = [[/\bl[- ]?shaped?\b|حرف l|شكل l/i, 'L'], [/\bu[- ]?shaped?\b|حرف u|شكل u/i, 'U'], [/galley|parallel|متوازي/i, 'galley'], [/\bstraight\b|one wall|single wall|مستقيم|حائط واحد/i, 'straight'], [/peninsula|شبه جزيرة/i, 'peninsula']];
  const clauses = s => s.split(/[,.;!?\n]|\bbut\b|\band\b|\bwith\b|،| مع | لكن | بس /i);
  R.parse = (text, p) => { const s = AR_D(text), out = { money: R.money(s), cab: null, top: null, island: null, layout: null, unlock: [] };
    clauses(s).forEach(cl => { const flex = FLEX.test(cl);
      // In a change from A to B, select the destination, not the first material named.
      const arabicReplacement=cl.match(/^\s*(?:استبدل|بدّل|بدل)\s+.+?\s+ب(?:ال)?(جوز|سنديان|بلوط|دردار|لاكر|دهان|ميلامين|أكريليك|اكريليك|كوارتز|رخام|جرانيت|غرانيت|بورسلان|بورسلين|لامينيت)(.*)$/i);
      const destination=arabicReplacement?arabicReplacement[1]+arabicReplacement[2]:CHANGE.test(cl)?cl.match(/(?:\bto\b|إلى|الى)\s+(.+)$/i)?.[1]:null;
      const tp = (destination&&TOP.find(([rx])=>rx.test(destination)))||TOP.find(([rx]) => rx.test(cl));
      const cb = (destination&&CAB.find(([rx])=>rx.test(destination)))||CAB.find(([rx]) => rx.test(cl));
      const negFor = rx => { if(arabicReplacement&&rx.test(destination))return false; const m = cl.match(rx); return m ? NEG.test(cl.slice(0, m.index)) : false; };
      if (tp && (TOPK.test(cl) || !cb) && !negFor(tp[0])) out.top = { id: tp[1], locked: !flex, change: CHANGE.test(cl) };
      if (cb && !negFor(cb[0]) && !(tp && TOPK.test(cl) && cl.search(cb[0]) > cl.search(TOPK))) out.cab = { id: cb[1], locked: !flex, change: CHANGE.test(cl) };
      if (cb && negFor(cb[0])) out.unlock.push('cabMat'); if (tp && negFor(tp[0])) out.unlock.push('counterMat'); });
    if (NOISL.test(s)) out.island = { want: false }; else if (ISL.test(s) && !/(?:smaller|reduce|shrink|أصغر|اصغر)[^,.;]{0,15}island|island[^,.;]{0,12}(?:smaller|shorter)/i.test(s)) out.island = { want: true, min: BIGISL.test(s) ? 240 : 0, locked: !FLEX.test(s) };
    const ly = LAY.find(([rx]) => rx.test(s)); if (ly) out.layout = { id: ly[1], locked: !FLEX.test(s) };
    if (/(?:you can|feel free to|ok(?:ay)? to|happy to|fine to)\s+(?:change|swap|switch)\s+(?:the )?(?:wood|material|fronts?|cabinet)|any (?:wood|material) is fine|مش مشكلة (?:تغير|تغيير) (?:الخشب|المادة)/i.test(s)) out.unlock.push('cabMat');
    if (/(?:you can|feel free to|ok(?:ay)? to|fine to)\s+(?:change|swap)\s+(?:the )?(?:counter|worktop|top)/i.test(s)) out.unlock.push('counterMat');
    out.budget = R.pickBudget(out.money, p); out.target = (out.money.find(x => x.role === 'target') || {}).value || null;
    out.over = (out.money.find(x => x.role === 'over') || {}).value || null;
    out.wantsPriceReduction = /too expensive|cheaper|less expensive|reduce (?:the )?(?:price|cost)|lower (?:the )?(?:price|cost)|bring (?:it|the price|the cost) down|أرخص|ارخص|غالي|نزل السعر|خفض السعر|خفّض السعر/i.test(s);
    out.wantsFit = !!(out.target || out.over || /within (?:my |the |our )?budget|under (?:my |the )?budget|fit (?:in|into|within)? ?(?:my |the )?budget|bring (?:it|the price|the cost) (?:down|within)|too expensive|cheaper|less expensive|reduce (?:the )?(?:price|cost)|lower (?:the )?(?:price|cost)|ضمن (?:ال)?ميزاني|أرخص|ارخص|غالي|نزل السعر|خفض السعر/i.test(s));
    return out; };
  /* the ONLY way a budget changes: an amount the customer states as their budget; or a lone amount given in answer to the budget question */
  R.pickBudget = (mon, p) => { const b = mon.filter(x => x.role === 'budget'); if (b.length) return b[b.length - 1].value;
    const unk = mon.filter(x => x.role === 'unknown'); if (p && !p.budget && unk.length === 1 && mon.length === 1 && (p.asked || {}).budget) return unk[0].value; return null; };

  /* ---------------- the requirements record ---------------- */
  R.ensure = p => { p.req = p.req || { v: 1, budget: null, materials: {}, island: null, layout: null, lifestyle: {}, unresolved: [], history: [] }; p.locks = p.locks || {}; return p.req; };
  const note = (q, field, from, to, text) => { q.history.push({ at: Date.now(), field, from: from == null ? null : from, to: to == null ? null : to, text: String(text || '').slice(0, 160) }); if (q.history.length > 60) q.history.shift(); };
  R.absorb = (p, text, src) => { const q = R.ensure(p), P = R.parse(text, p), lk = p.locks;
    if (P.budget && P.budget !== p.budget) { note(q, 'budget', p.budget, P.budget, text); q.budget = { value: P.budget, source: src || 'customer', text: String(text).slice(0, 160), at: Date.now() }; p.budget = P.budget; p.answered.budget = true; }
    else if (P.budget && !q.budget) q.budget = { value: P.budget, source: src || 'customer', text: String(text).slice(0, 160), at: Date.now() };
    [['cab', 'cabMat'], ['top', 'counterMat']].forEach(([k, f]) => { const m = P[k]; if (!m) return; const was = q.materials[f]; q.materials[f] = { id: m.id, locked: m.locked, at: Date.now() }; if (!was || was.id !== m.id) note(q, f, was && was.id, m.id, text);
      if (m.locked) lk[f] = true; else delete lk[f]; });
    P.unlock.forEach(f => { delete lk[f]; if (q.materials[f]) q.materials[f].locked = false; note(q, f + '.unlocked', null, null, text); });
    if (P.island) { if (P.island.want === false) { q.island = { want: false, at: Date.now() }; delete lk.island; delete lk.islandMin; delete lk.islandWanted; note(q, 'island', 'wanted', 'none', text); }
      else { q.island = { want: true, min: Math.max(P.island.min || 0, (q.island && q.island.min) || 0), locked: P.island.locked, at: Date.now() }; if (P.island.locked) { lk.islandWanted = true; if (q.island.min) lk.islandMin = q.island.min; } } }
    if (P.layout) { q.layout = { id: P.layout.id, locked: P.layout.locked, at: Date.now() }; if (P.layout.locked) lk.layout = P.layout.id; }
    if (P.over && p.budget) q.lastOver = { value: P.over, at: Date.now() };          /* a calculated amount the customer quoted: kept for context, never a requirement */
    q.unresolved = R.unresolved(p); return P; };
  R.unresolved = p => { const A = p.answered || {}, out = []; if (!A.dims) out.push('room size'); if (!p.budget) out.push('budget'); if (!A.style) out.push('style'); if (!A.materials) out.push('materials'); if (!A.appliances) out.push('appliances'); return out; };
  R.summary = p => { const q = R.ensure(p); return { budgetJOD: p.budget || null, budgetSource: q.budget ? q.budget.source : null, lockedRequirements: Object.keys(p.locks || {}).filter(k => p.locks[k]), materials: q.materials, island: q.island, layout: q.layout, lifestyle: p.brief || {}, unresolved: q.unresolved, calculatedEstimateJOD: E.total(p), overBudgetByJOD: p.budget && E.total(p) > p.budget ? E.total(p) - p.budget : 0, note: 'Requirements are what the customer said. The estimate and the over-budget amount are calculated, not requirements.' }; };

  /* ---------------- after a turn: check, repair, explain ---------------- */
  const isl = p => (p.modules || []).find(m => m.type === 'island' && !m.pen);
  R.check = (p, before, P) => { const q = R.ensure(p), lk = p.locks || {}, v = [];
    if (p.budget !== before.budget && !(P && P.budget === p.budget)) v.push({ k: 'budget', want: before.budget, got: p.budget });
    [['cabMat', 'cab'], ['counterMat', 'top']].forEach(([f, k]) => { const m = q.materials[f]; if (m && m.locked && p[f] !== m.id && !(P && P[k] && P[k].id === p[f])) v.push({ k: f, want: m.id, got: p[f] }); });
    if (q.island && q.island.want && q.island.locked && (p.type === 'kitchen' || p.type === 'full') && (p.modules || []).length) { const m = isl(p); if (!m) v.push({ k: 'island', want: q.island.min || 'any', got: 'none' }); else if (q.island.min && m.w < q.island.min) v.push({ k: 'islandSize', want: q.island.min, got: m.w }); }
    if (q.layout && q.layout.locked && p.layout !== q.layout.id && (p.modules || []).length && !(P && P.layout)) v.push({ k: 'layout', want: q.layout.id, got: p.layout });
    return v; };
  R.repair = (p, viol, before) => { let regen = false;
    viol.forEach(x => { if (x.k === 'budget') p.budget = x.want; else if (x.k === 'cabMat') { p.cabMat = x.want; if (before && before.cabMat === x.want) p.colour = before.colour; } else if (x.k === 'counterMat') p.counterMat = x.want; else if (x.k === 'layout') { p.layout = x.want; regen = true; } });
    if (regen) E.regen('force');
    const iv = viol.find(x => x.k === 'island' || x.k === 'islandSize');
    if (iv || (regen && R.ensure(p).island && R.ensure(p).island.want)) { const T = E.Agent.Tools, m = isl(p); if (!m) T.island({ action: 'add' }); const mm = isl(p), min = R.ensure(p).island.min; if (mm && min && mm.w < min) T.island({ action: 'resize', widthCm: min }); }
  };
  /* engine-priced options when the locked requirements cannot meet the budget */
  const onClone = (p, fn) => { const keep = S.project, c = E.clone(p); S.project = c; try { return fn(c); } catch (e) { return null; } finally { S.project = keep; } };
  const cheapest = c => { const C = E.optionCandidates(c); const best = C.length ? C.reduce((a, b) => (b.total < a.total ? b : a)) : null; return best ? { total: best.total, cfg: best.cfg } : { total: E.total(c), cfg: null }; };
  R.conflict = (p, goal) => { goal = goal || p.budget; if (!goal || E.quoteOf(p).empty) return null; const q = R.ensure(p), out = [], lk = p.locks || {};
    const keepAll = onClone(p, c => cheapest(c)); if (!keepAll) return null; if (keepAll.total <= goal) return { fits: true, total: keepAll.total, goal };
    const m = isl(p);
    const minW = Math.max(180, (q.island && q.island.want && q.island.min) || 0); if (m && m.w > minW) { const r = onClone(p, c => { E.Agent.Tools.island({ action: 'resize', widthCm: minW }); return Object.assign(cheapest(c), { w: (isl(c) || {}).w }); }); if (r && r.total < keepAll.total - 50) out.push({ k: 'smallerIsland', total: r.total, w: r.w, breaks: q.island && q.island.min > r.w ? 'islandSize' : '' }); }
    if (lk.cabMat) { [['m-oak'], ['m-ash'], ['m-lacquer']].forEach(([id]) => { if (id === p.cabMat || out.some(o => o.k === 'cab')) return; const r = onClone(p, c => { c.cabMat = id; if (E.mat(id).paint && !c.colour) c.colour = 'ivory'; c.locks = Object.assign({}, c.locks, { cabMat: true }); return cheapest(c); }); if (r && r.total <= goal) out.push({ k: 'cab', id, total: r.total, breaks: 'cabMat' }); }); }
    if (m) { const r = onClone(p, c => { E.Agent.Tools.island({ action: 'remove' }); return cheapest(c); }); if (r && r.total < keepAll.total - 50) out.push({ k: 'noIsland', total: r.total, breaks: q.island && q.island.want ? 'island' : '' }); }
    if (!lk.layout && !(q.layout && q.layout.locked)) { const alt = onClone(p, c => { const lays = ['L', 'straight', 'galley'].filter(l => l !== c.layout); let best = null; lays.forEach(l => { const k = E.clone(c); S.project = k; k.layout = l; E.regen('force'); if (q.island && q.island.want && !isl(k)) E.Agent.Tools.island({ action: 'add' }); const r = cheapest(k); if (E.validate(k, 0).filter(x => x.sev === 'err').length === 0 && (!best || r.total < best.total)) best = Object.assign(r, { lay: l, isl: !!isl(k) }); }); return best; }); if (alt && alt.total < keepAll.total - 50) out.push({ k: 'layout', lay: alt.lay, total: alt.total, isl: alt.isl }); }
    out.push({ k: 'budget', total: keepAll.total });
    return { fits: false, goal, min: keepAll.total, over: keepAll.total - goal, cfg: keepAll.cfg, options: out.sort((a, b) => a.total - b.total).slice(0, 4) }; };
  R.optText = o => o.k === 'smallerIsland' ? t('rq.o.smallerIsland', { w: o.w, total: money(o.total) }) : o.k === 'cab' ? t('rq.o.cab', { m: L(E.mat(o.id).name), total: money(o.total) }) : o.k === 'noIsland' ? t('rq.o.noIsland', { total: money(o.total) }) : o.k === 'layout' ? t('rq.o.layout', { l: t('lay.' + o.lay), total: money(o.total) }) : t('rq.o.budget', { total: money(o.total) });
  R.keptList = p => { const q = R.ensure(p), k = []; if (q.materials.cabMat && q.materials.cabMat.locked) k.push(L(E.mat(q.materials.cabMat.id).name)); if (q.materials.counterMat && q.materials.counterMat.locked) k.push(L(E.mat(q.materials.counterMat.id).name)); if (q.island && q.island.want && q.island.locked) k.push(t('rq.theIsland')); return k.length ? k.join(t('rq.and')) : t('rq.yourChoices'); };
  /* V12: what the current design uses and why, so a customer who quotes an old figure still gets the explanation they asked for */
  R.whyNow = p => { try { const isl = (p.modules || []).filter(m => m.type === 'island').reduce((a, m) => a + (m.w || 0), 0);
    return t('rq.whyNow', { kept: (p.locks || {}).cabMat ? t('rq.whyKept') : '', cab: L(E.mat(p.cabMat).name), top: L(E.mat(p.counterMat).name), isl: isl ? t('rq.whyIsl', { w: isl }) : t('rq.whyNoIsl') }); } catch (e) { return ''; } };
  R.conflictText = (p, c) => { if (!c || c.fits) return ''; const lkd = [];
    const q = R.ensure(p); if (q.materials.cabMat && q.materials.cabMat.locked) lkd.push(L(E.mat(q.materials.cabMat.id).name)); if (q.materials.counterMat && q.materials.counterMat.locked) lkd.push(L(E.mat(q.materials.counterMat.id).name)); if (q.island && q.island.want && q.island.locked) lkd.push(t('rq.theIsland'));
    const opt = c.options.map((o, i) => (i + 1) + '. ' + (o.k === 'smallerIsland' ? t('rq.o.smallerIsland', { w: o.w, total: money(o.total) }) : o.k === 'cab' ? t('rq.o.cab', { m: L(E.mat(o.id).name), total: money(o.total) }) : o.k === 'noIsland' ? t('rq.o.noIsland', { total: money(o.total) }) : o.k === 'layout' ? t('rq.o.layout', { l: t('lay.' + o.lay), total: money(o.total) }) : t('rq.o.budget', { total: money(o.total) }))).join('\n');
    return t('rq.conflict', { keep: lkd.length ? lkd.join(t('rq.and')) : t('rq.yourChoices'), min: money(c.min), b: money(c.goal), d: money(c.over) }) + '\n' + opt + '\n' + t('rq.ask'); };
  /* apply the cheapest finishes that keep every locked requirement (used when the customer asks to fit the budget) */
  R.fitLocked = (p, goal) => { const r = E.Opt ? E.Opt.luxuryUnder(p, goal) : null; if (r && r.fits) { if (r.cfg) E.Opt.apply(r); return { fits: true, r }; }
    const c = cheapest(p); if (c.cfg) { E.applyOption(c.cfg); } return { fits: false, conflict: R.conflict(S.project, goal) }; };

  /* ---------------- every turn, every engine ---------------- */
  const A = E.Agent, send0 = A.send;
  A.send = async (txt, opts) => {
    if(E.ENV.conversation) await E.providerReady;
    if ((opts?.force || E.AI9.pick()) === "local") return A.liveSend(txt,{force:"local"});
    const ta = document.getElementById('ai-in'), text = String(txt != null ? txt : (ta ? ta.value : '')).trim(); if (!text) return send0(txt, opts);
    const p0 = S.project, P = R.absorb(p0, text); const before = { budget: p0.budget, cabMat: p0.cabMat, colour: p0.colour, counterMat: p0.counterMat };
    R.lastText = text; R.lastParse = P; R.lastTotal = E.quoteOf(p0).empty ? null : E.total(p0);
    const msg = await send0(txt, opts); const p = S.project; if (!msg || msg.role !== 'assistant') return msg;
    const v = R.check(p, before, P); let changed = false;
    if (v.length) { R.repair(p, v, before); changed = true; msg.repaired = v.map(x => x.k); }
    /* a budget conflict is explained with engine numbers, never hidden */
    const goal = p.budget; let ct = '';
    const scripted = msg.src === 'guided' || msg.src === 'fallback';
    if (goal && !E.quoteOf(p).empty && (p.modules || []).length && E.total(p) > goal && (changed || ((P.wantsFit || P.budget) && scripted))) {
      if (P.wantsFit && !changed) { const f = R.fitLocked(p, goal); if (f.fits) { msg.text = t('rq.fitted', { total: money(E.total(S.project)), b: money(goal) }) + R.keptLine(S.project); changed = true; } else ct = R.conflictText(S.project, f.conflict); }
      else ct = R.conflictText(p, R.conflict(p, goal)); }
    if (changed && !ct && E.total(S.project) <= (goal || Infinity) && msg.repaired) msg.text = t('rq.repaired', { what: msg.repaired.map(k => t('rq.k.' + k)).join(t('rq.and')) }) + ' ' + t('rq.nowTotal', { total: money(E.total(S.project)) });
    if (ct) { msg.text = (msg.repaired ? t('rq.repairedShort', { what: msg.repaired.map(k => t('rq.k.' + k)).join(t('rq.and')) }) + '\n\n' : (msg.text && !scripted ? msg.text + '\n\n' : '')) + ct; msg.conflict = true; }
    /* the customer quoted an over-budget amount: answer with the real numbers */
    /* compare the customer's figure with the design as it was when they wrote (the price before this turn) */
    if (P.over && goal && !ct && R.lastTotal != null) { const was = R.lastTotal, realWas = was - goal, now = E.total(S.project), moved = Math.abs(now - was) > 0.5;
      if (realWas <= 0 && !moved) { msg.text = t('rq.overStale', { total: money(was), b: money(goal), d: money(-realWas) }) + ' ' + R.whyNow(S.project) + (scripted ? '' : '\n\n' + (msg.text || '')); changed = true; }
      else if (realWas > 0 && Math.abs(realWas - P.over) > 5) { msg.text = t('rq.overDiff', { d: money(realWas), b: money(goal) }) + '\n\n' + (msg.text || ''); changed = true; } }
    /* "cheaper" while locked choices block it: offer priced options instead of an empty change */
    if (!ct && /cheaper|less expensive|lower (?:the )?(?:price|cost)|reduce (?:the )?(?:price|cost)|أرخص|ارخص|أوفر|اوفر|نزّل السعر|نزل السعر/i.test(text) && scripted && R.lastTotal != null && E.total(S.project) >= R.lastTotal - 1) {
      const c = R.conflict(S.project, Math.max(100, R.lastTotal - 1)); if (c && !c.fits && c.options.length > 1) { msg.text = t('rq.cheaperLocked', { total: money(E.total(S.project)), keep: R.keptList(S.project) }) + '\n' + c.options.filter(o => o.k !== 'budget').map((o, i) => (i + 1) + '. ' + R.optText(o)).join('\n') + '\n' + t('rq.ask'); changed = true; } }
    /* a bare acknowledgement gets the price and budget status (scripted replies only) */
    if (!ct && scripted && (msg.text || '').length < 60 && !E.quoteOf(S.project).empty && R.lastTotal != null && E.total(S.project) !== R.lastTotal) { const tot = E.total(S.project); msg.text = (msg.text || '') + ' ' + (goal ? t(tot <= goal ? 'rq.statusIn' : 'rq.statusOver', { total: money(tot), b: money(goal), d: money(Math.abs(goal - tot)) }) : t('rq.nowTotal', { total: money(tot) })); changed = true; }
    R.lastTotal = E.quoteOf(S.project).empty ? null : E.total(S.project);
    if (changed || ct) { if (E.Agent.diff && E.Agent.snap) { /* the change list shown under the reply follows the final design */ } A.paint(); if (E.Studio) E.Studio.refresh(true); if (E.Voice && E.Voice.onReply && (changed || ct)) { /* speech already queued from the original reply; the corrected text is on screen */ } }
    return msg; };
  R.keptLine = p => { const q = R.ensure(p), k = []; if (q.materials.cabMat && q.materials.cabMat.locked) k.push(L(E.mat(p.cabMat).name)); if (q.island && q.island.want && isl(p)) k.push(t('rq.theIsland')); return k.length ? ' ' + t('rq.kept', { v: k.join(t('rq.and')) }) : ''; };

  const CHANGE13 = /(dark|light|chang|differ|instead|swap|replace|warm|cool|another|other|less|more|brighter|richer|غمق|أغمق|اغمق|غامق|فاتح|افتح|أفتح|غير|غيّر|بدل|بدّل|ثاني|تاني|بدلاً|مختلف)/i;
  const PART13 = { cab: /(cabinet|front|door|unit|cupboard|wood|كاب|خزائن|خزاين|خزانة|واجه|دواليب|أبواب|ابواب|خشب)/i, top: /(worktop|countertop|counter|top|surface|stone|سطح|رخام|كونتر|حجر)/i };
  R.asksChange = (k, text) => !!text && PART13[k].test(text) && CHANGE13.test(text);
  /* ---------------- guards on the AI's tool calls ---------------- */
  const tools0 = E.AI9 && E.AI9.tools;
  if (tools0) E.AI9.tools = (list, chips) => tools0(list, chips).map(x => {
    if (x.name === 'update_requirements') return Object.assign({}, x, { description: x.description + ' budgetJOD: ONLY when the customer states a budget in their own words ("my budget is…", "increase my budget to…"). Never pass an over-budget amount, a difference or a price as budgetJOD. Locked materials change only when the customer asks for a different material.', execute: inp => { inp = Object.assign({}, inp || {}); const notes = [], P = R.lastParse || { money: [] };
      if (inp.budgetJOD != null) { const ok = P.money.some(m => m.role === 'budget' && Math.abs(m.value - inp.budgetJOD) <= 1); if (!ok) { notes.push('budgetJOD ignored: the customer did not state ' + inp.budgetJOD + ' as their budget in this message. Budget stays ' + (S.project.budget || 'unset') + '.'); delete inp.budgetJOD; } }
      const q = R.ensure(S.project); [['cabinetMaterial', 'cabMat', 'cab'], ['countertopMaterial', 'counterMat', 'top']].forEach(([a, f, k]) => { const m = q.materials[f]; if (inp[a] && m && m.locked && inp[a] !== m.id && !(P[k] && P[k].id === inp[a])) {
        /* V13: an explicit request to change that element ("make the cabinets darker", "غيّر السطح") also unlocks it; the new choice becomes the requirement */
        if (R.asksChange(k, R.lastText)) { q.materials[f] = { id: inp[a], locked: true, at: Date.now() }; return; }
        notes.push(a + ' not changed: the customer asked for ' + m.id + ' and has not asked to change it.'); delete inp[a]; } });
      const r = x.execute(inp); return notes.length ? Object.assign({}, r, { refused: notes }) : r; } });
    if (x.name === 'fit_to_budget') return Object.assign({}, x, { description: 'Fit the design to the customer budget (or a lower target the customer gave) while keeping every locked requirement. If impossible, returns engine-priced options to explain.', execute: E.AI9.txn('fit_to_budget', inp => { const goal = Math.min((inp && inp.targetJOD) || S.project.budget || Infinity, S.project.budget || Infinity); if (!isFinite(goal)) return { error: 'No budget given by the customer yet.' }; const f = R.fitLocked(S.project, goal); return f.fits ? { fits: true, totalJOD: E.total(S.project), budgetJOD: S.project.budget, keptRequirements: Object.keys(S.project.locks || {}) } : { fits: false, conflict: f.conflict, instruction: 'Explain this conflict to the customer with these numbers and ask which option they prefer.' }; }) });
    return x; }).concat([
    { name: 'get_requirements', description: 'The customer requirements as stated (budget, locked and flexible choices, island, layout, lifestyle, unresolved questions), separate from calculated values.', inputSchema: { type: 'object', properties: {} }, execute: () => R.summary(S.project) },
    { name: 'explain_budget_conflict', description: 'Engine-priced options when the locked requirements cannot meet the budget: the lowest price keeping everything, and what each relaxation would cost.', inputSchema: { type: 'object', properties: {} }, execute: () => R.conflict(S.project) || { error: 'No design or no budget yet.' } }]);
  /* the AI reads the requirements every turn */
  const sum0 = A.Tools.summary; A.Tools.summary = () => Object.assign(sum0(), { requirements: R.summary(S.project) });
})(window.ELKA);
