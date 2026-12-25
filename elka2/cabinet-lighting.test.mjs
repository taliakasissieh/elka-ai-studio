import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,interiorPlan,lightingPlan,LIGHTING_TYPES,hasUnquotedOptions} from './model.mjs';
const add=(type,rotation=0,extra={})=>applyEdit(newProject('custom'),{op:'add',piece:{id:'lit',type,x:100,z:100,rotation,...extra}});
test('manual vertical LED follows actual inside gable and shelf geometry across types and rotations; no quote or panel fabrication',()=>{
 for(const type of LIGHTING_TYPES)for(const rotation of [0,90,180,270]){
  const p=add(type,rotation),snap=JSON.stringify(p),q=applyEdit(p,{op:'update',id:'lit',patch:{lighting:'vertical-led'}}),c=q.pieces[0],ip=interiorPlan(c),light=lightingPlan(c);
  assert.deepEqual(validate(q),[]);assert.deepEqual(interiorPlan(p.pieces[0]),ip);assert.equal(light.kelvin,3000);assert.equal(light.visualOnly,true);
  assert.ok(light.segments.length>=2);assert.equal(new Set(light.segments.map(x=>x.part)).size,light.segments.length);
  const left=light.segments.filter(s=>s.side==='left'),right=light.segments.filter(s=>s.side==='right');assert.deepEqual(left.map(s=>[s.y0,s.y1,s.z]),right.map(s=>[s.y0,s.y1,s.z]));assert.ok(left.length>=1);
  for(const s of light.segments){
   assert.equal(s.x,(s.side==='left'?-1:1)*(c.w/2-18));assert.equal(s.widthMm,8);assert.ok(s.y0>=30&&s.y1<=c.h-30&&s.y1-s.y0>=20);
   for(const shelf of ip.boxes.filter(b=>/^shelf-/.test(b.part)))assert.ok(s.y1<=shelf.y-shelf.h/2-6||s.y0>=shelf.y+shelf.h/2+6);
   assert.ok(s.z+s.widthMm/2<=c.d/2-(ip.config.front==='open'?0:18));
  }
  const before=estimate(p),e=estimate(q),b=bom(q);assert.equal(e.total,before.total);assert.equal(e.items[0].amount,before.items[0].amount);assert.equal(e.items[0].lightingPriceStatus,'unquoted-integrated-lighting');assert.deepEqual(e.unquotedLighting,[{id:'lit',type,lighting:'vertical-led',reason:'LED_AND_INSTALLATION_UNQUOTED'}]);assert.equal(hasUnquotedOptions(e),true);
  assert.deepEqual(b.panels,bom(p).panels);assert.deepEqual(b.pieces[0].lighting,light);assert.ok(b.issues.some(i=>i.code==='LIGHTING_ELECTRICAL_TEMPLATE_REQUIRED'));assert.equal(b.nativeImportVerified,false);
  const off=applyEdit(q,{op:'update',id:'lit',patch:{lighting:'none'}});assert.equal(lightingPlan(off.pieces[0]),null);assert.deepEqual(estimate(off),before);assert.deepEqual(bom(off),bom(p));assert.equal(hasUnquotedOptions(estimate(off)),false);
  assert.equal(JSON.stringify(p),snap);
 }
});
test('exact wardrobe lines fit sliding track reserve and lighting/slide unquoted scopes both survive duplication',()=>{
 let p=add('wardrobe',0,{interior:{front:'sliding-mirror',drawers:0},lighting:'vertical-led'});const c=p.pieces[0];
 assert.deepEqual(lightingPlan(c).segments.filter(s=>s.side==='left').map(s=>[s.x,s.z,s.y0,s.y1]),[[-582,242,30,1600],[-582,242,1630,1988],[-582,242,2018,2370]]);
 const {id,...copy}=c;p=applyEdit(p,{op:'add',piece:{...copy,id:'copy',x:1600}});
 const e=estimate(p);assert.equal(e.unquotedFronts.length,2);assert.equal(e.unquotedLighting.length,2);assert.deepEqual(e.unquotedLighting.map(x=>x.id),['lit','copy']);assert.equal(hasUnquotedOptions(e),true);assert.equal(e.excludedItems.length,0);
 const b=bom(p);assert.equal(b.issues.filter(i=>i.code==='LIGHTING_ELECTRICAL_TEMPLATE_REQUIRED').length,2);
 assert.equal(new Set(b.panels.map(x=>x.id)).size,b.panels.length);
});
test('lighting rejects invalid types/ranges/drawers atomically; no silent drawer removal',()=>{
 const p=add('wardrobe',0,{interior:{front:'hinged',drawers:1,shelves:0,hanging:'none'}}),snap=JSON.stringify(p);
 assert.throws(()=>applyEdit(p,{op:'update',id:'lit',patch:{lighting:'vertical-led'}}),/zero drawers/);assert.equal(JSON.stringify(p),snap);
 const q=add('wardrobe',0,{interior:{front:'hinged',drawers:0,shelves:0,hanging:'none'},lighting:'vertical-led'}),before=JSON.stringify(q);
 for(const patch of [{w:399},{d:299},{h:599},{interior:{drawers:1}},{lighting:'blue'},{lighting:{mode:'vertical-led'}},{lighting:null}])assert.throws(()=>applyEdit(q,{op:'update',id:'lit',patch}));
 assert.equal(JSON.stringify(q),before);
 const off=applyEdit(q,{op:'update',id:'lit',patch:{interior:{drawers:1},lighting:'none'}});assert.equal(interiorPlan(off.pieces[0]).config.drawers,1);assert.equal(lightingPlan(off.pieces[0]),null);
 assert.throws(()=>add('base',0,{lighting:'vertical-led'}),/unsupported cabinet lighting/);assert.throws(()=>add('sofa',0,{lighting:'none'}),/unsupported cabinet lighting/);
});
