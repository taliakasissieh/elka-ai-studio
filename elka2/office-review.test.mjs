import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom,bounds,validate} from './model.mjs';
import {reviewProject,OFFICE_ERGONOMIC_LIMITS} from './review.mjs';

const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const empty=()=>({...newProject('office'),pieces:[]});
const workstation=(rotation=0)=>{
 const poses={0:[1700,1000,2250,1700,180],90:[1000,1200,1700,1750,270],180:[1700,2300,2250,1750,0],270:[2300,1200,1750,1750,90]};
 const [x,z,cx,cz,cr]=poses[rotation];
 return add(add(empty(),{id:'desk',type:'desk',x,z,rotation}),{id:'seat',type:'chair',x:cx,z:cz,rotation:cr});
};
test('office pair direction and actual rear chair clearance at each cardinal orientation',()=>{
 const expected={0:'south',90:'east',180:'north',270:'west'};
 for(const rotation of [0,90,180,270]){
 const p=workstation(rotation),before=JSON.stringify(p),q=estimate(p),parts=bom(p),r=reviewProject(p,q.total+1);
 const row=r.clearances.find(c=>c.code==='OFFICE_CHAIR_REAR_ACCESS');
 assert.equal(row.direction,expected[rotation]);assert.equal(row.deskId,'desk');
 assert.ok(row.mm>=600);assert.ok(!r.checks.some(c=>c.code.startsWith('OFFICE_')&&c.severity==='warning'));
 assert.deepEqual(r.estimate,q);assert.deepEqual(bom(p),parts);assert.equal(JSON.stringify(p),before);
 assert.ok(parts.issues.some(x=>x.id==='desk'&&x.code==='ASSEMBLY_TEMPLATE_REQUIRED'));
 assert.equal(parts.panels.filter(x=>x.pieceId==='desk').length,0);
 assert.ok(r.checks.some(c=>c.code==='OFFICE_STYLING_NOT_QUOTED'&&c.severity==='info'));
 assert.match(r.checks.find(c=>c.code==='BUDGET_WITHIN').detail,/full furnished room is not quoted/);
 }
});
test('actual rear shortfall, chair facing wrong way, and misaligned knee bay raise distinct warnings',()=>{
 const p=workstation(),short=add(p,{id:'obstacle',type:'side-table',x:2250,z:2750});
 const r=reviewProject(short),row=r.clearances.find(c=>c.code==='OFFICE_CHAIR_REAR_ACCESS');
 assert.equal(row.mm,500);assert.equal(row.nearestId,'obstacle');
 assert.equal(r.checks.find(c=>c.code==='OFFICE_CHAIR_REAR_ACCESS').thresholdMm,600);
 const wrong=applyEdit(p,{op:'update',id:'seat',patch:{rotation:0}});
 assert.ok(reviewProject(wrong).checks.some(c=>c.code==='OFFICE_DESK_FRONT_ACCESS'&&c.valueMm===0));
 assert.ok(!reviewProject(wrong).clearances.some(c=>c.code==='OFFICE_CHAIR_REAR_ACCESS'));
 const misaligned=applyEdit(p,{op:'update',id:'seat',patch:{x:1750}});
 assert.ok(reviewProject(misaligned).checks.some(c=>c.code==='OFFICE_DESK_FRONT_ACCESS'));
});
test('geometry-derived ergonomics report exact metric-specific limits without changing project or quote',()=>{
 const p=workstation(),high=applyEdit(p,{op:'update',id:'desk',patch:{h:900}}),r=reviewProject(high);
 const height=r.checks.find(c=>c.code==='OFFICE_DESK_ERGONOMICS'&&c.direction==='work-surface-max');
 assert.equal(height.valueMm,900);assert.equal(height.thresholdMm,OFFICE_ERGONOMIC_LIMITS.workSurfaceMaxMm);
 const mismatch=r.checks.find(c=>c.code==='OFFICE_CHAIR_ERGONOMICS'&&c.direction==='desktop-seat-max');assert.ok(Math.abs(mismatch.valueMm-(900-840*.52))<1e-9);
 assert.equal(mismatch.thresholdMm,OFFICE_ERGONOMIC_LIMITS.desktopSeatMaxMm);
 assert.deepEqual(r.estimate,estimate(high));
});
test('rotated office storage front clearance and physical site obstacle use actual geometry',()=>{
 const p=add(workstation(),{id:'shelf',type:'shelving',x:0,z:1000,rotation:90});
 const r=reviewProject(p,null,{obstacles:[{x:1050,z:1050,w:100,d:100,h:100}]});
 const storage=r.clearances.find(c=>c.pieceId==='shelf');
 assert.equal(storage.code,'OFFICE_STORAGE_FRONT_ACCESS');assert.equal(storage.direction,'east');assert.equal(storage.mm,700);
 assert.equal(r.checks.find(c=>c.code==='OFFICE_STORAGE_FRONT_ACCESS').thresholdMm,800);
 const clear=reviewProject(p);assert.equal(clear.clearances.find(c=>c.pieceId==='shelf').mm,1350);
 assert.ok(!clear.checks.some(c=>c.code==='OFFICE_STORAGE_FRONT_ACCESS'));
});
test('desk drawer operation groups actual moving fronts and retains maximum obstructed travel for review',()=>{
 let p=add(empty(),{id:'desk',type:'desk',x:0,z:0});
 p=add(p,{id:'block',type:'side-table',x:0,z:1000});
 const before=JSON.stringify([p,estimate(p),bom(p)]),r=reviewProject(p),warning=r.checks.find(c=>c.code==='POSSIBLE_NEIGHBOR_SWEEP'&&c.pieceId==='desk');
 assert.deepEqual(warning.parts,['desk-drawer-0','desk-drawer-1','desk-drawer-2']);
 assert.equal(warning.obstructedTravelMm,187.25);assert.equal(warning.approximate,true);assert.equal(warning.nearestId,'block');
 const near=applyEdit(p,{op:'update',id:'block',patch:{z:900}});
 assert.equal(reviewProject(near).checks.find(c=>c.code==='POSSIBLE_NEIGHBOR_SWEEP'&&c.pieceId==='desk').obstructedTravelMm,287.25);
 const clear=applyEdit(p,{op:'update',id:'block',patch:{z:1200}});
 assert.ok(!reviewProject(clear).checks.some(c=>c.code==='POSSIBLE_NEIGHBOR_SWEEP'&&c.pieceId==='desk'));
 assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);
});
