import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,bounds,validate} from './model.mjs';
import {geometry} from './render.mjs';
import {roomWallRuns,roomNotchRect} from './room-footprint.mjs';
import {wallSegments,roomUtilityPosition} from './room-features.mjs';
import {buildRoomElevation} from './room-elevation.mjs';
const defs={north:{span:'w',u:(x,z,r)=>x,normal:n=>n[2]},south:{span:'w',u:(x,z,r)=>r.w-x,normal:n=>-n[2]},west:{span:'d',u:(x,z,r)=>r.d-z,normal:n=>n[0]},east:{span:'d',u:(x,z,r)=>z,normal:n=>-n[0]}};
test('every canonical starter room cardinal view uses actual same mesh and measured editable outer dimensions, immutable pricing/BOM',()=>{
 for(const kind of ['kitchen','wardrobe','living','bedroom','dining','office','dressing','entryway','laundry','custom','full']){
  const p=newProject(kind),before=JSON.stringify(p),q=estimate(p),b=bom(p);
  for(const wall of Object.keys(defs)){
   const d=defs[wall],v=buildRoomElevation(p,{wall});
   assert.deepEqual(v.dimensions,{spanMm:p.room[d.span],heightMm:p.room.h});
   assert.equal(v.wallRuns.length,1);assert.equal(v.wallRuns[0].widthMm,v.dimensions.spanMm);
   assert.equal(v.pieces.length,p.pieces.length);assert.equal(v.nativeImportVerified,false);assert.match(v.svg,/PRELIMINARY — NOT FOR PRODUCTION/);
   const raw=geometry(p,null,0,{styledFurniture:false,fullWalls:true}),actualParts=new Set(raw.filter(f=>f.id).map(f=>f.id+'|'+f.part));
   for(const face of v.faces){assert.ok(actualParts.has(face.pieceId+'|'+face.part));assert.ok(face.points.every(([x,y])=>x>=-1e-4&&x<=v.dimensions.spanMm+1e-4&&y>=-1e-4&&y<=p.room.h+1e-4));}
  }
  assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),b);
 }
});
test('measured gross openings and utility markers project actual cardinal wall coordinates; notch returns and matching real wall area',()=>{
 for(const corner of ['north-west','north-east','south-west','south-east']){
  let p=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner,w:1200,d:1400},features:[],utilities:[]}});
  const runs=roomWallRuns(p.room).filter(x=>!x.id.startsWith('notch-'));
  const features=runs.map((run,i)=>({id:'window-'+i,type:'window',wall:run.wall,offsetMm:run.offsetMm+200,widthMm:600,sillMm:1000,heightMm:800}));
  const utilities=runs.map((run,i)=>({id:'utility-'+i,type:'electrical',wall:run.wall,offsetMm:run.offsetMm+900,heightMm:500}));
  p=applyEdit(p,{op:'room',patch:{features,utilities}});
  p=applyEdit(p,{op:'add',piece:{id:'desk',type:'desk',x:1500,z:1500,rotation:90,finish:'oak'}});
  assert.deepEqual(validate(p),[]);const seen=new Set();
  for(const wall of Object.keys(defs)){
   const v=buildRoomElevation(p,{wall}),d=defs[wall],real=roomWallRuns(p.room).filter(x=>x.wall===wall);
   assert.deepEqual(v.notch,p.room.notch);assert.equal(v.netFloorAreaMm2,p.room.w*p.room.d-1200*1400);
   assert.deepEqual(v.wallRuns.map(x=>x.id),real.map(x=>x.id));for(const run of v.wallRuns){seen.add(run.id);const area=run.segments.reduce((s,x)=>s+x.widthMm*x.heightMm,0);assert.equal(area,run.widthMm*p.room.h-(run.id===wall?600*800:0));}
   const f=features.find(x=>x.wall===wall),o=v.openings[0],u=v.utilities[0],pos=roomUtilityPosition(p.room,u);
   assert.equal(o.uMm,['north','east'].includes(wall)?f.offsetMm:v.dimensions.spanMm-f.offsetMm-f.widthMm);assert.equal(o.vMm,p.room.h-f.sillMm-f.heightMm);
   assert.equal(u.uMm,d.u(pos.x,pos.z,p.room));assert.equal(u.vMm,p.room.h-pos.y);
   assert.match(v.svg,/measured return apertures use local offsets/);
  }
  assert.equal(seen.size,6);
 }
});
test('Arabic output, exact elevated wall furniture and local-only safe SVG; invalid wall/model rejected',()=>{
 const p=applyEdit(newProject('custom'),{op:'add',piece:{id:'wall',type:'wall',x:1000,z:0,y:1600,rotation:0,finish:'oak'}});
 const v=buildRoomElevation(p,{wall:'north',lang:'ar'});assert.match(v.svg,/غير صالح للتصنيع/);assert.equal(v.pieces[0].elevationMm,1600);
 const points=v.faces.filter(x=>x.pieceId==='wall').flatMap(x=>x.points);
 assert.equal(Math.min(...points.map(x=>x[1])),2700-1600-720);assert.equal(Math.max(...points.map(x=>x[1])),2700-1600);
 assert.ok(!/<script|<image|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(v.svg));
 assert.throws(()=>buildRoomElevation(p,{wall:'roof'}));assert.throws(()=>buildRoomElevation({}));
});
