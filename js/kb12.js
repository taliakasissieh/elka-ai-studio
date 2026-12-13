/* ELKA AI V12 — professional design knowledge base (source-referenced).
   Every entry says what kind of knowledge it is, so nothing here is presented as a universal standard or a factory rule:
     typical     – common planning values published by manufacturers or trade guides
     ergonomic   – recommendations about reach, clearance and comfort
     hardware    – requirements of a named hardware system (valid only for that system)
     engineering – structural guidance that ELKA must confirm with its own board and hardware suppliers
     elka        – ELKA-approved manufacturing rules (none recorded yet: staff must enter and approve them)
     assumption  – a working value used until a professional confirms it
   The design engine reads these values when it plans and validates; the AI receives the same entries as context.
   Sources were checked on 2026-12-11. Values are in millimetres unless stated. */
'use strict';
(function (E) {
  const CHECKED = '2026-12-11';
  const SRC = {
    ikea: { t: 'IKEA — Step by step: find your perfect clothes storage system', u: 'https://www.ikea.com/ch/en/rooms/bedroom/how-to/step-by-step-find-your-perfect-clothes-storage-system-pubf9da8ed0/' },
    raumplus: { t: 'raumplus — interior wardrobe planning guide (storage table)', u: 'https://issuu.com/garant-gruppe/docs/raumplus_innenschrankplannung' },
    elfa: { t: 'Elfa Classic planning guide', u: 'https://viewer.ipaper.io/elfa/international-eng/classic-by-elfa-eur/?Page=4' },
    houzz: { t: 'Houzz — An insider\'s guide to walk-in wardrobe measurements', u: 'https://www.houzz.com.au/magazine/an-insiders-guide-to-walk-in-wardrobe-measurements-stsetivw-vs~74725564' },
    boston: { t: 'Boston Wardrobes — Reach-in and walk-in wardrobe design guides', u: 'https://archipro.co.nz/article/wardrobe-design-rules-from-the-experts-boston-wardrobes' },
    nobilia: { t: 'nobilia — wardrobe planning', u: 'https://www.nobilia.de/en/products/bedroom/wardrobe-planning/' },
    blumHinge: { t: 'Blum — CLIP top BLUMOTION: number of hinges', u: 'https://ea.blum.com/en/number-of-hinges/' },
    grassHinge: { t: 'GRASS Movement Systems 2026.27 — number of hinges per door', u: 'https://mediacenter.grass.eu/Katalog/EN/686/' },
    blumLegra: { t: 'Blum catalogue and technical manual — LEGRABOX planning (internal cabinet depth = NL + 3 mm)', u: 'https://publications.blum.com/2022/catalogue/en/277/' },
    hafeleTrouser: { t: 'Häfele — wardrobe fittings: pull-out trouser rack', u: 'https://cdn.shopify.com/s/files/1/0062/7892/files/selection_4.70-4.70.pdf' },
    hafeleLift: { t: 'Häfele — wardrobe lifts (pull-down rails)', u: 'https://dacter.eu/pl/p/file/d54d234ffe689ce872032454954a2558/pantograf-elektryczny.pdf' },
    cpa: { t: 'Composite Panel Association — technical bulletin: maximum shelf spans for particleboard and MDF', u: 'https://pdf.lowes.com/productdocuments/f8975c59-6745-4684-bcfd-0b8f0d02c2e5/63115881.pdf' },
    woodweb: { t: 'WOODWEB — free span limits of cabinet shelving (trade discussion)', u: 'https://woodweb.com/knowledge_base/Free_Span_Limits_of_Cabinet_Shelving.html' },
    nkba: { t: 'NKBA — Kitchen Planning Guidelines with Access Standards', u: 'https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf' },
    jlc: { t: 'JLC — Guidelines for kitchen island functionality (NKBA seating values)', u: 'https://www.jlconline.com/?p=38366' },
    en527: { t: 'EN 527-1:2011 Office furniture — work tables and desks — dimensions (scope summary)', u: 'https://standards.iteh.ai/catalog/standards/cen/51738233-9403-492c-8739-fea851976f11/en-527-1-2011' },
    fhb: { t: 'Fine Homebuilding — book heights and finger clearance for shelves', u: 'https://finehomebuilding.com/?p=13297' },
    belleze: { t: 'Bookcase dimensions — shelf depth and spacing by book type', u: 'https://belleze.com/blogs/news/bookcase-dimensions' },
    cpsc: { t: 'U.S. CPSC — Clothing Storage Units (STURDY): free-standing units 27 in (686 mm) and taller', u: 'https://www.cpsc.gov/FAQ/Clothing-Storage-Units' }
  };
  const K = (id, cat, v, en, ar, src) => ({ id, cat, v, en, ar, src: (src || []).map(k => Object.assign({ checked: CHECKED }, SRC[k])) });
  const KB = E.KB = {
    checked: CHECKED, sources: SRC,
    entries: [
      /* garments: the clear drop a garment needs below the rail, and the rail length each garment takes */
      K('drop.shirts', 'typical', 1000, 'Shirts, blouses and jackets need about 80–100 cm of hanging height below the rail.', 'تحتاج القمصان والبلوزات والجاكيتات إلى حوالي 80–100 سم من ارتفاع التعليق تحت العلاّقة.', ['ikea', 'raumplus', 'houzz']),
      K('drop.jackets', 'typical', 1000, 'Suits and jackets: about 1 m of hanging height, 4–8 cm of rail each.', 'البدلات والجاكيتات: حوالي متر من ارتفاع التعليق، و4–8 سم من العلاّقة لكل قطعة.', ['raumplus']),
      K('drop.trousers', 'typical', 700, 'Trousers folded over a hanger: about 70 cm.', 'البناطيل المطوية على العلاّقة: حوالي 70 سم.', ['raumplus']),
      K('drop.shortDresses', 'typical', 1200, 'Short dresses: about 120 cm.', 'الفساتين القصيرة: حوالي 120 سم.', ['ikea']),
      K('drop.coats', 'typical', 1300, 'Coats: about 100 cm (short) up to 150 cm (long coats and dressing gowns).', 'المعاطف: من حوالي 100 سم (قصيرة) حتى 150 سم (طويلة).', ['ikea', 'raumplus']),
      K('drop.longDresses', 'typical', 1700, 'Long dresses: 160 cm; very long clothes 190 cm.', 'الفساتين الطويلة: 160 سم؛ والملابس الطويلة جداً 190 سم.', ['raumplus', 'ikea']),
      K('drop.abayas', 'assumption', 1750, 'Abayas and other full-length garments: planned like very long clothes (160–190 cm). ELKA should measure the customer\'s longest garment on its hanger.', 'العباءات والملابس الطويلة: تُخطط كالملابس الطويلة جداً (160–190 سم). يجب على إلكا قياس أطول قطعة لدى العميل على علاّقتها.', ['ikea', 'raumplus']),
      K('rail.perItem', 'typical', { shirts: 15, jackets: 60, trousers: 50, shortDresses: 40, longDresses: 40, coats: 80, abayas: 40 }, 'Rail length per garment: about 40 shirts on 60 cm (1.5 cm each); suits and jackets 4–8 cm; trousers 5 cm; dresses 4 cm.', 'طول العلاّقة لكل قطعة: حوالي 40 قميصاً على 60 سم؛ البدلات 4–8 سم؛ البناطيل 5 سم؛ الفساتين 4 سم.', ['elfa', 'raumplus']),
      K('rail.longShare', 'typical', 0.25, 'Give at least a quarter of all hanging space to long garments as a starting point.', 'خصّص ربع مساحة التعليق على الأقل للملابس الطويلة كنقطة بداية.', ['houzz']),
      K('rail.topGap', 'assumption', 60, 'Leave about 6 cm between a rail and the shelf above it for the hanger hooks.', 'اترك حوالي 6 سم بين العلاّقة والرف فوقها لخطافات العلاّقات.', ['houzz']),
      K('rail.doubleMinH', 'typical', 2100, 'Double hanging (one rail above another) needs at least 2.1 m of height.', 'التعليق المزدوج يحتاج ارتفاعاً لا يقل عن 2.1 متر.', ['boston']),
      K('rail.maxSpan', 'assumption', 1000, 'A rail longer than about 1 m should get a centre support. Häfele rail lifts are offered for internal widths up to 1,200 mm.', 'العلاّقة الأطول من متر تقريباً تحتاج دعامة وسطية.', ['hafeleLift']),
      K('reach.adultMax', 'ergonomic', 1900, 'Rails much above about 1.9 m are hard to reach; use a pull-down rail lift for high rails.', 'العلاّقات الأعلى من حوالي 1.9 م يصعب الوصول إليها؛ استخدم علاّقة قابلة للسحب للأسفل.', ['hafeleLift']),
      K('reach.childRail', 'assumption', 1200, 'Children: keep at least one rail and the everyday shelves within reach (about 1.0–1.2 m) and make them adjustable as the child grows. ELKA to confirm.', 'الأطفال: اجعل علاّقة واحدة على الأقل والرفوف اليومية في متناول اليد (حوالي 1.0–1.2 م) وقابلة للتعديل مع نمو الطفل.', []),
      /* depths and shelves */
      K('depth.hangMin', 'typical', 550, 'Minimum internal depth for hanging: about 550 mm (an average coat hanger is about 450 mm wide).', 'الحد الأدنى للعمق الداخلي للتعليق حوالي 550 مم.', ['boston']),
      K('depth.hangRec', 'typical', 600, 'Recommended internal depth for suits and coats: 600 mm.', 'العمق الداخلي المقترح للبدلات والمعاطف: 600 مم.', ['boston']),
      K('shelf.foldedPer10', 'typical', 250, 'Ten folded T-shirts need about 25 cm of shelf height.', 'عشر قمصان مطوية تحتاج حوالي 25 سم من ارتفاع الرف.', ['ikea']),
      K('shelf.shoes', 'typical', 330, 'A shoe shelf needs about 33 cm (more for boots); never place shoes above clothes.', 'رف الأحذية يحتاج حوالي 33 سم (أكثر للأحذية الطويلة)؛ لا تضع الأحذية فوق الملابس.', ['ikea']),
      K('shelf.minDepth', 'typical', 400, 'Folded clothes need shelves at least 400 mm deep.', 'الملابس المطوية تحتاج رفوفاً بعمق 400 مم على الأقل.', ['boston']),
      K('shelf.spanWarn', 'engineering', 800, 'Chipboard shelves of 18–19 mm over about 800 mm are commonly stiffened with a solid nosing; the allowed span depends on board grade and load (CPA span tables).', 'الرفوف من الخشب المضغوط 18–19 مم الأطول من حوالي 800 مم تُقوّى عادة بحافة صلبة.', ['woodweb', 'cpa']),
      K('shelf.spanMax', 'assumption', 1000, 'ELKA working limit until confirmed: an unsupported 18 mm shelf over 1,000 mm needs a centre support or a thicker board.', 'حد عمل مؤقت لإلكا: الرف 18 مم الأطول من 1000 مم دون دعم يحتاج دعامة وسطية أو لوحاً أسمك.', ['cpa']),
      K('shelf.minGap', 'assumption', 120, 'Shelves closer than about 12 cm are hard to use.', 'الرفوف الأقرب من حوالي 12 سم صعبة الاستخدام.', []),
      /* hardware */
      K('hinge.count', 'hardware', [[900, 2], [1600, 3], [2000, 4], [2400, 5]], 'Hinges per door (19 mm chipboard, 600 mm wide doors, by weight and height): up to 900 mm 2, up to 1600 mm 3, up to 2000 mm 4, up to 2400 mm 5. Confirm with the chosen hinge maker\'s chart.', 'عدد المفصلات لكل باب حسب الارتفاع والوزن: حتى 900 مم 2، حتى 1600 مم 3، حتى 2000 مم 4، حتى 2400 مم 5.', ['grassHinge', 'blumHinge']),
      K('hinge.maxDoorW', 'hardware', 600, 'Hinge charts are given for doors up to 600 mm wide; a 650 mm door needs an extra hinge. A door should be taller than it is wide.', 'جداول المفصلات معطاة لأبواب حتى 600 مم عرضاً؛ الباب 650 مم يحتاج مفصلة إضافية.', ['blumHinge', 'grassHinge']),
      K('drawer.nl', 'hardware', [270, 300, 350, 400, 450, 500, 550, 600, 650], 'Blum LEGRABOX nominal lengths 270–650 mm; minimum internal cabinet depth = nominal length + 3 mm.', 'أطوال سكك Blum LEGRABOX من 270 إلى 650 مم؛ أقل عمق داخلي = الطول + 3 مم.', ['blumLegra']),
      K('drawer.minW', 'hardware', 200, 'Blum box systems are offered for cabinet widths from 200 mm.', 'أنظمة أدراج Blum متاحة لعرض خزانة من 200 مم.', ['blumLegra']),
      K('sliding.panelMax', 'assumption', 1200, 'Sliding door panels: ELKA working limit 1,200 mm wide until the sliding system is chosen; every system has its own weight and size limits.', 'ألواح الأبواب المنزلقة: حد عمل 1200 مم حتى يتم اختيار النظام.', []),
      K('ceiling.gap', 'typical', 100, 'Allow about 10–20 cm between the top of a free-standing wardrobe and the ceiling, or fit a scribed top panel.', 'اترك حوالي 10–20 سم بين أعلى الخزانة والسقف، أو استخدم لوحاً علوياً مفصلاً.', ['nobilia']),
      /* kitchens */
      K('k.aisleOne', 'ergonomic', 1067, 'Kitchen work aisle: at least 1,067 mm (42") for one cook.', 'ممر العمل في المطبخ: 1067 مم على الأقل لطباخ واحد.', ['nkba']),
      K('k.aisleTwo', 'ergonomic', 1219, 'Work aisle for two or more cooks: at least 1,219 mm (48").', 'ممر العمل لطباخَين أو أكثر: 1219 مم على الأقل.', ['nkba']),
      K('k.walkway', 'ergonomic', 914, 'Walkway: at least 914 mm (36").', 'الممر: 914 مم على الأقل.', ['nkba']),
      K('desk.hMin', 'assumption', 700, 'Fixed-height desks and dressing tables: ELKA working range 700–780 mm until confirmed; EN 527-1 gives the dimensional requirements for desks.', 'المكاتب والتسريحات ثابتة الارتفاع: مدى عمل 700–780 مم حتى التأكيد.', ['en527']),
      K('desk.hMax', 'assumption', 780, 'Upper end of the desk height working range.', 'الحد الأعلى لمدى ارتفاع المكتب.', ['en527']),
      K('desk.height', 'assumption', [700, 780], 'Desk and dressing table height outside 700–780 mm needs a reason (for example a sit-stand desk).', 'ارتفاع المكتب خارج 700–780 مم يحتاج سبباً.', ['en527']),
      K('desk.knee', 'assumption', 600, 'Leave at least 600 mm of clear knee space width under a desk or dressing table; EN 527-1 sets legroom dimensions — ELKA to confirm.', 'اترك 600 مم على الأقل عرضاً للركبتين تحت المكتب أو التسريحة.', ['en527']),
      K('books.gap', 'typical', 230, 'Most books are about 17–30 cm tall; add 2–3 cm for fingers. 25–30 cm between shelves suits most paperbacks and hardcovers.', 'معظم الكتب بارتفاع 17–30 سم؛ أضف 2–3 سم للأصابع. 25–30 سم بين الرفوف تناسب معظم الكتب.', ['fhb', 'belleze']),
      K('books.minGap', 'assumption', 230, 'Warn below 23 cm between book shelves.', 'تنبيه إذا قلت المسافة بين رفوف الكتب عن 23 سم.', ['fhb']),
      K('books.span', 'engineering', 800, 'Book shelves carry heavy, even loads: an 18 mm chipboard shelf over about 800 mm should be stiffened or supported (CPA span tables).', 'رفوف الكتب تحمل أوزاناً كبيرة: الرف 18 مم الأطول من 800 مم يحتاج تقوية.', ['cpa', 'woodweb']),
      K('books.depth', 'typical', 250, 'About 25–30 cm of shelf depth suits most hardcovers.', 'عمق 25–30 سم يناسب معظم الكتب.', ['belleze']),
      K('tip.h', 'engineering', 686, 'Free-standing storage with drawers or doors 686 mm (27 in) or taller must be fixed to the wall against tipping; the US STURDY rule applies this to clothing storage units, and ELKA applies it as good practice.', 'وحدات التخزين القائمة بارتفاع 686 مم أو أكثر يجب تثبيتها بالجدار لمنع الانقلاب.', ['cpsc']),
      K('k.seatPass','ergonomic',1118,'Passage behind seating (44 in).','ممر خلف الجلوس',['nkba']),
      K('k.knee','ergonomic',381,'Knee space at a 36 inch counter.','عمق مساحة الركبة',['nkba']),
      K('k.seatW', 'ergonomic', 610, 'Island seating: about 610 mm (24") per seat; 15" (381 mm) knee space at 36" counter height.', 'جلوس الجزيرة: حوالي 610 مم لكل مقعد؛ ومساحة ركبة 381 مم عند ارتفاع 91 سم.', ['jlc', 'nkba'])
    ],
    get(id) { return this.entries.find(e => e.id === id); },
    val(id, fb) { const e = this.get(id); return e ? e.v : fb; },
    text(id) { const e = this.get(id); return e ? (E.S && E.S.lang === 'ar' ? e.ar : e.en) : ''; },
    hinges(hmm) { const tb = this.val('hinge.count', []); for (const [h, n] of tb) if (hmm <= h) return n; return null; },
    drawerNL(innerDepth) { const nl = this.val('drawer.nl', []).filter(n => n + 3 <= innerDepth); return nl.length ? nl[nl.length - 1] : null; },
    /* compact context for the AI: ids, kinds and values, with where they come from */
    forAI() { return this.entries.map(e => ({ id: e.id, kind: e.cat, value: e.v, guidance: e.en, sources: e.src.map(s => s.t) })); }
  };
  KB.GARMENTS = ['shirts', 'jackets', 'trousers', 'shortDresses', 'coats', 'longDresses', 'abayas'];
  KB.drop = g => KB.val('drop.' + g, 1000);
})(window.ELKA);
