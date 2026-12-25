/* ELKA AI V12 — interactive furniture editor (wardrobes) and per-cabinet interaction in the kitchen 3D view.
   The 3D view shows the authoritative model; every edit goes through E.W12.apply (validated, undoable).
   Opening doors and drawers, hiding parts and camera moves are inspection states only: they never change the design. */
'use strict';
(function (E) {
  const S = E.S, ACT = E.ACT, W = E.W12, t = (k, v) => E.t(k, v), esc = s => E.esc(String(s == null ? '' : s)), $ = s => document.querySelector(s);
  const cm = mm => { const v = Math.round(mm) / 10; return (Number.isInteger(v) ? v : v.toFixed(1)) + ' cm'; };
  const historyKey=(state=S)=>state.project?.id&&state.fur?.id?JSON.stringify([state.project.id,state.fur.id,state.furEdit||null]):null;
  E.furnitureHistoryKey=historyKey;
  E.furnitureHistorySnapshot=(state=S)=>JSON.stringify({v:2,key:historyKey(state),piece:state.fur,linked:state.furEdit?state.project.furniture.find(f=>f.id===state.furEdit)||null:null});
  const newState=state=>({historyKey:historyKey(state),sel:null,hidden:[],dims:true,clothes:true,mode3d:true,undo:[],redo:[],msg:null,plan:null});
  const st = () => S.w12s?.historyKey===historyKey(S)?S.w12s:(S.w12s=newState(S));
  E.furnitureHistoryCommit=(live,draft)=>{
    const key=historyKey(live);
    if(!key||key!==historyKey(draft)||!live.fur?.w12||!draft.fur?.w12)return;
    const before=E.furnitureHistorySnapshot(live);
    if(before===E.furnitureHistorySnapshot(draft))return;
    const old=live.w12s?.historyKey===key?live.w12s:newState(live);
    draft.w12s={...(draft.w12s?.historyKey===key?draft.w12s:newState(draft)),historyKey:key,undo:[...old.undo.slice(-59),before],redo:[]};
  };
  function pushFurniture(before){const s=st();if(!before||before===E.furnitureHistorySnapshot())return; s.undo.push(before);if(s.undo.length>60)s.undo.shift();s.redo=[];}

  const isW = c => !!c && W.CASE.includes(c.cat), isWard = c => !!c && c.cat === 'wardrobe';
  const active = () => S.route === 'furniture' && isW(S.fur);
  const ctx = () => { const r = (S.project && S.project.room) || {}; return { ceiling: S.project && S.project.type === 'wardrobe' && r.H ? r.H * 10 : null }; };
  function model() { const c = S.fur; if (!isW(c)) return null; if(S.furEdit&&S.furEdit!==c.id)S.furEdit=null;
    if (c.w12 && (c.w12.cat || 'wardrobe') !== c.cat) c.w12 = null;
    if (!c.w12) { const w = W.fromLegacy(c), cx = ctx(); if (cx.ceiling && w.H > cx.ceiling - 20) { w.H = cx.ceiling - 20; w.notes.push('scribe'); } c.w12 = w; W.syncLegacy(c, w); }
    // Old projects and legacy finish selectors stored the quoted choice on c.handle.
    // Reconcile once on entry (and after a legacy selector) before using the model.
    const handle = W.validHandle(c.handle) ? c.handle : W.normalizeHandle(c.w12.handle);
    c.w12.handle = handle; c.handle = handle;
    return c.w12; }
  const chip = (label, act, data, on, extra) => `<button class="chip sm${on ? ' on' : ''}" data-act="${act}"${Object.entries(data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')} aria-pressed="${!!on}"${extra || ''}>${label}</button>`;
  const ib = (act, label, data, icon) => `<button class="btn sm ghost" data-act="${act}"${Object.entries(data || {}).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}>${icon ? icon + ' ' : ''}${label}</button>`;

  /* ---------------- commit / undo ---------------- */
  function commit(ops, okText) {
    const c = S.fur, w = model(), before=E.furnitureHistorySnapshot(), r = W.apply(w, ops, ctx());
    if (!r.ok) { st().msg = { bad: true, text: refusal(r, ops) }; paint(); return r; }
    const s = st();
    c.w12 = r.model; W.syncLegacy(c, c.w12);syncLinked();pushFurniture(before); s.msg = okText ? { text: okText } : null; if (s.sel && !W.find(c.w12, baseId(s.sel)) && !String(s.sel).startsWith('door-')) s.sel = null;
    paint(true); return r;
  }
  const baseId = id => String(id || '').split(':')[0];
  function refusal(r, ops) {
    const o = (Array.isArray(ops) ? ops[0] : ops) || {};
    if (r.reason === 'invalid') return t('w12.refused', { why: r.errors.map(e => vmsg(e)).join(' ') }) + alternatives(r, o);
    if (r.reason === 'drawers.noroom') return t('w12.r.drawersNoRoom', { need: cm(r.detail.need), room: cm(r.detail.room) }) + ' ' + t('w12.alt.drawers');
    return t('w12.r.' + r.reason) !== 'w12.r.' + r.reason ? t('w12.r.' + r.reason) : t('w12.refusedGeneric');
  }
  function alternatives(r, o) { const e = r.errors[0] || {}, alts = [];
    if (e.code === 'rail.drop') alts.push(t('w12.alt.railDrop', { need: cm(e.p.need) }));
    if (e.code === 'shelf.span') alts.push(t('w12.alt.span'));
    if (e.code === 'depth.hang') alts.push(t('w12.alt.depth', { min: cm(e.p.min) }));
    if (e.code === 'item.overlap' || e.code === 'item.outside') alts.push(t('w12.alt.overlap'));
    if (e.code === 'door.wide') alts.push(t('w12.alt.door'));
    return alts.length ? ' ' + alts.join(' ') : ''; }
  function vmsg(v) { const p = Object.assign({}, v.p); Object.keys(p).forEach(k => { if (typeof p[k] === 'number' && !['n', 'th'].includes(k)) p[k] = cm(p[k]); }); if (p.use) p.use = t('w12.g.' + p.use); if (p.k) p.k = t('w12.k.' + p.k); if (p.a) p.a = t('w12.k.' + p.a); if (p.b) p.b = t('w12.k.' + p.b); return t('w12.v.' + v.code, p); }
  const syncLinked = () => { const i=S.project.furniture.findIndex(f=>f.id===S.furEdit); if(i>=0&&S.fur?.id===S.furEdit) S.project.furniture[i]=E.clone(S.fur); };
  const fhd0 = ACT.fhd;
  ACT.fhd = el => {
    if (!active()) return fhd0(el);
    const handle = el.dataset.v;
    if (!W.validHandle(handle) || model().handle === handle) return;
    const r = commit({ op: 'set', handle }, t('w12.updated'));
    if (r.ok) syncLinked();
    return r;
  };
  function travelW12(from,to){
    if(!active()||E.Agent?.busy?.())return false;
    const s=st(),stack=s[from],other=s[to];if(!stack.length||!S.fur?.w12)return false;
    let next;try{next=JSON.parse(stack.at(-1));if(next?.v!==2||next.key!==historyKey(S)||next.piece?.id!==S.fur.id||next.piece.cat!==S.fur.cat||!next.piece.w12||W.errors(next.piece.w12,ctx()).length)return false;}catch{return false;}
    const i=S.furEdit?S.project.furniture.findIndex(f=>f.id===S.furEdit):-1;
    if(S.furEdit&&(i<0||next.linked?.id!==S.furEdit||next.linked.cat!==S.fur.cat))return false;
    const before=E.furnitureHistorySnapshot();stack.pop();other.push(before);if(other.length>60)other.shift();
    S.fur=E.clone(next.piece);if(i>=0)S.project.furniture[i]=E.clone(next.linked);
    s.sel=null;s.msg={text:t(from==='undo'?'w12.undone':'w12.redone')};
    S.aiContextEpoch=(S.aiContextEpoch||0)+1;S.libPlacement=null;
    if(S.aiPending){const m=S.chat.find(x=>x.id===S.aiPending.msgId);if(m?.confirm)m.confirm.done='superseded';S.aiPending=null;E.Agent?.paint?.();}
    E.render();return true;
  }
  ACT.w12undo=()=>travelW12('undo','redo');
  ACT.w12redo=()=>travelW12('redo','undo');
  // Legacy controls capture full piece before changing fields, then reconcile atomically.
  for(const name of ['fstep','fdoor','ftog','fmat','fcol']){
    const previous=ACT[name];ACT[name]=el=>{
      if(!active())return previous(el);
      if(E.Agent?.busy?.())return false;
      model();const before=E.furnitureHistorySnapshot();
      previous(el);syncLinked();pushFurniture(before);paint(true);return true;
    };
  }
  const fcat0=ACT.fcat,fedit0=ACT.fedit,freset0=ACT.freset,fdel0=ACT.fdel,fadd0=ACT.fadd;
  ACT.fcat=el=>{if(!W.CASE.includes(el.dataset.v)||S.fur?.cat===el.dataset.v)return;const go=()=>{E.resetAIProjectContext();S.w12s=null;fcat0(el);};if(active()&&!S.furEdit&&st().undo.length)E.confirm(S.lang==='ar'?'استبدال القطعة غير المضافة؟':'Replace the unsaved furniture piece?',S.lang==='ar'?'استبدال':'Replace',go);else go();};
  ACT.fedit=el=>{if(S.furEdit===el.dataset.id)return;const go=()=>{E.resetAIProjectContext();S.w12s=null;fedit0(el);};if(active()&&!S.furEdit&&st().undo.length)E.confirm(S.lang==='ar'?'استبدال القطعة غير المضافة؟':'Replace the unsaved furniture piece?',S.lang==='ar'?'استبدال':'Replace',go);else go();};
  ACT.freset=()=>{const go=()=>{E.resetAIProjectContext();S.w12s=null;freset0();};if(active()&&!S.furEdit&&st().undo.length)E.confirm(S.lang==='ar'?'استبدال القطعة غير المضافة؟':'Replace the unsaved furniture piece?',S.lang==='ar'?'استبدال':'Replace',go);else go();};
  ACT.fdel=el=>{if(S.furEdit===el.dataset.id){E.resetAIProjectContext();S.w12s=null;}fdel0(el);};
  ACT.fadd=()=>{if(!active())return fadd0();if(E.Agent?.busy?.())return false;model();if(W.errors(S.fur.w12,ctx()).length)return E.toast(t('w12.refusedGeneric'));
    if(S.furEdit){syncLinked();E.toast(t('f.updated'));}
    else {if(!S.project.modules.length&&!S.project.furniture.length){S.project.type=S.fur.cat;S.project.draft=false;}if(S.project.furniture.some(f=>f.id===S.fur.id))S.fur.id=E.uid('f');S.project.furniture.push(E.clone(S.fur));S.furEdit=S.fur.id;S.w12s=null;E.toast(t('f.added'));}
    E.render();
  };


  /* ---------------- views ---------------- */
  const sel = () => { const s = st(); if (!s.sel) return null; if (String(s.sel).startsWith('door-')) { const d = W.doorsOf(model()).find(x => x.id === s.sel); return d ? { kind: d.k === 'slide' ? 'slide' : 'door', door: d } : null; } const f = W.find(model(), baseId(s.sel)); return f ? (f.item ? { kind: f.item.k, item: f.item, sec: f.sec } : { kind: 'section', sec: f.sec }) : null; };
  function inspector() {
    const w = model(), x = sel(), ih = W.innerH(w), up = (id, d) => `<div class="w12-nudge" role="group" aria-label="${t('w12.position')}">${[-50, -10, 10, 50].map(v => `<button class="ib" data-act="w12move" data-id="${id}" data-d="${v}" aria-label="${t(v > 0 ? 'w12.up' : 'w12.down')} ${Math.abs(v / 10)} cm">${v > 0 ? '▲' : '▼'}${Math.abs(v / 10)}</button>`).join('')}</div>`;
    const num = (lab, act, id, val, min, max, unit) => `<label class="w12-num"><span>${lab}</span><input type="number" inputmode="decimal" data-w12in="${act}" data-id="${id || ''}" value="${val}" min="${min}" max="${max}" step="0.5"><em>${unit || 'cm'}</em></label>`;
    const common = id => `<div class="row wrap gap">${ib('w12dup', t('w12.duplicate'), { id })}${ib('w12hide', t('w12.hide'), { id })}${ib('w12del', t('remove'), { id })}</div>`;
    if (!x) return `<h3>${t('w12.whole')}</h3><p class="mute sm">${t('w12.tapHint')}</p>
      <div class="w12-grid3">${num(t('f.w'), 'W', '', w.W / 10, 40, 600)}${num(t('f.h'), 'H', '', w.H / 10, 60, 300)}${num(t('f.d'), 'D', '', w.D / 10, 30, 80)}</div>
      <p class="sm mute">${t('w12.inner', { h: cm(ih), d: cm(W.innerD(w)) })}</p>
      <div class="chips tight">${['hinged', 'sliding', 'glass', 'open'].map(v => chip(t('door.' + v), 'w12set', { k: 'doors', v }, w.doors === v)).join('')}</div>
      <div class="chips tight">${chip(t('f.led'), 'w12set', { k: 'light', v: w.light ? '' : '1' }, w.light)}${chip(t('w12.mirror'), 'w12set', { k: 'mirror', v: w.mirror ? '' : '1' }, w.mirror)}</div>
      <div class="row wrap gap">${ib('w12addsec', t('w12.addSection'))}</div>`;
    if (x.kind === 'section') { const s = x.sec, i = w.sections.indexOf(s);
      return `<h3>${t('w12.section', { n: i + 1 })}</h3>${num(t('w12.width'), 'secW', s.id, s.w / 10, 15, 120)}
        <div class="row wrap gap">${ib('w12secmove', '◀ ' + t('w12.left'), { id: s.id, d: -1 })}${ib('w12secmove', t('w12.right') + ' ▶', { id: s.id, d: 1 })}</div>
        <p class="sm mute">${t('w12.presets')}</p><div class="chips tight">${(isWard(S.fur) ? ['long', 'double', 'short', 'shelves', 'shoes', 'bags'] : ['cupboard', 'display', 'pedestal', 'books', 'media', 'knee']).map(k => chip(t('w12.p.' + k), 'w12preset', { id: s.id, v: k }, s.kind === k)).join('')}</div>
        <p class="sm mute">${t('w12.addInside')}</p><div class="chips tight">${(isWard(S.fur) ? ['shelf', 'rail', 'drawers', 'shoe', 'trouser', 'bag'] : ['shelf', 'drawers']).map(k => chip('+ ' + t('w12.k.' + k), 'w12add', { id: s.id, v: k })).join('')}</div>
        <div class="row wrap gap">${ib('w12dupsec', t('w12.duplicate'), { id: s.id })}${ib('w12delsec', t('remove'), { id: s.id })}</div>`; }
    if (x.kind === 'door' || x.kind === 'slide') { const d = x.door, h = w.H - w.plinth, n = E.KB.hinges(h), open = E.K3D && E.K3D.scene() && (E.K3D.scene().picks || []).find(p => p.id === d.id);
      return `<h3>${t(x.kind === 'slide' ? 'w12.k.slide' : 'w12.k.door')}</h3><p class="sm">${t('w12.doorSize', { w: cm(d.w), h: cm(h) })}</p>
        <div class="chips tight">${['hinged', 'sliding', 'glass', 'open'].map(v => chip(t('door.' + v), 'w12set', { k: 'doors', v }, w.doors === v)).join('')}</div>
        ${x.kind === 'door' && d.n === 1 ? `<div class="chips tight">${['left', 'right'].map(v => chip(t('w12.hinge.' + v), 'w12hinge', { id: d.sec, v }, d.hinge === v)).join('')}</div>` : ''}
        ${x.kind === 'door' && n ? `<p class="sm mute">${t('w12.hinges', { n })} <span class="tag">${t('w12.kb.hardware')}</span></p>` : ''}
        <div class="chips tight">${(E.HANDLES || []).map(hd => chip(esc(E.L(hd.name)), 'fhd', { v: hd.id }, w.handle === hd.id)).join('')}</div>
        ${x.kind === 'slide' ? '<p class="sm mute">' + esc(E.L({ en: 'Sliding handle preview only: confirm the selected hardware and track compatibility with the workshop.', ar: 'عرض توضيحي للمقبض: يجب التأكد من توافق المقبض والسكة مع ورشة التصنيع.' })) + '</p>' : ''}
        <div class="row wrap gap">${open && open.g ? ib('w12open', t(E.K3D.groupOpen(open.g) ? 'w12.close' : 'w12.open'), { g: open.g }) : ''}${ib('w12hide', t('w12.hide'), { id: d.id })}</div>`; }
    const it = x.item, sec = x.sec, its = W.sorted(sec), i = its.indexOf(it), below = its[i - 1], above = its[i + 1], top = it.y + W.ITEM_H(it);
    const fromFloor = num(t('w12.fromFloor'), 'floorY', it.id, (W.base(w) + w.t + it.y) / 10, 0, 300);
    const gaps = `${below ? num(t('w12.gapBelow'), 'gapBelow', it.id, (it.y - below.y - W.ITEM_H(below)) / 10, 0, 250) : ''}${above ? num(t('w12.gapAbove'), 'gapAbove', it.id, (above.y - top) / 10, 0, 250) : ''}`;
    let body = '';
    if (it.k === 'shelf') body = `<div class="chips tight" aria-label="${t('w12.thickness')}">${[18, 25, 36].map(v => chip(v + ' mm', 'w12th', { id: it.id, v }, (it.th || 18) === v)).join('')}</div><p class="sm mute">${t('w12.span', { w: cm(sec.w) })}</p>`;
    if (it.k === 'rail') { const drop = W.railDrop(it), clear = it.y - (below ? below.y + W.ITEM_H(below) : 0);
      body = `<p class="sm ${clear >= drop ? 'ok' : 'w-err'}">${t('w12.clear', { have: cm(clear), need: cm(drop), use: t('w12.g.' + (it.use || 'shirts')) })}</p>
        <div class="chips tight">${E.KB.GARMENTS.concat(['child']).map(g => chip(t('w12.g.' + g), 'w12use', { id: it.id, v: g }, it.use === g)).join('')}</div>
        <div class="row wrap gap">${ib('w12long', t('w12.makeLong'), { id: it.id })}${ib('w12add', t('w12.drawersBelow'), { id: sec.id, v: 'drawersUnder', rail: it.id })}</div>`; }
    if (it.k === 'drawers') { const nl = E.KB.drawerNL(W.innerD(w)), g = drawerGroup(it.id);
      body = `<div class="stepper"><span>${t('f.drawers')}</span><button class="ib" data-act="w12dn" data-id="${it.id}" data-d="-1">−</button><b>${it.n}</b><button class="ib" data-act="w12dn" data-id="${it.id}" data-d="1">+</button></div>
        ${num(t('w12.bankH'), 'bankH', it.id, it.h / 10, 10, 150)}<p class="sm mute">${nl ? t('w12.runner', { nl }) : t('w12.v.drawer.depth', { d: cm(W.innerD(w)) })} <span class="tag">${t('w12.kb.hardware')}</span></p>
        ${g ? ib('w12open', t(E.K3D.groupOpen(g) ? 'w12.close' : 'w12.showInside'), { g }) : ''}`; }
    if (it.k === 'shoe') body = `<div class="stepper"><span>${t('w12.tiers')}</span><button class="ib" data-act="w12tier" data-id="${it.id}" data-d="-1">−</button><b>${it.n}</b><button class="ib" data-act="w12tier" data-id="${it.id}" data-d="1">+</button></div>`;
    return `<h3>${t('w12.k.' + it.k)}</h3>${fromFloor}${gaps}${up(it.id)}${body}${common(it.id)}`;
  }
  const drawerGroup = id => { const sc = E.K3D && E.K3D.scene(); const p = sc && (sc.picks || []).find(x => x.item === id && x.kind === 'drawer' && x.g); return p ? p.g : null; };
  function checks() { const v = W.validate(model(), ctx()), lv = { err: 0, warn: 1, info: 2 };
    const li = v.sort((a, b) => lv[a.sev] - lv[b.sev]).map(x => { const e = x.kb && E.KB.get(x.kb); return `<li class="w-${x.sev}"${x.id ? ` data-act="w12sel" data-id="${esc(x.id)}" role="button" tabindex="0"` : ''}>${esc(vmsg(x))}${e ? ` <span class="kbref" title="${esc(e.src.map(s => s.t).join(' · '))}">${t('w12.kb.' + e.cat)}</span>` : ''}</li>`; }).join('');
    return `<h3>${t('w12.checks')}</h3><ul class="w12-chk">${li}</ul><p class="help">${t('w12.reviewNote')}</p>`; }
  function elevSVG(w) { const sc = w.W > 3000 ? 0.1 : w.W < 1300 ? 0.25 : 0.14, Wd = w.W * sc, Hd = w.H * sc, y0 = (W.base(w) + w.t) * sc, s = st(); let g = `<rect x="0" y="0" width="${Wd}" height="${Hd}" class="e-car"/>`;
    w.sections.forEach((se, i) => { const x0 = W.secX(w, i) * sc, sw = se.w * sc; g += `<rect x="${x0}" y="${w.t * sc}" width="${sw}" height="${Hd - y0 - w.t * sc}" class="e-sec${s.sel === se.id ? ' on' : ''}" data-act="w12sel" data-id="${se.id}"/>`;
      se.items.forEach(it => { const y = Hd - y0 - (it.y + W.ITEM_H(it)) * sc, h = W.ITEM_H(it) * sc, on = s.sel && baseId(s.sel) === it.id ? ' on' : '';
        if (it.k === 'rail') { g += `<line x1="${x0 + 2}" x2="${x0 + sw - 2}" y1="${y + h / 2}" y2="${y + h / 2}" class="e-rail${on}" data-act="w12sel" data-id="${it.id}"/><rect x="${x0 + 6}" y="${y + h / 2 + 2}" width="${sw - 12}" height="${W.railDrop(it) * sc * 0.92}" class="e-hang"/>`; }
        else g += `<rect x="${x0 + 1}" y="${y}" width="${sw - 2}" height="${Math.max(h, 1.6)}" class="e-${it.k}${on}" data-act="w12sel" data-id="${it.id}"/>${it.k === 'drawers' ? Array.from({ length: it.n - 1 }, (_, k) => `<line x1="${x0 + 1}" x2="${x0 + sw - 1}" y1="${y + h * (k + 1) / it.n}" y2="${y + h * (k + 1) / it.n}" class="e-line"/>`).join('') : ''}`; }); });
    g += `<text x="${Wd / 2}" y="${Hd + 14}" class="e-dim">${cm(w.W)}</text><text x="${-6}" y="${Hd / 2}" class="e-dim" transform="rotate(-90 -6 ${Hd / 2})">${cm(w.H)}</text>`;
    return `<svg viewBox="-20 -6 ${Wd + 30} ${Hd + 26}" class="w12-elev" role="img" aria-label="${t('w12.elev')}">${g}</svg>`; }
  function planner() { const s = st(), p = s.plan || (s.plan = { who: 'adult', a: W.blankProfile(), b: W.blankProfile() });
    const col = (k, pr) => `<div class="w12-pcol">${E.KB.GARMENTS.map(g => `<label class="w12-num sm"><span>${t('w12.g.' + g)}</span><input type="number" min="0" max="200" inputmode="numeric" data-w12plan="${k}.items.${g}" value="${pr.items[g] || ''}" placeholder="0"></label>`).join('')}
      ${[['folded', 'w12.q.folded'], ['shoes', 'w12.q.shoes'], ['bags', 'w12.q.bags']].map(([f, l]) => `<label class="w12-num sm"><span>${t(l)}</span><input type="number" min="0" max="200" inputmode="numeric" data-w12plan="${k}.${f}" value="${pr[f] || ''}" placeholder="0"></label>`).join('')}
      <div class="chips tight">${[['accessories', 'w12.q.acc'], ['jewellery', 'w12.q.jew'], ['seasonal', 'w12.q.season']].map(([f, l]) => chip(t(l), 'w12ptog', { f: k + '.' + f }, pr[f])).join('')}</div></div>`;
    return `<details class="ctl w12-plan"${s.planOpen ? ' open' : ''}><summary>${t('w12.planT')}</summary><p class="sm mute">${t('w12.planHelp')}</p>
      <div class="chips tight">${['adult', 'child', 'shared'].map(v => chip(t('w12.who.' + v), 'w12who', { v }, p.who === v)).join('')}</div>
      ${p.who === 'shared' ? `<div class="w12-two"><div><b>${t('w12.person', { n: 1 })}</b>${col('a', p.a)}</div><div><b>${t('w12.person', { n: 2 })}</b>${col('b', p.b)}</div></div>` : col('a', p.a)}
      <button class="btn" data-act="w12plan">${t('w12.planGo')}</button></details>`; }
  function catPlanner(c) { const qs = W.CATQ[c.cat] || [], a = (st().cplan = st().cplan && st().cplan.cat === c.cat ? st().cplan : { cat: c.cat, v: {} }).v;
    return `<details class="ctl w12-plan"${st().planOpen ? ' open' : ''}><summary>${t('w12.cplanT')}</summary><p class="sm mute">${t('w12.cplanHelp.' + c.cat)}</p>
      ${qs.map(([k, d, mn, mx]) => mx === 1 && mn === 0 ? chip(t('w12.cq.' + k), 'w12cq', { k }, (a[k] != null ? a[k] : d) == 1) : `<label class="w12-num sm"><span>${t('w12.cq.' + k)}</span><input type="number" min="${mn}" max="${mx}" inputmode="numeric" data-w12cq="${k}" value="${a[k] != null ? a[k] : d}"></label>`).join('')}
      <button class="btn" data-act="w12cplan">${t('w12.planGo2')}</button></details>`; }
  ACT.w12cq = el => { const a = st().cplan.v, k = el.dataset.k, d = ((W.CATQ[S.fur.cat] || []).find(x => x[0] === k) || [0, 0])[1]; a[k] = (a[k] != null ? a[k] : d) == 1 ? 0 : 1; st().planOpen = true; E.render(); };
  ACT.w12cplan = () => { const s = st(), w = model(), nw = W.planCat(S.fur.cat, { W: w.W, H: w.H, D: w.D, handle: w.handle }, s.cplan.v), errs = W.errors(nw, ctx());
    if (errs.length) { s.msg = { bad: true, text: t('w12.planBad', { why: errs.map(vmsg).join(' ') }) }; paint(false); return; }
    const before=E.furnitureHistorySnapshot();S.fur.w12=nw;W.syncLegacy(S.fur,nw);syncLinked();pushFurniture(before); s.sel = null; s.planOpen = false;
    s.msg = { text: t('w12.planned2') + ' ' + (nw.planWhy || []).map(x => t('w12.why.' + x.k, { mm: x.mm ? cm(x.mm) : '', n: x.n || '' })).join(' ') }; E.render(); };
  ACT.w12max = () => {
    const stage = $('.w12-stage');
    if (!stage) return;
    const s = st();
    s.expanded = !s.expanded;
    stage.classList.toggle('w12-expanded', s.expanded);
    const button = stage.querySelector('[data-act=w12max]');
    button.setAttribute('aria-pressed', String(s.expanded));
    button.textContent = t(s.expanded ? 'ws.min' : 'ws.max');
  };
  document.addEventListener('keydown',event=>{if(!active()||!(event.ctrlKey||event.metaKey)||event.altKey||event.defaultPrevented||event.target?.closest?.('input,textarea,select,[contenteditable=true]')||document.querySelector('#modal:not([hidden]),#vo:not([hidden])'))return;const k=event.key.toLowerCase();if(k==='z'||k==='y'){if((k==='y'||event.shiftKey?ACT.w12redo():ACT.w12undo()))event.preventDefault();}});
  document.addEventListener('keydown', event => {
    const stage = $('.w12-expanded');
    if (!stage || document.querySelector('#modal:not([hidden]), #vo:not([hidden])')) return;
    if (event.key === 'Escape') {
      ACT.w12max();
      stage.querySelector('[data-act=w12max]').focus();
    }
    if (event.key !== 'Tab') return;
    const controls = [...stage.querySelectorAll('button:not(:disabled), input:not(:disabled)')].filter(el => el.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (!first) return;
    if (!stage.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });
  function toolbar() { const s = st(), v = (k, l) => `<button data-act="w12view" data-v="${k}">${t(l)}</button>`;
    return `<div class="ws-tool w12-tools" role="toolbar" aria-label="${t('ws.tools')}">
      <div class="seg sm" role="group" aria-label="${t('f.inside')}"><button class="${!S.interior ? 'on' : ''}" data-act="fint" data-v="0">${t('f.front')}</button><button class="${S.interior ? 'on' : ''}" data-act="fint" data-v="1">${t('f.inside')}</button></div>
      <div class="seg sm" role="tablist"><button role="tab" class="${!s.mode3d ? 'on' : ''}" data-act="w12mode" data-v="2" aria-selected="${!s.mode3d}">${t('k.2d')}</button><button role="tab" class="${s.mode3d ? 'on' : ''}" data-act="w12mode" data-v="3" aria-selected="${s.mode3d}">${t('k.3d')}</button></div>
      ${s.mode3d ? `<div class="seg sm" role="group" aria-label="${t('p3.views')}">${v('persp', 'w12.vPersp')}${v('front', 'k.vFront')}${v('side', 'w12.vSide')}${v('top', 'k.vTop')}</div><button class="btn sm ghost" data-act="w12view" data-v="auto">${t('w12.reset')}</button>
      <button class="btn sm ghost" data-act="w12openall">${t('w12.openAll')}</button><button class="btn sm ghost" data-act="w12closeall">${t('w12.closeAll')}</button>` : ''}
      <button class="btn sm ghost${s.dims ? ' on2' : ''}" data-act="w12dims" aria-pressed="${s.dims}">${t('w12.dims')}</button>${s.mode3d ? `<button class="btn sm ghost${s.clothes ? ' on2' : ''}" data-act="w12clothes" aria-pressed="${s.clothes}">${t(isWard(S.fur) ? 'w12.clothes' : 'w12.contents')}</button>` : ''}
      ${s.hidden.length ? `<button class="btn sm ghost" data-act="w12showall">${t('w12.showAll', { n: s.hidden.length })}</button>` : ''}
      ${s.mode3d ? `<button class="btn sm ghost" data-act="w12still">${t('w12.still')}</button><button class="btn sm ghost" data-act="w12blend">${t('w12.blend')}</button>` : ''}
      <span class="grow"></span><button type="button" class="btn sm ghost" data-act="w12max" aria-pressed="${!!s.expanded}">${t(s.expanded ? 'ws.min' : 'ws.max')}</button><button class="ib" data-act="w12undo" aria-label="${t('ws.undo')}" ${s.undo.length ? '' : 'disabled'}>↶</button><button class="ib" data-act="w12redo" aria-label="${t('w12.redo')}" ${s.redo.length ? '' : 'disabled'}>↷</button></div>`; }

  const catLabel={wardrobe:['Wardrobe / built-in closet','خزانة ملابس / خزانة مدمجة'],tv:['TV / media unit','وحدة تلفزيون'],living:['Display cabinet','خزانة عرض'],dining:['Dining sideboard','بوفيه غرفة الطعام'],bedroom:['Bedside cabinet','كومودينو'],office:['Desk','مكتب'],dressing:['Dressing table','تسريحة'],shelving:['Bookcase','مكتبة ورفوف'],storage:['Storage cabinet','خزانة تخزين'],custom:['Custom cabinetry','خزائن حسب الطلب']};
  const local=(en,ar)=>S.lang==='ar'?ar:en;
  function furniturePicker(c){return `<details class="w12-library" open><summary>${local('Editable furniture library','مكتبة الأثاث القابل للتعديل')}</summary><p class="mute">${local('Choose a real cabinet or storage template, then edit its dimensions, finish and interior. Add your piece before choosing another.','اختر قالب خزانة أو وحدة تخزين حقيقية ثم عدّل القياسات والخامات والتقسيمات. أضف القطعة قبل اختيار أخرى.')}</p><div class="w12-library-grid">${Object.entries(catLabel).filter(([k])=>W.CAT[k]&&E.FCATS[k]).map(([k,v])=>`<button type="button" data-act="fcat" data-v="${k}" aria-pressed="${c.cat===k}"><b>${esc(local(...v))}</b></button>`).join('')}</div></details>`;}
  const starterLabels={
    dress:[['Long-dress gallery','خزانة الفساتين الطويلة'],['Long hanging surrounded by open shelves','تعليق طويل محاط برفوف مفتوحة']],
    balanced:[['Everyday wardrobe','خزانة الاستخدام اليومي'],['Shelves, long dresses and short hanging','رفوف وتعليق للفساتين الطويلة والملابس القصيرة']],
    hanging:[['Tailored collection','خزانة التعليق'],['One long-hanging zone and short-hanging sections','قسم تعليق طويل وأقسام لتعليق الملابس القصيرة']]
  };
  function starterGallery(){return `<div class="w12-starters"><h2>${local('Wardrobe design starters','قوالب تصميم خزائن الملابس')}</h2><p class="mute">${local('Editable interior layouts, no AI required. No drawers. Keep your selected dimensions and finishes.','تقسيمات داخلية قابلة للتعديل دون ذكاء اصطناعي. بلا أدراج، مع الحفاظ على القياسات والخامات المختارة.')}</p><div class="w12-starter-grid">${W.STARTERS.map(key=>`<button type="button" data-act="w12starter" data-v="${key}"><b>${local(...starterLabels[key][0])}</b><small>${local(...starterLabels[key][1])}</small><span>${local('Review layout & estimate','راجع التقسيم والتقدير')} →</span></button>`).join('')}</div></div>`;}
  ACT.w12starter=el=>{
    if(!active()||!isWard(S.fur)||E.Agent?.busy?.())return false;
    const key=el.dataset.v,w=model(),before=E.furnitureHistorySnapshot(),r=W.starter(w,key,ctx());
    if(!r.ok){st().msg={bad:true,text:local('This starter does not fit the current dimensions. Your design is unchanged.','هذا القالب لا يناسب القياسات الحالية. لم يتغير تصميمك.')+' '+(r.errors||[]).map(vmsg).join(' ')};paint(false);return false;}
    const candidate=E.clone(S.fur);candidate.w12=r.model;W.syncLegacy(candidate,r.model);
    const estimate=E.m(E.furnitureLines(candidate).reduce((n,l)=>n+l.amount,0));
    E.confirm(local('Replace the interior with this starter? Current dimensions and finishes stay unchanged. Illustrative piece estimate: ','استبدال التقسيم الداخلي بهذا القالب؟ ستبقى القياسات والخامات الحالية دون تغيير. التقدير الإرشادي للقطعة: ')+estimate,local('Apply editable layout','طبّق التقسيم القابل للتعديل'),()=>{
      if(!active()||E.Agent?.busy?.()||before!==E.furnitureHistorySnapshot())return false;
      S.fur=candidate;syncLinked();pushFurniture(before);
      const s=st();s.sel=null;s.hidden=[];s.msg={text:local('Starter applied. Edit individual sections or use Undo.','تم تطبيق القالب. عدّل الأقسام أو استخدم التراجع.')};
      S.aiContextEpoch=(S.aiContextEpoch||0)+1;
      if(S.aiPending){const m=S.chat.find(x=>x.id===S.aiPending.msgId);if(m?.confirm)m.confirm.done='superseded';S.aiPending=null;E.Agent?.paint?.();}
      E.render();return true;
    });
  };
  function savedPieces(){const pieces=S.project.furniture||[];return `<h3>${t('f.inProject')}</h3>${pieces.length?`<ul class="flist">${pieces.map(f=>`<li><span><b>${esc(E.L(E.FNAME[f.cat]))}</b> · <span dir="ltr">${f.w12?[f.w12.W,f.w12.H,f.w12.D].join(' × ')+' mm':[f.w,f.h,f.d].join(' × ')+' cm'}</span></span><b>${esc(E.m(E.furnitureLines(f).reduce((n,l)=>n+l.amount,0)))}</b><button class="btn quiet sm" data-act="fedit" data-id="${esc(f.id)}" ${S.furEdit===f.id?'disabled':''}>${t('edit')}</button><button class="ib" data-act="fdel" data-id="${esc(f.id)}" aria-label="${t('remove')}">×</button></li>`).join('')}</ul>`:`<p class="mute">${t('f.none')}</p>`}`;}
  function view0(c) {
    const w = model(), s = st();
    return `<section class="band studio w12"><div class="page-h"><h1>${isWard(c) ? t('w12.title') : t('w12.titleCat', { c: esc(E.L(E.FNAME[c.cat])) })}</h1><p class="mute">${t('w12.sub')}</p><span class="tag">V15 · ${local('Furniture editor','محرر الأثاث')}</span></div>
      ${furniturePicker(c)}${isWard(c)?starterGallery():''}<div class="panel w12-saved" id="w12SavedPieces">${savedPieces()}</div>
      <div class="w12-grid"><div class="w12-stage${s.expanded ? ' w12-expanded' : ''}">${toolbar()}
        <div class="w12-view" id="w12v">${s.mode3d ? '' : elevSVG(w)}<svg class="w12-dim" id="w12dim" aria-hidden="true"></svg>${!S.w12hintOff ? `<div class="w12-hint" role="note"><span>${t('w12.hint')}</span><button class="ib" data-act="w12hintx" aria-label="${t('close')}">×</button></div>` : ''}</div>
        <div class="w12-msg" id="w12msg" aria-live="polite"></div>
        <form class="w12-cmd" id="w12cmd"><label class="sr" for="w12-in">${t('w12.cmdLabel')}</label><input id="w12-in" autocomplete="off" placeholder="${esc(t('w12.cmdPh'))}"><button type="button" class="ib" data-act="vmode" data-v="live" aria-label="${t('vo.m.live')}">${E.ic('mic')}</button><button class="btn sm">${t('ai.send')}</button></form></div>
        <aside class="w12-side"><div class="est-card" id="fEst"></div><div class="panel w12-insp" id="w12insp"></div>
          <details class="ctl"${st().sizeOpen === false ? '' : ' open'}><summary>${t('f.size')}</summary>${[['w', 'f.w', 0, 1], ['h', 'f.h', 2, 3], ['d', 'f.d', 4, 5]].map(([f, l, a, b2]) => { const R = E.FCATS[c.cat].rng; return `<div class="rng"><label for="f-${f}">${t(l)}</label><input type="range" id="f-${f}" min="${R[a]}" max="${R[b2]}" step="5" value="${c[f]}" data-fur="${f}"><input type="number" inputmode="numeric" min="${R[a]}" max="${R[b2]}" step="5" value="${c[f]}" data-fur="${f}" aria-label="${t(l)}"><span>cm</span></div>`; }).join('')}</details><div class="panel" id="w12chk"></div>${isWard(c) ? planner() : catPlanner(c)}
          <details class="ctl" open><summary>${t('f.layout')}</summary>${[['sections', 'f.sections'], ['drawers', 'f.drawers'], ['shelves', 'f.shelves']].map(([f, l]) => `<div class="stepper"><span>${t(l)}</span><button class="ib" data-act="fstep" data-f="${f}" data-d="-1" aria-label="−">−</button><b>${c[f]}</b><button class="ib" data-act="fstep" data-f="${f}" data-d="1" aria-label="+">+</button></div>`).join('')}
            <div class="chips tight">${['hinged', 'sliding', 'glass', 'open'].map(v => chip(t('door.' + v), 'fdoor', { v }, c.doors === v)).join('')}</div>
            <div class="chips tight">${[['rail', 'f.rail'], ['shoe', 'f.shoe'], ['led', 'f.led']].map(([f, k]) => chip(t(k), 'ftog', { f }, c[f])).join('')}</div></details>
          <details class="ctl"><summary>${t('k.finishes')}</summary><div class="chips tight">${E.cfg.mats.filter(x => x.use.includes('cab')).map(x => chip(esc(E.L(x.name)), 'fmat', { v: x.id }, c.mat === x.id)).join('')}</div></details>
          <div class="row wrap k-act"><button class="btn" data-act="fadd">${S.furEdit ? t('f.update') : t('f.add')}</button><a class="btn ghost" href="#quote">${t('k.quote')}</a></div></aside></div></section>`;
  }
  /* ---------------- painting ---------------- */
  let raf = 0;
  function paint(rebuild) { if (S.previewingAI || !active()) return; const s = st(), w = model();
    const ins = $('#w12insp'); if (ins) ins.innerHTML = inspector(); const ch = $('#w12chk'); if (ch) ch.innerHTML = checks();
    const m=$('#w12msg');if(m){m.className='w12-msg'+(s.msg?.bad?' bad':'');m.textContent=s.msg?.text||'';const pending=S.aiPending&&S.chat.find(x=>x.id===S.aiPending.msgId);if(pending&&E.msgCards)m.insertAdjacentHTML('beforeend',E.msgCards(pending));}
    const tb = $('.w12-tools'); if (tb) tb.outerHTML = toolbar();
    if(E.after.furniture0)E.after.furniture0();const list=$('#w12SavedPieces');if(list)list.innerHTML=savedPieces();
    const host = $('#w12v'); if (!host) return;
    if (!s.mode3d) { const svg = host.querySelector('.w12-elev'); if (svg) svg.outerHTML = elevSVG(w); else host.insertAdjacentHTML('afterbegin', elevSVG(w)); dims(); return; }
    if (rebuild !== false) { if (!E.K3D.mount(host)) { host.innerHTML = `<div class="nogl"><p>${t('k.no3d')}</p></div>` + elevSVG(w); return; }
      E.K3D.showProduct('w12', { w12: w, sel: s.sel && !String(s.sel).includes(':') ? s.sel : baseId(s.sel), hidden: s.hidden, clothes: s.clothes, fin: S.fur.mat, colour: S.fur.colour }); E.K3D.onTap(onTap); if (S.interior && !s.inOpen) { s.inOpen = true; E.K3D.openAll('door'); } else if (!S.interior && s.inOpen) { s.inOpen = false; E.K3D.closeAll(); } }
    cancelAnimationFrame(raf); raf = requestAnimationFrame(dims); }
  function onTap(hit) { const s = st(); if (!hit || hit.kind === 'carcass') { s.sel = null; paint(); return; }
    if (hit.kind === 'door' || hit.kind === 'slide') { E.K3D.setGroup(hit.g, !E.K3D.groupOpen(hit.g)); s.sel = hit.id; paint(false); return; }
    if (hit.kind === 'drawer') { E.K3D.setGroup(hit.g, !E.K3D.groupOpen(hit.g)); s.sel = hit.item; paint(); return; }
    if (hit.kind === 'trouser' && hit.g) E.K3D.setGroup(hit.g, !E.K3D.groupOpen(hit.g));
    s.sel = hit.id; paint(); }
  /* dimension overlay: overall sizes and the gaps around the selected part, projected from the 3D model */
  function dims() { const svg = $('#w12dim'); if (!svg) return;
    const w = active() ? model() : null;
    if (!w || !st().dims || !st().mode3d || !E.K3D.project) { svg.innerHTML = ''; return; }
    const mm = v => v / 1000, Wm = mm(w.W), Hm = mm(w.H), Dm = mm(w.D), P = p => E.K3D.project(p); const L = []; const lab = (a, b, txt) => { const A = P(a), B = P(b); if (!A || !B) return; L.push(`<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/><text x="${(A.x + B.x) / 2}" y="${(A.y + B.y) / 2 - 4}">${txt}</text>`); };
    const zf = Dm / 2 + 0.03; lab([-Wm / 2, Hm + 0.05, zf], [Wm / 2, Hm + 0.05, zf], cm(w.W)); lab([-Wm / 2 - 0.06, 0, zf], [-Wm / 2 - 0.06, Hm, zf], cm(w.H)); lab([Wm / 2 + 0.05, Hm + 0.05, -Dm / 2], [Wm / 2 + 0.05, Hm + 0.05, Dm / 2], cm(w.D));
    const x = sel(); if (x && x.item) { const i = w.sections.indexOf(x.sec), cx = -Wm / 2 + mm(W.secX(w, i) + x.sec.w / 2), y0 = mm(W.base(w) + w.t), its = W.sorted(x.sec), k = its.indexOf(x.item), b = its[k - 1], a = its[k + 1], z = Dm / 2 - 0.05, it = x.item;
      const bt = b ? b.y + W.ITEM_H(b) : 0; lab([cx, y0 + mm(bt), z], [cx, y0 + mm(it.y), z], cm(it.y - bt)); if (a) lab([cx + 0.06, y0 + mm(it.y + W.ITEM_H(it)), z], [cx + 0.06, y0 + mm(a.y), z], cm(a.y - it.y - W.ITEM_H(it))); else lab([cx + 0.06, y0 + mm(it.y + W.ITEM_H(it)), z], [cx + 0.06, y0 + mm(W.innerH(w)), z], cm(W.innerH(w) - it.y - W.ITEM_H(it))); }
    svg.innerHTML = L.join(''); }

  /* ---------------- route integration ---------------- */
  const v0 = E.views.furniture, a0 = E.after.furniture;
  E.after.furniture0 = a0;
  E.views.furniture = () => { if (!S.fur) S.fur = E.newFurniture(['wardrobe', 'tv', 'living', 'dining', 'bedroom', 'office'].includes(S.project.type) ? S.project.type : 'wardrobe'); return isW(S.fur) ? view0(S.fur) : v0(); };
  E.after.furniture = () => { if (!isW(S.fur)) return a0 && a0(); reconcile(); paint(true);
    const f = $('#w12cmd'); f && f.addEventListener('submit', async e => { e.preventDefault();const i=$('#w12-in');if(!i)return;const v=(i.value||'').trim();if(!v)return;i.value='';if(E.historyCommandKind?.(v)){const m=await E.Agent.send(v);if(m&&active()){st().msg={text:m.text,bad:!m.historyApplied};paint(true);}return;}const epoch=S.aiContextEpoch||0;await E.providerReady;if((S.aiContextEpoch||0)!==epoch||!active())return; if(E.AI9.pick()==="local"){ E.Agent.send(v).then(m=>{if(m&&active()){st().msg={text:m.text};paint(true)}});return; } const r = E.W12UI.command(v); if (r) { st().msg = { text: r.text, bad: r.bad }; paint(false); const m = $('#w12msg'); if (m) { m.className = 'w12-msg' + (r.bad ? ' bad' : ''); m.textContent = r.text; } } else if (E.Agent) { E.go('ai'); setTimeout(() => E.Agent.send(v), 60); } });
    const host = $('#w12v'); host && host.addEventListener('pointerdown', dragStart, true); };
  /* the older configurator controls (size sliders, door chips, LED) write legacy fields: fold them into the model */
  function reconcile() { const c = S.fur, w = model(); if (!w) return; const prior=E.clone(w); // Old saved records rounded legacy cm values. Never let that stale
    // representation silently resize the authoritative millimetre model.
    const mm=(legacy,exact)=>legacy===Math.round(exact/10)?exact:Math.round(legacy*10);
    const want = { W: mm(c.w,w.W), H: mm(c.h,w.H), D: mm(c.d,w.D) };
    if (want.W !== w.W || want.H !== w.H || want.D !== w.D) { const r = W.apply(w, { op: 'setSize', W: want.W, H: want.H, D: want.D }, ctx()); if (r.ok) c.w12 = r.model; else { st().msg = { bad: true, text: refusal(r, {}) }; } }
    if (c.doors !== c.w12.doors && ['hinged', 'sliding', 'glass', 'open'].includes(c.doors)) c.w12.doors = c.doors; if (!!c.led !== !!c.w12.light) c.w12.light = !!c.led;
    /* the quick steppers and toggles of the earlier configurator become model operations */
    const now = W.syncLegacy({}, c.w12), ops = [], w2 = c.w12;
    if (c.sections > now.sections) ops.push({ op: 'addSection' }); else if (c.sections < now.sections) ops.push({ op: 'removeSection', sec: w2.sections[w2.sections.length - 1].id });
    if (c.drawers !== now.drawers) { const bank = w2.sections.flatMap(se => se.items.filter(i => i.k === 'drawers')).pop(); if (bank) ops.push({ op: 'setDrawers', id: bank.id, n: Math.max(1, bank.n + (c.drawers - now.drawers)) }); else if (c.drawers > 0) ops.push({ op: 'addItem', sec: w2.sections[w2.sections.length - 1].id, k: 'drawers', n: c.drawers, y: 0 }); }
    if (c.shelves > now.shelves) w2.sections.forEach(se => ops.push({ op: 'addItem', sec: se.id, k: 'shelf' })); else if (c.shelves < now.shelves) w2.sections.forEach(se => { const top = W.sorted(se).filter(i => i.k === 'shelf').pop(); if (top) ops.push({ op: 'removeItem', id: top.id }); });
    if (!!c.rail !== !!now.rail) { if (c.rail) ops.push({ op: 'presetSection', sec: w2.sections[0].id, kind: 'short' }); else w2.sections.forEach(se => se.items.filter(i => i.k === 'rail').forEach(i => ops.push({ op: 'removeItem', id: i.id }))); }
    if (!!c.shoe !== !!now.shoe) { if (c.shoe) ops.push({ op: 'presetSection', sec: w2.sections[w2.sections.length - 1].id, kind: 'shoes' }); else w2.sections.forEach(se => se.items.filter(i => i.k === 'shoe').forEach(i => ops.push({ op: 'removeItem', id: i.id }))); }
    if (ops.length) { const r = W.apply(w2, ops, ctx()); if (r.ok) { c.w12=r.model;st().msg={text:t('w12.updated')}; } else {c.w12=prior;st().msg={bad:true,text:refusal(r,ops)};} }
    if(W.errors(c.w12,ctx()).length)c.w12=prior;W.syncLegacy(c,c.w12); }
  /* drag the selected shelf, rail or drawer bank up and down in 3D (validated on release) */
  let drag = null;
  function dragStart(e) { const s = st(); if (!s.mode3d || !s.sel || e.button > 0) return; const hit = E.K3D.pickAt(e.clientX, e.clientY); if (!hit) return; const id = hit.item || hit.id; if (id !== baseId(s.sel) || !['shelf', 'rail', 'drawer', 'shoe', 'bag', 'trouser'].includes(hit.kind)) return;
    const f = W.find(model(), id); if (!f || !f.item) return; const a = E.K3D.project([hit.x, hit.y, hit.z]), b = E.K3D.project([hit.x, hit.y + 0.1, hit.z]); if (!a || !b) return;
    e.stopPropagation(); e.preventDefault(); drag = { id, y0: f.item.y, sy: e.clientY, pxPerMm: Math.abs(a.y - b.y) / 100 || 0.3, dy: 0 };
    const mv = ev => { if (!drag) return; drag.dy = Math.round((drag.sy - ev.clientY) / drag.pxPerMm / 5) * 5; st().msg = { text: t('w12.dragging', { d: (drag.dy >= 0 ? '+' : '−') + cm(Math.abs(drag.dy)) }) }; const m = $('#w12msg'); if (m) m.textContent = st().msg.text; };
    const up = () => { window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', up, true); const d = drag; drag = null; if (d && d.dy) commit({ op: 'moveItem', id: d.id, dy: d.dy }, t('w12.moved', { d: (d.dy > 0 ? '+' : '−') + cm(Math.abs(d.dy)) })); };
    window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', up, true); }

  /* ---------------- actions ---------------- */
  ACT.w12hintx = () => { S.w12hintOff = true; const h = $('.w12-hint'); if (h) h.remove(); };
  ACT.w12still = () => { const host = $('#w12v'), url = E.K3D.still && E.K3D.still(Math.min(1600, (host.clientWidth || 900) * 2), Math.min(1200, (host.clientHeight || 600) * 2), { ss: 2 });
    if (!url) { E.toast && E.toast(t('w12.stillFail')); return; } E.modal(`<h3 class="mdl-t">${t('w12.still')}</h3><img class="r9img" src="${url}" alt="${esc(t('w12.stillAlt'))}"><p class="help">${t('w12.stillNote')}</p><div class="row end"><button class="btn" data-act="w12stillsave">${t('r9.save')}</button></div>`); E._w12still = url; };
  ACT.w12stillsave = () => { const u = E._w12still; if (!u) return; fetch(u).then(r => r.blob()).then(b => E.saveFile('ELKA-' + S.fur.cat + '-presentation.jpg', b)); };
  ACT.w12blend = () => { const sc = W.blenderScene(model(), S.fur);
    if (E.ENV && E.ENV.mode === 'local' && E.Store && E.Store.api) { E.toast && E.toast(t('m9.blendRun')); E.Store.api('/render/blender', { method: 'POST', body: JSON.stringify({ scene: sc }) }).then(j => { if (j && j.image) E.modal(`<h3 class="mdl-t">${t('m9.blendT')}</h3><img class="r9img" src="${j.image}" alt=""><div class="row end"><button class="btn" data-act="mclose">${t('close')}</button></div>`); }).catch(() => E.saveFile('ELKA-' + S.fur.cat + '-blender-scene.json', JSON.stringify(sc))); return; }
    E.saveFile('ELKA-' + S.fur.cat + '-blender-scene.json', JSON.stringify(sc)); };
  ACT.w12sel = el => { st().sel = el.dataset.id || null; paint(); };
  ACT.w12move = el => commit({ op: 'moveItem', id: el.dataset.id, dy: +el.dataset.d }, t('w12.moved', { d: (+el.dataset.d > 0 ? '+' : '−') + cm(Math.abs(+el.dataset.d)) }));
  ACT.w12dup = el => { if (String(el.dataset.id).startsWith('door-')) return; commit({ op: 'duplicateItem', id: el.dataset.id }, t('w12.duplicated')); };
  ACT.w12del = el => commit({ op: 'removeItem', id: el.dataset.id }, t('w12.removed'));
  ACT.w12hide = el => { const s = st(); s.hidden.push(baseId(el.dataset.id)); s.sel = null; s.msg = { text: t('w12.hidden') }; paint(); };
  ACT.w12showall = () => { st().hidden = []; paint(); };
  ACT.w12set = el => { const k = el.dataset.k, v = k === 'doors' ? el.dataset.v : !!el.dataset.v; return commit({op:'set',[k]:v},t('w12.updated')); };
  ACT.w12hinge = el => commit({ op: 'set', sec: el.dataset.id, hinge: el.dataset.v }, t('w12.updated'));
  ACT.w12use = el => commit({ op: 'setRailUse', id: el.dataset.id, use: el.dataset.v }, t('w12.useSet', { use: t('w12.g.' + el.dataset.v) }));
  ACT.w12long = el => commit({ op: 'makeLong', id: el.dataset.id, use: 'longDresses' }, t('w12.madeLong'));
  ACT.w12th = el => commit({ op: 'setShelfTh', id: el.dataset.id, th: +el.dataset.v }, t('w12.updated'));
  ACT.w12dn = el => { const f = W.find(model(), el.dataset.id); commit({ op: 'setDrawers', id: el.dataset.id, n: f.item.n + (+el.dataset.d) }, t('w12.updated')); };
  ACT.w12tier = el => { const f = W.find(model(), el.dataset.id); const c = JSON.parse(JSON.stringify(f.item)); commit([{ op: 'removeItem', id: c.id }, { op: 'addItem', sec: f.sec.id, k: 'shoe', n: E.clamp(c.n + (+el.dataset.d), 1, 8), y: c.y }], t('w12.updated')); };
  ACT.w12add = el => { const v = el.dataset.v; if (v === 'drawersUnder') return commit({ op: 'addDrawers', id: el.dataset.rail, n: 3 }, t('w12.addedDrawers', { n: 3 })); commit({ op: 'addItem', sec: el.dataset.id, k: v }, t('w12.added', { k: t('w12.k.' + v) })); };
  ACT.w12preset = el => commit({ op: 'presetSection', sec: el.dataset.id, kind: el.dataset.v }, t('w12.updated'));
  ACT.w12secmove = el => commit({ op: 'moveSection', sec: el.dataset.id, dir: +el.dataset.d }, t('w12.secMoved'));
  ACT.w12dupsec = el => commit({ op: 'duplicateSection', sec: el.dataset.id }, t('w12.duplicated'));
  ACT.w12delsec = el => { st().sel = null; commit({ op: 'removeSection', sec: el.dataset.id }, t('w12.removed')); };
  ACT.w12addsec = () => commit({ op: 'addSection' }, t('w12.secAdded'));
  ACT.w12open = el => { const g = +el.dataset.g; E.K3D.setGroup(g, !E.K3D.groupOpen(g)); setTimeout(() => paint(false), 650); };
  ACT.w12openall = () => { E.K3D.openAll(); st().msg = { text: t('w12.openedAll') }; paint(false); };
  ACT.w12closeall = () => { E.K3D.closeAll(); st().msg = { text: t('w12.closedAll') }; paint(false); };
  ACT.w12view = el => { E.K3D.preset(el.dataset.v === 'persp' ? 'persp' : el.dataset.v); setTimeout(dims, 600); };
  ACT.w12mode = el => { st().mode3d = el.dataset.v === '3'; E.render(); };
  ACT.w12dims = () => { const s = st(); s.dims = !s.dims; paint(false); };
  ACT.w12clothes = () => { const s = st(); s.clothes = !s.clothes; paint(true); };
  ACT.w12who = el => { st().plan.who = el.dataset.v; st().planOpen = true; E.render(); };
  ACT.w12ptog = el => { const [k, f] = el.dataset.f.split('.'); const p = st().plan[k]; p[f] = !p[f]; st().planOpen = true; E.render(); };
  ACT.w12plan = () => { const s = st(), p = s.plan, w = model(), prof = p.who === 'shared' ? [p.a, p.b] : [Object.assign({}, p.a, { who: p.who })];
    const nw = W.plan({ W: w.W, H: w.H, D: w.D }, prof, { doors: w.doors, handle: w.handle, plinth: w.plinth, light: w.light, mirror: w.mirror }), errs = W.errors(nw, ctx());
    if (errs.length) { s.msg = { bad: true, text: t('w12.planBad', { why: errs.map(vmsg).join(' ') }) }; paint(false); return; }
    const before=E.furnitureHistorySnapshot();S.fur.w12=nw;W.syncLegacy(S.fur,nw);syncLinked();pushFurniture(before); s.sel = null; s.planOpen = false;
    s.msg = { text: t('w12.planned') + ' ' + (nw.planWhy || []).map(x => t('w12.why.' + x.k, { mm: x.mm ? cm(x.mm) : '', n: x.n || '' })).join(' ') }; E.render(); };
  document.addEventListener('change', e => { const el = e.target;
    if (el.dataset && el.dataset.w12cq) { st().cplan.v[el.dataset.w12cq] = Math.max(0, Math.round(+el.value || 0)); return; }
    if (el.dataset && el.dataset.w12plan) { const [k, ...path] = el.dataset.w12plan.split('.'); let o = st().plan[k]; while (path.length > 1) o = o[path.shift()]; o[path[0]] = Math.max(0, Math.round(+el.value || 0)); return; }
    if (!el.dataset || !el.dataset.w12in) return; const w = model(), v = Math.round(+el.value * 10), id = el.dataset.id, f = id ? W.find(w, id) : null;
    const op = { W: { op: 'setSize', W: v }, H: { op: 'setSize', H: v }, D: { op: 'setSize', D: v }, secW: { op: 'setSectionW', sec: id, w: v }, floorY: f && f.item && { op: 'setItemY', id, y: v - W.base(w) - w.t }, gapBelow: { op: 'setGap', id, gap: v, dir: 'below' }, gapAbove: { op: 'setGap', id, gap: v, dir: 'above' }, bankH: { op: 'setDrawers', id, h: v } }[el.dataset.w12in];
    if (op) { const r = commit(op, t('w12.updated')); if (r.ok && ['W', 'H', 'D'].includes(el.dataset.w12in)) W.syncLegacy(S.fur, S.fur.w12); } });

  /* ---------------- natural-language commands (English and Arabic, typed or spoken) ---------------- */
  const NUM = /(\d+(?:[.,]\d+)?)\s*(mm|millimet\w*|cm|centimet\w*|m\b|metres?|meters?|سم|سنتي\w*|مم|متر)?/i, AR_NUM = s => String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const toMm = m => { if (!m) return null; const v = parseFloat(String(m[1]).replace(',', '.')), u = String(m[2] || 'cm').toLowerCase(); if (/^(cm|centimet|سم|سنتي)/.test(u)) return v * 10; if (/^(mm|millimet|مم)/.test(u)) return v; if (/^(m$|metre|meter|متر)/.test(u)) return v * 1000; return v * 10; };
  const WORDN = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, 'واحد': 1, 'درجين': 2, 'اثنين': 2, 'ثلاث': 3, 'ثلاثة': 3, 'اربع': 4, 'أربع': 4, 'أربعة': 4, 'خمس': 5 };
  const GW = [['abayas', /abaya|عباي|عباء/i], ['longDresses', /long dress|maxi|evening dress|فساتين طويل|فستان طويل|الطويل/i], ['coats', /coat|معطف|معاطف|جاكيت طويل/i], ['shortDresses', /short dress|dress|فستان|فساتين/i], ['jackets', /suit|jacket|blazer|بدل|جاكيت/i], ['trousers', /trouser|pants|بنطال|بناطيل|بنطلون/i], ['shirts', /shirt|blouse|قميص|قمصان|بلوز/i]];
  const garment = s => { const g = GW.find(([, rx]) => rx.test(s)); return g ? g[0] : null; };
  function secForUse(w, use) { return w.sections.find(s => s.items.some(i => i.k === 'rail' && (!use || i.use === use))) || null; }
  /* "the hanging section": the selected one if it hangs, else the only one, else the long-hanging one, else one that can move that way */
  function hangingSec(w, x, dir) { if (x && x.sec && x.sec.items.some(i => i.k === 'rail')) return x.sec; const hs = w.sections.filter(s => s.items.some(i => i.k === 'rail')); if (hs.length <= 1) return hs[0] || null;
    const lg = hs.filter(s => s.kind === 'long'); if (lg.length === 1) return lg[0]; return hs.find(s => { const i = w.sections.indexOf(s); return dir ? (dir < 0 ? i > 0 : i < w.sections.length - 1) : true; }) || hs[0]; }
  E.W12UI = {
    reply:m=>{if(m&&active()){st().msg={text:m.text,bad:!!m.errorCode||m.historyApplied===false};paint(true);}},
    resizeLegacy:(field,v)=>{if(!active()||!['w','h','d'].includes(field)||!Number.isFinite(v))return false;return commit({op:'setSize',[field.toUpperCase()]:Math.round(v*10)},t('w12.updated')).ok;},
    command(raw) {
      const s0 = AR_NUM(String(raw || '')).trim(), s = s0.toLowerCase(); if (!s) return null;
      const K = E.S.route === 'furniture' && isW(S.fur), kitchen = !K && (S.project && (S.project.type === 'kitchen' || S.project.type === 'full')) && S.k3;
      if (kitchen) return kitchenCmd(s);
      if (!K) return null;
      const w = model(), sel0 = st().sel, x = sel(), num = toMm(s.match(NUM)), say = (text, bad) => ({ text, bad: !!bad, src: 'guided' });
      const r = (ops, txt) => { const res = commit(ops, txt); return res.ok ? say(txt + summaryLine()) : say(st().msg.text, true); };
      const up = /higher|up\b|raise|lift|ارفع|أعلى|اعلى|لفوق|فوق/.test(s), down = /lower|down\b|drop it|نزّل|نزل|انزل|أخفض|اخفض|لتحت|تحت/.test(s);
      const h=E.historyCommandKind?.(s);if(h){const r=E.runHistoryCommand(h);return say(r.text,!r.ok);}
      if (/(open|افتح|فتح).*(all|every|كل|جميع).*(door|باب|أبواب|ابواب)|open (the )?(wardrobe )?doors|افتح (ال)?(أبواب|ابواب)/.test(s)) { E.K3D.openAll('door'); return say(t('w12.openedAll')); }
      if (/(open|افتح).*(all|every|كل).*(drawer|درج|أدراج|ادراج)/.test(s)) { E.K3D.openAll('drawer'); return say(t('w12.openedDrawers')); }
      if (/(show|open).*(all|every).*(interior|inside)|show (me )?everything inside|افتح كل شي|ورجيني كل/.test(s)) { E.K3D.openAll(); return say(t('w12.openedAll')); }
      if (/(close|shut|سكّر|سكر|أغلق|اغلق|سكير).*(all|every|everything|كل)|^(close|سكر|أغلق) (the )?(doors|الأبواب|الابواب)/.test(s)) { E.K3D.closeAll(); return say(t('w12.closedAll')); }
      if (/(inside|interior|داخل|جوا).*(drawer|درج)|(open|افتح).*(this|هذا|هاد).*(drawer|درج)/.test(s)) { const it = x && x.item && x.item.k === 'drawers' ? x.item : w.sections.reduce((a, se) => a || se.items.find(i => i.k === 'drawers'), null); if (!it) return say(t('w12.r.nodrawers'), true); const g = drawerGroup(it.id); if (g) E.K3D.setGroup(g, true); st().sel = it.id; paint(false); return say(t('w12.drawerOpen')); }
      if (/(open|افتح).*(this|هذا|هاد).*(door|باب)/.test(s) && x && x.door) { const p = (E.K3D.scene().picks || []).find(q => q.id === x.door.id); if (p) E.K3D.setGroup(p.g, true); return say(t('w12.doorOpen')); }
      if (/^(hide|اخف|أخف|خبي)/.test(s) && sel0) { ACT.w12hide({ dataset: { id: sel0 } }); return say(t('w12.hidden')); }
      if (/show (all|everything)|أظهر الكل|اظهر الكل|رجّع كل/.test(s)) { ACT.w12showall(); return say(t('w12.shownAll')); }
      if (/(front|أمام|امام|واجهة) view|منظر أمامي/.test(s)) { E.K3D.preset('front'); return say(t('w12.viewSet')); }
      if (/side view|منظر جانبي/.test(s)) { E.K3D.preset('side'); return say(t('w12.viewSet')); }
      if (/top view|plan view|منظر علوي/.test(s)) { E.K3D.preset('top'); return say(t('w12.viewSet')); }
      if (/reset (the )?(camera|view)|أعد الكاميرا/.test(s)) { E.K3D.preset('auto'); return say(t('w12.viewSet')); }
      /* long garments */
      if (/(suitable|fit|work|room|space|مناسب|يناسب|يتسع|تتسع|مكان).*(long|maxi|abaya|coat|dress|طويل|عباي|عباء|معاطف|فساتين)/.test(s) || /(make|turn|اجعل|خلي|خلّي).*(long hanging|تعليق طويل)/.test(s)) {
        const use = garment(s) === 'abayas' ? 'abayas' : garment(s) === 'coats' ? 'coats' : 'longDresses', tgt = /hanging|تعليق/.test(s) ? hangingSec(w, x) : (x && x.sec ? x.sec : hangingSec(w, x));
        if (!tgt) return say(t('w12.r.norail'), true); return r({ op: 'makeLong', id: x && x.item && x.item.k === 'rail' ? x.item.id : null, sec: tgt.id, use }, t('w12.madeLongFor', { use: t('w12.g.' + use), n: w.sections.indexOf(tgt) + 1 })); }
      /* drawers under a garment */
      const dm = s.match(/(?:add|put|أضف|اضف|حط|ركّب)\s+(\w+|\d+)?\s*(?:more\s+)?(?:drawers?|أدراج|ادراج|درج|دروج)/);
      if (dm) { const n = +dm[1] || WORDN[dm[1]] || (s.match(/\b(\d)\b/) ? +s.match(/\b(\d)\b/)[1] : 3), g = garment(s), tgt = g ? secForUse(w, g) : (x && x.sec);
        if (!tgt) return say(t('w12.r.nosecFor', { use: g ? t('w12.g.' + g) : '' }), true);
        const rail = /under|beneath|below|underneath|تحت/.test(s) ? tgt.items.find(i => i.k === 'rail' && (!g || i.use === g)) : null;
        return r(rail ? { op: 'addDrawers', id: rail.id, n } : { op: 'addItem', sec: tgt.id, k: 'drawers', n }, t('w12.addedDrawersIn', { n, sec: w.sections.indexOf(tgt) + 1 })); }
      /* spacing between shelves */
      if (/(distance|space|spacing|gap|المسافة|مسافة|البعد)/.test(s) && /(shel|رف|رفوف)/.test(s) && num) {
        if (x && x.item && x.item.k === 'shelf') { const its = W.sorted(x.sec), i = its.indexOf(x.item); if (its[i + 1] && its[i + 1].k === 'shelf') return r({ op: 'setGap', id: x.item.id, gap: num, dir: 'above' }, t('w12.gapSet', { g: cm(num) })); }
        const tgt = x && x.sec ? x.sec : w.sections.find(se => se.items.filter(i => i.k === 'shelf').length > 2); if (!tgt) return say(t('w12.r.noshelves'), true);
        return r({ op: 'spaceShelves', sec: tgt.id, gap: num }, t('w12.spaced', { g: cm(num), n: w.sections.indexOf(tgt) + 1 })); }
      /* move a section left or right */
      if (/(move|shift|حرّك|حرك|انقل).*(section|compartment|hanging|قسم|خانة|التعليق)/.test(s) && /(left|right|يسار|يمين|اليسار|اليمين)/.test(s)) {
        const left = /left|يسار/.test(s), tgt = /hanging|تعليق/.test(s) ? hangingSec(w, x, left ? -1 : 1) : (x && x.sec); if (!tgt) return say(t('w12.r.nosec'), true); let res; const i0 = w.sections.indexOf(tgt); const steps = /(all the way|to the (far )?(left|right) end|end)/.test(s) ? (left ? i0 : w.sections.length - 1 - i0) : 1;
        if (!steps) return say(t('w12.r.edge'), true); for (let k = 0; k < steps; k++) { res = commit({ op: 'moveSection', sec: tgt.id, dir: left ? -1 : 1 }, t('w12.secMoved')); if (!res.ok) return say(st().msg.text, true); } return say(t('w12.secMovedDir', { d: t(left ? 'w12.left' : 'w12.right') }) + summaryLine()); }
      /* move the selected part up or down */
      if ((up || down) && num && /(move|raise|lower|put|حرّك|حرك|ارفع|نزّل|نزل|انزل)/.test(s) || ((up || down) && num && /(shelf|rail|drawer|رف|علاق|درج)/.test(s))) {
        let it = x && x.item; if (!it) { const kind = /rail|علاق/.test(s) ? 'rail' : /drawer|درج/.test(s) ? 'drawers' : 'shelf'; const cands = w.sections.flatMap(se => se.items.filter(i => i.k === kind)); if (cands.length === 1) it = cands[0]; else return say(t('w12.r.whichOne', { k: t('w12.k.' + kind) }), true); }
        return r({ op: 'moveItem', id: it.id, dy: up ? num : -num }, t('w12.movedK', { k: t('w12.k.' + it.k), d: cm(num), dir: t(up ? 'w12.higher' : 'w12.lower') })); }
      /* overall size */
      const sz = s.match(/(\d+(?:[.,]\d+)?)\s*(cm|m|mm|سم|متر)?\s*(wide|width|high|tall|height|deep|depth|عرض|ارتفاع|عمق)/) || s.match(/(width|height|depth|عرض|ارتفاع|عمق)\D{0,12}(\d+(?:[.,]\d+)?)\s*(cm|m|mm|سم|متر)?/);
      if (sz && /(make|set|change|اجعل|خلي|خلّي|غيّر|غير)/.test(s)) { const a = /^\d/.test(sz[1]) ? sz : [sz[0], sz[2], sz[3], sz[1]], v = toMm([0, a[1], a[2]]), dim = /wide|width|عرض/.test(a[3]) ? 'W' : /deep|depth|عمق/.test(a[3]) ? 'D' : 'H';
        return r({ op: 'setSize', [dim]: v }, t('w12.sized', { d: t('w12.dim.' + dim), v: cm(v) })); }
      if (/sliding doors?|أبواب سحاب|ابواب سحاب|منزلق/.test(s) && /(make|use|change|switch|want|بدي|اجعل|خلي|غير)/.test(s)) { S.fur.doors = 'sliding'; return r({ op: 'set', doors: 'sliding' }, t('w12.doorsTo', { d: t('door.sliding') })); }
      if (/hinged doors?|أبواب مفصل|ابواب عادية/.test(s) && /(make|use|change|switch|want|بدي|اجعل|خلي|غير)/.test(s)) { S.fur.doors = 'hinged'; return r({ op: 'set', doors: 'hinged' }, t('w12.doorsTo', { d: t('door.hinged') })); }
      if (/(add|أضف|اضف)\s+(a |an |one )?(shelf|رف)/.test(s)) { const tgt = x && x.sec; if (!tgt) return say(t('w12.r.pickSec'), true); return r({ op: 'addItem', sec: tgt.id, k: 'shelf' }, t('w12.added', { k: t('w12.k.shelf') })); }
      if (/(add|أضف|اضف)\s+(a |an )?(hanging )?(rail|علاقة|علّاقة)/.test(s)) { const tgt = x && x.sec; if (!tgt) return say(t('w12.r.pickSec'), true); return r({ op: 'addItem', sec: tgt.id, k: 'rail', use: garment(s) || 'shirts' }, t('w12.added', { k: t('w12.k.rail') })); }
      return null;
    },
    active, model, paint, select: id => { st().sel = id; paint(); },
    /* a furniture description typed on the homepage becomes a planned, editable design straight away (kitchens go to the studio) */
    fromText(raw) { const s = AR_NUM(String(raw || '')).toLowerCase()
        .replace(/\bmillimet(?:res?|ers?)\b/g,'mm').replace(/\bcentimet(?:res?|ers?)\b/g,'cm')
        .replace(/\bmet(?:res?|ers?)\b/g,'m').replace(/(\d)-(?=mm|cm|m\b)/g,'$1'); if (/kitchen|مطبخ|مطابخ/.test(s)) return false;
      const CATS = [['storage',/خزانة تخزين|display cabinet|entryway cabinet|storage cabinet|خزانة عرض/], ['wardrobe', /wardrobe|closet|walk-in|خزانة ملابس|خزانة|دولاب|كبت/], ['dressing', /dressing table|vanity|تسريحة/], ['tv', /tv unit|tv cabinet|television|media unit|tv wall|وحدة تلفاز|تلفزيون|تلفاز|شاشة/], ['office', /desk|study|home office|مكتب|دراسة/], ['shelving', /bookcase|bookshelves|bookshelf|book shelves|shelving|library|مكتبة|رفوف كتب/], ['dining', /sideboard|buffet|credenza|بوفيه|بوفيه/], ['custom', /custom furniture|أثاث مخصص/], ['bedroom', /bedside|nightstand|night stand|كومودينو/], ['storage', /storage unit|cupboard|pantry unit|خزانة تخزين/]];
      const hit = CATS.find(([, rx]) => rx.test(s)); if (!hit) return false; const cat = hit[0], c = E.newFurniture(cat), cw = W.CAT[cat] || W.CAT.custom, dims = { W: cw.W, H: cw.H, D: cw.D };
      const amount='([0-9]+(?:[.,][0-9]+)?)\\s*(mm|cm|m|سم|مم|متر)';
      function dimension(label){
        const unitFirst=new RegExp(amount+'\\s*(?:'+label+')');
        const unitLast=new RegExp('(?:'+label+')[^0-9,;]{0,12}'+amount);
        return toMm(s.match(unitFirst)||s.match(unitLast));
      }
      const width=dimension('wide|width|long|عرض')||toMm(s.match(new RegExp(amount+'\\s+(?:sliding |open |hinged )?(?:wardrobe|closet|desk|bookcase|sideboard|tv unit|bookshelf)')));
      const height=dimension('high|tall|height|ceiling|ارتفاع');
      const depth=dimension('deep|depth|عمق');
      if(width>300 && width<7000) dims.W=Math.round(width);
      if(height>300 && height<3200) dims.H=Math.round(height)-(/ceiling|السقف/.test(s)?20:0);
      if(depth>=150 && depth<=1200) dims.D=Math.round(depth);
      const count = (rx, dflt) => { const m = s.match(new RegExp('(\\d+)\\s+(?:[^\\d\\s,.;،]+\\s+){0,2}?(?:' + rx.source + ')')); return m ? +m[1] : rx.test(s) ? dflt : 0; };
      let w, why = '';
      if (cat === 'wardrobe') { const D = { shirts: 20, jackets: 8, trousers: 10, shortDresses: 8, coats: 4, longDresses: 8, abayas: 8 }, items = {}; GW.forEach(([g, rx]) => { items[g] = count(rx, D[g]); });
        if (items.longDresses && /short dress/.test(s) === false && GW.find(x => x[0] === 'shortDresses')[1].test(s) && !/short/.test(s)) items.shortDresses = 0;
        const prof = { who: /child|kid|son|daughter|طفل|أطفال|ابني|بنتي/.test(s) ? 'child' : 'adult', items, shoes: count(/pairs|shoes|أحذية|حذاء|كنادر/, 10), bags: count(/bags|handbags|حقائب|شنط/, 5), folded: /folded|jumpers|sweaters|t-shirts|مطوية/.test(s) ? 3 : 1, jewellery: /jewel|مجوهرات|اكسسوار/.test(s), accessories: /accessor|اكسسوار/.test(s) };
        const two = /shared|for two|for us|both of us|our wardrobe|couple|مشتركة|لنا|زوجي|زوجتي/.test(s); w = W.plan(dims, two ? [prof, Object.assign({}, prof)] : [prof], {doors:/sliding|سحاب|جرار/.test(s)?"sliding":/open wardrobe|بدون أبواب/.test(s)?"open":"hinged"}); }
      else { const a = {}; const tv = s.match(/(\d{2,3})\s*(?:inch|in\b|"|إنش|انش)/); if (tv) a.tvIn = +tv[1]; const mon = s.match(/(\d)\s*(?:monitors?|screens?|شاشات|شاشة)/); if (mon) a.monitors = +mon[1]; const bk = s.match(/(\d+)\s*(?:books|كتاب|كتب)/); if (bk) a.books = +bk[1]; if (/art books|coffee table books|كتب فنية/.test(s)) a.bookType = 2; if (/jewel|مجوهرات/.test(s)) a.jewellery = 1; if (/printer|طابعة/.test(s)) a.printer = 1; if (/glass|display|عرض|زجاج/.test(s)) a.display = a.glass = 1;
        w = W.planCat(cat, dims, a); }
      if (W.errors(w, {}).length) { const p0 = W.preset(cat, dims); if (!W.errors(p0, {}).length) w = p0; }
      S.project.type = cat; c.w12 = w; W.syncLegacy(c, w); S.fur = c; S.furEdit = null; S.w12s = null; E.go('furniture');
      setTimeout(() => { st().msg = { text: t('w12.fromText', { c: E.L(E.FNAME[cat]) }) + ' ' + (w.planWhy || []).map(x => t('w12.why.' + x.k, { mm: x.mm ? cm(x.mm) : '', n: x.n || '' })).join(' ') }; paint(false); }, 80);
      return true; }
  };
  function summaryLine() { const v = W.validate(model(), ctx()), e = v.filter(x => x.sev === 'err').length, wv = v.filter(x => x.sev === 'warn').length; const q = E.furnitureLines(S.fur).reduce((a, l) => a + l.amount, 0); return ' ' + t('w12.after', { e, w: wv, p: E.m ? E.m(q) : q }); }
  /* kitchens: tap a cabinet in 3D to select it, open just that cabinet, nudge, hide, rotate, duplicate or delete */
  function kitchenCmd(s) { const say = text => ({ text, src: 'guided' }), m = S.sel && S.project.modules.find(x => x.id === S.sel), g = m && kGroup(m.id);
    if (/(open|افتح).*(all|every|كل).*(door|cabinet|باب|أبواب|خزائن)|open (the )?(cabinet )?doors/.test(s)) { E.K3D.open('doors', true); return say(t('w12.openedAll')); }
    if (/(open|افتح).*(all|every|كل).*(drawer|درج|أدراج)/.test(s)) { E.K3D.open('drawers', true); return say(t('w12.openedDrawers')); }
    if (/(close|shut|سكر|سكّر|أغلق|اغلق).*(all|every|everything|كل)/.test(s)) { E.K3D.closeAll(); return say(t('w12.closedAll')); }
    if (/(open|show|افتح|ورجيني).*(this|هذه|هاي|هاد).*(cabinet|unit|خزانة|وحدة)|(inside|داخل).*(this|هذه|هاي).*(cabinet|خزانة)/.test(s)) { if (!g) return say(t('w12.r.pickCab')); E.K3D.setGroup(g, true); return say(t('w12.cabOpen')); }
    return null; }
  const kGroup = id => { const sc = E.K3D && E.K3D.scene(); const p = sc && sc.kind === 'kitchen' && (sc.picks || []).find(x => x.id === id); return p ? p.gi : null; };
  if (E.Design && E.Design.build) { const b0 = E.Design.build; E.Design.build = function (p) { const d = b0.apply(this, arguments); try { const pieces = (d.native.project.furniture || []).filter(f => f.w12).map(f => ({ id: f.id, category: f.cat, material: f.mat, model: f.w12, panelsMm: W.panels(f.w12), checks: W.validate(f.w12).map(v => ({ severity: v.sev, code: v.code })) })); if (pieces.length) d.furniturePieces = pieces; } catch (e) { } return d; }; }
  const vc0 = E.VCmd && E.VCmd.handle;
  if (E.VCmd) E.VCmd.handle = (text, md) => { const r = E.W12UI.command(text); if (r) { if (active()) setTimeout(() => paint(false), 30); return r; } return vc0(text, md); };
  /* kitchen 3D: floating inspector for the tapped cabinet */
  function kPanel() { const host = $('#v3d'); if (!host) return; let el = host.querySelector('.k12sel'); const m = S.sel && S.project.modules.find(x => x.id === S.sel);
    if (!m || !S.k3) { if (el) el.remove(); return; } if (!el) { el = document.createElement('div'); el.className = 'k12sel'; el.setAttribute('role', 'group'); host.appendChild(el); }
    const g = kGroup(m.id), open = g && E.K3D.groupOpen(g);
    el.innerHTML = `<b>${esc(t('mod.' + m.type))} · ${m.w} cm</b><button class="btn sm" data-act="k12open">${t(open ? 'w12.close' : 'w12.openCab')}</button>
      <span class="w12-nudge">${[['−5', -5], ['+5', 5]].map(([l, d]) => `<button class="ib" data-act="k12nudge" data-d="${d}" aria-label="${t('w12.nudge')} ${l} cm">${d < 0 ? '◀' : '▶'}5</button>`).join('')}</span>
      <button class="ib" data-act="krot" aria-label="${t('k.rotate')}">⟳</button><button class="ib" data-act="kdup" aria-label="${t('k.dup')}">⧉</button><button class="ib" data-act="k12hide" aria-label="${t('w12.hide')}">◌</button><button class="ib danger" data-act="kdel" aria-label="${t('remove')}">✕</button><button class="ib" data-act="k12x" aria-label="${t('close')}">×</button>`; }
  ACT.k12open = () => { const g = kGroup(S.sel); if (g) { E.K3D.setGroup(g, !E.K3D.groupOpen(g)); setTimeout(kPanel, 640); } };
  ACT.k12nudge = el => { const m = S.project.modules.find(x => x.id === S.sel); if (!m) return; const d = +el.dataset.d, a = (m.rot || 0) % 360; E.pushUndo();
    if (a === 90 || a === 270) m.y += (a === 90 ? -d : d); else m.x += (a === 180 ? -d : d); S.project.manual = true; E.kRefresh(); E.toast && E.toast(t('w12.nudged', { d: (d > 0 ? '+' : '−') + Math.abs(d) + ' cm' })); };
  ACT.k12hide = () => { S.hide3d = (S.hide3d || []).concat(S.sel); E.kRefresh(); E.toast && E.toast(t('w12.hiddenK')); };
  ACT.k12showall = () => { S.hide3d = []; E.kRefresh(); };
  ACT.k12x = () => { S.sel = null; E.kRefresh(false); };
  ACT.k12closeall = () => E.K3D.closeAll();
  const kr0 = E.kRefresh; E.kRefresh = function (rb) { const out = kr0.apply(this, arguments); if (S.k3 && E.K3D && E.K3D.onTap) { E.K3D.onTap(hit => { if (E.K3D.kind() !== 'kitchen') return; S.sel = hit && hit.kind === 'module' ? hit.id : null; kr0(false); kPanel(); }); kPanel(); extraTools(); } return out; };
  function kHint() { const host = $('#v3d'); if (!host || S.k12hintOff || host.querySelector('.w12-hint')) return; host.insertAdjacentHTML('beforeend', `<div class="w12-hint k12hint" role="note"><span>${t('k12.hint')}</span><button class="ib" data-act="k12hintx" aria-label="${t('close')}">×</button></div>`); }
  ACT.k12hintx = () => { S.k12hintOff = true; const h = $('.k12hint'); if (h) h.remove(); };
  function extraTools() { kHint(); const tb = $('.ws-tool'); if (!tb) return;
    const vw = tb.querySelector('.k3views'); if (vw && !vw.querySelector('[data-v="side"]')) { vw.insertAdjacentHTML('beforeend', `<button data-act="k3p" data-v="side">${t('w12.vSide')}</button>`); vw.insertAdjacentHTML('afterend', `<button class="btn sm ghost" data-act="k3p" data-v="auto">${t('w12.reset')}</button><button class="btn sm ghost" data-act="k12closeall">${t('w12.closeAll')}</button>${(S.hide3d || []).length ? `<button class="btn sm ghost" data-act="k12showall">${t('w12.showAll', { n: S.hide3d.length })}</button>` : ''}`); } }

  /* ---------------- AI tools: the assistant edits the same model through the same validated operations ---------------- */
  const tools0 = E.AI9 && E.AI9.tools;
  if (tools0) E.AI9.tools = (list, chips) => tools0(list, chips).concat([
    { name: 'wardrobe_get', description: 'The wardrobe being designed, in millimetres: overall size, inner height and depth, doors, sections with their items (shelf, rail with garment use, drawers, shoe, trouser, bag; y = mm above the interior floor), the deterministic engineering checks, and which item the customer has selected.', inputSchema: { type: 'object', properties: {} },
      execute: () => { const w = model(); if (!w) return { error: 'No wardrobe is open in the editor.' }; return { model: w, innerHeight: W.innerH(w), innerDepth: W.innerD(w), selected: st().sel, checks: W.validate(w, ctx()).map(v => ({ severity: v.sev, code: v.code, values: v.p, item: v.id, knowledge: v.kb })) }; } },
    { name: 'wardrobe_edit', description: 'Change the wardrobe. ops is a JSON array of operations, applied together and validated before anything is changed; impossible geometry is refused with reasons. Operations: moveItem{id,dy}, setItemY{id,y}, setGap{id,gap,dir:"above"|"below"}, spaceShelves{sec,gap}, addItem{sec,k:"shelf"|"rail"|"drawers"|"shoe"|"trouser"|"bag",n?,use?,y?}, removeItem{id}, duplicateItem{id}, setRailUse{id,use:"shirts"|"jackets"|"trousers"|"shortDresses"|"coats"|"longDresses"|"abayas"|"child"}, makeLong{sec or id,use}, addDrawers{id(rail) or sec,n}, setDrawers{id,n?,h?}, moveSection{sec,dir:-1|1}, setSectionW{sec,w}, addSection{kind?}, removeSection{sec}, duplicateSection{sec}, presetSection{sec,kind:"long"|"double"|"short"|"shelves"|"shoes"|"bags"}, setSize{W?,H?,D?}, set{doors?,handle?,light?,mirror?} (handle must be a catalogue ID: h-profile, h-champ, h-black, h-knob, h-push). All sizes in mm.', inputSchema: { type: 'object', properties: { ops: { type: 'string', description: 'JSON array of operations' } }, required: ['ops'] },
      execute: inp => { if (!model()) return { error: 'No wardrobe is open in the editor.' }; let ops; try { ops = JSON.parse(inp.ops); } catch (e) { return { error: 'ops must be a JSON array' }; } const r = commit(ops, t('w12.updated')); return r.ok ? { ok: true, checks: r.checks.map(v => ({ severity: v.sev, code: v.code, values: v.p })) } : { ok: false, refused: st().msg && st().msg.text, errors: (r.errors || []).map(v => ({ code: v.code, values: v.p })) }; } },
    { name: 'wardrobe_plan', description: 'Plan the whole wardrobe interior from the customer\'s storage needs. profiles is a JSON array with one object per person: {who:"adult"|"child", items:{shirts,jackets,trousers,shortDresses,coats,longDresses,abayas (counts)}, folded (stacks), shoes (pairs), bags, accessories, jewellery, seasonal}. Ask about real storage needs first; never assume them from gender.', inputSchema: { type: 'object', properties: { profiles: { type: 'string' } }, required: ['profiles'] },
      execute: inp => { const w = model(); if (!w) return { error: 'No wardrobe is open in the editor.' }; let p; try { p = JSON.parse(inp.profiles); } catch (e) { return { error: 'profiles must be JSON' }; } const nw = W.plan({ W: w.W, H: w.H, D: w.D }, p, { doors: w.doors, handle: w.handle, plinth: w.plinth, light: w.light, mirror: w.mirror }); const errs = W.errors(nw, ctx()); if (errs.length) return { ok: false, errors: errs }; const before=E.furnitureHistorySnapshot();S.fur.w12=nw;W.syncLegacy(S.fur,nw);syncLinked();pushFurniture(before); paint(true); return { ok: true, sections: nw.sections.map(s => ({ kind: s.kind, widthMm: s.w, items: s.items.map(i => i.k + (i.use ? ':' + i.use : '')) })), why: nw.planWhy }; } },
    { name: 'design_knowledge', description: 'ELKA\'s source-referenced design knowledge base (garment hanging lengths, depths, shelf spans, hinge and drawer hardware, kitchen clearances). Each entry says whether it is typical guidance, ergonomic, hardware-specific, engineering, ELKA-approved or an assumption needing review.', inputSchema: { type: 'object', properties: {} }, execute: () => ({ entries: E.KB.forAI(), checked: E.KB.checked }) }
  ]);
  if (E.Agent && E.Agent.Tools && E.Agent.Tools.summary) { const s0 = E.Agent.Tools.summary; E.Agent.Tools.summary = () => { const o = s0(); const w = model(); if (w) o.wardrobe = { sizeMm: [w.W, w.H, w.D], doors: w.doors, sections: w.sections.map(s => ({ id: s.id, kind: s.kind, widthMm: s.w, items: s.items.map(i => ({ id: i.id, k: i.k, y: i.y, use: i.use, n: i.n })) })), selected: st().sel, errors: W.errors(w, ctx()).length }; return o; }; }
})(window.ELKA);
