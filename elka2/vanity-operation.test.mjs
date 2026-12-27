import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,vanityConceptPlan,estimate,bom,bounds} from './model.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {reviewProject} from './review.mjs';
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const vanityAt=(rotation=0,spec={})=>add(newProject('custom'),{id:'vanity',type:'vanity',x:1400,z:1300,rotation,...spec});
test('shared vanity body/front geometry preserves mirror, surface, original tags, price, BOM and exact envelope',()=>{
 for(const [w,d,h] of [[600,250,900],[1200,500,1800],[2500,700,2500]])for(const rotation of [0,90,180,270]){
  const p=vanityAt(rotation,{w,d,h}),c=p.pieces[0],plan=vanityConceptPlan(c),before=JSON.stringify([p,estimate(p),bom(p)]);
  assert.equal(plan.visualOnly,true);assert.deepEqual(plan.issues,[]);assert.equal(plan.boxes.length,17);assert.equal(new Set(plan.boxes.map(b=>b.part)).size,17);
  assert.deepEqual(plan.drawers.map(x=>[x.part,x.frontPart]),[0,1,2].map(i=>['vanity-drawer-body-'+i,'vanity-drawer-'+i]));
  for(const b of plan.boxes){assert.ok(b.x-b.w/2>=-w/2-1e-8&&b.x+b.w/2<=w/2+1e-8);assert.ok(b.z-b.d/2>=-d/2-1e-8&&b.z+b.d/2<=d/2+1e-8);assert.ok(b.y-b.h/2>=-1e-8&&b.y+b.h/2<=h+1e-8)}
  assert.equal(plan.boxes.find(b=>b.part==='vanity-mirror').material,'mirror');assert.equal(plan.boxes.find(b=>b.part==='vanity-mirror').shape,'ellipse');
  for(const d of plan.drawers){const body=plan.boxes.find(b=>b.part===d.part),front=plan.boxes.find(b=>b.part===d.frontPart);assert.equal(body.material,'drawer');assert.equal(front.material,'front');assert.ok(body.wallMm>0&&2*body.wallMm<Math.min(body.w,body.d,body.h));near(d.maxExtensionMm,body.d*.75);assert.ok(body.z+body.d/2>front.z-front.d/2&&body.z+body.d/2<front.z+front.d/2);}
  const bodies=plan.drawers.map(x=>plan.boxes.find(b=>b.part===x.part));for(let j=1;j<bodies.length;j++)assert.ok(bodies[j-1].y+bodies[j-1].h/2<bodies[j].y-bodies[j].h/2);
  assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);assert.equal(bom(p).panels.length,0);assert.equal(bom(p).nativeImportVerified,false);assert.ok(bom(p).issues.some(i=>i.code==='ASSEMBLY_TEMPLATE_REQUIRED'));
 }
 for(const patch of [{w:599,d:250,h:900},{w:600,d:249,h:900},{w:600,d:250,h:899},{w:200,d:180,h:150}]){const c=vanityAt(0,patch).pieces[0];assert.equal(vanityConceptPlan(c).boxes.length,17);assert.equal(cabinetOperationPlan(c,{drawer:1}).supported,false)}
});
test('actual independent selected bottom middle top and numeric obstruction at every rotation',()=>{
 for(const rotation of [0,90,180,270]){
  let p=vanityAt(rotation),c=p.pieces[0],plan=vanityConceptPlan(c),b=bounds(c),a=rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),before=JSON.stringify([p,estimate(p),bom(p)]);
  for(const d of plan.drawers)for(const drawer of [0,.5,1]){const op=cabinetOperationPlan(c,{drawer,drawerParts:[d.part]});assert.equal(op.assemblyType,'vanity');if(!drawer)assert.deepEqual(op.transforms,{});else{assert.deepEqual(Object.keys(op.transforms).sort(),[d.part,d.frontPart].sort());near(op.transforms[d.part].dz,d.maxExtensionMm*drawer);assert.deepEqual(op.transforms[d.part],op.transforms[d.frontPart]);}}
  const all=cabinetOperationPlan(c,{drawer:1});assert.equal(Object.keys(all.transforms).length,6);assert.ok(!all.transforms['vanity-mirror']);assert.ok(!all.transforms['vanity-top']);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);
  const point=(x,z)=>[Math.round(b.x+b.w/2+x*ca+z*sa-100),Math.round(b.z+b.d/2-x*sa+z*ca-100)];let [x,z]=point(-c.w*.35,c.d/2+200);p=add(p,{id:'block',type:'side-table',w:200,d:200,h:800,x,z});
  const r=cabinetOperationClearance(p,c.id,{drawer:1});assert.equal(r.warnings.length,3);for(const w of r.warnings){assert.equal(w.code,'POSSIBLE_NEIGHBOR_SWEEP');assert.equal(w.targetId,'block');near(w.obstructedTravelMm,200.38750000000005);}
  assert.equal(reviewProject(p).checks.find(c=>c.code==='POSSIBLE_NEIGHBOR_SWEEP').obstructedTravelMm,r.warnings[0].obstructedTravelMm);
  [x,z]=point(-c.w*.35,c.d/2+500);p=applyEdit(p,{op:'update',id:'block',patch:{x,z}});assert.deepEqual(cabinetOperationClearance(p,c.id,{drawer:1}).warnings,[]);
 }
});
