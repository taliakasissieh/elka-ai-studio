import assert from 'node:assert/strict';
import {bounds,validate,estimate,bom,applyEdit} from './model.mjs';
import {proposeWallAlignment} from './plan-movement.mjs';
const piece=(id,x,z,patch={})=>({id,type:'base',x,z,w:800,d:350,h:820,rotation:0,finish:'walnut',...patch});
const project=(pieces,features)=>({id:'wall-align',name:'Wall alignment',kind:'kitchen',room:{w:4000,d:3000,h:2700,...(features?{features}:{})},pieces});
let checked=0;
function check(p,id,wall,gap,expected){
 assert.deepEqual(validate(p),[]);const snapshot=JSON.stringify([p,estimate(p),bom(p)]),r=proposeWallAlignment(p,id,wall,gap);
 assert.equal(JSON.stringify([p,estimate(p),bom(p)]),snapshot);assert.equal(r.wall,wall);assert.equal(r.gapMm,gap);
 if(expected){assert.ok(r.valid,r.reason);assert.deepEqual([r.x,r.z],expected);assert.deepEqual([r.rawX,r.rawZ],expected);assert.equal(r.snapLabel,null);assert.equal(r.reason,null);
  assert.deepEqual(r.nextProject,applyEdit(p,{op:'update',id,patch:{x:r.x,z:r.z}}));const old=p.pieces.find(o=>o.id===id),next=r.nextProject.pieces.find(o=>o.id===id);
  assert.deepEqual({...next,x:old.x,z:old.z},old);assert.deepEqual(p.pieces.filter(o=>o.id!==id),r.nextProject.pieces.filter(o=>o.id!==id));assert.equal(r.changed,old.x!==r.x||old.z!==r.z);
  assert.deepEqual(estimate(p),estimate(r.nextProject));
  const oldBom=bom(p),newBom=bom(r.nextProject);assert.deepEqual(newBom,{...oldBom,pieces:oldBom.pieces.map(row=>row.id===id?{...row,position:{...row.position,x:r.x,z:r.z}}:row)});assert.deepEqual(validate(r.nextProject),[]);
 }else{assert.equal(r.valid,false);assert.equal(r.changed,false);assert.equal(r.nextProject,null);assert.ok(r.reason);}
 checked++;return r;
}
for(const rotation of [0,90,180,270])for(const gap of [0,1,137,1000])for(const wall of ['north','south','west','east']){
 const p=project([piece('moving',723,912,{rotation,interior:{front:'hinged',shelves:1,drawers:0,hanging:'none',panelMm:18},worktop:{material:'quartz',thicknessMm:30}})]),b=bounds(p.pieces[0]);const target={north:[b.x,gap],south:[b.x,3000-b.d-gap],west:[gap,b.z],east:[4000-b.w-gap,b.z]}[wall];check(p,'moving',wall,gap,target);
}
const blocked=project([piece('moving',1200,1400),piece('other',1300,0)]);
assert.match(check(blocked,'moving','north',0,null).reason,/overlaps/);
const door={id:'door-n',type:'door',wall:'north',offsetMm:1000,widthMm:900,sillMm:0,heightMm:2100},measured=project([piece('moving',1200,1400)],[door]);
assert.match(check(measured,'moving','north',0,null).reason,/blocks measured door/);check(measured,'moving','north',900,[1200,900]);
const win={id:'window-e',type:'window',wall:'east',offsetMm:600,widthMm:1000,sillMm:1050,heightMm:1000};
const upper=project([piece('moving',1500,700,{type:'wall',h:720,y:1450,rotation:90})],[win]);
assert.match(check(upper,'moving','east',0,null).reason,/blocks measured window/);
check(upper,'moving','east',100,[3550,700]);
const level=project([piece('moving',1200,1400,{type:'wall',h:720,y:1450,rotation:270}),piece('floor',1200,0,{w:800,d:800})]);check(level,'moving','north',0,[1200,0]);
const exact=project([piece('moving',137,900)]);assert.equal(check(exact,'moving','west',137,[137,900]).changed,false);
const tiny={...project([piece('moving',0,0)]),room:{w:1500,d:1500,h:2700}};assert.match(check(tiny,'moving','east',1000,null).reason,/room boundaries/);
for(const invalid of [-1,1001,NaN,Infinity,1.2,'100',null])check(exact,'moving','north',invalid,null);
for(const invalid of ['up','left',null,undefined])check(exact,'moving',invalid,0,null);
check(exact,'unknown','east',0,null);
assert.equal(proposeWallAlignment(null,'moving','east',0).valid,false);
assert.equal(proposeWallAlignment(exact,'moving','west').x,0);
console.log('PASS',checked,'canonical exact wall alignments, all rotations/gaps, elevated, blocked door/window, collision, no-op, invalid bounds and input');

// Actual measured notched wall runs, all corner orientations and both returns.
for(const corner of ['north-west','north-east','south-west','south-east']){
 let room={id:'returns-'+corner,name:'Measured returns',kind:'custom',room:{w:5000,d:4000,h:2700,notch:{corner,w:1600,d:1200}},pieces:[]};
 const {roomWallRuns}=await import('./room-footprint.mjs');
 for(const run of roomWallRuns(room.room).filter(r=>r.id.startsWith('notch-'))){
  const h=run.dx===1,b={w:500,d:550},point={x:h?run.x+200:run.x+(run.nx>0?400:-b.w-400),z:h?run.z+(run.nz>0?400:-b.d-400):run.z+200};
  const p=applyEdit(room,{op:'add',piece:{id:'chair',type:'chair',...point}});
  const expected=h?[point.x,run.z+(run.nz>0?100:-b.d-100)]:[run.x+(run.nx>0?100:-b.w-100),point.z];
  check(p,'chair',run.id,100,expected);
 }
}
const notched={id:'missing-wall',name:'Missing north segment',kind:'custom',room:{w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1600,d:900}},pieces:[{id:'chair',type:'chair',x:100,z:1800,w:500,d:550,h:840,rotation:0,finish:'oak'}]};
assert.match(check(notched,'chair','north',1000,null).reason,/measured wall run/);
check(notched,'chair','notch-horizontal',100,[100,1000]);
const doorReturn=applyEdit(notched,{op:'room',patch:{features:[{id:'return-door',type:'door',wall:'notch-horizontal',offsetMm:0,widthMm:900,sillMm:0,heightMm:2100}]}});
assert.match(check(doorReturn,'chair','notch-horizontal',100,null).reason,/blocks measured door/);
check(doorReturn,'chair','notch-horizontal',900,[100,1800]);
assert.match(check(exact,'moving','notch-horizontal',0,null).reason,/unavailable/);
console.log('PASS actual measured notch return alignments on all four corners, nonexistent cardinal segment and door reserve fail closed.');
