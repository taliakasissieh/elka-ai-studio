import test from 'node:test';
import assert from 'node:assert/strict';
import {architecturalContext} from './architectural-scene.mjs';
import {newProject,estimate,bom,applyEdit} from './model.mjs';
import {wallSegments} from './room-features.mjs';
test('optional context never mutates canonical furniture or pricing; measured wall apertures remain unpainted',()=>{
 for(const kind of ['kitchen','wardrobe','bedroom','living','dining','office','dressing','entryway']){
  const p=newProject(kind),before=JSON.stringify(p),q=estimate(p),b=bom(p);
  const plan=architecturalContext(p,.58,true);
  assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),q);assert.deepEqual(bom(p),b);
  if(plan.rug){const a=plan.rug;assert.ok(a.x>=0&&a.z>=0&&a.x+a.w<=p.room.w&&a.z+a.d<=p.room.d);}
  if(plan.pendant)assert.ok(plan.pendant.top<=p.room.h&&plan.pendant.bottom>0);
 }
 const empty=newProject('custom'),withOpening=applyEdit(empty,{op:'room',patch:{features:[{id:'measured-window',type:'window',wall:'north',offsetMm:700,widthMm:2200,sillMm:700,heightMm:1400}]}});
 const p=architecturalContext(withOpening,.58,true);
 for(const a of p.art)assert.ok(wallSegments(withOpening.room,a.wall).some(s=>a.x>=s.offsetMm&&a.x+a.w<=s.offsetMm+s.widthMm&&a.y>=s.yMm&&a.y+a.h<=s.yMm+s.heightMm));
});

test('styled kitchen work zones follow measured walls without covering openings or altering furniture',()=>{
 let p=newProject('kitchen');
 const win={id:'test-kitchen-window',type:'window',wall:'south',offsetMm:600,widthMm:1500,sillMm:1000,heightMm:1000};
 p=applyEdit(p,{op:'room',patch:{features:[win]}});
 const before=JSON.stringify(p),price=estimate(p),parts=bom(p);
 const context=architecturalContext(p,.58,true);
 assert.ok(context.backsplash.length>0);assert.ok(context.underlights.length>0);
 for(const a of [...context.backsplash,...context.underlights])assert.ok(wallSegments(p.room,a.wall).some(s=>a.x>=s.offsetMm&&a.x+a.w<=s.offsetMm+s.widthMm&&a.y>=s.yMm&&a.y+a.h<=s.yMm+s.heightMm));
 assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),parts);
});

test('optional bedside lamps fit actual surfaces and never alter designs, estimates or BOM',()=>{
 const p=newProject('bedroom'),snapshot=JSON.stringify(p),price=estimate(p),parts=bom(p);
 const lamps=architecturalContext(p).bedsideLamps;
 assert.equal(lamps.length,2);
 for(const a of lamps){
  const q=p.pieces.find(q=>q.id===a.id);
  assert.equal(q.type,'bedside');assert.equal(a.y,q.h);
  assert.ok(a.x-a.rad>=q.x&&a.x+a.rad<=q.x+q.w&&a.z-a.rad>=q.z&&a.z+a.rad<=q.z+q.d);
  assert.ok(a.y+a.h<p.room.h);
 }
 assert.equal(JSON.stringify(p),snapshot);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),parts);
 assert.equal(architecturalContext(newProject('living')).bedsideLamps.length,0);
 const id=lamps[0].id,smaller=applyEdit(p,{op:'update',id,patch:{w:300}});
 assert.equal(architecturalContext(smaller).bedsideLamps.length,1);
});

test('illustrative screen fits the actual media-wall mounting panel at all rotations; no quoted or editable appliance is added',()=>{
 const empty=newProject('custom');
 for(const rotation of [0,90,180,270]){
  const p=applyEdit(empty,{op:'add',piece:{id:'media',type:'media-wall',w:2600,h:2300,d:420,x:1000,z:500,rotation,finish:'charcoal'}});
  const original=JSON.stringify(p),price=estimate(p),parts=bom(p),q=p.pieces[0],a=architecturalContext(p).mediaScreens[0];assert.ok(a);assert.equal(a.id,'media');assert.equal(a.rotation,rotation);assert.equal(a.w/a.h,16/9);
  assert.ok(a.lx-a.w/2>=-q.w/2+q.w*.74*.22&&a.lx+a.w/2<=q.w/2-q.w*.26);
  assert.ok(a.y-a.h/2>=q.h*.21&&a.y+a.h/2<=q.h);
  assert.ok(a.lz-a.d/2>=-q.d/2+Math.min(30,q.d*.12)-1e-6&&a.lz+a.d/2<=q.d/2);
  assert.equal(JSON.stringify(p),original);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),parts);
 }
 const narrow=applyEdit(empty,{op:'add',piece:{id:'small',type:'media-wall',w:800,h:1500,d:420,x:1000,z:500,rotation:0,finish:'oak'}});
 assert.equal(architecturalContext(narrow).mediaScreens.length,0);
 assert.equal(architecturalContext(newProject('living')).mediaScreens.length,0);
});

test('optional shelf vignette fits the actual media niche shelves and skips narrow envelopes',()=>{
 const empty=newProject('custom'),p=applyEdit(empty,{op:'add',piece:{id:'media',type:'media-wall',w:2800,h:2500,d:420,x:1000,z:500,rotation:180,finish:'charcoal'}}),before=JSON.stringify(p);
 const plan=architecturalContext(p);assert.equal(plan.mediaVignettes.length,2);assert.deepEqual(plan.mediaVignettes.map(v=>v.kind),['books','vase']);assert.ok(plan.mediaVignettes.every(v=>v.pitch>250&&v.depth>=240&&v.openW>=340&&v.y<2500));
 assert.equal(JSON.stringify(p),before);assert.deepEqual(estimate(p),estimate(JSON.parse(before)));assert.deepEqual(bom(p),bom(JSON.parse(before)));
 const narrow=applyEdit(empty,{op:'add',piece:{id:'small',type:'media-wall',w:800,h:1500,d:420,x:1000,z:500,rotation:0,finish:'oak'}});
 assert.equal(architecturalContext(narrow).mediaVignettes.length,0);
});

test('optional office lamps, notebooks and books follow actual desk and open shelving at every rotation without changing quoted furniture',()=>{
 for(const rotation of [0,90,180,270]){
  let p=newProject('office');p.pieces=[];
  p=applyEdit(p,{op:'add',piece:{id:'desk',type:'desk',x:500,z:500,w:1600,d:700,h:750,rotation,finish:'walnut'}});
  p=applyEdit(p,{op:'add',piece:{id:'shelf',type:'shelving',x:3200,z:500,w:900,d:350,h:2200,rotation,finish:'walnut'}});
  const snapshot=JSON.stringify(p),price=estimate(p),parts=bom(p),a=architecturalContext(p);
  assert.deepEqual(a.officeAccents.map(v=>v.kind),['task-lamp','notebook']);
  assert.equal(a.officeBooks.length,2);
  for(const v of a.officeAccents){
   const q=p.pieces.find(q=>q.id===v.id),bw=rotation%180?q.d:q.w,bd=rotation%180?q.w:q.d,vw=rotation%180?v.d:v.w,vd=rotation%180?v.w:v.d;
   assert.ok(v.x-vw/2>=q.x-1e-8&&v.x+vw/2<=q.x+bw+1e-8);
   assert.ok(v.z-vd/2>=q.z-1e-8&&v.z+vd/2<=q.z+bd+1e-8);assert.equal(v.y,q.h);
  }
  for(const v of a.officeBooks){assert.ok(v.clear>=230&&v.y>=18&&v.y+206<=2200);assert.equal(v.id,'shelf');}
  assert.equal(JSON.stringify(p),snapshot);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),parts);
  const closed=applyEdit(p,{op:'update',id:'shelf',patch:{interior:{front:'hinged',shelves:4,drawers:0,hanging:'none',panelMm:18}}});
  assert.equal(architecturalContext(closed).officeBooks.length,0);
 }
 assert.equal(architecturalContext(newProject('living')).officeAccents.length,0);
});

test('foyer gallery art and paired optional lanterns follow actual rotated console, avoid measured openings, and leave estimate/BOM unchanged',()=>{
 for(const [rotation,x,z,wall] of [[0,1000,0,'north'],[90,0,1000,'west'],[180,1000,3600,'south'],[270,4600,1000,'east']]){
  let p=newProject('entryway');p.room={w:5000,d:4000,h:2700};p.pieces=[];
  p=applyEdit(p,{op:'add',piece:{id:'console',type:'console',x,z,w:2000,d:400,h:800,rotation,finish:'walnut'}});
  const snapshot=JSON.stringify(p),price=estimate(p),parts=bom(p),a=architecturalContext(p);
  assert.equal(a.art[0].anchorId,'console');assert.equal(a.art[0].wall,wall);assert.equal(a.entrySconces.length,2);
  for(const v of [...a.art,...a.entrySconces])assert.ok(wallSegments(p.room,v.wall).some(s=>v.x>=s.offsetMm&&v.x+v.w<=s.offsetMm+s.widthMm&&v.y>=s.yMm&&v.y+v.h<=s.yMm+s.heightMm));
  assert.equal(JSON.stringify(p),snapshot);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),parts);
  p=applyEdit(p,{op:'room',patch:{features:[{id:'view',type:'window',wall,offsetMm:1200,widthMm:1500,sillMm:950,heightMm:1100}]}});
  const blocked=architecturalContext(p);assert.ok(!blocked.art.some(v=>v.anchorId));assert.equal(blocked.entrySconces.length,0);
 }
 assert.equal(architecturalContext(newProject('office')).entrySconces.length,0);
});

test('optional vanity accessories are supported by actual rotated dressing surface, clear of mirror and room furniture; no quote or BOM changes',()=>{
 for(const rotation of [0,90,180,270]){
  let p=newProject('bedroom');p.pieces=[];
  p=applyEdit(p,{op:'add',piece:{id:'vanity',type:'vanity',x:500,z:500,w:1200,d:500,h:1800,rotation,finish:'oak'}});
  const snapshot=JSON.stringify(p),price=estimate(p),parts=bom(p),plan=architecturalContext(p),q=p.pieces[0],v=plan.vanityAccents[0];assert.ok(v);assert.equal(v.id,q.id);assert.equal(v.y,774);
  const bw=rotation%180?q.d:q.w,bd=rotation%180?q.w:q.d,vw=rotation%180?v.d:v.w,vd=rotation%180?v.w:v.d;
  assert.ok(v.x-vw/2>=q.x&&v.x+vw/2<=q.x+bw&&v.z-vd/2>=q.z&&v.z+vd/2<=q.z+bd);
  assert.ok(v.lz-v.d/2>0);assert.equal(JSON.stringify(p),snapshot);assert.deepEqual(estimate(p),price);assert.deepEqual(bom(p),parts);
  const smaller=applyEdit(p,{op:'update',id:q.id,patch:{w:600,d:300}});assert.equal(architecturalContext(smaller).vanityAccents.length,0);
 }
});
