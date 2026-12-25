const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = process.env.ELKA_URL || 'http://127.0.0.1:8765/';
const relay = 'https://relay.elka.test';
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--disable-webgl'] });
  try {
    for (const viewport of [{width: 393,height: 852},{width: 820,height: 1180}]) {
      const page = await browser.newPage({viewport, isMobile:true, hasTouch:true});
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('https://fonts.googleapis.com/**', route => route.abort());
      // V13 staff login remains a fixture, not the isolated preview's default configuration.
      await page.route('**/js/ai-config.js', route => route.fulfill({
        contentType:'application/javascript',
        body:'window.ELKA.AI_CONFIG=' + JSON.stringify({relay,provider:'gemini',publicSessions:false})
      }));
      await page.route(relay + '/api/**', async route => {
        const req = route.request();
        const headers = {'Access-Control-Allow-Origin': new URL(root).origin, 'Access-Control-Allow-Headers':'Content-Type, X-ELKA-Access'};
        if (req.method() === 'OPTIONS') return route.fulfill({status:204,headers});
        const valid = req.headers()['x-elka-access'] === 'fixture-code';
        if (!valid) return route.fulfill({status:401,headers,json:{code:'access'}});
        const model = 'gemini-3.5-flash-lite';
        const json = req.url().endsWith('/health') ?
          {provider:'gemini',model,verified:true,ollama:{ok:true,model}} :
          {model,message:{content:'ELKA OK'}};
        await route.fulfill({status:200,headers,json});
      });
      await page.goto(root + '#welcome', { waitUntil: 'domcontentloaded' });
      await page.getByRole('link',{name:'Gemini setup'}).tap();
      const input = page.locator('#ai13access');
      await input.fill('fixture-code');
      await page.getByRole('button',{name:'Connect Gemini'}).tap();
      await page.waitForFunction(() => ELKA.CAP.local?.verified && ELKA.AIP.state === 'connected');
      assert.equal(await input.inputValue(), '');
      assert.equal(await page.evaluate(() => localStorage.getItem('elka.ai13.access')), null);
      await page.locator('[data-act=ai13ping]').tap();
      await page.locator('[data-act=ai13yes]').tap();
      await page.waitForFunction(() => document.querySelector('#ai13out')?.textContent.includes('ELKA OK'));
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(() => ELKA.AIP.state === 'connected');
      await page.getByRole('button',{name:'Disconnect'}).tap();
      await page.waitForFunction(() => ELKA.AIP.reason === 'access' && !ELKA.CAP.local);
      assert.equal(await page.evaluate(() => sessionStorage.getItem('elka.ai13.session-access')),null);
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(`Gemini setup, session access, simulated inference and disconnect passed at ${viewport.width}×${viewport.height}`);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
