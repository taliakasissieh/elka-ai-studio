/* ELKA AI — material textures, 2D plan drawing and the conceptual 3D preview (Three.js r128).
   These are conceptual previews only, never presented as 2020 Design renderings. */
'use strict';
(function (E) {
  /* ---------- Procedural material textures (shared by swatches and 3D) ---------- */
  const texC = {};
  E.matColour = (m, colourId) => (m && m.paint && colourId && E.colour(colourId)) ? E.colour(colourId).hex : (m ? m.c[0] : '#ccc');
  E.texCanvas = function (id, colourId, size) {
    size = size || 256; const key = id + '|' + (colourId || '') + '|' + size; if (texC[key]) return texC[key];
    const m = E.mat(id) || E.cfg.mats[0], cv = document.createElement('canvas'); cv.width = cv.height = size;
    const x = cv.getContext('2d'); let seed = [...(id + (colourId || ''))].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483647 || 1;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const base = E.matColour(m, colourId), c1 = m.c[1] || shade(base, -0.18), c2 = m.c[2] || shade(base, 0.12);
    x.fillStyle = base; x.fillRect(0, 0, size, size);
    const dots = (n, cols, r0, r1, a0, a1) => { for (let i = 0; i < n; i++) { x.globalAlpha = a0 + rnd() * (a1 - a0); x.fillStyle = cols[Math.floor(rnd() * cols.length)]; const r = r0 + rnd() * (r1 - r0); x.beginPath(); x.arc(rnd() * size, rnd() * size, r, 0, 7); x.fill(); } x.globalAlpha = 1; };
    if (m.tex === 'wood') {
      for (let i = 0; i < 26; i++) { x.globalAlpha = 0.06 + rnd() * 0.08; x.fillStyle = rnd() > 0.5 ? c1 : c2; x.fillRect(rnd() * size, 0, 4 + rnd() * 22, size); }
      for (let i = 0; i < 90; i++) {
        const x0 = rnd() * size, amp = 1 + rnd() * 6, f = 0.01 + rnd() * 0.03, ph = rnd() * 6;
        x.globalAlpha = 0.12 + rnd() * 0.35; x.strokeStyle = rnd() > 0.35 ? c1 : c2; x.lineWidth = 0.4 + rnd() * 1.8; x.beginPath();
        for (let y = 0; y <= size; y += 6) { const xx = x0 + Math.sin(y * f + ph) * amp + Math.sin(y * 0.004 + i) * 6; y ? x.lineTo(xx, y) : x.moveTo(xx, y); }
        x.stroke();
      }
      x.globalAlpha = 1;
    } else if (m.tex === 'paint' || m.tex === 'gloss') {
      const g = x.createLinearGradient(0, 0, 0, size); g.addColorStop(0, shade(base, 0.05)); g.addColorStop(1, shade(base, -0.06)); x.fillStyle = g; x.fillRect(0, 0, size, size);
      dots(500, [shade(base, -0.1), shade(base, 0.1)], 0.3, 0.8, 0.04, 0.1);
      if (m.tex === 'gloss') { const h = x.createLinearGradient(0, 0, size, size); h.addColorStop(0.3, 'rgba(255,255,255,0)'); h.addColorStop(0.45, 'rgba(255,255,255,.55)'); h.addColorStop(0.55, 'rgba(255,255,255,0)'); x.fillStyle = h; x.fillRect(0, 0, size, size); }
    } else if (m.tex === 'stone' || m.tex === 'speck') {
      dots(m.tex === 'speck' ? 2600 : 1400, [c1, c2, shade(base, -0.25)], 0.3, 1.3, 0.25, 0.7);
      if (m.tex === 'speck') dots(40, [shade(base, -0.3), '#fff'], 1, 2.4, 0.3, 0.6);
    } else if (m.tex === 'granite') {
      dots(4200, ['#0f0f0f', '#5f5a53', '#9d958a', '#c9c2b6', '#6b5843'], 0.4, 1.8, 0.4, 0.95);
    } else if (m.tex === 'marble' || m.tex === 'cloud') {
      if (m.tex === 'cloud') for (let i = 0; i < 18; i++) { const gx = rnd() * size, gy = rnd() * size, r = 30 + rnd() * 90; const g = x.createRadialGradient(gx, gy, 0, gx, gy, r); g.addColorStop(0, hexA(c1, 0.22)); g.addColorStop(1, hexA(c1, 0)); x.fillStyle = g; x.fillRect(0, 0, size, size); }
      const veins = m.tex === 'marble' ? 9 : 4;
      for (let v = 0; v < veins; v++) {
        let px = rnd() * size, py = 0, ang = Math.PI / 2 + (rnd() - 0.5);
        x.strokeStyle = v % 4 === 3 && m.c[2] ? m.c[2] : c1; x.globalAlpha = m.tex === 'marble' ? 0.25 + rnd() * 0.45 : 0.15; x.lineWidth = 0.6 + rnd() * (m.tex === 'marble' ? 2.6 : 1.2);
        x.shadowColor = c1; x.shadowBlur = 3; x.beginPath(); x.moveTo(px, py);
        for (let s = 0; s < 120 && py < size + 10; s++) { ang += (rnd() - 0.5) * 0.5; px += Math.cos(ang) * 4; py += Math.abs(Math.sin(ang)) * 4 + 0.5; x.lineTo(px, py); }
        x.stroke();
      }
      x.shadowBlur = 0; x.globalAlpha = 1;
    } else if (m.tex === 'glass') {
      const g = x.createLinearGradient(0, 0, size, size); g.addColorStop(0, shade(base, 0.25)); g.addColorStop(1, shade(base, -0.2)); x.fillStyle = g; x.fillRect(0, 0, size, size);
      for (let i = 0; i < size; i += 8) { x.globalAlpha = 0.18; x.fillStyle = '#fff'; x.fillRect(i, 0, 2, size); x.globalAlpha = 0.12; x.fillStyle = '#000'; x.fillRect(i + 5, 0, 2, size); }
      x.globalAlpha = 1;
    } else if (m.tex === 'metal') {
      for (let i = 0; i < 420; i++) { x.globalAlpha = 0.05 + rnd() * 0.1; x.fillStyle = rnd() > 0.5 ? '#fff' : '#5b4a33'; x.fillRect(0, rnd() * size, size, 0.6 + rnd()); }
      x.globalAlpha = 1;
    }
    texC[key] = cv; return cv;
  };
  const urlC = {};
  E.swatch = (id, colourId) => {
    const img = E.S && E.S.settings && E.S.settings.matImg && E.S.settings.matImg[id];
    if (img && /^data:image\//.test(img)) return img;
    const k = id + '|' + (colourId || ''); if (!urlC[k]) { try { urlC[k] = E.texCanvas(id, colourId, 192).toDataURL('image/jpeg', 0.86); } catch (e) { urlC[k] = ''; } } return urlC[k];
  };
  E.swatchStyle = (id, colourId) => { const u = E.swatch(id, colourId); const m = E.mat(id); return u ? `background:${E.matColour(m, colourId)} url(${u}) center/cover` : `background:${E.matColour(m, colourId)}`; };
  function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255; const t = f < 0 ? 0 : 255, p = Math.abs(f); r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); }
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
  E.shade = shade;

  /* ---------- 2D plan (SVG string, cm units) ---------- */
  const APPL_T = ['sink', 'dw', 'hob', 'fridge', 'oven', 'hood'];
  E.planSVG = function (p, o) {
    o = o || {}; const { L, W } = p.room, T = 12, px = o.px || 600, fit = m0 => Math.min(px / (L + 2 * m0), o.pxh ? o.pxh / (W + 2 * m0) : Infinity);
    const M = o.mini ? 24 : Math.max(56, T + 12.5 / fit(56) * 2.9);
    const k = fit(M), fs = (o.mini ? 10 : 12.5) / k, sw = 1 / k;
    const cab = E.mat(p.cabMat), cabCol = E.matColour(cab, p.colour), warn = new Set(o.warn || []);
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${L + 2 * M} ${W + 2 * M}" class="plan-svg" direction="ltr" role="img" aria-label="${E.esc(o.label || 'Kitchen plan')}" font-family="Jost, sans-serif">`;
    s += `<rect x="0" y="0" width="${L}" height="${W}" fill="var(--floor)"/>`;
    if (!o.mini) { for (let x = 50; x < L; x += 50) s += `<line x1="${x}" y1="0" x2="${x}" y2="${W}" stroke="var(--grid)" stroke-width="${sw}"/>`; for (let y = 50; y < W; y += 50) s += `<line x1="0" y1="${y}" x2="${L}" y2="${y}" stroke="var(--grid)" stroke-width="${sw}"/>`; }
    s += `<g fill="var(--wallc)"><rect x="${-T}" y="${-T}" width="${L + 2 * T}" height="${T}"/><rect x="${-T}" y="${W}" width="${L + 2 * T}" height="${T}"/><rect x="${-T}" y="0" width="${T}" height="${W}"/><rect x="${L}" y="0" width="${T}" height="${W}"/></g>`;
    const op = (o2, kind) => {
      const r = { N: [o2.pos, -T, o2.w, T], S: [o2.pos, W, o2.w, T], W: [-T, o2.pos, T, o2.w], E: [L, o2.pos, T, o2.w] }[o2.wall]; if (!r) return '';
      let g = `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="${kind === 'win' ? 'var(--glass)' : 'var(--floor)'}"/>`;
      if (kind === 'win') { const h = o2.wall === 'N' || o2.wall === 'S'; g += h ? `<line x1="${r[0]}" y1="${r[1] + T / 2}" x2="${r[0] + r[2]}" y2="${r[1] + T / 2}" stroke="var(--wallc)" stroke-width="${sw * 1.5}"/>` : `<line x1="${r[0] + T / 2}" y1="${r[1]}" x2="${r[0] + T / 2}" y2="${r[1] + r[3]}" stroke="var(--wallc)" stroke-width="${sw * 1.5}"/>`; }
      else { const w = o2.w, a = { N: [o2.pos, 0, o2.pos, w, o2.pos + w, 0, 0], S: [o2.pos, W, o2.pos, W - w, o2.pos + w, W, 1], W: [0, o2.pos, w, o2.pos, 0, o2.pos + w, 1], E: [L, o2.pos, L - w, o2.pos, L, o2.pos + w, 0] }[o2.wall];
        g += `<path d="M${a[0]} ${a[1]} L${a[2]} ${a[3]} A${w} ${w} 0 0 ${a[6]} ${a[4]} ${a[5]}" fill="none" stroke="var(--mute)" stroke-width="${sw}" stroke-dasharray="${4 * sw} ${3 * sw}"/><line x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}" stroke="var(--ink)" stroke-width="${sw * 2}"/>`; }
      return g;
    };
    (p.room.windows || []).forEach(w => s += op(w, 'win'));
    (p.room.doors || []).forEach(d => s += op(d, 'door'));
    const mods = [...(p.modules || [])].sort((a, b) => (E.MOD[a.type].level === 'wall') - (E.MOD[b.type].level === 'wall'));
    mods.forEach(m => {
      const f = E.fp(m), lv = E.MOD[m.type].level, isA = APPL_T.includes(m.type) && !(p.hidden && p.hidden[m.type]), sel = o.sel === m.id, bad = warn.has(m.id);
      const fill = lv === 'wall' ? 'none' : m.type === 'island' ? cabCol : isA ? 'var(--appl)' : cabCol;
      const stroke = sel ? 'var(--champ)' : bad ? 'var(--err)' : lv === 'wall' ? 'var(--ink)' : 'var(--line-strong)';
      s += `<g class="mod${sel ? ' sel' : ''}" data-id="${m.id}" transform="translate(${f.x} ${f.y})">`;
      s += `<rect width="${f.w}" height="${f.h}" fill="${fill}" ${lv === 'wall' ? `fill-opacity="0" stroke-dasharray="${5 * sw} ${3 * sw}"` : `fill-opacity="${m.type === 'filler' ? 0.5 : 0.92}"`} stroke="${stroke}" stroke-width="${(sel || bad ? 3 : 1) * sw}" rx="${sw}"/>`;
      if (lv !== 'wall') { const fr = { 0: [0, f.h, f.w, f.h], 180: [0, 0, f.w, 0], 90: [f.w, 0, f.w, f.h], 270: [0, 0, 0, f.h] }[m.rot]; if (fr) s += `<line x1="${fr[0]}" y1="${fr[1]}" x2="${fr[2]}" y2="${fr[3]}" stroke="var(--champ)" stroke-width="${2.2 * sw}"/>`; }
      if (m.type === 'sink') s += `<rect x="${f.w * 0.18}" y="${f.h * 0.2}" width="${f.w * 0.64}" height="${f.h * 0.6}" rx="${4}" fill="none" stroke="var(--on-appl)" stroke-width="${sw * 1.2}"/>`;
      if (m.type === 'hob') { const r = Math.min(f.w, f.h) * 0.14; [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]].forEach(([a, b]) => s += `<circle cx="${f.w * a}" cy="${f.h * b}" r="${r}" fill="none" stroke="var(--on-appl)" stroke-width="${sw * 1.2}"/>`); }
      if (m.type === 'island' && !o.mini) s += `<rect x="${f.w * 0.04}" y="${f.h * 0.04}" width="${f.w * 0.92}" height="${f.h * 0.92}" fill="none" stroke="var(--on-wal)" stroke-opacity=".5" stroke-width="${sw}"/>`;
      if (!o.mini && lv !== 'wall' && Math.min(f.w, f.h) > fs * 1.2 && Math.max(f.w, f.h) > fs * 2.2 && !['sink', 'hob'].includes(m.type)) {
        const vert = f.h > f.w * 1.3; const txt = E.MOD[m.type].code + m.w;
        s += `<text x="${f.w / 2}" y="${f.h / 2}" font-size="${fs * 0.86}" text-anchor="middle" dominant-baseline="central" fill="${lv === 'wall' ? 'var(--ink)' : isA ? 'var(--on-appl)' : 'var(--on-wal)'}" ${vert ? `transform="rotate(-90 ${f.w / 2} ${f.h / 2})"` : ''} style="pointer-events:none">${txt}</text>`;
      }
      s += `</g>`;
    });
    if (!o.mini) {
      const sk = p.modules.find(m => m.type === 'sink'), hb = p.modules.find(m => m.type === 'hob'), fr = p.modules.find(m => m.type === 'fridge');
      if (sk && hb && fr && o.triangle !== false) { const c = m => { const f = E.fp(m); return [f.x + f.w / 2, f.y + f.h / 2]; }; const pts = [c(sk), c(hb), c(fr)]; s += `<polygon points="${pts.map(p2 => p2.join(',')).join(' ')}" fill="var(--champ)" fill-opacity=".08" stroke="var(--champ)" stroke-width="${1.4 * sw}" stroke-dasharray="${6 * sw} ${4 * sw}" style="pointer-events:none"/>`; }
      const dy = -T - fs * 1.6, dx = -T - fs * 1.6;
      s += `<g stroke="var(--mute)" stroke-width="${sw}" style="pointer-events:none"><line x1="0" y1="${dy}" x2="${L}" y2="${dy}"/><line x1="0" y1="${dy - fs * 0.5}" x2="0" y2="${dy + fs * 0.5}"/><line x1="${L}" y1="${dy - fs * 0.5}" x2="${L}" y2="${dy + fs * 0.5}"/><line x1="${dx}" y1="0" x2="${dx}" y2="${W}"/><line x1="${dx - fs * 0.5}" y1="0" x2="${dx + fs * 0.5}" y2="0"/><line x1="${dx - fs * 0.5}" y1="${W}" x2="${dx + fs * 0.5}" y2="${W}"/></g>`;
      s += `<text x="${L / 2}" y="${dy - fs * 0.45}" font-size="${fs}" text-anchor="middle" fill="var(--ink)" style="paint-order:stroke;stroke:var(--bg);stroke-width:${4 * sw}px">${L} cm</text>`;
      s += `<text x="${dx - fs * 0.45}" y="${W / 2}" font-size="${fs}" text-anchor="middle" fill="var(--ink)" transform="rotate(-90 ${dx - fs * 0.45} ${W / 2})" style="paint-order:stroke;stroke:var(--bg);stroke-width:${4 * sw}px">${W} cm</text>`;
    }
    return s + '</svg>';
  };

})(window.ELKA);
