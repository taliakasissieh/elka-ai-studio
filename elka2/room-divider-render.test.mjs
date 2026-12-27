import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,interiorPlan,bounds,estimate,bom,validate} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';import {collectionConcept} from './collection-catalogue.mjs';
import {planOptions} from './planner.mjs';import {photographicCameraPose,photographicViewInfo} from './pbr.mjs';
import {walkPoseValid} from './walk-camera.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';import {resolveOperablePart} from './part-operation.mjs';
import {displayStylingPlan} from './architectural-scene.mjs';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
test('both genuinely open sides and exact named full-depth boards all sizes/cardinal rotations',()=>{
 let count=0;
 for(const [w,h,d,shelves] of [[900,1200,300,3],[1600,1800,400,3],[2200,2400,500,6],[1601,1800,400,4]])for(const rotation of [0,90,180,270])for(const shelfThicknessMm of [18,25,36]){
 const q=applyEdit(newProject('custom'),{op:'add',piece:{id:'divider',type:'room-divider',w,h,d,x:1200,z:1200,rotation,finish:'walnut',interior:{front:'open',shelves,drawers:0,hanging:'none',panelMm:18},shelfThicknessMm}}),p=q.pieces[0],b=bounds(p),plan=interiorPlan(p),snap=JSON.stringify([q,estimate(q),bom(q)]),faces=geometry(q,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id),a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),tx=b.x+b.w/2,tz=b.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c];
 assert.deepEqual(validate(q),[]);assert.equal(faces.length,(5+2*shelves)*6);assert.deepEqual(detailGeometry(q,{focusId:p.id}).faces,faces);assert.ok(!faces.some(f=>/back|door|drawer|style|led/.test(f.part)));assert.equal(estimate(q).total,0);
 assert.equal(cabinetOperationPlan(p,{door:1,drawer:1}).doors.length,0);assert.equal(cabinetOperationPlan(p,{door:1,drawer:1}).drawers.length,0);assert.ok(!resolveOperablePart(p,'side-left'));
 assert.deepEqual(displayStylingPlan({...q,kind:'office'}),[]);
 const hits=faces.map(f=>f.vs.map(local));
 for(const part of plan.boxes){const v=faces.filter(f=>f.part===part.part).flatMap(f=>f.vs.map(local));assert.equal(v.length,24);for(const [axis,size] of [[0,'w'],[1,'h'],[2,'d']]){const center=part[['x','y','z'][axis]];near(Math.min(...v.map(a=>a[axis])),center-part[size]/2);near(Math.max(...v.map(a=>a[axis])),center+part[size]/2);}count++;}
 // Rays parallel to local Z through actual open shelf bays at every level:
 // no actual polygon intersects any cavity center in either direction.
 for(const sign of [-1,1]){const panels=plan.boxes.filter(p=>p.part==='bottom'||p.part==='top'||p.part.endsWith(sign<0?'-left':'-right')&&p.part.startsWith('shelf')).sort((a,b)=>a.y-b.y);for(let i=1;i<panels.length;i++){const x=sign*w/4,y=(panels[i-1].y+panels[i-1].h/2+panels[i].y-panels[i].h/2)/2;assert.ok(!hits.some(v=>Math.min(...v.map(p=>p[0]))<x&&Math.max(...v.map(p=>p[0]))>x&&Math.min(...v.map(p=>p[1]))<y&&Math.max(...v.map(p=>p[1]))>y));}}
 assert.equal(JSON.stringify([q,estimate(q),bom(q)]),snap);
 }
 console.log('actual room-divider board poses',count);assert.ok(count>400);
});
test('actual multi-zone room valid standing + four UI resolutions, canonical model untouched',()=>{
 const o=planOptions({kind:'office',w:6500,d:5600,h:2700,style:'luxury',budget:12000}).find(o=>o.id==='partitioned-office');assert.ok(o);const p=o.project,snap=JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]);
 for(const [width,height] of [[840,560],[880,560],[960,640],[1400,900]]){const opts={view:'room',width,height},pose=photographicCameraPose(p,opts),info=photographicViewInfo(p,opts),ctx=pose.partitionedOfficeContext;assert.equal(ctx.mode,'inside');assert.ok(pose.inside&&pose.fov<=84);assert.equal(pose.position[1],1.55);assert.ok(walkPoseValid(p,{x:pose.position[0]*1000,y:1550,z:pose.position[2]*1000,yaw:0,pitch:0}));assert.deepEqual(info.partitionedOfficeContext,ctx);assert.ok(ctx.visible.every(v=>v>0));assert.equal(ctx.ids.length,4);}
 assert.equal(JSON.stringify([p,estimate(p),bom(p),geometry(p,null,.58)]),snap);
});
test('real local new thumbnail provenance matches actual canonical default',()=>{
 const {project,piece}=collectionConcept('room-divider'),manifest=JSON.parse(readFileSync(new URL('./assets/catalogue/manifest.json',import.meta.url))),entry=manifest.entries['room-divider'],raw=readFileSync(new URL('./assets/catalogue/room-divider.webp',import.meta.url));assert.equal(entry.faceCount,66);assert.deepEqual(entry.piece,piece);assert.equal(entry.priceJOD,estimate(project).total);assert.equal(entry.sha256,createHash('sha256').update(raw).digest('hex'));assert.equal(entry.geometrySha256,createHash('sha256').update(JSON.stringify(detailGeometry(project,{focusId:piece.id}).faces)).digest('hex'));
});
