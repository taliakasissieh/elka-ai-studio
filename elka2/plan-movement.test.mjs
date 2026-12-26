import assert from 'node:assert/strict';
import {bounds,applyEdit,validate,estimate,bom} from './model.mjs';
import {proposePlanMove,proposeGroupMove} from './plan-movement.mjs';
const piece=(id,x,z,patch={})=>({id,type:'base',x,z,w:600,d:600,h:820,rotation:0,finish:'walnut',...patch});
const project=(pieces,features)=>({id:'move-test',name:'Plan move',kind:'kitchen',room:{w:4000,d:3000,h:2700,...(features?{features}: {})},pieces});
const off={gridMm:0,snapEdges:false};
let cases=0;
function run(p,id,x,z,opts={}){assert.deepEqual(validate(p),[]);const before=JSON.stringify([p,estimate(p),bom(p)]);const r=proposePlanMove(p,id,x,z,opts);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before,'No movement preview mutation');assert.equal(r.rawX,x);assert.equal(r.rawZ,z);assert.equal(typeof r.valid,'boolean');
 if(r.valid){assert.ok(Number.isInteger(r.x)&&Number.isInteger(r.z));assert.deepEqual(validate(r.nextProject),[]);assert.deepEqual(r.nextProject,applyEdit(p,{op:'update',id,patch:{x:r.x,z:r.z}}));const old=p.pieces.find(i=>i.id===id),next=r.nextProject.pieces.find(i=>i.id===id);assert.deepEqual({...next,x:old.x,z:old.z},old);assert.deepEqual(r.nextProject.pieces.filter(i=>i.id!==id),p.pieces.filter(i=>i.id!==id));assert.equal(r.changed,r.x!==old.x||r.z!==old.z);assert.equal(r.reason,null);}
 else{assert.equal(r.nextProject,null);assert.equal(r.changed,false);assert.ok(r.reason);}
 cases++;return r;
}
const one=project([piece('moving',500,500,{w:800,d:650,rotation:90,worktop:{material:'quartz',thicknessMm:30},interior:{front:'hinged',shelves:1,drawers:0,hanging:'none',panelMm:18}})]);
let r=run(one,'moving',1234.6,1455.4,{gridMm:10,snapEdges:false});assert.deepEqual([r.x,r.z],[1230,1460]);
r=run(one,'moving',1234.6,1455.4,off);assert.deepEqual([r.x,r.z],[1235,1455]);assert.equal(r.snapLabel,null);
r=run(one,'moving',500,500,off);assert.ok(r.valid&&!r.changed);
r=run(one,'moving',4000-650+20,1111);assert.ok(r.valid);assert.equal(r.x,3350);assert.equal(r.snap.x.edge,'east');assert.equal(bounds(r.nextProject.pieces[0]).w,650);
r=run(one,'moving',4000-650+36,1111);assert.equal(r.valid,false);assert.equal(r.x,3386);assert.match(r.reason,/room boundaries/);
r=run(one,'moving',-2,1100,{gridMm:10,snapEdges:false});assert.equal(r.valid,false);assert.equal(r.x,-2);
r=run(one,'moving',-18,-22);assert.ok(r.valid);assert.deepEqual([r.x,r.z],[0,0]);assert.equal(r.snap.x.edge,'west');assert.equal(r.snap.z.edge,'north');
r=run(one,'moving',4000-650-1,3000-800-1,{gridMm:100,snapEdges:true});assert.ok(r.valid);assert.deepEqual([r.x,r.z],[3350,2200]);
const uneven=project([piece('moving',500,500,{w:800,d:630,rotation:90})]);r=run(uneven,'moving',4000-630-1,3000-800-1,{gridMm:100,snapEdges:false});assert.equal(r.valid,false);assert.equal(r.x,3400);
const near=project([piece('moving',200,1700,{w:800,d:400}),piece('anchor',2200,1000,{w:600,d:600})]);
r=run(near,'moving',1382,1120);assert.ok(r.valid);assert.equal(r.x,1400);assert.equal(r.snap.x.type,'adjacent');assert.equal(r.snap.x.targetId,'anchor');
r=run(near,'moving',1382,1120,{gridMm:10,snapEdges:false});assert.equal(r.x,1380);assert.equal(r.snap.x,null);
r=run(near,'moving',1382,2300);assert.ok(r.valid);assert.equal(r.x,1380);assert.equal(r.snap.x,null,'No distant irrelevant alignment');
r=run(near,'moving',1700,1100,off);assert.equal(r.valid,false);assert.match(r.reason,/overlaps/);
r=run(near,'moving',1400,1100,off);assert.ok(r.valid,'Exact edge touch legal');
const fallback=project([piece('moving',200,1700,{w:400,d:400}),piece('anchor',1400,1000,{w:200,d:200}),piece('obstacle',1390,1200,{w:200,d:400})]);
r=run(fallback,'moving',997,1200,{gridMm:30,snapEdges:true,snapThresholdMm:35});assert.ok(r.valid);assert.equal(r.x,990);assert.equal(r.snap.x,null);assert.match(r.snapRejectedReason,/obstacle overlaps moving|moving overlaps obstacle/);
const levels=project([piece('moving',300,1700,{w:500,d:400}),piece('upper',800,500,{type:'wall',w:500,d:400,h:720,y:1450})]);
r=run(levels,'moving',805,520,{gridMm:0,snapEdges:true});assert.ok(r.valid);assert.deepEqual([r.x,r.z],[805,520]);assert.equal(r.snapLabel,null,'Different elevation must not snap or collide');
const sameLevel=project([piece('moving',300,1700,{type:'wall',w:500,d:400,h:720,y:1450}),piece('upper',800,500,{type:'wall',w:500,d:400,h:720,y:1450})]);
r=run(sameLevel,'moving',285,520,{gridMm:0,snapEdges:true});assert.ok(r.valid);assert.equal(r.x,300);assert.equal(r.snap.x.targetId,'upper');assert.equal(r.nextProject.pieces[0].y,1450);
const door={id:'door-n',type:'door',wall:'north',offsetMm:1000,widthMm:900,sillMm:0,heightMm:2100};
const measured=project([piece('moving',2500,1400)], [door]);
r=run(measured,'moving',1200,10);assert.equal(r.valid,false);assert.match(r.reason,/blocks measured door door-n/);
r=run(measured,'moving',1900,10);assert.ok(r.valid);assert.equal(r.z,0);assert.equal(r.snap.z.edge,'north');
r=run(measured,'moving',1200,900,off);assert.ok(r.valid,'Exact measured aperture reserve edge legal');
const window={id:'window-n',type:'window',wall:'north',offsetMm:1000,widthMm:900,sillMm:1050,heightMm:1100};
const below=project([piece('moving',2500,1400)], [window]);
r=run(below,'moving',1200,20);assert.ok(r.valid);assert.equal(r.z,0);
const above=project([piece('moving',2500,1400,{type:'wall',w:600,d:350,h:720,y:1450})],[window]);
r=run(above,'moving',1200,20);assert.equal(r.valid,false);assert.match(r.reason,/blocks measured window/);
for(const angle of [0,90,180,270]){const p=project([piece('moving',300,500,{w:800,d:350,rotation:angle})]),b=bounds(p.pieces[0]);r=run(p,'moving',4000-b.w+14,3000-b.d+8);assert.ok(r.valid);assert.deepEqual([r.x,r.z],[4000-b.w,3000-b.d]);assert.equal(r.nextProject.pieces[0].rotation,angle);}
assert.equal(proposePlanMove(one,'unknown',20,20).valid,false);
assert.equal(proposePlanMove(one,'moving',Infinity,10).valid,false);
assert.equal(proposePlanMove(one,'moving',10,10,{gridMm:-1}).valid,false);
assert.equal(proposePlanMove(null,'moving',10,10).valid,false);
console.log('PASS',cases,'validated movement previews incl cardinal footprints, exact mm/grid, wall/neighbor snap, optional blocked snap fallback, measured door/window, separate elevations, collision and unchanged inputs');


let groups=0;
function group(p,ids,dx,dz,valid,{reason,targets}={}){
 const before=JSON.stringify(p),canonical=validate(p).length===0,baseline=canonical?JSON.stringify([estimate(p),bom(p)]):null,r=proposeGroupMove(p,ids,dx,dz);
 assert.equal(JSON.stringify(p),before);if(canonical)assert.equal(JSON.stringify([estimate(p),bom(p)]),baseline);assert.equal(r.valid,valid);assert.equal(r.dx,dx);assert.equal(r.dz,dz);
 if(valid){
  assert.equal(r.reason,null);assert.equal(r.changed,dx!==0||dz!==0);assert.ok(r.nextProject&&r.nextProject!==p);assert.deepEqual(validate(r.nextProject),[]);
  assert.deepEqual(r.moves,ids.map(id=>{const old=p.pieces.find(q=>q.id===id);return{id,oldX:old.x,oldZ:old.z,x:old.x+dx,z:old.z+dz};}));
  if(targets)assert.deepEqual(r.moves.map(m=>[m.x,m.z]),targets);
  const moved=new Set(ids),expected={...p,pieces:p.pieces.map(q=>moved.has(q.id)?{...q,x:q.x+dx,z:q.z+dz}:q)};
  assert.deepEqual(r.nextProject,expected);assert.deepEqual(estimate(r.nextProject),estimate(p));
  const oldBom=bom(p);assert.deepEqual(bom(r.nextProject),{...oldBom,pieces:oldBom.pieces.map(row=>moved.has(row.id)?{...row,position:{...row.position,x:row.position.x+dx,z:row.position.z+dz}}:row)});
 }else{assert.equal(r.changed,false);assert.equal(r.nextProject,null);assert.ok(r.reason);if(reason)assert.match(r.reason,reason);if(targets)assert.deepEqual(r.moves.map(m=>[m.x,m.z]),targets);}
 groups++;return r;
}
// Each selected old position can be occupied by another selected member in
// the final state, including exact adjacency; sequential applyEdit rejects it.
const rigid=project([piece('a',200,500),piece('b',800,500),piece('stay',3000,2000)]);
assert.throws(()=>applyEdit(rigid,{op:'update',id:'a',patch:{x:800}}),/overlaps/);
group(rigid,['a','b'],600,0,true,{targets:[[800,500],[1400,500]]});
group(rigid,['b','a'],600,0,true,{targets:[[1400,500],[800,500]]});
group(rigid,['a','b'],0,0,true);
group(rigid,['a','b'],-200,-500,true,{targets:[[0,0],[600,0]]});
group(rigid,['a','b'],-201,-500,false,{reason:/room boundaries/,targets:[[-1,0],[599,0]]});
group(rigid,['a','b'],2200,1500,false,{reason:/overlaps/,targets:[[2400,2000],[3000,2000]]});
// Both actual rotated footprints translate identically and preserve elevation,
// worktops, interior and all other canonical fields.
for(const rotA of [0,90,180,270])for(const rotB of [0,90,180,270]){
 const p=project([piece('low',200,300,{rotation:rotA,w:800,d:350,worktop:{material:'quartz',thicknessMm:30},interior:{front:'hinged',shelves:1,drawers:0,hanging:'none',panelMm:18}}),piece('high',200,300,{type:'wall',rotation:rotB,w:900,d:300,h:720,y:1450}),piece('stay',3200,2000)]);
 group(p,['low','high'],137,219,true);
 group(p,['high','low'],-100,-200,true);
}
const doorGroup=project([piece('a',1200,1000),piece('b',2000,1000)],[door]);
group(doorGroup,['a','b'],0,-1000,false,{reason:/blocks measured door/,targets:[[1200,0],[2000,0]]});
group(doorGroup,['a','b'],0,-100,true,{targets:[[1200,900],[2000,900]]});
const windowGroup=project([piece('a',1200,1000,{type:'wall',w:600,d:350,h:720,y:1450}),piece('b',2000,1000,{type:'wall',w:600,d:350,h:720,y:1450})],[window]);
group(windowGroup,['a','b'],0,-1000,false,{reason:/blocks measured window/});
const belowWindow=project([piece('a',1200,1000),piece('b',2000,1000)],[window]);
group(belowWindow,['a','b'],0,-1000,true);
// Maximum allowed group; out-of-room maximum delta fails canonical validation.
const many={...project(Array.from({length:20},(_,i)=>piece('p-'+i,100+i*650,500))),room:{w:15000,d:3000,h:2700}};
group(many,many.pieces.map(p=>p.id),650,1,true);group(many,many.pieces.map(p=>p.id),20000,0,false,{reason:/room boundaries/});
for(const ids of [[],['a'],['a','a'],['a','missing'],Array(2),['a',null],null,'a,b',Array.from({length:21},(_,i)=>'p-'+i)])group(rigid,ids,0,0,false);
for(const delta of [-20001,20001,Infinity,NaN,1.5,'10',null]){group(rigid,['a','b'],delta,0,false);group(rigid,['a','b'],0,delta,false);}
const invalid=project([piece('a',-10,100),piece('b',800,100)]);group(invalid,['a','b'],100,0,false,{reason:/room boundaries/});
assert.equal(proposeGroupMove(null,['a','b'],0,0).valid,false);
console.log('PASS',groups,'simultaneous group translations: peer old spot, 2–20 group, rotations/elevation/details preserved, measured openings and canonical collision/room guards, input immutability and quote/BOM invariants');
