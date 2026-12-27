import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,partitionPlan,lightingPlan,bounds,estimate,bom,validate} from './model.mjs';
import {geometry,detailGeometry,wardrobeStylingPlan} from './render.mjs';
import {displayStylingPlan,architecturalContext} from './architectural-scene.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('actual split shelf and vertical partition boxes follow canonical model all rotations, no optional props invade divided bays',()=>{
 let parts=0;
 for(const type of ['shelving','wardrobe'])for(const rotation of [0,90,180,270])for(const center of [227,500,973]){
  const q=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type,x:1400,z:1400,w:1200,d:500,h:2200,rotation,finish:'oak',interior:{front:'open',shelves:4,drawers:0,hanging:'none',panelMm:18},lighting:'vertical-led'}});
  const r=applyEdit(q,{op:'update',id:'cab',patch:{partitionCenterMm:center}}),p=r.pieces[0];assert.deepEqual(validate(r),[]);const before=JSON.stringify([r,estimate(r),bom(r)]),ip=interiorPlan(p),pp=partitionPlan(p),g=geometry(r,null,.58,{styledFurniture:false}),split=ip.boxes.filter(b=>b.part==='partition-vertical'||/^shelf-\d+-(left|right)$/.test(b.part));assert.equal(split.length,9);assert.equal(pp.centerMm,center);assert.equal(pp.leftClearMm+pp.rightClearMm+18,p.w-36);
  const b=bounds(p),a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),tx=b.x+b.w/2,tz=b.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
  for(const box of split){const f=g.filter(f=>f.id==='cab'&&f.part===box.part);assert.equal(f.length,6);assert.equal(f.filter(f=>f.edge).length,1);assert.ok(f.every(f=>f.grip===0));const v=f.flatMap(f=>f.vs).map(local);for(const [i,axis,dim] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){near(Math.min(...v.map(v=>v[i])),box[axis]-box[dim]/2);near(Math.max(...v.map(v=>v[i])),box[axis]+box[dim]/2);}parts++;}
  assert.deepEqual(detailGeometry(r,{focusId:'cab'}).faces,g.filter(f=>f.id==='cab'));
  assert.ok(g.filter(f=>f.id==='cab'&&f.material===16).length===lightingPlan(p).segments.length);
  assert.deepEqual(wardrobeStylingPlan(p),{garments:[],stacks:[]});
  const dress={...r,kind:'dressing'};assert.ok(!geometry(dress,null,.58,{styledFurniture:true}).some(f=>f.part?.startsWith('wardrobe-style-')));
  for(const kind of ['living','dining','office','entryway']){const scene={...r,kind};assert.equal(displayStylingPlan(scene).length,0);assert.ok(!(architecturalContext(scene).officeBooks??[]).some(v=>v.id==='cab'));}
  assert.deepEqual(g.filter(f=>f.id!=='cab'),geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id!=='cab'));assert.equal(JSON.stringify([r,estimate(r),bom(r)]),before);
 }
 assert.equal(parts,216);console.log('Actual canonical split cabinet part meshes checked',parts);
});
