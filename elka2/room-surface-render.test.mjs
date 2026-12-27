import test from 'node:test';import assert from 'node:assert/strict';
import {geometry} from './render.mjs';
import {roomJunctionFaces,roomFloorUV,roomFloorJointOffsetMm,ROOM_FLOOR_PATTERN} from './pbr.mjs';
import {roomWallRuns,roomNotchRect} from './room-footprint.mjs';
import {newProject,validate,estimate,bom} from './model.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const cases=[null,'north-west','north-east','south-west','south-east'];
test('visual room junction seal touches exact measured wall/floor planes; aperture frames, all furniture, native geometry and notch unchanged',()=>{
 let walls=0;
 for(const corner of cases){
  const r={w:5000,d:4000,h:2700,...(corner?{notch:{corner,w:1800,d:1800}}:{}),features:corner?[{id:'win',type:'window',wall:'notch-horizontal',offsetMm:200,widthMm:1200,sillMm:900,heightMm:1200},{id:'door',type:'door',wall:'notch-vertical',offsetMm:200,widthMm:900,sillMm:0,heightMm:2100}]:[{id:'win',type:'window',wall:'north',offsetMm:650,widthMm:1200,sillMm:950,heightMm:1100},{id:'door',type:'door',wall:'west',offsetMm:200,widthMm:900,sillMm:0,heightMm:2100}]};
  const q={...newProject('custom'),room:r,pieces:[{id:'cab',type:'shelving',x:2450,z:1900,w:600,d:300,h:2200,rotation:0,finish:'oak'}]};assert.deepEqual(validate(q),[]);
  const before=JSON.stringify([q,estimate(q),bom(q)]),raw=geometry(q,null,.58,{fullWalls:true,walkCeiling:true}),snapshot=JSON.stringify(raw),seal=roomJunctionFaces(q,raw);assert.equal(seal.faces.length,raw.length);const runs=new Map(roomWallRuns(r).map(run=>[run.id,run]));
  for(let i=0;i<raw.length;i++){const a=raw[i],b=seal.faces[i];if(!a.part?.startsWith('room-wall-')||a.id!==null){assert.strictEqual(a,b);continue;}walls++;const run=runs.get(a.part.slice('room-wall-'.length));assert.equal(a.part,b.part);assert.deepEqual(a.n,b.n);assert.deepEqual(a.c,b.c);assert.equal(a.material,b.material);
   for(let j=0;j<a.vs.length;j++){const av=a.vs[j],bv=b.vs[j];close(bv[0]-av[0],run.nx);close(bv[2]-av[2],run.nz);close(bv[1],av[1]===0?-2.5:av[1]);}
   if(a.n[0]*run.nx+a.n[2]*run.nz>.99)for(const v of b.vs)close((v[0]-run.x)*run.nx+(v[2]-run.z)*run.nz,0);
  }
  assert.equal(JSON.stringify(raw),snapshot);assert.equal(JSON.stringify([q,estimate(q),bom(q)]),before);
  const n=roomNotchRect(r);if(n)for(const face of seal.faces.filter(f=>f.part==='room-floor'&&f.n[1]>.99))assert.ok(face.vs.every(([x,y,z])=>!(x>n.x&&x<n.x+n.w&&z>n.z&&z<n.z+n.d)));
 }
 assert.ok(walls>100);console.log('Actual visual wall faces tested',walls);
});
test('continuous local illustrative floor board rhythm matches native pitch and stagger across world-space floor rectangles',()=>{
 assert.deepEqual(ROOM_FLOOR_PATTERN,{boardWidthMm:280,boardLengthMm:1250,tileWidthMm:1680,tileDepthMm:3750,columns:6,rows:3});
 for(let i=0;i<30;i++){assert.equal(roomFloorJointOffsetMm(i),850+((i+1)%3)*330);const [u,v]=roomFloorUV([i*280,-2.5,roomFloorJointOffsetMm(i)]);close(u,i/6);close(v,1-roomFloorJointOffsetMm(i)/3750);}
 const [u,v]=roomFloorUV([1680,-2.5,3750]);close(u,1);close(v,0);
});
