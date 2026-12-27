import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {sectionalPlan,bounds,applyEdit,estimate,bom,validate} from './model.mjs';
const near=(a,b)=>Math.abs(a-b)<1e-6,eq=(a,b)=>assert.ok(a.length===b.length&&a.every((v,i)=>near(v,b[i])),JSON.stringify([a,b]));
const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
let cases=0,faces=0;
for(const [w,d,h] of [[200,180,150],[2900,1750,850],[3200,1850,920],[3500,2500,3000],[3500,180,150],[200,2500,150]])for(const rotation of [0,90,180,270])for(const finish of ['sand','walnut','charcoal']){
 const p={id:'sectional',type:'sectional',x:200,z:300,w,d,h,rotation,finish},project={id:'hand-test',name:'Sectional hands',kind:'living',room:{w:6500,d:6500,h:3500},pieces:[p]},initial=JSON.stringify([project,estimate(project),bom(project)]),left=applyEdit(project,{op:'update',id:p.id,patch:{sectionalHand:'left'}}),right=applyEdit(project,{op:'update',id:p.id,patch:{sectionalHand:'right'}}),beforeRight=JSON.stringify([right,estimate(right),bom(right)]);
 assert.deepEqual(validate(project),[]);assert.deepEqual(validate(right),[]);assert.deepEqual(left,project);assert.deepEqual(applyEdit(right,{op:'update',id:p.id,patch:{sectionalHand:'left'}}),project);assert.equal(estimate(right).total,estimate(project).total);
 const b=bounds(p),cx=b.x+b.w/2,cz=b.z+b.d/2,theta=rotation*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),local=([x,y,z])=>{const dx=x-cx,dz=z-cz;return[dx*ca-dz*sa,y,dx*sa+dz*ca];},ln=([x,y,z])=>[x*ca-z*sa,y,x*sa+z*ca],mirror=v=>[-v[0],v[1],v[2]],take=q=>geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id);
 const L=take(project),R=take(right);assert.deepEqual(take(left),L);assert.deepEqual(geometry(right,null,.58,{styledFurniture:true}).filter(f=>f.id===p.id),R);assert.deepEqual(detailGeometry(right,{focusId:p.id}).faces,R);assert.equal(L.length,R.length);assert.ok(L.length>1000);
 for(let i=0;i<L.length;i++){
  const a=L[i],r=R[i],triangle=a.vs.length===4&&a.vs[2].every((v,k)=>v===a.vs[3][k]),order=triangle?[0,2,1,1]:[0,3,2,1];
  assert.equal(r.part,a.part);assert.equal(r.id,a.id);assert.equal(r.material,a.material);assert.deepEqual(r.c,a.c);
  for(let j=0;j<4;j++){eq(local(r.vs[j]),mirror(local(a.vs[order[j]])));if(a.vn)eq(ln(r.vn[j]),mirror(ln(a.vn[order[j]])));const [x,y,z]=r.vs[j];assert.ok(x>=b.x-1e-6&&x<=b.x+b.w+1e-6&&z>=b.z-1e-6&&z<=b.z+b.d+1e-6&&y>=-1e-6&&y<=h+1e-6);}
  eq(ln(r.n),mirror(ln(a.n)));assert.ok(near(Math.hypot(...r.n),1));for(const n of r.vn||[])assert.ok(near(Math.hypot(...n),1));
  const v=a.vs.map(local),q=r.vs.map(local),oldW=cross(sub(v[1],v[0]),sub(v[2],v[0])),newW=cross(sub(q[1],q[0]),sub(q[2],q[0]));assert.ok(dot(oldW,ln(a.n))*dot(newW,ln(r.n))>=-1e-5,'Normal/winding orientation preserved');assert.ok(near(Math.hypot(...oldW),Math.hypot(...newW))||!triangle);faces++;
 }
 const q=sectionalPlan(right.pieces[0]),l=sectionalPlan(p);assert.equal(q.hand,'right');assert.equal(l.hand,'left');
 for(const [part,member] of [['sectional-base-chaise',q.baseChaise],['sectional-base-sofa',q.baseSofa]]){
  const v=R.filter(f=>f.part===part).flatMap(f=>f.vs.map(local));for(const [axis,center,dim] of [[0,member.x,member.w],[1,member.y,member.h],[2,member.z,member.d]]){assert.ok(near(Math.min(...v.map(p=>p[axis])),center-dim/2));assert.ok(near(Math.max(...v.map(p=>p[axis])),center+dim/2));}
 }
 // Occupied chaise extends only into positive local X at the forward tip;
 // untouched side remains short. Actual base/seat/leg faces show the hand.
 const forward=R.filter(f=>/^sectional-(base|seat|leg)/.test(f.part)).flatMap(f=>f.vs.map(local)).filter(v=>v[2]>d*.35);assert.ok(forward.length>0&&forward.every(v=>v[0]>=w/2-q.chaiseW-1e-6));
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),initial);assert.equal(JSON.stringify([right,estimate(right),bom(right)]),beforeRight);cases++;
}
console.log('PASS',cases,'actual sectional hands,',faces,'mirrored surfaces with corresponding smooth normals and reversed winding, unchanged part identities/model/price, exact handed base footprints');
