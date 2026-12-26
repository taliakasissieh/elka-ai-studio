import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom} from './model.mjs';
import {geometry} from './render.mjs';
import {timberGrainLayout} from './pbr.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const uvList=(layout,f)=>f.vs.map(v=>layout.uv(f,v));
const faces=(q,opts={})=>geometry(q,null,.58,opts);
test('actual local wood UVs have consistent lengthwise grain and stable phase during rotation and actual hinge/drawer movement',()=>{
 let count=0;
 for(const hand of ['left','right'])for(const rotation of [0,90,180,270]){
  const q=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type:'base',x:1200,z:1200,w:600,rotation,finish:'walnut',doorHinge:hand,interior:{front:'hinged',shelves:1,drawers:1,hanging:'none',panelMm:18}}});
  const saved=JSON.stringify([q,estimate(q),bom(q)]),closed=faces(q),layout=timberGrainLayout(q,closed);
  assert.ok(layout.parts>=7&&layout.faces>=42);
  const door=closed.find(f=>f.id==='cab'&&f.part==='door-1'&&f.grip),drawer=closed.find(f=>f.id==='cab'&&f.part==='drawer-front-1'&&f.grip);
  assert.ok(door&&drawer);
  const du=uvList(layout,door),dr=uvList(layout,drawer);
  assert.ok(Math.abs(du[0][0]-du[1][0])>Math.abs(du[0][1]-du[1][1])); // across tall door
  assert.ok(Math.abs(dr[0][1]-dr[1][1])>Math.abs(dr[0][0]-dr[1][0])); // along wide drawer
  for(const frac of [.4,1]){
   const opened=faces(q,{operations:{cab:{door:frac,drawer:frac}}}),next=timberGrainLayout(q,opened);
   for(const original of [door,drawer]){
    const actual=opened.find(f=>f.id==='cab'&&f.part===original.part&&f.grip);assert.ok(actual);
    const old=uvList(layout,original),now=uvList(next,actual);
    old.forEach((v,i)=>v.forEach((u,j)=>close(u,now[i][j])));count++;
   }
   for(const f of opened.filter(x=>x.material!==1||x.id===null))assert.equal(next.uv(f,f.vs[0]),null);
  }
  assert.equal(JSON.stringify([q,estimate(q),bom(q)]),saved);
 }
 assert.equal(count,32);
});
test('actual wood table tops grain follows longest local axis; other materials and room surfaces are untouched',()=>{
 for(const t of ['coffee-table','dining-table'])for(const rotation of [0,90,180,270])for(const profile of ['rectangular','rounded']){
  const q=applyEdit(newProject('custom'),{op:'add',piece:{type:t,id:'table',x:1200,z:1200,rotation,finish:'oak',tableProfile:profile}}),g=faces(q),l=timberGrainLayout(q,g);
  const f=g.find(f=>f.part===t+'-top'&&f.n[1]>.85);assert.ok(f);
  const u=uvList(l,f);assert.ok(u.flat().every(Number.isFinite));
  const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  for(let i=1;i<4;i++){const dx=f.vs[i][0]-f.vs[0][0],dz=f.vs[i][2]-f.vs[0][2];close(u[i][1]-u[0][1],(dx*c-dz*s)/1000*.64);close(u[i][0]-u[0][0],(dx*s+dz*c)/1000*2.1);}
  assert.ok(l.parts>=5);assert.equal(JSON.stringify(g),JSON.stringify(faces(q)));
 }
});
