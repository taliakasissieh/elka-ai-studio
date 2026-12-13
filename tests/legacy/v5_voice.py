"""v5 voice: SIMULATED speech engines (headless Chrome has no voices or microphone).
Mocks stand in for speechSynthesis and SpeechRecognition so the app's own pipeline can be checked:
states, pronunciation, interruption, commands, modes, consent, kiosk reset. Not a device test."""
import json, sys
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8765/index.html'
MOCK = r"""
(() => {
  window.__spoken = []; window.__recQueue = [];
  const voices = [{ name: 'Mock Daniel', lang: 'en-GB', localService: true, default: true }, { name: 'Mock Maged', lang: 'ar-SA', localService: true }];
  let cur = null, timers = [];
  const ss = { speaking: false, paused: false, pending: false, getVoices: () => voices, onvoiceschanged: null,
    speak(u) { window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name, rate: u.rate, volume: u.volume }); cur = u; ss.speaking = true;
      timers.push(setTimeout(() => { u.onstart && u.onstart({}); }, 30));
      const n = Math.min(6, Math.max(1, u.text.split(' ').length)); for (let i = 0; i < n; i++) timers.push(setTimeout(() => u.onboundary && u.onboundary({ name: 'word' }), 60 + i * 60));
      timers.push(setTimeout(() => { ss.speaking = false; cur = null; u.onend && u.onend({}); }, Math.min(1400, 80 + u.text.length * 8))); },
    cancel() { timers.forEach(clearTimeout); timers = []; const u = cur; cur = null; ss.speaking = false; if (u && u.onerror) u.onerror({ error: 'interrupted' }); window.__cancels = (window.__cancels || 0) + 1; },
    pause() { ss.paused = true; }, resume() { ss.paused = false; } };
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; this.lang = ''; this.rate = 1; this.volume = 1; this.pitch = 1; };
  window.SpeechRecognition = window.webkitSpeechRecognition = function () { const r = this; r.start = () => { const txt = window.__recQueue.shift() || ''; setTimeout(() => r.onstart && r.onstart(), 20);
      if (txt) { setTimeout(() => r.onresult && r.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: txt.slice(0, 8) }], { isFinal: false })] }), 80);
        setTimeout(() => r.onresult && r.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: txt }], { isFinal: true })] }), 160); }
      else setTimeout(() => r.onerror && r.onerror({ error: 'no-speech' }), 100);
      setTimeout(() => r.onend && r.onend(), 220); }; r.stop = () => {}; r.abort = () => { r.onend && r.onend(); }; };
})();
"""
errs = []
def say_voice(pg, text, wait=1600):
    pg.evaluate("t => window.__recQueue.push(t)", text); pg.locator('.vo-ctl .vbtn.mic:visible, .vd-ctl .vbtn.mic:visible').first.click(); pg.wait_for_timeout(wait)
def last(pg): return pg.evaluate("(m=>m&&m.text.replace(/\\n/g,' ').slice(0,170))(ELKA.S.chat.filter(m=>m.role==='assistant').pop())")
def spoken(pg): return pg.evaluate("window.__spoken.slice(-6).map(s=>s.text).join(' | ')")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 1366, 'height': 900}); ctx.add_init_script(MOCK); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and 'Failed to load' not in m.text and errs.append(m.text))
    pg.goto(BASE + '#studio'); pg.wait_for_timeout(900); pg.evaluate("ELKA.S.settings.voice=Object.assign(ELKA.S.settings.voice||{}, {sendDelayMs:60})")
    print('switch', pg.evaluate("[...document.querySelectorAll('.ws-vmode button')].map(b=>b.textContent).join('|')"), 'mic', pg.locator('#ai-mic').count(), 'stt', pg.evaluate('ELKA.Voice.sttKind()'), 'engine', pg.evaluate("ELKA.Voice.engineFor('en')"), pg.evaluate("ELKA.Voice.engineFor('ar')"))
    pg.click('.ws-vmode [data-v=voice]'); pg.wait_for_timeout(400)
    print('overlay', pg.evaluate("!document.querySelector('#vo').hidden"), 'state', pg.evaluate("document.querySelector('#vo .v-state').textContent"))
    pg.screenshot(path='/home/claude/shots/v5/voice-ready.png')
    pg.evaluate("t => window.__recQueue.push(t)", 'A warm walnut kitchen, room 4 by 5 metres'); pg.locator('.vo-ctl .vbtn.mic').click(); pg.wait_for_timeout(300)
    print('consent modal', pg.evaluate("!!document.querySelector('#modal:not([hidden]) [data-act=vconsentyes]')"))
    pg.click('[data-act=vconsentyes]'); pg.wait_for_timeout(500); pg.screenshot(path='/home/claude/shots/v5/voice-listening.png'); pg.wait_for_timeout(1400)
    print('1 reply:', last(pg)); print('  spoken:', spoken(pg)); print('  modules', pg.evaluate('ELKA.S.project.modules.length'), 'state', pg.evaluate('ELKA.Voice.state'))
    pg.wait_for_timeout(1500); pg.screenshot(path='/home/claude/shots/v5/voice-reply.png')
    # interruption: start a long reply then tap the mic
    say_voice(pg, 'Add a coffee station', 400); was = pg.evaluate('ELKA.Voice.state'); c0 = pg.evaluate('window.__cancels||0')
    pg.evaluate("t => window.__recQueue.push(t)", 'Make it cheaper'); pg.locator('.vo-ctl .vbtn.mic').click(); pg.wait_for_timeout(1800)
    print('interrupt: state before', was, 'cancels', c0, '->', pg.evaluate('window.__cancels||0'), '| reply:', last(pg)[:110])
    say_voice(pg, 'Show me the kitchen in evening light', 1500)
    print('evening ->', pg.evaluate('[ELKA.Voice.mode, ELKA.S.k3light, ELKA.S.k3, !document.querySelector("#vdock").hidden]'), last(pg)[:80])
    pg.wait_for_timeout(1200); pg.screenshot(path='/home/claude/shots/v5/live-evening.png')
    say_voice(pg, 'Open the cabinet doors', 1500); print('doors ->', pg.evaluate('ELKA.K3D.openState()'), last(pg)[:60])
    pg.wait_for_timeout(900); pg.screenshot(path='/home/claude/shots/v5/live-doors.png')
    say_voice(pg, 'Show me the top view', 1200); print('top ->', last(pg)[:40])
    say_voice(pg, 'Compare walnut and oak prices', 1200); print('cmp ->', last(pg))
    say_voice(pg, "What's the width of the three-seat sofa?", 1200); print('dims ->', last(pg)); print('  spoken:', spoken(pg)[-160:])
    say_voice(pg, 'Will it fit through my doorway?', 1000); print('fit ask ->', last(pg)[:90])
    say_voice(pg, '78 by 200', 1000); print('fit ->', last(pg))
    say_voice(pg, 'Is it available?', 1000); print('avail ->', last(pg))
    say_voice(pg, 'Can I change the sofa fabric?', 1000); print('custom ->', last(pg))
    say_voice(pg, 'How much is delivery?', 1000); print('delivery ->', last(pg))
    say_voice(pg, 'Where is my order?', 1000); print('order ->', last(pg)[:80])
    say_voice(pg, 'Can I book an appointment?', 1000); print('book ->', last(pg)[:80], pg.evaluate("ELKA.S.chat.filter(m=>m.role==='assistant').pop().chips.map(c=>c[0]+':'+c[1])"))
    say_voice(pg, 'Generate a quotation', 1000); print('quote ->', last(pg)[:90])
    say_voice(pg, 'Speak slower', 900); print('slower rate', pg.evaluate('ELKA.S.vx.rate'))
    say_voice(pg, 'Stop', 300); print('stop state', pg.evaluate('ELKA.Voice.state'))
    # Arabic
    pg.evaluate("ELKA.setLang('ar')"); pg.wait_for_timeout(200)
    say_voice(pg, 'كم عرض الكنبة الثلاثية؟', 1400); print('AR dims ->', last(pg)); print('  spoken:', pg.evaluate("window.__spoken.slice(-3).map(s=>s.lang+':'+s.text).join(' | ')"))
    say_voice(pg, 'أضف ركن قهوة', 1400); print('AR change ->', last(pg)[:90]); print('  spoken:', pg.evaluate("window.__spoken.slice(-3).map(s=>s.lang+':'+s.text).join(' | ')")[:300])
    pg.evaluate("ELKA.Voice.setMode('voice')"); pg.wait_for_timeout(600); pg.screenshot(path='/home/claude/shots/v5/voice-ar.png')
    pg.evaluate("ELKA.setLang('en')")
    # pronunciation unit checks
    print('prep EN', pg.evaluate("ELKA.Voice.prep('The estimate is JOD 12,315 (− JOD 1,260). Island 240 cm, room 4.5 × 3.8 m, made by ELKA.', 'en')"))
    print('prep AR', pg.evaluate("ELKA.Voice.prep('التقدير 12,315 د.أ والجزيرة 240 سم والغرفة 4.5 × 3.8 م. 5 د.أ و 1 د.أ و 2 د.أ و 1000 د.أ', 'ar')"))
    # no microphone path: keyboard dictation fallback
    pg.evaluate("ELKA.S.settings.voice = Object.assign({}, ELKA.S.settings.voice, { stt: 'keyboard' })"); pg.evaluate("ELKA.Voice.setMode('voice')"); pg.wait_for_timeout(200)
    pg.locator('.vo-ctl .vbtn.mic').click(); pg.wait_for_timeout(300); print('keyboard fallback', pg.evaluate('ELKA.Voice.state'), pg.evaluate("!document.querySelector('[data-vtype]').hidden"), pg.evaluate("document.querySelector('#vo .v-note').textContent")[:60])
    pg.fill('#vo-in', 'Add lighting'); pg.keyboard.press('Enter'); pg.wait_for_timeout(1200); print('typed in voice mode ->', last(pg)[:80])
    pg.evaluate("ELKA.S.settings.voice.stt = 'auto'")
    # kiosk reset clears the visitor's voice settings and conversation
    pg.evaluate("ELKA.S.vx.rate = 1.3; ELKA.S.vx.consent = true; ELKA.Kiosk.reset()"); pg.wait_for_timeout(500)
    print('after kiosk reset', pg.evaluate('[ELKA.S.vx.rate, ELKA.S.vx.consent, ELKA.Voice.mode, ELKA.S.chat.length, ELKA.Voice.heard]')); pg.evaluate("document.querySelector('#idle').hidden = true")
    # staff screens
    pg.goto(BASE + '#staff'); pg.wait_for_timeout(500); pg.fill('#pin', '1234'); pg.click('#pinf button'); pg.wait_for_timeout(400)
    pg.evaluate("v=>{const b=document.createElement('button');b.dataset.v=v;ELKA.ACT.sftab(b)}", 'voice'); pg.wait_for_timeout(500); pg.screenshot(path='/home/claude/shots/v5/staff-voice.png', full_page=True)
    print('voice tab', pg.evaluate("!!document.querySelector('#vaForm')"), pg.evaluate("[...document.querySelectorAll('.sg4 button, .sub4 button')].map(b=>b.textContent).join('|')")[:200])
    pg.evaluate("v=>{const b=document.createElement('button');b.dataset.v=v;ELKA.ACT.sftab(b)}", 'd2020'); pg.wait_for_timeout(400); pg.screenshot(path='/home/claude/shots/v5/staff-d21.png', full_page=True)
    pg.fill('#d21Form [name=minor]', '13.3'); pg.fill('#d21Form [name=build]', 'TEST-BUILD'); pg.click('#d21Form [type=submit]'); pg.wait_for_timeout(300); print('d21 saved', pg.evaluate('ELKA.S.settings.d2020.minor'), pg.evaluate('ELKA.S.settings.d2020.build'))
    pg.evaluate("v=>{const b=document.createElement('button');b.dataset.v=v;ELKA.ACT.sftab(b)}", 'progress'); pg.wait_for_timeout(400)
    print('progress', pg.evaluate("[...document.querySelectorAll('.pg3-h')].slice(-3).map(h=>h.textContent).join(' | ')"))
    ph = ctx.new_page(); ph.set_viewport_size({'width': 390, 'height': 844}); ph.on('pageerror', lambda e: errs.append('phone ' + str(e)))
    ph.goto(BASE + '#studio'); ph.wait_for_timeout(700); ph.evaluate("ELKA.Voice.setMode('voice')"); ph.wait_for_timeout(400); ph.screenshot(path='/home/claude/shots/v5/phone-voice.png')
    print('phone overflow', ph.evaluate('document.querySelector("#vo").scrollWidth - innerWidth'))
    ph.evaluate("ELKA.Voice.setMode('live')"); ph.wait_for_timeout(900); ph.screenshot(path='/home/claude/shots/v5/phone-live.png')
    b.close()
print('ERRORS', errs)
