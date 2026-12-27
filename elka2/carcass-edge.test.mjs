import {claddingFixturePosition} from './cladding-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,estimate,bom,validate,INTERIOR_TYPES} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {planOptions} from './planner.mjs';
const isEdge=part=>/^(side-left|side-right|top|bottom|shelf-\d+)$/.test(part||'');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
test('canonical carcass/shelf fronts receive exact surface edges, no grip or geometry change, all rotations',()=>{
 for(const type of INTERIOR_TYPES)for(const rotation of [0,90,180,270]){
  const room=newProject('custom'),p=applyEdit(room,{op:'add',piece:{id:'cab',type,...(type==='floating-media'?claddingFixturePosition(room.room,rotation,1000,450):{x:1000,z:1000}),rotation}}),piece=p.pieces[0],ip=interiorPlan(piece);
  const snap=JSON.stringify(p),q=estimate(p),m=bom(p);assert.deepEqual(validate(p),[]);
  const all=geometry(p,null,.58,{styledFurniture:false}),detail=detailGeometry(p,{focusId:'cab'}),styled=geometry(p,null,.58,{styledFurniture:true});
  const ca=Math.cos(rotation*Math.PI/180),sa=Math.sin(rotation*Math.PI/180),tx=piece.x+(rotation%180?piece.d:piece.w)/2,tz=piece.z+(rotation%180?piece.w:piece.d)/2,Y=piece.y??(type==='wall'?1450:0);
  for(const b of ip.boxes.filter(b=>isEdge(b.part))){
   const faces=all.filter(f=>f.id==='cab'&&f.part===b.part);assert.equal(faces.length,6);
   const cue=faces.filter(f=>f.edge);assert.equal(cue.length,1);assert.equal(cue[0].grip,0);near(cue[0].n[0],sa);near(cue[0].n[1],0);near(cue[0].n[2],ca);
   assert.deepEqual(cue[0].edge,[[0,0,b.w,b.h],[b.w,0,b.w,b.h],[b.w,b.h,b.w,b.h],[0,b.h,b.w,b.h]]);
   const local=faces.flatMap(f=>f.vs).map(([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y-Y,(x-tx)*sa+(z-tz)*ca]);
   for(const [i,k,dim] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){near(Math.min(...local.map(v=>v[i])),b[k]-b[dim]/2);near(Math.max(...local.map(v=>v[i])),b[k]+b[dim]/2);}
   assert.deepEqual(detail.faces.filter(f=>f.part===b.part),faces);assert.deepEqual(styled.filter(f=>f.id==='cab'&&f.part===b.part),faces);
  }
  assert.equal(JSON.stringify(p),snap);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),m);assert.equal(m.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.equal(m.nativeImportVerified,false);
 }
});
test('representative rich room edge counts follow actual model panels, excluding unverified fallback island',()=>{
 for(const [kind,w,d,h,style,expected] of [['kitchen',5000,4000,2700,'luxury',69],['living',5000,4200,2700,'luxury',16],['dressing',4000,3300,2800,'warm',20]]){
  const o=planOptions({kind,w,d,h,style})[0],p=o.project,g=geometry(p,null,.58,{styledFurniture:false}),snap=JSON.stringify(p),q=estimate(p),m=bom(p);
  const canonical=p.pieces.flatMap(c=>(interiorPlan(c)?.boxes||[]).filter(b=>isEdge(b.part)).map(b=>[c.id,b.part]));
  assert.equal(canonical.length,expected);assert.equal(g.filter(f=>f.edge&&isEdge(f.part)&&canonical.some(([id,part])=>f.id===id&&f.part===part)).length,expected);
  const island=p.pieces.find(c=>c.type==='island');if(island)assert.equal(g.filter(f=>f.id===island.id).length,126);
  assert.equal(JSON.stringify(p),snap);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),m);
 }
});
