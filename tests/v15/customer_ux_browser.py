"""Code-free customer UX contract (simulated relay; no genuine provider calls).
Serve the repository on port 8765, then run:
  CHROMIUM_PATH=/path/to/chromium python3 tests/v15/customer_ux_browser.py
Set ELKA_TEST_ORIGIN to a different local HTTP origin to avoid concurrent tests.
"""
import json
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v13'))
import mock_relay
from mock_relay import MODEL, RELAY, Relay

ORIGIN = os.environ.get('ELKA_TEST_ORIGIN', 'http://127.0.0.1:8765')
mock_relay.ORIGIN = ORIGIN
BASE = ORIGIN + '/index.html'


def setup_context(browser, relay, public, size, lang, isolated=False, local=False):
    context = browser.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=True)
    context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(ORIGIN + '/') else route.abort())
    context.route('**/js/ai-config.js', lambda route: route.fulfill(content_type='application/javascript',
                  body='window.ELKA.AI_CONFIG=' + json.dumps({'relay': RELAY, 'provider': 'gemini', 'publicSessions': public, 'isolated': isolated})))
    if local:
        context.route('**/js/env.js', lambda route: route.fulfill(content_type='application/javascript',
                      body="window.ELKA=window.ELKA||{};window.ELKA.ENV={mode:'local',api:'/api'};"))

    context.route(RELAY + '/**', relay.handle)
    # A public visit must not reuse a code left behind by the old relay setup.
    context.add_init_script("localStorage.setItem('elka.lang', " + json.dumps(lang) + ");"
                            "localStorage.setItem('elka.ai13.relay', 'https://old-relay.example');"
                            "sessionStorage.setItem('elka.ai13.session-access', " +
                            json.dumps(json.dumps({'relay': RELAY, 'code': 'obsolete-fixture-code'})) + ");")
    return context


def customer(browser, size, lang):
    relay = Relay()
    relay.public = True
    relay.health.update(platform=True, providers=['gemini', 'groq', 'workers-ai'])
    context = setup_context(browser, relay, True, size, lang, isolated=True)
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE + '#welcome')
    page.wait_for_function("ELKA.AIP.state === 'connected' && ELKA.S.route === 'welcome'")
    assert page.locator('.ai13home-setup').count() == 0
    assert page.locator('#designMode').inner_text() == page.evaluate("ELKA.t('ai14.available')")
    assert page.locator('.ai13home-status').count() == 1 and page.locator('.ai13home-status').is_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert relay.sessions == 1 and not relay.errors, relay.errors
    assert set(page.evaluate('ELKA.AIP.headers()')) == {'X-ELKA-Session'}
    assert page.evaluate('document.documentElement.dir') == ('rtl' if lang == 'ar' else 'ltr')

    # The public help can select guided mode without losing the typed design brief.
    brief = 'A walnut kitchen' if lang == 'en' else 'مطبخ من خشب الجوز'
    page.fill('#h-in', brief)
    page.locator('.ai13home-status').click()
    page.wait_for_selector('#modal .ai13seg')
    assert page.locator('#modal a[href="#aisetup"]').count() == 0
    page.click('#modal [data-v="guided"]')
    assert page.locator('#h-in').input_value() == brief
    assert page.locator('#designMode').inner_text() == page.evaluate("ELKA.t('ai13.home.off')")
    # Return to online mode, but do not consent yet for this test.
    page.evaluate("ELKA.S.aiModeChosen=false; ELKA.S.aiMode='local'; ELKA.render();")

    # Direct bookmark is safe, including a forged demo-staff UI bit.
    page.evaluate("ELKA.S.staff.authed = true; ELKA.go('aisetup');")
    page.wait_for_selector('#view[data-route="aisetup"]')
    assert page.locator('h1').inner_text() == page.evaluate("ELKA.t('ai14.customer.status')")
    assert page.locator('#ai13access, #ai13relay, #ai13form, .ai13dl, [data-act=ai13selftest]').count() == 0
    before = len(relay.requests)
    page.evaluate("async () => { await ELKA.ACT.ai13ping(); await ELKA.ACT.ai13disconnect(); ELKA.ACT.ai13selftest(); }")
    assert len(relay.requests) == before and relay.sessions == 1
    assert page.locator('[href="#studio"]').count() > 0

    # Home entry must show adult online-AI consent before data is sent.
    page.evaluate("ELKA.S.staff.authed = false; ELKA.go('welcome');")
    page.wait_for_selector('#h-in')
    page.fill('#h-in', brief)
    page.click('#hAsk button')
    page.wait_for_selector('[data-act=ai13yes]')
    assert not relay.requests
    assert page.locator('#modal .mdl-t').inner_text() == page.evaluate("ELKA.t('ai14.consentT')")
    page.click('[data-act=ai13no]')
    page.wait_for_function("ELKA.S.aiMode === 'guided'")
    assert not relay.requests

    # A relay access error must degrade to guided design, never tell customers to enter a code.
    relay.health_status = 401
    page.evaluate("ELKA.S.aiModeChosen=false; ELKA.go('welcome');")
    page.wait_for_selector('#h-in')
    page.evaluate("ELKA.checkProvider()")
    page.wait_for_function("ELKA.AIP.state==='offline'")
    assert page.locator('#designMode').inner_text() == page.evaluate("ELKA.t('ai14.customer.guided')")
    page.locator('.ai13home-status').click()
    assert page.locator('#modal a[href="#aisetup"]').count() == 0
    assert page.locator('#modal [data-v="guided"]').is_enabled()
    assert page.locator('#modal').inner_text().find(page.evaluate("ELKA.t('ai13.reason.access')")) == -1
    assert not errors and not relay.errors, (errors, relay.errors)
    context.close()
    print(f'PASS public code-free UX, {lang}, {size[0]}×{size[1]}')


def legacy(browser):
    relay = Relay()
    context = setup_context(browser, relay, False, (820, 1180), 'en')
    page = context.new_page()
    page.goto(BASE + '#welcome')
    page.wait_for_function("ELKA.AIP.state==='connected' && ELKA.S.route==='welcome'")
    assert page.locator('.ai13home-setup').count() == 1
    page.click('.ai13home-setup')
    page.wait_for_selector('#ai13form')
    assert page.locator('#ai13access').get_attribute('required') is not None
    assert 'X-ELKA-Access' in page.evaluate('ELKA.AIP.headers()')
    context.close()
    print('PASS legacy showroom-code setup remains available')


def local_staff(browser):
    relay = Relay()
    context = setup_context(browser, relay, True, (820, 1180), 'en', isolated=True, local=True)
    def api(route):
        path = route.request.url.split('/api/', 1)[1]
        if path == 'health':
            return route.fulfill(json={'ok': True, 'ollama': {'ok': True, 'model': 'mock-local'}})
        if path == 'auth/login':
            return route.fulfill(json={'user': {'username': 'mock-staff', 'role': 'staff'}})
        if path == 'settings':
            return route.fulfill(json={'data': None})
        if path.startswith('records'):
            return route.fulfill(json={'records': []})
        return route.fulfill(status=404, json={})
    context.route(ORIGIN + '/api/**', api)
    page = context.new_page()
    page.goto(BASE + '#aisetup')
    page.wait_for_selector('#view[data-route="aisetup"]')
    assert page.locator('#ai13form').count() == 0
    assert page.evaluate('ELKA.AIP.relay()') == ''
    page.evaluate("ELKA.go('staff')")
    page.wait_for_selector('#loginf')
    page.fill('#lg-user', 'mock-staff')
    page.fill('#lg-pass', 'fixture-password')
    page.click('#loginf button')
    page.wait_for_function("ELKA.S.staff.authed && ELKA.S.staff.user.username === 'mock-staff'")
    page.evaluate("ELKA.go('aisetup')")
    page.wait_for_selector('#ai13form')
    assert page.locator('[data-act=ai13selftest]').count() == 1
    assert page.locator('#ai13access, #ai13relay').count() == 0
    context.close()
    print('PASS authenticated local showroom setup retained')


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--disable-webgl'])
        customer(browser, (393, 852), 'en')
        customer(browser, (820, 1180), 'ar')
        legacy(browser)
        local_staff(browser)
        browser.close()
    print('PASS all public/legacy/staff UX scenarios; no live providers')


if __name__ == '__main__':
    main()
