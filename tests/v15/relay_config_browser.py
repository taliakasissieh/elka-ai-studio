"""Isolated relay selection browser fixtures; no live provider traffic."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread
import time
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
OLD = 'https://elka-gemini-relay.old.workers.dev'
RELAY = 'https://elka-gemini-v15.review-account.workers.dev'


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
                                    args=['--disable-webgl'])
        try:
            def new_context():
                ctx = browser.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True)
                stale = json.dumps({'relay': OLD, 'code': 'stale-fixture-code'})
                ctx.add_init_script(f"localStorage.setItem('elka.ai13.relay',{json.dumps(OLD)});"
                                    f"sessionStorage.setItem('elka.ai13.session-access',{json.dumps(stale)});")
                unwanted = []
                def intercept(route):
                    if route.request.url.startswith(origin + '/'):
                        return route.continue_()
                    if '/api/' in route.request.url:
                        unwanted.append(route.request.url)
                    return route.abort()
                ctx.route('**/*', intercept)
                return ctx, unwanted

            context, unwanted = new_context()
            page = context.new_page()
            page.goto(origin + '/#studio?relay=' + OLD)
            page.wait_for_function("window.ELKA?.AIP?.state === 'unconfigured'")
            assert page.evaluate('ELKA.AIP.relay()') == ''
            assert not page.evaluate('!!ELKA.CAP.local')
            page.goto(origin + '/gemini-check.html')
            assert page.locator('button').is_disabled()
            assert 'not configured' in page.locator('#result').inner_text()
            assert not unwanted, unwanted
            context.close()

            # A separately verified private showroom still uses its own local API.
            context, unwanted = new_context()
            context.route('**/js/env.js', lambda route: route.fulfill(content_type='application/javascript',
                body="window.ELKA=window.ELKA||{};window.ELKA.ENV={mode:'local',api:'/api',storage:'browser'};"))
            context.route(origin + '/api/health', lambda route: route.fulfill(json={
                'ok': True, 'provider': 'ollama', 'ollama': {'ok': True, 'model': 'fixture-local'}}))
            page = context.new_page()
            page.goto(origin + '/#studio')
            page.wait_for_function("window.ELKA?.AIP?.state === 'connected'")
            assert page.evaluate('ELKA.AIP.relay()') == ''
            assert page.evaluate('ELKA.CAP.local.provider') == 'ollama'
            assert not unwanted, unwanted
            context.close()

            # Mimic the administrator's explicit deploy-time source edit (not a URL/device override).
            context, unwanted = new_context()
            source = (ROOT / 'js/ai-config.js').read_text().replace(
                "const deployedRelay = '';", f"const deployedRelay = '{RELAY}';")
            context.route('**/js/ai-config.js', lambda route: route.fulfill(
                content_type='application/javascript', body=source))
            received = []
            platform_health = {'ok': True, 'platform': True, 'provider': 'gemini',
                'providers': ['workers-ai'], 'ollama': {'ok': True, 'model': 'ELKA AI'}}
            def relay(route):
                req = route.request
                cors = {'Access-Control-Allow-Origin': origin,
                        'Access-Control-Allow-Headers': 'X-ELKA-Session', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'}
                if req.method == 'OPTIONS':
                    return route.fulfill(status=204, headers=cors)
                received.append(req.url)
                assert 'x-elka-access' not in req.headers
                if req.url.endswith('/api/session'):
                    return route.fulfill(headers=cors, json={'token': 'fixture-session',
                        'expiresAt': int(time.time() * 1000) + 1_800_000})
                if req.url.endswith('/api/health'):
                    assert req.headers.get('x-elka-session') == 'fixture-session'
                    return route.fulfill(headers=cors, json=platform_health)
                raise AssertionError('Unexpected inference request: ' + req.url)
            context.route(RELAY + '/**', relay)
            page = context.new_page()
            page.goto(origin + '/#studio')
            page.wait_for_function("window.ELKA?.AIP?.state === 'connected'")
            assert page.evaluate('ELKA.AIP.relay()') == RELAY
            assert page.evaluate('ELKA.CAP.local.platform') is True
            page.goto(origin + '/gemini-check.html')
            page.locator('button').click()
            expect(page.locator("#result")).to_contain_text("No AI inference")
            assert 'workers-ai' in page.locator('#result').inner_text()
            assert len(received) >= 4 and all(url.startswith(RELAY) for url in received), received
            assert not unwanted, unwanted
            context.close()
            print('PASS isolated empty/active configuration, stale endpoint rejection, private local API and health-only diagnostic')
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    main()
