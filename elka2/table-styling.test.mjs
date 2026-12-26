import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {tableStylingPlan,addTableStyling,architecturalContext} from './architectural-scene.mjs';
import {newProject,estimate,bom,validate,bounds,applyEdit} from './model.mjs';
const E=.00015,fp=p=>p.rotation%180?{w:p.d,d:p.w}:{w:p.w,d:p.d};
const circular=p=>['plate','glass','center-bowl','coffee-vase'].includes(p.kind);
const overlap=(a,b)=>{if(!(a.y<b.y+b.h-E&&b.y<a.y+a.h-E))return false;
 const A=fp(a),B=fp(b),dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z);
 if(circular(a)&&circular(b))return Math.hypot(dx,dz)<(A.w+B.w)/2-E;
 if(circular(a))return Math.hypot(Math.max(0,dx-B.w/2),Math.max(0,dz-B.d/2))<A.w/2-E;
 if(circular(b))return Math.hypot(Math.max(0,dx-A.w/2),Math.max(0,dz-A.d/2))<B.w/2-E;
 return dx<(A.w+B.w)/2-E&&dz<(A.d+B.d)/2-E;
};
function fixture(rotation,w,d,seats){
 const angle=rotation*Math.PI/180,ca=Math.cos(angle),sa=Math.sin(angle),cx=3000,cz=3000,world=(x,z)=>[Math.round(cx+x*ca+z*sa),Math.round(cz-x*sa+z*ca)],table={id:'table',type:'dining-table',x:cx-(rotation%180?d:w)/2,z:cz-(rotation%180?w:d)/2,w,d,h:750,rotation,finish:'walnut'},chairs=[];
 const add=(x,z,rel)=>{const [X,Z]=world(x,z),rot=(rotation+rel)%360;chairs.push({id:'chair-'+chairs.length,type:'chair',x:X-(rot%180?550:500)/2,z:Z-(rot%180?500:550)/2,w:500,d:550,h:840,rotation:rot,finish:'sand'});};
 for(const x of [-w/4,w/4]){add(x,-d/2-275,0);add(x,d/2+275,180);}
 if(seats===6){add(-w/2-275,0,90);add(w/2+275,0,270);}
 return {...newProject('dining'),room:{w:6000,d:6000,h:2700},pieces:[table,...chairs]};
}
let cases=0,objects=0;
function verify(q,expectedSettings,expectedCoffee=0){
 assert.deepEqual(validate(q),[]);const before=JSON.stringify([q,estimate(q),bom(q)]),plan=tableStylingPlan(q);assert.equal(plan.settings.length,expectedSettings);assert.equal(plan.coffee.length,expectedCoffee);
 assert.deepEqual(plan,tableStylingPlan(q));assert.equal(new Set(plan.settings.map(s=>s.chairId)).size,plan.settings.length);
 const scene=new THREE.Scene(),resources=[],metrics=addTableStyling(THREE,scene,plan.props,resources);scene.updateMatrixWorld(true);
 assert.equal(metrics.settings,expectedSettings);assert.equal(metrics.coffeeTables,expectedCoffee);assert.equal(metrics.objects,plan.props.length);
 for(const s of plan.settings){const chair=q.pieces.find(p=>p.id===s.chairId);assert.equal(chair.type,'chair');assert.equal(chair.rotation,s.rotation);}
 for(const [i,p] of plan.props.entries()){
  const t=q.pieces.find(x=>x.id===p.tableId),tbox=bounds(t),cx=tbox.x+tbox.w/2,cz=tbox.z+tbox.d/2,ta=t.rotation*Math.PI/180,tc=Math.cos(ta),ts=Math.sin(ta),a=p.rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),meshes=scene.children.filter(m=>m.userData.tableStyling?.tableId===p.tableId&&m.userData.tableStyling?.part===p.part);assert.ok(meshes.length,p.part);
  const actual=meshes.flatMap(m=>{const attr=m.geometry.attributes.position,vs=[];for(let i=0;i<attr.count;i++)vs.push(new THREE.Vector3().fromBufferAttribute(attr,i).applyMatrix4(m.matrixWorld).toArray().map(v=>v*1000));return vs;});
  assert.ok(Math.abs(Math.min(...actual.map(v=>v[1]))-p.y)<E,'actual base at planned support '+p.part);
  const parent=p.support==='table'?null:plan.props.find(a=>a.tableId===p.tableId&&a.part===p.support);if(parent){assert.ok(Math.abs(p.y-(parent.y+(parent.kind==='tray'?6:parent.h)))<E,'mat or tray support exact');}else assert.equal(p.y,t.h,'actual table top');
  for(const [x,y,z] of actual){
   const lx=(x-p.x)*ca-(z-p.z)*sa,lz=(x-p.x)*sa+(z-p.z)*ca,tlx=(x-cx)*tc-(z-cz)*ts,tlz=(x-cx)*ts+(z-cz)*tc;
   assert.ok(Math.abs(lx)<=p.w/2+E&&Math.abs(lz)<=p.d/2+E&&y>=p.y-E&&y<=p.y+p.h+E,'actual prop mesh in declared bounds '+p.part);
   assert.ok(Math.abs(tlx)<=t.w/2-30+E&&Math.abs(tlz)<=t.d/2-30+E,'actual top flat support inset '+p.part);assert.ok(y>=t.h-E);
  }
  for(const other of plan.props.slice(i+1)){
   if(other.tableId!==p.tableId)continue;
   if(p.kind==='tray'&&other.support===p.part){
    // Intended tray support overlap in declared AABB is not a collision:
    // check actual floor and four rim mesh bounds against child actual mesh.
    const child=scene.children.filter(m=>m.userData.tableStyling?.part===other.part);
    for(const a of meshes)for(const b of child){const A=new THREE.Box3().setFromObject(a),B=new THREE.Box3().setFromObject(b),o=[Math.min(A.max.x,B.max.x)-Math.max(A.min.x,B.min.x),Math.min(A.max.y,B.max.y)-Math.max(A.min.y,B.min.y),Math.min(A.max.z,B.max.z)-Math.max(A.min.z,B.min.z)];assert.ok(o.some(v=>v<=E/1000),'actual tray rim/floor does not penetrate child');}
   }else assert.ok(!overlap(p,other),'props only contact support surfaces, no inappropriate volume overlap');
  }
 }
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),before);for(const r of resources)r.dispose();cases++;objects+=metrics.objects;return plan;
}
for(const rotation of [0,90,180,270])for(const [w,d] of [[2000,1000],[2200,1100]])for(const n of [4,6]){
 const q=fixture(rotation,w,d,n),plan=verify(q,n);assert.equal(plan.props.length,n*5+1);
 const flipped=applyEdit(q,{op:'update',id:'chair-0',patch:{rotation:(q.pieces[1].rotation+180)%360}});verify(flipped,n-1);
}
for(const rotation of [0,90,180,270]){
 const q={...newProject('living'),room:{w:6000,d:6000,h:2700},pieces:[{id:'coffee',type:'coffee-table',x:1500,z:1500,w:1400,d:650,h:380,rotation,finish:'oak'}]};const plan=verify(q,0,1);assert.equal(plan.props.length,3);assert.equal(architecturalContext(q).accessory.id,'coffee');
}
const q=fixture(0,2200,1100,4);const distant=applyEdit(q,{op:'update',id:'chair-0',patch:{z:q.pieces[1].z-420}});verify(distant,3);
const occupied=applyEdit(q,{op:'add',piece:{id:'overhead',type:'wall',x:2300,z:2450,w:350,d:300,h:300,y:800,rotation:0,finish:'oak'}});verify(occupied,3);
const left=fixture(0,2200,1100,6),right=fixture(0,2200,1100,6),combined={...left,room:{w:12000,d:6000,h:2700},pieces:[...left.pieces,...right.pieces.map(p=>({...p,id:'right-'+p.id,x:p.x+6000}))]};const capped=verify(combined,8);assert.ok(capped.props.length<=42);
const tiny={...newProject('living'),room:{w:6000,d:6000,h:2700},pieces:[{id:'tiny',type:'coffee-table',x:100,z:100,w:600,d:300,h:380,rotation:0,finish:'oak'}]};verify(tiny,0,0);
const tall={...newProject('living'),room:{w:6000,d:6000,h:1800},pieces:[{id:'tall-table',type:'coffee-table',x:1500,z:1500,w:1400,d:650,h:1750,rotation:0,finish:'oak'}]};verify(tall,0,0);assert.equal(architecturalContext(tall).accessory,null,'Generic fallback also clears actual measured ceiling');
assert.deepEqual(tableStylingPlan({...q,kind:'bedroom'}),{settings:[],coffee:[],props:[]});
console.log('PASS',cases,'actual tabletop mesh cases,',objects,'objects with exact support, rotations, face alignment, small/occupied skips, no model mutation');
