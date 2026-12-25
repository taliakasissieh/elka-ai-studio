"""V13 voice conversation, SIMULATED engines: headless Chrome has no microphone and no voices, so speechSynthesis and
SpeechRecognition are mocked, and Gemini replies come from tests/v13/mock_relay.py. This checks the app's own voice
pipeline and state machine (states, hands-free turns, interruption, stop, mute, echo, duplicates, confirmation by voice,
cleanup, fallbacks). It is not a test on a physical iPhone or iPad.
Run with the site served on port 8765: python3 tests/v13/voice_mock.py"""
import json
import os
import sys
from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(__file__))
from mock_relay import Relay, RELAY, init_script, context  # noqa: E402

BASE = 'http://127.0.0.1:8765/index.html'
CHROME = os.environ.get('CHROMIUM_PATH', '/usr/bin/google-chrome')
OK, BAD = [], []
def check(name, cond, info=''): (OK if cond else BAD).append(name + ('' if cond else '  →  ' + str(info)[:400]))

MOCK = r"""
(() => {
  window.__spoken = []; window.__recQueue = []; window.__recStarts = 0; window.__cancels = 0;
  const voices = [{ name: 'Mock Daniel', lang: 'en-GB', localService: true, default: true }, { name: 'Mock Maged', lang: 'ar-SA', localService: true }];
  let cur = null, timers = [];
  const ss = { speaking: false, paused: false, pending: false, getVoices: () => voices, onvoiceschanged: null,
    speak(u) { window.__spoken.push({ text: u.text, lang: u.lang, at: Date.now() }); cur = u; ss.speaking = true;
      timers.push(setTimeout(() => { u.onstart && u.onstart({}); }, 20));
      for (let i = 0; i < 4; i++) timers.push(setTimeout(() => u.onboundary && u.onboundary({ name: 'word' }), 40 + i * 40));
      timers.push(setTimeout(() => { ss.speaking = false; cur = null; u.onend && u.onend({}); }, window.__ttsMs || Math.min(900, 60 + u.text.length * 4))); },
    cancel() { timers.forEach(clearTimeout); timers = []; const u = cur; cur = null; ss.speaking = false; if (u && u.onerror) u.onerror({ error: 'interrupted' }); window.__cancels++; },
    pause() { ss.paused = true; }, resume() { ss.paused = false; } };
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.lang = ''; this.rate = 1; this.volume = 1; this.pitch = 1; };
  if (!window.__noSTT) window.SpeechRecognition = window.webkitSpeechRecognition = function () { const r = this; r.start = () => { window.__recStarts++; window.__recLang = r.lang; const txt = window.__recQueue.shift() || ''; setTimeout(() => r.onstart && r.onstart(), 20);
      if (window.__recError) { const error = window.__recError; window.__recError = ''; setTimeout(() => r.onerror && r.onerror({ error }), 60); }
      else if (txt) { setTimeout(() => r.onresult && r.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: txt.slice(0, 8) }], { isFinal: false })] }), 60);
        setTimeout(() => r.onresult && r.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: txt }], { isFinal: true })] }), 120); }
      else setTimeout(() => r.onerror && r.onerror({ error: 'no-speech' }), 80);
      setTimeout(() => r.onend && r.onend(), 180); }; r.stop = () => {}; r.abort = () => { r.onend && r.onend(); }; };
  else { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; }
})();
"""


def run():
    relay = Relay()
    platform = os.getenv('ELKA_PLATFORM_TEST') == '1'
    if platform:
        relay.public = True
        relay.health.update(platform=True, providers=['gemini', 'groq', 'workers-ai'])
    with sync_playwright() as P:
        b = P.chromium.launch(executable_path=CHROME, args=['--disable-webgl'])
        ctx = b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True)
        ctx.route('**/js/ai-config.js', lambda route: route.fulfill(content_type='application/javascript',
            body="window.ELKA.AI_CONFIG={relay:" + json.dumps(RELAY) + ",provider:'gemini',publicSessions:" + str(platform).lower() + "};"))
        if not platform:
            ctx.add_init_script(init_script(True))
        ctx.add_init_script(MOCK); ctx.route(RELAY + '/**', relay.handle)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append(m.text))
        ctx.route('https://fonts.googleapis.com/**', lambda route: route.abort())
        pg.goto(BASE + '#studio', wait_until='domcontentloaded'); pg.wait_for_function("ELKA.AIP.state==='connected'")
        pg.evaluate("() => { ELKA.Kiosk.reset(); document.querySelector('#idle').hidden=true; sessionStorage.setItem('elka.ai13.consent','yes'); ELKA.AIP.consented=true; ELKA.AIP.platformConsented=true; ELKA.S.aiMode='local'; ELKA.go('studio'); ELKA.S.settings.voice=Object.assign(ELKA.S.settings.voice||{}, {sendDelayMs:60}); }")
        pg.wait_for_timeout(400)
        T = lambda: pg.evaluate("({state:ELKA.Talk.state, v:ELKA.Voice.state, anomalies:ELKA.Talk.anomalies, mode:ELKA.Voice.mode, starts:window.__recStarts, spoken:window.__spoken.length, cancels:window.__cancels, users:ELKA.S.chat.filter(m=>m.role==='user').length})")
        last = lambda: pg.evaluate("(m=>m&&{src:m.src,provider:m.provider,text:m.text,confirm:!!m.confirm})(ELKA.S.chat.filter(m=>m.role==='assistant').pop())")
        mic = lambda: pg.locator('#vo .vo-ctl .vbtn.mic').click()
        def wait_state(s, ms=4000):
            try: pg.wait_for_function("s => ELKA.Talk.state === s", arg=s, timeout=ms); return True
            except Exception: return False

        pg.click('.ws-vmode [data-v=voice]'); pg.wait_for_timeout(400)
        check('open: voice conversation overlay with the real state and controls', pg.evaluate("!document.querySelector('#vo').hidden") and T()['state'] == 'idle' and pg.inner_text('#vo .v-state') == 'Tap to speak', (T(), pg.inner_text('#vo .v-state')))
        check('open: Gemini status shown in the voice header', ('ELKA AI available' if platform else 'Gemini connected') in pg.inner_text('#vo .ai13mini'), pg.inner_text('#vo .ai13mini'))
        check('open: waveform and controls (mic, mute, stop, replay, sound, design, type)', pg.locator('#vo canvas.tk-wave').count() == 1 and all(pg.locator('#vo [data-act=%s]' % a).count() == 1 for a in ['tkmic', 'tkmute', 'tkstop', 'vreplay', 'vmute', 'tkdesign', 'vkeys']))
        check('open: Stop is disabled while idle (no fake activity)', pg.locator('#vo [data-act=tkstop]').is_disabled())

        # first turn: tap, browser speech consent, listen, think, speak, then hands-free listening once more
        relay.script({'calls': [('update_requirements', {'projectType': 'kitchen', 'roomLengthCm': 400, 'roomWidthCm': 350, 'layout': 'L'}), ('plan_kitchen_layout', {'layout': 'L'})]},
                     {'content': 'Your L-shaped kitchen is drawn. Would you like an island?'})
        pg.evaluate("t => window.__recQueue.push(t)", 'An L-shaped kitchen, four by three and a half metres')
        mic(); pg.wait_for_timeout(250)
        check('consent: browser speech service asked before the microphone opens', pg.locator('#modal:not([hidden]) [data-act=vconsentyes]').count() == 1)
        starts = T()['starts']
        pg.click('[data-act=vconsentyes]')
        pg.wait_for_function("ELKA.Talk.history.some(h=>h.to==='listening')")
        check('turn 1: listening state shown while the microphone is open', T()['starts'] > starts, T())
        pg.wait_for_function("window.__spoken.length >= 1", timeout=30000)
        st = T()
        check('turn 1: speech sent, Gemini (simulated) changed the design, reply spoken', pg.evaluate('ELKA.S.project.modules.length') > 5 and last()['provider'] == 'gemini', (st, last()))
        pg.wait_for_function("n => window.__recStarts >= n + 2 && ELKA.Talk.state === 'idle'", arg=starts, timeout=30000)
        pg.wait_for_timeout(900)
        st = T()
        check('hands-free: after the reply the microphone opened once more by itself', st['starts'] == starts + 2, st)
        check('hands-free: silence ends the turn without looping', st['state'] == 'idle' and st['starts'] == starts + 2, st)
        hist = pg.evaluate("ELKA.Talk.history.map(h=>h.to)")
        check('state machine: idle → listening → thinking → speaking → idle', all(s in hist for s in ['listening', 'thinking', 'speaking', 'idle']) and hist.index('listening') < hist.index('thinking') < hist.index('speaking'), hist)

        # continuous multi-turn: the second request is heard without a tap
        relay.script({'calls': [('change_island', {'action': 'add'})]}, {'content': 'I prepared an island for you.'}, {'content': 'Fine, the walnut fronts stay.'})
        pg.evaluate("() => { window.__recQueue.push('Add an island please'); window.__recQueue.push('Keep the walnut fronts'); }")
        u0 = T()['users']; mic()
        try:
            pg.wait_for_function("n => ELKA.S.chat.filter(m=>m.role==='user').length >= n + 2", arg=u0, timeout=12000)
        except Exception as error:
            raise AssertionError((T(), last(), relay.errors, pg.evaluate('ELKA.Talk.history.slice(-12)'))) from error
        check('multi-turn: second request heard and answered without tapping again', T()['users'] >= u0 + 2, T())
        wait_state('idle', 6000); pg.wait_for_timeout(700)

        # confirmation by voice: a destructive change is prepared, spoken with "say yes", and applied by "yes"
        def remove_one(body):
            mods = context(body)['modulePositionsCm']; x = next(m for m in mods if m['type'] == 'wall'); relay.rm = x['id']
            return {'calls': [('kitchen_edit', {'ops': json.dumps([{'op': 'remove', 'id': x['id']}])})]}
        relay.script(remove_one, {'content': 'I prepared it: one wall cabinet comes out.'})
        pg.evaluate("() => { window.__recQueue.push('Take out one wall cabinet'); window.__recQueue.push('yes'); }")
        mic()
        try: pg.wait_for_function("() => !ELKA.S.aiPending && ELKA.S.chat.some(m=>m.text&&/applied/i.test(m.text))", timeout=12000); applied = True
        except Exception: applied = False
        said = pg.evaluate("window.__spoken.map(s=>s.text).join(' | ')")
        check('voice confirmation: proposal spoken with "Say yes to apply", then applied by a spoken yes', applied and 'Say yes to apply' in said and not pg.evaluate("id => ELKA.S.project.modules.some(m=>m.id===id)", relay.rm), said[-300:])
        wait_state('idle', 6000); pg.wait_for_timeout(700)

        # interruption: tap while ELKA is speaking
        pg.evaluate("window.__ttsMs = 2500")
        relay.script({'content': 'Here is a longer explanation of the kitchen layout, the zones and the clearances around the island so that you can move comfortably.'}, {'content': 'Sure, smaller it is.'})
        pg.evaluate("t => window.__recQueue.push(t)", 'Explain the layout'); mic()
        wait_state('speaking', 8000); c0 = T()['cancels']
        pg.evaluate("t => window.__recQueue.push(t)", 'Actually make the island smaller'); mic()
        try:
            pg.wait_for_function('n => window.__cancels > n', arg=c0, timeout=2000); interrupted = True
        except Exception:
            interrupted = False
        check('interrupt: tapping while speaking stops the voice and listens at once', interrupted and wait_state('listening', 2000), T())
        check('interrupt: the speech was cancelled', interrupted, T())
        pg.wait_for_timeout(2500); pg.evaluate("window.__ttsMs = 0")
        wait_state('idle', 6000); pg.wait_for_timeout(700)

        # stop while thinking: the late reply is shown but never spoken
        relay.hold = True; relay.script({'content': 'This reply arrives after Stop.'})
        pg.evaluate("t => window.__recQueue.push(t)", 'What finishes do you recommend?'); mic()
        wait_state('thinking', 6000); sp0 = T()['spoken']
        pg.click('#vo [data-act=tkstop]'); pg.wait_for_timeout(200)
        relay.release(); pg.wait_for_timeout(1500)
        st = T()
        check('stop: nothing is spoken after Stop, the reply stays on screen', st['spoken'] == sp0 and 'after Stop' in last()['text'] and st['state'] in ('idle', 'muted'), (st, last()))
        check('stop: no automatic listening after Stop', pg.evaluate("ELKA.Talk.stoppedByUser") and st['state'] != 'listening')

        # mute the microphone: no automatic listening, replies still spoken
        pg.click('#vo [data-act=tkmute]'); pg.wait_for_timeout(150)
        check('mute: microphone muted state and indicator', T()['state'] == 'muted' and pg.locator('#vo .tk-mute.on').count() == 1, T())
        relay.script({'content': 'Typed question answered aloud.'})
        s0 = T(); pg.evaluate("ELKA.Agent.send('Typed while muted')"); pg.wait_for_timeout(1800)
        st = T()
        check('mute: reply still spoken, microphone stays closed', st['spoken'] > s0['spoken'] and st['starts'] == s0['starts'] and st['state'] == 'muted', (s0, st))
        pg.click('#vo [data-act=tkmute]'); pg.wait_for_timeout(150)

        # echo: the assistant's own words heard by the microphone are discarded
        spoken_last = pg.evaluate("window.__spoken[window.__spoken.length-1].text")
        u0 = T()['users']
        pg.evaluate("t => window.__recQueue.push(t)", spoken_last); mic(); pg.wait_for_timeout(1200)
        check('echo: ELKA hearing itself does not create a message', T()['users'] == u0, (spoken_last[:60], T()))

        # duplicates: the same words twice in a row are sent once
        relay.script({'content': 'One answer only.'}, {'content': 'Should not be needed.'})
        u0 = T()['users']
        pg.evaluate("() => { window.__recQueue.push('Add plinth lighting'); }"); mic(); wait_state('idle', 6000); pg.wait_for_timeout(300)
        pg.evaluate("() => { window.__recQueue.push('Add plinth lighting'); }"); mic(); pg.wait_for_timeout(1500)
        check('duplicates: the same request twice in a few seconds is sent once', T()['users'] == u0 + 1, T())
        relay.queue.clear(); wait_state('idle', 6000)

        # Arabic: language switch, Arabic recognition language, Arabic reply spoken in Arabic
        pg.click('#vo [data-act=vlang]'); pg.wait_for_timeout(300)
        relay.script({'content': 'تمام، خلّيت الواجهات من خشب الجوز.', **({'provider': 'workers-ai', 'model': '@cf/qwen/qwen3.8-27b'} if platform else {})})
        pg.evaluate("t => window.__recQueue.push(t)", 'بدّي الواجهات خشب جوز'); mic(); pg.wait_for_timeout(2500)
        ar = pg.evaluate("({lang:window.__recLang, spoken:window.__spoken.slice(-1)[0]})")
        check('Arabic: recognition in Arabic and the Arabic reply spoken with an Arabic voice', ar['lang'].startswith('ar') and ar['spoken']['lang'].startswith('ar') and 'خشب' in ar['spoken']['text'], ar)
        if platform:
            check('Arabic voice uses the fallback provider and keeps the original anonymous conversation', last()['provider'] == 'workers-ai' and relay.sessions == 1 and len(relay.requests[-1]['messages']) > 2, last())
        check('Arabic: controls and state translated', pg.inner_text('#vo .v-state') in ('اضغط للتحدث', 'أستمع…', 'أتحدث', 'أفكّر…'), pg.inner_text('#vo .v-state'))
        pg.click('#vo [data-act=vlang]'); wait_state('idle', 6000); pg.wait_for_timeout(500)

        # transcript, replay, text input inside voice mode
        pg.click('#vo .vo-tr summary'); pg.wait_for_timeout(150)
        check('transcript: the conversation is listed in the voice view', pg.locator('#vo .vo-log p').count() >= 4, pg.locator('#vo .vo-log p').count())
        sp0 = T()['spoken']; pg.click('#vo [data-act=vreplay]'); pg.wait_for_timeout(600)
        check('replay: the last answer is spoken again', T()['spoken'] > sp0)
        relay.script({'content': 'Typed in voice mode, answered.'})
        pg.click('#vo [data-act=vkeys]'); pg.fill('#vo-in', 'Add a coffee station'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1500)
        check('switch to text inside the voice view', 'Typed in voice mode' in last()['text'], last())

        # live design: the conversation continues over the design, then leaving stops everything
        pg.click('#vo [data-act=tkdesign]'); pg.wait_for_timeout(600)
        check('design access: voice bar over the live design', pg.evaluate("ELKA.Voice.mode") == 'live' and pg.evaluate("!document.querySelector('#vdock').hidden"), pg.evaluate("ELKA.Voice.mode"))
        pg.evaluate("window.__ttsMs = 3000"); relay.script({'content': 'A long answer that will be cut off when you leave the page for the collection.'})
        pg.evaluate("ELKA.Agent.send('Tell me about the finishes')"); wait_state('speaking', 6000)
        c0 = T()['cancels']; pg.evaluate("location.hash = '#collection'"); pg.wait_for_timeout(800)
        st = T()
        check('cleanup: leaving the conversation stops speech and listening, voice mode closes', st['cancels'] > c0 and st['mode'] == 'text' and st['state'] in ('idle', 'muted') and not pg.evaluate("window.speechSynthesis.speaking"), st)
        pg.evaluate("window.__ttsMs = 0")

        # app switch / screen lock
        pg.evaluate("location.hash='#studio'"); pg.wait_for_timeout(400); pg.click('.ws-vmode [data-v=voice]'); pg.wait_for_timeout(300)
        pg.evaluate("window.__ttsMs = 3000"); relay.script({'content': 'Another long answer that should stop when the page is hidden from view.'})
        pg.evaluate("ELKA.Agent.send('And the handles?')"); wait_state('speaking', 6000); c0 = T()['cancels']
        pg.evaluate("() => { Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }"); pg.wait_for_timeout(400)
        check('cleanup: switching app or locking the screen stops the voice', T()['cancels'] > c0 and T()['state'] != 'speaking', T())
        pg.evaluate("() => { Object.defineProperty(document, 'visibilityState', { get: () => 'visible', configurable: true }); window.__ttsMs = 0; }")
        check('state machine: no unexpected transitions in the whole session', T()['anomalies'] == 0, pg.evaluate("ELKA.Talk.history.filter(h=>h.why.startsWith('unexpected')).slice(-5)"))

        # Permission denial offers the text composer and must not restart recognition.
        users = T()['users']; starts = T()['starts']
        pg.evaluate("() => { window.__recError = 'not-allowed'; ELKA.S.vx.consent = true; }")
        mic()
        pg.wait_for_function("ELKA.Talk.state === 'error' && document.activeElement?.id === 'vo-in'")
        pg.wait_for_timeout(900)
        check('microphone denied: text composer focused, with no repeated listening or submission', T()['starts'] == starts + 1 and T()['users'] == users, T())

        # a browser without speech recognition: honest keyboard fallback
        ctx2 = b.new_context(viewport={'width': 820, 'height': 1180}, has_touch=True)
        ctx2.add_init_script("window.__noSTT = true"); ctx2.add_init_script(MOCK)
        p2 = ctx2.new_page(); p2.on('pageerror', lambda e: errs.append('no-STT page: ' + str(e))); p2.goto(BASE + '#studio'); p2.wait_for_timeout(1200)
        p2.evaluate("() => ELKA.Voice.setMode('voice')"); p2.wait_for_timeout(300)
        p2.locator('#vo .vo-ctl .vbtn.mic').click(); p2.wait_for_timeout(300)
        check('no speech recognition: keyboard input offered, no error state', p2.evaluate("!document.querySelector('[data-vtype]').hidden") and p2.evaluate("ELKA.Talk.state") == 'idle', p2.evaluate("[ELKA.Talk.state, ELKA.Voice.state]"))
        check('no page errors', not errs, errs)
        b.close()


try:
    run()
except Exception as e:
    import traceback; traceback.print_exc(); BAD.append('test crashed: ' + repr(e)[:300])
print('\n'.join('PASS ' + x for x in OK)); print('\n'.join('FAIL ' + x for x in BAD))
print('%d passed, %d failed' % (len(OK), len(BAD)))
sys.exit(1 if BAD else 0)
