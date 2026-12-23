'use strict';
// Renderer math fixtures: no WebGL/GPU or model geometry changes required.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../..'),E={clamp:(x,a,b)=>Math.max(a,Math.min(b,x))};
const src=fs.readFileSync(path.join(root,'js/gl3d.js'),'utf8')
 .replace('    return { mount, build, render, preset,','    E.__quality={pixelRatio,productFrame};\n    return { mount, build, render, preset,');
new Function('window','document',src)({ELKA:E},{});
const {pixelRatio,productFrame}=E.__quality;
assert.equal(pixelRatio('auto',3,390,460),2.5); // small retina viewport is sharper than 2x
assert.equal(pixelRatio('high',3,390,460),3);
assert.equal(pixelRatio('lite',3,390,460),1);
assert.ok(pixelRatio('auto',3,1180,820)**2*1180*820<=1800000.01);
assert.ok(pixelRatio('high',3,1180,820)**2*1180*820<=3200000.01);
assert.ok(pixelRatio('auto',3,390,460,.65)<pixelRatio('auto',3,390,460,1));
assert.ok(pixelRatio('lite',2,2400,1400)**2*2400*1400<=1800000.01);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),tan=Math.tan(.72/2);
let count=0;
for(const b of [{x0:-.5,x1:.5,z0:-.3,z1:.3,y1:2.9},{x0:-2,x1:2,z0:-.3,z1:.3,y1:.6},{x0:-1.2,x1:1.2,z0:-.6,z1:.6,y1:2.4}])
for(const asp of [.55,1,1.5,2])
for(const [th,ph] of [[.32,1.39],[0,1.32],[Math.PI/2,1.32],[0,.14]]) {
 const v=productFrame(b,th,ph,asp,.72);
 assert.ok(v.r>=1.2&&v.r<=30,JSON.stringify(v));
 // Independently project each bounding-box corner from the returned camera.
 const dir=[Math.sin(ph)*Math.sin(th),Math.cos(ph),Math.sin(ph)*Math.cos(th)];
 const right=[Math.cos(th),0,-Math.sin(th)];
 const up=[-Math.cos(ph)*Math.sin(th),Math.sin(ph),-Math.cos(ph)*Math.cos(th)];
 for(const x of [b.x0,b.x1])for(const y of [0,b.y1])for(const z of [b.z0,b.z1]){
  const q=[x-v.tx,y-v.ty,z-v.tz],depth=v.r-dot(q,dir);
  assert.ok(depth>.05);
  assert.ok(Math.abs(dot(q,right)/(depth*tan*asp))<=.89);
  assert.ok(Math.abs(dot(q,up)/(depth*tan))<=.89);
 }
 count++;
}
console.log('PASS bounded Retina resolution, adaptive quality and',count,'tall/low/wide portrait-landscape camera fits');
