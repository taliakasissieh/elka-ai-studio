/* ELKA AI — self-contained WebGL 1 renderer for the conceptual kitchen preview.
   No external library or CDN: works offline on the showroom computer and on iPad Safari.
   Features: textured materials with real-world UV scale, sun + hemisphere + local (LED / pendant) lights,
   soft shadow mapping, door/drawer fronts with gaps, shaker and fluted fronts, handles, appliances,
   countertops, splashback, oak floor, window light, orbit / pinch / zoom, and an on-device rendering self-check.
   It is a conceptual preview, never a 2020 Design rendering. */
'use strict';
(function (E) {
  /* ---------- tiny matrix helpers (column-major) ---------- */
  const V = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
  const M4 = {
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), nf = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]); },
    ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
    look(e, c, u) { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross(u, z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); },
    mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[i + k * 4] * b[k + j * 4]; o[i + j * 4] = s; } return o; }
  };
  const lin = hex => { const n = parseInt(String(hex).replace('#', ''), 16); return [n >> 16, n >> 8 & 255, n & 255].map(c => Math.pow(c / 255, 2.2)); };

  /* ---------- shaders ---------- */
  /* vertex animation: aA1 = (pivot x, pivot z, mode); mode ±1 = door hinged left/right, 2 = drawer (aA2 = travel), 3/4 = hidden while doors/drawers are open */
  const VS = `attribute vec3 aPos;attribute vec3 aNor;attribute vec2 aUv;attribute vec3 aA1;attribute vec3 aA2;uniform mat4 uVP;uniform mat4 uLVP;uniform float uOpenD;uniform float uOpenW;uniform vec4 uGO[16];varying vec3 vPos;varying vec3 vNor;varying vec2 vUv;varying vec4 vL;
float go(float g){int i=int(g/4.0+0.01);vec4 v=uGO[0];for(int k=1;k<16;k++){if(k==i)v=uGO[k];}float c=g-float(i)*4.0;return c<0.5?v.x:c<1.5?v.y:c<2.5?v.z:v.w;}void main(){vec3 p=aPos;vec3 n=aNor;float md=aA1.z;float gg=aA2.z>0.5?go(aA2.z):0.0;float oD=max(uOpenD,gg);float oW=max(uOpenW,gg);if(md>4.5){p.xz+=aA2.xy*oD;}else if(md>2.5){if((md<3.5&&oD>0.01)||(md>3.5&&oW>0.01))p.y-=100.0;}else if(md>1.5){p.xz+=aA2.xy*oW;}else if(md>0.5||md<-0.5){float an=-md*oD*1.6;float c=cos(an);float s=sin(an);vec2 d=p.xz-aA1.xy;p.xz=aA1.xy+vec2(d.x*c+d.y*s,-d.x*s+d.y*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);}vPos=p;vNor=n;vUv=aUv;vL=uLVP*vec4(p,1.0);gl_Position=uVP*vec4(p,1.0);}`;
  /* physically based shading (GGX specular, Schlick Fresnel, Smith visibility) with a sky/ground environment term,
     PCF sun shadows, up to four local lights and a contact-occlusion map for the floor */
  const FS = `precision highp float;uniform sampler2D uTex;uniform sampler2D uNrmT;uniform sampler2D uRghT;uniform sampler2D uEnvT;uniform float uUseN;uniform float uUseR;uniform float uUseEnv;uniform float uEnvI;uniform sampler2D uShadow;uniform sampler2D uAOt;uniform float uUseTex;uniform vec3 uColor;uniform vec3 uEmis;uniform vec3 uSunDir;uniform vec3 uSunCol;uniform vec3 uSky;uniform vec3 uGround;uniform vec3 uCam;
uniform float uSpec;uniform float uRough;uniform float uMetal;uniform float uAlpha;uniform float uRecv;uniform float uSS;uniform float uAOmode;uniform vec4 uAOm;uniform vec3 uPLp[4];uniform vec3 uPLc[4];varying vec3 vPos;varying vec3 vNor;varying vec2 vUv;varying vec4 vL;
float unpack(vec4 c){return dot(c,vec4(1.0,1.0/255.0,1.0/65025.0,1.0/16581375.0));}
float shadowF(){vec3 p=vL.xyz/vL.w*0.5+0.5;if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0||p.z>1.0)return 1.0;float s=0.0;float st=PCFR>1?1.0:1.5;for(int i=-PCFR;i<=PCFR;i++){for(int j=-PCFR;j<=PCFR;j++){float d=unpack(texture2D(uShadow,p.xy+vec2(float(i),float(j))*st/uSS));s+=(p.z-0.0025>d)?0.0:1.0;}}return s/float((2*PCFR+1)*(2*PCFR+1));}
void main(){vec3 base=uColor;vec3 tx=vec3(1.0);if(uUseTex>0.5){tx=texture2D(uTex,vUv).rgb;base*=pow(tx,vec3(2.2));}
vec3 N=normalize(vNor);if(!gl_FrontFacing)N=-N;
#ifdef GL_OES_standard_derivatives
if(uUseN>0.5){vec3 q1=dFdx(vPos),q2=dFdy(vPos);vec2 t1=dFdx(vUv),t2=dFdy(vUv);vec3 c1=cross(q2,N),c2=cross(N,q1);vec3 Tg=c1*t1.x+c2*t2.x;vec3 Bg=c1*t1.y+c2*t2.y;float im=inversesqrt(max(max(dot(Tg,Tg),dot(Bg,Bg)),1e-20));vec3 nm=texture2D(uNrmT,vUv).xyz*2.0-1.0;N=normalize(Tg*im*nm.x+Bg*im*nm.y+N*nm.z);}else if(uUseTex>0.5){float h=dot(tx,vec3(0.3,0.59,0.11));vec3 dx=dFdx(vPos),dy=dFdy(vPos);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);vec3 g=sign(det)*(hx*r1+hy*r2);float bs=0.16*clamp(uRough,0.3,1.0)*(1.0-uMetal);if(abs(det)>1e-12){N=normalize(abs(det)*N-bs*g);}}
#endif
vec3 Vw=normalize(uCam-vPos);float NdV=max(dot(N,Vw),0.001);float sh=uRecv>0.5?shadowF():1.0;
float ao=1.0;if(uAOmode>0.5){if(uAOmode<1.5){ao=mix(0.38,1.0,texture2D(uAOt,(vPos.xz-uAOm.xy)/uAOm.zw).r);}else{ao=0.7+0.3*smoothstep(0.0,0.32,vPos.y);}}
float r=clamp(uRough*(uUseR>0.5?(0.55+0.9*texture2D(uRghT,vUv).g):1.0),0.05,1.0);// Vary the satin finish with the sampled grain when no measured map is present.
if(uUseR<0.5 && uUseTex>0.5 && r<0.72){
 float grain=dot(tx,vec3(.2126,.7152,.0722));
 r=clamp(r+(.5-grain)*.14,.08,.82);
}
float a2=r*r*r*r;vec3 F0=mix(vec3(0.04*uSpec*2.2),base,uMetal);vec3 dif=base*(1.0-uMetal);
vec3 L=uSunDir;float NdL=max(dot(N,L),0.0);vec3 H=normalize(L+Vw);float NdH=max(dot(N,H),0.0);float dd=NdH*NdH*(a2-1.0)+1.0;float k=(r+1.0)*(r+1.0)/8.0;
vec3 F=F0+(1.0-F0)*pow(1.0-max(dot(H,Vw),0.0),5.0);vec3 spec=min(a2/(3.14159*dd*dd)*(1.0/((NdV*(1.0-k)+k)*(NdL*(1.0-k)+k)))*0.25,30.0)*F*NdL*sh;
vec3 hemi=mix(uGround,uSky,N.y*0.5+0.5);vec3 pl=vec3(0.0);vec3 pls=vec3(0.0);
for(int i=0;i<4;i++){vec3 d=uPLp[i]-vPos;float dist=max(length(d),0.05);vec3 l=d/dist;float att=1.0/(1.0+dist*dist*7.0);float nl=max(dot(N,l),0.0);pl+=uPLc[i]*nl*att;vec3 h=normalize(l+Vw);float nh=max(dot(N,h),0.0);float d2=nh*nh*(a2-1.0)+1.0;pls+=uPLc[i]*att*nl*min(a2/(3.14159*d2*d2),24.0)*0.2;}
vec3 Rf=reflect(-Vw,N);vec3 env=mix(uGround*0.9,uSky*1.55,smoothstep(-0.25,0.6,Rf.y));if(uUseEnv>0.5){vec2 eu=vec2(atan(Rf.z,Rf.x)*0.15915+0.5,acos(clamp(Rf.y,-1.0,1.0))*0.31831);env=pow(texture2D(uEnvT,eu,r*6.0).rgb,vec3(2.2))*uEnvI;}// Broad daylight source reflected in polished stone and brushed hardware.
if(uUseEnv<0.5){
 float aperture=pow(max(0.,dot(Rf,normalize(vec3(-.68,.28,.67)))),mix(65.,4.,r));
 env+=vec3(2.8,2.62,2.36)*aperture*(1.-r);
}
vec3 Fe=F0+(max(vec3(1.0-r),F0)-F0)*pow(1.0-NdV,5.0);
vec3 col=dif*(hemi*ao+uSunCol*NdL*sh+pl*ao)+uSunCol*spec+pls*F0*4.0+env*Fe*(1.0-r*0.85)*ao+uEmis;
col*=0.99;col=clamp((col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14),0.0,1.0);gl_FragColor=vec4(pow(col,vec3(1.0/2.2)),uAlpha);}`;
  const VSD = `attribute vec3 aPos;attribute vec3 aA1;attribute vec3 aA2;uniform mat4 uLVP;uniform float uOpenD;uniform float uOpenW;uniform vec4 uGO[16];float go(float g){int i=int(g/4.0+0.01);vec4 v=uGO[0];for(int k=1;k<16;k++){if(k==i)v=uGO[k];}float c=g-float(i)*4.0;return c<0.5?v.x:c<1.5?v.y:c<2.5?v.z:v.w;}void main(){vec3 p=aPos;float md=aA1.z;float gg=aA2.z>0.5?go(aA2.z):0.0;float oD=max(uOpenD,gg);float oW=max(uOpenW,gg);if(md>4.5){p.xz+=aA2.xy*oD;}else if(md>2.5){if((md<3.5&&oD>0.01)||(md>3.5&&oW>0.01))p.y-=100.0;}else if(md>1.5){p.xz+=aA2.xy*oW;}else if(md>0.5||md<-0.5){float an=-md*oD*1.6;float c=cos(an);float s=sin(an);vec2 d=p.xz-aA1.xy;p.xz=aA1.xy+vec2(d.x*c+d.y*s,-d.x*s+d.y*c);}gl_Position=uLVP*vec4(p,1.0);}`;
  const FSD = `precision highp float;vec4 pack(float d){vec4 e=fract(vec4(1.0,255.0,65025.0,16581375.0)*d);return e-e.yzww*vec4(1.0/255.0,1.0/255.0,1.0/255.0,0.0);}void main(){gl_FragColor=pack(gl_FragCoord.z);}`;

  /* ---------- extra procedural textures for the scene ---------- */
  const sceneTex = {};
  function canvasTex(kind) {
    if (sceneTex[kind]) return sceneTex[kind];
    const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
    let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    if (kind === 'floor') {
      const tones = ['#c9a87f', '#c4a177', '#ceae86', '#c09c72', '#c7a57b'];
      const rowH = S / 8;
      for (let r = 0; r < 8; r++) { let x0 = -rnd() * S * 0.6; while (x0 < S) { const len = S * (0.45 + rnd() * 0.5); x.fillStyle = tones[Math.floor(rnd() * tones.length)]; x.fillRect(x0, r * rowH, len, rowH);
        for (let g = 0; g < 8; g++) { x.globalAlpha = 0.07 + rnd() * 0.1; x.strokeStyle = rnd() > 0.5 ? '#8a6a45' : '#e0c39c'; x.lineWidth = 0.6 + rnd() * 1.4; x.beginPath(); const yy = r * rowH + rnd() * rowH; x.moveTo(x0, yy); for (let s = 0; s <= len; s += 16) x.lineTo(x0 + s, yy + Math.sin(s * 0.02 + g) * 2.5); x.stroke(); }
        x.globalAlpha = 0.55; x.fillStyle = '#8a6a45'; x.fillRect(x0, r * rowH, 1.5, rowH); x.globalAlpha = 1; x0 += len; } x.globalAlpha = 0.55; x.fillStyle = '#8a6a45'; x.fillRect(0, r * rowH, S, 1.5); x.globalAlpha = 1; }
    } else if (kind === 'plaster') {
      x.fillStyle = '#efe7da'; x.fillRect(0, 0, S, S); for (let i = 0; i < 2600; i++) { x.globalAlpha = 0.04 + rnd() * 0.05; x.fillStyle = rnd() > 0.5 ? '#d9cdb9' : '#fbf6ee'; x.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3, 2 + rnd() * 3); } x.globalAlpha = 1;
    } else if (kind === 'hob') {
      x.fillStyle = '#121212'; x.fillRect(0, 0, S, S); x.strokeStyle = '#4a4a4a'; x.lineWidth = 6;
      [[0.3, 0.32, 0.17], [0.72, 0.3, 0.14], [0.3, 0.72, 0.14], [0.7, 0.7, 0.18]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a * S, b * S, r * S, 0, 7); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(a * S, b * S, r * S * 0.6, 0, 7); x.stroke(); x.lineWidth = 6; });
      x.fillStyle = '#5a5a5a'; for (let i = 0; i < 5; i++) x.fillRect(S * 0.36 + i * 30, S * 0.94, 16, 6);
    } else if (kind === 'oven') {
      const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#202020'); g.addColorStop(1, '#0b0b0b'); x.fillStyle = g; x.fillRect(0, 0, S, S);
      x.fillStyle = '#1b1b1b'; x.fillRect(S * 0.12, S * 0.25, S * 0.76, S * 0.62); x.strokeStyle = '#333'; x.lineWidth = 4; x.strokeRect(S * 0.12, S * 0.25, S * 0.76, S * 0.62);
      x.fillStyle = '#9a9a9a'; x.fillRect(S * 0.08, S * 0.06, S * 0.84, S * 0.05); x.fillStyle = '#e8b36a'; x.fillRect(S * 0.45, S * 0.15, S * 0.1, S * 0.03);
    } else if (kind === 'sky') {
      const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#dfeaf2'); g.addColorStop(0.7, '#f6efe0'); g.addColorStop(1, '#efe2c8'); x.fillStyle = g; x.fillRect(0, 0, S, S);
    } else if (kind === 'flute') {
      for (let i = 0; i < S; i += 32) { const g = x.createLinearGradient(i, 0, i + 32, 0); g.addColorStop(0, '#5c5c5c'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#5c5c5c'); x.fillStyle = g; x.fillRect(i, 0, 32, S); }
    }
    sceneTex[kind] = cv; return cv;
  }

  /* ---------- texture files generated for ELKA (no third-party licence); shared across contexts ---------- */
  E.TEXF = { 'm-walnut': 'tex/walnut.jpg', 'm-oak': 'tex/oak.jpg', 'm-ash': 'tex/ash.jpg', 'm-fumed': 'tex/fumed.jpg', 'm-quartz': 'tex/quartz.jpg', 'm-granite': 'tex/granite.jpg', 'm-marble': 'tex/marble.jpg', 'm-porcelain': 'tex/porcelain.jpg',
    floor: 'tex/floor.jpg', wall: 'tex/plaster.jpg', steel: 'tex/steel.jpg', brass: 'tex/brass.jpg', boucle: 'tex/boucle.jpg', linen: 'tex/linen.jpg', leather: 'tex/leather.jpg', velvet: 'tex/velvet.jpg', nero: 'tex/nero.jpg', travertine: 'tex/travertine.jpg', teak: 'tex/teak.jpg' };
  const IMG = {};
  E.texImg = url => { if (!url) return new Image(); if (!IMG[url]) { const im = new Image(); im.decoding = 'async'; im.src = url; IMG[url] = im; } return IMG[url]; };
  E.TEXMAPS = E.TEXMAPS || {};
  if (E.ENV && E.ENV.mode === 'local') fetch('tex/maps.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(j => { if (j && typeof j === 'object') { E.TEXMAPS = j; if (E.K3D && E.K3D.rebuild) E.K3D.rebuild(); } }).catch(() => { });
  E.texReady = keys => Promise.all((keys || Object.keys(E.TEXF)).map(k => E.TEXF[k] || E.TEXF['m-' + k] || (/^(tex\/|data:|blob:)/.test(k || '') ? k : '')).filter(Boolean).map(u => { const im = E.texImg(u); return im.complete ? Promise.resolve() : new Promise(r => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); setTimeout(r, 6000); }); }));

  const GO0 = new Float32Array(64);
  /* ---------- geometry builder ---------- */
  function Builder() { this.b = new Map(); this.A1 = [0, 0, 0]; this.A2 = [0, 0, 0]; this.G = 0; this.picks = []; }
  /* V12: pickable parts (oriented boxes in a group frame) for tap-to-select */
  Builder.prototype.pick = function (id, tf, cx, cy, cz, w, h, d, extra) { this.picks.push(Object.assign({ id, x: tf.x + cx * tf.c + cz * tf.s, y: cy, z: tf.z - cx * tf.s + cz * tf.c, c: tf.c, s: tf.s, hw: w / 2, hh: h / 2, hd: d / 2 }, extra || {})); };
  Builder.prototype.batch = function (mat) { const k = mat.key + '|' + (mat.group || ''); let x = this.b.get(k); if (!x) { x = { mat, pos: [], nor: [], uv: [], idx: [], a1: [], a2: [] }; this.b.set(k, x); } return x; };
  Builder.prototype.va = function (B) { B.a1.push(this.A1[0], this.A1[1], this.A1[2]); B.a2.push(this.A2[0], this.A2[1], this.A2[2] || 0); };
  /* animation state for following geometry: mode 1/-1 door hinged at local (lx,lz), 2 drawer travelling dist along the front normal, 3/4 hide when open */
  Builder.prototype.anim = function (mode, tf, lx, lz, dist) { if (!mode) { this.A1 = [0, 0, 0]; this.A2 = [0, 0, 0]; return; } this.A1 = [tf.x + (lx || 0) * tf.c + (lz || 0) * tf.s, tf.z - (lx || 0) * tf.s + (lz || 0) * tf.c, mode]; this.A2 = mode === 2 ? [tf.s * dist, tf.c * dist, this.G || 0] : mode === 5 ? [tf.c * dist, -tf.s * dist, this.G || 0] : [0, 0, this.G || 0]; };
  /* box centred at local (cx,cy,cz) in a group frame tf = {x,z,c,s}; sizes in metres */
  Builder.prototype.box = function (mat, tf, cx, cy, cz, w, h, d, skip) {
    if (!(w > 0 && h > 0 && d > 0)) return;
    const B = this.batch(mat), sc = mat.uvs || 1, hw = w / 2, hh = h / 2, hd = d / 2;
    const F = [
      [[0, 0, 1], [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]], 'z'], [[0, 0, -1], [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]], 'z'],
      [[1, 0, 0], [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]], 'x'], [[-1, 0, 0], [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]], 'x'],
      [[0, 1, 0], [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]], 'y'], [[0, -1, 0], [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]], 'y']];
    F.forEach((f, fi) => {
      if (skip && skip.includes(fi)) return;
      const base = B.pos.length / 3, n = f[0];
      f[1].forEach(([lx, ly, lz]) => {
        const X = cx + lx, Y = cy + ly, Z = cz + lz;
        B.pos.push(tf.x + X * tf.c + Z * tf.s, Y, tf.z - X * tf.s + Z * tf.c);
        B.nor.push(n[0] * tf.c + n[2] * tf.s, n[1], -n[0] * tf.s + n[2] * tf.c);
        const gu = f[2] === 'z' ? X : f[2] === 'x' ? Z : X, gv = f[2] === 'y' ? Z : Y;
        B.uv.push(gu / sc + (mat.uo || 0), gv / sc); this.va(B);
      });
      B.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
  };
  Builder.prototype.cyl = function (mat, tf, cx, cy, cz, r, h, seg, axis) {
    const B = this.batch(mat); seg = seg || 14;
    const P = (a, y) => { const ca = Math.cos(a) * r, sa = Math.sin(a) * r; return axis === 'z' ? [cx + ca, cy + sa, cz + y] : axis === 'x' ? [cx + y, cy + ca, cz + sa] : [cx + ca, cy + y, cz + sa]; };
    const Nn = a => axis === 'z' ? [Math.cos(a), Math.sin(a), 0] : axis === 'x' ? [0, Math.cos(a), Math.sin(a)] : [Math.cos(a), 0, Math.sin(a)];
    const push = (p, n, u, v) => { B.pos.push(tf.x + p[0] * tf.c + p[2] * tf.s, p[1], tf.z - p[0] * tf.s + p[2] * tf.c); B.nor.push(n[0] * tf.c + n[2] * tf.s, n[1], -n[0] * tf.s + n[2] * tf.c); B.uv.push(u, v); this.va(B); };
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, base = B.pos.length / 3;
      push(P(a0, -h / 2), Nn(a0), i / seg, 0); push(P(a1, -h / 2), Nn(a1), (i + 1) / seg, 0); push(P(a1, h / 2), Nn(a1), (i + 1) / seg, 1); push(P(a0, h / 2), Nn(a0), i / seg, 1);
      B.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
      const cap = B.pos.length / 3, top = axis === 'z' ? [0, 0, 1] : axis === 'x' ? [1, 0, 0] : [0, 1, 0];
      push(axis === 'z' ? [cx, cy, cz + h / 2] : axis === 'x' ? [cx + h / 2, cy, cz] : [cx, cy + h / 2, cz], top, 0.5, 0.5); push(P(a0, h / 2), top, 0, 0); push(P(a1, h / 2), top, 1, 0);
      B.idx.push(cap, cap + 1, cap + 2);
    }
  };
  Builder.prototype.sphere = function (mat, tf, cx, cy, cz, r) {
    const B = this.batch(mat), st = 8, sl = 12;
    for (let i = 0; i <= st; i++) for (let j = 0; j <= sl; j++) {
      const th = i / st * Math.PI, ph = j / sl * Math.PI * 2, n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      const p = [cx + n[0] * r, cy + n[1] * r, cz + n[2] * r];
      B.pos.push(tf.x + p[0] * tf.c + p[2] * tf.s, p[1], tf.z - p[0] * tf.s + p[2] * tf.c); B.nor.push(n[0] * tf.c + n[2] * tf.s, n[1], -n[0] * tf.s + n[2] * tf.c); B.uv.push(j / sl, i / st); this.va(B);
    }
    const base = B.pos.length / 3 - (st + 1) * (sl + 1);
    for (let i = 0; i < st; i++) for (let j = 0; j < sl; j++) { const a = base + i * (sl + 1) + j, b = a + sl + 1; B.idx.push(a, b, a + 1, b, b + 1, a + 1); }
  };

  /* rounded box (upholstery, cushions, soft edges): a cube grid projected onto an inner box plus radius r */
  Builder.prototype.rbox = function (mat, tf, cx, cy, cz, w, h, d, r, m) {
    if (!(w > 0 && h > 0 && d > 0)) return; const B = this.batch(mat), sc = mat.uvs || 1, ext = [w / 2, h / 2, d / 2]; r = Math.max(0.001, Math.min(r, ext[0] * 0.98, ext[1] * 0.98, ext[2] * 0.98)); m = m || 3;
    const ax = e => { const a = []; for (let k = 0; k <= m; k++) a.push(-e + r * (1 - Math.cos(k / m * Math.PI / 2))); for (let k = m; k >= 0; k--) a.push(e - r * (1 - Math.cos(k / m * Math.PI / 2))); return a; };
    [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]].forEach(([ua, va, na, sg]) => {
      const U = ax(ext[ua]), Vv = ax(ext[va]), base = B.pos.length / 3, P3 = [];
      U.forEach(u => Vv.forEach(v => {
        const Q = [0, 0, 0]; Q[ua] = u; Q[va] = v; Q[na] = sg * ext[na];
        const I = Q.map((q, k) => Math.max(-(ext[k] - r), Math.min(ext[k] - r, q))); let n = Q.map((q, k) => q - I[k]); const l = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map(x => x / l);
        const X = cx + I[0] + n[0] * r, Y = cy + I[1] + n[1] * r, Z = cz + I[2] + n[2] * r; P3.push([X, Y, Z, n]);
        B.pos.push(tf.x + X * tf.c + Z * tf.s, Y, tf.z - X * tf.s + Z * tf.c); B.nor.push(n[0] * tf.c + n[2] * tf.s, n[1], -n[0] * tf.s + n[2] * tf.c);
        B.uv.push((ua === 0 ? X : Z) / sc, (va === 1 ? Y : Z) / sc); this.va(B);
      }));
      const nv = Vv.length;
      for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < nv - 1; j++) {
        const a = i * nv + j, b = a + nv, c = a + 1, dd = b + 1, pa = P3[a], pb = P3[b], pc = P3[c];
        const cr = V.cross(V.sub(pb, pa), V.sub(pc, pa)), out = V.dot(cr, pa[3]) >= 0;
        if (out) B.idx.push(base + a, base + b, base + c, base + b, base + dd, base + c); else B.idx.push(base + a, base + c, base + b, base + b, base + c, base + dd);
      }
    });
  };

  /* ---------- renderer (one per canvas) ---------- */
  function GLView(canvas, opts) {
    this.hq = !!(opts && opts.hq);
    this.cv = canvas; this.ok = false; this.texC = {}; this.scene = null; this.dirtyShadow = true;
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false }) || canvas.getContext('experimental-webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false });
    if (!gl) return; this.gl = gl;
    try {
      this.P = this.prog(VS, FS.replace('precision highp float;', 'precision highp float;\n#define PCFR ' + (this.hq ? 2 : 1) + '\n')); this.PD = this.prog(VSD, FSD);
      const MT = gl.getParameter(gl.MAX_TEXTURE_SIZE), SS = MT >= 4096 ? 2048 : 1024; this.SS = SS; this.maxTex = MT; const afx = gl.getExtension('EXT_texture_filter_anisotropic'); this.aniso = afx ? Math.min(16, gl.getParameter(afx.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4) : 0; this.texMax = MT >= 8192 ? 2048 : 1024;
      this.sTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.sTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SS, SS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.sFB = gl.createFramebuffer(); this.sRB = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.sRB); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, SS, SS);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sTex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.sRB);
      this.shadowOK = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.white = this.solidTex([255, 255, 255, 255]); this.ok = true;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info'); this.rendererName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    } catch (e) { console.error(e); this.ok = false; this.err = String(e && e.message || e); }
  }
  GLView.prototype.prog = function (vs, fs) {
    const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); const dx = fs.indexOf('GL_OES_standard_derivatives') >= 0 && gl.getExtension('OES_standard_derivatives'); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, (dx ? '#extension GL_OES_standard_derivatives : enable\n' : '') + fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u, a: { pos: gl.getAttribLocation(p, 'aPos'), nor: gl.getAttribLocation(p, 'aNor'), uv: gl.getAttribLocation(p, 'aUv'), a1: gl.getAttribLocation(p, 'aA1'), a2: gl.getAttribLocation(p, 'aA2') } };
  };
  GLView.prototype.solidTex = function (rgba) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba)); return t; };
  GLView.prototype.tex = function (key, make) {
    if (this.texC[key]) return this.texC[key];
    const gl = this.gl, t = gl.createTexture(), src = make(); gl.bindTexture(gl.TEXTURE_2D, t);
    const up = img => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); const af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, this.aniso || 4); t.ok = true; };
    if (src instanceof HTMLCanvasElement) up(src);
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(src.placeholder || [200, 190, 175, 255])); const done = () => { if (!src.naturalWidth) { if (src.fallback) up(src.fallback()); return; } const z = Math.min(this.texMax || 1024, 1 << Math.floor(Math.log2(Math.max(64, Math.min(src.naturalWidth || 512, src.naturalHeight || 512))))); const c = document.createElement('canvas'); c.width = c.height = z; c.getContext('2d').drawImage(src, 0, 0, z, z); up(c); this.dirty = true; this.onTex && this.onTex(); }; if (src.complete) done(); else { src.addEventListener('load', done, { once: true }); src.addEventListener('error', () => { if (src.fallback) up(src.fallback()); this.onTex && this.onTex(); }, { once: true }); } }
    this.texC[key] = t; return t;
  };
  GLView.prototype.upload = function (builder) {
    const gl = this.gl, out = [];
    builder.b.forEach(B => {
      const nv = B.pos.length / 3; if (!nv) return;
      /* split into chunks of < 65k vertices for 16-bit indices */
      const tri = B.idx; let start = 0;
      while (start < tri.length) {
        const map = new Map(), pos = [], nor = [], uv = [], idx = []; let i = start;
        const a1 = [], a2 = [];
        for (; i < tri.length && map.size < 64000; i += 3) for (let k = 0; k < 3; k++) { const v = tri[i + k]; let m = map.get(v); if (m === undefined) { m = map.size; map.set(v, m); a1.push(B.a1[v * 3] || 0, B.a1[v * 3 + 1] || 0, B.a1[v * 3 + 2] || 0); a2.push(B.a2[v * 3] || 0, B.a2[v * 3 + 1] || 0, B.a2[v * 3 + 2] || 0); pos.push(B.pos[v * 3], B.pos[v * 3 + 1], B.pos[v * 3 + 2]); nor.push(B.nor[v * 3], B.nor[v * 3 + 1], B.nor[v * 3 + 2]); uv.push(B.uv[v * 2], B.uv[v * 2 + 1]); } idx.push(m); }
        const mk = (data, T) => { const b = gl.createBuffer(); gl.bindBuffer(T, b); gl.bufferData(T, data, gl.STATIC_DRAW); return b; };
        const anim = a1.some((x, q) => q % 3 === 2 && x !== 0);
        out.push({ mat: B.mat, n: idx.length, pb: mk(new Float32Array(pos), gl.ARRAY_BUFFER), nb: mk(new Float32Array(nor), gl.ARRAY_BUFFER), ub: mk(new Float32Array(uv), gl.ARRAY_BUFFER), ib: mk(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER), a1b: anim ? mk(new Float32Array(a1), gl.ARRAY_BUFFER) : null, a2b: anim ? mk(new Float32Array(a2), gl.ARRAY_BUFFER) : null });
        start = i;
      }
    });
    return out;
  };
  GLView.prototype.rawTex = function (cv) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  GLView.prototype.free = function (sc) { if (!sc) return; const gl = this.gl; if (sc.aoTex) gl.deleteTexture(sc.aoTex); sc.draws.forEach(d => [d.pb, d.nb, d.ub, d.ib, d.a1b, d.a2b].forEach(b => b && gl.deleteBuffer(b))); };
  GLView.prototype.setScene = function (sc) { this.free(this.scene); this.scene = sc; this.dirtyShadow = true; };
  GLView.prototype.bindGeo = function (prog, d) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, d.pb); gl.enableVertexAttribArray(prog.a.pos); gl.vertexAttribPointer(prog.a.pos, 3, gl.FLOAT, false, 0, 0);
    if (prog.a.nor >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, d.nb); gl.enableVertexAttribArray(prog.a.nor); gl.vertexAttribPointer(prog.a.nor, 3, gl.FLOAT, false, 0, 0); }
    if (prog.a.uv >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, d.ub); gl.enableVertexAttribArray(prog.a.uv); gl.vertexAttribPointer(prog.a.uv, 2, gl.FLOAT, false, 0, 0); }
    [['a1', 'a1b', 3], ['a2', 'a2b', 3]].forEach(([k, bk, n]) => { const loc = prog.a[k]; if (loc < 0) return; if (d[bk]) { gl.bindBuffer(gl.ARRAY_BUFFER, d[bk]); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); } else { gl.disableVertexAttribArray(loc); gl.vertexAttrib3f(loc, 0, 0, 0); } });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, d.ib);
  };
  GLView.prototype.draw = function (view, W, H, bg) {
    const gl = this.gl, sc = this.scene; if (!this.ok || !sc || !W || !H) return 0;
    const L = sc.light;
    if (this.dirtyShadow && this.shadowOK && !this.noShadow) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sFB); gl.viewport(0, 0, this.SS, this.SS); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.useProgram(this.PD.p); gl.uniformMatrix4fv(this.PD.u.uLVP, false, L.vp); gl.uniform1f(this.PD.u.uOpenD, this.openD || 0); gl.uniform1f(this.PD.u.uOpenW, this.openW || 0); if (this.PD.u.uGO) gl.uniform4fv(this.PD.u.uGO, this.GO || GO0);
      for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i);
      sc.draws.forEach(d => { if (d.mat.cast === false || d.mat.alpha < 1) return; this.bindGeo(this.PD, d); gl.drawElements(gl.TRIANGLES, d.n, gl.UNSIGNED_SHORT, 0); });
      if (this.PD.a.nor >= 0) gl.disableVertexAttribArray(this.PD.a.nor);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.dirtyShadow = false;
    }
    gl.viewport(0, 0, W, H); gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    let eye, tgt;
    if (view.walk) { eye = [view.ex, view.ey, view.ez]; tgt = [view.ex + Math.sin(view.yaw) * Math.cos(view.pitch), view.ey + Math.sin(view.pitch), view.ez + Math.cos(view.yaw) * Math.cos(view.pitch)]; }
    else { eye = [view.tx + view.r * Math.sin(view.ph) * Math.sin(view.th), view.ty + view.r * Math.cos(view.ph), view.tz + view.r * Math.sin(view.ph) * Math.cos(view.th)]; tgt = [view.tx, view.ty, view.tz]; }
    this.lastEye = eye;
    const vp = M4.mul(M4.persp(view.fov || 0.72, W / H, 0.05, 60), M4.look(eye, tgt, [0, 1, 0]));
    const P = this.P, u = P.u; gl.useProgram(P.p); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i);
    gl.uniform1f(u.uOpenD, this.openD || 0); gl.uniform1f(u.uOpenW, this.openW || 0); if (u.uGO) gl.uniform4fv(u.uGO, this.GO || GO0);
    this.lastCam = { eye, tgt, fov: view.fov || 0.72, asp: W / H };
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sc.aoTex || this.white); gl.uniform1i(u.uAOt, 2); gl.uniform4fv(u.uAOm, sc.aoM || [0, 0, 1, 1]);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniformMatrix4fv(u.uLVP, false, L.vp); gl.uniform3fv(u.uSunDir, L.dir); gl.uniform3fv(u.uSunCol, L.col); gl.uniform3fv(u.uSky, L.sky); gl.uniform3fv(u.uGround, L.ground); gl.uniform3fv(u.uCam, eye); gl.uniform1f(u.uSS, this.SS);
    gl.uniform3fv(u.uPLp, sc.plp); gl.uniform3fv(u.uPLc, sc.plc);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowOK ? this.sTex : this.white); gl.uniform1i(u.uShadow, 1); gl.uniform1i(u.uTex, 0);
    gl.uniform1i(u.uNrmT, 3); gl.uniform1i(u.uRghT, 4); gl.uniform1i(u.uEnvT, 5); const envOK = !!(sc.env && sc.env.ok); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, envOK ? sc.env : this.white); gl.uniform1f(u.uUseEnv, envOK ? 1 : 0); gl.uniform1f(u.uEnvI, sc.envI || 1);
    const hide = sc.hideFor ? sc.hideFor(eye) : {};
    let tris = 0;
    const pass = trans => sc.draws.forEach(d => {
      const m = d.mat; if ((m.alpha < 1) !== trans || (m.group && hide[m.group])) return;
      const nOK = !!(m.nrm && m.nrm.ok), rOK = !!(m.rgh && m.rgh.ok); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, nOK ? m.nrm : this.white); gl.uniform1f(u.uUseN, nOK ? 1 : 0); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, rOK ? m.rgh : this.white); gl.uniform1f(u.uUseR, rOK ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.tex || this.white);
      gl.uniform1f(u.uUseTex, m.tex ? 1 : 0); gl.uniform3fv(u.uColor, m.color); gl.uniform3fv(u.uEmis, m.emis || [0, 0, 0]); gl.uniform1f(u.uSpec, m.spec == null ? 0.15 : m.spec); gl.uniform1f(u.uRough, m.rough != null ? m.rough : Math.sqrt(2 / ((m.shin || 32) + 2))); gl.uniform1f(u.uMetal, m.metal || 0); gl.uniform1f(u.uAOmode, sc.aoTex ? (m.ao || 0) : (m.ao === 2 ? 2 : 0)); gl.uniform1f(u.uAlpha, m.alpha == null ? 1 : m.alpha); gl.uniform1f(u.uRecv, m.recv === false || !this.shadowOK || this.noShadow ? 0 : 1);
      this.bindGeo(P, d); gl.drawElements(gl.TRIANGLES, d.n, gl.UNSIGNED_SHORT, 0); tris += d.n / 3;
    });
    gl.disable(gl.BLEND); gl.depthMask(true); pass(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); pass(true); gl.depthMask(true); gl.disable(gl.BLEND);
    return tris;
  };

  /* ---------- kitchen scene ---------- */
  function buildKitchen(G, p) {
    const B = new Builder(), cm = v => v / 100, R = { L: cm(p.room.L), W: cm(p.room.W), H: cm(p.room.H || 270) };
    const cab = E.mat(p.cabMat) || E.cfg.mats[0], top = E.mat(p.counterMat) || E.mat('m-quartz'), hd = E.handle(p.handle);
    const styleDoor = p.style === 'classic' ? 'shaker' : 'flat', fluted = ['luxury', 'contemporary'].includes(p.style);
    const T = (k, mk) => G.tex(k, mk);
    const fileTex = (key, fb) => T('f:' + key, () => { const im = E.texImg(E.TEXF[key]); im.fallback = fb; return im; });
    const mtex = (id, col) => { const ph = E.S.settings && E.S.settings.matImg && E.S.settings.matImg[id], mm = E.mat(id);
      if (ph) return T('m:' + id + ':' + (col || '') + ':p', () => { const im = new Image(); im.src = ph; return im; });
      if (E.TEXF[id] && !(mm && mm.paint)) return fileTex(id, () => E.texCanvas(id, col, 512));
      return T('m:' + id + ':' + (col || ''), () => E.texCanvas(id, col, 512)); };
    const rough = { gloss: [0.75, 90], paint: [0.18, 24], wood: [0.14, 18], glass: [0.9, 120], metal: [0.6, 60] }[cab.tex] || [0.15, 20];
    const M = {
      front: { key: 'front', tex: mtex(cab.id, cab.paint ? p.colour : ''), color: [1, 1, 1], spec: rough[0], shin: rough[1], uvs: 0.9 },
      gap: { key: 'gap', color: lin('#17120e'), spec: 0.02 },
      side: { key: 'side', tex: mtex(cab.id, cab.paint ? p.colour : ''), color: [0.92, 0.92, 0.92], spec: rough[0] * 0.6, shin: rough[1], uvs: 0.9, uo: 0.37 },
      top: { key: 'top', tex: mtex(top.id), color: [0.94, 0.94, 0.94], spec: 0.5, shin: 70, uvs: 1.2 },
      plinth: { key: 'plinth', color: lin('#221d18'), spec: 0.05 },
      black: { key: 'black', color: lin('#0d0d0d'), spec: 0.9, shin: 120 },
      steel: { key: 'steel', color: lin('#b9b6b0'), spec: 0.85, shin: 70 },
      handle: { key: 'handle', color: lin(hd.colour || '#2a2a2a'), spec: 0.9, shin: 90 },
      wall: { key: 'wall', tex: T('plaster', () => canvasTex('plaster')), color: [1, 1, 1], spec: 0.02, uvs: 1.5, cast: false },
      floor: { key: 'floor', tex: T('floor', () => canvasTex('floor')), color: [0.95, 0.95, 0.95], spec: 0.2, shin: 40, uvs: 1.8, cast: false },
      splash: { key: 'splash', tex: mtex(top.id), color: [0.97, 0.97, 0.97], spec: 0.45, shin: 60, uvs: 1.2, cast: false },
      glass: { key: 'glass', tex: T('sky', () => canvasTex('sky')), color: [1, 1, 1], emis: [0.55, 0.55, 0.52], spec: 0.2, alpha: 0.92, cast: false, recv: false, uvs: 3 },
      frame: { key: 'frame', color: lin('#3a3029'), spec: 0.1 },
      hob: { key: 'hob', tex: T('hob', () => canvasTex('hob')), color: [1, 1, 1], spec: 0.95, shin: 140, uvs: 0.6 },
      oven: { key: 'oven', tex: T('oven', () => canvasTex('oven')), color: [1, 1, 1], spec: 0.9, shin: 140, uvs: 0.6 },
      bronze: { key: 'bronze', tex: mtex('m-glass'), color: [1, 1, 1], spec: 0.7, shin: 100, alpha: 0.72, uvs: 0.6 },
      led: { key: 'led', color: [1, 0.85, 0.6], emis: [1.6, 1.2, 0.75], spec: 0, cast: false, recv: false },
      shade: { key: 'shade', color: lin('#b08d5b'), spec: 0.7, shin: 60, emis: [0.05, 0.04, 0.02] },
      bulb: { key: 'bulb', color: [1, 0.9, 0.7], emis: [2.2, 1.7, 1.0], cast: false, recv: false },
      fabric: { key: 'fabric', color: lin('#3b3029'), spec: 0.05 },
      flute: { key: 'flute', tex: mtex(cab.id, cab.paint ? p.colour : ''), color: [1, 1, 1], spec: rough[0], shin: rough[1], uvs: 0.9 }
    };
    if (!top.tex || top.tex === 'speck') M.top.spec = 0.45;
    /* physically based parameters: roughness, metalness, texture scale (metres per tile), contact occlusion */
    const fr = { gloss: 0.14, paint: 0.62, wood: 0.5, glass: 0.08, metal: 0.32 }[cab.tex] || 0.5, wood = cab.tex === 'wood' && !!E.TEXF[cab.id];
    Object.assign(M.front, { rough: fr, metal: cab.tex === 'metal' ? 1 : 0, uvs: wood ? 0.62 : 0.9, spec: cab.tex === 'gloss' ? 0.9 : 0.5 });
    Object.assign(M.side, { rough: Math.min(1, fr + 0.08), metal: M.front.metal, uvs: M.front.uvs }); Object.assign(M.flute, { rough: fr, uvs: M.front.uvs });
    const tr = { marble: 0.16, speck: 0.24, granite: 0.14, cloud: 0.3, stone: 0.55 }[top.tex] || 0.3, tu = { marble: 1.7, speck: 0.6, granite: 0.55, cloud: 1.1 }[top.tex] || 1.2;
    Object.assign(M.top, { rough: tr, spec: 0.6, uvs: E.TEXF[top.id] ? tu : M.top.uvs }); Object.assign(M.splash, { rough: tr + 0.04, uvs: M.top.uvs });
    Object.assign(M.steel, { metal: 1, rough: 0.3, tex: fileTex('steel'), color: [0.95, 0.95, 0.95], uvs: 0.45 });
    Object.assign(M.handle, { metal: 1, rough: 0.24, spec: 0.85 }); Object.assign(M.black, { rough: 0.07, spec: 1 }); Object.assign(M.plinth, { rough: 0.75 }); Object.assign(M.gap, { rough: 0.95 });
    Object.assign(M.floor, { tex: fileTex('floor', () => canvasTex('floor')), color: [1, 1, 1], rough: 0.42, uvs: 1.25, ao: 1, spec: 0.5 });
    Object.assign(M.wall, { tex: fileTex('wall', () => canvasTex('plaster')), color: [1, 1, 1], rough: 0.92, uvs: 1.6, ao: 2 });
    Object.assign(M.fabric, { tex: fileTex('boucle'), color: [1, 1, 1], rough: 0.95, uvs: 0.32, spec: 0.2 });
    Object.assign(M.shade, { metal: 1, rough: 0.33, tex: fileTex('brass'), color: [1, 1, 1], uvs: 0.4 });
    const slot = id => (E.TEXF[id] || '').replace(/^tex\//, '').replace(/\.jpg$/, ''), MP = E.TEXMAPS || {};
    const maps = (m, id) => { const k = slot(id), e = MP[k]; if (!e) return; if (e.n) m.nrm = T('n:' + k, () => E.texImg(e.n)); if (e.r) m.rgh = T('r:' + k, () => E.texImg(e.r)); };
    if (!cab.paint) { maps(M.front, cab.id); maps(M.side, cab.id); maps(M.flute, cab.id); } maps(M.top, top.id); maps(M.splash, top.id); maps(M.floor, 'floor'); maps(M.wall, 'wall');
    const envTex = MP.env ? T('env', () => E.texImg(MP.env)) : null;
    if (M.oven) M.oven.rough = 0.12; if (M.hob) M.hob.rough = 0.1; if (M.bronze) Object.assign(M.bronze, { rough: 0.08 });
    /* floor, walls with real openings, splashback */
    const ID = { x: 0, z: 0, c: 1, s: 0 };
    B.box(M.floor, ID, R.L / 2, -0.01, R.W / 2, R.L + 0.4, 0.02, R.W + 0.4);
    const Th = 0.12;
    ['N', 'S', 'W', 'E'].forEach(wl => {
      const len = (wl === 'N' || wl === 'S') ? R.L : R.W, mat = Object.assign({}, M.wall, { group: wl });
      const ops = [].concat((p.room.doors || []).filter(o => o.wall === wl).map(o => ({ a: cm(o.pos), b: cm(o.pos + o.w), y0: 0, y1: 2.1, door: 1 })), (p.room.windows || []).filter(o => o.wall === wl).map(o => ({ a: cm(o.pos), b: cm(o.pos + o.w), y0: 1.0, y1: 2.15 }))).sort((a, b) => a.a - b.a);
      const seg = []; let c = 0; ops.forEach(o => { if (o.a > c) seg.push([c, o.a, 0, R.H]); if (o.y0 > 0) seg.push([o.a, o.b, 0, o.y0]); if (o.y1 < R.H) seg.push([o.a, o.b, o.y1, R.H]); c = Math.max(c, o.b); }); if (c < len) seg.push([c, len, 0, R.H]);
      const place = (a, b, y0, y1, m, th, off) => { th = th || Th; off = off || 0; const w = b - a, h = y1 - y0, mid = (a + b) / 2, yy = (y0 + y1) / 2;
        if (wl === 'N') B.box(m, ID, mid, yy, -th / 2 + off, w, h, th); else if (wl === 'S') B.box(m, ID, mid, yy, R.W + th / 2 - off, w, h, th);
        else if (wl === 'W') B.box(m, ID, -th / 2 + off, yy, mid, th, h, w); else B.box(m, ID, R.L + th / 2 - off, yy, mid, th, h, w); };
      seg.forEach(s => place(s[0], s[1], s[2], s[3], mat));
      ops.forEach(o => { const fr = Object.assign({}, M.frame, { group: wl, key: 'frame', cast: false });
        if (o.door) { place(o.a - 0.05, o.a, 0, o.y1 + 0.05, fr, Th + 0.03); place(o.b, o.b + 0.05, 0, o.y1 + 0.05, fr, Th + 0.03); place(o.a, o.b, o.y1, o.y1 + 0.05, fr, Th + 0.03); }
        else { place(o.a, o.b, o.y0, o.y1, Object.assign({}, M.glass, { group: wl }), 0.02, -0.05); place(o.a - 0.04, o.b + 0.04, o.y0 - 0.04, o.y0, fr, Th + 0.06, 0.03); place(o.a - 0.04, o.b + 0.04, o.y1, o.y1 + 0.04, fr, Th + 0.03); place(o.a - 0.04, o.a, o.y0, o.y1, fr, Th + 0.03); place(o.b, o.b + 0.04, o.y0, o.y1, fr, Th + 0.03); place((o.a + o.b) / 2 - 0.015, (o.a + o.b) / 2 + 0.015, o.y0, o.y1, fr, 0.05, -0.03); } });
    });
    /* modules */
    const plp = [], plc = [], led = [], pend = [], stools = [];
    const HID = p.hidden || {}, LT = p.lighting || {}, EVE = E.S && E.S.k3light === 'evening';
    const wallTop = Math.min(2.17, R.H - 0.04), wallH = Math.max(0.4, wallTop - 1.45);
    (p.modules || []).forEach(m => {
      if (E.S && E.S.hide3d && E.S.hide3d.includes(m.id)) return;
      const f = E.fp(m), a = (m.rot || 0) * Math.PI / 180, tf = { x: cm(f.x + f.w / 2), z: cm(f.y + f.h / 2), c: Math.cos(a), s: Math.sin(a) };
      const w = cm(m.w), d = cm(m.d), z0 = d / 2, lv = E.MOD[m.type].level, t = m.type;
      { const gi = ((p.modules.indexOf(m)) % 63) + 1, y0 = lv === 'wall' ? 1.45 : 0, y1 = lv === 'wall' ? 2.2 : lv === 'tall' ? 2.2 : 0.92; B.G = gi; B.pick(m.id, tf, 0, (y0 + y1) / 2, 0, w, y1 - y0, d, { gi, kind: 'module' }); }
      const gapM = 0.0035, FT = 0.019;
      const handle = (x, y, horiz, len) => {
        if (hd.id === 'h-push') return;
        if (hd.id === 'h-knob') { B.sphere(M.handle, tf, x, y, z0 + 0.03, 0.013); B.cyl(M.handle, tf, x, y, z0 + 0.012, 0.005, 0.024, 8, 'z'); return; }
        if (hd.id === 'h-profile') return;
        len = Math.min(len || 0.22, horiz ? w * 0.5 : 0.3);
        if (horiz) { B.rbox(M.handle, tf, x, y, z0 + 0.032, len, 0.011, 0.011, 0.002, 2); B.box(M.handle, tf, x - len / 2 + 0.02, y, z0 + 0.016, 0.008, 0.008, 0.022); B.box(M.handle, tf, x + len / 2 - 0.02, y, z0 + 0.016, 0.008, 0.008, 0.022); }
        else { B.rbox(M.handle, tf, x, y, z0 + 0.032, 0.011, len, 0.011, 0.002, 2); B.box(M.handle, tf, x, y - len / 2 + 0.02, z0 + 0.016, 0.008, 0.008, 0.022); B.box(M.handle, tf, x, y + len / 2 - 0.02, z0 + 0.016, 0.008, 0.008, 0.022); }
      };
      const panel = (cx, cy, pw, ph, mat, style) => {
        const zc = z0 - FT / 2;
        if (style === 'shaker' && pw > 0.2 && ph > 0.2) { const rw = 0.065; B.box(mat, tf, cx, cy, zc - 0.004, pw - 2 * rw, ph - 2 * rw, FT - 0.008); B.box(mat, tf, cx, cy + ph / 2 - rw / 2, zc, pw, rw, FT); B.box(mat, tf, cx, cy - ph / 2 + rw / 2, zc, pw, rw, FT); B.box(mat, tf, cx - pw / 2 + rw / 2, cy, zc, rw, ph - 2 * rw, FT); B.box(mat, tf, cx + pw / 2 - rw / 2, cy, zc, rw, ph - 2 * rw, FT); }
        else if (style === 'fluted') { const n = Math.max(3, Math.round(pw / 0.03)), fw = pw / n; for (let i = 0; i < n; i++) B.cyl(mat, tf, cx - pw / 2 + fw * (i + 0.5), cy, zc - 0.004, fw * 0.55, ph, 8); B.box(M.gap, tf, cx, cy, zc - 0.01, pw, ph, 0.01); }
        else B.box(mat, tf, cx, cy, zc, pw, ph, FT);
      };
      const doors = (y0, y1, n, mat, upper) => { const ww = w / n; for (let i = 0; i < n; i++) { const cx = -w / 2 + ww * i + ww / 2, left = n === 1 || i === 0; B.anim(left ? 1 : -1, tf, left ? cx - ww / 2 + gapM : cx + ww / 2 - gapM, z0); panel(cx, (y0 + y1) / 2, ww - gapM * 2, y1 - y0 - gapM * 2, mat, styleDoor); const hx = n === 1 ? (i === 0 ? w / 2 - 0.05 : cx) : (i === 0 ? cx + ww / 2 - 0.05 : cx - ww / 2 + 0.05); handle(n === 1 ? w / 2 - 0.05 : hx, upper ? y0 + 0.12 : y1 - 0.14, false); B.anim(0); } };
      const drawerBox = (cx, y, h, bw, dd) => { const zc = z0 - FT - 0.006 - dd / 2; B.box(M.side, tf, cx, y + 0.02 + (h - 0.07) / 2, zc, bw, h - 0.07, dd, [4]); };
      const drawers = (y0, hs) => { let y = y0; const dd = Math.max(0.2, d - 0.16); hs.forEach(h => { B.anim(2, tf, 0, z0, Math.min(0.42, dd * 0.85)); panel(0, y + h / 2, w - gapM * 2, h - gapM * 2, M.front, styleDoor === 'shaker' ? 'shaker' : 'flat'); handle(0, y + h - (hd.id === 'h-knob' ? h / 2 : 0.05), true, 0.3); drawerBox(0, y, h, w - 0.06, dd); B.anim(0); y += h; }); };
      if (t === 'island') {
        const cd = 0.6, zc = d / 2 - cd / 2;
        B.box(M.plinth, tf, 0, 0.05, zc - 0.04, w - 0.08, 0.1, cd - 0.08);
        B.box(M.side, tf, 0, 0.46, zc - 0.02, w - 0.04, 0.72, cd - 0.04, [0]); B.anim(4, tf, 0, 0); B.box(M.gap, tf, 0, 0.46, z0 - FT - 0.006, w - 0.05, 0.716, 0.006); B.anim(0);
        const units = Math.max(1, Math.floor(m.w / 60)), uw = (w - 0.06) / units;
        for (let u = 0; u < units; u++) { const cx = -w / 2 + 0.03 + uw * u + uw / 2; let y = 0.1; [0.18, 0.24, 0.3].forEach(h => { const tf2 = tf; B.anim(2, tf, 0, z0, 0.38); B.box(M.front, tf2, cx, y + h / 2, z0 - FT / 2, uw - 0.004, h - 0.004, FT); if (hd.id !== 'h-push' && hd.id !== 'h-profile') { B.box(M.handle, tf2, cx, y + h - 0.05, z0 + 0.03, Math.min(0.3, uw * 0.5), 0.011, 0.011); } B.box(M.side, tf, cx, y + 0.02 + (h - 0.07) / 2, z0 - FT - 0.006 - (cd - 0.12) / 2, uw - 0.05, h - 0.07, cd - 0.12, [4]); B.anim(0); y += h; }); }
        const backFace = d / 2 - cd;
        if (fluted) { const n = Math.round((w - 0.06) / 0.03); for (let i = 0; i < n; i++) B.cyl(M.flute, tf, -w / 2 + 0.03 + (i + 0.5) * (w - 0.06) / n, 0.46, backFace - 0.004, 0.0165, 0.72, 8); }
        else B.box(M.front, tf, 0, 0.46, backFace - 0.01, w - 0.06, 0.72, 0.02);
        B.box(M.front, tf, -w / 2 + 0.015, 0.43, 0, 0.03, 0.86, d); B.box(M.front, tf, w / 2 - 0.015, 0.43, 0, 0.03, 0.86, d);
        B.box(M.top, tf, 0, 0.88, 0, w + 0.04, 0.04, d + 0.06);
        if (!m.pen) { const n = Math.max(1, Math.floor(m.w / 65)); for (let i = 0; i < n; i++) { const sx = -w / 2 + (w / n) * (i + 0.5); const sz = -d / 2 - 0.14; B.rbox(M.fabric, tf, sx, 0.665, sz, 0.4, 0.075, 0.38, 0.034, 3); B.rbox(M.fabric, tf, sx, 0.79, sz - 0.17, 0.38, 0.2, 0.055, 0.025, 3); B.cyl(M.steel, tf, sx, 0.32, sz, 0.016, 0.62, 10); B.cyl(M.steel, tf, sx, 0.012, sz, 0.19, 0.016, 20); B.cyl(M.steel, tf, sx, 0.24, sz, 0.14, 0.01, 20); stools.push([tf.x + sx * tf.c + sz * tf.s, tf.z - sx * tf.s + sz * tf.c]); }
          const np = Math.max(2, Math.min(3, Math.round(m.w / 90))); for (let i = 0; i < np; i++) { const px = -w / 2 + (w / np) * (i + 0.5), py = Math.min(R.H - 0.65, 1.75); B.cyl(M.plinth, tf, px, (py + R.H) / 2, 0, 0.004, R.H - py, 6); B.sphere(M.shade, tf, px, py, 0, 0.13); B.box(M.bulb, tf, px, py - 0.12, 0, 0.1, 0.012, 0.1); pend.push([tf.x + px * tf.c, py - 0.2, tf.z - px * tf.s]); } }
        return;
      }
      if (lv === 'base') {
        B.box(M.plinth, tf, 0, 0.05, -0.04, w - 0.004, 0.1, d - 0.08);
        const opens = !['dw', 'filler'].includes(t) && !(t === 'hob' && m.oven), drw = t === 'drawer' || (t === 'hob' && !m.oven);
        B.box(M.side, tf, 0, 0.46, -0.03, w - 0.002, 0.72, d - 0.08, opens ? [0] : null);
        if (opens && !drw) B.box(M.side, tf, 0, 0.47, -0.05, w - 0.04, 0.018, d - 0.16);
        B.anim(opens ? (drw ? 4 : 3) : 0, tf, 0, 0); B.box(M.gap, tf, 0, 0.46, z0 - FT - 0.004, w - 0.004, 0.716, 0.006); B.anim(0);
        if (hd.id === 'h-profile' && t !== 'filler') B.box(M.gap, tf, 0, 0.8, z0 - 0.02, w - 0.004, 0.035, 0.02);
        const topY = hd.id === 'h-profile' ? 0.78 : 0.82;
        if (t === 'drawer') drawers(0.1, [0.2, (topY - 0.1 - 0.2) / 2, (topY - 0.1 - 0.2) / 2]);
        else if (t === 'hob') { if (m.oven) { B.box(M.oven, tf, 0, 0.47, z0 - 0.01, w - 0.01, 0.6, 0.02); B.box(M.steel, tf, 0, 0.72, z0 + 0.03, w * 0.7, 0.014, 0.014); panel(0, 0.135, w - gapM * 2, 0.07, M.front, 'flat'); } else drawers(0.1, [0.28, topY - 0.38]); }
        else if (t === 'filler') B.box(M.front, tf, 0, 0.46, z0 - FT / 2, w - 0.002, 0.72, FT);
        else if (t === 'dw') { panel(0, (0.1 + topY) / 2, w - gapM * 2, topY - 0.1 - gapM * 2, M.front, styleDoor); handle(0, topY - 0.06, true, 0.3); }
        else doors(0.1, topY, m.w >= 80 ? 2 : 1, M.front, false);
        B.box(M.top, tf, 0, 0.84, 0.01, w, 0.04, d + 0.02);
        if (LT.plinth) B.box(M.led, tf, 0, 0.012, z0 - 0.09, w - 0.02, 0.006, 0.01);
        if (t === 'sink') { B.box(M.steel, tf, 0, 0.862, 0.02, w * 0.66, 0.004, d * 0.6); B.box(M.black, tf, 0, 0.8585, 0.02, w * 0.6, 0.002, d * 0.52); B.cyl(M.steel, tf, 0, 0.97, -d / 2 + 0.07, 0.016, 0.22, 12); B.box(M.steel, tf, 0, 1.08, -d / 2 + 0.16, 0.024, 0.024, 0.2); B.box(M.steel, tf, 0, 1.04, -d / 2 + 0.255, 0.022, 0.07, 0.022); }
        if (t === 'hob') B.box(M.hob, tf, 0, 0.862, 0.02, w - 0.06, 0.006, d - 0.1);
        /* splashback from worktop to wall cabinets */
        if (m.run !== 'I') B.box(M.splash, tf, 0, (0.86 + 1.45) / 2, -d / 2 + 0.006, w, 1.45 - 0.86, 0.012);
      } else if (lv === 'tall') {
        const th = Math.min(2.15, R.H - 0.04);
        const topen = t === 'tall';
        B.box(M.plinth, tf, 0, 0.05, -0.04, w - 0.004, 0.1, d - 0.08); B.box(M.side, tf, 0, 0.1 + (th - 0.1) / 2, -0.025, w - 0.002, th - 0.1, d - 0.07, topen ? [0] : null);
        if (topen) for (let y = 0.5; y < th - 0.2; y += 0.38) B.box(M.side, tf, 0, y, -0.04, w - 0.04, 0.018, d - 0.14);
        B.anim(topen ? 3 : 0, tf, 0, 0); B.box(M.gap, tf, 0, 0.1 + (th - 0.1) / 2, z0 - FT - 0.004, w - 0.004, th - 0.104, 0.006); B.anim(0);
        if (t === 'oven') { panel(0, 0.25, w - gapM * 2, 0.3, M.front, 'flat'); B.box(M.oven, tf, 0, 0.71, z0 - 0.01, w - 0.01, 0.58, 0.02); B.box(M.steel, tf, 0, 0.94, z0 + 0.03, w * 0.7, 0.014, 0.014); B.box(M.black, tf, 0, 1.22, z0 - 0.01, w - 0.01, 0.38, 0.02); B.box(M.steel, tf, 0, 1.22, z0 + 0.005, w - 0.05, 0.3, 0.004); B.box(M.black, tf, 0, 1.22, z0 + 0.008, w - 0.08, 0.26, 0.004); panel(0, 1.41 + (th - 1.41) / 2, w - gapM * 2, th - 1.41 - gapM * 2, M.front, styleDoor); }
        else if (t === 'fridge' && !HID.fridge) {
          /* freestanding-look fridge in a tall housing: brushed steel doors, bar handles, panel above */
          const top = Math.min(1.9, th - 0.25); B.box(M.steel, tf, 0, 0.1 + (0.86 - 0.1) / 2, z0 - 0.004, w - 0.03, 0.86 - 0.1 - 0.006, 0.03); B.box(M.steel, tf, 0, 0.86 + (top - 0.86) / 2, z0 - 0.004, w - 0.03, top - 0.86 - 0.006, 0.03);
          B.box(M.black, tf, 0, 0.86, z0 + 0.012, w - 0.03, 0.004, 0.004); B.box(M.black, tf, w / 2 - 0.06, 0.6, z0 + 0.03, 0.02, 0.34, 0.03); B.box(M.black, tf, w / 2 - 0.06, 1.2, z0 + 0.03, 0.02, 0.5, 0.03);
          panel(0, top + (th - top) / 2, w - gapM * 2, th - top - gapM * 2, M.front, styleDoor);
        } else if (t === 'coffee') {
          /* coffee station: open niche with a machine, pocket doors drawn open, drawers below, cupboard above */
          const n0 = 0.92, n1 = 1.5; doors(0.1, n0 - 0.02, 1, M.front, false); panel(0, n1 + (th - n1) / 2, w - gapM * 2, th - n1 - gapM * 2, M.front, styleDoor); handle(w / 2 - 0.05, n1 + 0.12, false, 0.3);
          B.box(M.splash, tf, 0, (n0 + n1) / 2, -d / 2 + 0.03, w - 0.04, n1 - n0, 0.01); B.box(M.top, tf, 0, n0, z0 - 0.26, w - 0.03, 0.03, 0.5);
          B.box(M.black, tf, -0.06, n0 + 0.2, z0 - 0.3, 0.26, 0.36, 0.34); B.box(M.steel, tf, -0.06, n0 + 0.13, z0 - 0.12, 0.2, 0.03, 0.04); B.cyl(M.steel, tf, 0.16, n0 + 0.06, z0 - 0.2, 0.035, 0.09, 12);
          B.box(M.front, tf, -w / 2 + 0.012, (n0 + n1) / 2, z0 - 0.03, 0.018, n1 - n0 - 0.01, 0.06); B.box(M.front, tf, w / 2 - 0.012, (n0 + n1) / 2, z0 - 0.03, 0.018, n1 - n0 - 0.01, 0.06);
          B.box(M.led, tf, 0, n1 - 0.012, z0 - 0.2, w - 0.08, 0.004, 0.012); led.push([tf.x + (z0 - 0.2) * tf.s, n1 - 0.05, tf.z + (z0 - 0.2) * tf.c]);
        }
        else { const cut = t === 'fridge' ? 0.82 : 1.42; if (t === 'tall') B.anim(1, tf, -w / 2 + gapM, z0); panel(0, 0.1 + (cut - 0.1) / 2, w - gapM * 2, cut - 0.1 - gapM * 2, M.front, styleDoor); panel(0, cut + (th - cut) / 2, w - gapM * 2, th - cut - gapM * 2, M.front, styleDoor); handle(w / 2 - 0.05, cut - 0.25, false, 0.4); handle(w / 2 - 0.05, cut + 0.3, false, 0.4); B.anim(0); }
        if (LT.plinth) B.box(M.led, tf, 0, 0.012, z0 - 0.09, w - 0.02, 0.006, 0.01);
      } else if (t === 'hood' && HID.hood) {
        /* concealed hood: a wall cabinet front with a slim steel visor */
        const wh = Math.min(0.9, R.H - 1.62 - 0.05); B.box(M.side, tf, 0, 1.62 + wh / 2, -0.02, w - 0.002, wh, d - 0.045); panel(0, 1.62 + wh / 2 + 0.02, w - gapM * 2, wh - 0.04 - gapM * 2, M.front, styleDoor); B.box(M.steel, tf, 0, 1.605, 0.01, w - 0.01, 0.03, d - 0.02);
      } else if (t === 'hood') {
        B.box(M.steel, tf, 0, 1.62, 0.0, w, 0.05, d); B.box(M.black, tf, 0, 1.594, 0.0, w - 0.06, 0.004, d - 0.06); B.box(M.steel, tf, 0, 1.645 + (R.H - 1.645) / 2, -d / 2 + 0.13, 0.32, R.H - 1.645, 0.26);
      } else {
        B.box(M.side, tf, 0, 1.45 + wallH / 2, -0.02, w - 0.002, wallH, d - 0.045, [0]); B.box(M.side, tf, 0, 1.45 + wallH / 2, -0.03, w - 0.04, 0.018, d - 0.09);
        B.anim(3, tf, 0, 0); B.box(M.gap, tf, 0, 1.45 + wallH / 2, z0 - FT - 0.004, w - 0.004, wallH - 0.004, 0.006); B.anim(0);
        const n = m.w >= 80 ? 2 : 1, ww = w / n;
        for (let i = 0; i < n; i++) { const cx = -w / 2 + ww * i + ww / 2, left = n === 1 || i === 0; B.anim(left ? 1 : -1, tf, left ? cx - ww / 2 + gapM : cx + ww / 2 - gapM, z0); if (t === 'glass') { B.box(M.frame, tf, cx, 1.45 + wallH / 2, z0 - 0.012, ww - 0.006, wallH - 0.006, 0.012); B.box(M.bronze, tf, cx, 1.45 + wallH / 2, z0 - 0.004, ww - 0.05, wallH - 0.05, 0.006); } else panel(cx, 1.45 + wallH / 2, ww - gapM * 2, wallH - gapM * 2, M.front, styleDoor); handle(n === 1 ? w / 2 - 0.05 : (i === 0 ? cx + ww / 2 - 0.05 : cx - ww / 2 + 0.05), 1.45 + 0.12, false, 0.18); B.anim(0); }
        B.box(M.led, tf, 0, 1.447, z0 - 0.05, w - 0.04, 0.004, 0.012);
        led.push([tf.x + 0 * tf.c + (z0 - 0.1) * tf.s, 1.38, tf.z - 0 * tf.s + (z0 - 0.1) * tf.c]);
      }
    });
    /* local lights: up to 2 LED clusters and 2 pendants */
    const cluster = pts => { if (!pts.length) return []; const k = Math.min(2, pts.length), out = []; const sorted = pts.slice().sort((a, b) => (a[0] + a[2]) - (b[0] + b[2])); for (let i = 0; i < k; i++) { const part = sorted.slice(Math.floor(i * sorted.length / k), Math.floor((i + 1) * sorted.length / k)); out.push([0, 1, 2].map(j => part.reduce((s, q) => s + q[j], 0) / part.length)); } return out; };
    cluster(led).forEach(q => { plp.push(...q); plc.push(0.55, 0.42, 0.26); });
    pend.slice(0, 4 - plp.length / 3).forEach(q => { plp.push(...q); plc.push(0.7, 0.52, 0.3); });
    while (plp.length < 12) { plp.push(0, -10, 0); plc.push(0, 0, 0); }
    /* sun: from the open, camera-facing side; ortho shadow camera around the room */
    const ctr = [R.L / 2, 0, R.W / 2], dir = V.norm([0.45, 1.0, 0.65]), dist = 12, span = Math.max(R.L, R.W) * 0.8 + 1;
    const lvp = M4.mul(M4.ortho(-span, span, -span, span, 1, 30), M4.look([ctr[0] + dir[0] * dist, dir[1] * dist, ctr[2] + dir[2] * dist], ctr, [0, 1, 0]));
    const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    const light = EVE ? { vp: lvp, dir, col: [0.18, 0.15, 0.13], sky: [0.16, 0.15, 0.17], ground: [0.1, 0.08, 0.07] } : { vp: lvp, dir, col: [1.28, 1.13, 0.94], sky: dark ? [0.3, 0.29, 0.31] : [0.46, 0.45, 0.43], ground: dark ? [0.15, 0.12, 0.1] : [0.27, 0.23, 0.19] };
    if (EVE) for (let i = 0; i < plc.length; i++) plc[i] *= 2.4;
    /* contact occlusion: soft dark halo around everything standing on the floor and along the walls */
    const AOS = 256, pad = 0.3, aox = -pad, aoz = -pad, asx = R.L + pad * 2, asz = R.W + pad * 2, acv = document.createElement('canvas'); acv.width = acv.height = AOS;
    const ax2 = acv.getContext('2d'); ax2.fillStyle = '#fff'; ax2.fillRect(0, 0, AOS, AOS); ax2.fillStyle = '#000';
    const PX = (x, z) => [(x - aox) / asx * AOS, (z - aoz) / asz * AOS], soft = (draw, n, a) => { for (let k = n; k >= 0; k--) { ax2.globalAlpha = a; draw(k); } };
    B.G = 0;
    (p.modules || []).filter(m => E.MOD[m.type].level !== 'wall').forEach(m => { const f = E.fp(m), [x0, z0p] = PX(cm(f.x), cm(f.y)), [x1, z1] = PX(cm(f.x + f.w), cm(f.y + f.h)); soft(k => ax2.fillRect(x0 - k * 1.3, z0p - k * 1.3, x1 - x0 + k * 2.6, z1 - z0p + k * 2.6), 7, 0.09); });
    stools.forEach(([x, z]) => { const [px, pz] = PX(x, z); soft(k => { ax2.beginPath(); ax2.arc(px, pz, 4 + k * 1.2, 0, 7); ax2.fill(); }, 5, 0.08); });
    const [w0x, w0z] = PX(0, 0), [w1x, w1z] = PX(R.L, R.W); ax2.fillRect(0, 0, AOS, w0z); ax2.fillRect(0, w1z, AOS, AOS - w1z); ax2.fillRect(0, 0, w0x, AOS); ax2.fillRect(w1x, 0, AOS - w1x, AOS);
    soft(k => { ax2.strokeStyle = '#000'; ax2.lineWidth = k * 2.2; ax2.strokeRect(w0x, w0z, w1x - w0x, w1z - w0z); }, 6, 0.07); ax2.globalAlpha = 1;
    const sc = { draws: G.upload(B), light, aoTex: G.noAO ? null : G.rawTex(acv), aoM: [aox, aoz, asx, asz], plp: new Float32Array(plp), plc: new Float32Array(plc), room: R, env: envTex, envI: MP.envI || 1,
      hideFor: eye => ({ N: eye[2] < 0.2, S: eye[2] > R.W - 0.2, W: eye[0] < 0.2, E: eye[0] > R.L - 0.2 }) };
    sc.tris = sc.draws.reduce((a, d) => a + d.n / 3, 0);
    const mods = (p.modules || []).filter(m => E.MOD[m.type].level !== 'wall'), fp = (p.modules || []).map(m => { const f = E.fp(m); return [cm(f.x), cm(f.y), cm(f.x + f.w), cm(f.y + f.h)]; });
    sc.foot = mods.map(m => { const f = E.fp(m); return [cm(f.x), cm(f.y), cm(f.x + f.w), cm(f.y + f.h)]; }).concat(stools.map(([x, z]) => [x - 0.2, z - 0.2, x + 0.2, z + 0.2]));
    sc.runs = (p.modules || []).filter(m => m.run && m.run !== 'I').map(m => [m.run, m.w]);
    sc.islands = (p.modules || []).filter(m => m.type === 'island').map(m => { const f = E.fp(m); return [cm(f.x), cm(f.y), cm(f.x + f.w), cm(f.y + f.h)]; });
    sc.picks = B.picks; sc.kind = 'kitchen';
    sc.layout = p.layout; sc.bbox = fp.length ? { x0: Math.min(...fp.map(f => f[0])) - 0.2, z0: Math.min(...fp.map(f => f[1])) - 0.2, x1: Math.max(...fp.map(f => f[2])) + 0.2, z1: Math.max(...fp.map(f => f[3])) + 0.2, y1: Math.min(R.H, 2.3) } : { x0: 0, z0: 0, x1: R.L, z1: R.W, y1: 2.2 };
    return sc;
  }

  /* ---------- product renders (catalogue photography stand-ins, labelled as renders) ---------- */
  const KIT = { base: 1, drawer: 1, corner: 1, sink: 1, wall: 1, glass: 1, tall: 1, oven: 1, island: 1, fridge: 1, coffee: 1 };
  function buildProduct(G, kind, o) {
    if (KIT[kind]) {
      const p = E.newProject(), w = o.w || 60, isl = kind === 'island';
      Object.assign(p, { cabMat: o.fin || 'm-walnut', colour: o.colour || '', counterMat: o.top || 'm-quartz', handle: o.handle || 'h-bar', style: o.style || 'modern', lighting: {}, hidden: { fridge: true } });
      p.room = { L: w + 120, W: isl ? 260 : 160, H: 260, doors: [], windows: [], plumbing: 'N' };
      p.modules = [{ id: 'pm', type: isl ? 'island' : kind, w, d: isl ? 90 : E.MOD[kind].d, x: 60, y: isl ? 80 : 0, rot: isl ? 180 : 0, run: isl ? 'I' : 'N', pen: !!o.pen }];
      const sc = buildKitchen(G, p); sc.hideFor = eye => ({ S: true, W: eye[0] < 0.2, E: true }); return sc;
    }
    const B = new Builder(), T = (k, mk) => G.tex(k, mk), ft = (key, fb) => T('f:' + key, () => { const im = E.texImg(E.TEXF[key]); im.fallback = fb; return im; });
    const fin = E.mat(o.fin || 'm-walnut') || E.cfg.mats[0];
    // Furniture uses the same physical material scale and approved swatches as the kitchen.
    // Optional locally supplied PBR maps are attached without changing editable geometry.
    const photo = E.S && E.S.settings && E.S.settings.matImg && E.S.settings.matImg[fin.id];
    const fallback = () => E.texCanvas(fin.id, o.colour, 512);
    const frontTex = photo ? T('m:' + fin.id + ':' + (o.colour || '') + ':p', () => { const im = new Image(); im.src = photo; im.fallback = fallback; return im; }) :
      E.TEXF[fin.id] && !fin.paint ? ft(fin.id, fallback) : T('m:' + fin.id + ':' + (o.colour || ''), fallback);
    const wood = { key: 'pw', tex: frontTex, color: [1, 1, 1],
      rough: ({ gloss: 0.14, paint: 0.62, wood: 0.5, metal: 0.32, glass: 0.08 })[fin.tex] ?? 0.5,
      metal: fin.tex === 'metal' ? 1 : 0, spec: fin.tex === 'gloss' ? 0.9 : 0.5,
      uvs: fin.tex === 'wood' && E.TEXF[fin.id] ? 0.62 : 0.9 };
    const MP = E.TEXMAPS || {};
    const maps = (m, id) => {
      const k = (E.TEXF[id] || '').replace(/^tex\//, '').replace(/\.jpg$/, ''), e = MP[k];
      if (!e) return;
      if (e.n) m.nrm = T('n:' + k, () => E.texImg(e.n));
      if (e.r) m.rgh = T('r:' + k, () => E.texImg(e.r));
    };
    if (!photo && !fin.paint) maps(wood, fin.id);
    const envTex = MP.env ? T('env', () => E.texImg(MP.env)) : null;
    const fabK = o.fab || 'boucle', fab = { key: 'pf', tex: ft(fabK), color: [1, 1, 1], rough: fabK === 'leather' ? 0.45 : 0.95, spec: fabK === 'leather' ? 0.6 : 0.2, uvs: fabK === 'leather' ? 0.6 : 0.3 };
    const legK = o.leg || 'brass', leg = legK === 'black' ? { key: 'pl', color: lin('#151413'), rough: 0.35, metal: 1, spec: 0.8 } : legK === 'wood' ? wood : { key: 'pl', tex: ft(legK === 'steel' ? 'steel' : 'brass'), color: [1, 1, 1], metal: 1, rough: 0.3, uvs: 0.3 };
    const stone = { key: 'ps', tex: ft(o.stone || 'marble'), color: [1, 1, 1], rough: 0.16, spec: 0.6, uvs: 1.4 };
    const linen = { key: 'pn', tex: ft('linen'), color: [1.05, 1.05, 1.05], rough: 0.95, uvs: 0.3 }, gap = { key: 'pg', color: lin('#17120e'), rough: 0.95 }, brass = { key: 'pb', tex: ft('brass'), color: [1, 1, 1], metal: 1, rough: 0.3, uvs: 0.3 };
    const ID = { x: 0, z: 0, c: 1, s: 0 }, legs = (w, d, h, inset, r) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => B.cyl(leg, ID, sx * (w / 2 - inset), h / 2, sz * (d / 2 - inset), r || 0.018, h, 12));
    let W = 1, D = 0.6, H = 0.8, L12 = null;
    const upholstered = (w, d, n, arm) => { const lh = 0.12, bh = 0.2, y0 = lh; legs(w - 0.06, d - 0.06, lh, 0.06, 0.016); B.rbox(fab, ID, 0, y0 + bh / 2, 0.02, w, bh, d - 0.04, 0.04, 3);
      const sw = (w - 2 * arm) / n; for (let i = 0; i < n; i++) { const cx = -w / 2 + arm + sw * (i + 0.5); B.rbox(fab, ID, cx, y0 + bh + 0.08, 0.08, sw - 0.012, 0.17, d - 0.27, 0.06, 4); B.rbox(fab, ID, cx, y0 + bh + 0.3, -d / 2 + 0.16, sw - 0.02, 0.46, 0.22, 0.08, 4); }
      [-1, 1].forEach(sx => B.rbox(fab, ID, sx * (w / 2 - arm / 2), y0 + 0.3, 0.02, arm, 0.6 - 0.02, d - 0.04, 0.06, 4)); B.rbox(fab, ID, 0, y0 + 0.42, -d / 2 + 0.06, w, 0.64, 0.12, 0.05, 3); };
    const caseGood = (w, h, d, lift, nDoors, drawersN) => { B.box(wood, ID, 0, lift + h / 2, 0, w, h, d); const fh = h - 0.03, fw = w / Math.max(1, nDoors);
      for (let i = 0; i < nDoors; i++) { const cx = -w / 2 + fw * (i + 0.5); B.box(gap, ID, cx - fw / 2, lift + h / 2, d / 2 + 0.001, 0.004, fh, 0.002); if (o.fluted) { const n = Math.round((fw - 0.01) / 0.028); for (let k = 0; k < n; k++) B.cyl(wood, ID, cx - fw / 2 + 0.005 + (k + 0.5) * (fw - 0.01) / n, lift + h / 2, d / 2 + 0.002, 0.014, fh - 0.01, 8); } B.box(brass, ID, cx + (i % 2 ? -fw / 2 + 0.04 : fw / 2 - 0.04), lift + h / 2, d / 2 + 0.02, 0.012, Math.min(0.3, fh * 0.5), 0.012); }
      for (let j = 1; j < (drawersN || 0); j++) B.box(gap, ID, 0, lift + h * j / drawersN, d / 2 + 0.001, w - 0.01, 0.004, 0.002); };
    switch (kind) {
      case 'sofa': W = o.w ? o.w / 100 : 2.2; D = 0.95; H = 0.8; upholstered(W, D, W > 1.8 ? 3 : 2, 0.16); break;
      case 'armchair': W = 0.86; D = 0.86; H = 0.8; upholstered(W, D, 1, 0.14); break;
      case 'chair': W = 0.5; D = 0.55; H = 0.84; legs(0.42, 0.42, 0.44, 0.02, 0.016); B.rbox(fab, ID, 0, 0.47, 0.02, 0.48, 0.07, 0.48, 0.03, 3); B.rbox(fab, ID, 0, 0.7, -0.22, 0.46, 0.38, 0.06, 0.025, 3); break;
      case 'table': W = o.w ? o.w / 100 : 2.0; D = 1.0; H = 0.75; B.rbox(wood, ID, 0, 0.73, 0, W, 0.04, D, 0.012, 2); [-1, 1].forEach(sx => { B.box(wood, ID, sx * (W / 2 - 0.3), 0.36, 0, 0.08, 0.7, D - 0.25); B.box(wood, ID, sx * (W / 2 - 0.3), 0.03, 0, 0.12, 0.05, D - 0.15); }); B.box(wood, ID, 0, 0.62, 0, W - 0.66, 0.06, 0.06); break;
      case 'coffee': W = 1.2; D = 0.62; H = 0.38; B.rbox(stone, ID, 0, 0.365, 0, W, 0.03, D, 0.01, 2); B.rbox(wood, ID, 0, 0.17, 0, W - 0.3, 0.3, D - 0.2, 0.02, 2); break;
      case 'bed': W = o.w ? o.w / 100 : 1.8; D = 2.1; H = 1.1; B.rbox(fab, ID, 0, 0.18, 0.05, W + 0.1, 0.3, D, 0.05, 3); B.rbox(linen, ID, 0, 0.42, 0.08, W - 0.02, 0.22, D - 0.12, 0.06, 4); B.rbox(fab, ID, 0, 0.62, -D / 2 + 0.05, W + 0.2, 1.06, 0.12, 0.05, 3);
        [-1, 1].forEach(sx => B.rbox(linen, ID, sx * W / 4, 0.6, -D / 2 + 0.3, W / 2 - 0.12, 0.16, 0.4, 0.07, 4)); B.rbox(linen, ID, 0, 0.54, 0.35, W, 0.05, D * 0.55, 0.02, 2); break;
      case 'sideboard': W = o.w ? o.w / 100 : 2.0; D = 0.45; H = 0.82; legs(W - 0.1, D - 0.08, 0.14, 0.05, 0.014); caseGood(W, 0.66, D, 0.14, 4); B.box(wood, ID, 0, 0.815, 0, W + 0.01, 0.025, D + 0.01); break;
      case 'tv': W = o.w ? o.w / 100 : 2.4; D = 0.42; H = o.media ? 2.4 : 0.5; caseGood(W, 0.42, D, 0.06, 4); B.box(gap, ID, 0, 0.03, -0.02, W - 0.08, 0.06, D - 0.08);
        if (o.media) { const n = Math.round(W / 0.03); for (let k = 0; k < n; k++) B.cyl(wood, ID, -W / 2 + (k + 0.5) * W / n, 1.42, -D / 2 + 0.02, 0.015, 1.9, 8); B.box(lin && { key: 'tvb', color: lin('#0d0d0e'), rough: 0.1, spec: 1 }, ID, 0, 1.25, -D / 2 + 0.06, 1.4, 0.8, 0.03); } break;
      case 'wardrobe': W = o.w ? o.w / 100 : 2.4; D = 0.6; H = 2.4; B.box(gap, ID, 0, 0.04, 0, W - 0.02, 0.08, D - 0.06); const nd = Math.max(2, Math.round(W / 0.6)), dw = W / nd;
        B.box(wood, ID, 0, 1.24, -0.01, W, 2.32, D - 0.02); for (let i = 0; i < nd; i++) { const cx = -W / 2 + dw * (i + 0.5); B.box(gap, ID, cx - dw / 2, 1.24, D / 2 - 0.009, 0.004, 2.3, 0.002); if (!o.sliding) B.box(brass, ID, cx + (i % 2 ? -dw / 2 + 0.04 : dw / 2 - 0.04), 1.1, D / 2, 0.012, 0.6, 0.014); } if (o.sliding) B.box(brass, ID, 0, 2.39, 0, W, 0.02, D); break;
      case 'bookcase': W = o.w ? o.w / 100 : 1.2; D = 0.36; H = 2.1; B.box(wood, ID, -W / 2 + 0.01, H / 2, 0, 0.02, H, D); B.box(wood, ID, W / 2 - 0.01, H / 2, 0, 0.02, H, D); B.box(wood, ID, 0, H / 2, -D / 2 + 0.005, W, H, 0.01);
        for (let k = 0; k <= 5; k++) { const y = 0.04 + k * (H - 0.06) / 5; B.box(wood, ID, 0, y, 0, W - 0.02, 0.022, D); if (k < 5) { let x = -W / 2 + 0.04; const r = E.uid ? 0 : 0; let q = k * 7 + 3; while (x < W / 2 - 0.25) { q = (q * 9301 + 49297) % 233280; const bw = 0.025 + (q % 30) / 1000, bh = 0.18 + (q % 90) / 1000; B.box({ key: 'bk' + (q % 4), color: lin(['#7b6a58', '#b9a78c', '#3e3a36', '#a0846a'][q % 4]), rough: 0.8 }, ID, x + bw / 2, y + 0.011 + bh / 2, 0.02, bw, bh, D * 0.7); x += bw + 0.003; if (q % 11 === 0) x += 0.18; } } } break;
      case 'desk': W = o.w ? o.w / 100 : 1.6; D = 0.7; H = 0.76; B.rbox(wood, ID, 0, 0.745, 0, W, 0.03, D, 0.01, 2); caseGood(0.45, 0.7, D - 0.04, 0.02, 1, 3); B.anim(0); legs(0.06, D - 0.08, 0.73, 0.0, 0.016); [0, 1].forEach(() => 0); B.cyl(leg, ID, W / 2 - 0.05, 0.365, -D / 2 + 0.06, 0.016, 0.73, 10); B.cyl(leg, ID, W / 2 - 0.05, 0.365, D / 2 - 0.06, 0.016, 0.73, 10); break;
      case 'bedside': W = 1.4; D = 0.42; H = 0.55; [-0.42, 0.42].forEach(x => { const tf = { x, z: 0, c: 1, s: 0 }; B.cyl(leg, tf, -0.2, 0.06, -0.15, 0.012, 0.12, 8); B.cyl(leg, tf, 0.2, 0.06, -0.15, 0.012, 0.12, 8); B.cyl(leg, tf, -0.2, 0.06, 0.15, 0.012, 0.12, 8); B.cyl(leg, tf, 0.2, 0.06, 0.15, 0.012, 0.12, 8); B.box(wood, tf, 0, 0.33, 0, 0.5, 0.42, 0.4); B.box(gap, tf, 0, 0.33, 0.201, 0.49, 0.004, 0.002); B.box(brass, tf, 0, 0.42, 0.215, 0.14, 0.01, 0.012); B.box(brass, tf, 0, 0.24, 0.215, 0.14, 0.01, 0.012); }); break;
      case 'cutlery': W = 0.6; D = 0.5; H = 0.08; B.box(wood, ID, 0, 0.02, 0, 0.6, 0.012, 0.5); [-0.2, -0.06, 0.08].forEach(x => B.box(wood, ID, x, 0.05, 0.03, 0.012, 0.06, 0.44)); B.box(wood, ID, 0, 0.05, -0.19, 0.58, 0.06, 0.012); [-0.29, 0.29].forEach(x => B.box(wood, ID, x, 0.05, 0, 0.012, 0.06, 0.5)); [0.19, -0.19].forEach(z => B.box(wood, ID, 0, 0.05, z + 0.05 * Math.sign(z), 0.58, 0.06, 0.012)); break;
      case 'w12': { const r = E.W12G ? E.W12G(B, { wood, gap, brass, linen, fab, stone, leg, ID, ft, T, lin, fin }, o) : null; W = r ? r.W : 1; D = r ? r.D : 0.6; H = r ? r.H : 2; L12 = r && r.lights; break; }
      default: W = 0.6; D = 0.5; H = 0.4; B.box(wood, ID, 0, 0.2, 0, 0.6, 0.4, 0.5);
    }
    /* backdrop: floor and a wall behind */
    const fl = { key: 'pfl', tex: ft('floor', () => canvasTex('floor')), color: [1, 1, 1], rough: 0.42, uvs: 1.25, ao: 1, spec: 0.5, cast: false }, wl = { key: 'pwl', tex: ft('wall', () => canvasTex('plaster')), color: [1, 1, 1], rough: 0.92, uvs: 1.6, cast: false };
    maps(fab, fabK); maps(stone, o.stone || 'marble'); maps(linen, 'linen'); maps(brass, 'brass'); if (leg !== wood && legK !== 'black') maps(leg, legK === 'steel' ? 'steel' : 'brass'); maps(fl, 'floor'); maps(wl, 'wall');
    const span = Math.max(W, D) + 3; B.box(fl, ID, 0, -0.01, 0, span * 2, 0.02, span * 2); B.box(wl, ID, 0, 2.2, -D / 2 - (kind === 'bookcase' || kind === 'w12' ? 0.01 : 0.35), span * 2, 4.4, 0.05);
    const AOS = 512, ext = span, acv = document.createElement('canvas'); acv.width = acv.height = AOS; const x2 = acv.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, AOS, AOS); x2.fillStyle = '#000';
    const PX = v => (v + ext) / (ext * 2) * AOS;
    const contact = (cx, cz, w, d, alpha, blur) => { for (let k = 8; k >= 0; k--) {
      const pad = k * blur;
      x2.globalAlpha = alpha;
      x2.fillRect(PX(cx - w / 2) - pad, PX(cz - d / 2) - pad, PX(cx + w / 2) - PX(cx - w / 2) + 2 * pad, PX(cz + d / 2) - PX(cz - d / 2) + 2 * pad);
    } };
    // Leg-supported editable furniture needs contact near the feet, not a solid floor shadow
    // beneath the whole carcass. Directional shadows still follow the actual geometry.
    if (kind === 'w12' && o.w12?.legs > 0) {
      contact(0, 0, W, D, 0.025, 1.3);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const carcassDepth = D - (o.w12.doors === 'hinged' || o.w12.doors === 'glass' ? 0.019 : 0);
        contact(sx * Math.max(0, W / 2 - 0.05), -D / 2 + carcassDepth / 2 + sz * Math.max(0, carcassDepth / 2 - 0.05), 0.035, 0.035, 0.13, 0.55);
      }
    } else contact(0, 0, W, D, 0.12, 1.6);
    x2.globalAlpha = 1;
    // Fit the sun camera to the product, using the existing finite shadow map more efficiently.
    // The floor and wall do not cast; the extra margin includes fittings and opened fronts.
    const dir = V.norm([0.5, 1.0, 0.75]), ctr = [0, H / 2, 0], sp = Math.hypot(W, D, H) / 2 + 0.9;
    const dist = Math.max(8, sp + 2), eye = ctr.map((x,i) => x + dir[i] * dist);
    const lvp = M4.mul(M4.ortho(-sp, sp, -sp, sp, Math.max(0.1, dist - sp), dist + sp), M4.look(eye, ctr, [0, 1, 0]));
    const plp = new Float32Array([0, -10, 0, 0, -10, 0, 0, -10, 0, 0, -10, 0]), plc = new Float32Array(12);
    (L12 || []).slice(0, 4).forEach((l, i) => { plp.set(l.slice(0, 3), i * 3); plc.set(l.slice(3, 6), i * 3); });
    const sc = { draws: G.upload(B), light: { vp: lvp, dir, col: [1.45, 1.26, 1.02], sky: [0.43, 0.45, 0.48], ground: [0.24, 0.19, 0.15] }, plp, plc, room: { L: W, W: D, H }, aoTex: G.noAO ? null : G.rawTex(acv), aoM: [-ext, -ext, ext * 2, ext * 2], env: envTex, envI: MP.envI || 1, hideFor: () => ({}) };
    sc.bbox = { x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2, y1: H }; sc.tris = sc.draws.reduce((a, d) => a + d.n / 3, 0); sc.picks = B.picks; sc.kind = kind; return sc;
  }

  /* ---------- public API: E.K3D ---------- */
  E.K3D = (function () {
    let G = null, host = null, ro = null, failed = false;
    const view = { th: Math.PI / 4, ph: 1.08, r: 8, tx: 2, ty: 0.9, tz: 2.5, fov: 0.72 };
    let userView = false, room = { L: 4, W: 5 };
    const bg = () => { if (E.S && E.S.k3light === 'evening') return [0.11, 0.09, 0.08]; const c = getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [240, 234, 222]; return c.slice(0, 3).map(v => Math.pow(v / 255, 1)); };
    function init() {
      if (G) return G.ok; if (failed) return false;
      const cv = document.createElement('canvas'); cv.className = 'gl3d'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Conceptual 3D preview. Drag to rotate, pinch or scroll to zoom.'); cv.style.touchAction = 'none';
      G = new GLView(cv); if (!G.ok) { failed = true; return false; }
      G.onTex = () => render();
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); failed = true; }, false);
      const pts = new Map(); let pinch0 = 0, lastTap = 0, vel = [0, 0], lastT = 0;
      cv.tabIndex = 0;
      cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); stopInertia(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
        const now = Date.now(); if (now - lastTap < 300 && pts.size === 1) { if (view.walk) walkTo(e); else preset('auto'); } lastTap = now; });
      cv.addEventListener('pointermove', e => { const pr = pts.get(e.pointerId); if (!pr) return; userView = true; const dx = e.clientX - pr.x, dy = e.clientY - pr.y;
        if (pts.size === 1) { if (view.walk) { view.yaw -= dx * 0.005; view.pitch = E.clamp(view.pitch - dy * 0.004, -0.75, 0.6); } else { view.th -= dx * 0.008; view.ph = E.clamp(view.ph - dy * 0.006, 0.12, 1.52); const t = performance.now(), k = Math.max(1, t - lastT) / 16; vel = [dx * 0.008 / k, dy * 0.006 / k]; lastT = t; } }
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) { if (view.walk) move((d - pinch0) * 0.012, 0); else view.r = E.clamp(view.r * pinch0 / d, 1.2, 30); } pinch0 = d; }
        req(); });
      const up = e => { pts.delete(e.pointerId); pinch0 = 0; if (!pts.size && !view.walk && performance.now() - lastT < 60 && Math.hypot(vel[0], vel[1]) > 0.004 && !E.reducedMotion?.()) startInertia(vel); vel = [0, 0]; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', e => { e.preventDefault(); userView = true; if (view.walk) move(-Math.sign(e.deltaY) * 0.25, 0); else view.r = E.clamp(view.r * (1 + Math.sign(e.deltaY) * 0.08), 1.2, 30); req(); }, { passive: false });
      cv.addEventListener('keydown', e => { const k = e.key, st = view.walk ? 0.2 : 0.08; let used = true;
        if (k === 'ArrowUp' || k === 'w') view.walk ? move(st, 0) : (view.ph = E.clamp(view.ph - st, 0.12, 1.52)); else if (k === 'ArrowDown' || k === 's') view.walk ? move(-st, 0) : (view.ph = E.clamp(view.ph + st, 0.12, 1.52));
        else if (k === 'ArrowLeft' || k === 'a') view.walk ? (view.yaw += 0.12) : (view.th += st); else if (k === 'ArrowRight' || k === 'd') view.walk ? (view.yaw -= 0.12) : (view.th -= st);
        else if (k === '+' || k === '=') preset('in'); else if (k === '-') preset('out'); else used = false; if (used) { e.preventDefault(); userView = true; req(); } });
      return true;
    }
    let raf = 0; const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); };
    let inT = 0; function stopInertia() { cancelAnimationFrame(inT); inT = 0; if (twT) { cancelAnimationFrame(twT); twT = 0; } }
    function startInertia(v) { const step = () => { v = [v[0] * 0.92, v[1] * 0.92]; view.th -= v[0] * 6; view.ph = E.clamp(view.ph - v[1] * 6, 0.12, 1.52); render(); if (Math.hypot(v[0], v[1]) > 0.0004) inT = requestAnimationFrame(step); else inT = 0; }; inT = requestAnimationFrame(step); }
    /* smooth camera transitions between viewpoints */
    let twT = 0;
    function tween(to, ms) {
      if (twT) cancelAnimationFrame(twT); if (E.reducedMotion && E.reducedMotion()) ms = 0; const from = Object.assign({}, view), t0 = performance.now();
      if (to.th != null) { let d = to.th - from.th; d = Math.atan2(Math.sin(d), Math.cos(d)); to.th = from.th + d; }
      const step = () => { const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1, e2 = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        Object.keys(to).forEach(key => { if (typeof to[key] === 'number') view[key] = from[key] + (to[key] - from[key]) * e2; }); render(); if (k < 1) twT = requestAnimationFrame(step); else twT = 0; };
      step();
    }
    /* automatic framing: fit everything that was designed, not just the room */
    function frameBox() { const sc = G && G.scene; if (!sc) return null; const b = sc.bbox || { x0: 0, x1: room.L, z0: 0, z1: room.W, y1: 2.2 }; return b; }
    function autoAng() { const lay = (G && G.scene && G.scene.layout) || ''; return lay === 'U' ? [0, 0.88] : lay === 'galley' ? [Math.PI / 2, 0.85] : [Math.PI / 4, 1.08]; }
    function productFrame(b, th, ph, asp, fov) {
      const tx = (b.x0 + b.x1) / 2, ty = b.y1 / 2, tz = (b.z0 + b.z1) / 2;
      const dir = [Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)];
      const right = V.norm(V.cross([0, 1, 0], dir)), up = V.cross(dir, right);
      const vTan = Math.tan(fov / 2) * 0.88, hTan = vTan * Math.max(0.1, asp);
      let r = 0;
      for (const x of [b.x0, b.x1]) for (const y of [0, b.y1]) for (const z of [b.z0, b.z1]) {
        const q = [x - tx, y - ty, z - tz];
        r = Math.max(r, V.dot(q, dir) + Math.max(Math.abs(V.dot(q, right)) / hTan, Math.abs(V.dot(q, up)) / vTan));
      }
      return {tx,ty,tz,r:E.clamp(r + 0.1, 1.2, 30),th,ph};
    }
    function framed(th, ph) { const b = frameBox(), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, rad = Math.hypot(b.x1 - b.x0, b.z1 - b.z0, b.y1) / 2 + 0.25;
      const asp = G && G.cv.height ? G.cv.width / G.cv.height : 1.5, fov = view.fov || 0.72, f = Math.min(fov, 2 * Math.atan(Math.tan(fov / 2) * asp));
      if (curKind !== 'kitchen') return productFrame(b, th, ph, asp, fov);
      return { tx: cx, ty: Math.min(1.1, b.y1 / 2), tz: cz, r: E.clamp(rad / Math.sin(f / 2) * 0.92, 2, 30), th: th, ph: ph }; }
    /* first-person walkthrough: eye height 1.6 m, collisions with cabinets and walls */
    const EYE = 1.6;
    function blocked(x, z) { const sc = G && G.scene; if (!sc) return false; if (x < 0.25 || z < 0.25 || x > room.L - 0.25 || z > room.W - 0.25) return true; return (sc.foot || []).some(f => x > f[0] - 0.22 && x < f[2] + 0.22 && z > f[1] - 0.22 && z < f[3] + 0.22); }
    function move(fwd, side) { const fx = Math.sin(view.yaw), fz = Math.cos(view.yaw), nx = view.ex + fx * fwd + fz * side, nz = view.ez + fz * fwd - fx * side;
      if (!blocked(nx, nz)) { view.ex = nx; view.ez = nz; } else if (!blocked(nx, view.ez)) view.ex = nx; else if (!blocked(view.ex, nz)) view.ez = nz; req(); }
    function walkTo(e) { const r = G.cv.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width * 2 - 1, ny = 1 - (e.clientY - r.top) / r.height * 2, asp = r.width / r.height, tf = Math.tan((view.fov || 1) / 2);
      const fwd = [Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch)], rt = V.norm(V.cross(fwd, [0, 1, 0])), upv = V.cross(rt, fwd);
      const d = V.norm([fwd[0] + rt[0] * nx * tf * asp + upv[0] * ny * tf, fwd[1] + rt[1] * nx * tf * asp + upv[1] * ny * tf, fwd[2] + rt[2] * nx * tf * asp + upv[2] * ny * tf]); if (d[1] > -0.05) return;
      const t = -view.ey / d[1], tx = view.ex + d[0] * t, tz = view.ez + d[2] * t, sx = view.ex, sz = view.ez, n = 24; let i = 0;
      const step = () => { i++; const k = i / n, x = sx + (tx - sx) * k, z = sz + (tz - sz) * k; if (blocked(x, z)) return; view.ex = x; view.ez = z; render(); if (i < n) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    function standPoint() {
      /* stand where a visitor would: in the open part of the room, clear of cabinets and walls, looking across the kitchen at its centre */
      const sc = G.scene, bb = sc.bbox || { x0: 0, x1: room.L, z0: 0, z1: room.W }, tx = (bb.x0 + bb.x1) / 2, tz = (bb.z0 + bb.z1) / 2;
      const foot = sc.foot || [], want = E.clamp(Math.hypot(room.L, room.W) * 0.5, 2.2, 3.6); let best = null;
      for (let gx = 1; gx < 20; gx++) for (let gz = 1; gz < 20; gz++) {
        const x = room.L * gx / 20, z = room.W * gz / 20; if (blocked(x, z)) continue;
        const wall = Math.min(x, z, room.L - x, room.W - z), cab = foot.reduce((m, f) => Math.min(m, Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]))), 9), clr = Math.min(wall + 0.25, cab);
        if (clr < 0.45) continue;
        const d = Math.hypot(tx - x, tz - z), s = -Math.abs(d - want) + Math.min(clr, 1.2) * 1.6;
        if (!best || s > best.s) best = { x, z, s };
      }
      if (!best) return { ex: room.L / 2, ez: room.W / 2, yaw: Math.PI };
      return { ex: best.x, ez: best.z, yaw: Math.atan2(tx - best.x, tz - best.z) };
    }
    function setWalk(on) { stopInertia(); if (on) { const sp = standPoint(); Object.assign(view, { walk: true, ex: sp.ex, ey: EYE, ez: sp.ez, yaw: sp.yaw, pitch: -0.12, fov: (G.cv.height > G.cv.width ? 1.25 : 1.0) }); }
      else { view.walk = false; view.fov = 0.72; Object.assign(view, framed(...autoAng())); } userView = true; render(); }
    /* doors and drawers open with an animation; the shadow map follows */
    const opT = {};
    function open(kind, on) { if (!G || !G.ok) return; const key = kind === 'drawers' ? 'openW' : 'openD', to = on ? 1 : 0, from = G[key] || 0, t0 = performance.now(), ms = E.reducedMotion && E.reducedMotion() ? 0 : 650;
      cancelAnimationFrame(opT[key]); const step = () => { const k = ms ? Math.min(1, (performance.now() - t0) / ms) : 1; G[key] = from + (to - from) * (1 - Math.pow(1 - k, 3)); G.dirtyShadow = true; render(); if (k < 1) opT[key] = requestAnimationFrame(step); }; step(); }
    let quality = 'auto';
    function setQuality(q) { quality = q; adapt = 1; slow = 0; if (!G || !G.ok) return; G.noShadow = q === 'lite'; G.noAO = q === 'lite'; G.texMax = q === 'lite' ? 512 : (G.maxTex >= 8192 ? 2048 : 1024); G.dirtyShadow = true; size(); }
    let adapt = 1, slow = 0, lastF = 0, ema = 16;
    /* adaptive resolution: frame intervals are measured only while the view is moving; sustained slow frames lower the resolution one step (never below 1x) */
    function pace() { const now = performance.now(), d = now - lastF; lastF = now; if (d > 120 || quality !== 'auto') return; ema = ema * 0.85 + d * 0.15; if (ema > 40) { if (++slow > 24 && adapt > 0.62) { adapt = Math.max(0.6, adapt * 0.8); slow = 0; ema = 20; size(); } } else slow = Math.max(0, slow - 1); }
    // Retina phone previews can be sharper than 2x without paying for a full 3x tablet buffer.
    // Cap total pixels so the same renderer remains practical on large iPads and desktops.
    function pixelRatio(mode, device, w, h, adaptive = 1) {
      if (mode === 'lite') return Math.min(1, Math.sqrt(1800000 / Math.max(1, w * h)));
      const high = mode === 'high', target = Math.min(high ? 3 : 2.5, Math.max(1, device || 1));
      return Math.min(Math.max(1, target * (high ? 1 : adaptive)), Math.sqrt((high ? 3200000 : 1800000) / Math.max(1, w * h)));
    }
    const dprNow = () => pixelRatio(quality, window.devicePixelRatio || 1, host?.clientWidth || 1, host?.clientHeight || 1, adapt);
    function size() { if (!G || !host) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const dpr = dprNow(), sw = Math.max(1, Math.floor(w * dpr)), sh = Math.max(1, Math.floor(h * dpr));
      const aspectChanged = Math.abs(G.cv.width / Math.max(1, G.cv.height) - sw / sh) > 0.015;
      if (G.cv.width !== sw) G.cv.width = sw;
      if (G.cv.height !== sh) G.cv.height = sh;
      // Keep the automatic product camera framed after responsive/orientation changes;
      // manual orbit/zoom stays under the customer's control.
      if (aspectChanged && G.scene && curKind !== 'kitchen' && !userView && !view.walk) Object.assign(view, framed(view.th, view.ph));
      G.cv.style.width = w + 'px'; G.cv.style.height = h + 'px'; render(); }
    function mount(el) { if (!init()) return false; host = el; if (G.cv.parentNode !== el) el.appendChild(G.cv); if (ro) ro.disconnect(); ro = new ResizeObserver(size); ro.observe(el); size(); return true; }
    function build(p) {
      if (!init()) return;
      const t0 = performance.now(); lastP = p; if (curKind !== 'kitchen') { userView = false; view.walk = false; view.fov = 0.72; } curKind = 'kitchen'; G.setScene(buildKitchen(G, p)); room = G.scene.room;
      G.openD = G.openD || 0; G.openW = G.openW || 0;
      if (view.walk) { if (blocked(view.ex, view.ez)) { const sp = standPoint(); view.ex = sp.ex; view.ez = sp.ez; } }
      else if (!userView) Object.assign(view, framed(...autoAng())); else { view.tx = room.L / 2; view.tz = room.W / 2; view.ty = 0.95; }
      E.K3D.stats = { tris: G.scene.tris, draws: G.scene.draws.length, buildMs: Math.round(performance.now() - t0), shadows: G.shadowOK, renderer: G.rendererName };
      render(); selfCheck();
    }
    function render() { if (!G || !G.ok || !host || !G.scene) return; const t0 = performance.now(); G.draw(view, G.cv.width, G.cv.height, bg()); pace(); if (E.K3D.stats) { E.K3D.stats.frameMs = Math.round(performance.now() - t0); E.K3D.stats.dpr = +dprNow().toFixed(2); E.K3D.stats.canvas = [G.cv.width, G.cv.height]; E.K3D.stats.shadowMap = G.SS; E.K3D.stats.aniso = G.aniso; E.K3D.stats.antialias = !!G.gl.getContextAttributes()?.antialias; } }
    /* on-device verification: read back pixels and confirm real geometry was drawn */
    function selfCheck() {
      if (!G || !G.ok || !G.cv.width) return null;
      const gl = G.gl, w = G.cv.width, h = G.cv.height, b = bg().map(v => Math.round(v * 255)); let hits = 0, n = 0;
      const px = new Uint8Array(4);
      for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) { gl.readPixels(Math.floor(w * i / 8), Math.floor(h * j / 8), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); n++; if (Math.abs(px[0] - b[0]) + Math.abs(px[1] - b[1]) + Math.abs(px[2] - b[2]) > 24) hits++; }
      const ua = navigator.userAgent, dev = /iPad|Macintosh.*Mobile|Macintosh(?=.*Safari)(?!.*Chrome)/.test(ua) && navigator.maxTouchPoints > 1 ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : /Android/.test(ua) ? 'Android' : 'Other';
      const br = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser';
      const res = { ok: hits >= 10 && E.K3D.stats.tris > 100, coverage: Math.round(hits / n * 100), tris: E.K3D.stats.tris, device: dev, browser: br, renderer: String(G.rendererName || '').slice(0, 60), at: Date.now() };
      E.K3D.lastCheck = res; E.on3dCheck && E.on3dCheck(res); return res;
    }
    function preset(k) {
      userView = true; if (view.walk && !['in', 'out', 'walk', 'eye'].includes(k)) { view.walk = false; view.fov = 0.72; }
      if (k === 'eye') { setWalk(true); return; } if (k === 'walk') { setWalk(!view.walk); return; }
      if (view.walk && (k === 'in' || k === 'out')) { move(k === 'in' ? 0.4 : -0.4, 0); return; }
      const ms = 520;
      if (k === 'top') tween(Object.assign(framed(0, 0.14), { th: 0, ph: 0.14 }), ms);
      else if (k === 'front') tween(framed(0, 1.32), ms);
      else if (k === 'side') tween(framed(Math.PI / 2, 1.32), ms);
      else if (k === 'persp') tween(framed(Math.PI / 5, 1.12), ms);
      else if (k === 'corner') tween(framed(Math.PI / 4, 1.08), ms);
      else if (k === 'auto') tween(framed(...autoAng()), ms);
      else if (k === 'arch') { const a = autoAng(), f = framed(a[0], 1.36); tween(Object.assign(f, { ph: 1.36, r: f.r * 0.86, ty: 1.15 }), ms); }
      else if (k === 'left') tween({ th: view.th + Math.PI / 4 }, ms); else if (k === 'right') tween({ th: view.th - Math.PI / 4 }, ms);
      else if (k === 'in') tween({ r: E.clamp(view.r * 0.8, 1.2, 30) }, 260); else if (k === 'out') tween({ r: E.clamp(view.r * 1.22, 1.2, 30) }, 260);
    }
    function snapshot() { try { render(); return G.cv.toDataURL('image/jpeg', 0.86); } catch (e) { return ''; } }
    /* presentation still: the customer's current camera, rebuilt from the same project in a separate renderer with a 5x5
       shadow filter, 2048 px textures where available and 2x2 supersampling (on top of the GPU's multisampling), then filtered down */
    let HG = null, lastP = null;
    function still(w, h, o) { o = o || {}; try { const prod = curKind !== 'kitchen' && lastProd; if (!lastP && !prod) return null; if (!HG) { const c = document.createElement('canvas'); HG = new GLView(c, { hq: true }); if (!HG.ok) HG = { ok: false }; } if (!HG.ok) return null;
        const gl = HG.gl, vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS), ss = Math.max(1, Math.min(o.ss || 2, Math.floor(Math.min(vp[0] / w, vp[1] / h, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) / Math.max(w, h)))));
        const W = w * ss, H = h * ss, t0 = performance.now(); HG.cv.width = W; HG.cv.height = H; HG.texMax = HG.maxTex >= 8192 ? 2048 : 1024; HG.openD = G ? G.openD : 0; HG.openW = G ? G.openW : 0; HG.GO = G && G.GO ? new Float32Array(G.GO) : null; HG.setScene(prod && !o.project ? buildProduct(HG, prod[0], prod[1]) : buildKitchen(HG, o.project || lastP));
        HG.draw(o.view || view, W, H, o.bg || bg()); let src = HG.cv, cw = W, ch = H;
        while (cw / 2 >= w) { const c = document.createElement('canvas'); c.width = Math.round(cw / 2); c.height = Math.round(ch / 2); const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); src = c; cw = c.width; ch = c.height; }
        let out = src; if (cw !== w) { out = document.createElement('canvas'); out.width = w; out.height = h; const x = out.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); }
        const url = out.toDataURL(o.type || 'image/jpeg', o.q || 0.92); E.K3D.lastStill = { w, h, ss, ms: Math.round(performance.now() - t0), shadowMap: HG.SS, pcf: '5x5', texMax: HG.texMax, aniso: HG.aniso, at: Date.now() }; return url; } catch (e) { console.warn(e); return null; } }
    /* thumbnails for option comparison, rendered with a second small context */
    let TG = null;
    function thumb(p, w, h, cam, bgc) {
      try {
        if (!TG) { const c = document.createElement('canvas'); TG = new GLView(c); if (!TG.ok) { TG = { ok: false }; } }
        if (!TG.ok) return '';
        TG.cv.width = w; TG.cv.height = h; TG.setScene(buildKitchen(TG, p)); const R = TG.scene.room;
        const lay = p.layout, a0 = lay === 'U' ? [0, 0.88] : lay === 'galley' ? [Math.PI / 2, 0.85] : [Math.PI / 4, 1.05];
        TG.draw(Object.assign({ th: a0[0], ph: a0[1], r: Math.max(R.L, R.W) * 1.4 + 1.3, tx: R.L / 2, ty: 0.95, tz: R.W / 2, fov: 0.72 }, cam || {}), w, h, bgc || bg());
        return TG.cv.toDataURL('image/jpeg', 0.84);
      } catch (e) { return ''; }
    }
    function productThumb(kind, o, w, h) {
      try { if (!TG) { const c = document.createElement('canvas'); TG = new GLView(c); if (!TG.ok) TG = { ok: false }; } if (!TG.ok) return '';
        TG.cv.width = w; TG.cv.height = h; TG.setScene(buildProduct(TG, kind, o || {})); const b = TG.scene.bbox, rad = Math.hypot(b.x1 - b.x0, b.y1, b.z1 - b.z0) / 2;
        TG.draw({ th: 0.44, ph: 1.32, r: rad / Math.sin(0.3) * 0.95, tx: (b.x0 + b.x1) / 2, ty: b.y1 * 0.45, tz: (b.z0 + b.z1) / 2, fov: 0.6 }, w, h, [0.95, 0.93, 0.89]);
        return TG.cv.toDataURL('image/jpeg', 0.86); } catch (e) { console.error(e); return ''; } }

    /* ---------- V12: individual doors and drawers, tap-to-select and furniture scenes in the interactive view ----------
       Opening is an inspection state of the view only: it never changes the design or its manufacturing data. */
    let tapCb = null, curKind = 'kitchen', lastProd = null, tapBound = null;
    const gAnim = {};
    /* one animation loop for every door and drawer: one render per frame however many parts move */
    const anims = new Map(); let animRaf = 0, animTo = 0;
    function animStep() { const now = performance.now(); let busy = false; anims.forEach((a, g) => { const k = a.ms ? Math.min(1, (now - a.t0) / a.ms) : 1; G.GO[g] = a.from + (a.to - a.from) * (1 - Math.pow(1 - k, 3)); if (k < 1) busy = true; else anims.delete(g); });
      G.dirtyShadow = true; render(); animRaf = busy ? requestAnimationFrame(animStep) : 0; }
    function setGroups(list, on, inst) { if (!G || !G.ok) return; G.GO = G.GO || new Float32Array(64); const ms = inst || (E.reducedMotion && E.reducedMotion()) ? 0 : 620, t0 = performance.now();
      list.filter(g => g >= 1 && g < 64).forEach(g => anims.set(g, { from: G.GO[g], to: on ? 1 : 0, t0, ms }));
      cancelAnimationFrame(animRaf); clearTimeout(animTo); animStep();
      /* frames can be throttled (background tab, busy device): the final state is always reached */
      animTo = setTimeout(() => { if (!anims.size) return; anims.forEach((a, g) => { G.GO[g] = a.to; }); anims.clear(); cancelAnimationFrame(animRaf); G.dirtyShadow = true; render(); }, ms + 200); }
    const setGroup = (g, on, inst) => setGroups([g], on, inst);
    const groupOpen = g => !!(G && G.GO && G.GO[g] > 0.5);
    function closeAll(inst) { if (G && G.GO) setGroups(Array.from(G.GO.keys()).filter(g => g > 0 && G.GO[g] > 0), false, inst); if (G) { if (G.openD) open('doors', false); if (G.openW) open('drawers', false); } }
    function openAll(kind) { setGroups((G && G.scene && G.scene.picks || []).filter(b => b.g && (!kind || b.kind === kind || (kind === 'door' && b.kind === 'slide'))).map(b => b.g), true); }
    function rayAt(cx, cy) { if (!G || !G.lastCam) return null; const r = G.cv.getBoundingClientRect(); if (!r.width) return null; const nx = (cx - r.left) / r.width * 2 - 1, ny = 1 - (cy - r.top) / r.height * 2, c = G.lastCam, z = V.norm(V.sub(c.eye, c.tgt)), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x), tn = Math.tan(c.fov / 2);
      return { o: c.eye, d: V.norm([0, 1, 2].map(i => -z[i] + x[i] * nx * tn * c.asp + y[i] * ny * tn)) }; }
    function pickRay(ray) { if (!ray || !G || !G.scene) return null; let best = null;
      (G.scene.picks || []).forEach(b => { if (b.door && b.g && groupOpen(b.g)) return; const dx = ray.o[0] - b.x, dz = ray.o[2] - b.z, o = [dx * b.c - dz * b.s, ray.o[1] - b.y, dx * b.s + dz * b.c], d = [ray.d[0] * b.c - ray.d[2] * b.s, ray.d[1], ray.d[0] * b.s + ray.d[2] * b.c], h = [b.hw, b.hh, b.hd];
        let t0 = -1e9, t1 = 1e9; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (Math.abs(o[i]) > h[i]) return; continue; } let a = (-h[i] - o[i]) / d[i], c2 = (h[i] - o[i]) / d[i]; if (a > c2) [a, c2] = [c2, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c2); if (t0 > t1) return; }
        if (t1 < 0) return; const sc = Math.max(t0, 0) + (b.pri || 0); if (!best || sc < best.sc) best = Object.assign({}, b, { sc, t: Math.max(t0, 0) }); });
      return best; }
    const pickAt = (cx, cy) => pickRay(rayAt(cx, cy));
    function project(p) { if (!G || !G.lastCam || !G.cv) return null; const c = G.lastCam, z = V.norm(V.sub(c.eye, c.tgt)), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x), v = V.sub(p, c.eye), zc = -V.dot(v, z); if (zc <= 0.01) return null;
      const tn = Math.tan(c.fov / 2), r = G.cv.getBoundingClientRect(); return { x: (V.dot(v, x) / (zc * tn * c.asp) + 1) / 2 * r.width, y: (1 - V.dot(v, y) / (zc * tn)) / 2 * r.height }; }
    function bindTap() { if (!G || tapBound === G.cv) return; tapBound = G.cv; let st = null;
      G.cv.addEventListener('pointerdown', e => { st = { x: e.clientX, y: e.clientY, t: performance.now(), n: (st && performance.now() - st.t < 50) ? 2 : 1 }; });
      G.cv.addEventListener('pointerup', e => { if (!st || view.walk) return; const moved = Math.hypot(e.clientX - st.x, e.clientY - st.y), dt = performance.now() - st.t; if (moved < 7 && dt < 450 && tapCb) { const hit = pickAt(e.clientX, e.clientY); tapCb(hit, e); } st = null; }); }
    function showProduct(kind, o) { if (!init()) return false; const fresh = curKind !== kind; curKind = kind; lastProd = [kind, o || {}]; G.setScene(buildProduct(G, kind, o || {})); room = G.scene.room;
      if (fresh || !userView) { userView = false; view.walk = false; view.fov = 0.72; Object.assign(view, framed(0.32, 1.39)); } E.K3D.stats = { tris: G.scene.tris, draws: G.scene.draws.length }; bindTap(); render(); return true; }
    return { mount, build, render, preset, setGroup, groupOpen, closeAll, openAll, pickAt, pickRay, rayAt, showProduct, project, cam: () => G && G.lastCam, scene: () => G && G.scene, onTap: f => { tapCb = f; bindTap(); }, kind: () => curKind, refresh: () => { if (curKind === 'kitchen') { if (lastP && G && G.ok) build(lastP); } else if (lastProd) showProduct(lastProd[0], lastProd[1]); }, snapshot, thumb, still, productThumb, selfCheck, available: () => init(), failed: () => failed, view,
      walk: on => setWalk(on == null ? !view.walk : on), isWalk: () => !!view.walk, move: (f, sd) => move(f, sd || 0), turn: a => { view.yaw += a; req(); },
      rebuild: () => { if (lastP && G && G.ok) build(lastP); }, open, openState: () => ({ doors: !!(G && G.openD > 0.5), drawers: !!(G && G.openW > 0.5) }), quality: setQuality, getQuality: () => quality, frame: () => preset('auto') };
  })();
})(window.ELKA);
