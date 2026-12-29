import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from './vendor/three.module.min.js';
import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {planOptions} from './planner.mjs';
import {geometry} from './render.mjs';
import {validate,estimate,bom,newProject,applyEdit} from './model.mjs';

function camera(pose,{width,height}){
 const cam=new THREE.PerspectiveCamera(pose.fov,width/height,.035,50);cam.position.fromArray(pose.position);cam.quaternion.fromArray(pose.quaternion);
 const view=pose.kitchenComposition?.view;if(view)cam.setViewOffset(view.fullWidth,view.fullHeight,view.offsetX,view.offsetY,view.width,view.height);
 cam.updateMatrixWorld();return cam;
}
const projectPoint=(cam,v)=>new THREE.Vector3(...v.map(n=>n/1000)).project(cam);
const ext=p=>({x:p.x,z:p.z,w:p.rotation%180?p.d:p.w,d:p.rotation%180?p.w:p.d,y:p.y??(p.type==='wall'?1450:0),h:p.h});
const dimensions=[{width:840,height:560},{width:880,height:560},{width:1400,height:900}];

test('level-shifted architectural lens frames actual island and measured working fronts with reduced field of view',()=>{
 let cases=0;
 for(const [w,d] of [[5000,4000],[6500,5000],[7000,6000]])for(const style of ['warm','luxury','minimal']){
  const p=planOptions({kind:'kitchen',style,w,d,h:2700,budget:12000}).find(o=>o.id==='island').project;
  const original=JSON.stringify([p,estimate(p),bom(p)]);assert.deepEqual(validate(p),[]);
  const faces=geometry(p,null,.58,{styledFurniture:false}),island=p.pieces.find(x=>x.type==='island');
  const islandFaces=faces.filter(f=>f.id===island.id);
  for(const opts of dimensions){
   const pose=photographicCameraPose(p,opts),old=photographicCameraPose(p,{...opts,kitchenComposition:false}),group=pose.kitchenComposition;assert.ok(group);
   assert.deepEqual(photographicCameraPose(p,opts),pose);assert.deepEqual(photographicViewInfo(p,opts).kitchenComposition,group);
   assert.equal(photographicViewInfo(p,opts).actualView,'room');assert.ok(pose.inside);assert.equal(pose.position[1],1.55);
   assert.equal(group.islandId,island.id);assert.ok(group.bankFronts>=Math.ceil(group.totalBankFronts*.34));assert.equal(group.frontIds.length,new Set(group.frontIds).size);
   assert.ok(group.frontIds.every(id=>p.pieces.some(x=>x.id===id&&x.type!=='island')));assert.ok(group.frontIds.some(id=>['sink','hob-base','fridge'].includes(p.pieces.find(x=>x.id===id).type)));
   assert.ok(pose.fov>=55&&pose.fov<=78&&pose.fov<old.fov);assert.ok(Math.abs(group.verticalShift)<=.325+1e-8);
   // Truly level lens, all actual island mesh vertices in frame. Verticals
   // stay vertical in screen space (top and bottom x values identical).
   const cam=camera(pose,opts),direction=new THREE.Vector3();cam.getWorldDirection(direction);assert.ok(Math.abs(direction.y)<1e-12);
   for(const f of islandFaces)for(const v of f.vs){const q=projectPoint(cam,v);assert.ok(Math.abs(q.x)<=.921&&Math.abs(q.y)<=.921&&Math.abs(q.z)<1,'canonical island vertex clipped: '+v);}
   for(const x of p.pieces){const b=ext(x);if(b.y>=350)continue;const [cx,,cz]=pose.position.map(v=>v*1000);assert.ok(Math.hypot(Math.max(b.x-cx,0,cx-b.x-b.w),Math.max(b.z-cz,0,cz-b.z-b.d))>=220-1e-6,'camera overlaps floor furniture');}
   for(const id of group.frontIds){const piece=p.pieces.find(x=>x.id===id),b=ext(piece),rot=piece.rotation*Math.PI/180,nx=Math.sin(rot),nz=Math.cos(rot),x=b.x+b.w/2+nx*(piece.d/2-8),z=b.z+b.d/2+nz*(piece.d/2-8),lo=projectPoint(cam,[x,b.y+b.h*.16,z]),hi=projectPoint(cam,[x,b.y+b.h*.84,z]);
    assert.ok(Math.abs(lo.x-hi.x)<1e-10);assert.ok(Math.abs(lo.x)<.961&&Math.abs(lo.y)<.961&&Math.abs(hi.y)<.961,'working face band outside frame: '+id);
   }
   cases++;
  }
  assert.equal(JSON.stringify([p,estimate(p),bom(p)]),original);assert.deepEqual(geometry(p,null,.58,{styledFurniture:false}),faces);
 }
 assert.equal(cases,27);
});
test('ineligible layouts, portrait, open components and non-room cameras preserve previous projection',()=>{
 const p=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'luxury',budget:12000}).find(o=>o.id==='island').project;
 for(const opts of [{width:360,height:640},{width:840,height:560,view:'front'},{width:840,height:560,view:'overhead'},{width:840,height:560,view:'perspective'},{width:840,height:560,operations:{[p.pieces[0].id]:{drawer:.5}}},{width:840,height:560,inspectId:p.pieces[1].id}])assert.deepEqual(photographicCameraPose(p,opts),photographicCameraPose(p,{...opts,kitchenComposition:false}));
 for(const kind of ['living','bedroom','wardrobe','office','laundry','dining']){const q=newProject(kind),opts=dimensions[0];assert.deepEqual(photographicCameraPose(q,opts),photographicCameraPose(q,{...opts,kitchenComposition:false}));}
 const noIsland={...p,pieces:p.pieces.filter(x=>x.type!=='island')};assert.deepEqual(photographicCameraPose(noIsland,dimensions[0]),photographicCameraPose(noIsland,{...dimensions[0],kitchenComposition:false}));
 const blocked=newProject('custom');blocked.room={w:1200,d:1200,h:2700,columns:[{id:'c1',x:0,z:0,w:1200,d:900}]};assert.deepEqual(photographicCameraPose(blocked,dimensions[0]),photographicCameraPose(blocked,{...dimensions[0],kitchenComposition:false}));
});

test('parallel and U-shaped kitchens choose a clear level working-run view instead of a near tall-cabinet back',()=>{
 let cases=0;
 for(const [w,d] of [[5000,4000],[6500,5000]])for(const style of ['warm','luxury','minimal']){
  for(const o of planOptions({kind:'kitchen',w,d,h:2700,style,budget:12000}).filter(o=>['u-shape','galley'].includes(o.id))){
   const p=o.project,original=JSON.stringify([p,estimate(p),bom(p)]);assert.deepEqual(validate(p),[]);
   for(const opts of [{width:720,height:480},{width:1400,height:900}]){
    const pose=photographicCameraPose(p,opts),group=pose.kitchenComposition;
    assert.equal(group?.mode,'level-shifted-working-runs',o.id);assert.ok(pose.inside&&pose.position[1]===1.55);
    assert.equal(photographicViewInfo(p,opts).actualView,'room');assert.deepEqual(photographicViewInfo(p,opts).kitchenComposition,group);
    assert.ok(group.orientations.length>=2&&group.workZones>=1&&group.foreground<=.28);
    assert.ok(group.bankFronts>=Math.ceil(group.totalBankFronts*.35));
    assert.equal(new Set(group.frontIds).size,group.bankFronts);assert.ok(pose.fov>=60&&pose.fov<=78);
    const cam=camera(pose,opts),dir=new THREE.Vector3();cam.getWorldDirection(dir);assert.ok(Math.abs(dir.y)<1e-10);
    for(const piece of p.pieces){const b=ext(piece);if(b.y<350){const [cx,,cz]=pose.position.map(v=>v*1000);assert.ok(Math.hypot(Math.max(b.x-cx,0,cx-b.x-b.w),Math.max(b.z-cz,0,cz-b.z-b.d))>=320-1e-6);}
     if(!group.frontIds.includes(piece.id))continue;
     const rot=piece.rotation*Math.PI/180,nx=Math.sin(rot),nz=Math.cos(rot),x=b.x+b.w/2+nx*(piece.d/2-8),z=b.z+b.d/2+nz*(piece.d/2-8);
     const lo=projectPoint(cam,[x,b.y+b.h*.18,z]),hi=projectPoint(cam,[x,b.y+b.h*.82,z]);
     assert.ok(Math.abs(lo.x-hi.x)<1e-10&&Math.abs(lo.x)<.951&&Math.abs(lo.y)<.951&&Math.abs(hi.y)<.951);
    }
    cases++;
   }
   assert.equal(JSON.stringify([p,estimate(p),bom(p)]),original);
  }
 }
 assert.equal(cases,22);
});
