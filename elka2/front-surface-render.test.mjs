import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,estimate,bom,validate} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);
const faceArea=f=>{const [a,b,,d]=f.vs,u=b.map((v,i)=>v-a[i]),v=d.map((v,i)=>v-a[i]);return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);};
const frontPart=s=>/^door-\d+$|^drawer-front-\d+$/.test(s||'');
test('canonical opaque, glazed, sliding and mirrored cabinet fronts retain physical envelope and surface-only cues in every rotation',()=>{
 let checks=0;
 for(const front of ['hinged','open','glass','sliding','sliding-mirror'])for(const rotation of [0,90,180,270]){
  const sliding=front.startsWith('sliding');
  const p=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type:'wardrobe',x:1000,z:1000,rotation,finish:'walnut',interior:{front,drawers:sliding?0:2,shelves:2,hanging:'short',panelMm:18}}});
  assert.deepEqual(validate(p),[]);const piece=p.pieces[0],ip=interiorPlan(piece),snap=JSON.stringify(p),q=estimate(p),m=bom(p);
  const parts=ip.boxes.filter(b=>frontPart(b.part)),rows=m.panels.filter(b=>frontPart(b.part));
  assert.deepEqual(rows.map(b=>b.part),parts.map(b=>b.part));
  for(const fraction of [0,.5,1]){
   const operations={cab:{door:fraction,drawer:fraction}},all=geometry(p,null,.58,{operations,styledFurniture:false}),styled=geometry(p,null,.58,{operations,styledFurniture:true});
   const g=all.filter(f=>f.id==='cab'&&frontPart(f.part));
   assert.deepEqual(styled.filter(f=>f.id==='cab'&&frontPart(f.part)),g);
   assert.equal(g.length,parts.length*6);
   const detail=detailGeometry(p,{focusId:'cab',operations});
   assert.deepEqual(detail.faces.filter(f=>frontPart(f.part)),g);
   for(const b of parts){
    const faces=g.filter(f=>f.part===b.part);assert.equal(faces.length,6);assert.ok(faces.every(f=>f.id==='cab'&&f.vs.length===4&&f.vs.every(v=>v.every(Number.isFinite))));
    const areas=faces.map(faceArea).sort((a,b)=>a-b),expected=[b.w*b.h,b.w*b.h,b.w*b.d,b.w*b.d,b.h*b.d,b.h*b.d].sort((a,b)=>a-b);
    areas.forEach((a,i)=>near(a,expected[i]));
    const cues=faces.filter(f=>f.edge);assert.equal(cues.length,b.material==='glass'?2:1);
    for(const f of cues){assert.equal(f.edge.length,4);for(const [x,y,w,h] of f.edge){assert.ok(x>=0&&x<=w&&y>=0&&y<=h);near(w*h,b.w*b.h);}}
    const row=rows.find(r=>r.part===b.part);assert.deepEqual([row.w,row.h,row.thickness],[b.w,b.h,b.d]);
    if(b.material==='glass')assert.ok(faces.every(f=>f.material===5&&!f.grip));
    if(b.material==='mirror')assert.ok(faces.every(f=>f.material===15&&!f.grip));
    if(sliding)assert.ok(faces.every(f=>!f.grip));
    else if(b.material!=='glass')assert.equal(faces.filter(f=>f.grip).length,1);
    checks++;
   }
   // No separate grip, handle, bevel or edge part: only shader metadata.
   assert.ok(!all.some(f=>f.id==='cab'&&/^(handle|grip|bevel|edge)-/.test(f.part||'')));
  }
  assert.equal(JSON.stringify(p),snap);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),m);
  assert.equal(m.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.equal(m.nativeImportVerified,false);
 }
 assert.ok(checks>100);
});
