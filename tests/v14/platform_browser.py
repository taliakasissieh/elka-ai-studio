"""V14 browser contract for a code-free multi-provider session with simulated replies."""
import json
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v13'))
from mock_relay import MODEL, RELAY, Relay


def main():
    relay = Relay()
    relay.public = True
    relay.health.update(platform=True, providers=['gemini', 'groq', 'workers-ai'])
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--disable-webgl'])
        context = browser.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True)
        context.route('**/js/ai-config.js', lambda route: route.fulfill(content_type='application/javascript',
                      body='window.ELKA.AI_CONFIG=' + json.dumps({'relay': RELAY, 'provider': 'gemini', 'publicSessions': True})))
        context.route(RELAY + '/**', relay.handle)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto('http://127.0.0.1:8765/#studio')
        page.wait_for_function("ELKA.AIP.state === 'connected'")
        assert relay.sessions == 1
        assert not page.evaluate("sessionStorage.getItem('elka.ai13.session-access')")

        prompt = 'Please design an L-shaped walnut kitchen with room for two cooks'
        relay.script(
            {'provider': 'gemini', 'calls': [('update_requirements', {
                'projectType': 'kitchen', 'roomLengthCm': 400, 'roomWidthCm': 350,
                'layout': 'L', 'cabinetMaterial': 'm-walnut',
            }), ('plan_kitchen_layout', {'layout': 'L'})]},
            {'provider': 'gemini', 'content': 'I prepared your walnut kitchen.'},
        )
        page.evaluate("text => { window.first = ELKA.Agent.send(text); }", prompt)
        page.wait_for_selector('[data-act=ai13yes]')
        assert not relay.requests
        page.click('[data-act=ai13yes]')
        first = page.evaluate('window.first')
        assert first['provider'] == 'gemini'
        assert relay.requests[1]['providerRoute'] == 'gemini:' + MODEL
        assert relay.requests[0]['cloudConsent'] == 'v14-multi-v1'
        original_price = page.evaluate('ELKA.quoteOf(ELKA.S.project).total')
        assert page.evaluate('ELKA.S.project.modules.length') > 5

        relay.script(
            {'provider': 'groq', 'model': 'openai/gpt-oss-120b',
             'calls': [('update_requirements', {'cabinetMaterial': 'm-fumed', 'countertopMaterial': 'm-quartz'})]},
            {'provider': 'groq', 'model': 'openai/gpt-oss-120b', 'content': 'I updated the finishes.'},
        )
        second = page.evaluate("text => ELKA.Agent.send(text)", 'Make those cabinets fumed oak')
        assert second['provider'] == 'groq'
        assert not relay.requests[2].get('providerRoute')
        assert any(msg['role'] == 'user' and msg['content'] == prompt for msg in relay.requests[2]['messages'])
        assert relay.requests[3]['providerRoute'] == 'groq:openai/gpt-oss-120b'
        assert page.evaluate('ELKA.S.project.cabMat') == 'm-fumed'
        assert page.evaluate('ELKA.quoteOf(ELKA.S.project).total') != original_price

        relay.script({'provider': 'workers-ai', 'model': '@cf/qwen/qwen3.8-27b', 'content': 'الخزائن الآن من خشب البلوط.'})
        third = page.evaluate("text => ELKA.Agent.send(text)", 'شو نوع الخشب اللي اخترناه؟')
        assert third['provider'] == 'workers-ai' and 'البلوط' in third['text']
        assert 'Cloudflare Workers AI' in page.locator('#chatlog .msg.bot:last-child .tag').inner_text()
        assert not relay.requests[4].get('providerRoute')
        assert any(msg['content'] == second['text'] for msg in relay.requests[4]['messages'])

        # First-round transport failure must not invoke the guided mutation engine.
        relay.script({'raw': {'code': 'timeout'}, 'status': 504})
        failed_first = page.evaluate("text => ELKA.Agent.send(text)", 'Make cabinets walnut')
        assert failed_first['src'] == 'system' and not failed_first['provider']
        assert 'unchanged' in failed_first['text']
        assert page.evaluate('ELKA.S.project.cabMat') == 'm-fumed'
        assert 'Gemini' not in page.locator('#chatlog .msg.bot:last-child .tag').inner_text()
        retry_without_connection = page.evaluate("text => ELKA.Agent.send(text)", 'Make cabinets walnut')
        assert retry_without_connection['src'] == 'system' and 'unchanged' in retry_without_connection['text']
        assert page.evaluate('ELKA.S.project.cabMat') == 'm-fumed'
        page.evaluate('ELKA.checkProvider()')
        page.wait_for_function("ELKA.AIP.state === 'connected'")

        # Reject mismatched provider/model responses before committing draft tool edits.
        relay.script(
            {'provider': 'workers-ai', 'model': '@cf/qwen/qwen3.8-27b',
             'calls': [('update_requirements', {'cabinetMaterial': 'm-walnut'})]},
            {'provider': 'gemini', 'content': 'incorrect continuation route'},
        )
        wrong_route = page.evaluate("text => ELKA.Agent.send(text)", 'Make cabinets walnut')
        assert wrong_route['src'] == 'system' and not wrong_route['provider']
        assert page.evaluate('ELKA.S.project.cabMat') == 'm-fumed'

        relay.script(
            {'provider': 'groq', 'model': 'openai/gpt-oss-120b',
             'calls': [('update_requirements', {'cabinetMaterial': 'm-walnut'})]},
            {'raw': {'code': 'quota'}, 'status': 429},
        )
        failed = page.evaluate("text => ELKA.Agent.send(text)", 'Switch back to walnut now')
        assert failed['src'] == 'system' and 'unchanged' in failed['text']
        assert page.evaluate('ELKA.S.project.cabMat') == 'm-fumed'
        assert not relay.errors and not errors, (relay.errors, errors)
        browser.close()
    print('PASS anonymous consent, multi-provider context, pinned calls, editable design and price, Arabic, rollback')


if __name__ == '__main__':
    main()
