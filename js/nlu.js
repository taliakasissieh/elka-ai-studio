/* ELKA AI — natural-language helpers for the guided (scripted) assistant.
   Deterministic and local: number words to digits (English and Arabic), and extra design requests:
   large island, hidden appliances, coffee station, lighting, a different layout, countertop change, larger wardrobe. */
(function (E) {
  'use strict';
  const EN = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const AR = [[/(?:^|\s)(?:واحده|واحدة|واحد)(?=\s|$)/g, 1], [/(?:^|\s)(?:اثنين|اثنان|اتنين|ثنتين)(?=\s|$)/g, 2], [/(?:^|\s)(?:ثلاثه|ثلاثة|ثلاث|تلاته|تلاتة|تلات)(?=\s|$)/g, 3], [/(?:^|\s)(?:أربعه|أربعة|اربعة|اربعه|أربع|اربع)(?=\s|$)/g, 4],
    [/(?:^|\s)(?:خمسه|خمسة|خمس)(?=\s|$)/g, 5], [/(?:^|\s)(?:سته|ستة|ست)(?=\s|$)/g, 6], [/(?:^|\s)(?:سبعه|سبعة|سبع)(?=\s|$)/g, 7], [/(?:^|\s)(?:ثمانيه|ثمانية|ثمان|تمانية|تمان)(?=\s|$)/g, 8], [/(?:^|\s)(?:تسعه|تسعة|تسع)(?=\s|$)/g, 9], [/(?:^|\s)(?:عشره|عشرة|عشر)(?=\s|$)/g, 10]];
  const INDIC = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 };

  /* "five by four and a half metres" -> "5 by 4.5 metres"; "seven thousand" -> "7000"; Arabic likewise */
  function pre(text) {
    let s = ' ' + String(text || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[٠-٩]/g, d => INDIC[d]).replace(/٫/g, '.').replace(/٬/g, ',') + ' ';
    s = s.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[- ](one|two|three|four|five|six|seven|eight|nine)\b/gi, (_, a, b) => String(EN[a.toLowerCase()] + EN[b.toLowerCase()]));
    s = s.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/gi, w => String(EN[w.toLowerCase()]));
    AR.forEach(([rx, n]) => { s = s.replace(rx, m => m.replace(/\S+/, String(n))); });
    s = s.replace(/(\d+)\s+(?:and a half|point five)\b/gi, (_, n) => n + '.5').replace(/(\d+)\s*(?:و\s*نص|ونص|و\s*نصف|ونصف)/g, (_, n) => n + '.5');
    s = s.replace(/(\d+(?:\.\d+)?)\s*(?:thousand|grand|ألف|الف|آلاف|الاف|تلاف)/gi, (_, n) => String(Math.round(parseFloat(n) * 1000)));
    s = s.replace(/(\d+)\s+hundred\b/gi, (_, n) => String(+n * 100));
    return s.replace(/\s+/g, ' ').trim();
  }

  const RX = {
    largeIsland: /(?:large|big|huge|spacious|generous|long|wide|grand)\s+(?:kitchen\s+)?island|جزيرة (?:كبيرة|كبيره|واسعة|طويلة|ضخمة)/i,
    hidden: /hidden appliances|hide (?:the |my )?appliances|integrated appliances|built[- ]in appliances|concealed appliances|panell?ed appliances|أجهزة مخفية|اجهزة مخفية|أجهزة مدمجة|اجهزة مدمجة|الأجهزة مخفية|بلت ?ان|بلت ?إن/i,
    hideFridge: /hide (?:the |my )?(?:fridge|refrigerator)|hidden (?:fridge|refrigerator)|integrated (?:fridge|refrigerator)|panell?ed (?:fridge|refrigerator)|(?:fridge|refrigerator) (?:hidden|behind (?:a |the )?(?:panel|door|cabinet))|ثلاجة مخفية|ثلاجة مدمجة|خب(?:ي|ّي)? الثلاجة|أخف(?:ي)? الثلاجة|اخف(?:ي)? الثلاجة|ثلاجة بلت/i,
    showFridge: /freestanding (?:fridge|refrigerator)|steel (?:fridge|refrigerator)|show (?:the )?(?:fridge|refrigerator)|ثلاجة ستانلس|ثلاجة عادية/i,
    coffee: /coffee (?:station|corner|bar|nook|area|point|machine)|espresso|ركن (?:ال)?قهوة|ركنة (?:ال)?قهوة|زاوية (?:ال)?قهوة|محطة (?:ال)?قهوة|مكان (?:لل|ال)?قهوة|ماكينة (?:ال)?قهوة/i,
    noCoffee: /(?:remove|without|no|delete)\s+(?:the\s+)?coffee|بدون (?:ركن )?(?:ال)?قهوة|احذف (?:ركن )?(?:ال)?قهوة|شيل (?:ركن )?(?:ال)?قهوة/i,
    lighting: /add (?:some |more |extra |nice )?(?:led |ambient |mood |warm )?(?:lights?|lighting)|more (?:light|lighting)|(?:led|plinth|under[- ]cabinet|cabinet|ambient|mood) (?:strip|lights?|lighting)|better lighting|أضف إضاءة|اضف اضاءة|ضيف إضاءة|ضيف اضاءة|إضاءة أكثر|اضاءة اكثر|إضاءة ليد|اضاءة ليد|إضاءة مخفية|اضاءة مخفية|بدي إضاءة|بدي اضاءة/i,
    noLighting: /(?:remove|without|no)\s+(?:the\s+)?(?:extra\s+)?(?:led\s+)?lighting|بدون إضاءة|بدون اضاءة|احذف الإضاءة|احذف الاضاءة/i,
    altLayout: /different layout|another layout|other layout|alternative layout|new layout|change (?:the )?layout|try (?:a |another |a different )?layout|show me (?:a |another )?(?:different )?(?:layout|arrangement|shape)|توزيع(?:ة)? (?:مختلف|مختلفة|آخر|اخر|ثاني|ثانية|أخرى|اخرى)|شكل (?:آخر|اخر|ثاني|مختلف)|غير(?:ي)? (?:ال)?توزيع|تصميم (?:آخر|اخر|ثاني|مختلف)/i,
    topChange: /change (?:the )?(?:counter ?tops?|worktops?|benchtops?)|different (?:counter ?tops?|worktops?)|other (?:counter ?tops?|worktops?)|غير(?:ي)? (?:ال)?سطح|تغيير (?:ال)?سطح|سطح (?:آخر|اخر|ثاني|مختلف)|غير(?:ي)? (?:ال)?رخامة/i,
    bigWardrobe: /(?:bigger|larger|wider|longer)\s+(?:the\s+)?wardrobe|wardrobe\s+(?:bigger|larger|wider|longer)|make (?:the |my )?wardrobe (?:bigger|larger|wider)|enlarge (?:the |my )?wardrobe|خزانة (?:ال)?ملابس أكبر|خزانة أكبر|كب(?:ّ)?ر (?:ال)?خزانة|دولاب أكبر|كب(?:ّ)?ر (?:ال)?دولاب|وسع (?:ال)?خزانة/i,
    smallWardrobe: /(?:smaller|narrower|shorter)\s+(?:the\s+)?wardrobe|wardrobe\s+(?:smaller|narrower)|صغ(?:ّ)?ر (?:ال)?خزانة|خزانة أصغر|دولاب أصغر/i
  };

  /* order in which "show me a different layout" tries alternatives */
  const LAY_ORDER = ['L', 'U', 'galley', 'island', 'peninsula', 'straight'];
  function altLayout(p) {
    const cur = p.layout, start = LAY_ORDER.indexOf(cur), tried = [];
    for (let k = 1; k <= LAY_ORDER.length; k++) {
      const lay = LAY_ORDER[(start + k + LAY_ORDER.length) % LAY_ORDER.length]; if (lay === cur) continue;
      const q = E.clone(p); q.layout = lay; if (lay !== 'island') q.islandOn = false; q.modules = E.generateLayout(q);
      const errs = E.validate(q, 0).filter(x => x.sev === 'err');
      const hasIsland = q.modules.some(m => m.type === 'island');
      if ((lay === 'island' || lay === 'peninsula') && !hasIsland) { tried.push(lay); continue; }
      if (errs.length) { tried.push(lay); continue; }
      return { layout: lay, modules: q.modules, islandOn: q.islandOn, skipped: tried };
    }
    return null;
  }

  /* extra intents; ctx = { Tools, t, L, money, notes, reply, chips } ; returns flags */
  function extra(s, p, ctx) {
    const { t, L, money, notes, reply, chips } = ctx, out = { regen: false, priced: false, skipWardrobe: false, handled: [] };
    p.hidden = p.hidden || {}; p.lighting = p.lighting || {};
    if (RX.hidden.test(s)) { p.hidden.fridge = true; p.hidden.hood = true; p.answered.appliances = true; notes.push(t('g3.n.hidden')); out.priced = true; out.handled.push('hidden'); }
    else if (RX.hideFridge.test(s)) { p.hidden.fridge = true; if (!p.appliances.fridge) { p.appliances.fridge = true; out.regen = true; } notes.push(t('g3.n.hideFridge')); out.priced = true; out.handled.push('hideFridge'); }
    else if (RX.showFridge.test(s)) { p.hidden.fridge = false; notes.push(t('g3.n.showFridge')); out.priced = true; }
    if (RX.noCoffee.test(s)) { if (p.coffee) { p.coffee = false; out.regen = true; notes.push(t('g3.n.noCoffee')); } }
    else if (RX.coffee.test(s)) { if (!p.coffee) { p.coffee = true; out.regen = true; out.checkCoffee = true; } else reply.push(t('g3.coffeeAlready')); out.handled.push('coffee'); }
    if (RX.noLighting.test(s)) { p.lighting = {}; notes.push(t('g3.n.noLight')); out.priced = true; }
    else if (RX.lighting.test(s)) {
      const isl = p.modules.some(m => m.type === 'island' && !m.pen); p.lighting = { plinth: true, inside: true, pendants: isl };
      notes.push(t(isl ? 'g3.n.lightIsl' : 'g3.n.light')); out.priced = true; out.lightOn = true; out.handled.push('lighting');
      if (E.S) E.S.k3light = 'evening';
      chips.push(['k3', '', t('g3.c.evening')]);
    }
    if (RX.altLayout.test(s)) {
      const base = E._lastProp && E._lastProp.from === p.layout && E._lastProp.at > Date.now() - 600000 ? Object.assign(E.clone(p), { layout: E._lastProp.layout }) : p, r = altLayout(base.layout === p.layout ? p : base);
      if (r && r.layout === p.layout) r.layout = null;
      if (r && r.layout) { /* proposed, not applied: the customer confirms with a button */ E._card = { type: 'proposal' }; E._propData = r; E._lastProp = { from: p.layout, layout: r.layout, at: Date.now() };
        reply.push(t('g4.propose', { from: t('lay.' + p.layout), to: t('lay.' + r.layout) })); out.handled.push('altLayout'); }
      else reply.push(t('g3.altNone'));
    }
    if (RX.topChange.test(s)) {
      const named = [/marble|رخام/i, /quartz|كوارتز/i, /granite|جرانيت|غرانيت/i, /porcelain|sintered|بورسلين/i, /laminate|hpl|لامينيت/i].some(rx => rx.test(s));
      if (!named) { reply.push(t('g3.topAsk')); E.cfg.mats.filter(m => m.use.includes('top')).slice(0, 6).forEach(m => chips.push(['top', m.id, L(m.name)])); out.handled.push('topChange'); }
    }
    if (RX.bigWardrobe.test(s) || RX.smallWardrobe.test(s)) {
      out.skipWardrobe = true; const S = E.S, big = RX.bigWardrobe.test(s);
      if (!S.fur || S.fur.cat !== 'wardrobe') S.fur = E.newFurniture('wardrobe');
      const c = S.fur, rng = E.FCATS.wardrobe.rng, w0 = c.w; c.w = E.clamp(c.w + (big ? 60 : -60), rng[0], rng[1]); c.sections = Math.max(1, Math.round(c.w / 60));
      if (c.w === w0) reply.push(t(big ? 'g3.wardMax' : 'g3.wardMin', { w: c.w }));
      else reply.push(t('g3.ward', { a: w0, b: c.w, n: c.sections, total: money(E.total({ furniture: [c], modules: [], extras: [] })) }));
      chips.push(['go', 'furniture', t('g.c.furniture')]); out.handled.push('wardrobe');
    }
    if (!out.skipWardrobe && E.prodSearch && /\b(?:show|have|looking for|recommend|see|want|need)\b|عندكم|اعرض|أريد|اريد|بدي|وريني/i.test(s)) { const ids = E.prodSearch(s); if (ids) { if (ids.length) { E._products = ids; reply.push(t('g4.prodFound')); } else reply.push(t('g4.prodNone')); out.handled.push('products'); } }
    return out;
  }

  /* questions are asked once; unanswered essentials stay visible in the brief instead of being repeated */
  function missing(p) {
    const A = p.answered || {}, k = p.type === 'kitchen' || p.type === 'full', out = [];
    if (k && !A.dims) out.push('dims'); if (!A.budget) out.push('budget'); if (!A.style) out.push('style'); if (!A.materials) out.push('materials');
    return out;
  }

  E.NLU = { pre, RX, extra, altLayout, missing, LAY_ORDER };
})(window.ELKA = window.ELKA || {});
