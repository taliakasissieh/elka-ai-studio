/* ELKA AI V6 — "more luxurious, but within a budget".
   A deterministic search, not a language-model guess: every combination of cabinet fronts, countertop,
   handles and lighting package is priced by the same pricing engine as the estimate, and the most
   luxurious one at or under the limit is chosen. The layout and the number of cabinets never change here,
   so storage is kept. Prices stay demonstration prices until ELKA staff approve a quotation. */
(function (E) {
  'use strict';
  const S = E.S, t = (k, v) => E.t(k, v), L = o => E.L(o), money = n => E.m(n);
  const O = E.Opt = {};
  const isK = p => p.type === 'kitchen' || p.type === 'full';
  const HQ = { 'h-profile': 1, 'h-champ': 2, 'h-black': 2, 'h-knob': 1.5, 'h-push': 2 };

  /* lighting packages, in increasing order of luxury */
  const LIGHTS = p => {
    const isl = (p.modules || []).some(m => m.type === 'island'), inside = (p.modules || []).some(m => ['glass', 'tall', 'coffee'].includes(m.type));
    const out = [{ k: 'none', v: {} }, { k: 'plinth', v: { plinth: true } }];
    if (inside) out.push({ k: 'inside', v: { plinth: true, inside: true } });
    if (isl) out.push({ k: 'pendants', v: Object.assign({ plinth: true, pendants: true }, inside ? { inside: true } : {}) });
    return out;
  };
  const lightPts = v => (v.plinth ? 0.8 : 0) + (v.inside ? 0.8 : 0) + (v.pendants ? 1 : 0);
  const quality = (cfg, lv) => { const c = E.mat(cfg.cabMat), tp = E.mat(cfg.counterMat); return c.tier * 2 + (tp && tp.use.includes('top') ? tp.tier : 2) + (HQ[cfg.handle] || 1) + lightPts(lv || {}); };
  const withCfg = (p, cfg, lv) => { const q = E.clone(p); Object.assign(q, cfg); q.lighting = Object.assign({}, lv); (q.furniture || []).forEach(f => { f.mat = cfg.cabMat; f.handle = cfg.handle; }); return q; };
  const cur = p => ({ cabMat: p.cabMat, counterMat: p.counterMat, handle: p.handle, colour: p.colour });

  /* the search itself; returns a plan without changing the project */
  O.luxuryUnder = (p, goal) => {
    p = p || S.project;
    if (!goal || !(goal > 0)) return { error: 'noBudget' };
    if (E.quoteOf(p).empty || !E.optionCandidates) return { error: 'noDesign' };
    const before = E.total(p), curL = Object.assign({}, p.lighting || {}), curQ = quality(cur(p), curL);
    const base = E.optionCandidates(p), LS = isK(p) ? LIGHTS(p) : [{ k: 'none', v: {} }];
    /* lighting cost is additive, so price it once against the current finishes */
    const noL = E.total(withCfg(p, cur(p), {})), dL = LS.map(l => E.total(withCfg(p, cur(p), l.v)) - noL);
    /* c.total was priced with the project's current lighting; re-base it to "no lighting" */
    const curLd = E.total(withCfg(p, cur(p), curL)) - noL;
    const cands = [];
    base.forEach(c => LS.forEach((l, i) => cands.push({ cfg: c.cfg, lv: l.v, lk: l.k, approx: c.total - curLd + dL[i], q: quality(c.cfg, l.v), pref: c.pref || 0 })));
    cands.sort((a, b) => (b.q + b.pref * 0.15) - (a.q + a.pref * 0.15) || a.approx - b.approx);
    let best = null, tried = 0;
    for (const c of cands) { if (c.approx > goal * 1.02) continue; tried++; const exact = E.total(withCfg(p, c.cfg, c.lv)); if (exact <= goal) { best = Object.assign(c, { total: exact }); break; } if (tried > 60) break; }
    const minTotal = Math.min(...cands.map(c => c.approx));
    if (!best) return { fits: false, before, goal, minTotal: Math.round(minTotal), checked: cands.length };
    if (best.q <= curQ + 0.01 && before <= goal) return { fits: true, already: true, before, goal, spare: goal - before, checked: cands.length };
    return { fits: true, before, after: best.total, goal, spare: goal - best.total, cfg: best.cfg, lighting: best.lv, lk: best.lk, from: Object.assign(cur(p), { lighting: curL }), up: best.q > curQ + 0.01, checked: cands.length };
  };

  /* apply a plan to the live project (the conversation history keeps an undo step) */
  O.apply = r => { if (!r || !r.cfg) return false; const p = S.project; E.applyOption(r.cfg); p.lighting = Object.assign({}, r.lighting); return true; };

  /* explain in plain words, using only engine numbers */
  O.explain = (r, goal) => {
    if (r.error === 'noBudget') return t('o6.noBudget');
    if (r.error) return t('g.needDesign');
    if (!r.fits) return t('o6.cannot', { b: money(goal), m: money(r.minTotal) });
    if (r.already) return t('o6.already', { b: money(goal), a: money(r.before), d: money(r.spare) });
    const ch = [], f = r.from, c = r.cfg;
    if (c.cabMat !== f.cabMat) ch.push(t('o6.ch.cab', { a: L(E.mat(f.cabMat).name), b: L(E.mat(c.cabMat).name) }));
    if (c.counterMat !== f.counterMat && E.mat(c.counterMat)) ch.push(t('o6.ch.top', { a: E.mat(f.counterMat) ? L(E.mat(f.counterMat).name) : '—', b: L(E.mat(c.counterMat).name) }));
    if (c.handle !== f.handle) ch.push(t('o6.ch.hd', { a: L(E.handle(f.handle).name), b: L(E.handle(c.handle).name) }));
    const lOn = Object.keys(r.lighting).filter(k => r.lighting[k] && !(f.lighting || {})[k]);
    if (lOn.length) ch.push(t('o6.ch.light', { v: lOn.map(k => t('o6.l.' + k)).join(', ') }));
    return t('o6.done', { b: money(goal), a: money(r.before), z: money(r.after), d: money(r.spare), n: r.checked }) + (ch.length ? '\n• ' + ch.join('\n• ') : '') + '\n' + t('o6.keep');
  };
  /* Pure, exact-price budget review. A result is an offer, not a live edit. */
  O.reviewBudget = (p, opts = {}) => {
    if (!p.modules?.length && p.furniture?.length) return O.reviewFurnitureBudget(p,opts);
    const beforeJOD = E.total(p), targetJOD = Number(opts.targetJOD ?? p.budget);
    const base = { beforeJOD, targetJOD, afterJOD: beforeJOD, gapJOD: Math.max(0, beforeJOD-targetJOD), fits: false, changed: false, changes: [], conflicts: [], candidate: null, cfg: null };
    if (!Number.isFinite(targetJOD) || targetJOD <= 0 || !Number.isFinite(beforeJOD) || E.quoteOf(p).empty) return {...base, conflicts:['No valid budget or priced design.']};
    if (!(p.modules || []).length || !isK(p)) return {...base, conflicts:['Budget review currently supports kitchen designs only.']};
    if (E.validate && E.validate(p,0).some(v=>v.sev==='err')) return {...base,conflicts:['Correct existing layout errors before selecting budget options.']};
    const lock = new Set([...Object.keys(p.locks||{}).filter(k=>p.locks[k]), ...Object.entries(p.req?.materials||{}).filter(([,v])=>v?.locked).map(([k])=>k), ...(opts.lockedFields||[]), ...(opts.explicitFields||[])]);
    base.locked=[...lock];
    for(const [k,v] of Object.entries(p.req?.materials||{})) if(v?.locked&&v.id!==p[k]) return {...base,conflicts:['Apply the requested locked finish before pricing alternatives.']};
    if (beforeJOD <= targetJOD) return {...base,fits:true,gapJOD:0,candidate:E.clone(p),cfg:{}};
    const values = (k, items) => [...new Set([p[k], ...(lock.has(k)?[]:items)])].filter(x=>x!=null);
    const mats = E.cfg.mats || [], handles = E.HANDLES || [];
    const cabs=values('cabMat',mats.filter(m=>m.use?.includes('cab')&&!['m-glass','m-metal'].includes(m.id)&&(!lock.has('colour')||!!m.paint===!!E.mat(p.cabMat)?.paint)).map(m=>m.id));
    const tops=values('counterMat',mats.filter(m=>m.use?.includes('top')&&Number.isFinite(m.top)&&m.top>0).map(m=>m.id));
    const hs=values('handle',handles.filter(m=>Number.isFinite(m.price)&&m.price>=0).map(m=>m.id));
    const lights=Object.assign({},p.lighting||{}), removable=['plinth','inside','pendants'].filter(k=>lights[k]&&!lock.has('lighting')&&!lock.has(k)&&!lock.has('lighting.'+k));
    const lightingOptions=Array.from({length:1<<removable.length},(_,i)=>{const v={...lights};removable.forEach((k,j)=>{if(i&(1<<j))v[k]=false});return v});
    const fields=['cabMat','counterMat','handle','colour'], rows=[];
    if(cabs.length*tops.length*hs.length*lightingOptions.length>10000)return {...base,conflicts:['Catalogue too large for a complete bounded price search.']};
    for(const cabMat of cabs)for(const counterMat of tops)for(const handle of hs)for(const lighting of lightingOptions){
      const q=E.clone(p), colour=E.mat(cabMat)?.paint&&!p.colour?(cabMat===p.cabMat||lock.has('colour')?p.colour:'ivory'):p.colour;
      Object.assign(q,{cabMat,counterMat,handle,colour,lighting});
      const changes=fields.filter(k=>q[k]!==p[k]).map(k=>({field:k,from:p[k],to:q[k]}));
      removable.filter(k=>lights[k]!==lighting[k]).forEach(k=>changes.push({field:'lighting.'+k,from:lights[k],to:lighting[k]}));
      if(!changes.length)continue;
      const total=E.total(q);if(!Number.isFinite(total)||total>=beforeJOD)continue;
      rows.push({total,changes,cfg:{cabMat,counterMat,handle,colour,lighting:{...lighting}}});
      rows.sort((a,b)=>a.total-b.total||a.changes.length-b.changes.length); if(rows.length>3) rows.pop();
    }
    const best=rows[0];
    if(!best)return {...base,conflicts:['No lower-cost catalogued combination preserves the protected choices and current layout.']};
    return {...base,afterJOD:best.total,gapJOD:Math.max(0,best.total-targetJOD),fits:best.total<=targetJOD,changed:true,changes:best.changes,candidate:Object.assign(E.clone(p),best.cfg),cfg:best.cfg,locked:[...lock],conflicts:best.total>targetJOD?['The lowest-priced catalogued combination preserving the protected choices and layout remains above target.']:[],alternatives:rows.slice(0,3).map(({total,changes,cfg})=>({totalJOD:total,estimateJOD:total,savingsJOD:beforeJOD-total,changes,cfg})),requiresApproval:true};
  };
  // Exact catalogue comparison for a single standalone furniture piece. Only
  // finish and hardware may vary, never panel geometry or internal storage.
  O.reviewFurnitureBudget=(p,opts={})=>{
    const targetJOD=Number(opts.targetJOD??p.budget),beforeJOD=E.total(p);
    const base={targetJOD,beforeJOD,afterJOD:beforeJOD,gapJOD:Math.max(0,beforeJOD-targetJOD),fits:false,changed:false,changes:[],conflicts:[],candidate:null,cfg:null,alternatives:[]};
    const fail=s=>({...base,conflicts:[s]});
    if(!Number.isFinite(targetJOD)||targetJOD<=0||!Number.isFinite(beforeJOD)||E.quoteOf(p).empty)return fail('No valid budget or priced design.');
    if(p.modules?.length||p.furniture?.length!==1)return fail('Select a single furniture piece before reviewing its budget.');
    const f=p.furniture[0];
    if(f.w12&&(!E.W12||E.W12.errors(f.w12).length||E.W12.normalizeHandle(f.w12.handle)!==f.handle))return fail('Resolve existing furniture model errors before reviewing its budget.');
    const lock=new Set([...Object.keys(p.locks||{}).filter(k=>p.locks[k]),...Object.entries(p.req?.materials||{}).filter(([,v])=>v?.locked).map(([k])=>k),...(opts.explicitFields||[]),...(opts.lockedFields||[])]);
    base.locked=[...lock]; const req=p.req?.materials?.cabMat;
    if(req?.locked&&req.id!==f.mat)return fail('Apply the requested locked furniture finish before pricing alternatives.');
    if(beforeJOD<=targetJOD)return {...base,fits:true,gapJOD:0,candidate:E.clone(p)};
    const finishLocked=lock.has('cabMat')||lock.has('mat')||lock.has('furniture')||lock.has('colour'),handleLocked=lock.has('handle')||lock.has('furniture');
    const mats=[...new Set([f.mat,...(finishLocked?[]:E.cfg.mats.filter(m=>m.use?.includes('cab')&&!['m-glass','m-metal'].includes(m.id)&&Number.isFinite(m.factor)&&m.factor>0).map(m=>m.id))])];
    const handles=[...new Set([f.handle,...(handleLocked?[]:E.HANDLES.filter(h=>Number.isFinite(h.price)&&h.price>=0).map(h=>h.id))])];
    if(mats.length*handles.length>1000)return fail('Catalogue too large for a complete bounded price search.');
    const rows=[];
    for(const mat of mats)for(const handle of handles){
      const q=E.clone(p),c=q.furniture[0],changes=[];
      if(mat!==f.mat){c.mat=mat;changes.push({field:'cabMat',from:f.mat,to:mat,pieceId:f.id});if(E.mat(mat).paint&&!c.colour){c.colour='ivory';changes.push({field:'colour',from:f.colour||'',to:'ivory',pieceId:f.id});}}
      if(handle!==f.handle){c.handle=handle;if(c.w12){const r=E.W12.apply(c.w12,{op:'set',handle});if(!r.ok||E.W12.errors(r.model).length||JSON.stringify(E.W12.panels(r.model))!==JSON.stringify(E.W12.panels(c.w12)))continue;c.w12=r.model;}changes.push({field:'handle',from:f.handle,to:handle,pieceId:f.id});}
      if(!changes.length)continue;
      const price=E.total(q);if(!Number.isFinite(price)||price>=beforeJOD)continue;
      rows.push({estimateJOD:price,changes,candidate:q});
      rows.sort((a,b)=>a.estimateJOD-b.estimateJOD||a.changes.length-b.changes.length);if(rows.length>3)rows.pop();
    }
    const best=rows[0];if(!best)return fail('No lower-cost catalogued finish or handle preserves the protected furniture choices.');
    return {...base,afterJOD:best.estimateJOD,gapJOD:Math.max(0,best.estimateJOD-targetJOD),fits:best.estimateJOD<=targetJOD,changed:true,candidate:best.candidate,changes:best.changes,alternatives:rows.map(a=>({estimateJOD:a.estimateJOD,totalJOD:a.estimateJOD,savingsJOD:beforeJOD-a.estimateJOD,changes:a.changes})),requiresApproval:true,conflicts:best.estimateJOD>targetJOD?['The lowest-priced catalogued finish and handle preserving this furniture layout remains above target.']:[]};
  };
  // Optional, explicitly labelled trade-offs. These never become a candidate
  // automatically: the customer must request the changed requirement in a new turn.
  O.budgetTradeoffs=(p,targetJOD)=>{
    if(!isK(p)||!p.modules?.length||!Number.isFinite(targetJOD)||E.total(p)<=targetJOD)return [];
    const before=E.total(p),rows=[];
    const add=(q,changes)=>{
      if(E.validate(q,0).some(v=>v.sev==='err')||E.Kit12?.analyse(q).issues.some(v=>v.sev==='err'))return;
      if(['sink','fridge','hob','oven','hood','dw'].some(k=>p.modules.some(m=>m.type===k)&&!q.modules.some(m=>m.type===k)))return;
      const priced=E.total(q);
      if(Number.isFinite(priced)&&priced<before)rows.push({estimateJOD:priced,savingsJOD:before-priced,changes,requiresRelaxation:true});
    };
    for(const [field,id] of [['counterMat','m-hpl'],['cabMat','m-melamine']]){
      if(p[field]===id||!E.mat(id))continue;
      const q=E.clone(p);q[field]=id;
      if(field==='cabMat'&&E.mat(id).paint&&!q.colour)q.colour='ivory';
      add(q,[{field,from:p[field],to:id}]);
    }
    const island=p.modules.find(m=>m.type==='island'&&!m.pen);
    if(island){
      const q=E.clone(p);q.islandOn=false;if(['island','peninsula'].includes(q.layout))q.layout='straight';
      q.modules=E.generateLayout(q);
      if(!q.modules.some(m=>m.type==='island'))add(q,[{field:'island',from:true,to:false},...(q.layout!==p.layout?[{field:'layout',from:p.layout,to:q.layout}]:[])]);
    }
    if(p.layout!=='straight'&&!island){
      const q=E.clone(p);q.layout='straight';q.islandOn=false;q.modules=E.generateLayout(q);
      add(q,[{field:'layout',from:p.layout,to:q.layout}]);
    }
    return rows.sort((a,b)=>a.estimateJOD-b.estimateJOD).slice(0,3);
  };
})(window.ELKA);
