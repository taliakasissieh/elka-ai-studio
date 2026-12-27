import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,plinthPlan,worktopPlan,estimate,bom,bounds,validate} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('canonical recessed plinth actual mesh and operation, four rotations and every height',()=>{
 let checked=0;
 for(const type of ['base','drawer'])for(const rotation of [0,90,180,270])for(const h of [60,80,100,120]){
 const q=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type,w:800,h:820,d:600,x:1200,z:1200,finish:'oak',rotation}}),r=applyEdit(q,{op:'update',id:'cab',patch:{plinthHeightMm:h}}),p=r.pieces[0],ip=interiorPlan(p),old=interiorPlan(q.pieces[0]),pp=plinthPlan(p);assert.deepEqual(validate(r),[]);assert.equal(pp.heightMm,h);assert.deepEqual(worktopPlan(p),worktopPlan(q.pieces[0]));const snap=JSON.stringify([r,estimate(r),bom(r)]);
 const b=bounds(p),theta=rotation*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),tx=b.x+b.w/2,tz=b.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
 for(const amount of [0,1]){const operations={cab:{door:amount,drawer:amount}},mesh=geometry(r,null,.58,{operations,styledFurniture:false}),op=cabinetOperationPlan(p,operations.cab);
 for(const b of ip.boxes){const f=mesh.filter(f=>f.id==='cab'&&f.part===b.part),vs=f.flatMap(f=>f.vs).map(local),t=op.transforms[b.part];assert.equal(f.length,b.material==='drawer'&&amount?30:6);
 const expected=[];for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){let x=b.x+sx*b.w/2,y=b.y+sy*b.h/2,z=b.z+sz*b.d/2;if(t?.kind==='translate')z+=t.dz;if(t?.kind==='rotate'){const dx=x-t.pivotX,dz=z-t.pivotZ,a=t.angleRadians;x=t.pivotX+dx*Math.cos(a)+dz*Math.sin(a);z=t.pivotZ-dx*Math.sin(a)+dz*Math.cos(a);}expected.push([x,y,z]);}
 for(const i of [0,1,2]){near(Math.min(...vs.map(v=>v[i])),Math.min(...expected.map(v=>v[i])));near(Math.max(...vs.map(v=>v[i])),Math.max(...expected.map(v=>v[i])));}checked++;}
 assert.deepEqual(detailGeometry(r,{focusId:'cab',operations}).faces,mesh.filter(f=>f.id==='cab'));
 const plinths=ip.boxes.filter(b=>b.part.startsWith('plinth-'));assert.equal(plinths.length,4);for(const p of plinths){near(p.y-p.h/2,0);near(p.y+p.h/2,h);}near(plinths.find(b=>b.part==='plinth-front').z+9,p.d/2-70);
 }
 assert.equal(JSON.stringify([r,estimate(r),bom(r)]),snap);assert.deepEqual(applyEdit(r,{op:'update',id:'cab',patch:{plinthHeightMm:0}}),q);
 }
 console.log('Actual plinth and cabinet boxes checked',checked);assert.ok(checked>600);
});
