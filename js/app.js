/* ELKA AI — application core: state, storage, routing, customer-facing views. */
'use strict';
(function (E) {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = E.esc; E.$ = $; E.$$ = $$;
  const S = E.S = { lang: 'en', route: '', kiosk: false, session: E.uid('s'), chat: [], aiMode: 'guided', favs: [], compare: [], mcompare: [], cat: { q: '', cat: 'all', mat: 'all', sort: 'featured', fav: false }, mcat: 'all', staff: { authed: false, tab: 'setup' }, records: [], settings: null, undo: [], sel: null, k3: false, fur: null, furEdit: null, interior: false, stepK: 'consent', photos: [], analysis: null, logs: [] };
  const t = E.t = (k, v) => { const d = E.I18N || {}; let s = (d[S.lang] && d[S.lang][k] != null) ? d[S.lang][k] : (d.en && d.en[k] != null ? d.en[k] : k); if (v) s = String(s).replace(/\{(\w+)\}/g, (_, n) => v[n] != null ? v[n] : ''); return s; };
  const L = E.L = o => E.nm(o, S.lang);
  const money = E.m = n => E.money(n, S.lang);
  const CAP = E.CAP = {};
  E.views = E.views || {}; E.after = E.after || {}; E.ACT = E.ACT || {};
  const ACT = E.ACT;

  /* ---------- Icons (thin architectural line set) ---------- */
  const IC = E.IC = {
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    kitchen: '<path d="M3 20h18M4 20v-8h16v8M4 12v-2h16v2M9 12v8M15 12v8M7 4h10l-1 3H8z"/>',
    furniture: '<rect x="4" y="3" width="16" height="17" rx="1"/><path d="M12 3v17M10 12v1M14 12v1M5 20v1.5M19 20v1.5"/>',
    ai: '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
    materials: '<path d="M4 18 14 4l4 3L8 21z"/><path d="M4 18c-.5-2 0-4 1.5-5.5"/><circle cx="14.5" cy="7.5" r="1"/>',
    collection: '<rect x="3.5" y="3.5" width="7" height="7"/><rect x="13.5" y="3.5" width="7" height="7"/><rect x="3.5" y="13.5" width="7" height="7"/><rect x="13.5" y="13.5" width="7" height="7"/>',
    room: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/>',
    designs: '<path d="M5 3h9l5 5v13H5z"/><path d="M14 3v5h5M8 13h8M8 16.5h5"/>',
    quote: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 11h6M9 14h4"/>',
    designer: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4"/>',
    speaker: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    send: '<path d="M4 12 20 4l-6 16-3-7z"/>', undo: '<path d="M9 7 4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-3"/>',
    rotate: '<path d="M20 12a8 8 0 1 1-3-6.3"/><path d="M20 4v5h-5"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V4H4v12h4"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>', download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    share: '<path d="M4 20l1.3-4A8 8 0 1 1 8 19z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.5-1.5-2-1-1 .8a4 4 0 0 1-2.3-2.3l.8-1-1-2z"/>',
    left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', up: '<path d="M5 15l7-7 7 7"/>', down: '<path d="M5 9l7 7 7-7"/>',
    dup: '<rect x="8" y="8" width="12" height="12"/><rect x="4" y="4" width="12" height="12"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    check: '<path d="M5 12l5 5 9-10"/>', link: '<path d="M10 14l4-4M8 12l-2 2a3 3 0 0 0 4 4l2-2M16 12l2-2a3 3 0 0 0-4-4l-2 2"/>', stop: '<rect x="6" y="6" width="12" height="12"/>'
  };
  const ltr = E.ltr = s => `<span dir="ltr">${s}</span>`;
  const ic = E.ic = (k, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;

  /* ---------- Feedback: toast, modal, confirm ---------- */
  E.toast = msg => { const el = $('#toast'); if (!el) return; el.textContent = msg; el.classList.add('on'); clearTimeout(E._tt); E._tt = setTimeout(() => el.classList.remove('on'), 3000); };
  E.modal = (html, cls) => { const m = $('#modal'); m.innerHTML = `<div class="mdl-bg" data-act="mclose"></div><div class="mdl ${cls || ''}" role="dialog" aria-modal="true" tabindex="-1"><button class="mdl-x" data-act="mclose" aria-label="${t('close')}">×</button>${html}</div>`; m.hidden = false; const f = $('.mdl', m); f && f.focus(); };
  E.closeModal = () => { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; };
  E.confirm = (msg, yes, cb, danger) => { E._cb = cb; E.modal(`<h3 class="mdl-t">${esc(msg)}</h3><div class="row end"><button class="btn ghost" data-act="mclose">${t('cancel')}</button><button class="btn ${danger ? 'danger' : ''}" data-act="mconfirm">${esc(yes)}</button></div>`, 'small'); };
  ACT.mclose = () => E.closeModal();
  ACT.mconfirm = () => { const cb = E._cb; E._cb = null; E.closeModal(); cb && cb(); };
  E.copyText = async (txt) => { try { await navigator.clipboard.writeText(txt); E.toast(t('copied')); } catch (e) { E.modal(`<h3 class="mdl-t">${t('copy.manual')}</h3><textarea class="copybox" readonly rows="10">${esc(txt)}</textarea>`); } };

  /* ---------- Files out: downloads capability, else copy ---------- */
  E.saveFile = async (filename, data) => {
    if (CAP.dl) { try { await CAP.dl.save({ filename, data }); E.toast(t('dl.saved')); return; } catch (e) { const c = e && e.code; if (c === 'declined') return; if (c === 'rate_limited') { E.toast(t('dl.wait')); return; } } }
    const binary = data instanceof Blob;
    const content = binary ? data : new Blob([String(data)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(content);
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    E._copyData = binary ? '' : data;
    E.modal(`<h3 class="mdl-t">${esc(filename)}</h3>
      ${binary ? '' : `<textarea class="copybox" readonly rows="12">${esc(String(data).slice(0, 60000))}</textarea>`}
      <div class="row wrap end"><a class="btn" href="${url}" download="${esc(filename)}">${ic('download')}${t('r9.save')}</a>
      ${binary ? '' : `<button class="btn ghost" data-act="copydata">${ic('copy')}${t('copy')}</button>`}</div>`);
  };
  ACT.copydata = () => E.copyText(String(E._copyData || ''));

  /* ---------- Settings and storage ---------- */
  const SETTINGS0 = () => ({ company: { name: 'ELKA', tagline: 'Imagine. Design. Live.', phone: '', whatsapp: '', email: '', address: 'Amman, Jordan', website: '', instagram: '@elka.woodworks', terms: '', logo: '' }, rules: null, products: null, mats: null, matImg: {}, kioskTimeout: 90, logs: [] });
  E.applySettings = s => {
    const d = SETTINGS0(); S.settings = Object.assign(d, s || {}); S.settings.company = Object.assign(SETTINGS0().company, (s && s.company) || {}); S.settings.matImg = S.settings.matImg || {}; S.settings.logs = S.settings.logs || [];
    const r = S.settings.rules; E.cfg.rules = r ? Object.assign(E.clone(E.RULES_DEFAULT), r, { f: Object.assign(E.clone(E.RULES_DEFAULT.f), r.f || {}) }) : E.clone(E.RULES_DEFAULT);
    E.cfg.products = Array.isArray(S.settings.products) && S.settings.products.length ? S.settings.products : E.clone(E.PRODUCTS_DEFAULT);
    E.cfg.mats = Array.isArray(S.settings.mats) && S.settings.mats.length ? S.settings.mats : E.clone(E.MATERIALS);
  };
  const Store = E.Store = {
    mode: 'memory', col: null, loaded: false,
    loadLocal() { try { const r = JSON.parse(localStorage.getItem('elka.records') || '[]'); if (Array.isArray(r)) S.records = r; const s = JSON.parse(localStorage.getItem('elka.settings') || 'null'); if (s) E.applySettings(s); Store.mode = 'local'; } catch (e) { Store.mode = 'memory'; } },
    api(path, opt) { return fetch((E.ENV.api || '/api') + path, Object.assign({ credentials: 'same-origin', headers: { 'Content-Type': 'application/json' } }, opt || {})).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || ('HTTP ' + r.status)); e.status = r.status; throw e; } return j; }); },
    async srvLoad() { try { const st = await this.api('/settings'); if (st && st.data) E.applySettings(st.data); const rs = await this.api('/records' + (S.staff.authed ? '' : '?session=' + encodeURIComponent(S.session))); S.records = rs.records || []; this.loaded = true; refreshData(); } catch (e) { E.toast(t('store.fail')); } },
    async init() {
      if (E.ENV?.storage === 'browser') { this.loadLocal(); return; }
      if (E.ENV && E.ENV.mode === 'local') { this.mode = 'server'; await this.srvLoad(); return; }
      const c = window.claude; if (!c || !c.use) { this.loadLocal(); return; }
      let db = null, user = null;
      try { [db, user] = await Promise.all([c.use('db'), c.use('user')]); } catch (e) { db = null; }
      if (!db || !user) { this.loadLocal(); refreshData(); return; }
      try {
        const id = await user.id(); this.col = db.collection('data/users/' + id); this.mode = 'db';
        const tm = setTimeout(() => { if (!Store.loaded) E.toast(t('store.slow')); }, 10000);
        this.col.onSnapshot(snap => {
          clearTimeout(tm); Store.loaded = true; const recs = []; let st = null;
          (snap.docs || []).forEach(d => { const v = d.data ? d.data() : d; if (!v) return; if (v.kind === 'settings') st = v; else recs.push(E.clone(v)); });
          S.records = recs; if (st) E.applySettings(E.clone(st)); refreshData();
        }, () => { clearTimeout(tm); Store.mode = 'local'; Store.loadLocal(); refreshData(); });
      } catch (e) { this.loadLocal(); refreshData(); }
    },
    put(rec) { rec.updated = Date.now(); const i = S.records.findIndex(r => r.id === rec.id); if (i >= 0) S.records[i] = rec; else S.records.push(rec); this.persist(rec); },
    persist(rec) { if (this.mode === 'server') { this.api('/records/' + encodeURIComponent(rec.id), { method: 'PUT', body: JSON.stringify(rec) }).catch(() => E.toast(t('store.fail'))); return; } if (this.mode === 'db' && this.col) { this.col.doc(rec.id).set(JSON.parse(JSON.stringify(rec))).catch(() => E.toast(t('store.fail'))); } else this.local(); },
    del(id) { S.records = S.records.filter(r => r.id !== id); if (this.mode === 'server') { this.api('/records/' + encodeURIComponent(id) + '?session=' + encodeURIComponent(S.session), { method: 'DELETE' }).catch(() => E.toast(t('store.fail'))); return; } if (this.mode === 'db' && this.col) this.col.doc(id).delete().catch(() => E.toast(t('store.fail'))); else this.local(); },
    saveSettings() { if (this.mode === 'server') { if (S.staff.authed) this.api('/settings', { method: 'PUT', body: JSON.stringify({ data: S.settings }) }).catch(e => E.toast(t(e.status === 401 ? 'sf.needLogin' : 'store.fail'))); return; } const s = Object.assign({}, S.settings, { id: 'settings', kind: 'settings', updated: Date.now() }); if (this.mode === 'db' && this.col) this.col.doc('settings').set(JSON.parse(JSON.stringify(s))).catch(() => E.toast(t('store.fail'))); else this.local(); },
    local() { try { localStorage.setItem('elka.records', JSON.stringify(S.records)); localStorage.setItem('elka.settings', JSON.stringify(S.settings)); } catch (e) { /* storage unavailable: session only */ } }
  };
  function refreshData() { if (['designs', 'staff', 'quote'].includes(S.route) && !isTyping()) E.render(); else renderTop(); }
  const isTyping = () => { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName); };
  E.log = (msg, lvl) => { const l = { at: Date.now(), msg, lvl: lvl || 'info' }; S.logs.unshift(l); S.logs = S.logs.slice(0, 200); };

  /* ---------- Project model ---------- */
  E.newProject = () => {
    const p = { id: E.uid('P'), ref: 'ELKA-' + Math.random().toString(36).slice(2, 7).toUpperCase(), created: Date.now(), session: S.session,
      customer: { name: '', phone: '', email: '', consent: false, contact: false }, type: 'kitchen',
      room: { L: 400, W: 500, H: 270, doors: [{ wall: 'S', pos: 60, w: 90 }], windows: [{ wall: 'N', pos: 140, w: 120 }], plumbing: 'N', electrical: '' },
      layout: 'L', style: '', colours: [], cabMat: 'm-walnut', colour: '', counterMat: 'm-quartz', handle: 'h-profile',
      appliances: { fridge: true, hob: true, oven: true, hood: true, dw: true, micro: false, wine: false }, supplyAppliances: false,
      storage: 'medium', extraTall: 0, budget: null, timeline: '', notes: '', modules: [], furniture: [], extras: [], answered: {}, skipped: [], discountPct: 0, manual: false,
      schema: 3, hidden: {}, lighting: {}, coffee: false, islandOn: false, asked: {}, history: [], draft: true };
    p.modules = []; return p;
  };
  E.regen = (why) => { const p = S.project; if (p.manual && why !== 'force') { const out = p.modules.some(m => { const f = E.fp(m); return f.x < 0 || f.y < 0 || f.x + f.w > p.room.L + 1 || f.y + f.h > p.room.W + 1; }); if (!out) { E.toast(t('k.manualKept')); return; } } pushUndo(); p.modules = E.generateLayout(p); p.manual = false; S.sel = null; };
  const kitchenFields=['room','layout','style','cabMat','colour','counterMat','handle','storage','extraTall','budget','appliances','supplyAppliances','hidden','lighting','coffee','islandOn','answered','req','locks','draft'];
  E.kitchenHistorySnapshot=(p=S.project,full=false)=>JSON.stringify({v:2,id:p.id,modules:p.modules,manual:!!p.manual,...(full?{fields:Object.fromEntries(kitchenFields.filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]]))}: {})});
  E.kitchenHistoryRestore=(raw,p=S.project)=>{
    let value;try{value=JSON.parse(raw);}catch{return false;}
    if(Array.isArray(value)){p.modules=value;p.manual=true;return true;} // old geometry-only saved entries
    if(value?.v!==2||value.id!==p.id||!Array.isArray(value.modules)||typeof value.manual!=='boolean')return false;
    if(value.fields&&(!value.fields.room||!Number.isFinite(value.fields.room.L)||!Number.isFinite(value.fields.room.W)))return false;
    if(value.fields)for(const k of kitchenFields){if(Object.hasOwn(value.fields,k))p[k]=value.fields[k];else delete p[k];}
    p.modules=value.modules;p.manual=value.manual;return true;
  };
  const pushUndo = E.pushUndo = (before) => { if(S._historyBatch)return;S.undo.push(typeof before==='string'?before:E.kitchenHistorySnapshot()); if (S.undo.length > 40) S.undo.shift(); S.redo = [];document.querySelectorAll('[data-act=kundo]').forEach(b=>b.disabled=false);document.querySelectorAll('[data-act=kredo]').forEach(b=>b.disabled=true); };
  E.historyKitchenEdit=fn=>{const p=S.project;if(!['kitchen','full'].includes(p.type))return fn();const id=p.id,before=E.kitchenHistorySnapshot(p,true);S._historyBatch=(S._historyBatch||0)+1;try{return fn();}finally{S._historyBatch--;if(!S._historyBatch&&S.project.id===id&&before!==E.kitchenHistorySnapshot(S.project,true))pushUndo(before);}};

  const isKitchen = p => p.type === 'kitchen' || p.type === 'full';
  E.hasDesign = p => (p.modules && p.modules.length && isKitchen(p)) || (p.furniture || []).length || (p.extras || []).length;
  E.quoteOf = p => E.buildQuote(isKitchen(p) ? p : Object.assign({}, p, { modules: [] }));
  const custName = p => (p.customer.consent && p.customer.name) ? p.customer.name : t('anon');
  E.projectText = (p, withQuote) => {
    const q = E.quoteOf(p), lines = [t('wa.head', { ref: p.ref }), t('wa.type') + ': ' + t('pt.' + p.type)];
    if (isKitchen(p)) lines.push(t('wa.room') + ': ' + (p.room.L / 100).toFixed(2) + ' × ' + (p.room.W / 100).toFixed(2) + ' m, ' + t('lay.' + p.layout));
    if (p.style) lines.push(t('wa.style') + ': ' + t('st.' + p.style));
    lines.push(t('wa.finish') + ': ' + L(E.mat(p.cabMat).name) + (isKitchen(p) && E.mat(p.counterMat) ? ' / ' + L(E.mat(p.counterMat).name) : ''));
    (p.furniture || []).forEach(f => lines.push('• ' + L(E.FNAME[f.cat]) + ' ' + f.w + '×' + f.h + '×' + f.d + ' cm'));
    if (p.budget) lines.push(t('wa.budget') + ': ' + money(p.budget));
    if (withQuote !== false && !q.empty) lines.push(t('wa.estimate') + ': ' + money(q.total) + ' (' + t('demoEst') + ')');
    lines.push(t('wa.foot'));
    return lines.join('\n');
  };
  E.waLink = (text, toCompany) => { const n = (S.settings.company.whatsapp || '').replace(/[^\d]/g, ''); if (toCompany && !n) return ''; return 'https://wa.me/' + (toCompany ? n : '') + '?text=' + encodeURIComponent(text); };
  E.snapshotProject = () => E.clone(S.project);
  // A project switch invalidates pending and in-flight work, even when reopening
  // an identical saved snapshot. Never carry an undo or voice turn across projects.
  E.resetAIProjectContext = () => {
    S.aiContextEpoch=(S.aiContextEpoch||0)+1;S.libPlacement=null;
    const p=S.aiPending,m=p&&S.chat.find(x=>x.id===p.msgId);
    if(m?.confirm)m.confirm.done='superseded';
    S.aiPending=null;
    if(E.AIUndo){E.AIUndo.stack=[];E.AIUndo.redo=[];}
    E._ai13u=null; E._card=null; E._products=null;
    if(E._cardP)for(const id of Object.keys(E._cardP))delete E._cardP[id];
    if(E.Talk){E.Talk.suppress=false;E.Talk.auto=false;E.Talk.stoppedByUser=true;E.Talk.interrupted=false;}
    if(S.vx)S.vx.loop=false;
    if(E.Voice){E.Voice.setMode?.('text');E.Voice.stopListening?.(true);E.Voice.stopSpeaking?.();E.Voice.lastSpoken=null;E.Voice.fs=null;E.Voice.spokenIds?.clear();}
  };
  E.persistAIChat = () => S.chat.filter(m=>!m.pending&&!m.greet&&['assistant','user'].includes(m.role))
    .map(({id,role,text,src,confirm})=>({id,role,text:confirm&&confirm.done!=='applied'
      ? text+'\n'+t('ai13.done.'+(confirm.done||'superseded')) : text,src}));
  E.saveDesign = (silent) => {
    const p = S.project, q = E.quoteOf(p);
    const rec = { id: 'd-' + p.id, kind: 'design', status: 'saved', session: S.session, created: p.created, customerName: custName(p), phone: p.customer.contact ? p.customer.phone : '', type: p.type, style: p.style, cabMat: p.cabMat, budget: p.budget, total: q.total, project: E.snapshotProject() };
    if (!S.kiosk) {
      rec.dialogue = E.persistAIChat();
      rec.editor = E.clone({fur:S.fur,furEdit:S.furEdit,undo:S.undo,redo:S.redo,w12s:S.w12s});
    }
    Store.put(rec); if (!silent) E.toast(t('saved.design')); return rec;
  };
  E.nextQuoteNo = () => { const y = new Date().getFullYear(); const n = S.records.filter(r => r.kind === 'quote' && !r.demo).length + 1; return 'Q-' + y + '-' + String(n).padStart(4, '0'); };

  /* ---------- Shared pieces ---------- */
  E.logoHTML = (big) => { const lg = S.settings.company.logo; if (lg && /^data:image\//.test(lg)) return `<img class="logo-img${big ? ' big' : ''}" src="${esc(lg)}" alt="${esc(S.settings.company.name)}">`; return `<span class="logo-word${big ? ' big' : ''}"><span class="lw">ELKA</span><span class="la">AI</span></span>`; };
  const chip = (label, act, data, on, extra) => `<button type="button" class="chip${on ? ' on' : ''}" data-act="${act}" ${Object.entries(data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} aria-pressed="${on ? 'true' : 'false'}" ${extra || ''}>${label}</button>`;
  E.chip = chip;
  const swBtn = (m, act, data, on, col) => `<button type="button" class="sw${on ? ' on' : ''}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} aria-pressed="${on}" title="${esc(L(m.name))}"><span class="sw-i" style="${E.swatchStyle(m.id, col)}"></span><span class="sw-l">${esc(L(m.name))}</span></button>`;
  E.swBtn = swBtn;
  const WALLS = ['N', 'E', 'S', 'W'];
  E.openingsEditor = (kind, p) => {
    const list = p.room[kind] || [];
    return `<div class="ops">${list.map((o, i) => `<div class="op-row">
      <label><span>${t('op.wall')}</span><select data-op="${kind}" data-i="${i}" data-f="wall">${WALLS.map(w => `<option value="${w}"${o.wall === w ? ' selected' : ''}>${t('wall.' + w)}</option>`).join('')}</select></label>
      <label><span>${t('op.pos')}</span><input type="number" inputmode="numeric" min="0" step="5" value="${o.pos}" data-op="${kind}" data-i="${i}" data-f="pos"></label>
      <label><span>${t('op.width')}</span><input type="number" inputmode="numeric" min="40" step="5" value="${o.w}" data-op="${kind}" data-i="${i}" data-f="w"></label>
      <button type="button" class="ib" data-act="op-del" data-kind="${kind}" data-i="${i}" aria-label="${t('remove')}">${ic('trash')}</button></div>`).join('')}
      ${list.length < 3 ? `<button type="button" class="btn quiet sm" data-act="op-add" data-kind="${kind}">${ic('plus')}${t(kind === 'doors' ? 'op.addDoor' : 'op.addWin')}</button>` : ''}</div>`;
  };
  E.vmsg = x => { const v = Object.assign({}, x.v || {}); Object.keys(v).forEach(k => { if (Array.isArray(v[k])) v[k] = t('mod.' + v[k][0]) + ' ' + v[k][1] + ' cm'; }); if (x.v && x.v.d != null) v.d = money(x.v.d); if (x.v && x.v.what) v.what = t('mod.' + x.v.what); return t(x.k, v); };
  E.estimateTag = () => `<span class="tag demo">${t(E.isOfficial && E.isOfficial('prices') ? 'prelimEst' : 'demoEst')}</span>`;

  /* ---------- Top bar & routing ---------- */
  const NAV = ['consult', 'ai', 'kitchen', 'furniture', 'options', 'materials', 'collection', 'designs', 'quote'];
  function renderTop() {
    const h = $('#top'); if (!h) return;
    h.innerHTML = `<div class="top-in"><a class="brand" href="#welcome" id="brand" aria-label="ELKA AI">${E.logoHTML()}</a>
      <nav class="nav scroll" aria-label="${t('nav.label')}">${NAV.map(r => `<a href="#${r}" class="${S.route === r ? 'on' : ''}">${t('nav.' + r)}</a>`).join('')}</nav>
      <div class="top-tools"><button class="lang" data-act="lang" lang="${S.lang === 'en' ? 'ar' : 'en'}">${S.lang === 'en' ? 'العربية' : 'English'}</button>
      ${S.kiosk ? `<button class="btn sm" data-act="assist">${t('k.assist')}</button>` : `<a class="staff-l${S.route === 'staff' ? ' on' : ''}" href="#staff">${ic('lock')}<span>${t('nav.staff')}</span></a><claude-share></claude-share>`}</div></div>`;
    const rb = $('#ribbon'); if (rb) rb.innerHTML = `<span>${t(E.isOfficial && E.isOfficial('prices') && E.isOfficial('catalogue') ? 'ribbon.official' : 'ribbon')}</span><span class="rb-st">${t('ribbon.2020')}</span>`;
  }
  E.renderTop0 = renderTop;
  E.inStudio = () => ['kitchen', 'studio', 'ai'].includes(S.route);
  const ROUTES = E.ROUTES = ['studio', 'welcome', 'consult', 'ai', 'kitchen', 'furniture', 'options', 'materials', 'collection', 'room', 'designs', 'quote', 'designer', 'staff', 'demo'];
  E.go = r => { if (location.hash.slice(1) !== r) location.hash = r; else E.render(); };
  E.render = () => {
    const r = location.hash.slice(1), nr = ROUTES.includes(r) ? r : 'welcome', changed = nr !== S.route; if (S.demo && nr !== 'demo' && E.Demo) E.Demo.stop(); S.route = nr;
    (E.renderTop || renderTop)(); const v = $('#view'); let html = '';
    try { html = E.views[nr](); } catch (e) { console.error(e); html = `<section class="band"><h2>${t('err.view')}</h2><p class="mute">${esc(e.message)}</p></section>`; }
    v.innerHTML = html; v.dataset.route = nr;
    try { (E.after[nr] || (() => { }))(); } catch (e) { console.error(e); }
    if (changed) window.scrollTo(0, 0);
  };
  E.setLang = l => { S.lang = l === 'ar' ? 'ar' : 'en'; document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; try { localStorage.setItem('elka.lang', S.lang); } catch (e) { } E.render(); };
  ACT.lang = () => E.setLang(S.lang === 'en' ? 'ar' : 'en');
  ACT.go = el => E.go(el.dataset.r);

  /* ================= WELCOME ================= */
  const heroSVG = () => `<svg class="hero-svg" viewBox="0 0 1200 620" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--h-sky1)"/><stop offset="1" stop-color="var(--h-sky2)"/></linearGradient>
    <linearGradient id="hw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--h-wall2)"/><stop offset=".62" stop-color="var(--h-wall)"/><stop offset="1" stop-color="var(--h-wall2)"/></linearGradient>
    <pattern id="hg" width="16" height="420" patternUnits="userSpaceOnUse"><rect width="16" height="420" fill="var(--wal)"/><path d="M3 0c1 140-1 280 0 420M9 0c-1 120 2 300 0 420M13 0v420" stroke="var(--wal-d)" stroke-opacity=".35" fill="none"/></pattern>
    <pattern id="hf" width="18" height="200" patternUnits="userSpaceOnUse"><rect width="18" height="200" fill="var(--wal)"/><rect x="13" width="5" height="200" fill="var(--wal-d)" opacity=".5"/><rect width="3" height="200" fill="#fff" opacity=".07"/></pattern>
    <radialGradient id="hgl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="var(--h-glow)" stop-opacity=".85"/><stop offset="1" stop-color="var(--h-glow)" stop-opacity="0"/></radialGradient>
    <linearGradient id="hc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--stone-hi)"/><stop offset="1" stop-color="var(--stone-c)"/></linearGradient></defs>
    <rect width="1200" height="620" fill="url(#hw)"/>
    <ellipse cx="780" cy="230" rx="230" ry="190" fill="url(#hgl)" opacity=".55"/>
    <path d="M680 336V176a100 100 0 0 1 200 0v160z" fill="url(#hs)"/>
    <path d="M680 336V176a100 100 0 0 1 200 0v160zM780 76v260M680 236h200" fill="none" stroke="var(--h-frame)" stroke-width="7"/>
    <rect x="672" y="336" width="216" height="10" fill="var(--h-frame)"/>
    <rect x="486" y="262" width="150" height="8" fill="var(--wal)"/><rect x="500" y="222" width="22" height="40" rx="9" fill="var(--h-vase1)"/><rect x="530" y="234" width="34" height="28" rx="5" fill="var(--h-vase2)"/><circle cx="596" cy="248" r="14" fill="var(--h-vase1)"/>
    <rect x="944" y="112" width="256" height="408" fill="url(#hg)"/><path d="M1072 112v408M944 312h256" stroke="var(--wal-d)" stroke-width="3"/>
    <rect x="1058" y="330" width="5" height="78" rx="2" fill="var(--champ)"/><rect x="1081" y="330" width="5" height="78" rx="2" fill="var(--champ)"/>
    <rect x="470" y="400" width="474" height="110" fill="url(#hg)"/><path d="M470 437h474M470 473h474M588 400v110M706 400v110M826 400v110" stroke="var(--wal-d)" stroke-width="2.5"/>
    <rect x="462" y="386" width="482" height="15" fill="url(#hc)"/><rect x="470" y="510" width="474" height="10" fill="var(--plinth)"/>
    <path d="M742 386v-42q0-16 16-16h18v10" stroke="var(--champ)" stroke-width="5" fill="none"/>
    <rect y="520" width="1200" height="100" fill="var(--h-floor)"/><path d="M0 520h1200" stroke="var(--wal-d)" stroke-opacity=".25"/>
    <ellipse cx="650" cy="607" rx="330" ry="11" fill="#000" opacity=".2"/>
    <rect x="362" y="452" width="556" height="152" fill="url(#hf)"/><rect x="346" y="432" width="588" height="22" fill="url(#hc)"/><rect x="346" y="454" width="588" height="3" fill="#000" opacity=".14"/>
    <g fill="var(--h-cord)"><rect x="539" width="2" height="236"/><rect x="659" width="2" height="236"/><rect x="779" width="2" height="236"/></g>
    <g fill="var(--champ)"><path d="M512 264a28 28 0 0 1 56 0z"/><path d="M632 264a28 28 0 0 1 56 0z"/><path d="M752 264a28 28 0 0 1 56 0z"/></g>
    <g fill="url(#hgl)" opacity="var(--h-lamp)"><ellipse cx="540" cy="300" rx="70" ry="44"/><ellipse cx="660" cy="300" rx="70" ry="44"/><ellipse cx="780" cy="300" rx="70" ry="44"/></g>
  </svg>`;
  E.heroSVG = heroSVG;
  const OPTS = [['kitchen', 'kitchen'], ['furniture', 'furniture'], ['ai', 'ai'], ['materials', 'materials'], ['collection', 'collection'], ['room', 'room'], ['designs', 'designs'], ['quote', 'quote'], ['designer', 'designer']];
  E.views.welcome = () => `
    <section class="hero"><div class="hero-art">${heroSVG()}</div>
      <div class="hero-txt"><h1>${t('w.title')}</h1><p class="lead">${t('w.lead')}</p><p class="tagline" dir="auto">${S.settings.company.tagline && S.settings.company.tagline !== 'Imagine. Design. Live.' ? esc(S.settings.company.tagline) : t('w.tag')}</p>
      <div class="row wrap"><a class="btn big" href="#consult">${t('w.start')}</a><a class="btn ghost big" href="#ai">${t('w.talk')}</a></div><a class="link demo-link" href="#demo">${t('w.demo')}</a></div>
      <small class="art-note">${t('w.artnote')}</small></section>
    <section class="band opts-band"><h2 class="sec-t">${t('w.how')}</h2>
      <div class="opt-grid">${OPTS.map(([k, r]) => `<a class="opt" href="#${r}"><span class="opt-ic">${ic(k)}</span><span class="opt-t">${t('opt.' + k)}</span><span class="opt-d">${t('opt.' + k + '.d')}</span></a>`).join('')}</div></section>
    <section class="band route-band"><h2 class="sec-t">${t('w.flow')}</h2>
      <ol class="route">${[1, 2, 3, 4, 5].map(i => `<li><b>${t('flow.' + i)}</b><span>${t('flow.' + i + '.d')}</span></li>`).join('')}</ol></section>
    ${footer()}`;
  function footer() { const c = S.settings.company; return `<footer class="foot band"><div>${E.logoHTML()}<p>${esc(c.tagline)}</p></div><div class="foot-c">${c.address ? `<span>${esc(c.address)}</span>` : ''}${c.phone ? `<span>${esc(c.phone)}</span>` : ''}${c.email ? `<span>${esc(c.email)}</span>` : ''}${c.instagram ? `<span>${esc(c.instagram)}</span>` : ''}${!c.phone && !c.email ? `<span class="mute">${t('foot.noContact')}</span>` : ''}</div><p class="foot-n">${t('foot.proto')}</p></footer>`; }
  E.footer = footer;

  /* ================= CONSULTATION ================= */
  const STEPS = [
    { k: 'consent' }, { k: 'name', opt: 1, when: p => p.customer.consent }, { k: 'contact', opt: 1, when: p => p.customer.consent },
    { k: 'type' }, { k: 'dims' }, { k: 'ceiling', opt: 1 }, { k: 'doors' }, { k: 'windows', opt: 1 },
    { k: 'plumbing', opt: 1, when: isKitchen }, { k: 'electrical', opt: 1, when: isKitchen }, { k: 'style' }, { k: 'colours', opt: 1 },
    { k: 'materials' }, { k: 'appliances', opt: 1, when: isKitchen }, { k: 'storage' }, { k: 'budget', opt: 1 }, { k: 'timeline', opt: 1 }, { k: 'photos', opt: 1 }, { k: 'brief' }
  ];
  const steps = () => STEPS.filter(s => !s.when || s.when(S.project));
  const PTYPES = ['kitchen', 'wardrobe', 'tv', 'living', 'dining', 'bedroom', 'office', 'full'];
  const STYLES = ['modern', 'contemporary', 'classic', 'minimal', 'industrial', 'scandi', 'luxury'];
  const PCOLS = [['walnut', '#5a3823'], ['oak', '#b48a5c'], ['ivory', '#efe7d8'], ['cream', '#dccfb8'], ['taupe', '#9a8a77'], ['olive', '#4f5544'], ['charcoal', '#2d2b28'], ['white', '#f5f3ef']];
  const TIMES = ['asap', 'm1', 'm3', 'm6', 'exploring'];
  const BUDGETS = [[3000, 'b1'], [6000, 'b2'], [10000, 'b3'], [15000, 'b4'], [22000, 'b5']];
  E.DESIGN_STYLES = Object.freeze(STYLES.slice()); E.PTYPES = PTYPES;
  const miniPlan = p => `<div class="qplan" id="qplan">${E.planSVG(Object.assign({}, p, { modules: [] }), { px: 340, label: t('k.plan') })}</div>`;
  function stepHTML(st) {
    const p = S.project, k = st.k; let b = '';
    if (k === 'consent') b = `<div class="note">${t('q.consent.txt')}</div><div class="row wrap"><button class="btn" data-act="qconsent" data-v="1">${t('q.consent.yes')}</button><button class="btn ghost" data-act="qconsent" data-v="0">${t('q.consent.no')}</button></div>`;
    if (k === 'name') b = `<label class="fld"><span>${t('q.name.l')}</span><input id="q-name" autocomplete="name" maxlength="80" value="${esc(p.customer.name)}"></label>`;
    if (k === 'contact') b = `<div class="grid2"><label class="fld"><span>${t('q.phone')}</span><input id="q-phone" type="tel" inputmode="tel" maxlength="24" value="${esc(p.customer.phone)}" placeholder="+962 7X XXX XXXX"></label><label class="fld"><span>${t('q.email')}</span><input id="q-email" type="email" maxlength="120" value="${esc(p.customer.email)}"></label></div><label class="check"><input type="checkbox" id="q-cok"${p.customer.contact ? ' checked' : ''}><span>${t('q.contactok')}</span></label>`;
    if (k === 'type') b = `<div class="chips">${PTYPES.map(v => chip(t('pt.' + v), 'qpick', { f: 'type', v }, p.type === v)).join('')}</div>`;
    if (k === 'dims') b = `<div class="grid2"><label class="fld"><span>${t('q.L')}</span><input id="q-L" type="number" inputmode="decimal" step="0.05" min="1.2" max="15" value="${(p.room.L / 100).toFixed(2)}"></label><label class="fld"><span>${t('q.W')}</span><input id="q-W" type="number" inputmode="decimal" step="0.05" min="1.2" max="15" value="${(p.room.W / 100).toFixed(2)}"></label></div>${miniPlan(p)}`;
    if (k === 'ceiling') b = `<label class="fld narrow"><span>${t('q.H')}</span><input id="q-H" type="number" inputmode="numeric" step="5" min="200" max="450" value="${p.room.H}"></label><div class="chips">${[240, 260, 270, 300].map(v => chip(v + ' cm', 'qset', { f: 'H', v }, p.room.H === v)).join('')}</div>`;
    if (k === 'doors' || k === 'windows') b = `${E.openingsEditor(k, p)}${miniPlan(p)}`;
    if (k === 'plumbing') b = `<div class="chips">${['N', 'E', 'S', 'W', 'unknown'].map(v => chip(t(v === 'unknown' ? 'notSure' : 'wall.' + v), 'qpick', { f: 'plumbing', v }, p.room.plumbing === v)).join('')}</div>${miniPlan(p)}`;
    if (k === 'electrical') b = `<div class="chips col">${['ok', 'move', 'unknown'].map(v => chip(t('el.' + v), 'qpick', { f: 'electrical', v }, p.room.electrical === v)).join('')}</div>`;
    if (k === 'style') b = `<div class="chips">${STYLES.map(v => chip(t('st.' + v), 'qpick', { f: 'style', v }, p.style === v)).join('')}</div><p class="help">${p.style ? t('st.' + p.style + '.d') : ''}</p>`;
    if (k === 'colours') b = `<div class="chips">${PCOLS.map(([v, hx]) => chip(`<i class="dot" style="background:${hx}"></i>${t('col.' + v)}`, 'qmulti', { f: 'colours', v }, p.colours.includes(v))).join('')}</div>`;
    if (k === 'materials') b = matPicker(p);
    if (k === 'appliances') b = `<div class="chips">${E.APPLIANCES.map(a => chip(L(a.name), 'qappl', { v: a.id }, !!p.appliances[a.id])).join('')}</div>`;
    if (k === 'storage') b = `<div class="chips col">${['low', 'medium', 'high'].map(v => chip(`<b>${t('sto.' + v)}</b><small>${t('sto.' + v + '.d')}</small>`, 'qpick', { f: 'storage', v }, p.storage === v)).join('')}</div>`;
    if (k === 'budget') b = `<label class="fld narrow"><span>${t('q.budget.l')}</span><input id="q-budget" type="number" inputmode="numeric" min="0" step="250" value="${p.budget || ''}" placeholder="6000"></label><div class="chips">${BUDGETS.map(([v, kk]) => chip(t('bud.' + kk), 'qbud', { v }, p.budget === v)).join('')}</div>`;
    if (k === 'timeline') b = `<div class="chips">${TIMES.map(v => chip(t('tl.' + v), 'qpick', { f: 'timeline', v }, p.timeline === v)).join('')}</div>`;
    if (k === 'photos') b = `<label class="drop"><input type="file" accept="image/*" multiple data-upload="photos"><span>${ic('room')}${t('q.photos.btn')}</span></label>${photoGrid()}<p class="help">${t('q.photos.note')}</p>`;
    return `<h2 class="q">${t('q.' + k)}</h2><p class="help">${t('q.' + k + '.h')}</p>${b}`;
  }
  const matPicker = (p) => {
    const cabs = E.cfg.mats.filter(m => m.use.includes('cab')), tops = E.cfg.mats.filter(m => m.use.includes('top')), cm = E.mat(p.cabMat);
    return `<h3 class="sub">${t('k.fronts')}</h3><div class="sws">${cabs.map(m => swBtn(m, 'setmat', { f: 'cabMat', v: m.id }, p.cabMat === m.id, m.paint ? p.colour : '')).join('')}</div>
      ${cm && cm.paint ? `<div class="chips tight">${E.COLOURS.map(c => chip(`<i class="dot" style="background:${c.hex}"></i>${L(c.name)}`, 'setmat', { f: 'colour', v: c.id }, p.colour === c.id)).join('')}</div>` : ''}
      ${isKitchen(p) ? `<h3 class="sub">${t('k.tops')}</h3><div class="sws">${tops.map(m => swBtn(m, 'setmat', { f: 'counterMat', v: m.id }, p.counterMat === m.id)).join('')}</div>` : ''}
      <h3 class="sub">${t('k.handles')}</h3><div class="chips tight">${E.HANDLES.map(h => chip(L(h.name), 'setmat', { f: 'handle', v: h.id }, p.handle === h.id)).join('')}</div>`;
  };
  E.matPicker = matPicker;
  const photoGrid = () => S.photos.length ? `<div class="thumbs">${S.photos.map(ph => `<figure><img src="${esc(ph.url)}" alt=""><figcaption>${esc(ph.name)}</figcaption><button class="ib" data-act="photo-del" data-id="${ph.id}" aria-label="${t('remove')}">${ic('trash')}</button></figure>`).join('')}</div>` : '';
  E.photoGrid = photoGrid;
  function summaryRows(p) {
    const A = p.answered, v = (k, val) => A[k] ? val : (p.skipped.includes(k) ? `<em class="skip">${t('skipped')}</em>` : `<em class="mute">${t('notYet')}</em>`);
    const rows = [
      ['consent', t('s.customer'), p.customer.consent ? esc(p.customer.name || t('anon')) : (A.consent ? t('anon') : `<em class="mute">${t('notYet')}</em>`)],
      ['contact', t('s.contact'), v('contact', esc([p.customer.phone, p.customer.email].filter(Boolean).join(' · ') || '—'))],
      ['type', t('s.type'), v('type', t('pt.' + p.type))],
      ['dims', t('s.room'), ltr((p.room.L / 100).toFixed(2) + ' × ' + (p.room.W / 100).toFixed(2) + ' m') + (A.dims ? '' : ` <em class="mute">(${t('default')})</em>`)],
      ['ceiling', t('s.ceiling'), v('ceiling', ltr(p.room.H + ' cm'))],
      ['doors', t('s.doors'), v('doors', p.room.doors.map(o => t('wall.' + o.wall)).join(', ') || '—')],
      ['windows', t('s.windows'), v('windows', p.room.windows.map(o => t('wall.' + o.wall)).join(', ') || t('none'))],
      ['plumbing', t('s.plumbing'), v('plumbing', p.room.plumbing === 'unknown' ? t('notSure') : t('wall.' + p.room.plumbing))],
      ['electrical', t('s.electrical'), v('electrical', p.room.electrical ? t('el.' + p.room.electrical) : '—')],
      ['style', t('s.style'), v('style', p.style ? t('st.' + p.style) : '—')],
      ['colours', t('s.colours'), v('colours', p.colours.map(c => t('col.' + c)).join(', ') || '—')],
      ['materials', t('s.materials'), v('materials', esc(L(E.mat(p.cabMat).name)) + (isKitchen(p) && E.mat(p.counterMat) ? ' / ' + esc(L(E.mat(p.counterMat).name)) : ''))],
      ['appliances', t('s.appliances'), v('appliances', E.APPLIANCES.filter(a => p.appliances[a.id]).map(a => L(a.name)).join(', ') || '—')],
      ['storage', t('s.storage'), v('storage', t('sto.' + p.storage))],
      ['budget', t('s.budget'), v('budget', p.budget ? money(p.budget) : '—')],
      ['timeline', t('s.timeline'), v('timeline', p.timeline ? t('tl.' + p.timeline) : '—')],
      ['photos', t('s.photos'), v('photos', String(S.photos.length))]
    ];
    const act = steps().map(s => s.k); return rows.filter(r => act.includes(r[0]) || r[0] === 'consent' || r[0] === 'dims');
  }
  E.summaryHTML = (p, compact) => {
    const q = E.quoteOf(p);
    return `<div class="sum-h"><h3>${t('s.title')}</h3><span class="ref">${esc(p.ref)}</span></div>
      <dl class="sum">${summaryRows(p).map(([k, l, val]) => `<div class="sum-r" ${compact ? '' : `data-act="jump" data-k="${k}" role="button" tabindex="0"`}><dt>${l}</dt><dd>${val}</dd></div>`).join('')}</dl>
      ${!q.empty ? `<div class="sum-est"><span>${t('s.estimate')}</span><b>${money(q.total)}</b>${E.estimateTag()}</div>` : ''}`;
  };
  E.views.consult = () => {
    const st = steps(); let i = st.findIndex(s => s.k === S.stepK); if (i < 0) { i = 0; S.stepK = st[0].k; }
    const cur = st[i], pct = Math.round(i / (st.length - 1) * 100);
    return `<section class="band consult"><div class="page-h"><h1>${t('c.title')}</h1><p class="mute">${t('c.sub')}</p></div>
      <div class="split">
        <div class="qcol"><div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div class="bar"><i style="width:${pct}%"></i></div><span>${t('c.step', { n: i + 1, total: st.length })}</span></div>
        ${cur.k === 'brief' ? E.briefHTML(S.project, true) : `<div class="qcard" id="qcard">${stepHTML(cur)}
          <div class="qnav">${i > 0 ? `<button class="btn ghost" data-act="qback">${ic('left', 'flip')}${t('back')}</button>` : '<span></span>'}
          <div class="row">${cur.opt ? `<button class="btn quiet" data-act="qskip">${t('skip')}</button>` : ''}${cur.k !== 'consent' ? `<button class="btn" data-act="qnext">${t('continue')}</button>` : ''}</div></div></div>`}</div>
        <aside class="panel sticky" id="summary">${E.summaryHTML(S.project)}</aside></div></section>`;
  };
  function readStep(k) {
    const p = S.project, val = id => ($('#' + id) || {}).value;
    if (k === 'name') p.customer.name = String(val('q-name') || '').trim().slice(0, 80);
    if (k === 'contact') {
      const ph = String(val('q-phone') || '').trim(), em = String(val('q-email') || '').trim();
      if (ph && !/^[+\d][\d\s-]{6,20}$/.test(ph)) { E.toast(t('err.phone')); return false; }
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { E.toast(t('err.email')); return false; }
      p.customer.phone = ph; p.customer.email = em; p.customer.contact = !!($('#q-cok') || {}).checked;
    }
    if (k === 'dims') { const l = E.num(val('q-L')), w = E.num(val('q-W')); if (!(l >= 1.2 && l <= 15 && w >= 1.2 && w <= 15)) { E.toast(t('err.dims')); return false; } p.room.L = Math.round(l * 100); p.room.W = Math.round(w * 100); fitOpenings(p); E.regen(); }
    if (k === 'ceiling') { const h = E.num(val('q-H')); if (!(h >= 200 && h <= 450)) { E.toast(t('err.ceiling')); return false; } p.room.H = Math.round(h); }
    if (k === 'budget') { const b = E.num(val('q-budget'), 0); p.budget = b > 0 ? Math.round(b) : null; if (!p.budget) { p.skipped.push(k); return true; } }
    if (['doors', 'windows', 'plumbing', 'appliances', 'storage'].includes(k)) E.regen();
    p.answered[k] = true; p.skipped = p.skipped.filter(x => x !== k); return true;
  }
  const fitOpenings = p => ['doors', 'windows'].forEach(kind => p.room[kind].forEach(o => { const len = E.wallLen(p.room, o.wall); o.w = E.clamp(o.w, 40, Math.max(40, len - 10)); o.pos = E.clamp(o.pos, 0, Math.max(0, len - o.w)); }));
  E.fitOpenings = fitOpenings;
  const stepMove = d => { const st = steps(); const i = st.findIndex(s => s.k === S.stepK); S.stepK = st[E.clamp(i + d, 0, st.length - 1)].k; E.render(); };
  ACT.qnext = () => { if (readStep(S.stepK)) stepMove(1); };
  ACT.qback = () => stepMove(-1);
  ACT.qskip = () => { const p = S.project; if (!p.skipped.includes(S.stepK)) p.skipped.push(S.stepK); stepMove(1); };
  ACT.jump = el => { S.stepK = el.dataset.k; E.go('consult'); if (S.route === 'consult') E.render(); };
  ACT.qconsent = el => { const p = S.project; p.customer.consent = el.dataset.v === '1'; if (!p.customer.consent) { p.customer.name = ''; p.customer.phone = ''; p.customer.email = ''; p.customer.contact = false; } p.answered.consent = true; stepMove(1); };
  ACT.qpick = el => { const p = S.project, f = el.dataset.f, v = el.dataset.v;
    if (f === 'type') { p.type = v; if (!isKitchen(p)) { S.fur = E.newFurniture(v === 'living' ? 'living' : v); } }
    else if (f === 'plumbing' || f === 'electrical') p.room[f] = v; else p[f] = v;
    p.answered[S.stepK] = true; p.skipped = p.skipped.filter(x => x !== S.stepK); if (['plumbing', 'storage'].includes(f)) E.regen(); stepMove(1); };
  ACT.qset = el => { S.project.room.H = +el.dataset.v; const i = $('#q-H'); if (i) i.value = el.dataset.v; $$('.chip', el.parentNode).forEach(c => c.classList.toggle('on', c === el)); };
  ACT.qmulti = el => { const p = S.project, a = p[el.dataset.f], v = el.dataset.v, i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); el.classList.toggle('on'); el.setAttribute('aria-pressed', i < 0); p.answered[S.stepK] = true; };
  ACT.qappl = el => { const p = S.project, v = el.dataset.v; p.appliances[v] = !p.appliances[v]; el.classList.toggle('on', p.appliances[v]); p.answered.appliances = true; };
  ACT.qbud = el => { const i = $('#q-budget'); if (i) i.value = el.dataset.v; $$('.chip', el.parentNode).forEach(c => c.classList.toggle('on', c === el)); };
  ACT.setmat = el => E.historyKitchenEdit(()=>{ const p = S.project, f = el.dataset.f; p[f] = el.dataset.v; if (f === 'cabMat') { const m = E.mat(p.cabMat); if (m && m.paint && !p.colour) p.colour = 'ivory'; } p.answered.materials = true; if (E.inStudio()) { E.kRefresh(true); if (E.Studio) E.Studio.refresh(true); } else E.render(); });
  ACT['op-add'] = el => E.historyKitchenEdit(()=>{ const p = S.project, kind = el.dataset.kind, list = p.room[kind]; list.push(kind === 'doors' ? { wall: 'E', pos: 20, w: 90 } : { wall: 'W', pos: 100, w: 120 }); fitOpenings(p); E.regen(); p.answered[kind] = true; afterRoomChange(); });
  ACT['op-del'] = el => E.historyKitchenEdit(()=>{ const p = S.project, kind = el.dataset.kind; p.room[kind].splice(+el.dataset.i, 1); E.regen(); p.answered[kind] = true; afterRoomChange(); });
  function afterRoomChange() { if (E.inStudio()) E.kRefresh(true, true); else E.render(); }
  E.afterRoomChange = afterRoomChange;
  ACT['photo-del'] = el => { const i = S.photos.findIndex(p => p.id === el.dataset.id); if (i >= 0) { try { URL.revokeObjectURL(S.photos[i].url); } catch (e) { } S.photos.splice(i, 1); } E.render(); };

  /* Design brief document */
  E.briefHTML = (p, actions) => {
    const q = E.quoteOf(p), K = isKitchen(p), d = new Date(p.created || Date.now());
    const dl = rows => `<dl class="dl">${rows.filter(r => r[1]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
    return `<article class="doc" id="brief"><header class="doc-h">${E.logoHTML(true)}<div><h2>${t('b.title')}</h2><p class="mute">${esc(p.ref)} · ${d.toLocaleDateString(S.lang === 'ar' ? 'ar-JO' : 'en-GB')}</p></div></header>
      <p class="doc-note">${t('b.note')}</p>
      <div class="doc-grid"><section><h3>${t('b.customer')}</h3>${dl([[t('s.customer'), esc(custName(p))], [t('s.contact'), p.customer.consent ? esc([p.customer.phone, p.customer.email].filter(Boolean).join(' · ') || '—') : t('b.noConsent')], [t('b.followup'), p.customer.contact ? t('yes') : t('no')], [t('s.timeline'), p.timeline ? t('tl.' + p.timeline) : '—'], [t('s.budget'), p.budget ? money(p.budget) : '—']])}</section>
      <section><h3>${t('b.space')}</h3>${dl([[t('s.type'), t('pt.' + p.type)], [t('s.room'), ltr(p.room.L + ' × ' + p.room.W + ' cm')], [t('s.ceiling'), ltr(p.room.H + ' cm')], [t('s.doors'), p.room.doors.map(o => t('wall.' + o.wall) + ' @' + o.pos + ' cm, ' + o.w + ' cm').join('; ') || '—'], [t('s.windows'), p.room.windows.map(o => t('wall.' + o.wall) + ' @' + o.pos + ' cm, ' + o.w + ' cm').join('; ') || t('none')], [t('s.plumbing'), K ? (p.room.plumbing === 'unknown' ? t('notSure') : t('wall.' + p.room.plumbing)) : ''], [t('s.electrical'), K && p.room.electrical ? t('el.' + p.room.electrical) : '']])}
        ${K ? `<div class="doc-plan">${E.planSVG(p, { px: 360, mini: true })}</div>` : ''}</section>
      <section><h3>${t('b.prefs')}</h3>${dl([[t('s.style'), p.style ? t('st.' + p.style) : '—'], [t('s.colours'), p.colours.map(c => t('col.' + c)).join(', ') || '—'], [t('k.fronts'), esc(L(E.mat(p.cabMat).name)) + (p.colour ? ' · ' + esc(L(E.colour(p.colour).name)) : '')], [t('k.tops'), K && E.mat(p.counterMat) ? esc(L(E.mat(p.counterMat).name)) : ''], [t('k.handles'), esc(L(E.handle(p.handle).name))], [t('s.appliances'), K ? E.APPLIANCES.filter(a => p.appliances[a.id]).map(a => L(a.name)).join(', ') : ''], [t('s.storage'), t('sto.' + p.storage)], [t('s.layout'), K ? t('lay.' + p.layout) + ' · ' + p.modules.length + ' ' + t('k.modules') : ''], [t('s.photos'), S.photos.length ? String(S.photos.length) : '']])}
        ${(p.furniture || []).length ? `<ul class="plain">${p.furniture.map(f => `<li>${L(E.FNAME[f.cat])} ${ltr(f.w + '×' + f.h + '×' + f.d + ' cm')} · ${esc(L(E.mat(f.mat).name))}</li>`).join('')}</ul>` : ''}</section>
      <section><h3>${t('b.next')}</h3><ul class="plain ticks">${['b.n1', 'b.n2', 'b.n3', 'b.n4', 'b.n5'].map(k => `<li>${t(k)}</li>`).join('')}</ul>
        ${!q.empty ? `<p class="doc-est">${t('s.estimate')}: <b>${money(q.total)}</b> ${E.estimateTag()}${p.budget ? `<br><span class="mute">${q.total > p.budget ? t('b.over', { d: money(q.total - p.budget) }) : t('b.under', { d: money(p.budget - q.total) })}</span>` : ''}</p>` : ''}</section></div>
      ${actions ? `<div class="row wrap doc-act"><button class="btn" data-act="brief-save">${t('b.save')}</button><button class="btn ghost" data-act="brief-dl">${ic('download')}${t('download')}</button><button class="btn ghost" data-act="brief-copy">${ic('copy')}${t('copy')}</button><a class="btn ghost" href="${esc(E.waLink(E.projectText(p)))}" target="_blank" rel="noopener">${ic('share')}${t('wa.share')}</a>
        ${K ? `<a class="btn quiet" href="#kitchen">${t('b.toKitchen')}</a>` : `<a class="btn quiet" href="#furniture">${t('b.toFurniture')}</a>`}<a class="btn quiet" href="#quote">${t('b.toQuote')}</a><button class="btn quiet" data-act="qrestart">${t('b.edit')}</button></div>` : ''}</article>`;
  };
  E.briefText = p => { const tmp = document.createElement('div'); tmp.innerHTML = E.briefHTML(p, false); $$('svg', tmp).forEach(s => s.remove()); return tmp.innerText.replace(/\n{3,}/g, '\n\n'); };
  ACT['brief-save'] = () => { const p = S.project; Store.put({ id: 'l-' + p.id, kind: 'lead', status: 'active', session: S.session, created: p.created, customerName: custName(p), phone: p.customer.contact ? p.customer.phone : '', type: p.type, style: p.style, cabMat: p.cabMat, budget: p.budget, total: E.quoteOf(p).total, project: E.snapshotProject() }); E.toast(t('saved.brief')); };
  ACT['brief-dl'] = () => E.saveFile('ELKA-design-brief-' + S.project.ref + '.html', E.standalone(t('b.title') + ' ' + S.project.ref, E.briefHTML(S.project, false)));
  ACT['brief-copy'] = () => E.copyText(E.briefText(S.project));
  ACT.qrestart = () => { S.stepK = 'type'; E.render(); };

  /* standalone printable HTML for downloads (quotation, brief) */
  E.standalone = (title, body) => `<!DOCTYPE html><html lang="${S.lang}" dir="${S.lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&family=Jost:wght@400;500;600&family=Marcellus&display=swap" rel="stylesheet"><style>${E.PRINT_CSS}</style></head><body>${body}<p class="foot-n">${esc(t('foot.proto'))}</p></body></html>`;
  E.PRINT_CSS = `:root{--ink:#1f1c19;--mute:#6a6157;--line:#dcd0bd;--champ:#b08d5b;--wal:#5a3823;--on-wal:#f6efe2;--floor:#f3ede2;--grid:#e6dccb;--wallc:#2b2724;--glass:#cfe2ea;--appl:#3b3936;--on-appl:#e9e4da;--line-strong:#8a7a66;--err:#9c2e22;--bg:#fff}
    body{font:14px/1.5 Jost,"IBM Plex Sans Arabic",system-ui,sans-serif;color:var(--ink);max-width:900px;margin:24px auto;padding:0 20px}[dir=rtl] body{font-family:"IBM Plex Sans Arabic",Jost,sans-serif}
    h2,h3{font-family:Marcellus,Georgia,serif;font-weight:400;margin:.2em 0}.doc-h{display:flex;gap:20px;align-items:center;border-bottom:2px solid var(--wal);padding-bottom:12px}
    .logo-word{font-family:Marcellus,serif;font-size:28px;letter-spacing:.08em}.logo-word .la{font-size:12px;margin-inline-start:6px;color:var(--champ)}.logo-img{max-height:56px}
    .doc-note,.banner{background:#f4ede1;border-inline-start:4px solid var(--champ);padding:8px 12px;margin:12px 0}.banner{font-weight:600}
    .doc-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 28px}.dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0}.dl dt{color:var(--mute)}.dl dd{margin:0}
    table{width:100%;border-collapse:collapse;margin:12px 0}th,td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:start}td.n,th.n{text-align:end;white-space:nowrap}tr.sec td{font-weight:600;background:#f7f2e9}
    .tot td{border:0}.tot .grand td{font-size:18px;font-weight:600;border-top:2px solid var(--wal)}.mute{color:var(--mute)}.tag{font-size:11px;border:1px solid var(--champ);padding:1px 6px;border-radius:10px;color:var(--wal)}
    .doc-plan svg,.q-prev svg{max-width:100%;height:auto;max-height:320px}.q-prev{display:flex;gap:16px;flex-wrap:wrap}.q-prev img{max-width:420px;width:100%}.plain{padding-inline-start:18px}.foot-n{color:var(--mute);font-size:12px;margin-top:24px}
    .doc-act,.no-print{display:none}@media print{body{margin:0}.doc-grid{break-inside:avoid}}`;

  /* ================= MATERIALS ================= */
  E.views.materials = () => {
    const list = E.cfg.mats.filter(m => S.mcat === 'all' || m.cat === S.mcat);
    const dots = n => `<span class="tier" aria-label="${t('m.tier')} ${n}/4">${[1, 2, 3, 4].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
    return `<section class="band"><div class="page-h"><h1>${t('m.title')}</h1><p class="mute">${t('m.sub')}</p></div>
      <div class="chips scrollx">${['all', ...E.MAT_CATS].map(c => chip(t('mc.' + c), 'mcat', { v: c }, S.mcat === c)).join('')}</div>
      <div class="mat-grid">${list.map(m => `<article class="mat"><button class="mat-sw" data-act="mopen" data-id="${m.id}" style="${E.swatchStyle(m.id, m.paint ? 'ivory' : '')}" aria-label="${esc(L(m.name))}"></button>
        <div class="mat-b"><h3>${esc(L(m.name))}</h3><p>${esc(L(m.desc))}</p><div class="mat-meta">${dots(m.tier)}<span>${t('m.dur')} ${m.dur}/5</span></div>
        <div class="row wrap"><button class="btn quiet sm" data-act="mopen" data-id="${m.id}">${t('details')}</button>${chip(t('m.compare'), 'mcmp', { id: m.id }, S.mcompare.includes(m.id))}</div></div></article>`).join('')}</div>
      ${E.isOfficial('materials') ? '' : `<p class="demo-l">${t('m.demo')}</p>`}
      ${S.mcompare.length ? `<div class="panel cmp"><div class="row between"><h2>${t('m.cmpT')}</h2><button class="btn quiet sm" data-act="mcmpclear">${t('clear')}</button></div><div class="scroll"><table class="cmp-t"><thead><tr><th></th>${S.mcompare.map(id => `<th><span class="cmp-sw" style="${E.swatchStyle(id, 'ivory')}"></span>${esc(L(E.mat(id).name))}</th>`).join('')}</tr></thead><tbody>
        ${[['m.dur', m => m.dur + '/5'], ['m.tier', m => '●'.repeat(m.tier) + '○'.repeat(4 - m.tier)], ['m.maint', m => esc(L(m.maint))], ['m.fin', m => m.fin.map(f => t('fin.' + f)).join(', ')], ['m.apps', m => esc(L(m.apps))], ['m.uses', m => m.use.map(u => t('use.' + u)).join(', ')]].map(([k, fn]) => `<tr><th>${t(k)}</th>${S.mcompare.map(id => `<td>${fn(E.mat(id))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>` : ''}</section>`;
  };
  ACT.mcat = el => { S.mcat = el.dataset.v; E.render(); };
  ACT.mcmp = el => { const id = el.dataset.id, i = S.mcompare.indexOf(id); if (i >= 0) S.mcompare.splice(i, 1); else { if (S.mcompare.length >= 3) S.mcompare.shift(); S.mcompare.push(id); } E.render(); };
  ACT.mcmpclear = () => { S.mcompare = []; E.render(); };
  ACT.mopen = el => {
    const m = E.mat(el.dataset.id); if (!m) return; const p = S.project;
    E.modal(`<div class="mdl-mat"><div class="mdl-sw" style="${E.swatchStyle(m.id, m.paint ? (p.colour || 'ivory') : '')}"></div><div><h2>${esc(L(m.name))}</h2><p>${esc(L(m.desc))}</p>
      <dl class="dl"><dt>${t('m.dur')}</dt><dd>${m.dur}/5</dd><dt>${t('m.tier')}</dt><dd>${'●'.repeat(m.tier)}${'○'.repeat(4 - m.tier)}</dd><dt>${t('m.maint')}</dt><dd>${esc(L(m.maint))}</dd><dt>${t('m.fin')}</dt><dd>${m.fin.map(f => t('fin.' + f)).join(', ')}</dd><dt>${t('m.apps')}</dt><dd>${esc(L(m.apps))}</dd></dl>
      <div class="row wrap">${m.use.includes('cab') ? `<button class="btn" data-act="mapply" data-f="cabMat" data-id="${m.id}">${t('m.applyCab')}</button>` : ''}${m.use.includes('top') ? `<button class="btn" data-act="mapply" data-f="counterMat" data-id="${m.id}">${t('m.applyTop')}</button>` : ''}${m.use.includes('cab') ? `<button class="btn ghost" data-act="mapply" data-f="fur" data-id="${m.id}">${t('m.applyFur')}</button>` : ''}</div>
      <p class="demo-l">${t('m.demo')}</p></div></div>`, 'wide');
  };
  ACT.mapply = el => { const p = S.project, f = el.dataset.f, id = el.dataset.id; E.closeModal(); if (f === 'fur') { S.fur = S.fur || E.newFurniture('wardrobe'); S.fur.mat = id; E.go('furniture'); return; } p[f] = id; if (f === 'cabMat') { const m = E.mat(id); if (m.paint && !p.colour) p.colour = 'ivory'; } p.answered.materials = true; E.toast(t('m.applied')); E.go('kitchen'); };

  /* ================= COLLECTION (catalogue) ================= */
  const prodArt = E.prodArt = (pr) => {
    const m = E.mat(pr.mats[0]), col = E.matColour(m, 'ivory'), dk = E.shade(col, -0.35), c = pr.cat;
    let g = '';
    if (c === 'base' || c === 'accessory') g = `<rect x="30" y="40" width="140" height="80" fill="${col}"/><rect x="30" y="120" width="140" height="8" fill="#2a2520"/><rect x="26" y="34" width="148" height="8" fill="#e6dccb"/><path d="M100 44v74" stroke="${dk}"/>`;
    else if (c === 'wall') g = `<rect x="35" y="30" width="130" height="80" fill="${col}"/><path d="M100 30v80" stroke="${dk}"/><rect x="35" y="110" width="130" height="3" fill="${dk}"/>`;
    else if (c === 'tall') g = `<rect x="70" y="10" width="60" height="120" fill="${col}"/><path d="M70 72h60" stroke="${dk}"/><rect x="70" y="126" width="60" height="6" fill="#2a2520"/>`;
    else if (c === 'island') g = `<rect x="20" y="60" width="160" height="66" fill="${col}"/><rect x="14" y="52" width="172" height="9" fill="#e6dccb"/><path d="M73 61v65M127 61v65" stroke="${dk}"/>`;
    else if (c === 'wardrobe') g = `<rect x="35" y="8" width="130" height="122" fill="${col}"/><path d="M67 8v122M100 8v122M133 8v122" stroke="${dk}"/>`;
    else if (c === 'tv') g = `<rect x="15" y="20" width="170" height="80" fill="${E.shade(col, -0.1)}" opacity=".35"/><rect x="60" y="36" width="80" height="46" fill="#151515"/><rect x="15" y="100" width="170" height="26" fill="${col}"/><path d="M58 100v26M100 100v26M142 100v26" stroke="${dk}"/>`;
    else if (c === 'shelving') g = `<rect x="55" y="8" width="90" height="124" fill="none" stroke="${col}" stroke-width="5"/><path d="M55 38h90M55 68h90M55 98h90M100 8v124" stroke="${col}" stroke-width="4"/>`;
    else if (c === 'dining' || c === 'bedroom') g = `<rect x="30" y="60" width="140" height="56" fill="${col}"/><path d="M30 88h140M100 60v56" stroke="${dk}"/><rect x="38" y="116" width="6" height="14" fill="${dk}"/><rect x="156" y="116" width="6" height="14" fill="${dk}"/>`;
    else if (c === 'office') g = `<rect x="20" y="62" width="160" height="7" fill="${col}"/><rect x="128" y="69" width="44" height="60" fill="${col}"/><path d="M128 89h44M128 109h44" stroke="${dk}"/><rect x="26" y="69" width="6" height="60" fill="${dk}"/>`;
    return `<svg viewBox="0 0 200 140" class="prod-art" aria-hidden="true"><rect width="200" height="140" fill="var(--stone)"/><rect y="130" width="200" height="10" fill="var(--stone2)"/>${g}</svg>`;
  };
  function prodList() {
    const c = S.cat, q = c.q.trim().toLowerCase();
    let l = E.cfg.products.filter(p => (c.cat === 'all' || p.cat === c.cat) && (c.mat === 'all' || p.mats.includes(c.mat)) && (!c.fav || S.favs.includes(p.id)) && (!q || (p.name.en + ' ' + p.name.ar + ' ' + p.desc.en + ' ' + p.id + ' ' + p.tags.join(' ')).toLowerCase().includes(q)));
    const so = { 'price-asc': (a, b) => a.price - b.price, 'price-desc': (a, b) => b.price - a.price, name: (a, b) => L(a.name).localeCompare(L(b.name)), lead: (a, b) => a.lead - b.lead }[c.sort];
    return so ? l.sort(so) : l;
  }
  const unitTxt = u => u === 'lm' ? t('u.perLm') : u === 'pair' ? t('u.pair') : '';
  E.views.collection = () => {
    const c = S.cat, list = prodList();
    return `<section class="band"><div class="page-h"><h1>${t('p.title')}</h1><p class="mute">${t('p.sub')}</p></div>
      <div class="filters"><label class="fld grow"><span>${t('p.search')}</span><input id="p-q" type="search" value="${esc(c.q)}" placeholder="${t('p.searchPh')}"></label>
        <label class="fld"><span>${t('p.cat')}</span><select id="p-cat">${['all', ...E.PROD_CATS].map(k => `<option value="${k}"${c.cat === k ? ' selected' : ''}>${t('pc.' + k)}</option>`).join('')}</select></label>
        <label class="fld"><span>${t('p.mat')}</span><select id="p-mat"><option value="all">${t('pc.all')}</option>${E.cfg.mats.filter(m => m.use.includes('cab')).map(m => `<option value="${m.id}"${c.mat === m.id ? ' selected' : ''}>${esc(L(m.name))}</option>`).join('')}</select></label>
        <label class="fld"><span>${t('p.sort')}</span><select id="p-sort">${['featured', 'price-asc', 'price-desc', 'name', 'lead'].map(k => `<option value="${k}"${c.sort === k ? ' selected' : ''}>${t('so.' + k)}</option>`).join('')}</select></label>
        ${chip(ic('heart') + t('p.favs') + (S.favs.length ? ' · ' + S.favs.length : ''), 'pfav', {}, c.fav)}</div>
      <p class="count mute">${t('p.count', { n: list.length })}</p>
      <div class="prod-grid">${list.map(p => `<article class="prod"><button class="prod-img" data-act="popen" data-id="${esc(p.id)}" aria-label="${esc(L(p.name))}">${prodArt(p)}<span class="ill">${t('illus')}</span></button>
        <div class="prod-b"><span class="mute sm">${t('pc.' + p.cat)} · ${esc(p.id)}</span><h3>${esc(L(p.name))}</h3><p class="sm">${ltr(p.dims.w + '×' + p.dims.h + '×' + p.dims.d + ' cm')}</p>
        <div class="row between"><b class="price">${t('from')} ${money(p.price)}${unitTxt(p.unit) ? ' <small>' + unitTxt(p.unit) + '</small>' : ''}</b>
        <span class="row"><button class="ib${S.favs.includes(p.id) ? ' on' : ''}" data-act="fav" data-id="${esc(p.id)}" aria-label="${t('p.fav')}" aria-pressed="${S.favs.includes(p.id)}">${ic('heart')}</button>${chip(t('m.compare'), 'pcmp', { id: p.id }, S.compare.includes(p.id))}</span></div></div></article>`).join('') || `<p class="empty">${t('p.none')}</p>`}</div>
      ${E.isOfficial('catalogue') ? '' : `<p class="demo-l">${t('p.demo')}</p>`}
      ${S.compare.length ? compareHTML() : ''}</section>`;
  };
  const compareHTML = () => { const ps = S.compare.map(E.prod).filter(Boolean); return `<div class="panel cmp"><div class="row between"><h2>${t('p.cmpT')}</h2><button class="btn quiet sm" data-act="pcmpclear">${t('clear')}</button></div><div class="scroll"><table class="cmp-t"><thead><tr><th></th>${ps.map(p => `<th>${esc(L(p.name))}</th>`).join('')}</tr></thead><tbody>
    ${[['p.price', p => money(p.price) + ' ' + unitTxt(p.unit)], ['p.dims', p => `${p.dims.w}×${p.dims.h}×${p.dims.d} cm`], ['p.mats', p => p.mats.map(id => esc(L((E.mat(id) || { name: { en: id } }).name))).join(', ')], ['p.lead', p => t('p.weeks', { n: p.lead })], ['p.avail', p => t('av.' + p.avail)], ['p.ref', p => p.ref2020 ? esc(p.ref2020) : t('p.notMapped')]].map(([k, fn]) => `<tr><th>${t(k)}</th>${ps.map(p => `<td>${fn(p)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`; };
  E.after.collection = () => { const bind = (id, f) => { const el = $('#' + id); el && el.addEventListener(id === 'p-q' ? 'input' : 'change', () => { S.cat[f] = el.value; if (id === 'p-q') { clearTimeout(E._qt); E._qt = setTimeout(() => { E.render(); const n = $('#p-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); } else E.render(); }); }; bind('p-q', 'q'); bind('p-cat', 'cat'); bind('p-mat', 'mat'); bind('p-sort', 'sort'); };
  ACT.pfav = () => { S.cat.fav = !S.cat.fav; E.render(); };
  ACT.fav = el => { const id = el.dataset.id, i = S.favs.indexOf(id); if (i >= 0) S.favs.splice(i, 1); else S.favs.push(id); if ($('#modal').hidden) E.render(); else ACT.popen({ dataset: { id } }); };
  ACT.pcmp = el => { const id = el.dataset.id, i = S.compare.indexOf(id); if (i >= 0) S.compare.splice(i, 1); else { if (S.compare.length >= 3) S.compare.shift(); S.compare.push(id); } E.render(); };
  ACT.pcmpclear = () => { S.compare = []; E.render(); };
  ACT.popen = el => {
    const p = E.prod(el.dataset.id); if (!p) return; const rel = E.cfg.products.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 3);
    E.modal(`<div class="mdl-prod"><div class="mdl-art">${prodArt(p)}<span class="ill">${t('illus')}</span></div><div><span class="mute sm">${t('pc.' + p.cat)} · ${esc(p.id)}</span><h2>${esc(L(p.name))}</h2><p>${esc(L(p.desc))}</p>
      <dl class="dl"><dt>${t('p.dims')}</dt><dd>${p.dims.w}×${p.dims.h}×${p.dims.d} cm</dd><dt>${t('p.price')}</dt><dd>${t('from')} ${money(p.price)} ${unitTxt(p.unit)} ${E.estimateTag()}</dd><dt>${t('p.mats')}</dt><dd><span class="mini-sws">${p.mats.map(id => E.mat(id) ? `<i title="${esc(L(E.mat(id).name))}" style="${E.swatchStyle(id, 'ivory')}"></i>` : '').join('')}</span></dd>
      <dt>${t('p.colours')}</dt><dd>${p.colours.map(c => E.colour(c) ? L(E.colour(c).name) : esc(c)).join(', ')}</dd><dt>${t('p.opts')}</dt><dd>${p.opts.map(o => t('opt2.' + o)).join(', ') || '—'}</dd><dt>${t('p.avail')}</dt><dd>${t('av.' + p.avail)}</dd><dt>${t('p.lead')}</dt><dd>${t('p.weeks', { n: p.lead })} ${E.estimateTag()}</dd><dt>${t('p.ref')}</dt><dd>${p.ref2020 ? esc(p.ref2020) : t('p.notMapped')}</dd></dl>
      <div class="row wrap"><label class="fld qty"><span>${t('qty')}</span><input id="p-qty" type="number" min="1" max="50" value="1"></label><button class="btn" data-act="padd" data-id="${esc(p.id)}">${t('p.add')}</button><button class="ib${S.favs.includes(p.id) ? ' on' : ''}" data-act="fav" data-id="${esc(p.id)}" aria-label="${t('p.fav')}">${ic('heart')}</button></div>
      ${rel.length ? `<h3 class="sub">${t('p.related')}</h3><div class="rel">${rel.map(r => `<button class="rel-i" data-act="popen" data-id="${esc(r.id)}">${prodArt(r)}<span>${esc(L(r.name))}</span></button>`).join('')}</div>` : ''}</div></div>`, 'wide');
  };
  ACT.padd = el => { const id = el.dataset.id, qty = E.clamp(Math.round(E.num(($('#p-qty') || {}).value, 1)), 1, 50), ex = S.project.extras, f = ex.find(x => x.pid === id); if (f) f.qty += qty; else ex.push({ pid: id, qty }); E.closeModal(); E.toast(t('p.added')); };

  /* ================= KITCHEN STUDIO ================= */
  const LAYS = ['straight', 'L', 'U', 'galley', 'island', 'peninsula'];
  const ADDS = ['base', 'drawer', 'sink', 'dw', 'hob', 'corner', 'tall', 'fridge', 'oven', 'wall', 'glass', 'hood', 'island'];
  E.views.kitchen = () => {
    const p = S.project;
    return `<section class="band studio"><div class="page-h row between wrap"><div><h1>${t('k.title')}</h1><p class="mute">${t('k.sub')}</p></div>
      <div class="seg" role="tablist"><button role="tab" class="${!S.k3 ? 'on' : ''}" data-act="k2d" aria-selected="${!S.k3}">${t('k.2d')}</button><button role="tab" class="${S.k3 ? 'on' : ''}" data-act="k3d" aria-selected="${S.k3}">${t('k.3d')}</button></div></div>
      <div class="studio-grid"><div class="canvas-col">
        <div class="canvas-box"><div class="cv-tools">${S.k3 ? `<button class="ib" data-act="k3p" data-v="in" aria-label="${t('k.zoomIn')}">${ic('plus')}</button><button class="ib" data-act="k3p" data-v="out" aria-label="${t('k.zoomOut')}"><svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button><button class="chip sm" data-act="k3p" data-v="corner">${t('k.vCorner')}</button><button class="chip sm" data-act="k3p" data-v="front">${t('k.vFront')}</button><button class="chip sm" data-act="k3p" data-v="top">${t('k.vTop')}</button>` : `<button class="ib" data-act="kundo" aria-label="${t('undo')}" ${S.undo.length ? '' : 'disabled'}>${ic('undo')}</button><button class="ib" data-act="kredo" aria-label="${t('ws.redo')}" ${S.redo.length ? '' : 'disabled'}>${ic('redo')}</button><button class="chip sm" data-act="kregen">${t('k.regen')}</button>`}</div>
          <div class="fig plan${S.k3 ? ' hide' : ''}" id="plan2d"></div><div class="fig v3d${S.k3 ? '' : ' hide'}" id="v3d"></div>
          <span class="cv-note">${S.k3 ? t('k.3dnote') : t('k.2dnote')}</span></div>
        <div id="kSel"></div><div id="kWarn" class="warns"></div></div>
      <aside class="ctl-col">
        <div class="est-card" id="kEst"></div>
        <details class="ctl" open><summary>${t('k.room')}</summary><div class="grid3"><label class="fld"><span>${t('k.L')}</span><input type="number" inputmode="numeric" step="5" min="150" max="1500" value="${p.room.L}" data-room="L"></label><label class="fld"><span>${t('k.W')}</span><input type="number" inputmode="numeric" step="5" min="150" max="1500" value="${p.room.W}" data-room="W"></label><label class="fld"><span>${t('k.H')}</span><input type="number" inputmode="numeric" step="5" min="200" max="450" value="${p.room.H}" data-room="H"></label></div>
          <h4>${t('s.doors')}</h4>${E.openingsEditor('doors', p)}<h4>${t('s.windows')}</h4>${E.openingsEditor('windows', p)}
          <label class="fld"><span>${t('s.plumbing')}</span><select data-room="plumbing">${['N', 'E', 'S', 'W', 'unknown'].map(w => `<option value="${w}"${p.room.plumbing === w ? ' selected' : ''}>${t(w === 'unknown' ? 'notSure' : 'wall.' + w)}</option>`).join('')}</select></label></details>
        <details class="ctl" open><summary>${t('k.layout')}</summary><div class="chips tight">${LAYS.map(l => chip(t('lay.' + l), 'klay', { v: l }, p.layout === l)).join('')}</div></details>
        <details class="ctl" open><summary>${t('k.finishes')}</summary>${matPicker(p)}</details>
        <details class="ctl"><summary>${t('s.appliances')}</summary><div class="chips tight">${E.APPLIANCES.map(a => chip(L(a.name), 'kappl', { v: a.id }, !!p.appliances[a.id])).join('')}</div>
          <label class="check"><input type="checkbox" data-pf="supplyAppliances"${p.supplyAppliances ? ' checked' : ''}><span>${t('k.supply')}</span></label>
          <div class="chips tight">${['low', 'medium', 'high'].map(v => chip(t('sto.' + v), 'ksto', { v }, p.storage === v)).join('')}</div></details>
        <details class="ctl"><summary>${t('k.add')}</summary><div class="chips tight">${ADDS.map(a => chip(t('mod.' + a), 'kadd', { v: a })).join('')}</div><p class="help">${t('k.addHelp')}</p></details>
        <div class="row wrap k-act"><button class="btn" data-act="ksave">${t('k.save')}</button><a class="btn ghost" href="#options">${t('g.c.options')}</a><a class="btn ghost" href="#quote">${t('k.quote')}</a><button class="btn ghost" data-act="kspec">${ic('download')}${t('k.spec')}</button><a class="btn quiet" href="#designer">${t('k.designer')}</a></div>
      </aside></div>
      <div class="kbar" id="kBar"></div></section>`;
  };
  E.after.kitchen = () => { const pl = $('#plan2d'); if (E._kro) E._kro.disconnect(); E._kro = new ResizeObserver(() => drawPlan()); E._kro.observe(pl); bindPlan(pl); E.kRefresh(); };
  function drawPlan() { const pl = $('#plan2d'); if (!pl || S.k3) return; const p = S.project, q = E.quoteOf(p), v = E.validate(p, q.total); const warn = v.filter(x => x.sev === 'err' || x.sev === 'warn').flatMap(x => x.ids || []); pl.innerHTML = E.planSVG(p, { sel: S.sel, warn, px: pl.clientWidth || 600, pxh: pl.clientHeight || 0, label: t('k.plan') }); }
  E.kRefresh = (rebuild3d, controls) => {
    if (!E.inStudio()) return; if (controls) { E.render(); return; }
    const p = S.project, q = E.quoteOf(p), v = E.validate(p, q.total);
    drawPlan();
    document.querySelectorAll('[data-act=kundo]').forEach(b=>b.disabled=!S.undo.length);
    document.querySelectorAll('[data-act=kredo]').forEach(b=>b.disabled=!S.redo.length);
    const m = p.modules.find(x => x.id === S.sel), ks = $('#kSel');
    if (ks) ks.innerHTML = m ? `<div class="selbar"><h3 class="sel-title">${t('k.customize')}</h3><b>${t('mod.' + m.type)} · ${m.w} cm</b>
      <label class="fld inline"><span>${t('k.width')}</span><select data-sel="w">${(m.type === 'island' ? [120, 140, 160, 180, 200, 220, 240, 260, 280, 300] : [30, 40, 45, 50, 60, 80, 90, 100, 120]).map(w => `<option${w === m.w ? ' selected' : ''}>${w}</option>`).join('')}</select></label>
      <div class="nudge">${['left', 'up', 'down', 'right'].map(d => `<button class="ib" data-act="knudge" data-v="${d}" aria-label="${t('k.move')} ${t('dir.' + d)}">${ic(d)}</button>`).join('')}</div>
      <button class="ib" data-act="krot" aria-label="${t('k.rotate')}">${ic('rotate')}</button><button class="ib" data-act="kdup" aria-label="${t('k.dup')}">${ic('dup')}</button><button class="ib danger" data-act="kdel" aria-label="${t('remove')}">${ic('trash')}</button></div>` : `<p class="hint">${t('k.selHint')}</p>`;
    const kw = $('#kWarn'); if (kw) kw.innerHTML = `<h3>${t('k.checks')}</h3><ul>${v.map(x => `<li class="w-${x.sev}">${esc(E.vmsg(x))}</li>`).join('')}</ul><p class="help">${t('k.reviewNote')}</p>`;
    const alt = E.alternatives(p), ke = $('#kEst');
    if (ke) ke.innerHTML = `<div class="est-top"><span>${t('k.estimate')}</span>${E.estimateTag()}</div><div class="est-big">${money(q.total)}</div>
      ${p.budget ? `<div class="budget"><div class="bud-bar"><i style="width:${Math.min(100, q.total / p.budget * 100)}%" class="${q.total > p.budget ? 'over' : ''}"></i></div><span>${q.total > p.budget ? t('k.over', { d: money(q.total - p.budget), b: money(p.budget) }) : t('k.within', { b: money(p.budget) })}</span></div>` : `<button class="link" data-act="setbudget">${t('k.setBudget')}</button>`}
      <div class="alts"><button class="alt" data-act="ktier" data-v="budget"><span>${t('k.altBudget')}</span><b>${money(alt.budget)}</b></button><button class="alt" data-act="ktier" data-v="premium"><span>${t('k.altPremium')}</span><b>${money(alt.premium)}</b></button></div>
      <details class="lines"><summary>${t('k.breakdown')}</summary>${linesTable(q, true)}</details>`;
    const kb = $('#kBar'); if (kb) kb.innerHTML = `<span>${t('k.estimate')}</span><b>${money(q.total)}</b><a class="btn sm" href="#quote">${t('k.quote')}</a>`;
    if (S.k3) { const host = $('#v3d'); if (host) {
      if (E.K3D.mount(host)) { if (rebuild3d !== false) E.K3D.build(p); else E.K3D.render(); } else host.innerHTML = `<div class="nogl"><p>${t('k.no3d')}</p></div>`; } }
  };
  function linesTable(q, compact) {
    return `<div class="scroll"><table class="lines-t"><tbody>${q.sections.map(s => `<tr class="sec"><td colspan="${compact ? 2 : 4}">${esc(L(s.title))}</td></tr>${s.lines.map(l => `<tr><td>${esc(L(l.label))}${compact ? ` <span class="mute">${l.qty} ${t('u.' + l.unit)}</span>` : ''}</td>${compact ? '' : `<td class="n">${l.qty} ${t('u.' + l.unit)}</td><td class="n">${money(l.rate)}</td>`}<td class="n">${money(l.amount)}</td></tr>`).join('')}`).join('')}
      <tr class="t"><td ${compact ? '' : 'colspan="3"'}>${t('q.install', { p: q.installPct })}</td><td class="n">${money(q.install)}</td></tr><tr class="t"><td ${compact ? '' : 'colspan="3"'}>${t('q.delivery')}</td><td class="n">${money(q.delivery)}</td></tr>
      ${q.discount ? `<tr class="t"><td ${compact ? '' : 'colspan="3"'}>${t('q.discount', { p: q.discountPct })}</td><td class="n">−${money(q.discount)}</td></tr>` : ''}<tr class="t"><td ${compact ? '' : 'colspan="3"'}>${t('q.tax', { p: q.taxPct })}</td><td class="n">${money(q.tax)}</td></tr><tr class="t grand"><td ${compact ? '' : 'colspan="3"'}>${t('q.total')}</td><td class="n">${money(q.total)}</td></tr></tbody></table></div>`;
  }
  E.linesTable = linesTable;
  /* plan interaction: tap to select, drag to move with wall and neighbour snapping */
  function bindPlan(pl) {
    let drag = null;
    pl.addEventListener('pointerdown', e => {
      const g = e.target.closest('g.mod'); const svg = pl.querySelector('svg'); if (!svg) return;
      const lib=E.KLibrary?.selected();if(lib){const pt=E.KLibrary.point(svg,e);if(pt)E.KLibrary.place(lib,pt.x,pt.y);e.preventDefault();return;}
      if (!g) { if (S.sel) { S.sel = null; E.kRefresh(false); } return; }
      const id = g.dataset.id, m = S.project.modules.find(x => x.id === id); if (!m) return;
      if (S.sel !== id) { S.sel = id; E.kRefresh(false); }
      const svg2 = pl.querySelector('svg'), pt = toPlan(svg2, e);
      drag = { id, sx: pt.x, sy: pt.y, ox: m.x, oy: m.y, moved: false, svg: svg2 };
      pl.setPointerCapture(e.pointerId); e.preventDefault();
    });
    pl.addEventListener('pointermove', e => {
      if (!drag) return; const m = S.project.modules.find(x => x.id === drag.id); if (!m) return;
      const pt = toPlan(drag.svg, e), dx = pt.x - drag.sx, dy = pt.y - drag.sy; if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      if (!drag.moved) { pushUndo(); drag.moved = true; }
      m.x = Math.round((drag.ox + dx) / 5) * 5; m.y = Math.round((drag.oy + dy) / 5) * 5; snap(m);
      const g = drag.svg.querySelector(`g.mod[data-id="${m.id}"]`); if (g) g.setAttribute('transform', `translate(${m.x} ${m.y})`);
    });
    const end = () => { if (drag && drag.moved) { const m = S.project.modules.find(x => x.id === drag.id); if (m) assignRun(m); S.project.manual = true; E.kRefresh(); } drag = null; };
    pl.addEventListener('pointerup', end); pl.addEventListener('pointercancel', end);
  }
  function toPlan(svg, e) { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const c = svg.getScreenCTM(); return c ? pt.matrixTransform(c.inverse()) : { x: 0, y: 0 }; }
  function snap(m) {
    const { L: RL, W: RW } = S.project.room, f = E.fp(m), lv = E.MOD[m.type].level, s = 10;
    if (Math.abs(f.x) < s) m.x = 0; if (Math.abs(f.y) < s) m.y = 0; if (Math.abs(RL - (f.x + f.w)) < s) m.x = RL - f.w; if (Math.abs(RW - (f.y + f.h)) < s) m.y = RW - f.h;
    S.project.modules.forEach(o => { if (o.id === m.id || (E.MOD[o.type].level === 'wall') !== (lv === 'wall')) return; const g = E.fp(o), ff = E.fp(m);
      if (Math.abs(ff.x - (g.x + g.w)) < 8) m.x = g.x + g.w; else if (Math.abs(ff.x + ff.w - g.x) < 8) m.x = g.x - ff.w;
      if (Math.abs(ff.y - (g.y + g.h)) < 8) m.y = g.y + g.h; else if (Math.abs(ff.y + ff.h - g.y) < 8) m.y = g.y - ff.h; });
  }
  function assignRun(m) { if (m.type === 'island') { m.run = 'I'; return; } const f = E.fp(m), { L: RL, W: RW } = S.project.room; m.run = f.y <= 0.5 ? 'N' : f.y + f.h >= RW - 0.5 ? 'S' : f.x <= 0.5 ? 'W' : f.x + f.w >= RL - 0.5 ? 'E' : 'I';
    const want = { N: 0, S: 180, W: 90, E: 270 }[m.run]; if (want != null && m.rot !== want) { const c = { x: f.x + f.w / 2, y: f.y + f.h / 2 }; m.rot = want; const g = E.fp(m); m.x = c.x - g.w / 2; m.y = c.y - g.h / 2; if (m.run === 'N') m.y = 0; if (m.run === 'S') m.y = RW - E.fp(m).h; if (m.run === 'W') m.x = 0; if (m.run === 'E') m.x = RL - E.fp(m).w; } }
  const selM = () => S.project.modules.find(x => x.id === S.sel);
  ACT.k2d = () => { S.k3 = false; E.render(); };
  ACT.k3d = () => { S.k3 = true; E.render(); };
  ACT.k3p = el => E.K3D.preset(el.dataset.v);
  ACT.kundo = () => { const s = S.undo.pop(); if (s) { S.project.modules = JSON.parse(s); S.sel = null; E.kRefresh(); E.render(); } };
  ACT.kregen = () => { E.regen('force'); E.toast(t('k.regenDone')); E.kRefresh(); };
  ACT.klay = el => { S.project.layout = el.dataset.v; E.regen('force'); E.render(); };
  ACT.kappl = el => { const p = S.project, v = el.dataset.v; p.appliances[v] = !p.appliances[v]; p.answered.appliances = true; E.regen(); E.render(); };
  ACT.ksto = el => { S.project.storage = el.dataset.v; S.project.answered.storage = true; E.regen(); E.render(); };
  ACT.ktier = el => { const p = S.project, tr = E.TIERS[el.dataset.v]; Object.assign(p, tr); if (E.mat(p.cabMat).paint && !p.colour) p.colour = 'ivory'; E.toast(t(el.dataset.v === 'budget' ? 'k.appliedBudget' : 'k.appliedPremium')); E.render(); };
  ACT.kadd = el => { const p = S.project, type = el.dataset.v, d = E.MOD[type].d, w = type === 'island' ? 180 : type === 'sink' ? 80 : 60; pushUndo(); const m = { id: E.uid('m'), type, w, d, x: Math.round((p.room.L - w) / 2), y: Math.round((p.room.W - d) / 2), rot: type === 'island' ? 180 : 0, run: 'I' }; p.modules.push(m); S.sel = m.id; p.manual = true; E.kRefresh(); };
  ACT.knudge = el => { const m = selM(); if (!m) return; pushUndo(); const d = { left: [-5, 0], right: [5, 0], up: [0, -5], down: [0, 5] }[el.dataset.v]; if (S.lang === 'ar' && (el.dataset.v === 'left' || el.dataset.v === 'right')) d[0] = -d[0]; m.x += d[0]; m.y += d[1]; assignRunSoft(m); S.project.manual = true; E.kRefresh(); };
  function assignRunSoft(m) { const f = E.fp(m), { L: RL, W: RW } = S.project.room; m.run = m.type === 'island' ? 'I' : f.y <= 0.5 ? 'N' : f.y + f.h >= RW - 0.5 ? 'S' : f.x <= 0.5 ? 'W' : f.x + f.w >= RL - 0.5 ? 'E' : 'I'; }
  ACT.krot = () => { const m = selM(); if (!m) return; pushUndo(); const f = E.fp(m), c = { x: f.x + f.w / 2, y: f.y + f.h / 2 }; m.rot = (m.rot + 90) % 360; const g = E.fp(m); m.x = Math.round(c.x - g.w / 2); m.y = Math.round(c.y - g.h / 2); assignRunSoft(m); S.project.manual = true; E.kRefresh(); };
  ACT.kdup = () => { const m = selM(); if (!m) return; pushUndo(); const n = Object.assign(E.clone(m), { id: E.uid('m') }); const f = E.fp(m); if (m.rot % 180 === 0) n.x = f.x + f.w; else n.y = f.y + f.h; S.project.modules.push(n); S.sel = n.id; S.project.manual = true; E.kRefresh(); };
  ACT.kdel = () => { const m = selM(); if (!m) return; pushUndo(); S.project.modules = S.project.modules.filter(x => x.id !== m.id); S.sel = null; S.project.manual = true; E.kRefresh(); };
  ACT.setbudget = () => { S.stepK = 'budget'; E.go('consult'); };
  ACT.ksave = () => E.saveDesign();
  ACT.kspec = () => { const p = S.project; E.modal(`<h3 class="mdl-t">${t('k.specT')}</h3><p class="mute">${t('k.specD')}</p><div class="row wrap"><button class="btn" data-act="specjson">${ic('download')}JSON</button><button class="btn ghost" data-act="speccsv">${ic('download')}CSV</button><button class="btn ghost" data-act="specdxf">${ic('download')}DXF</button></div><p class="help">${t('k.dxfNote')}</p>`, 'small'); };
  ACT.specdxf = () => { E.closeModal(); E.saveFile('ELKA-floor-plan-' + S.project.ref + '.dxf', E.planDXF(S.project)); };
  ACT.specjson = () => { E.closeModal(); E.saveFile('ELKA-design-spec-' + S.project.ref + '.json', JSON.stringify(E.designSpec(S.project), null, 2)); };
  ACT.speccsv = () => { E.closeModal(); E.saveFile('ELKA-cabinet-schedule-' + S.project.ref + '.csv', E.scheduleCSV(S.project)); };

  /* ================= FURNITURE STUDIO ================= */
  const FC = Object.keys(E.FCATS);
  E.furnSVG = (c, interior) => {
    const W = c.w, H = c.h, m = E.mat(c.mat), col = E.matColour(m, c.colour), dk = E.shade(col, -0.3), fs = Math.max(W, H) / 22, sw = Math.max(W, H) / 400;
    const plinth = c.cat === 'office' ? 0 : H >= 150 ? 8 : (c.cat === 'tv' ? 0 : 6), body = H - plinth, secW = W / Math.max(1, c.sections), hd = E.handle(c.handle);
    const u = E.swatch(c.mat, c.colour);
    let s = `<svg viewBox="${-fs * 1.2} ${-fs * 1.2} ${W + fs * 4.2} ${H + fs * 4}" class="furn-svg" direction="ltr" role="img" aria-label="${esc(L(E.FNAME[c.cat]))}" font-family="Jost, sans-serif"><defs><pattern id="fm" patternUnits="userSpaceOnUse" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${col}"/>${u ? `<image href="${u}" width="${W}" height="${H}" preserveAspectRatio="none" opacity=".9"/>` : ''}</pattern></defs>`;
    s += `<line x1="${-fs}" y1="${H}" x2="${W + fs}" y2="${H}" stroke="var(--mute)" stroke-width="${sw * 1.5}"/>`;
    const handleMark = (x, y, vert) => hd.id === 'h-push' ? '' : hd.id === 'h-profile' ? `<rect x="${x - (vert ? 0.8 : secW * 0.3)}" y="${y}" width="${vert ? 1.6 : secW * 0.6}" height="${vert ? 14 : 1.6}" fill="${dk}"/>` : hd.id === 'h-knob' ? `<circle cx="${x}" cy="${y}" r="${1.6}" fill="${hd.colour}"/>` : `<rect x="${x - (vert ? 0.8 : 8)}" y="${y - (vert ? 10 : 0.8)}" width="${vert ? 1.6 : 16}" height="${vert ? 20 : 1.6}" rx=".8" fill="${hd.colour}"/>`;
    if (c.cat === 'office') {
      const ped = Math.min(45, W / 3);
      s += `<rect x="0" y="0" width="${W}" height="4" fill="url(#fm)" stroke="${dk}" stroke-width="${sw}"/><rect x="0" y="4" width="3" height="${H - 4}" fill="url(#fm)" stroke="${dk}" stroke-width="${sw}"/><rect x="${W - ped}" y="4" width="${ped}" height="${H - 4}" fill="url(#fm)" stroke="${dk}" stroke-width="${sw}"/>`;
      for (let i = 1; i < Math.max(1, c.drawers); i++) s += `<line x1="${W - ped}" x2="${W}" y1="${4 + (H - 4) / c.drawers * i}" y2="${4 + (H - 4) / c.drawers * i}" stroke="${dk}" stroke-width="${sw}"/>`;
      for (let i = 0; i < c.drawers; i++) s += handleMark(W - ped / 2, 4 + (H - 4) / c.drawers * i + 6, false);
    } else {
      s += `<rect x="0" y="0" width="${W}" height="${body}" fill="${c.doors === 'open' || interior ? 'var(--stone)' : 'url(#fm)'}" stroke="${dk}" stroke-width="${sw * 2}"/>`;
      if (plinth) s += `<rect x="3" y="${body}" width="${W - 6}" height="${plinth}" fill="#2a2520"/>`;
      const per = Array.from({ length: c.sections }, () => 0); for (let i = 0; i < c.drawers; i++) per[(Math.floor(c.sections / 2) + (i % 2 ? -1 : 1) * Math.ceil(i / 2) + c.sections * 4) % c.sections]++;
      const dh = c.cat === 'bedroom' ? body / Math.max(1, c.drawers) : 22;
      for (let i = 0; i < c.sections; i++) {
        const x = i * secW, nd = per[i], dTop = body - nd * dh;
        if (i) s += `<line x1="${x}" y1="0" x2="${x}" y2="${body}" stroke="${dk}" stroke-width="${sw * 1.5}"/>`;
        if (interior || c.doors === 'open' || c.doors === 'glass') {
          const top0 = c.rail && i % 2 === 0 ? 30 : 0, n = c.shelves;
          for (let k = 1; k <= n; k++) { const y = top0 + (dTop - top0) * k / (n + 1); s += `<rect x="${x + 1.5}" y="${y}" width="${secW - 3}" height="2" fill="url(#fm)" stroke="${dk}" stroke-width="${sw * 0.6}"/>`; }
          if (c.rail && i % 2 === 0 && body > 120) { s += `<line x1="${x + 4}" y1="${12}" x2="${x + secW - 4}" y2="${12}" stroke="var(--champ)" stroke-width="${sw * 3}"/>`; for (let h = 0; h < 4; h++) s += `<path d="M${x + 10 + h * (secW - 20) / 3} 12 l-6 9 h12 z" fill="none" stroke="var(--mute)" stroke-width="${sw}"/>`; }
          if (c.shoe && i === c.sections - 1) for (let k = 0; k < 2; k++) s += `<line x1="${x + 3}" y1="${dTop - 8 - k * 14}" x2="${x + secW - 3}" y2="${dTop - 14 - k * 14}" stroke="var(--mute)" stroke-width="${sw * 1.5}"/>`;
          if (c.led) s += `<line x1="${x + 3}" y1="2.5" x2="${x + secW - 3}" y2="2.5" stroke="#ffd98a" stroke-width="${sw * 3}"/>`;
        }
        if (c.doors === 'glass' && !interior) s += `<rect x="${x + 1}" y="1" width="${secW - 2}" height="${dTop - 2}" fill="var(--glassf)" stroke="${dk}" stroke-width="${sw * 2}"/>`;
        if (c.doors === 'hinged' && dTop > 2) s += interior ? `<rect x="${x + 1}" y="1" width="${secW - 2}" height="${dTop - 2}" fill="none" stroke="${dk}" stroke-dasharray="${4 * sw} ${3 * sw}" stroke-width="${sw}"/>` : `<rect x="${x + 0.6}" y="0.6" width="${secW - 1.2}" height="${dTop - 1.2}" fill="url(#fm)" stroke="${dk}" stroke-width="${sw}"/>` + handleMark(i % 2 ? x + 5 : x + secW - 5, Math.min(dTop / 2, 105), true);
        for (let k = 0; k < nd; k++) { const y = dTop + k * dh; s += `<rect x="${x + 0.6}" y="${y + 0.6}" width="${secW - 1.2}" height="${dh - 1.2}" fill="url(#fm)" stroke="${dk}" stroke-width="${sw}"/>` + handleMark(x + secW / 2, y + 5, false); }
      }
      if (c.doors === 'sliding') { const n = Math.max(2, Math.ceil(c.sections / 2)), pw = W / n; for (let i = 0; i < n; i++) s += interior ? `<rect x="${i * pw + 1}" y="1" width="${pw - 2}" height="${body - 2}" fill="none" stroke="${dk}" stroke-dasharray="${4 * sw} ${3 * sw}" stroke-width="${sw}"/>` : `<rect x="${i * pw - (i % 2 ? 2 : 0)}" y="0" width="${pw + 2}" height="${body}" fill="url(#fm)" stroke="${dk}" stroke-width="${sw * 1.2}" opacity="${i % 2 ? 1 : 0.96}"/>` + handleMark(i % 2 ? i * pw + 6 : i * pw + pw - 6, body / 2, true); s += `<line x1="0" y1="-1" x2="${W}" y2="-1" stroke="${dk}" stroke-width="${sw * 2}"/>`; }
    }
    const dimY = H + fs * 1.6, dimX = W + fs * 1.4;
    s += `<g stroke="var(--mute)" stroke-width="${sw}"><line x1="0" y1="${dimY}" x2="${W}" y2="${dimY}"/><line x1="0" y1="${dimY - fs * 0.4}" x2="0" y2="${dimY + fs * 0.4}"/><line x1="${W}" y1="${dimY - fs * 0.4}" x2="${W}" y2="${dimY + fs * 0.4}"/><line x1="${dimX}" y1="0" x2="${dimX}" y2="${H}"/><line x1="${dimX - fs * 0.4}" y1="0" x2="${dimX + fs * 0.4}" y2="0"/><line x1="${dimX - fs * 0.4}" y1="${H}" x2="${dimX + fs * 0.4}" y2="${H}"/></g>`;
    s += `<text x="${W / 2}" y="${dimY + fs * 1.2}" font-size="${fs}" text-anchor="middle" fill="var(--ink)">${W} cm</text><text x="${dimX + fs * 0.5}" y="${H / 2}" font-size="${fs}" fill="var(--ink)" transform="rotate(90 ${dimX + fs * 0.5} ${H / 2})" text-anchor="middle">${H} cm</text>`;
    return s + '</svg>';
  };
  E.views.furniture = () => {
    const c = S.fur || (S.fur = E.newFurniture(['wardrobe', 'tv', 'living', 'dining', 'bedroom', 'office'].includes(S.project.type) ? S.project.type : 'wardrobe')), R = E.FCATS[c.cat].rng, m = E.mat(c.mat);
    const rng = (f, lab, a, b) => `<div class="rng"><label for="f-${f}">${t(lab)}</label><input type="range" id="f-${f}" min="${a}" max="${b}" step="5" value="${c[f]}" data-fur="${f}"><input type="number" inputmode="numeric" min="${a}" max="${b}" step="5" value="${c[f]}" data-fur="${f}" aria-label="${t(lab)}"><span>cm</span></div>`;
    const step = (f, lab, a, b) => `<div class="stepper"><span>${t(lab)}</span><button class="ib" data-act="fstep" data-f="${f}" data-d="-1" aria-label="−">−</button><b>${c[f]}</b><button class="ib" data-act="fstep" data-f="${f}" data-d="1" aria-label="+">+</button></div>`;
    return `<section class="band studio"><div class="page-h"><h1>${t('f.title')}</h1><p class="mute">${t('f.sub')}</p></div>
      <div class="chips scrollx">${FC.map(k => chip(L(E.FNAME[k]), 'fcat', { v: k }, c.cat === k)).join('')}</div>
      <div class="studio-grid f"><div class="canvas-col"><div class="canvas-box"><div class="cv-tools"><div class="seg"><button class="${!S.interior ? 'on' : ''}" data-act="fint" data-v="0">${t('f.front')}</button><button class="${S.interior ? 'on' : ''}" data-act="fint" data-v="1">${t('f.inside')}</button></div></div><div class="fig furn" id="fPrev">${E.furnSVG(c, S.interior)}</div><span class="cv-note">${t('f.note')}</span></div>
        <div class="panel"><h3>${t('f.inProject')}</h3>${(S.project.furniture || []).length ? `<ul class="flist">${S.project.furniture.map(f => `<li><span>${L(E.FNAME[f.cat])} ${ltr(f.w + '×' + f.h + '×' + f.d + ' cm')} · ${esc(L(E.mat(f.mat).name))}</span><b>${money(E.furnitureLines(f).reduce((a, l) => a + l.amount, 0))}</b><span class="row"><button class="btn quiet sm" data-act="fedit" data-id="${f.id}">${t('edit')}</button><button class="ib" data-act="fdel" data-id="${f.id}" aria-label="${t('remove')}">${ic('trash')}</button></span></li>`).join('')}</ul>` : `<p class="mute">${t('f.none')}</p>`}</div></div>
      <aside class="ctl-col"><div class="est-card" id="fEst"></div>
        <details class="ctl" open><summary>${t('f.size')}</summary>${rng('w', 'f.w', R[0], R[1])}${rng('h', 'f.h', R[2], R[3])}${rng('d', 'f.d', R[4], R[5])}</details>
        <details class="ctl" open><summary>${t('f.layout')}</summary>${step('sections', 'f.sections')}${step('drawers', 'f.drawers')}${step('shelves', 'f.shelves')}
          <div class="chips tight">${['hinged', 'sliding', 'glass', 'open'].map(v => chip(t('door.' + v), 'fdoor', { v }, c.doors === v)).join('')}</div>
          <div class="chips tight">${[['rail', 'f.rail'], ['shoe', 'f.shoe'], ['led', 'f.led']].map(([f, k]) => chip(t(k), 'ftog', { f }, c[f])).join('')}</div></details>
        <details class="ctl" open><summary>${t('k.finishes')}</summary><div class="sws">${E.cfg.mats.filter(x => x.use.includes('cab')).map(x => swBtn(x, 'fmat', { v: x.id }, c.mat === x.id, x.paint ? c.colour : '')).join('')}</div>
          ${m && m.paint ? `<div class="chips tight">${E.COLOURS.map(cc => chip(`<i class="dot" style="background:${cc.hex}"></i>${L(cc.name)}`, 'fcol', { v: cc.id }, c.colour === cc.id)).join('')}</div>` : ''}
          <div class="chips tight">${E.HANDLES.map(h => chip(L(h.name), 'fhd', { v: h.id }, c.handle === h.id)).join('')}</div></details>
        <div class="row wrap k-act"><button class="btn" data-act="fadd">${S.furEdit ? t('f.update') : t('f.add')}</button><a class="btn ghost" href="#quote">${t('k.quote')}</a><button class="btn quiet" data-act="freset">${t('f.reset')}</button></div></aside></div></section>`;
  };
  function furRefresh() { const c = S.fur; const pv = $('#fPrev'); if (pv) pv.innerHTML = E.furnSVG(c, S.interior); const lines = E.furnitureLines(c), sub = lines.reduce((a, l) => a + l.amount, 0); const fe = $('#fEst'); if (fe) fe.innerHTML = `<div class="est-top"><span>${t('f.piece')}</span>${E.estimateTag()}</div><div class="est-big">${money(sub)}</div><p class="help">${t('f.exNote')}</p><details class="lines"><summary>${t('k.breakdown')}</summary><table class="lines-t"><tbody>${lines.map(l => `<tr><td>${esc(L(l.label))} <span class="mute">${l.qty} ${t('u.' + l.unit)}</span></td><td class="n">${money(l.amount)}</td></tr>`).join('')}</tbody></table></details>`; }
  E.after.furniture = () => furRefresh();
  ACT.fcat = el => { const keep = S.fur ? { mat: S.fur.mat, colour: S.fur.colour, handle: S.fur.handle } : {}; S.fur = Object.assign(E.newFurniture(el.dataset.v), keep); S.furEdit = null; E.render(); };
  ACT.fint = el => { S.interior = el.dataset.v === '1'; E.render(); };
  ACT.fstep = el => { const c = S.fur, f = el.dataset.f, lim = { sections: [1, 8], drawers: [0, 12], shelves: [0, 8] }[f]; c[f] = E.clamp(c[f] + (+el.dataset.d), lim[0], lim[1]); E.render(); };
  ACT.fdoor = el => { S.fur.doors = el.dataset.v; E.render(); };
  ACT.ftog = el => { S.fur[el.dataset.f] = !S.fur[el.dataset.f]; E.render(); };
  ACT.fmat = el => { S.fur.mat = el.dataset.v; if (E.mat(S.fur.mat).paint && !S.fur.colour) S.fur.colour = 'ivory'; E.render(); };
  ACT.fcol = el => { S.fur.colour = el.dataset.v; E.render(); };
  ACT.fhd = el => { S.fur.handle = el.dataset.v; E.render(); };
  ACT.fadd = () => { const p = S.project, c = E.clone(S.fur); if (S.furEdit) { const i = p.furniture.findIndex(f => f.id === S.furEdit); if (i >= 0) p.furniture[i] = Object.assign(c, { id: S.furEdit }); S.furEdit = null; E.toast(t('f.updated')); } else { c.id = E.uid('f'); p.furniture.push(c); E.toast(t('f.added')); } E.render(); };
  ACT.fedit = el => { const f = S.project.furniture.find(x => x.id === el.dataset.id); if (f) { S.fur = E.clone(f); S.furEdit = f.id; E.render(); } };
  ACT.fdel = el => { S.project.furniture = S.project.furniture.filter(x => x.id !== el.dataset.id); if (S.furEdit === el.dataset.id) S.furEdit = null; E.render(); };
  ACT.freset = () => { S.fur = E.newFurniture(S.fur ? S.fur.cat : 'wardrobe'); S.furEdit = null; E.render(); };

  /* ================= UPLOAD MY ROOM ================= */
  E.views.room = () => {
    const p = S.project, vis = !!(CAP.sample && CAP.limits && CAP.limits.images), a = S.analysis;
    return `<section class="band"><div class="page-h"><h1>${t('r.title')}</h1><p class="mute">${t('r.sub')}</p></div>
      <div class="split even"><div class="panel"><h2>${t('r.upload')}</h2><label class="drop"><input type="file" accept="image/*" multiple data-upload="photos"><span>${ic('room')}${t('q.photos.btn')}</span></label>
        ${S.photos.length ? `<div class="thumbs">${S.photos.map(ph => `<figure><img src="${esc(ph.url)}" alt=""><figcaption><select data-photo="${ph.id}">${['room', 'plan', 'inspiration', 'furniture'].map(k => `<option value="${k}"${ph.kind === k ? ' selected' : ''}>${t('ph.' + k)}</option>`).join('')}</select></figcaption><button class="ib" data-act="photo-del" data-id="${ph.id}" aria-label="${t('remove')}">${ic('trash')}</button></figure>`).join('')}</div>` : `<p class="empty">${t('r.empty')}</p>`}
        <p class="help">${t('r.private')}</p>
        <h3 class="sub">${t('r.analysis')}</h3>
        ${vis ? `<p class="help">${t('r.aiNote')}</p><button class="btn" data-act="analyse" ${S.photos.length && !(a && a.busy) ? '' : 'disabled'}>${a && a.busy ? t('r.analysing') : t('r.analyse')}</button>` : `<div class="note">${t('r.noVision')}</div>`}
        ${a && (a.text || a.err) ? `<div class="ai-out" aria-live="polite"><span class="tag ai">${t('ai.claudeLabel')}</span><div id="anaTxt" class="pre">${esc(a.text || '')}</div>${a.err ? `<p class="w-err">${t('r.aiErr')}</p>` : ''}<p class="help">${t('r.noMeasure')}</p></div>` : ''}</div>
      <div class="panel"><h2>${t('r.measure')}</h2><ol class="msteps">${[1, 2, 3, 4].map(i => `<li>${t('r.m' + i)}</li>`).join('')}</ol>
        <div class="grid3"><label class="fld"><span>${t('k.L')}</span><input type="number" inputmode="numeric" step="5" value="${p.room.L}" data-room="L"></label><label class="fld"><span>${t('k.W')}</span><input type="number" inputmode="numeric" step="5" value="${p.room.W}" data-room="W"></label><label class="fld"><span>${t('k.H')}</span><input type="number" inputmode="numeric" step="5" value="${p.room.H}" data-room="H"></label></div>
        <h4>${t('s.doors')}</h4>${E.openingsEditor('doors', p)}<h4>${t('s.windows')}</h4>${E.openingsEditor('windows', p)}
        <div class="qplan">${E.planSVG(Object.assign({}, p, { modules: [] }), { px: 360 })}</div>
        <div class="row wrap"><button class="btn" data-act="roomuse">${t('r.use')}</button></div><p class="help">${t('r.warn')}</p></div></div></section>`;
  };
  ACT.roomuse = () => { const p = S.project; p.answered.dims = p.answered.doors = p.answered.windows = p.answered.ceiling = true; E.regen(); E.go('kitchen'); };
  async function downscale(file, max) {
    max = max || 1280; const url = URL.createObjectURL(file);
    try { const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); const k = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); return await new Promise(ok => cv.toBlob(b => ok(b || file), 'image/jpeg', 0.85)); }
    catch (e) { return file; } finally { URL.revokeObjectURL(url); }
  }
  E.downscale = downscale;
  ACT.analyse = () => { E.confirm(t('r.consent', { n: S.photos.length }), t('r.send'), runAnalysis); };
  async function runAnalysis() {
    if (!CAP.sample) return; S.analysis = { busy: true, text: '' }; E.render();
    try {
      const imgs = await Promise.all(S.photos.slice(0, 4).map(ph => downscale(ph.file)));
      const mats = E.cfg.mats.map(m => m.name.en).join('; ');
      const prompt = `You are the design assistant inside the ELKA AI showroom prototype (a premium kitchen and furniture company in Jordan). Analyse the attached customer photos (types: ${S.photos.slice(0, 4).map(p => p.kind).join(', ')}).
Reply in ${S.lang === 'ar' ? 'Arabic (warm, professional)' : 'English'} as plain text with these short headings: What I see; Styles that would suit; Colour and material pairings; Storage and layout ideas; Renovation ideas.
Rules: never estimate measurements or dimensions from photos (say an ELKA designer will measure on site); never mention prices or availability; only suggest materials from this demonstration list: ${mats}. Keep it under 220 words.`;
      const r = await CAP.sample(prompt, { images: imgs, cache: false, onText: ({ text }) => { S.analysis.text = text; const el = $('#anaTxt'); if (el) el.textContent = text; } });
      S.analysis = { text: r.text };
    } catch (e) { S.analysis = { err: (e && e.code) || 'error', text: (e && e.text) || '' }; }
    if (S.route === 'room') E.render();
  }

  /* ================= MY DESIGNS ================= */
  E.views.designs = () => {
    const p = S.project, mine = S.records.filter(r => r.session === S.session).sort((a, b) => b.updated - a.updated), q = E.quoteOf(p);
    return `<section class="band"><div class="page-h"><h1>${t('d.title')}</h1><p class="mute">${S.kiosk ? t('d.subKiosk') : t('d.sub')}</p></div>
      <div class="panel cur"><div class="cur-art">${isKitchen(p) && p.modules.length ? E.planSVG(p, { mini: true, px: 260 }) : (p.furniture[0] ? E.furnSVG(p.furniture[0]) : E.planSVG(Object.assign({}, p, { modules: [] }), { mini: true, px: 260 }))}</div>
        <div><span class="mute sm">${t('d.current')} · ${esc(p.ref)}</span><h2>${t('pt.' + p.type)}${p.style ? ' · ' + t('st.' + p.style) : ''}</h2><p>${esc(L(E.mat(p.cabMat).name))}${isKitchen(p) ? ' · ' + t('lay.' + p.layout) + ' · ' + p.modules.length + ' ' + t('k.modules') : ''}${p.furniture.length ? ' · ' + p.furniture.length + ' ' + t('d.furn') : ''}</p>
        ${!q.empty ? `<p class="price">${money(q.total)} ${E.estimateTag()}</p>` : ''}
        <div class="row wrap"><button class="btn" data-act="ksave">${t('d.save')}</button><a class="btn ghost" href="#kitchen">${t('d.openK')}</a><a class="btn ghost" href="#quote">${t('k.quote')}</a><a class="btn quiet" href="${esc(E.waLink(E.projectText(p)))}" target="_blank" rel="noopener">${ic('share')}${t('wa.share')}</a><button class="btn quiet" data-act="newproj">${t('d.new')}</button></div></div></div>
      <h2 class="sec-t">${t('d.saved')}</h2>
      ${mine.length ? `<div class="rec-grid">${mine.map(r => `<article class="rec"><span class="tag">${t('kind.' + r.kind)}</span><h3>${esc(r.no || r.customerName || '')}</h3><p class="mute sm">${new Date(r.updated || r.created).toLocaleString(S.lang === 'ar' ? 'ar-JO' : 'en-GB')}</p><p>${t('pt.' + (r.type || 'kitchen'))}${r.total ? ' · ' + money(r.total) : ''} · ${t('stat.' + r.status)}</p>
        <div class="row wrap">${r.project ? `<button class="btn quiet sm" data-act="recopen" data-id="${r.id}">${t('open')}</button>` : ''}<button class="ib" data-act="recdel" data-id="${r.id}" aria-label="${t('remove')}">${ic('trash')}</button></div></article>`).join('')}</div>` : `<p class="empty">${t('d.none')}</p>`}
      <p class="help">${t('d.storage.' + Store.mode)}</p></section>`;
  };
  ACT.recopen = el => { const r = S.records.find(x => x.id === el.dataset.id); if (r && r.project) { E.resetAIProjectContext(); S.project = E.migrateProject ? E.migrateProject(E.clone(r.project)) : E.clone(r.project); S.sel = null; S.undo = []; S.redo = []; S.w12s=null; S.fur=null; S.furEdit=null;
    S.chat=E.clone(r.dialogue||[]);
    if (r.editor) for(const key of ['fur','furEdit','undo','redo','w12s']) if(r.editor[key]!=null) S[key]=E.clone(r.editor[key]);
    E.toast(t('d.loaded')); E.go(isKitchen(S.project) ? 'kitchen' : 'furniture'); } };
  ACT.recdel = el => E.confirm(t('d.delQ'), t('remove'), () => { Store.del(el.dataset.id); E.render(); }, true);
  ACT.newproj = () => E.confirm(t('d.newQ'), t('d.new'), () => { E.resetAIProjectContext(); S.project = E.newProject(); S.chat=[]; S.undo = []; S.redo=[]; S.fur=null; S.furEdit=null; S.w12s=null; S.sel = null; S.stepK = 'consent'; E.render(); });

  /* ================= QUOTATION ================= */
  E.quoteDoc = (p, q, meta) => {
    const c = S.settings.company, K = isKitchen(p) && p.modules.length;
    const terms = (c.terms || '').trim() ? c.terms.split('\n').filter(Boolean).map(esc) : [t('qt.t1')].concat(E.isOfficial('prices') ? [] : [t('qt.t2')], [t('qt.t3'), t('qt.t4')]);
    return `<article class="doc quote"><header class="doc-h">${E.logoHTML(true)}<div><h2>${t('q.docTitle')}</h2><p class="mute">${esc(meta.no || t('q.draft'))} · ${new Date(meta.date || Date.now()).toLocaleDateString(S.lang === 'ar' ? 'ar-JO' : 'en-GB')}</p></div></header>
      <p class="banner ${meta.status === 'approved' ? 'ok' : ''}">${meta.status === 'approved' ? t('q.approvedBanner', { by: esc(meta.approvedBy || '') }) : t('q.banner')}</p>
      <div class="doc-grid"><dl class="dl"><dt>${t('q.customer')}</dt><dd>${esc(custName(p))}</dd><dt>${t('q.ref')}</dt><dd>${esc(p.ref)}</dd><dt>${t('q.no')}</dt><dd>${esc(meta.no || t('q.draft'))}</dd>${K ? `<dt>${t('s.room')}</dt><dd>${ltr(p.room.L + ' × ' + p.room.W + ' cm')} · ${t('s.ceiling')} ${ltr(p.room.H + ' cm')}</dd><dt>${t('s.layout')}</dt><dd>${t('lay.' + p.layout)}</dd>` : ''}</dl>
        <dl class="dl"><dt>${t('k.fronts')}</dt><dd>${esc(L(E.mat(p.cabMat).name))}${p.colour && E.mat(p.cabMat).paint ? ' · ' + esc(L(E.colour(p.colour).name)) : ''}</dd>${K && E.mat(p.counterMat) ? `<dt>${t('k.tops')}</dt><dd>${esc(L(E.mat(p.counterMat).name))}</dd>` : ''}<dt>${t('k.handles')}</dt><dd>${esc(L(E.handle(p.handle).name))}</dd><dt>${t('q.status')}</dt><dd>${t('stat.' + (meta.status || 'draft'))}</dd></dl></div>
      <div class="q-prev">${K ? `<figure>${meta.img ? `<img src="${esc(meta.img)}" alt="">` : E.planSVG(p, { mini: true, px: 380 })}<figcaption class="mute sm">${t('q.prevNote')}</figcaption></figure>` : ''}${(p.furniture || []).slice(0, 2).map(f => `<figure class="fprev">${E.furnSVG(f)}</figure>`).join('')}</div>
      ${linesTable(q, false)}
      <h3>${t('q.terms')}</h3><ul class="plain">${terms.map(x => `<li>${x}</li>`).join('')}</ul>
      <p class="mute sm">${[c.name, c.address, c.phone, c.email, c.website, c.instagram].filter(Boolean).map(esc).join(' · ')}${!c.phone && !c.email ? ' · ' + t('foot.noContact') : ''}</p></article>`;
  };
  E.views.quote = () => {
    const p = S.project; if (!E.hasDesign(p)) return `<section class="band"><div class="page-h"><h1>${t('q.title')}</h1></div><div class="empty-big"><p>${t('q.empty')}</p><div class="row wrap"><a class="btn" href="#kitchen">${t('opt.kitchen')}</a><a class="btn ghost" href="#furniture">${t('opt.furniture')}</a><a class="btn ghost" href="#consult">${t('w.start')}</a></div></div></section>`;
    const q = E.quoteOf(p), rec = S.records.find(r => r.kind === 'quote' && r.pid === p.id && !r.demo);
    const meta = rec ? { no: rec.no, date: rec.created, status: rec.status, approvedBy: rec.approvedBy } : { status: 'draft' };
    return `<section class="band"><div class="page-h row between wrap"><div><h1>${t('q.title')}</h1><p class="mute">${t('q.sub')}</p></div>
      <div class="row wrap"><button class="btn" data-act="qsave">${rec ? t('q.update') : t('q.save')}</button><button class="btn ghost" data-act="qdl">${ic('download')}${t('q.dl')}</button><a class="btn ghost" href="#proposal">${t('pp.title')}</a><button class="btn ghost" data-act="qcopy">${ic('copy')}${t('copy')}</button><a class="btn ghost" href="${esc(E.waLink(E.projectText(p)))}" target="_blank" rel="noopener">${ic('share')}${t('wa.share')}</a></div></div>
      ${p.budget ? `<p class="note">${q.total > p.budget ? t('b.over', { d: money(q.total - p.budget) }) : t('b.under', { d: money(p.budget - q.total) })} · <a href="#options">${t('g.c.options')}</a> · <a href="#kitchen">${t('q.adjust')}</a></p>` : ''}
      <div class="paper">${E.quoteDoc(p, q, meta)}</div><p class="help">${t('q.pdfNote')}</p></section>`;
  };
  ACT.qsave = () => {
    const p = S.project, q = E.quoteOf(p); let rec = S.records.find(r => r.kind === 'quote' && r.pid === p.id && !r.demo);
    const img = (isKitchen(p) && S.k3 && E.K3D.available()) ? '' : '';
    if (!rec) rec = { id: 'q-' + p.id, kind: 'quote', pid: p.id, no: E.nextQuoteNo(), status: 'pending', session: S.session, created: Date.now() };
    if (rec.status === 'approved') { rec.status = 'pending'; rec.approvedBy = ''; E.toast(t('q.reapprove')); }
    Object.assign(rec, { customerName: custName(p), phone: p.customer.contact ? p.customer.phone : '', type: p.type, style: p.style, cabMat: p.cabMat, budget: p.budget, total: q.total, quote: q, project: E.snapshotProject(), img });
    Store.put(rec); E.toast(t('q.saved', { no: rec.no })); E.render();
  };
  ACT.qdl = () => { const p = S.project, q = E.quoteOf(p), rec = S.records.find(r => r.kind === 'quote' && r.pid === p.id); E.saveFile('ELKA-quotation-' + (rec ? rec.no : p.ref) + '.html', E.standalone(t('q.docTitle') + ' ' + (rec ? rec.no : p.ref), E.quoteDoc(p, q, rec ? { no: rec.no, date: rec.created, status: rec.status, approvedBy: rec.approvedBy } : { status: 'draft' }))); };
  ACT.qcopy = () => { const p = S.project, q = E.quoteOf(p); const lines = [t('q.docTitle') + ' — ' + p.ref, t('q.banner'), ''].concat(q.sections.flatMap(s => [L(s.title)].concat(s.lines.map(l => '  ' + L(l.label) + ': ' + money(l.amount))))).concat(['', t('q.install', { p: q.installPct }) + ': ' + money(q.install), t('q.delivery') + ': ' + money(q.delivery), t('q.tax', { p: q.taxPct }) + ': ' + money(q.tax), t('q.total') + ': ' + money(q.total)]); E.copyText(lines.join('\n')); };

  /* ================= MEET A DESIGNER ================= */
  E.views.designer = () => {
    const p = S.project, c = S.settings.company, wa = E.waLink(t('m.waMsg', { ref: p.ref }) + '\n\n' + E.projectText(p), true);
    return `<section class="band"><div class="page-h"><h1>${t('m2.title')}</h1><p class="mute">${t('m2.sub')}</p></div>
      <div class="split"><form class="panel form" id="mform" novalidate>
        <div class="grid2"><label class="fld"><span>${t('q.name.l')}</span><input id="m-name" maxlength="80" autocomplete="name" value="${esc(p.customer.name)}"></label><label class="fld"><span>${t('q.phone')}</span><input id="m-phone" type="tel" inputmode="tel" maxlength="24" value="${esc(p.customer.phone)}"></label></div>
        <fieldset class="fs"><legend>${t('m2.type')}</legend><div class="chips">${['showroom', 'home', 'video'].map((v, i) => `<label class="chip radio"><input type="radio" name="m-type" value="${v}"${i === 0 ? ' checked' : ''}><span>${t('m2.' + v)}</span></label>`).join('')}</div></fieldset>
        <div class="grid2"><label class="fld"><span>${t('m2.date')}</span><input id="m-date" type="date" min="${localDate()}"></label><label class="fld"><span>${t('m2.time')}</span><select id="m-time">${['morning', 'afternoon', 'evening'].map(v => `<option value="${v}">${t('m2.' + v)}</option>`).join('')}</select></label></div>
        <fieldset class="fs"><legend>${t('m2.via')}</legend><div class="chips">${['whatsapp', 'phone', 'email'].map((v, i) => `<label class="chip radio"><input type="radio" name="m-via" value="${v}"${i === 0 ? ' checked' : ''}><span>${t('m2.' + v)}</span></label>`).join('')}</div></fieldset>
        <label class="fld"><span>${t('m2.notes')}</span><textarea id="m-notes" rows="3" maxlength="600"></textarea></label>
        <label class="check"><input type="checkbox" id="m-attach" checked><span>${t('m2.attach')}</span></label>
        <label class="check"><input type="checkbox" id="m-consent"><span>${t('m2.consent')}</span></label>
        <div class="row wrap"><button class="btn" type="submit">${t('m2.submit')}</button>${wa ? `<a class="btn ghost" href="${esc(wa)}" target="_blank" rel="noopener">${ic('share')}${t('m2.wa')}</a>` : ''}</div>
        ${!wa ? `<p class="help">${t('m2.noWa')}</p>` : ''}</form>
      <aside class="panel"><h3>${t('m2.what')}</h3><ul class="plain ticks">${[1, 2, 3, 4].map(i => `<li>${t('m2.w' + i)}</li>`).join('')}</ul>${c.address ? `<p class="mute">${esc(c.address)}</p>` : ''}${c.phone ? `<p>${esc(c.phone)}</p>` : `<p class="mute">${t('foot.noContact')}</p>`}</aside></div></section>`;
  };
  const localDate = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  E.localDate = localDate;
  E.after.designer = () => { const f = $('#mform'); f && f.addEventListener('submit', e => { e.preventDefault();
    const v = id => (($('#' + id) || {}).value || '').trim(), name = v('m-name'), phone = v('m-phone');
    if (!$('#m-consent').checked) { E.toast(t('m2.needConsent')); return; }
    if (!name || !/^[+\d][\d\s-]{6,20}$/.test(phone)) { E.toast(t('m2.needContact')); return; }
    const p = S.project; p.customer.consent = true; p.customer.contact = true; p.customer.name = name; p.customer.phone = phone;
    const rec = { id: E.uid('r-'), kind: 'request', status: 'new', session: S.session, created: Date.now(), customerName: name, phone, type: p.type, style: p.style, cabMat: p.cabMat, budget: p.budget, total: E.quoteOf(p).total,
      req: { meeting: (document.querySelector('input[name=m-type]:checked') || {}).value, date: v('m-date'), time: v('m-time'), via: (document.querySelector('input[name=m-via]:checked') || {}).value, notes: v('m-notes').slice(0, 600) }, project: $('#m-attach').checked ? E.snapshotProject() : null };
    Store.put(rec); E.modal(`<h3 class="mdl-t">${t('m2.doneT')}</h3><p>${t('m2.done')}</p><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`, 'small'); }); };

  /* ================= KIOSK ================= */
  const Kiosk = E.Kiosk = {
    t1: null, t2: null, left: 0,
    on(v) { S.kiosk = v; document.body.classList.toggle('kiosk', v); if (v) { try { const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); r && r.catch && r.catch(() => { }); } catch (e) { } this.poke(); } else { clearTimeout(this.t1); clearInterval(this.t2); $('#idle').hidden = true; } E.render(); },
    poke() { if (!S.kiosk) return; clearTimeout(this.t1); clearInterval(this.t2); const ov = $('#idle'); if (ov && !ov.hidden && ov.dataset.mode === 'warn') ov.hidden = true; this.t1 = setTimeout(() => this.warn(), (S.settings.kioskTimeout || 90) * 1000); },
    warn() { const ov = $('#idle'); this.left = 20; ov.dataset.mode = 'warn'; ov.hidden = false; const draw = () => { ov.innerHTML = `<div class="idle-card"><h2>${t('ki.still')}</h2><p>${t('ki.reset', { n: this.left })}</p><button class="btn big" data-act="kistay">${t('ki.stay')}</button></div>`; }; draw(); this.t2 = setInterval(() => { this.left--; if (this.left <= 0) { clearInterval(this.t2); this.reset(); } else draw(); }, 1000); },
    reset() { E.resetAIProjectContext(); S.project = E.newProject(); S.chat = []; S.photos.forEach(p => { try { URL.revokeObjectURL(p.url); } catch (e) { } }); S.photos = []; S.analysis = null; S.session = E.uid('s'); S.undo = []; S.sel = null; S.fur = null; S.furEdit=null; S.w12s=null; S.redo=[]; S.favs = []; S.compare = []; S.stepK = 'consent'; S.staff.authed = false; S.records = []; if (Store.mode === 'server') { Store.api('/auth/logout', { method: 'POST' }).catch(() => { }); Store.srvLoad(); } E.closeModal(); this.attract(); E.go('welcome'); },
    attract() { const ov = $('#idle'); ov.dataset.mode = 'attract'; ov.hidden = false; ov.innerHTML = `<div class="attract">${heroSVG()}<div class="attract-c">${E.logoHTML(true)}<h1>${t('w.title')}</h1><p>${t('w.lead')}</p><div class="row wrap center"><button class="btn big" data-act="kistart" data-l="en" lang="en">Touch to begin</button><button class="btn big ghost" data-act="kistart" data-l="ar" lang="ar">المس للبدء</button></div></div></div>`; }
  };
  ACT.kistay = () => { $('#idle').hidden = true; Kiosk.poke(); };
  ACT.kistart = el => { $('#idle').hidden = true; E.setLang(el.dataset.l); Kiosk.poke(); };
  ACT.assist = () => { Store.put({ id: E.uid('a-'), kind: 'request', sub: 'assist', status: 'new', session: S.session, created: Date.now(), customerName: t('anon'), type: S.project.type }); E.modal(`<h3 class="mdl-t">${t('ki.assistT')}</h3><p>${t('ki.assist')}</p><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`, 'small'); };

  /* ---------- Global event delegation ---------- */
  function onClick(e) { const a = e.target.closest('[data-act]'); if (!a || a.disabled) return; const fn = ACT[a.dataset.act]; if (!fn) return; if (a.tagName === 'A' || a.type === 'submit') e.preventDefault(); try { fn(a, e); } catch (err) { console.error(err); E.toast(t('err.generic')); } }
  function onChange(e) {
    const el = e.target, p = S.project;
    if (el.dataset.upload === 'photos') { [...el.files].slice(0, 12 - S.photos.length).forEach(f => { if (!/^image\//.test(f.type) || f.size > 25e6) { E.toast(t('err.image')); return; } S.photos.push({ id: E.uid('ph'), url: URL.createObjectURL(f), name: f.name.slice(0, 40), kind: 'room', file: f }); }); p.answered.photos = true; E.render(); return; }
    if (el.dataset.photo) { const ph = S.photos.find(x => x.id === el.dataset.photo); if (ph) ph.kind = el.value; return; }
    if (el.dataset.op) { E.historyKitchenEdit(()=>{ const o = p.room[el.dataset.op][+el.dataset.i]; if (!o) return; const f = el.dataset.f; o[f] = f === 'wall' ? el.value : Math.round(E.num(el.value, o[f])); E.fitOpenings(p); p.answered[el.dataset.op] = true; E.regen(); afterRoomChange(); });return; }
    if (el.dataset.room) { E.historyKitchenEdit(()=>{ const f = el.dataset.room; if (f === 'plumbing') p.room.plumbing = el.value; else { const lim = { L: [150, 1500], W: [150, 1500], H: [200, 450] }[f]; p.room[f] = E.clamp(Math.round(E.num(el.value, p.room[f])), lim[0], lim[1]); E.fitOpenings(p); p.answered[f === 'H' ? 'ceiling' : 'dims'] = true; } E.regen(); afterRoomChange(); });return; }
    if (el.dataset.pf) { E.historyKitchenEdit(()=>{ p[el.dataset.pf] = el.type === 'checkbox' ? el.checked : el.value; E.kRefresh(false); });return; }
    if (el.dataset.sel === 'w') {
      const m = p.modules.find(x => x.id === S.sel);
      if (!m) return;
      const width = Number(el.value);
      const limit = m.type === 'island' ? [120, 300] : [30, 120];
      if (!Number.isInteger(width) || width < limit[0] || width > limit[1]) return;
      const candidate = Object.assign({}, p, { modules: p.modules.map(x => x === m ? { ...x, w: width } : x) });
      const key = v => v.k + ':' + (v.ids || []).slice().sort().join(',');
      const existing = new Set(E.validate(p, 0).filter(v => v.sev === 'err').map(key));
      const newError = E.validate(candidate, 0).find(v => v.sev === 'err' && !existing.has(key(v)));
      if (newError) { el.value = m.w; E.toast(E.vmsg(newError)); return; }
      pushUndo(); m.w = width; p.manual = true; E.kRefresh();
      if (E.Studio) E.Studio.refresh(true);
      return;
    }
    if (el.dataset.fur) { if(E.W12UI?.active?.()){E.W12UI.resizeLegacy(el.dataset.fur,+el.value);E.render();return;} const f = el.dataset.fur, R = E.FCATS[S.fur.cat].rng, lim = { w: [R[0], R[1]], h: [R[2], R[3]], d: [R[4], R[5]] }[f]; S.fur[f] = E.clamp(Math.round(E.num(el.value, S.fur[f])), lim[0], lim[1]); E.render(); return; }
  }
  function onInput(e) { const el = e.target; if (el.dataset.fur && el.type === 'range') { if(!E.W12UI?.active?.())S.fur[el.dataset.fur] = +el.value; const n = el.parentNode.querySelector('input[type=number]'); if (n) n.value = el.value; if(!E.W12UI?.active?.())furRefresh(); } }
  function onKey(e) { if (e.key === 'Escape' && !$('#modal').hidden) E.closeModal(); if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); onClick(e); } }

  /* ---------- Capabilities (each lights up only if this view offers it) ---------- */
  function initCaps() {
    if (E.ENV && E.ENV.mode === 'local') { localCaps(); return; }
    const c = window.claude; if (!c || !c.use) return;
    const re = () => { if (['ai', 'room'].includes(S.route) && !isTyping()) E.render(); };
    c.use('downloads').then(d => { CAP.dl = d; }).catch(() => { });
    c.use('sample').then(async s => { CAP.sample = s; if (s && s.limits) { try { CAP.limits = await s.limits(); } catch (e) { } } re(); }).catch(() => { });
    c.use('dictation').then(d => { CAP.dict = d; re(); }).catch(() => { });
    c.use('tts').then(x => { CAP.tts = x; re(); }).catch(() => { });
  }

  /* Windows showroom: browser downloads, and the computer's own offline voices for reading replies aloud.
     Dictation stays off there, because Edge's speech recognition sends audio to an online service. */
  function localCaps() {
    CAP.dl = { save: async ({ filename, data }) => { const b = data instanceof Blob ? data : new Blob([data], { type: 'application/octet-stream' }); const u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); } };
    if ('speechSynthesis' in window && window.SpeechSynthesisUtterance) CAP.tts = { speak: (text, o) => new Promise((res, rej) => {
      try { const ar = /[\u0600-\u06FF]/.test(text), u = new SpeechSynthesisUtterance(text); u.lang = ar ? 'ar-JO' : 'en-GB';
        const v = speechSynthesis.getVoices().filter(v => v.localService !== false).find(v => v.lang.toLowerCase().startsWith(ar ? 'ar' : 'en'));
        if (v) u.voice = v; u.onend = res; u.onerror = rej; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { rej(e); } }) };
  }

  /* ---------- 3D self-check results are kept so the progress dashboard can show which devices really rendered 3D ---------- */
  E.on3dCheck = res => { try { const L0 = (S.settings.checks3d || []).filter(c => !(c.device === res.device && c.browser === res.browser)); const prev = (S.settings.checks3d || []).find(c => c.device === res.device && c.browser === res.browser);
    S.settings.checks3d = [res].concat(L0).slice(0, 6); if (!prev || prev.ok !== res.ok || res.at - prev.at > 864e5) E.Store.saveSettings(); } catch (e) { } };

  /* ---------- Boot ---------- */
  function boot() {
    E.applySettings(null);
    try { const l = localStorage.getItem('elka.lang'); if (l) S.lang = l; } catch (e) { }
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    S.project = E.newProject();
    document.addEventListener('click', onClick); document.addEventListener('change', onChange); document.addEventListener('input', onInput); document.addEventListener('keydown', onKey);
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, () => Kiosk.poke(), { passive: true }));
    let lp; document.addEventListener('pointerdown', e => { if (S.kiosk && e.target.closest('#brand')) lp = setTimeout(() => E.go('staff'), 900); });
    document.addEventListener('pointerup', () => clearTimeout(lp));
    window.addEventListener('hashchange', E.render);
    const draftKey='elka.recovery.v12';
    try {
      if(performance.getEntriesByType('navigation')[0]?.type==='reload'){
        const saved=JSON.parse(sessionStorage.getItem(draftKey));
        if(saved?.project?.room && Array.isArray(saved.project.modules)){
          for(const key of ['project','session','chat','fur','furEdit','undo','redo','w12s']) if(saved[key]!=null) S[key]=saved[key];
        }
      }
      sessionStorage.removeItem(draftKey);
    }catch{}
    window.addEventListener('pagehide',()=>{
      try{
        if(S.kiosk||!S.project) return sessionStorage.removeItem(draftKey);
        const {project,session,fur,furEdit,undo,redo,w12s}=S;
        const chat=E.persistAIChat();
        sessionStorage.setItem(draftKey,JSON.stringify({project,session,fur,furEdit,undo,redo,w12s,chat}));
      }catch{}
    });
    E.render(); Store.init(); initCaps();
  }
  E.boot = boot;
  if (document.readyState === 'complete') setTimeout(boot, 0); else document.addEventListener('DOMContentLoaded', boot);
})(window.ELKA);
