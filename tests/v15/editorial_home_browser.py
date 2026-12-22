"""Responsive editorial homepage and image-attribution regression.
Serve on localhost:8765; CHROMIUM_PATH points to a Chromium executable.
No online AI or provider requests are made.
"""
import os
from playwright.sync_api import sync_playwright

ORIGIN = os.getenv('ELKA_TEST_ORIGIN', 'http://127.0.0.1:8765')
CHROME = os.getenv('CHROMIUM_PATH', '/usr/bin/chromium')


def open_home(browser, width, height, lang, motion='no-preference'):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=width < 1000, reduced_motion=motion)
    ctx.route('**/*', lambda route: route.continue_() if route.request.url.startswith(ORIGIN + '/') else route.abort())
    ctx.add_init_script(f"localStorage.setItem('elka.lang', '{lang}')")
    page = ctx.new_page()
    page.goto(ORIGIN + '/index.html#welcome')
    page.wait_for_selector('#hAsk')
    return ctx, page


def inspect_layout(browser, width, height, lang):
    ctx, page = open_home(browser, width, height, lang)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.locator('#hAsk button').bounding_box()['height'] >= 44
    assert page.locator('#concept-hero small').is_visible()
    rects = page.locator('.quick12 [data-act=designStart]').evaluate_all(
        '(nodes) => nodes.map(n => {const r=n.getBoundingClientRect(); return [r.left,r.top,r.right,r.height]})')
    assert len(rects) == 3 and all(r[0] >= 0 and r[2] <= width and r[3] >= 44 for r in rects)
    if width <= 650:
        assert len({round(r[1]) for r in rects}) == 1, rects
    if lang == 'ar':
        assert 'Reem Kufi' in page.locator('.intro12 h1').evaluate('(n)=>getComputedStyle(n).fontFamily')
    assert page.locator('.rooms12 a').count() >= 5
    ctx.close()
    print(f'PASS editorial home {width}×{height} {lang}')


def inspect_credits(browser, motion):
    ctx, page = open_home(browser, 393, 852, 'en', motion)
    page.evaluate("""() => {
        ELKA.S.settings.media = [
          {kind:'reference',data:'tex/kitchen.webp',source:'Source A <b>text</b>',licence:'Licence A'},
          {kind:'reference',data:'tex/living.webp',source:'Source B',licence:'Licence B'}
        ];
        ELKA.render();
    }""")
    credit = page.locator('#hero-credit')
    toggle = page.locator('#hero-toggle')
    assert 'Source A <b>text</b>' in credit.inner_text()
    assert credit.locator('b').count() == 0
    assert page.locator('.h4-media .h-slide[aria-hidden="false"]').count() == 1
    if motion == 'reduce':
        assert not toggle.is_visible()
        assert page.locator('.h-slide.on').get_attribute('data-credit').find('Source A') >= 0
    else:
        assert toggle.is_visible()
        toggle.click()
        assert 'Play' in toggle.inner_text()
        assert 'Source A' in credit.inner_text()
        toggle.click()
        page.wait_for_function("document.querySelector('#hero-credit').textContent.includes('Source B')", timeout=9000)
        assert page.locator('.h-slide.on').get_attribute('aria-hidden') == 'false'
        assert page.locator('.h4-media .h-slide[aria-hidden="false"]').count() == 1
        assert 'Licence B' in credit.inner_text()
    ctx.close()
    print(f'PASS matching reference attribution and carousel motion: {motion}')


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=['--disable-webgl'])
        for width, height in [(393, 852), (820, 1180), (1366, 900)]:
            for lang in ('en', 'ar'):
                inspect_layout(browser, width, height, lang)
        for motion in ('no-preference', 'reduce'):
            inspect_credits(browser, motion)
        browser.close()
