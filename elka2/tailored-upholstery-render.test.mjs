import test from 'node:test';
import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {estimate,bom,validate} from './model.mjs';
const changed=f=>f.material===4&&/^(sofa|sectional|lounge-chair)-(seat-|back-(?:cushion-)?\d+$)/.test(f.part||'');
const envelope=faces=>[0,1,2].map(k=>[Math.min(...faces.flatMap(f=>f.vs.map(v=>v[k]))),Math.max(...faces.flatMap(f=>f.vs.map(v=>v[k])))]);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const vkey=v=>v.map(x=>Math.round(x*1e6)).join(',');
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((v,k)=>v-b[k]);
test('tailored actual cushion loft stays in exact prior envelopes, same face count, closed surface, smooth normals, flat support and immutable design',()=>{
 let checked=0,cushions=0;
 for(const type of ['sofa','sectional','lounge-chair'])for(const [w,d,h] of [[200,180,150],type==='sectional'?[2900,1750,850]:type==='sofa'?[2400,950,850]:[850,900,850],[3500,2500,3000]])for(const rotation of [0,90,180,270])for(const hand of type==='sectional'?['left','right']:['left'])for(const finish of ['oak','walnut']){
  const p={id:'seat',type,x:500,z:500,w,d,h,rotation,finish,...(type==='sectional'&&hand==='right'?{sectionalHand:hand}:{}),upholsteryProfile:'boucle-taupe'},q={id:'tailored-test',name:'Seat loft test',kind:'living',room:{w:6000,d:6000,h:3500},pieces:[p]};
  assert.deepEqual(validate(q),[]);
  const snapshot=JSON.stringify([q,estimate(q),bom(q)]),a=geometry(q,null,.58,{styledFurniture:true,tailoredUpholstery:false}),b=geometry(q,null,.58,{styledFurniture:true});
  assert.deepEqual(a.filter(f=>!changed(f)),b.filter(f=>!changed(f)));assert.equal(a.length,b.length);
  const old=a.filter(changed),next=b.filter(changed);assert.ok(next.length>0);assert.notDeepEqual(next,old);
  const parts=[...new Set(old.map(f=>f.part))];assert.deepEqual([...new Set(next.map(f=>f.part))],parts);
  for(const part of parts){
   const first=old.filter(f=>f.part===part),last=next.filter(f=>f.part===part),boxes=envelope(first),after=envelope(last);
   assert.equal(first.length,144);assert.equal(last.length,144);
   boxes.forEach((v,i)=>v.forEach((n,j)=>near(n,after[i][j])));
   const edges=new Map();let supported=0;
   const theta=rotation*Math.PI/180,ca=Math.cos(theta),sa=Math.sin(theta),back=part.includes('-back-'),localDepth=([x,y,z])=>x*sa+z*ca;
   const minSupport=back?Math.min(...last.flatMap(f=>f.vs.map(localDepth))):after[1][0];
   for(const f of last){
    assert.equal(f.material,4);assert.equal(f.id,p.id);
    const verts=f.vs.filter((v,i)=>i===0||vkey(v)!==vkey(f.vs[i-1]));assert.ok(verts.length>=3);
    assert.ok(Math.hypot(...cross(sub(verts[1],verts[0]),sub(verts[2],verts[0])))>1e-8);
    near(Math.hypot(...f.n),1);for(const n of f.vn)near(Math.hypot(...n),1);
    for(let j=0;j<verts.length;j++){const k=[vkey(verts[j]),vkey(verts[(j+1)%verts.length])].sort().join('|');edges.set(k,(edges.get(k)||0)+1);}
    if(f.vs.every(v=>Math.abs((back?localDepth(v):v[1])-minSupport)<1e-6))supported++;
   }
   assert.ok([...edges.values()].every(n=>n===2),'closed manifold mesh '+part);
   assert.ok(supported>=16,'actual flat supporting cap '+part);
   assert.ok(new Set(last.map(f=>f.c.join(','))).size>=2,'continuous surface seam shade');
   cushions++;
  }
  assert.deepEqual(detailGeometry(q,{focusId:p.id}).faces,geometry(q,null,.58,{focusId:p.id,styledFurniture:false}));
  assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snapshot);checked++;
 }
 console.log('Tailored actual poses',checked,'closed manifold cushions',cushions);
 assert.equal(checked,96);
});
test('unrelated chair, bed, bench actual meshes byte-identical with refinement enabled/disabled',()=>{
 for(const type of ['chair','bed','bench','dining-table','wardrobe']){
  const q={id:'parity',name:'Parity',kind:'custom',room:{w:6000,d:6000,h:3500},pieces:[{id:'piece',type,x:500,z:500,w:1200,d:800,h:1000,rotation:90,finish:'oak'}]};
  assert.deepEqual(geometry(q,null,.58),geometry(q,null,.58,{tailoredUpholstery:false}));
 }
});
