import test from 'node:test';
import assert from 'node:assert/strict';
import {validateRoomFeatures,wallSegments,featureZone} from './room-features.mjs';
const room={w:5000,d:4000,h:2700};
const win={id:'window-1',type:'window',wall:'north',offsetMm:2400,widthMm:1200,sillMm:1100,heightMm:1200};
const door={id:'door-1',type:'door',wall:'east',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100};
test('wall segmentation preserves exact measured openings and unobstructed legacy walls',()=>{
 const r={...room,features:[win,door]};
 assert.deepEqual(validateRoomFeatures(r),[]);
 assert.deepEqual(wallSegments(room,'north'),[{offsetMm:0,widthMm:5000,yMm:0,heightMm:2700}]);
 for(const f of [win,door]){
  const seg=wallSegments(r,f.wall),w=f.wall==='north'?r.w:r.d;
  assert.equal(seg.reduce((n,s)=>n+s.widthMm*s.heightMm,0),w*r.h-f.widthMm*f.heightMm);
  for(const s of seg)assert.ok(s.offsetMm+s.widthMm<=f.offsetMm||s.offsetMm>=f.offsetMm+f.widthMm||s.yMm+s.heightMm<=f.sillMm||s.yMm>=f.sillMm+f.heightMm);
 }
 assert.deepEqual(featureZone(r,door,900),{x:4100,z:2000,w:900,d:900});
});
test('strict validation rejects duplicate, overlap, malformed and out of range openings',()=>{
 for(const changed of [{widthMm:3000},{offsetMm:4999},{sillMm:2000},{heightMm:1},{type:'arch'},{extra:true},{id:'bad id'}])assert.notEqual(validateRoomFeatures({...room,features:[{...win,...changed}]}).length,0);
 assert.notEqual(validateRoomFeatures({...room,features:[win,{...win,id:'different'}]}).length,0);
 assert.notEqual(validateRoomFeatures({...room,features:[win,win]}).length,0);
 assert.notEqual(validateRoomFeatures({...room,features:[{...door,sillMm:1}]}).length,0);
 assert.notEqual(validateRoomFeatures({...room,features:null}).length,0);
});
test('window clear height and door access zone tested against rotated objects',()=>{
 const r={...room,features:[win,door]},base={id:'base',type:'base',x:2500,z:0,w:600,d:600,h:900,rotation:0};
 assert.deepEqual(validateRoomFeatures(r,[base]),[]);
 assert.ok(validateRoomFeatures(r,[{...base,h:1500}]).some(x=>x.includes('window')));
 assert.ok(validateRoomFeatures(r,[{...base,x:4100,z:1900,w:1000,d:500,rotation:90}]).some(x=>x.includes('door')));
 assert.deepEqual(validateRoomFeatures(r,[{...base,x:3500,z:1900,w:500,d:500,rotation:0}]),[]);
});
import {newProject,applyEdit,validate,estimate} from './model.mjs';
test('measured openings persist through room and furniture edits; reject blocked doorway atomically',()=>{
 const p=newProject('custom'),a=applyEdit(p,{op:'room',patch:{features:[win,door]}});
 assert.deepEqual(validate(a),[]);assert.equal(estimate(a).total,estimate(p).total);assert.deepEqual(a.room.features,[win,door]);assert.equal(p.room.features,undefined);
 const b=applyEdit(a,{op:'add',piece:{id:'base-1',type:'base',x:2500,z:0,w:600,d:600,h:820,rotation:0,finish:'oak'}});
 assert.deepEqual(b.room.features,a.room.features);
 assert.throws(()=>applyEdit(b,{op:'room',patch:{w:3000}}));
 assert.throws(()=>applyEdit(b,{op:'update',id:'base-1',patch:{x:4100,z:2000}}),/blocks measured door/);
 assert.deepEqual(b.room.features,a.room.features);
 assert.deepEqual(validate(JSON.parse(JSON.stringify(b))),[]);
});
