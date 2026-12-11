/* ELKA AI — demonstration data.
   Every product, material, price and customer below is DEMONSTRATION data, not ELKA's
   official catalogue. Staff can replace it in Staff › Catalogue / Materials / Pricing. */
'use strict';
window.ELKA = window.ELKA || {};
(function (E) {
  E.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  E.uid = (p = '') => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
  E.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  E.clone = o => JSON.parse(JSON.stringify(o));
  E.num = (v, d = 0) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : d; };

  /* ---------- Materials & finishes (demo library) ----------
     use: cab = cabinet fronts, top = countertops. factor multiplies cabinet rates; top = JOD per m². */
  E.MATERIALS = [
    { id: 'm-walnut', cat: 'wood', use: ['cab'], tier: 4, factor: 1.55, tex: 'wood', c: ['#5a3823', '#3d2516', '#7a5034'],
      name: { en: 'American walnut veneer', ar: 'قشرة الجوز الأمريكي' },
      desc: { en: 'Deep chocolate grain with gentle figure, book-matched over a stable core. The warmest, most residential choice.', ar: 'عروق بنية داكنة دافئة مع تموجات هادئة، قشرة متطابقة على قلب ثابت. الخيار الأكثر دفئاً وفخامة.' },
      dur: 4, maint: { en: 'Damp cloth only; dry spills promptly; re-oil matt finishes every few years.', ar: 'قطعة قماش رطبة فقط؛ جفّف السوائل فوراً؛ أعد تزييت التشطيب المطفي كل بضع سنوات.' },
      fin: ['matt', 'satin', 'oiled'], apps: { en: 'Cabinet fronts, islands, wardrobes, wall panelling', ar: 'واجهات الخزائن، الجزر، الخزائن، تكسيات الجدران' } },
    { id: 'm-oak', cat: 'wood', use: ['cab'], tier: 3, factor: 1.35, tex: 'wood', c: ['#b48a5c', '#8c6438', '#cfa979'],
      name: { en: 'European oak veneer', ar: 'قشرة البلوط الأوروبي' },
      desc: { en: 'Honey-toned oak with straight grain. Calm, light and timeless; pairs with stone and brushed metal.', ar: 'بلوط بلون العسل بعروق مستقيمة. هادئ وفاتح وخالد، يناسب الحجر والمعدن المصقول.' },
      dur: 4, maint: { en: 'Wipe clean; avoid harsh detergents; lacquered oak resists stains best.', ar: 'امسح بلطف؛ تجنّب المنظفات القوية؛ البلوط الملكّر أكثر مقاومة للبقع.' },
      fin: ['matt', 'brushed', 'oiled'], apps: { en: 'Cabinet fronts, shelving, wardrobes, dining furniture', ar: 'واجهات الخزائن، الرفوف، الخزائن، أثاث السفرة' } },
    { id: 'm-ash', cat: 'wood', use: ['cab'], tier: 4, factor: 1.7, tex: 'wood', c: ['#d9c3a0', '#b39b76', '#ead9bb'],
      name: { en: 'Natural solid ash', ar: 'خشب الدردار الطبيعي المصمت' },
      desc: { en: 'Solid timber with a pale, lively figure. Can be repaired and refinished over decades.', ar: 'خشب مصمت بعروق فاتحة وحيوية. يمكن إصلاحه وإعادة تشطيبه لعقود.' },
      dur: 5, maint: { en: 'Oil or wax periodically; small marks can be sanded out.', ar: 'زيت أو شمع بشكل دوري؛ يمكن صنفرة الخدوش الصغيرة.' },
      fin: ['oiled', 'matt'], apps: { en: 'Fronts, worktop accents, shelving, dining tables', ar: 'الواجهات، لمسات أسطح العمل، الرفوف، طاولات السفرة' } },
    { id: 'm-fumed', cat: 'wood', use: ['cab'], tier: 3, factor: 1.45, tex: 'wood', c: ['#4a3b30', '#2e241d', '#66513f'],
      name: { en: 'Smoked oak veneer', ar: 'قشرة البلوط المدخّن' },
      desc: { en: 'Fumed oak in a smoky taupe-brown. Dramatic with ivory lacquer and champagne metal.', ar: 'بلوط مدخّن بلون بني رمادي. لافت مع اللكر العاجي والمعدن الشمباني.' },
      dur: 4, maint: { en: 'Damp cloth; avoid direct strong sunlight on one side only.', ar: 'قطعة قماش رطبة؛ تجنّب أشعة الشمس القوية على جانب واحد.' },
      fin: ['matt', 'brushed'], apps: { en: 'Feature fronts, tall units, TV walls', ar: 'واجهات مميزة، وحدات طويلة، جدران التلفاز' } },
    { id: 'm-mdf', cat: 'board', use: ['cab'], tier: 2, factor: 1.1, tex: 'paint', paint: true, c: ['#e9e1d2'],
      name: { en: 'Painted MDF', ar: 'MDF مدهون' },
      desc: { en: 'Smooth MDF fronts sprayed in any colour. Clean modern lines at a sensible cost.', ar: 'واجهات MDF ناعمة مدهونة بأي لون. خطوط عصرية نظيفة بتكلفة معقولة.' },
      dur: 3, maint: { en: 'Mild soapy water; avoid abrasive pads.', ar: 'ماء وصابون خفيف؛ تجنّب الليف الخشن.' },
      fin: ['matt', 'satin'], apps: { en: 'Fronts, wardrobes, TV units', ar: 'الواجهات، الخزائن، وحدات التلفاز' } },
    { id: 'm-melamine', cat: 'board', use: ['cab'], tier: 1, factor: 1.0, tex: 'paint', paint: true, c: ['#ece6da'],
      name: { en: 'Melamine-faced board', ar: 'ألواح ميلامين' },
      desc: { en: 'Hard-wearing decorative surface fused to board. The most economical option, also used for carcasses.', ar: 'سطح زخرفي متين مدمج باللوح. الخيار الأكثر اقتصادية، ويُستخدم أيضاً لهياكل الخزائن.' },
      dur: 3, maint: { en: 'Easy to clean; keep edges dry.', ar: 'سهل التنظيف؛ حافظ على الحواف جافة.' },
      fin: ['matt', 'textured'], apps: { en: 'Carcasses, budget fronts, internal shelves', ar: 'الهياكل، الواجهات الاقتصادية، الرفوف الداخلية' } },
    { id: 'm-hpl', cat: 'board', use: ['cab', 'top'], tier: 1, factor: 1.05, top: 45, tex: 'stone', c: ['#cfc8bd', '#b8afa2', '#e2dcd2'],
      name: { en: 'HPL laminate', ar: 'لامينيت HPL' },
      desc: { en: 'High-pressure laminate: tough, stain-resistant and affordable, in stone or wood decors.', ar: 'لامينيت عالي الضغط: متين ومقاوم للبقع وبسعر مناسب، بديكورات حجرية أو خشبية.' },
      dur: 3, maint: { en: 'Use a board for cutting; avoid hot pans directly on the surface.', ar: 'استخدم لوح تقطيع؛ تجنّب وضع القدور الساخنة مباشرة.' },
      fin: ['matt', 'textured'], apps: { en: 'Budget countertops, fronts, utility rooms', ar: 'أسطح اقتصادية، واجهات، غرف الغسيل' } },
    { id: 'm-acrylic', cat: 'finish', use: ['cab'], tier: 2, factor: 1.25, tex: 'gloss', paint: true, c: ['#f1ece2'],
      name: { en: 'High-gloss acrylic', ar: 'أكريليك لامع' },
      desc: { en: 'Mirror-like gloss that bounces light around smaller rooms.', ar: 'لمعان كالمرآة يعكس الضوء في الغرف الصغيرة.' },
      dur: 3, maint: { en: 'Microfibre cloth; shows fingerprints, so pairs well with push-to-open.', ar: 'قماش مايكروفايبر؛ تظهر عليه البصمات لذا يناسبه نظام الفتح بالضغط.' },
      fin: ['gloss'], apps: { en: 'Fronts in compact and modern kitchens', ar: 'واجهات المطابخ العصرية والصغيرة' } },
    { id: 'm-lacquer', cat: 'finish', use: ['cab'], tier: 3, factor: 1.4, tex: 'paint', paint: true, c: ['#e7dccb'],
      name: { en: 'Matt lacquer', ar: 'لكر مطفي' },
      desc: { en: 'Multi-coat lacquer with a velvet touch. Any colour; the classic premium European finish.', ar: 'لكر متعدد الطبقات بملمس مخملي. بأي لون؛ التشطيب الأوروبي الفاخر الكلاسيكي.' },
      dur: 4, maint: { en: 'Soft cloth and mild cleaner; anti-fingerprint versions available.', ar: 'قماش ناعم ومنظف خفيف؛ تتوفر نسخ مقاومة للبصمات.' },
      fin: ['matt', 'satin', 'gloss'], apps: { en: 'Fronts, wardrobes, panels', ar: 'الواجهات، الخزائن، الألواح' } },
    { id: 'm-quartz', cat: 'stone', use: ['top'], tier: 3, top: 140, tex: 'speck', c: ['#e6dccb', '#cbbfa9', '#f3ece0'],
      name: { en: 'Cream engineered quartz', ar: 'كوارتز كريمي مصنّع' },
      desc: { en: 'Non-porous, consistent colour, very hygienic. The everyday luxury worktop.', ar: 'غير مسامي، لون ثابت، صحي جداً. سطح العمل الفاخر للاستخدام اليومي.' },
      dur: 5, maint: { en: 'Soap and water; no sealing needed; use trivets for very hot pans.', ar: 'ماء وصابون؛ لا يحتاج عزل؛ استخدم قاعدة للقدور الساخنة جداً.' },
      fin: ['polished', 'matt'], apps: { en: 'Countertops, splashbacks, islands', ar: 'أسطح العمل، الجدار الخلفي، الجزر' } },
    { id: 'm-granite', cat: 'stone', use: ['top'], tier: 2, top: 110, tex: 'granite', c: ['#2b2a29', '#555049', '#8b8478'],
      name: { en: 'Dark granite', ar: 'جرانيت داكن' },
      desc: { en: 'Natural igneous stone, extremely hard and heat tolerant.', ar: 'حجر طبيعي ناري، شديد الصلابة ويتحمل الحرارة.' },
      dur: 5, maint: { en: 'Seal periodically; wipe acidic spills quickly.', ar: 'اعزله دورياً؛ امسح السوائل الحمضية بسرعة.' },
      fin: ['polished', 'leathered', 'honed'], apps: { en: 'Countertops, islands, outdoor kitchens', ar: 'أسطح العمل، الجزر، المطابخ الخارجية' } },
    { id: 'm-marble', cat: 'stone', use: ['top'], tier: 4, top: 220, tex: 'marble', c: ['#f2eee8', '#9a8f80', '#c7ad7d'],
      name: { en: 'Calacatta-style marble', ar: 'رخام بنمط كالاكاتا' },
      desc: { en: 'White marble with bold grey and gold veining. Unmatched beauty; develops a patina.', ar: 'رخام أبيض بعروق رمادية وذهبية. جمال لا يضاهى؛ يكتسب طابعاً مع الزمن.' },
      dur: 3, maint: { en: 'Seal regularly; etches with lemon and vinegar; best on islands and baking zones.', ar: 'اعزله بانتظام؛ يتأثر بالليمون والخل؛ الأفضل للجزر ومناطق الخَبز.' },
      fin: ['honed', 'polished'], apps: { en: 'Islands, statement countertops, splashbacks', ar: 'الجزر، أسطح عمل مميزة، الجدار الخلفي' } },
    { id: 'm-porcelain', cat: 'stone', use: ['top'], tier: 3, top: 170, tex: 'cloud', c: ['#d9d4cc', '#b9b1a5', '#ebe7e0'],
      name: { en: 'Sintered porcelain slab', ar: 'ألواح بورسلين ملبّد' },
      desc: { en: 'Ultra-thin, heat-proof, scratch- and UV-resistant slabs in stone looks.', ar: 'ألواح رفيعة جداً، مقاومة للحرارة والخدش والأشعة، بمظهر الحجر.' },
      dur: 5, maint: { en: 'Virtually maintenance free; avoid heavy impacts on edges.', ar: 'شبه خالٍ من الصيانة؛ تجنّب الصدمات القوية على الحواف.' },
      fin: ['matt', 'silk', 'polished'], apps: { en: 'Countertops, cladding, outdoor use', ar: 'أسطح العمل، التكسيات، الاستخدام الخارجي' } },
    { id: 'm-glass', cat: 'other', use: ['cab'], tier: 3, factor: 1.3, tex: 'glass', c: ['#8a7058'],
      name: { en: 'Bronze-tinted glass', ar: 'زجاج برونزي' },
      desc: { en: 'Fluted or clear bronze glass in slim frames for display cabinets.', ar: 'زجاج برونزي مضلّع أو شفاف بإطارات رفيعة لخزائن العرض.' },
      dur: 3, maint: { en: 'Glass cleaner; check frame alignment yearly.', ar: 'منظف زجاج؛ افحص استقامة الإطار سنوياً.' },
      fin: ['clear', 'fluted', 'frosted'], apps: { en: 'Wall cabinets, display units, wardrobe doors', ar: 'الخزائن العلوية، وحدات العرض، أبواب الخزائن' } },
    { id: 'm-metal', cat: 'other', use: ['cab'], tier: 4, factor: 1.6, tex: 'metal', c: ['#b89a6c'],
      name: { en: 'Brushed champagne metal', ar: 'معدن شمباني مصقول' },
      desc: { en: 'Anodised aluminium or stainless with a warm champagne tone, for handles, trims and accent fronts.', ar: 'ألمنيوم مؤكسد أو ستانلس بلون شمباني دافئ للمقابض والحواف والواجهات المميزة.' },
      dur: 5, maint: { en: 'Wipe along the brush direction.', ar: 'امسح باتجاه خطوط الصقل.' },
      fin: ['brushed', 'satin'], apps: { en: 'Handles, trims, accent fronts, shelving frames', ar: 'المقابض، الحواف، واجهات مميزة، إطارات الرفوف' } }
  ];
  E.MAT_CATS = ['wood', 'board', 'finish', 'stone', 'other'];

  /* Colours for paintable finishes */
  E.COLOURS = [
    { id: 'ivory', hex: '#efe7d8', name: { en: 'Warm ivory', ar: 'عاجي دافئ' } },
    { id: 'cream', hex: '#dccfb8', name: { en: 'Cream stone', ar: 'حجري كريمي' } },
    { id: 'taupe', hex: '#9a8a77', name: { en: 'Taupe', ar: 'رمادي بني' } },
    { id: 'olive', hex: '#4f5544', name: { en: 'Deep olive', ar: 'زيتوني داكن' } },
    { id: 'charcoal', hex: '#2d2b28', name: { en: 'Charcoal', ar: 'فحمي' } },
    { id: 'white', hex: '#f5f3ef', name: { en: 'Soft white', ar: 'أبيض ناعم' } }
  ];

  E.HANDLES = [
    { id: 'h-profile', price: 6, colour: null, name: { en: 'Integrated grip profile', ar: 'مقبض مدمج (بروفايل)' } },
    { id: 'h-champ', price: 9, colour: '#b89a6c', name: { en: 'Champagne bar pull', ar: 'مقبض شمباني طولي' } },
    { id: 'h-black', price: 8, colour: '#262422', name: { en: 'Charcoal bar pull', ar: 'مقبض فحمي طولي' } },
    { id: 'h-knob', price: 7, colour: '#a8834f', name: { en: 'Brass knob', ar: 'مقبض نحاسي دائري' } },
    { id: 'h-push', price: 14, colour: null, name: { en: 'Push-to-open (handleless)', ar: 'فتح بالضغط (بدون مقبض)' } }
  ];

  /* Appliances: demo supply prices, only charged if "ELKA supplies appliances" is on */
  E.APPLIANCES = [
    { id: 'fridge', price: 850, name: { en: 'Integrated fridge-freezer', ar: 'ثلاجة مدمجة' } },
    { id: 'hob', price: 320, name: { en: 'Induction hob', ar: 'موقد حثّي' } },
    { id: 'oven', price: 420, name: { en: 'Built-in oven', ar: 'فرن مدمج' } },
    { id: 'hood', price: 260, name: { en: 'Extractor hood', ar: 'شفّاط' } },
    { id: 'dw', price: 390, name: { en: 'Integrated dishwasher', ar: 'جلاية مدمجة' } },
    { id: 'micro', price: 210, name: { en: 'Built-in microwave', ar: 'مايكرويف مدمج' } },
    { id: 'wine', price: 480, name: { en: 'Wine cooler', ar: 'مبرّد نبيذ ومشروبات' } }
  ];

  /* Pricing rules — DEMONSTRATION values in JOD. Editable in Staff › Pricing. */
  E.RULES_DEFAULT = {
    baseLm: 230, wallLm: 165, tallUnit: 540, islandLm: 340, cornerMech: 95, drawer: 36,
    cutout: 30, filler: 25, dwPanel: 40, fridgePanel: 85, hoodHousing: 120, coffeeUnit: 160, plinthLedLm: 24, cabinetLed: 35, pendant: 65,
    installPct: 8, delivery: 60, taxPct: 16, maxDiscountPct: 10,
    f: { carcassM2: 105, doorM2: 62, glassM2: 95, shelf: 14, rail: 10, led: 28, slidingKit: 140, desk: 120 }
  };

  /* ---------- Demo product catalogue ---------- */
  const P = (id, cat, en, ar, w, h, d, price, unit, mats, opts, lead, den, dar, tags) =>
    ({ id, cat, name: { en, ar }, desc: { en: den, ar: dar }, dims: { w, h, d }, price, unit, mats, colours: ['ivory', 'cream', 'charcoal', 'taupe'], opts, avail: 'order', lead, ref2020: '', tags: tags || [] });
  E.PRODUCTS_DEFAULT = [
    P('DEMO-K-101', 'base', 'Base cabinet 60, single door', 'خزانة سفلية 60 بباب واحد', 60, 82, 58, 165, 'unit', ['m-melamine', 'm-lacquer', 'm-walnut', 'm-oak', 'm-acrylic'], ['softclose', 'organiser'], 4, 'Standard base unit with adjustable shelf and soft-close hinge.', 'وحدة سفلية قياسية مع رف قابل للتعديل ومفصلة هادئة الإغلاق.', ['modern', 'classic']),
    P('DEMO-K-102', 'base', 'Drawer unit 80, three drawers', 'وحدة أدراج 80، ثلاثة أدراج', 80, 82, 58, 290, 'unit', ['m-melamine', 'm-lacquer', 'm-walnut', 'm-oak'], ['softclose', 'cutlery'], 4, 'Full-extension pan drawers, the most useful storage near the hob.', 'أدراج بسحب كامل للقدور، أكثر تخزين عملي بجانب الموقد.', ['modern']),
    P('DEMO-K-103', 'base', 'Corner base 100 with carousel', 'خزانة زاوية 100 مع رف دوّار', 100, 82, 58, 420, 'unit', ['m-melamine', 'm-lacquer', 'm-walnut'], ['carousel'], 5, 'Blind-corner unit with swing-out shelves to reach deep corners.', 'وحدة زاوية مع رفوف متحركة للوصول إلى الزوايا العميقة.', ['modern', 'classic']),
    P('DEMO-K-104', 'base', 'Sink base 90', 'خزانة مغسلة 90', 90, 82, 58, 210, 'unit', ['m-melamine', 'm-lacquer', 'm-walnut', 'm-oak'], ['bins'], 4, 'Moisture-protected base for the sink with room for pull-out bins.', 'خزانة محمية من الرطوبة للمغسلة مع مكان لسلال النفايات.', ['modern']),
    P('DEMO-K-201', 'wall', 'Wall cabinet 60', 'خزانة علوية 60', 60, 72, 35, 120, 'unit', ['m-melamine', 'm-lacquer', 'm-walnut', 'm-oak', 'm-acrylic'], ['lift', 'light'], 4, 'Wall unit with two adjustable shelves; lift-up door optional.', 'خزانة علوية برفّين قابلين للتعديل؛ باب قلاب اختياري.', ['modern']),
    P('DEMO-K-202', 'wall', 'Glass-front wall cabinet 80', 'خزانة علوية زجاجية 80', 80, 72, 35, 230, 'unit', ['m-glass', 'm-walnut', 'm-fumed'], ['light'], 5, 'Slim-frame bronze glass doors with integrated shelf lighting.', 'أبواب زجاج برونزي بإطار رفيع مع إضاءة رفوف مدمجة.', ['luxury', 'classic']),
    P('DEMO-K-301', 'tall', 'Tall pantry 60 with inner drawers', 'خزانة مؤونة طويلة 60 بأدراج داخلية', 60, 215, 58, 690, 'unit', ['m-melamine', 'm-lacquer', 'm-walnut', 'm-oak'], ['innerdrawers', 'light'], 6, 'Floor-to-ceiling pantry with internal drawers behind tall doors.', 'خزانة مؤونة من الأرض للسقف بأدراج داخلية خلف أبواب طويلة.', ['modern', 'luxury']),
    P('DEMO-K-302', 'tall', 'Tall oven housing 60', 'وحدة فرن طويلة 60', 60, 215, 58, 520, 'unit', ['m-melamine', 'm-lacquer', 'm-walnut'], ['micro'], 5, 'Houses an oven and microwave at eye level with storage above and below.', 'تضم فرناً ومايكرويف بمستوى النظر مع تخزين فوق وتحت.', ['modern']),
    P('DEMO-K-401', 'island', 'Kitchen island 240', 'جزيرة مطبخ 240', 240, 92, 100, 1950, 'unit', ['m-walnut', 'm-oak', 'm-lacquer', 'm-fumed'], ['seating', 'sockets'], 7, 'Working island with deep drawers one side and seating overhang.', 'جزيرة عمل بأدراج عميقة من جهة ومساحة جلوس من الجهة الأخرى.', ['luxury', 'modern']),
    P('DEMO-K-402', 'island', 'Peninsula breakfast bar 180', 'بار إفطار متصل 180', 180, 92, 90, 1350, 'unit', ['m-walnut', 'm-oak', 'm-lacquer'], ['seating'], 6, 'Peninsula connected to the main run with storage and stools.', 'بار متصل بالمطبخ مع تخزين ومقاعد.', ['modern']),
    P('DEMO-F-501', 'wardrobe', 'Hinged wardrobe 240', 'خزانة ملابس بأبواب مفصلية 240', 240, 250, 60, 2100, 'unit', ['m-walnut', 'm-oak', 'm-lacquer', 'm-mdf'], ['rail', 'drawers', 'light'], 6, 'Four-section wardrobe with hanging, shelving and drawers.', 'خزانة بأربعة أقسام للتعليق والرفوف والأدراج.', ['modern', 'classic']),
    P('DEMO-F-502', 'wardrobe', 'Sliding wardrobe 300', 'خزانة ملابس بأبواب منزلقة 300', 300, 260, 65, 3000, 'unit', ['m-walnut', 'm-fumed', 'm-glass', 'm-lacquer'], ['rail', 'light', 'mirror'], 7, 'Three sliding panels on a soft-close track; ideal where space is tight.', 'ثلاثة أبواب منزلقة على سكة هادئة؛ مثالية للمساحات الضيقة.', ['luxury']),
    P('DEMO-F-601', 'tv', 'Low TV unit 240', 'وحدة تلفاز منخفضة 240', 240, 45, 45, 880, 'unit', ['m-walnut', 'm-oak', 'm-lacquer'], ['cable', 'drawers'], 4, 'Floating media unit with cable management and drop-down flaps.', 'وحدة معلّقة مع تنظيم للأسلاك وأبواب قلابة.', ['modern']),
    P('DEMO-F-602', 'tv', 'Media wall with fluted panel 300', 'جدار تلفاز بلوح مضلّع 300', 300, 260, 40, 1650, 'unit', ['m-walnut', 'm-fumed', 'm-oak'], ['light', 'cable'], 6, 'Full-height fluted timber wall with niche lighting and storage.', 'جدار خشبي مضلّع بكامل الارتفاع مع إضاءة وتخزين.', ['luxury']),
    P('DEMO-F-701', 'shelving', 'Bookcase 120', 'مكتبة 120', 120, 220, 35, 640, 'unit', ['m-oak', 'm-walnut', 'm-mdf', 'm-metal'], ['light'], 4, 'Open shelving with adjustable shelves and optional lighting.', 'رفوف مفتوحة قابلة للتعديل مع إضاءة اختيارية.', ['modern', 'minimal']),
    P('DEMO-F-801', 'dining', 'Sideboard 200', 'بوفيه 200', 200, 80, 48, 960, 'unit', ['m-walnut', 'm-oak', 'm-lacquer'], ['drawers'], 5, 'Dining sideboard with cutlery drawers and push-open doors.', 'بوفيه سفرة بأدراج للملاعق وأبواب بالضغط.', ['classic', 'modern']),
    P('DEMO-F-901', 'office', 'Desk with storage 160', 'مكتب مع تخزين 160', 160, 75, 70, 780, 'unit', ['m-oak', 'm-walnut', 'm-mdf'], ['cable', 'drawers'], 5, 'Home office desk with drawer pedestal and cable tray.', 'مكتب منزلي مع وحدة أدراج ومجرى للأسلاك.', ['modern', 'minimal']),
    P('DEMO-F-1001', 'bedroom', 'Bedside tables, pair', 'كومودينو، زوج', 55, 50, 40, 520, 'pair', ['m-walnut', 'm-oak', 'm-lacquer'], ['drawers'], 4, 'Two-drawer bedside tables with a recessed shelf.', 'كومودينو بدرجين ورف داخلي.', ['modern', 'classic']),
    P('DEMO-F-1101', 'living', 'Three-seat sofa 220', 'كنبة ثلاثية 220', 220, 80, 95, 1450, 'unit', ['m-oak', 'm-walnut'], [], 6, 'Deep seat with soft wrapped cushions; fabric or leather.', 'مقعد عميق بوسائد ناعمة؛ قماش أو جلد.', ['modern', 'contemporary']),
    P('DEMO-F-1102', 'living', 'Lounge armchair', 'كرسي استرخاء', 86, 80, 86, 690, 'unit', ['m-oak', 'm-walnut'], [], 6, 'Compact armchair with rounded arms.', 'كرسي مريح بذراعين مستديرين.', ['modern', 'classic']),
    P('DEMO-F-1103', 'living', 'Coffee table, marble top', 'طاولة قهوة بسطح رخام', 120, 38, 62, 520, 'unit', ['m-walnut', 'm-oak'], [], 5, 'Marble top on a solid wood base.', 'سطح رخام على قاعدة خشب صلب.', ['modern', 'luxury']),
    P('DEMO-F-1201', 'dining', 'Dining table 200', 'طاولة طعام 200', 200, 75, 100, 980, 'unit', ['m-oak', 'm-walnut', 'm-ash'], [], 6, 'Trestle base; seats six to eight.', 'قاعدة متينة؛ تتسع لستة إلى ثمانية أشخاص.', ['modern', 'minimal']),
    P('DEMO-F-1202', 'dining', 'Upholstered dining chair', 'كرسي طعام منجّد', 50, 84, 55, 180, 'unit', ['m-oak', 'm-walnut'], [], 5, 'Solid wood legs; fabric or leather seat.', 'أرجل خشب صلب؛ مقعد قماش أو جلد.', ['modern', 'classic']),
    P('DEMO-F-1301', 'bedroom', 'Upholstered bed 180', 'سرير منجّد 180', 190, 110, 210, 1350, 'unit', ['m-oak', 'm-walnut'], [], 6, 'Padded headboard, for a 180 × 200 cm mattress.', 'لوح رأس منجّد لفرشة 180 × 200 سم.', ['modern', 'classic']),
    P('DEMO-A-01', 'accessory', 'Cutlery insert, walnut', 'منظّم ملاعق من الجوز', 60, 6, 48, 85, 'unit', ['m-walnut'], [], 2, 'Solid walnut insert for a 60 cm drawer.', 'منظّم من خشب الجوز لدرج 60 سم.', ['luxury']),
    P('DEMO-A-02', 'accessory', 'LED under-cabinet strip', 'شريط إضاءة LED تحت الخزائن', 100, 1, 2, 28, 'lm', ['m-metal'], [], 2, 'Warm-white LED in an aluminium profile, priced per metre.', 'إضاءة LED بيضاء دافئة في بروفايل ألمنيوم، السعر للمتر.', ['modern']),
    P('DEMO-A-03', 'accessory', 'Pull-out recycling bins', 'سلال فرز نفايات منزلقة', 45, 50, 50, 140, 'unit', ['m-metal'], [], 3, 'Two-bin soft-close pull-out for a 45–60 cm base.', 'سلتان بسحب هادئ لخزانة 45–60 سم.', ['modern'])
  ];
  E.PROD_CATS = ['base', 'wall', 'tall', 'island', 'wardrobe', 'tv', 'shelving', 'living', 'dining', 'office', 'bedroom', 'accessory'];

  /* ---------- Fictional demo records for the staff dashboard (never saved) ---------- */
  const R = (id, kind, status, name, type, style, mat, budget, total, daysAgo) =>
    ({ id, demo: true, kind, status, customerName: name, type, style, cabMat: mat, budget, total, created: Date.now() - daysAgo * 864e5 });
  E.DEMO_RECORDS = [
    R('demo-1', 'quote', 'pending', 'Rana Haddad (fictional)', 'kitchen', 'modern', 'm-walnut', 9000, 8420, 2),
    R('demo-2', 'lead', 'active', 'Omar Khalil (fictional)', 'kitchen', 'contemporary', 'm-lacquer', 6000, 0, 1),
    R('demo-3', 'request', 'new', 'Leen Saleh (fictional)', 'wardrobe', 'minimal', 'm-oak', 3000, 0, 0),
    R('demo-4', 'quote', 'approved', 'Yousef Amin (fictional)', 'kitchen', 'luxury', 'm-walnut', 15000, 14260, 9),
    R('demo-5', 'design', 'saved', 'Dana Mansour (fictional)', 'tv', 'modern', 'm-fumed', 2500, 1980, 4),
    R('demo-6', 'lead', 'active', 'Kareem Toubasi (fictional)', 'kitchen', 'classic', 'm-oak', 12000, 0, 3),
    R('demo-7', 'design', 'saved', 'Hala Qasem (fictional)', 'kitchen', 'modern', 'm-acrylic', 4500, 4890, 6)
  ];
})(window.ELKA);
