import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,backThicknessFor,interiorPlan,lightingPlan,estimate,bom,bounds,validate} from './model.mjs';
import {geometry,detailGeometry,wardrobeStylingPlan} from './render.mjs';
import {displayStylingPlan,architecturalContext} from './architectural-scene.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('actual 18mm cabinet back remains flush, reduces only canonical interior depth, open drawers and optional props use actual units',()=>{
 let parts=0;
 const fixtures=[
  {type:'drawer',w:800,h:820,d:600},
  {type:'wardrobe',w:1200,h:2400,d:650,interior:{front:'glass',shelves:2,drawers:1,hanging:'short',panelMm:18}},
  {type:'shelving',w:1200,h:2200,d:500,interior:{front:'open',shelves:4,drawers:0,hanging:'none',panelMm:18},partitionCenterMm:500,lighting:'vertical-led'},
  {type:'shelving',w:1200,h:2200,d:500,interior:{front:'open',shelves:4,drawers:0,hanging:'none',panelMm:18}},
  {type:'display',w:1200,h:2200,d:500,interior:{front:'glass',shelves:4,drawers:0,hanging:'none',panelMm:18}}];
 for(const rotation of [0,90,180,270])for(const fixture of fixtures){
  const q=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',x:1200,z:1200,finish:'oak',rotation,...fixture}}),r=applyEdit(q,{op:'update',id:'cab',patch:{backThicknessMm:18}}),p=r.pieces[0],ip=interiorPlan(p),original=interiorPlan(q.pieces[0]);assert.deepEqual(validate(r),[]);assert.equal(backThicknessFor(p),18);assert.equal(backThicknessFor(q.pieces[0]),8);const snap=JSON.stringify([r,estimate(r),bom(r)]);assert.equal(estimate(r).total,estimate(q).total);
  const box=bounds(p),theta=rotation*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),tx=box.x+box.w/2,tz=box.z+box.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
  const backed=ip.boxes.find(b=>b.part==='back');near(backed.z-backed.d/2,-p.d/2);near(backed.d,18);
  for(const amount of [0,1]){const operations={cab:{drawer:amount,door:0}},mesh=geometry(r,null,.58,{operations,styledFurniture:false}),op=cabinetOperationPlan(p,operations.cab);
   for(const b of ip.boxes){const f=mesh.filter(f=>f.id==='cab'&&f.part===b.part),vs=f.flatMap(f=>f.vs).map(local),dz=op.transforms[b.part]?.dz??0;assert.equal(f.length,b.material==='drawer'&&amount?30:6);for(const [i,key,dim] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){const center=b[key]+(i===2?dz:0);near(Math.min(...vs.map(v=>v[i])),center-b[dim]/2);near(Math.max(...vs.map(v=>v[i])),center+b[dim]/2);}parts++;}
   assert.deepEqual(detailGeometry(r,{focusId:'cab',operations}).faces,mesh.filter(f=>f.id==='cab'));
  }
  for(const b of ip.boxes.filter(b=>/^shelf-|^partition-vertical$|^drawer-\d+$/.test(b.part))){const old=original.boxes.find(a=>a.part===b.part);near(b.d,old.d-10);near(b.z,old.z+5);}
  for(const rail of ip.rails){const old=original.rails.find(a=>a.part===rail.part);near(rail.z,old.z+5);}
  const props=wardrobeStylingPlan(p);for(const st of props.stacks){const support=ip.boxes.find(b=>b.part===st.shelfPart);assert.ok(st.z-st.d/2>=backed.z+backed.d/2&&st.z+st.d/2<=support.z+support.d/2&&st.z-st.d/2>=support.z-support.d/2);}
  for(const item of displayStylingPlan({...r,kind:'living'})){const support=ip.boxes.find(b=>b.part===item.shelfPart);assert.ok(item.lz-item.d/2>=backed.z+backed.d/2&&item.lz+item.d/2<=support.z+support.d/2);}
  for(const a of architecturalContext({...r,kind:'office'}).officeBooks){const [x,y,z]=local([a.x,a.y,a.z]),support=ip.boxes.find(b=>/^shelf-/.test(b.part)&&Math.abs(b.y+b.h/2-y)<1e-6);assert.ok(support);const halfWidth=a.kind==='vertical'?85:105,halfDepth=a.kind==='vertical'?80:72.5;assert.ok(x-halfWidth>=support.x-support.w/2&&x+halfWidth<=support.x+support.w/2&&z-halfDepth>=support.z-support.d/2&&z+halfDepth<=support.z+support.d/2);}
  assert.equal(JSON.stringify([r,estimate(r),bom(r)]),snap);assert.deepEqual(applyEdit(r,{op:'update',id:'cab',patch:{backThicknessMm:8}}),q);
 }
 assert.ok(parts>400);console.log('Actual back board and interior envelopes checked',parts);
});
