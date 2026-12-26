import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,validate,estimate,bom} from './model.mjs';
import {geometry,nearestProjectedFace,resolveOperationFace} from './render.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const make=(type,rotation,extra={})=>({...newProject('custom'),room:{w:6000,d:5000,h:2800},pieces:[{id:'component',type,x:2200,z:2000,w:1600,d:650,h:type==='wardrobe'?2300:820,rotation,finish:'oak',...extra}]});
function projection(faces,az,el=.1){
 const cam=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)],right=[Math.cos(az),0,-Math.sin(az)],up=[-Math.sin(az)*Math.sin(el),Math.cos(el),-Math.cos(az)*Math.sin(el)];
 return faces.filter(f=>dot(f.n,cam)>.00001).map(f=>({...f,p:f.vs.map(v=>[dot(v,right),-dot(v,up),dot(v,cam)])}));
}
const centroid=f=>f.p[0].slice(0,2).map((_,i)=>f.p.reduce((n,v)=>n+v[i],0)/f.p.length);
test('actual visible canonical projected faces pick the correct logical front or drawer across all four rotations',()=>{
 let picked=0;
 for(const rotation of [0,90,180,270])for(const [type,extra] of [
  ['wardrobe',{interior:{front:'glass',shelves:2,drawers:2,hanging:'short',panelMm:18}}],
  ['wardrobe',{interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'short',panelMm:18}}],
  ['drawer',{}],['console',{w:1400,d:350,h:800}],['desk',{w:1800,d:600,h:750}],['vanity',{w:1200,d:500,h:1800}]]){
  const project=make(type,rotation,extra),piece=project.pieces[0];assert.deepEqual(validate(project),[]);
  const before=JSON.stringify([project,estimate(project),bom(project)]),plan=cabinetOperationPlan(piece);
  for(const state of [{door:0,drawer:0},{door:.55,drawer:.8}]){
   const operations={component:state},az=rotation*Math.PI/180+.18,faces=projection(geometry(project,null,az,{operations}),az);
   let visible=0;
   for(const face of faces){
    if(face.id!==piece.id||!face.part)continue;
    const resolved=resolveOperationFace(project,face,operations);if(resolved.status!=='picked')continue;
    const [x,y]=centroid(face),hit=nearestProjectedFace(faces,x,y);
    if(hit!==face)continue; // only actual visible face, not a hidden rear surface
    const result=resolveOperationFace(project,hit,operations);
    assert.deepEqual(result,resolved);assert.equal(result.pieceId,piece.id);
    const logical=result.kind==='door'?plan.doors.find(d=>d.part===result.part):plan.drawers.find(d=>d.part===result.part);
    assert.ok(logical);visible++;picked++;
    // A nearer unsupported actual scene surface must block the pick, not
    // reveal the supported part hidden immediately behind it.
    const blocked={...face,id:null,part:'site-column-obstruction',p:face.p.map(v=>[v[0],v[1],v[2]+100])};
    assert.equal(nearestProjectedFace([...faces,blocked],x,y),blocked);
    assert.equal(resolveOperationFace(project,blocked,operations).status,'unavailable');
   }
   assert.ok(visible>0,type+'/'+rotation+' no actual visible operable face');
   // Every real drawer body/front resolves to the one actual logical drawer.
   for(const d of plan.drawers)for(const part of [d.part,d.frontPart])assert.deepEqual(resolveOperationFace(project,{id:piece.id,part},operations),{status:'picked',pieceId:piece.id,kind:'drawer',part:d.part,facePart:part});
  }
  assert.equal(JSON.stringify([project,estimate(project),bom(project)]),before);
 }
 assert.ok(picked>80);console.log('Actual visible projected operable face centroids:',picked);
});
test('nearest triangle depth, foreground unsupported/empty and no-hit stay fail-closed',()=>{
 const p=make('wardrobe',0),a={id:'component',part:'door-1',p:[[0,0,0],[10,0,10],[10,10,10],[0,10,0]]},b={id:null,part:'room-wall-south',p:[[0,0,5],[10,0,5],[10,10,5],[0,10,5]]};
 assert.equal(nearestProjectedFace([a,b],2,4),b);assert.equal(nearestProjectedFace([a,b],8,4),a);
 assert.equal(resolveOperationFace(p,nearestProjectedFace([a,b],2,4)).status,'unavailable');
 assert.equal(resolveOperationFace(p,nearestProjectedFace([a,b],8,4)).status,'picked');
 assert.deepEqual(resolveOperationFace(p,nearestProjectedFace([a,b],22,40)),{status:'unavailable',reason:'no-hit'});
 assert.equal(nearestProjectedFace([a,b],NaN,0),null);
 for(const f of [{id:'component',part:'top'},{id:'component',part:'site-column-c'},{id:'component',part:'shelf-1'},{id:'not-found',part:'door-1'},{id:null,part:'door-1'}])assert.equal(resolveOperationFace(p,f).status,'unavailable');
});
