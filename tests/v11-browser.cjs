const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = process.env.ELKA_URL || 'http://127.0.0.1:3000/';
const prompts = [
  [
    'My kitchen is 5 by 4 metres. I love warm walnut and cream colours, but I don’t want the space to feel dark. I have children, so I need easy-to-clean materials, plenty of hidden storage and a practical island. My budget is 7,000 JOD. Use your professional judgement to design the best kitchen for me and show me the 3D design.',
    'This isn’t quite what I asked for. I specifically wanted warm walnut cabinetry, and you’ve exceeded my budget by 1,088 JOD. Please reconsider your design choices, keep the island, introduce natural walnut finishes and bring the total within 7,000 JOD. Explain what you changed and why.',
  ],
  [
    'مطبخي 5 في 4 متر. بدي خزائن جوز دافئ ولون كريمي، عندي أطفال وبدي خامات سهلة التنظيف وتخزين مخفي وجزيرة. ميزانيتي ٧٬٠٠٠ دينار. ورجيني التصميم.',
    'بدي أحتفظ بخزائن الجوز الطبيعي، زدت عن ميزانيتي ١٬٠٨٨ دينار. خلي الجزيرة وخلي السعر ضمن ٧٬٠٠٠ دينار. اشرح لي شو غيرت.',
  ],
];

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  });
  try {
    for (const [i, dialogue] of prompts.entries()) {
      const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
      const failures = [];
      page.on('pageerror', e => failures.push(e.message));
      page.on('response', r => { if (r.url().startsWith(root) && r.status() >= 400) failures.push(r.url()); });
      await page.goto(root, {waitUntil: 'domcontentloaded'});
      const catalogue = await page.evaluate(() => {
        const C = window.ELKA.SupplierCatalogue;
        const invalid = { ...C.records[0], source: null, conceptMaterial: 'bad-id', applications: ['cabinet-front'] };
        return { valid: C.validate().map(i => i.code), invalid: C.validate([invalid]).map(i => i.code) };
      });
      assert.ok(catalogue.valid.every(code => code === 'INCOMPLETE_SPECIFICATION'));
      for (const code of ['MISSING_SOURCE', 'BROKEN_CONCEPT_MATERIAL', 'UNSUPPORTED_APPLICATION']) assert.ok(catalogue.invalid.includes(code));
      const values = await page.evaluate(async ({ dialogue, i }) => {
        const E = window.ELKA;
        const results = [];
        E.S.lang = i ? 'ar' : 'en';
        for (const prompt of dialogue) {
          const response = await E.Agent.send(prompt, { force: 'guided' });
          const p = E.S.project;
          const type = E.Mfg.model(p).cabs[0].type;
          const handoff = E.CVBridge.build(p, { [type]: 123 });
          if (!handoff.issues.some(issue => issue.code === 'INVALID_MAPPING')) throw Error('Invalid mapping was accepted');
          E.S.staff.authed = true;
          E.Mfg.approve(p, 'customer', 'Fictional tester');
          if (E.Mfg.approve(p, 'site', 'Fictional tester').error !== 'staff') throw Error('Public demonstration granted site approval');
          E.S.staff.authed = false;
          results.push({
            budget: p.budget, estimate: E.total(p), cab: p.cabMat,
            design: JSON.stringify([p.room, p.modules, p.cabMat, p.colour, p.counterMat, p.handle, p.lighting, p.furniture]),
            island: p.modules.some(module => module.type === 'island' && !module.pen),
            revision: E.Mfg.rev(p), handoffRevision: handoff.revision,
            cabinetCount: handoff.cabinets.length, production: handoff.status,
            text: response.text,
          });
        }
        return results;
      }, { dialogue, i });
      for (const row of values) {
        assert.equal(row.budget, 7000);
        assert.equal(row.cab, 'm-walnut');
        assert.equal(row.island, true);
        assert.equal(row.revision, row.handoffRevision);
        assert.ok(row.cabinetCount > 0);
        assert.equal(row.production, 'PRELIMINARY_NOT_FOR_PRODUCTION');
      }
      // The newer optimiser can already achieve the requested budget on the first turn.
      // A no-op is correct only when the design is unchanged and already compliant.
      if (values[0].design === values[1].design) {
        assert.equal(values[0].revision, values[1].revision);
        assert.equal(values[0].estimate, values[1].estimate);
        assert.ok(values[0].estimate <= 7000);
        assert.match(values[1].text, /within your JOD 7,000 budget|ضمن ميزانيتك 7,000/);
      } else {
        assert.notEqual(values[0].revision, values[1].revision);
      }
      assert.ok(values[1].estimate <= values[0].estimate, JSON.stringify(values));
      if (values[1].estimate > 7000) assert.match(values[1].text, /over budget|الفرق عن ميزانيتك|أعلى من ميزانيتك/);
      assert.deepEqual(failures, []);
      console.log(`${i ? 'Arabic' : 'English'} budget conversation: ${values.map(v => v.estimate).join(' → ')} JOD`);
      await page.close();
    }

    for (const [i, kind] of ['kitchen', 'wardrobe', 'custom'].entries()) {
      const viewport = [{width:1366,height:1024},{width:768,height:1024},{width:390,height:844}][i];
      const page = await browser.newPage({ viewport });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(root, {waitUntil: 'domcontentloaded'});
      await page.locator(`.elka-start-types [data-v="${kind}"]`).click();
      const form = page.locator('#start-concept');
      if (kind === 'kitchen') await form.locator('[name=length]').fill('500');
      await form.locator('[name=width]').fill(kind === 'kitchen' ? '400' : '240');
      await form.locator('[name=height]').fill(kind === 'custom' ? '50' : '250');
      if (kind !== 'kitchen') await form.locator('[name=depth]').fill(kind === 'custom' ? '45' : '60');
      await form.locator('button[type=submit]').click();
      if (kind === 'kitchen') await form.locator('[value=island]').check();
      else await form.locator('[name=doors]').selectOption('sliding');
      await form.locator('button[type=submit]').click();
      await form.locator('#start-back').click();
      if (kind === 'kitchen') assert.equal(await form.locator('[value=island]').isChecked(), true);
      else assert.equal(await form.locator('[name=doors]').inputValue(), 'sliding');
      await form.locator('button[type=submit]').click();
      await form.locator('[name=budget]').fill('7000');
      await form.locator('button[type=submit]').click();
      const state = await page.evaluate(() => {
        const E = window.ELKA, p = E.S.project;
        return { budget: p.budget, estimate: E.total(p), furniture: p.furniture,
          island: p.modules.some(m => m.type === 'island' && !m.pen),
          overflow: document.documentElement.scrollWidth > innerWidth };
      });
      assert.equal(state.budget, 7000);
      assert.ok(state.estimate > 0);
      assert.equal(state.overflow, false);
      if (kind === 'kitchen') assert.equal(state.island, true);
      else {
        assert.equal(state.furniture[0].cat, kind === 'custom' ? 'tv' : kind);
        assert.equal(state.furniture[0].doors, 'sliding');
      }
      if (kind === 'kitchen') {
        await page.evaluate(() => {
          const E = window.ELKA;
          E.S.sel = E.S.project.modules.find(m => m.type === 'island').id;
          E.kRefresh();
        });
        const prior = await page.evaluate(() => {
          const E = window.ELKA, p = E.S.project;
          return { approval: E.Mfg.approve(p, 'customer', 'Fictional tester').ok, revision: E.Mfg.rev(p) };
        });
        assert.equal(prior.approval, true);
        const width = page.locator('[data-sel=w]');
        await width.selectOption('180');
        const price = await page.evaluate(() => window.ELKA.total(window.ELKA.S.project));
        assert.notEqual(price, state.estimate);
        const changed = await page.evaluate(() => {
          const E = window.ELKA, p = E.S.project;
          return { revision: E.Mfg.rev(p), approval: E.Mfg.state(p).find(s => s.stage === 'customer') };
        });
        assert.notEqual(changed.revision, prior.revision);
        assert.equal(changed.approval.ok, false);
        assert.equal(changed.approval.outdated, true);
        await page.evaluate(() => window.ELKA.ACT.ksave());
        await page.evaluate(() => window.ELKA.go('designs'));
        await page.locator('[data-act=recopen]').first().click();
        assert.equal(await page.evaluate(() => window.ELKA.total(window.ELKA.S.project)), price);
        await page.evaluate(() => window.ELKA.ACT.specjson());
        const downloadPromise = page.waitForEvent('download');
        await page.locator('a[download]').click();
        const download = await downloadPromise;
        const exported = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
        assert.match(download.suggestedFilename(), /ELKA-design-spec/);
        assert.equal(exported.room.lengthCm, 500);
        assert.equal(exported.room.widthCm, 400);
        await page.keyboard.press("Escape");
        await page.locator('[data-act=lang]').first().click();
        assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        console.log('Cabinet width, estimate, save/reopen, JSON download and RTL: pass');
      }
      assert.deepEqual(errors, []);
      console.log(`${kind} onboarding, Back and estimate at ${viewport.width}×${viewport.height}: pass`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
