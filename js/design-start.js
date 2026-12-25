/* Customer concept intake. The editor and estimate use the resulting project directly. */
(function (E) {
  'use strict';
  const S = E.S;
  const t = (en, ar) => S.lang === 'ar' ? ar : en;
  const esc = E.esc;
  const layouts = ['straight', 'L', 'U', 'galley', 'island', 'peninsula'];
  const diagrams = ['M8 10H72', 'M8 10H72V46', 'M8 46V10H72V46', 'M8 10H72 M8 46H72',
    'M8 10H72 M28 31H54', 'M8 10H72V33H44'];
  const categories = ['tv', 'shelving', 'office', 'storage', 'bedroom', 'living', 'dining', 'custom'];

  E.ACT.designStart = button => {
    const kind = button.dataset.v;
    const kitchen = kind === 'kitchen';
    const wardrobe = kind === 'wardrobe';
    const previous = S.project;
    const existing = kitchen && previous.type === 'kitchen' ? previous : null;
    const answers = { category: wardrobe ? 'wardrobe' : 'tv', unit: 'cm', layout: 'recommend',
      length: existing?.answered.dims ? existing.room.L : '',
      width: existing?.answered.dims ? existing.room.W : '',
      height: existing?.answered.ceiling ? existing.room.H : '',
      budget: existing?.budget || '' };
    let step = 0;
    const number = (name, label, min, max, required = false, fallback = '') =>
      `<label class="fld"><span>${label}</span><input name="${name}" type="number" inputmode="decimal"
        min="${min}" max="${max}" step="any" value="${esc(answers[name] ?? fallback)}" ${required ? 'required' : ''}></label>`;
    const select = (name, label, options) =>
      `<label class="fld"><span>${label}</span><select name="${name}">${options.map(([value, label]) =>
        `<option value="${esc(value)}" ${answers[name] === value ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>`;
    const check = (name, label) =>
      `<label class="check"><input type="checkbox" name="${name}" ${answers[name] ? 'checked' : ''}><span>${label}</span></label>`;
    const note = (name, label) =>
      `<label class="fld"><span>${label}</span><textarea name="${name}" maxlength="400" rows="2">${esc(answers[name] || '')}</textarea></label>`;
    const material = (name, label, use) => select(name, label, [
      ['', t('Use concept default', 'استخدم الخيار المبدئي')],
      ...E.cfg.mats.filter(m => m.use.includes(use)).map(m => [m.id, E.L(m.name)])
    ]);
    const read = form => {
      for (const field of form.elements) {
        if (!field.name || (field.type === 'radio' && !field.checked)) continue;
        answers[field.name] = field.type === 'checkbox' ? field.checked : field.value;
      }
    };
    function render() {
      const cat = E.FCATS[answers.category];
      const factor = answers.unit === 'm' ? 100 : 1;
      const units = select('unit', t('Measurement units', 'وحدة القياس'), [['cm', 'cm'], ['m', 'm']]);
      const [w0, w1, h0, h1, d0, d1] = cat.rng;
      const body = step === 0 ? [
        kitchen || wardrobe ? '' : select('category', t('Furniture category', 'نوع الأثاث'), categories.map(id => [id, E.L(E.FNAME[id])])),
        units,
        kitchen ? number('length', t('Room length', 'طول الغرفة'), 150/factor, 1500/factor, true) : '',
        number('width', kitchen ? t('Room width', 'عرض الغرفة') : t('Available width', 'العرض المتاح'), (kitchen ? 150 : w0)/factor, (kitchen ? 1500 : w1)/factor, true),
        number('height', kitchen || wardrobe ? t('Ceiling height', 'ارتفاع السقف') : t('Available height', 'الارتفاع المتاح'), (kitchen ? 200 : h0)/factor, (kitchen ? 450 : h1)/factor, true),
        kitchen ? '' : number('depth', t('Available depth', 'العمق المتاح'), d0/factor, d1/factor, true),
        check('confirmed', t('I measured these dimensions', 'قست هذه الأبعاد')),
      ].join('') : step === 1 ? kitchen ? [
        '<fieldset><legend>' + t('Preferred layout', 'التوزيع المفضّل') + '</legend><div class="start-layouts">',
        ...layouts.map((id, i) => `<label><input name="layout" type="radio" value="${id}" ${answers.layout === id ? 'checked' : ''}>
          <svg viewBox="0 0 80 55" aria-hidden="true"><path d="${diagrams[i]}"/></svg><span>${E.t('lay.' + id)}</span></label>`),
        `</div><label class="check"><input type="radio" name="layout" value="recommend" ${answers.layout === 'recommend' ? 'checked' : ''}><span>${t('Recommend a layout for me.', 'اقترح توزيعاً مناسباً لي.')}</span></label></fieldset>`,
        select('storage', t('Storage needs', 'احتياجات التخزين'), ['medium', 'high', 'low'].map((id,i) => [id, [t('Standard','عادي'),t('More storage','تخزين إضافي'),t('Minimal','قليل')][i]])),
        note('household', t('Household and cooking habits', 'الأسرة وعادات الطبخ')),
        ...['doors','windows'].map(key => {
          const label = key === 'doors' ? t('Door', 'الباب') : t('Window', 'النافذة');
          return select(key, label, [['', t('Unspecified', 'غير محدد')], ...['N','E','S','W'].map((wall,i) => [wall, [t('North','شمال'),t('East','شرق'),t('South','جنوب'),t('West','غرب')][i]])])
            + number(key+'Pos', t('Offset from wall start (cm)', 'المسافة من بداية الجدار (سم)'), 0, 1500)
            + number(key+'Width', t('Opening width (cm)', 'عرض الفتحة (سم)'), 20, 500);
        }),
        ...Object.keys(previous.appliances).map(key => check('app-'+key, esc(E.L(E.appl(key).name))))
      ].join('') : [
        select('doors', t('Door type', 'نوع الأبواب'), [['', t('Use concept default', 'استخدم الخيار المبدئي')], ['hinged', t('Hinged', 'مفصلية')], ['sliding', t('Sliding', 'سحّابة')], ['open', t('Open', 'مفتوحة')]]),
        number('shelves', t('Shelves', 'الرفوف'), 0, 12),
        number('drawers', t('Drawers', 'الأدراج'), 0, 8),
        wardrobe ? check('rail', t('Hanging rail', 'علاّقة ملابس')) + check('shoe', t('Shoe storage', 'تخزين الأحذية')) : note('purpose', t('Intended use and storage', 'الاستخدام المقصود والتخزين')),
        check('led', t('Integrated lighting', 'إضاءة مدمجة')),
      ].join('') : [
        material('finish', t('Cabinet finish', 'تشطيب الواجهات'), 'cab'),
        kitchen ? material('top', t('Countertop finish', 'تشطيب سطح العمل'), 'top') : note('style', t('Style', 'الطراز')),
        number('budget', t('Your target budget (JOD)', 'ميزانيتك المستهدفة (دينار أردني)'), 1, 1000000),
      ].join('');
      E.modal(`<h2 class="mdl-t">${kitchen ? t('Kitchen','مطبخ') : wardrobe ? t('Wardrobe','خزانة ملابس') : t('Custom furniture','أثاث مخصص')}</h2>
        <p>${t('Step','الخطوة')} ${step+1} / 3</p><progress max="3" value="${step+1}" aria-label="${t('Design progress','تقدّم التصميم')}"></progress>
        <form id="start-concept"><div class="start-fields">${body}</div>
        ${step === 0 ? '<p class="help">' + t('Approximate measurements are fine for your initial design. Our team will confirm the exact dimensions before manufacturing.', 'القياسات التقريبية مناسبة للتصميم الأولي. سيؤكد فريقنا الأبعاد الدقيقة قبل التصنيع.') + '</p>' : ''}
        <p role="alert" id="start-error"></p>
        <div class="row between"><button class="btn ghost" type="button" id="start-back">${step ? t('Back','رجوع') : t('Cancel','إلغاء')}</button>
        <button class="btn" type="submit">${step < 2 ? t('Continue','متابعة') : t('Create editable design','إنشاء تصميم قابل للتعديل')}</button></div></form>`);
      const form = E.$('#start-concept');
      E.$('#start-back').onclick = () => { read(form); if (!step) return E.closeModal(); step--; render(); };
      form.elements.unit?.addEventListener('change', () => {
        const old = answers.unit;
        read(form);
        const ratio = old === 'cm' ? 0.01 : 100;
        for (const key of ['length','width','height','depth']) if (answers[key]) answers[key] = +(Number(answers[key]) * ratio).toFixed(4);
        render();
      });
      form.elements.category?.addEventListener('change', () => { read(form); render(); });
      form.onsubmit = event => {
        event.preventDefault();
        read(form);
        if (step === 1 && kitchen) {
          for (const key of ['doors','windows']) {
            const wall = answers[key];
            const limit = Number(answers[/[NS]/.test(wall) ? 'length' : 'width']) * factor;
            if (wall && (!answers[key+'Width'] || Number(answers[key+'Pos']) + Number(answers[key+'Width']) > limit)) {
              E.$('#start-error').textContent = t('Enter an opening width and offset that fit the selected wall.', 'أدخل عرض فتحة ومسافة تناسب الجدار المحدد.');
              return;
            }
          }
        }
        if (step < 2) { step++; render(); return; }
        finish();
      };
    }
    function finish() {
      const factor = answers.unit === 'm' ? 100 : 1;
      const cm = key => Math.round(Number(answers[key]) * factor);
      E.resetAIProjectContext(); S.fur=null; S.furEdit=null; S.w12s=null;
      const p = E.newProject();
      p.budget = Number(answers.budget) || null;
      p.answered.budget = !!p.budget;
      p.measurementStatus = answers.confirmed ? 'customer-measured' : 'estimated';
      p.brief = { household: answers.household || '', intendedUse: answers.purpose || '', style: answers.style || '' };
      if (kitchen) {
        p.room.L = cm('length'); p.room.W = cm('width'); p.room.H = cm('height');
        for (const key of ['doors','windows']) p.room[key] = answers[key] ? [{ wall: answers[key], pos: Number(answers[key+'Pos'] || 0), w: Number(answers[key+'Width']) }] : [];
        p.answered.dims = p.answered.ceiling = true;
        p.storage = answers.storage;
        p.cabMat = answers.finish || p.cabMat;
        if (answers.finish) p.locks = { cabMat: true };
        p.counterMat = answers.top || p.counterMat;
        if (answers.top) (p.locks ||= {}).counterMat = true;
        Object.keys(p.appliances).forEach(key => { p.appliances[key] = !!answers['app-'+key]; });
        p.layout = answers.layout === 'recommend' ? (E.Run.layouts(p)[0]?.layout || 'straight') : answers.layout;
        p.modules = E.generateLayout(p);
      } else {
        p.type = answers.category;
        const f = E.newFurniture(p.type);
        Object.assign(f, { w: cm('width'), h: cm('height'), d: cm('depth'), shoe: !!answers.shoe, led: !!answers.led });
        if (wardrobe) f.rail = !!answers.rail;
        for (const key of ['shelves','drawers']) if (answers[key]) f[key] = Number(answers[key]);
        if (answers.doors) f.doors = answers.doors;
        if (answers.finish) f.mat = answers.finish;
        p.furniture = [f];
        S.fur = E.clone(f);
        S.furEdit = f.id;
      }
      p.draft = false;
      S.project = p;
      S.chat = []; S.undo = []; S.redo = []; S.sel = null;
      S.k3 = kitchen;
      E.closeModal();
      E.go(kitchen ? 'studio' : 'furniture');
    }
    render();
  };
})(window.ELKA);
