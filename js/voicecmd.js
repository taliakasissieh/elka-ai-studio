/* ELKA AI — direct commands and showroom questions, spoken or typed.
   View commands drive the real 3D view; product answers come only from the ELKA catalogue and the company
   knowledge base. Nothing here invents a dimension, price, stock level, discount or delivery promise,
   and nothing consequential happens without the visitor pressing a confirmation button. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), money = n => E.m(n), ACT = E.ACT;
  const C = E.VCmd = { pid: null, list: [], at: 0, pend: null };
  const fresh = () => Date.now() - C.at < 15 * 60e3;

  /* ---------- which product the visitor means ---------- */
  const KIND = [[/three[- ]?seat|sofa|couch|settee|كنب|كنبة|صوفا/i, /sofa|كنبة/i], [/arm ?chair|lounge chair|كرسي (?:استرخاء|بذراعين)|فوتيه/i, /armchair|lounge/i], [/coffee table|طاولة (?:قهوة|وسط)/i, /coffee table|طاولة قهوة/i],
    [/dining table|طاولة (?:طعام|سفرة)|سفرة/i, /dining table|طاولة طعام/i], [/dining chair|chairs?\b|كراسي|كرسي/i, /chair|كرسي/i], [/\bbed\b|سرير/i, /\bbed\b|سرير/i], [/sideboard|buffet|بوفيه/i, /sideboard|بوفيه/i],
    [/wardrobe|closet|خزانة ملابس|دولاب/i, /wardrobe|خزانة ملابس/i], [/tv unit|media|تلفزيون|تلفاز/i, /tv|media|تلفاز/i], [/bookcase|shelving|مكتبة/i, /bookcase|مكتبة/i], [/\bdesk\b|مكتب/i, /desk|مكتب/i]];
  function findProd(s) {
    for (const [q, n] of KIND) if (q.test(s)) { const pool = C.list.map(E.prod).filter(Boolean).concat(E.cfg.products); const p = pool.find(p => n.test(p.name.en) || n.test(p.name.ar)); if (p) return p; }
    if (C.pid && fresh() && /\b(?:this|it|that|its|the same|this one)\b|هذا|هذه|هاي|هاد|هيدا|هذي|ـه\b/i.test(s)) return E.prod(C.pid);
    return null;
  }
  C.note = m => { if (m && m.products && m.products.length) { C.list = m.products.slice(); C.pid = m.products[0]; C.at = Date.now(); } };
  const po = ACT.popen; if (po) ACT.popen = (el, ev) => { if (el && el.dataset && el.dataset.id) { C.pid = el.dataset.id; C.at = Date.now(); } return po(el, ev); };

  const kb = q => (E.kbSearch ? E.kbSearch(q) : [])[0];
  const kbAns = (hit, k) => t('vc.kb', { title: hit.title, text: hit.snip });
  const demoCat = () => !(Array.isArray(S.settings.products) && S.settings.products.length);
  const hasDesign = () => S.project.type !== 'furniture' && S.project.modules.length && !(E.isDraft && E.isDraft(S.project));
  const nums = s => (String(s).replace(/,/g, '.').match(/\d+(?:\.\d+)?\s*(?:cm|سم|m\b|م\b|متر|سنتي)?/gi) || []).map(x => { const v = parseFloat(x); return /cm|سم|سنتي/i.test(x) || v > 10 ? v : v * 100; });
  const human = () => S.kiosk ? [['vconfirm', 'assist', t('vc.callStaff')]] : [['go', 'designer', t('vc.bookOpen')]].concat(S.settings.company && S.settings.company.whatsapp ? [['vwa', '', t('as.wa')]] : []);
  const showDesign = then => () => { if (E.Voice && E.Voice.mode === 'voice') E.Voice.setMode('live'); S.k3 = true; if (!E.inStudio()) E.go('studio'); else if (E.Studio) { E.Studio.show('design'); E.Studio.refresh(true); } if (then) setTimeout(then, 450); };

  /* ---------- the fitting check for doorways ---------- */
  function fit(p, w, h, assumedH) {
    const d = [p.dims.w, p.dims.d, p.dims.h].sort((a, b) => a - b), a = d[0], b = d[1], m = 2;
    const base = { name: L(p.name), a, b, w: Math.round(w), h: Math.round(h) };
    let k = a <= w - m && b <= h - m ? 'vc.fitYes' : a <= w - m && b <= Math.hypot(w, h) - m ? 'vc.fitTilt' : 'vc.fitNo';
    return t(k, Object.assign(base, { gap: Math.round(w - a) })) + (assumedH ? ' ' + t('vc.fitAssumedH', { h: Math.round(h) }) : '') + ' ' + t('vc.fitNote');
  }

  /* ---------- the commands, in order ---------- */
  const R = {
    evening: /\b(?:evening|night)\b[^.?!]*\b(?:light|lighting|mode|view|look)\b|\b(?:show|see|view)\b[^.?!]*\b(?:evening|night)\b|إضاءة (?:المساء|مسائية|ليلية)|(?:اعرض|وريني|أرني)[^.؟]*(?:بالليل|المساء|مسائي)/i, day: /\b(?:daylight|day ?light|day mode|morning light)\b|إضاءة (?:النهار|نهارية)|بالنهار/i,
    open: /\bopen\b.*\b(doors?|drawers?|cabinets?|cupboards?)\b|افتح (?:ال)?(أبواب|ابواب|أدراج|ادراج|الخزائن|خزائن)/i, close: /\bclose\b.*\b(doors?|drawers?|cabinets?)\b|(?:اغلق|أغلق|سكر|سكّر) (?:ال)?(أبواب|ابواب|أدراج|ادراج)/i,
    top: /\btop view\b|from above|bird'?s?[- ]eye|overhead|من (?:فوق|الأعلى|الاعلى)|منظر علوي/i, front: /\bfront view\b|from the front|من (?:الأمام|الامام|قدام)/i, eye: /eye[- ]level|standing view|بمستوى النظر|مستوى العين/i,
    walk: /walk ?(?:me )?(?:through|around)|walkthrough|first[- ]person|(?:خليني|دعني) (?:أتجول|اتجول|أمشي)|تجول|جولة/i, plan2d: /\b2d\b|floor plan|plan view|المخطط|ثنائي الأبعاد/i,
    quote: /\b(?:generate|prepare|make|create|show|give|send)\b.*\b(?:quot(?:e|ation)|estimate)\b|\bquotation\b|عرض (?:ال)?سعر|تسعيرة|فاتورة مبدئية/i,
    human: /\b(?:talk|speak|chat)\b.*\b(?:person|human|someone|staff|designer|sales|somebody)\b|real person|(?:أحكي|احكي|أتكلم|اتكلم) مع (?:موظف|شخص|حدا|مصمم)|موظف|مندوب/i,
    book: /\bbook\b|appointment|schedule a (?:visit|meeting|call)|visit the showroom|(?:احجز|أحجز|حجز) |موعد|زيارة (?:المعرض|للمعرض)/i,
    sample: /\bsamples?\b|\bswatch(?:es)?\b|عين(?:ة|ات)/i,
    delivery: /\bdeliver(?:y|ies)?\b.*\b(?:cost|price|charge|fee|how much)\b|\b(?:cost|price|charge|fee|how much)\b.*\bdeliver|(?:كم|بكم|سعر|تكلفة) (?:ال)?(?:توصيل|شحن)|(?:ال)?توصيل (?:بكم|كم)/i,
    order: /where(?:'s| is) my order|order status|track(?:ing)? (?:my )?order|وين (?:طلبي|طلبيتي)|حالة (?:ال)?طلب|طلبيتي/i,
    compare: /\bcompare\b|which (?:one|design|option) is (?:better|cheaper)|قارن|أيهما أرخص|ايهما ارخص|مقارنة/i,
    dims: /\b(?:width|size|dimensions?|measure(?:ments)?|depth|height|how (?:big|long|large|wide|deep|tall|high))\b|عرض|مقاس|أبعاد|ابعاد|طول|عمق|ارتفاع|قديش (?:حجم|عرض)/i,
    fit: /fit through|get (?:it )?(?:through|into)|through (?:my|the|our) (?:front )?(?:door|doorway|entrance)|doorway|\b(?:lift|elevator|stairs|staircase)\b|يدخل|يفوت|يمر من|من الباب|المصعد|الدرج/i,
    avail: /\bavailable\b|in stock|\bstock\b|do you have (?:it|this)|متوفر|متاح|موجود(?: عندكم)?/i,
    custom: /customi[sz]e|change (?:the )?(?:fabric|colou?r|finish|legs?|upholstery)|other (?:fabrics?|colou?rs?|finishes)|\bfabrics?\b|upholster|(?:غير|تغيير|أغير|اغير) (?:ال)?(?:قماش|لون)|قماش|تفصيل/i,
    price: /\bprice\b|\bcost\b|how much|بكم|كم سعر|سعره|سعرها|كم حقه|كم ثمن/i,
    lead: /how long|production|lead ?time|\bmake (?:it|one)\b|manufactur|when (?:can|will) (?:i|it|we)|كم (?:يوم|أسبوع|اسبوع|مدة)|مدة (?:ال)?(?:تصنيع|تجهيز)|متى (?:يجهز|بيجهز|جاهز)|التصنيع/i,
    display: /(?:see|view|look at|try) (?:it|this|one|them)? ?in (?:the )?showroom|on display|display model|(?:بالمعرض|في المعرض) (?:أشوف|اشوف)?|أشوفه بالمعرض|اشوفها بالمعرض/i,
    recommend: /what (?:material|finish|worktop|countertop)s? (?:do|would) you recommend|recommend (?:a |some )?(?:materials?|finish(?:es)?|worktops?|countertops?)|best materials?|شو (?:بتنصح|تنصح)|ماذا تنصح|(?:أنسب|انسب|أفضل|افضل) (?:خامة|مادة|خشب)/i
  };

  function cmpMaterials(s) {
    const named = E.cfg.mats.filter(m => [m.name.en, m.name.ar].some(n => { const w = String(n).split(/[\s,()]+/)[0]; return w.length > 2 && new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(s); }));
    if (named.length < 2 || !hasDesign()) return null; const a = named[0], b = named[1], key = a.use.includes('top') && b.use.includes('top') && !(a.use.includes('cab') && b.use.includes('cab')) ? 'counterMat' : 'cabMat';
    if (!a.use.includes(key === 'cabMat' ? 'cab' : 'top') || !b.use.includes(key === 'cabMat' ? 'cab' : 'top')) return null;
    const tot = m => { const q = E.clone(S.project); q[key] = m.id; return E.total(q); }, ta = tot(a), tb = tot(b), d = Math.abs(ta - tb);
    return { text: t('vc.cmpMat', { a: L(a.name), ta: money(ta), b: L(b.name), tb: money(tb), c: L((ta <= tb ? a : b).name), d: money(d) }), chips: [[key === 'cabMat' ? 'cab' : 'top', a.id, L(a.name)], [key === 'cabMat' ? 'cab' : 'top', b.id, L(b.name)]] };
  }

  /* V10: with genuine AI on, only pure view commands are handled here; questions go to the AI, which answers through ELKA's tools */
  C.handle = (raw, md) => {
    const s = String(raw || '').trim(); if (!s) return null; const p = S.project;
    const viewCmd = () => {
    const view = (k, after) => hasDesign() ? { text: t(k), after: showDesign(after) } : { text: t('vc.noDesign') };
    if (R.evening.test(s) && !R.price.test(s)) return view(p.lighting && (p.lighting.plinth || p.lighting.inside) ? 'vc.eveningLit' : 'vc.evening', () => { S.k3light = 'evening'; if (E.Studio) E.Studio.refresh(true); });
    if (R.day.test(s)) return view('vc.day', () => { S.k3light = 'day'; if (E.Studio) E.Studio.refresh(true); });
    if (R.open.test(s)) { const m = s.match(R.open), k = /drawer|أدراج|ادراج/i.test(m[0]) ? 'drawers' : 'doors'; return view('vc.open.' + k, () => { if (E.K3D && E.K3D.open) E.K3D.open(k, true); }); }
    if (R.close.test(s)) { const k = /drawer|أدراج|ادراج/i.test(s) ? 'drawers' : 'doors'; return view('vc.close', () => { if (E.K3D && E.K3D.open) E.K3D.open(k, false); }); }
    if (R.walk.test(s)) return view('vc.walk', () => { if (ACT.k3walk) ACT.k3walk(); });
    if (R.top.test(s)) return view('vc.top', () => { if (E.K3D) E.K3D.preset('top'); });
    if (R.front.test(s)) return view('vc.front', () => { if (E.K3D) E.K3D.preset('front'); });
    if (R.eye.test(s)) return view('vc.eye', () => { if (E.K3D) E.K3D.preset('eye'); });
    if (R.plan2d.test(s) && /show|see|view|اعرض|وريني|أرني/i.test(s)) return hasDesign() ? { text: t('vc.plan'), after: () => { S.k3 = false; if (E.Voice && E.Voice.mode === 'voice') E.Voice.setMode('live'); if (E.inStudio()) { E.Studio.show('design'); E.Studio.refresh(true); } else E.go('studio'); } } : { text: t('vc.noDesign') };
      return null; };
    if (md && md !== 'guided') return viewCmd();
    /* an answer to the doorway question asked a moment ago */
    if (C.pend && C.pend.kind === 'door' && Date.now() - C.pend.at < 5 * 60e3) { const n = nums(s); if (n.length) { const pr = E.prod(C.pend.pid); C.pend = null; if (pr) { const w = n[0], h = n[1] || 200; return { text: fit(pr, w, h, !n[1]) }; } } }
    if (R.delivery.test(s)) { const h = kb('delivery charge cost توصيل'); return h ? { text: kbAns(h) } : { text: t('vc.delivNone', { v: money(E.cfg.rules.delivery) }), chips: human() }; }
    if (R.order.test(s)) return { text: t('vc.order'), chips: human() };
    if (R.sample.test(s) && !R.price.test(s)) { const h = kb('samples swatches عينات'); return h ? { text: kbAns(h), chips: human() } : { text: t('vc.sampleNone'), chips: human() }; }
    if (R.human.test(s)) return { text: t(S.kiosk ? 'vc.humanKiosk' : 'vc.human'), chips: human() };
    if (R.book.test(s)) return { text: t('vc.book'), chips: [['go', 'designer', t('vc.bookOpen')]] };
    if (R.quote.test(s)) { if (E.quoteOf && E.quoteOf(p).empty) return { text: t('vc.noDesign') }; return { text: t('vc.quote', { total: money(E.total(p)) }), chips: [['go', 'quote', t('vc.openQuote')]] }; }
    const cm = (R.compare.test(s) || R.price.test(s)) ? cmpMaterials(s) : null; if (cm) return cm;
    if (R.compare.test(s) && hasDesign() && E.designOptions) { const O = E._opt4 = E.designOptions(p); const f = id => { const o = O.find(x => x.id === id); return o ? t('o4.name.' + id) + ' ' + money(o.total) : ''; };
      E._card = { type: 'opts' }; return { text: t('vc.compare', { a: f('A'), b: f('B'), c: f('C'), now: money(E.total(p)) }) }; }
    { const v = viewCmd(); if (v) return v; }
    /* products: only what the catalogue states */
    const pr = findProd(s);
    if (pr) {
      C.pid = pr.id; C.at = Date.now(); const name = L(pr.name);
      if (R.fit.test(s)) { const n = nums(s); if (n.length) return { text: fit(pr, n[0], n[1] || 200, !n[1]) }; C.pend = { kind: 'door', pid: pr.id, at: Date.now() }; return { text: t('vc.doorAsk', { name }) }; }
      if (R.dims.test(s)) return { text: t('vc.dims', { name, w: pr.dims.w, d: pr.dims.d, h: pr.dims.h }), chips: [['vprod', pr.id, t('vc.seeProduct')]] };
      if (R.avail.test(s)) return { text: t(pr.avail === 'stock' || pr.avail === 'showroom' ? 'vc.availStock' : 'vc.availOrder', { name, n: pr.lead }) + ' ' + t('vc.availNote'), chips: human() };
      if (R.custom.test(s)) { const mats = (pr.mats || []).map(id => E.mat(id)).filter(Boolean).map(m => L(m.name)), cols = (pr.colours || []).map(id => E.colour(id)).filter(Boolean).map(c => L(c.name));
        return { text: t('vc.custom', { name, mats: mats.join(', ') || '—', cols: cols.join(', ') || '—' }) + ' ' + t('vc.customNote'), chips: [['vprod', pr.id, t('vc.seeFinishes')]] }; }
      if (R.lead.test(s)) return { text: t('vc.lead', { name, n: pr.lead }) + ' ' + t('vc.availNote') };
      if (R.display.test(s)) { const h = kb('showroom display ' + pr.name.en); return h ? { text: kbAns(h) } : { text: t('vc.displayNone', { name }), chips: [['go', 'designer', t('vc.bookOpen')]].concat(human()) }; }
      if (R.price.test(s)) return { text: t('vc.price', { name, price: money(pr.price) }) + (demoCat() ? ' ' + t('vc.demoPrice') : ''), chips: [['vprod', pr.id, t('vc.seeProduct')]] };
    }
    if (R.fit.test(s) && /fit|يدخل|يفوت|يمر/i.test(s) && !pr) return { text: t('vc.whichProduct') };
    if (R.lead.test(s) && !pr && /production|lead|manufactur|تصنيع|تجهيز/i.test(s)) { const h = kb('production time lead time مدة التصنيع'); return h ? { text: kbAns(h) } : { text: t('vc.leadNone'), chips: human() }; }
    if (R.display.test(s) && !pr) return { text: t('vc.displayNone', { name: t('vc.thesePieces') }), chips: [['go', 'designer', t('vc.bookOpen')]] };
    if (R.recommend.test(s)) return recommend(p);
    return null;
  };

  /* materials suggested for the customer's stated style and budget, with the maintenance facts from the material library */
  function recommend(p) {
    const st = p.style || 'modern', over = p.budget && E.total(p) > p.budget;
    const CAB = { modern: ['m-walnut', 'm-lacquer'], contemporary: ['m-oak', 'm-lacquer'], classic: ['m-lacquer', 'm-oak'], minimal: ['m-lacquer', 'm-ash'], luxury: ['m-walnut', 'm-fumed'], industrial: ['m-fumed', 'm-metal'], scandi: ['m-ash', 'm-mdf'] };
    let cab = (CAB[st] || CAB.modern).slice(); if (over) cab = ['m-acrylic', 'm-melamine'];
    const top = over ? 'm-granite' : 'm-quartz', ms = cab.map(E.mat).filter(Boolean), tm = E.mat(top);
    return { text: t(over ? 'vc.recBudget' : 'vc.rec', { a: L(ms[0].name), b: L(ms[1].name), top: L(tm.name), why: L(tm.maint || { en: '', ar: '' }), st: t('st.' + st) }),
      chips: ms.map(m => ['cab', m.id, L(m.name)]).concat([['top', tm.id, L(tm.name)]]) };
  }

  /* chip actions added by these answers */
  const chip0 = ACT['ai-chip'];
  ACT['ai-chip'] = (el, ev) => { const k = el.dataset.k, v = el.dataset.v;
    if (k === 'vprod') { if (E.Voice && E.Voice.mode === 'voice') E.Voice.setMode('text'); if (E.openProduct) E.openProduct(v); return; }
    if (k === 'vwa') { const co = S.settings.company || {}; const n = String(co.whatsapp || '').replace(/\D/g, ''); if (n) window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(t('as.waMsg')), '_blank', 'noopener'); return; }
    if (k === 'vconfirm' && v === 'assist') { if (ACT.assist) ACT.assist(); return; }
    return chip0 ? chip0(el, ev) : undefined; };
  E.chipKinds = Object.assign(E.chipKinds || {}, { vprod: 1, vwa: 1, vconfirm: 1 });
})(window.ELKA);
