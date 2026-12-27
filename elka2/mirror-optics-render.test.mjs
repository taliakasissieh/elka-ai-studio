import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {newProject,vanityConceptPlan,estimate,bom} from './model.mjs';
let cases=0;
const eps=1e-6;
for(const rotation of [0,90,180,270])for(const [w,h,d] of [[600,900,250],[1200,1800,500],[3500,2800,1000]])for(const finish of ['oak','walnut','charcoal']){
 const p={id:'v',type:'vanity',x:500,z:500,w,h,d,rotation,finish},q={...newProject('dressing'),room:{w:6500,d:6500,h:3000},pieces:[p]},snapshot=JSON.stringify([q,estimate(q),bom(q)]),plan=vanityConceptPlan(p),g=geometry(q,null,.58),W=rotation%180?d:w,D=rotation%180?w:d,tx=p.x+W/2,tz=p.z+D/2,a=rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
 for(const part of ['vanity-mirror','vanity-mirror-frame']){
  const b=plan.boxes.find(x=>x.part===part),fs=g.filter(f=>f.id===p.id&&f.part===part);assert.equal(fs.length,96*3,'96 smooth segments, exact caps + perimeter');
  const v=fs.flatMap(f=>f.vs.map(local));for(const [i,k,len] of [[0,'x','w'],[1,'y','h'],[2,'z','d']]){
   assert.ok(Math.abs(Math.min(...v.map(q=>q[i]))-(b[k]-b[len]/2))<eps);assert.ok(Math.abs(Math.max(...v.map(q=>q[i]))-(b[k]+b[len]/2))<eps);
  }
  const front=fs.filter(f=>f.n[0]*sa+f.n[2]*ca>.999);assert.equal(front.length,96);
  for(const f of front)for(const vec of f.vs){const [x,y,z]=local(vec);assert.ok(Math.abs(z-(b.z+b.d/2))<eps,'true planar mirror front');const r=((x-b.x)/(b.w/2))**2+((y-b.y)/(b.h/2))**2;assert.ok(r<eps||Math.abs(r-1)<eps,'vertices on actual ellipse or cap center');}
  if(part==='vanity-mirror')assert.ok(fs.every(f=>f.material===10));else assert.ok(fs.every(f=>f.material!==10));
  const open=detailGeometry(q,{focusId:p.id,operations:{[p.id]:{drawer:1,drawerParts:['vanity-drawer-body-2']}}});assert.deepEqual(open.faces.filter(f=>f.part===part),fs);
 }
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snapshot);cases++;
}
console.log('PASS',cases,'vanity smooth ellipse plane/envelope/material cases with fixed mirror during actual drawer operation and exact model/quote/BOM');
