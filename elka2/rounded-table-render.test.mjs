import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {geometry,detailGeometry} from './render.mjs';
import {tableStylingPlan,addTableStyling,architecturalContext} from './architectural-scene.mjs';
import {tableProfilePlan,bounds,estimate,bom,validate,applyEdit} from './model.mjs';
import {planOptions} from './planner.mjs';
const near=(a,b)=>Math.abs(a-b)<1e-5,sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const local=(p,v)=>{const b=bounds(p),a=p.rotation*Math.PI/180,x=v[0]-b.x-b.w/2,z=v[2]-b.z-b.d/2;return[x*Math.cos(a)-z*Math.sin(a),v[1],x*Math.sin(a)+z*Math.cos(a)]};
const insideTri=(x,z,a,b,c)=>{const u=sub(b,a),v=sub(c,a),det=u[0]*v[2]-u[2]*v[0];if(Math.abs(det)<1e-8)return false;const s=((x-a[0])*v[2]-(z-a[2])*v[0])/det,t=(u[0]*(z-a[2])-u[2]*(x-a[0]))/det;return s>=-1e-6&&t>=-1e-6&&s+t<=1+1e-6;};
const onPlane=(faces,y,x,z)=>faces.some(f=>f.vs.every(v=>near(v[1],y))&&([[0,1,2],[0,2,3]].some(indices=>insideTri(x,z,...indices.map(i=>f.vs[i])))));
let cases=0,props=0;
for(const type of ['dining-table','coffee-table'])for(const [w,d,h] of [[200,180,150],[3500,180,150],[200,2500,150],[3500,2500,3000],[2000,1000,750],[1400,650,380]])for(const rotation of [0,90,180,270])for(const finish of ['oak','walnut','charcoal']){
 const p={id:'table',type,x:150,z:250,w,d,h,rotation,finish},project={id:'table-profile',name:'Table profile',kind:'custom',room:{w:6000,d:6000,h:3500},pieces:[p]},old=JSON.stringify([project,estimate(project),bom(project)]),rounded=applyEdit(project,{op:'update',id:p.id,patch:{tableProfile:'rounded'}}),piece=rounded.pieces[0],q=tableProfilePlan(piece),snapshot=JSON.stringify([rounded,estimate(rounded),bom(rounded)]),b=bounds(piece);
 const base=geometry(project,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id),g=geometry(rounded,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id),top=g.filter(f=>f.part===type+'-top').map(f=>({...f,vs:f.vs.map(v=>local(piece,v))}));
 assert.deepEqual([...new Set(base.map(f=>f.part))].sort(),[...new Set(g.map(f=>f.part))].sort());assert.deepEqual(geometry(rounded,null,.58,{styledFurniture:true}).filter(f=>f.id===p.id),g);assert.deepEqual(detailGeometry(rounded,{focusId:p.id}).faces,g);
 assert.ok(top.length>200&&q.radiusMm>0);assert.deepEqual(validate(rounded),[]);assert.equal(estimate(rounded).total,estimate(project).total);assert.ok(estimate(rounded).unquotedTableProfiles?.length===1);assert.equal(bom(rounded).panels.length,bom(project).panels.length);
 const vs=g.flatMap(f=>f.vs);for(const [axis,min,max] of [[0,b.x,b.x+b.w],[1,0,h],[2,b.z,b.z+b.d]]){assert.ok(near(Math.min(...vs.map(v=>v[axis])),min));assert.ok(near(Math.max(...vs.map(v=>v[axis])),max));}
 for(const f of g){assert.ok(near(Math.hypot(...f.n),1));for(const n of f.vn||[])assert.ok(near(Math.hypot(...n),1));assert.ok(Math.hypot(...cross(sub(f.vs[1],f.vs[0]),sub(f.vs[2],f.vs[0])))>1e-9);assert.equal(f.material,finish==='charcoal'?0:1);}
 const bottom=h-q.topThicknessMm;assert.ok(near(Math.min(...top.flatMap(f=>f.vs.map(v=>v[1]))),bottom));assert.ok(near(Math.max(...top.flatMap(f=>f.vs.map(v=>v[1]))),h));
 assert.ok(!onPlane(top,h,w/2-1,d/2-1),'cut corner absent');assert.ok(onPlane(top,h,0,0),'center support');
 // Every actual leg/apron top vertex contacts the real triangulated bottom
 // plane of the rounded tabletop, not an imaginary rectangular corner.
 for(const f of g.filter(f=>f.part!==type+'-top'))for(const v of f.vs){const [x,y,z]=local(piece,v);if(near(y,bottom))assert.ok(onPlane(top,bottom,x,z),type+' '+[w,d,h,rotation,finish]+' '+f.part+' '+[x,z]);}
 assert.deepEqual(applyEdit(rounded,{op:'update',id:p.id,patch:{tableProfile:'rectangular'}}),project);assert.equal(JSON.stringify([project,estimate(project),bom(project)]),old);assert.equal(JSON.stringify([rounded,estimate(rounded),bom(rounded)]),snapshot);cases++;
}
function checkStyling(p){
 const plan=tableStylingPlan(p),scene=new THREE.Scene(),resources=[];addTableStyling(THREE,scene,plan.props,resources);scene.updateMatrixWorld(true);
 for(const item of plan.props){
  const table=p.pieces.find(t=>t.id===item.tableId),top=geometry(p,null,.58).filter(f=>f.id===table.id&&f.part===table.type+'-top').map(f=>({...f,vs:f.vs.map(v=>local(table,v))}));
  for(const mesh of scene.children.filter(m=>m.userData.tableStyling?.tableId===item.tableId&&m.userData.tableStyling?.part===item.part)){
   const a=mesh.geometry.attributes.position;for(let i=0;i<a.count;i++){const v=new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld).toArray().map(v=>v*1000),[x,,z]=local(table,v);assert.ok(onPlane(top,table.h,x,z),item.kind+' projects over actual rounded top');}
  }props++;
 }
 for(const r of resources)r.dispose?.();
 return plan;
}
for(const rotation of [0,90,180,270])for(const [kind,type,w,d] of [['dining','dining-table',1200,800],['living','coffee-table',1200,650]]){
 const c=Math.cos(rotation*Math.PI/180),s=Math.sin(rotation*Math.PI/180),world=(x,z)=>[3000+x*c+z*s,3000-x*s+z*c],table={id:'table',type,x:3000-(rotation%180?d:w)/2,z:3000-(rotation%180?w:d)/2,w,d,h:kind==='dining'?750:380,rotation,finish:'oak'},pieces=[table];
 if(kind==='dining')for(const [i,x] of [400,-200].entries()){const [X,Z]=world(x,-d/2-275);pieces.push({id:'chair-'+i,type:'chair',x:Math.round(X-(rotation%180?550:500)/2),z:Math.round(Z-(rotation%180?500:550)/2),w:500,d:550,h:840,rotation,finish:'sand'});}
 const base={id:'table-style',name:'Table style',kind,room:{w:6000,d:6000,h:2700},pieces},q=applyEdit(base,{op:'update',id:'table',patch:{tableProfile:'rounded'}}),p=checkStyling(q);
 if(kind==='dining'){assert.equal(tableStylingPlan(base).settings.length,2);assert.equal(p.settings.length,1);assert.equal(p.settings[0].chairId,'chair-1');}else assert.equal(p.coffee.length,1);
 const legacy=architecturalContext(q).accessory;if(legacy)assert.equal(legacy.id,'table');
}
const formal=planOptions({kind:'dining',style:'luxury',w:4500,d:4500,h:2700,budget:10000}).find(o=>o.id==='service').project,id=formal.pieces.find(p=>p.type==='dining-table').id,rounded=applyEdit(formal,{op:'update',id,patch:{tableProfile:'rounded'}});assert.equal(checkStyling(rounded).settings.length,6);
console.log('PASS',cases,'actual rounded tabletop meshes, unchanged dimensions, exact support contacts, quote/BOM flags;',props,'actual staged props contained in real rounded top projection; corner setting safely omitted');
