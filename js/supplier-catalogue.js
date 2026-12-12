/* Manufacturer references. Concept materials remain generic until a specification is approved. */
(function (E) {
  'use strict';
  const common = { verifiedOn: '2026-12-11', availability: 'unconfirmed', approval: 'pending', price: 'unquoted' };
  const records = [
    {
      id: 'quartzforms-forest-taj-4030', manufacturer: 'Quartzforms', collection: 'Forest', product: 'Taj',
      code: '4030', category: 'engineered-quartz-surface', colour: 'Beige, brown and white',
      finishes: ['polished', 'matt'], texture: 'Fine grain with long diffuse veins',
      dimensionsMm: [[3200, 1550]], thicknessMm: [20, 30], applications: ['surface-reference'],
      limitations: null, maintenance: null,
      source: 'https://www.quartzforms.com/en/surfaces/forest-taj/',
      technicalSource: 'https://scapingroup.onpage.it/api/storage/2cbe5a3c64a8ce9235abcfacc80d6b1371e9774c.pdf',
      conceptMaterial: 'm-quartz',
    },
    {
      id: 'emilgroup-level-marmi-calacatta', manufacturer: 'Emilgroup', collection: 'Level Marmi', product: 'Calacatta',
      code: null, category: 'porcelain-surface', colour: null, finishes: null, texture: null,
      dimensionsMm: [[1620, 3240], [1600, 3200]], thicknessMm: [12, 6.5], formatsNote: '12 mm in 1620 x 3240 mm; 6.5 mm in 1600 x 3200 mm (manufacturer page, rechecked 2026-12-11). Finish not stated for this collection.', applications: ['surface-reference'], limitations: null, maintenance: null,
      source: 'https://www.emilgroup.com/collections/brand/level/level-marmi/',
      technicalSource: null, conceptMaterial: 'm-porcelain',
    },
    {
      id: 'finsa-superpan-family', manufacturer: 'FINSA', collection: 'SuperPan', product: 'SuperPan board family',
      code: null, category: 'structural-board-family', colour: null, finishes: null,
      texture: 'Wood fibre exterior over a wood particle core',
      dimensionsMm: null, thicknessMm: null, applications: ['furniture-substrate', 'wardrobe-substrate', 'kitchen-substrate'],
      limitations: null, maintenance: null, source: 'https://www.finsa.com/en/fg/superpan',
      technicalSource: null, conceptMaterial: null,
    },
  ].map(record => Object.freeze({ ...common, ...record }));
  const allowed = {
    'engineered-quartz-surface': ['surface-reference'],
    'porcelain-surface': ['surface-reference'],
    'structural-board-family': ['furniture-substrate', 'wardrobe-substrate', 'kitchen-substrate'],
  };
  E.SupplierCatalogue = {
    records: Object.freeze(records),
    validate(entries = records) {
      const ids = new Set(), issues = [];
      for (const m of entries) {
        const issue = code => issues.push({ id: m.id, code });
        if (!m.id || ids.has(m.id)) issue('INVALID_ID');
        ids.add(m.id);
        if (!m.source || !/^https:\/\//.test(m.source)) issue('MISSING_SOURCE');
        if (m.conceptMaterial && !E.cfg.mats.some(material => material.id === m.conceptMaterial && material.use.includes('top'))) issue('BROKEN_CONCEPT_MATERIAL');
        if (!allowed[m.category] || !m.applications?.length || m.applications.some(use => !allowed[m.category].includes(use))) issue('UNSUPPORTED_APPLICATION');
        if (!m.dimensionsMm?.length || !m.thicknessMm?.length || !m.limitations || !m.maintenance) issue('INCOMPLETE_SPECIFICATION');
      }
      return issues;
    },
  };
  const materials = E.views.materials;
  E.views.materials = () => materials() + `<section class="band"><h2>${E.S.lang === 'ar' ? 'مراجع المصنّعين' : 'Manufacturer references'}</h2>
    <p>${E.S.lang === 'ar' ? 'يتطلب التوفر والسعر واعتماد المواصفات تأكيد إلكا.' : 'Availability, specification approval and pricing require ELKA confirmation.'}</p>
    <ul>${records.map(m => `<li><a href="${E.esc(m.source)}" target="_blank" rel="noopener noreferrer">${E.esc(m.manufacturer + ' · ' + m.collection + ' · ' + m.product)}</a>${m.code ? ' · ' + E.esc(m.code) : ''}</li>`).join('')}</ul></section>`;
})(window.ELKA);
