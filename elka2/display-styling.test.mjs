import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {displayStylingPlan,addDisplayStyling,architecturalContext} from './architectural-scene.mjs';
import {newProject,interiorPlan,bounds,estimate,bom,validate} from './model.mjs';
const eps=.0001;
let cases=0,objects=0;
const intersects=(a,b)=>Math.abs(a.lx-b.lx)<(a.w+b.w)/2-eps&&Math.abs(a.lz-b.lz)<(a.d+b.d)/2-eps&&a.localY<b.localY+b.h-eps&&b.localY<a.localY+a.h-eps;
for(const kind of ['living','dining','office','entryway'])for(const type of ['display','shelving'])for(const front of ['open','glass','hinged'])for(const rotation of [0,90,180,270]){
 const p={id:'cab',type,x:500,z:500,w:900,d:420,h:2300,rotation,finish:'walnut',interior:{front,shelves:4,drawers:0,hanging:'none',panelMm:18}},q={...newProject(kind),room:{w:6000,d:6000,h:2800},pieces:[p]};assert.deepEqual(validate(q),[]);
 const snapshot=JSON.stringify([q,estimate(q),bom(q)]),props=displayStylingPlan(q),plan=interiorPlan(p),left=plan.boxes.find(b=>b.part==='side-left'),right=plan.boxes.find(b=>b.part==='side-right'),back=plan.boxes.find(b=>b.part==='back'),frontZ=Math.min(p.d/2,...plan.boxes.filter(b=>b.material==='glass'||b.material==='front').map(b=>b.z-b.d/2));
 if(front==='hinged')assert.equal(props.length,0);else assert.ok(props.length>0&&props.length<=10);
 const scene=new THREE.Scene(),resources=[],metrics=addDisplayStyling(THREE,scene,props,resources);scene.updateMatrixWorld(true);
 assert.equal(metrics.objects,props.length);assert.equal(metrics.pieces,props.length?1:0);assert.equal(metrics.books+metrics.ceramics,props.length);
 const W=bounds(p).w,D=bounds(p).d,tx=p.x+W/2,tz=p.z+D/2,a=rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
 for(const [i,item] of props.entries()){
  assert.equal(item.id,p.id);assert.ok(item.part.startsWith('display-style-'));
  const s=plan.boxes.find(b=>b.part===item.shelfPart);assert.ok(s);assert.equal(item.localY,s.y+s.h/2);assert.equal(item.y,item.localY);assert.ok(item.localY+item.h<=item.ceilY-18+eps);
  assert.ok(item.lx-item.w/2>=Math.max(left.x+left.w/2+18,s.x-s.w/2+25)-eps&&item.lx+item.w/2<=Math.min(right.x-right.w/2-18,s.x+s.w/2-25)+eps);
  assert.ok(item.lz-item.d/2>=Math.max(back.z+back.d/2+18,s.z-s.d/2+25)-eps&&item.lz+item.d/2<=Math.min(frontZ-18,s.z+s.d/2-25)+eps);
  for(const other of props.slice(i+1))assert.ok(!intersects(item,other),'Distinct display props do not overlap');
  const meshes=scene.children.filter(m=>m.userData.displayStyling?.part===item.part);assert.ok(meshes.length);
  const actual=meshes.flatMap(m=>{const attr=m.geometry.attributes.position,vs=[];for(let i=0;i<attr.count;i++)vs.push(local(new THREE.Vector3().fromBufferAttribute(attr,i).applyMatrix4(m.matrixWorld).toArray().map(v=>v*1000)));return vs;});
  assert.ok(Math.abs(Math.min(...actual.map(v=>v[1]))-item.localY)<eps,'Actual mesh supported exactly on shelf');
  for(const [x,y,z] of actual){
   assert.ok(Math.abs(x-item.lx)<=item.w/2+eps&&Math.abs(z-item.lz)<=item.d/2+eps&&y>=item.localY-eps&&y<=item.localY+item.h+eps,'Actual mesh within declared styling box');
   for(const b of plan.boxes)assert.ok(!(Math.abs(x-b.x)<b.w/2-eps&&Math.abs(y-b.y)<b.h/2-eps&&Math.abs(z-b.z)<b.d/2-eps),'No actual prop vertex inside canonical cabinet panel '+b.part);
  }
 }
 for(const r of resources)r.dispose();
 assert.deepEqual(displayStylingPlan(q,{excludeIds:['cab']}),[]);
 assert.deepEqual(displayStylingPlan({...q,kind:'dressing'}),[]);assert.deepEqual(displayStylingPlan({...q,kind:'wardrobe'}),[]);
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snapshot);cases++;objects+=props.length;
}
const tiny={...newProject('living'),pieces:[{id:'tiny',type:'display',x:500,z:500,w:200,d:180,h:150,rotation:0,finish:'oak'}]};assert.deepEqual(validate(tiny),[]);assert.deepEqual(displayStylingPlan(tiny),[]);
const office={...newProject('office'),pieces:[{id:'book-shelf',type:'shelving',x:500,z:500,w:900,d:350,h:2200,rotation:0,finish:'walnut'},{id:'glass',type:'display',x:1800,z:500,w:900,d:420,h:2200,rotation:0,finish:'oak'}]};assert.deepEqual(validate(office),[]);
const context=architecturalContext(office);assert.ok(context.officeBooks.some(b=>b.id==='book-shelf'));assert.ok(context.displayProps.some(p=>p.id==='glass'));assert.ok(!context.displayProps.some(p=>p.id==='book-shelf'),'No duplicate legacy books in the same cabinet');
const withDrawer={...newProject('dining'),pieces:[{id:'d',type:'display',x:500,z:500,w:900,d:420,h:2300,rotation:0,finish:'walnut',interior:{front:'glass',shelves:3,drawers:2,hanging:'none',panelMm:18}}]};assert.deepEqual(validate(withDrawer),[]);const drawTop=Math.max(...interiorPlan(withDrawer.pieces[0]).boxes.filter(b=>/^drawer-/.test(b.part)).map(b=>b.y+b.h/2));assert.ok(displayStylingPlan(withDrawer).every(a=>a.localY>=drawTop));
const cap={...newProject('living'),room:{w:8000,d:7000,h:2800},pieces:Array.from({length:8},(_,i)=>({id:'cab-'+i,type:'display',x:500+(i%4)*1200,z:500+Math.floor(i/4)*2500,w:900,d:420,h:2300,rotation:0,finish:'oak'}))};assert.deepEqual(validate(cap),[]);const capped=displayStylingPlan(cap);assert.ok(capped.length<=32&&new Set(capped.map(p=>p.id)).size<=4);
console.log('PASS',cases,'actual world-rendered shelf props cases,',objects,'support/bounds/rotation/occlusion checks; tiny/opaque/dressing excluded, no duplicate office shelf staging, cap and exact model/quote/BOM');
