import assert from 'node:assert/strict';
import {newProject,validate,estimate,bom} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
for(const rotation of [0,90,180,270]){
 const q=newProject('wardrobe'),p={...q.pieces[0],x:800,z:800,rotation,interior:{front:'hinged',shelves:2,drawers:2,hanging:'short',panelMm:18}},other={...q.pieces[1],x:2800,z:0};
 const project={...q,room:{w:6000,d:5000,h:2800},pieces:[p,other]};assert.deepEqual(validate(project),[]);
 const original=JSON.stringify([project,estimate(project),bom(project)]),closed=detailGeometry(project,{focusId:p.id});
 for(const fraction of [0,.45,1]){
  const operations={[p.id]:{door:fraction,drawer:fraction}},detail=detailGeometry(project,{focusId:p.id,operations});
  assert.ok(detail.faces.every(f=>f.id===p.id));
  assert.deepEqual(detail.faces,geometry(project,null,detail.az,{operations,styledFurniture:false}).filter(f=>f.id===p.id));
  assert.ok(detail.faces.some(f=>f.part==='door-1')&&detail.faces.some(f=>f.part==='drawer-front-1'));
  for(const f of detail.faces)for(const v of f.vs)assert.ok(v.every((x,i)=>x>=detail.min[i]&&x<=detail.max[i]));
  if(fraction>0){assert.notDeepEqual(detail.faces,closed.faces);assert.ok(detail.faces.filter(f=>f.part==='drawer-1').length===30);assert.notEqual(detail.faces.find(f=>f.part==='door-1').theta,closed.faces.find(f=>f.part==='door-1').theta);}
 }
 assert.throws(()=>detailGeometry(project,{focusId:'wrong'}),/Selected furniture/);
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),original);
}
console.log('PASS selected detail isolation + actual swept bounds and materials, 12 poses, unchanged model/estimate/BOM');
