import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,blindCornerPlan,worktopPlan,bounds,estimate,bom,validate} from './model.mjs';import {geometry,detailGeometry} from './render.mjs';import {cabinetInspectionSources,timberGrainLayout} from './pbr.mjs';import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';import {resolveOperablePart} from './part-operation.mjs';import {collectionConcept} from './collection-catalogue.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('actual fixed blind panel, one accessible door and real level shelves/worktop all cardinal rotations and hinge poses',()=>{
 let count=0;
 for(const [w,h,d] of [[900,750,550],[1100,820,600],[1500,950,700]])for(const rotation of [0,90,180,270])for(const doorHinge of ['left','right']){
 const q=applyEdit(newProject('custom'),{op:'add',piece:{type:'blind-corner-base',id:'blind',w,h,d,x:1200,z:1200,rotation,finish:'walnut',doorHinge}}),p=q.pieces[0],plan=interiorPlan(p),summary=blindCornerPlan(p),wp=worktopPlan(p),b=bounds(p),theta=rotation*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),tx=b.x+b.w/2,tz=b.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
 assert.deepEqual(validate(q),[]);assert.ok(summary&&wp);assert.equal(summary.accessDoorWidthMm,496);assert.ok(!resolveOperablePart(p,'blind-front'));assert.equal(resolveOperablePart(p,'door-1').part,'door-1');assert.equal(cabinetOperationPlan(p,{door:1}).doors.length,1);
 const snap=JSON.stringify([q,estimate(q),bom(q)]),closed=geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id==='blind');
 for(const amount of [0,.37,1]){
  const operations={blind:{door:amount}},actual=geometry(q,null,.58,{operations,styledFurniture:false}).filter(f=>f.id==='blind'),op=cabinetOperationPlan(p,operations.blind);
  assert.deepEqual(detailGeometry(q,{focusId:'blind',operations}).faces,actual);assert.deepEqual(actual.filter(f=>f.part!=='door-1'),closed.filter(f=>f.part!=='door-1'));assert.equal(actual.length,(plan.boxes.length+wp.boxes.length)*6);
  assert.ok(actual.filter(f=>f.part==='blind-front').every(f=>f.grip===0));assert.ok(actual.some(f=>f.part==='blind-front'&&f.edge));const grain=timberGrainLayout(q,actual);assert.ok(actual.filter(f=>f.part==='blind-front').every(f=>f.vs.every(v=>grain.uv(f,v).every(Number.isFinite))));
  for(const box of [...plan.boxes,...wp.boxes]){const f=actual.filter(f=>f.part===box.part),vs=f.flatMap(f=>f.vs).map(local),t=op.transforms[box.part];assert.equal(f.length,6);const expected=[];for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){let x=box.x+sx*box.w/2,y=box.y+sy*box.h/2,z=box.z+sz*box.d/2;if(t?.kind==='rotate'){const dx=x-t.pivotX,dz=z-t.pivotZ,a=t.angleRadians;x=t.pivotX+dx*Math.cos(a)+dz*Math.sin(a);z=t.pivotZ-dx*Math.sin(a)+dz*Math.cos(a);}expected.push([x,y,z]);}for(const i of [0,1,2]){near(Math.min(...vs.map(v=>v[i])),Math.min(...expected.map(v=>v[i])));near(Math.max(...vs.map(v=>v[i])),Math.max(...expected.map(v=>v[i])));}count++;}
 }
 assert.ok(cabinetInspectionSources(q,'blind',{blind:{door:1}}).length===1);assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snap);
 }
 console.log('actual blind-corner cabinet box poses',count);assert.ok(count>=648);
});
test('actual default catalogue 54 faces, no invented mechanism, real worktop and empty shelves',()=>{
 const {project,piece}=collectionConcept('blind-corner-base'),d=detailGeometry(project,{focusId:piece.id});assert.equal(d.faces.length,54);assert.ok(d.faces.every(f=>f.id===piece.id&&/^(side-left|side-right|top|bottom|back|shelf-\d+|door-1|blind-front|worktop)$/.test(f.part)));assert.equal(estimate(project).total,0);
});
test('actual perpendicular cabinet adjacent to blind side permits true hinge with no fixed-panel movement',()=>{
 let q={...newProject('custom'),kind:'kitchen',room:{w:4000,d:3500,h:2700}};for(const p of [{id:'blind',type:'blind-corner-base',x:0,z:0,w:1100,h:820,d:600,rotation:0,finish:'walnut'},{id:'side',type:'base',x:0,z:600,w:800,h:820,d:550,rotation:90,finish:'walnut'},{id:'base',type:'base',x:1100,z:0,w:800,h:820,d:600,rotation:0,finish:'walnut'}])q=applyEdit(q,{op:'add',piece:p});assert.deepEqual(validate(q),[]);assert.deepEqual(cabinetOperationClearance(q,'blind',{door:1}).warnings,[]);const a=geometry(q,null,.58),b=geometry(q,null,.58,{operations:{blind:{door:1}}});assert.notDeepEqual(a.filter(f=>f.id==='blind'&&f.part==='door-1'),b.filter(f=>f.id==='blind'&&f.part==='door-1'));assert.deepEqual(a.filter(f=>f.id!=='blind'||f.part!=='door-1'),b.filter(f=>f.id!=='blind'||f.part!=='door-1'));
});
