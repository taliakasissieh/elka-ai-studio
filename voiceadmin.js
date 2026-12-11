/* ELKA AI — management: voice settings with real device test results, the 2020 Design V13 record,
   and the progress rows for the voice consultant and the V13 workflow. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), esc = E.esc, ic = (k, c) => E.ic(k, c), ACT = E.ACT, TABV = E.TABV, V = E.Voice;
  const $ = s => document.querySelector(s), local = () => E.ENV && E.ENV.mode === 'local';
  const VD = { engine: 'auto', voiceEn: '', voiceAr: '', claudeVoice: '', rate: 1, pitch: 1, volume: 1, autoSpeak: true, maxChars: 260, stt: 'auto', browserSTT: 'ask', silenceMs: 1500, maxListenS: 30, autoLang: true, online: false, stream: true, retain: 'none', recLangAr: 'ar-JO', recLangEn: 'en-GB' };
  const vs = () => Object.assign({}, VD, S.settings.voice || {});
  const opt = (v, cur, lab) => `<option value="${esc(v)}"${String(cur) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`;
  const fmtD = at => new Date(at).toLocaleString(S.lang === 'ar' ? 'ar-JO' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });

  /* ---------- Staff › Settings › Voice ---------- */
  TABV.voice = () => { const c = vs(), dv = V.devVoices ? (() => { try { return 'speechSynthesis' in window ? speechSynthesis.getVoices() : []; } catch (e) { return []; } })() : [];
    const en = dv.filter(v => /^en/i.test(v.lang)), ar = dv.filter(v => /^ar/i.test(v.lang)), SR = !!(window.SpeechRecognition || window.webkitSpeechRecognition), checks = S.settings.voiceChecks || [];
    const av = [['va.av.device', dv.length ? t('va.av.voices', { en: en.length, ar: ar.length, on: dv.filter(v => v.localService === false).length }) : t('va.no')], ['va.av.claude', !local() && E.CAP.tts && E.CAP.tts.onState ? t('va.yes') : t('va.no')],
      ['va.av.dict', E.CAP.dict ? t('va.yes') : t('va.noDict')], ['va.av.browser', SR ? t('va.yesBrowser') : t('va.no')], ['va.av.local', local() ? (V.srv ? t('va.localSt', { tts: Object.keys((V.srv && V.srv.tts) || {}).filter(k => V.srv.tts[k]).join(', ') || '—', stt: V.srv.stt ? V.srv.stt : '—' }) : t('va.localNone')) : t('va.localOnly')]];
    return `<div class="grid2 cards"><div class="panel"><h3>${t('va.avT')}</h3><p class="mute sm">${esc(V.device())} · ${esc(V.browser())}</p><dl class="dl">${av.map(([k, v]) => `<dt>${t(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <div class="row wrap"><button class="btn sm" data-act="vatest" data-v="en">${ic('speaker')}${t('va.testEn')}</button><button class="btn sm" data-act="vatest" data-v="ar">${ic('speaker')}${t('va.testAr')}</button><button class="btn ghost sm" data-act="vmictest">${ic('mic')}${t('va.testMic')}</button></div><p class="help">${t('va.testNote')}</p></div>
      <div class="panel"><h3>${t('va.checksT')}</h3>${checks.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>${t('va.c.what')}</th><th>${t('va.c.dev')}</th><th>${t('va.c.eng')}</th><th>${t('va.c.res')}</th></tr></thead><tbody>${checks.map(k => `<tr><td>${t(k.kind === 'stt' ? 'va.c.stt' : 'va.c.tts')} · ${k.lang === 'ar' ? 'AR' : 'EN'}</td><td>${esc(k.device)} · ${esc(k.browser)}</td><td>${esc(k.engine)}${k.voice ? ' · ' + esc(k.voice) : ''}</td><td><span class="tag ${k.ok ? 'ok' : 'warn'}">${t(k.ok ? 'va.c.ok' : 'va.c.no')}</span> <small class="mute">${esc(fmtD(k.at))}</small></td></tr>`).join('')}</tbody></table></div>` : `<p class="mute">${t('va.noChecks')}</p>`}<p class="help">${t('va.checksNote')}</p></div></div>
    <form class="panel" id="vaForm"><h3>${t('va.setT')}</h3><div class="grid3">
      <label class="fld"><span>${t('va.engine')}</span><select name="engine">${['auto', 'device', 'claude', 'local', 'off'].map(v => opt(v, c.engine, t('va.e.' + v))).join('')}</select></label>
      <label class="fld"><span>${t('vo.voice.en')}</span><select name="voiceEn">${opt('', c.voiceEn, t('vo.voiceAuto'))}${en.map(v => opt(v.name, c.voiceEn, v.name + ' · ' + v.lang + (v.localService === false ? ' · ' + t('va.online') : ''))).join('')}</select></label>
      <label class="fld"><span>${t('vo.voice.ar')}</span><select name="voiceAr">${opt('', c.voiceAr, t('vo.voiceAuto'))}${ar.map(v => opt(v.name, c.voiceAr, v.name + ' · ' + v.lang + (v.localService === false ? ' · ' + t('va.online') : ''))).join('')}</select></label>
      <label class="fld"><span>${t('va.claudeVoice')}</span><select name="claudeVoice">${['', 'buttery', 'airy', 'glassy', 'rounded'].map(v => opt(v, c.claudeVoice, v ? v[0].toUpperCase() + v.slice(1) : t('va.viewerVoice'))).join('')}</select></label>
      <label class="fld"><span>${t('vo.rate')}</span><input name="rate" type="number" min="0.7" max="1.5" step="0.05" value="${c.rate}"></label>
      <label class="fld"><span>${t('va.pitch')}</span><input name="pitch" type="number" min="0.5" max="1.5" step="0.05" value="${c.pitch}"></label>
      <label class="fld"><span>${t('vo.volume')}</span><input name="volume" type="number" min="0" max="1" step="0.05" value="${c.volume}"></label>
      <label class="fld"><span>${t('va.maxChars')}</span><input name="maxChars" type="number" min="120" max="600" step="10" value="${c.maxChars}"></label>
      <label class="fld"><span>${t('va.stt')}</span><select name="stt">${['auto', 'dictation', 'browser', 'local', 'keyboard'].map(v => opt(v, c.stt, t('vo.stt.' + v))).join('')}</select></label>
      <label class="fld"><span>${t('va.browserSTT')}</span><select name="browserSTT">${opt('ask', c.browserSTT, t('va.bs.ask'))}${opt('never', c.browserSTT, t('va.bs.never'))}</select></label>
      <label class="fld"><span>${t('va.recAr')}</span><select name="recLangAr">${['ar-JO', 'ar-SA', 'ar-AE', 'ar-EG'].map(v => opt(v, c.recLangAr, v)).join('')}</select></label>
      <label class="fld"><span>${t('va.recEn')}</span><select name="recLangEn">${['en-GB', 'en-US'].map(v => opt(v, c.recLangEn, v)).join('')}</select></label>
      <label class="fld"><span>${t('va.silence')}</span><input name="silenceMs" type="number" min="600" max="5000" step="100" value="${c.silenceMs}"></label>
      <label class="fld"><span>${t('va.maxListen')}</span><input name="maxListenS" type="number" min="5" max="120" step="5" value="${c.maxListenS}"></label>
      <label class="fld"><span>${t('va.retain')}</span><select name="retain">${opt('none', c.retain, t('va.retainNone'))}</select></label></div>
      <div class="row wrap"><label class="check"><input type="checkbox" name="autoSpeak"${c.autoSpeak ? ' checked' : ''}> <span>${t('va.autoSpeak')}</span></label><label class="check"><input type="checkbox" name="autoLang"${c.autoLang ? ' checked' : ''}> <span>${t('va.autoLang')}</span></label>
        <label class="check"><input type="checkbox" name="online"${c.online ? ' checked' : ''}> <span>${t('va.onlineVoices')}</span></label><label class="check"><input type="checkbox" name="stream"${c.stream ? ' checked' : ''}> <span>${t('va.stream')}</span></label></div>
      <p class="help">${t('va.privacy')}</p><div class="row end"><button class="btn" type="submit">${t('va.save')}</button></div></form>`; };
  document.addEventListener('submit', e => { if (!e.target || e.target.id !== 'vaForm') return; e.preventDefault(); const f = e.target, o = {};
    ['engine', 'voiceEn', 'voiceAr', 'claudeVoice', 'stt', 'browserSTT', 'recLangAr', 'recLangEn', 'retain'].forEach(k => { o[k] = f.elements[k].value; });
    [['rate', 0.7, 1.5], ['pitch', 0.5, 1.5], ['volume', 0, 1], ['maxChars', 120, 600], ['silenceMs', 600, 5000], ['maxListenS', 5, 120]].forEach(([k, a, b]) => { o[k] = E.clamp(+f.elements[k].value || VD[k], a, b); });
    ['autoSpeak', 'autoLang', 'online', 'stream'].forEach(k => { o[k] = f.elements[k].checked; });
    S.settings.voice = o; E.Store.saveSettings(); E.log('Voice settings changed (' + o.engine + ', ' + o.stt + ')'); E.toast(t('va.saved')); E.render(); }, true);
  ACT.vatest = el => { const l = el.dataset.v, prev = S.lang; S.vx.activated = true; E.setLang(l); ACT.vtest(); if (prev !== l) setTimeout(() => E.setLang(prev), 50); };

  /* ---------- Staff › Design › 2020 Design V13 ---------- */
  const D0 = { major: '13', minor: '', build: '', edition: '', appInt: 'unknown', exe: '', folder: '', eula: false, checked: {} };
  const d21 = () => Object.assign({}, D0, S.settings.d2020 || {});
  const CAPS = [['project', 'doc'], ['dwgImport', 'doc'], ['otherImport', 'forum'], ['dwgExport', 'doc'], ['collada', 'doc'], ['images', 'doc'], ['ezrender', 'doc'], ['pano', 'doc'], ['liveshare', 'doc'], ['reports', 'doc'], ['appint', 'doc'], ['catalogs', 'doc'], ['api', 'none'], ['uia', 'unknown'], ['sys', 'doc']];
  const v1 = TABV.d2020;
  TABV.d2020 = () => { const d = d21(), chk = d.checked || {};
    return `<div class="panel d21"><div class="d21-h"><div><span class="eyebrow">${t('d21.ey')}</span><h3>${t('d21.title')}</h3><p class="mute">${t('d21.sub')}</p></div><span class="tag">${t('d21.notTested')}</span></div>
      <form id="d21Form" class="grid3"><label class="fld"><span>${t('d21.major')}</span><input name="major" value="${esc(d.major)}" readonly></label>
        <label class="fld"><span>${t('d21.minor')}</span><input name="minor" value="${esc(d.minor)}" placeholder="13.x" inputmode="decimal" maxlength="12"></label>
        <label class="fld"><span>${t('d21.build')}</span><input name="build" value="${esc(d.build)}" maxlength="40" placeholder="${t('d21.buildPh')}"></label>
        <label class="fld"><span>${t('d21.edition')}</span><input name="edition" value="${esc(d.edition)}" maxlength="60" placeholder="${t('d21.editionPh')}"></label>
        <label class="fld"><span>${t('d21.appInt')}</span><select name="appInt">${['unknown', 'yes', 'no'].map(v => opt(v, d.appInt, t('d21.ai.' + v))).join('')}</select></label>
        <label class="fld"><span>${t('d21.folder')}</span><input name="folder" value="${esc(d.folder)}" maxlength="200" placeholder="C:\\…"></label>
        <label class="check wide"><input type="checkbox" name="eula"${d.eula ? ' checked' : ''}> <span>${t('d21.eula')}</span></label>
        <div class="row end wide"><button class="btn sm" type="submit">${t('va.save')}</button></div></form>
      <h4>${t('d21.capsT')}</h4><div class="scroll"><table class="tbl stack"><thead><tr><th>${t('d21.c.item')}</th><th>${t('d21.c.doc')}</th><th>${t('d21.c.src')}</th><th>${t('d21.c.elka')}</th></tr></thead><tbody>
        ${CAPS.map(([k, src]) => `<tr><td><b>${t('d21.k.' + k)}</b></td><td>${t('d21.v.' + k)}</td><td><span class="tag">${t('d21.src.' + src)}</span></td><td><label class="check"><input type="checkbox" data-d21chk="${k}"${chk[k] ? ' checked' : ''}> <span>${t(chk[k] ? 'd21.confirmed' : 'd21.toTest')}</span></label></td></tr>`).join('')}</tbody></table></div>
      <p class="help">${t('d21.compat')}</p></div>
      <div class="panel"><h3>${t('d21.flowT')}</h3><ol class="ladder">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `<li><b>${t('d21.f' + i)}</b> <span class="tag ${['done', 'done', 'done', 'done', 'done', 'part', 'todo', 'todo', 'part', 'part'][i - 1]}">${t('d21.fs.' + ['done', 'done', 'done', 'done', 'done', 'part', 'todo', 'todo', 'part', 'part'][i - 1])}</span><br><small class="mute">${t('d21.fn' + i)}</small></li>`).join('')}</ol></div>
      ${v1 ? v1() : ''}`; };
  document.addEventListener('submit', e => { if (!e.target || e.target.id !== 'd21Form') return; e.preventDefault(); const f = e.target, d = d21();
    ['minor', 'build', 'edition', 'appInt', 'folder'].forEach(k => { d[k] = String(f.elements[k].value || '').trim().slice(0, 200); }); d.eula = f.elements.eula.checked;
    if (d.minor && !/^13(\.\d{1,3}){0,3}$/.test(d.minor)) { E.toast(t('d21.badMinor')); return; }
    S.settings.d2020 = d; E.Store.saveSettings(); E.log('2020 Design record updated: V' + (d.minor || '13') + (d.build ? ' build ' + d.build : '')); E.toast(t('va.saved')); E.render(); }, true);
  document.addEventListener('change', e => { const k = e.target && e.target.dataset && e.target.dataset.d21chk; if (!k) return; const d = d21(); d.checked = Object.assign({}, d.checked, { [k]: e.target.checked ? Date.now() : 0 }); S.settings.d2020 = d; E.Store.saveSettings(); E.log('2020 Design V13 capability "' + k + '" ' + (e.target.checked ? 'confirmed on ELKA\'s computer' : 'unconfirmed')); E.render(); });

  /* ---------- staff navigation: voice settings live under Settings ---------- */
  if (E.staffSG) { const g = E.staffSG.find(x => x[0] === 'settings'); if (g && !g[1].includes('voice')) g[1].push('voice'); }

  /* ---------- progress: device results decide the voice statuses, never the desktop simulation ---------- */
  const vc = (kind, lang, dev) => (S.settings.voiceChecks || []).some(c => c.kind === kind && c.ok && (!lang || c.lang === lang) && (!dev || c.device === dev));
  E.progDyn = Object.assign(E.progDyn || {}, {
    vipad: () => vc('tts', null, 'iPad') ? 'verified' : 'device', viphone: () => vc('tts', null, 'iPhone') ? 'verified' : 'device', vwin: () => vc('tts', null, 'Windows') ? 'verified' : 'device',
    vmic: () => vc('stt') ? 'verified' : 'device', var: () => vc('tts', 'ar') ? 'verified' : 'device', d21: () => { const c = d21().checked || {}; return Object.values(c).filter(Boolean).length ? 'partial' : 'blocked'; } });
  if (E.PROG3) {
    const at = E.PROG3.findIndex(r => r[0] === 0);
    E.PROG3.splice(at < 0 ? E.PROG3.length : at, 0,
      [11, [['vspeak', 'verified'], ['vipad', 'vipad'], ['viphone', 'viphone'], ['var', 'var'], ['vmodes', 'verified'], ['vorb', 'verified'], ['vcmd', 'verified'], ['vsales', 'verified'], ['vmic', 'vmic'], ['vkeys', 'verified'], ['vstream', 'partial'], ['vlocal', 'blocked'], ['vprivacy', 'verified'], ['vwin', 'vwin']]],
      [12, [['d21rec', 'verified'], ['d21docs', 'verified'], ['d21caps', 'd21'], ['d21spec', 'verified'], ['d21auto', 'blocked'], ['d21back', 'blocked']]]);
  }
})(window.ELKA);
