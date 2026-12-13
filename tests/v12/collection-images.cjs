const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = process.env.ELKA_URL || 'http://127.0.0.1:8765/';
const viewports = [
  { width: 393, height: 852 },
  { width: 820, height: 1180 },
  { width: 1180, height: 820 },
];

async function decoded(locator) {
  return locator.evaluateAll(async images => {
    for (const image of images) image.loading = 'eager';
    await Promise.all(images.map(image => image.decode()));
    return images.map(image => image.currentSrc);
  });
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--disable-webgl'],
  });
  try {
    for (const viewport of viewports) {
      const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true });
      const failures = [];
      page.on('pageerror', error => failures.push(error.message));
      page.on('response', response => {
        if (response.url().startsWith(root) && response.status() >= 400) failures.push(response.url());
      });
      await page.goto(root + '#welcome');
      assert.match((await decoded(page.locator('#concept-hero img')))[0],
        viewport.width < 651 ? /portrait\.webp$/ : /kitchen\.webp$/);
      assert.match(await page.locator('#designMode').innerText(), /Live AI inactive/);
      assert.match(await page.locator('#ribbon').innerText(), /Illustrative pricing.*Manufacturing unverified/);
      assert.equal((await decoded(page.locator('.rooms12 img'))).length, 5);
      await page.locator('.rooms12 a').first().tap();
      await page.waitForFunction(() => ELKA.S.route === 'collection' && ELKA.S.cat.cat === 'storage');
      await page.locator('.cat4-tabs [data-v=all]').tap();
      const cards = await decoded(page.locator('.room-cover'));
      assert.equal(cards.length, 27);
      assert.equal(new Set(cards).size, 27);
      await page.locator('.pc4-img').first().tap();
      assert.match((await decoded(page.locator('.pd8-main img')))[0], /collection\/DEMO-.*\.webp$/);
      await page.keyboard.press('Escape');
      await page.route('**/tex/collection/*.webp', route => route.abort());
      await page.reload();
      const cover = page.locator('.room-cover').first();
      await cover.evaluate(img => { img.loading = 'eager'; });
      await page.waitForFunction(() => {
        const image = document.querySelector('.room-cover');
        return image?.naturalWidth > 0 && !image.currentSrc.includes('/collection/');
      });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.deepEqual(failures, []);
      await page.close();
      console.log(`Home, collection, detail and failed-image fallback passed at ${viewport.width}×${viewport.height} without WebGL`);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
