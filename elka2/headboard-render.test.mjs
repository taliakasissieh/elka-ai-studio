import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {newProject,estimate,bom,validate} from './model.mjs';
let cases=0;
for(const rotation of [0,90,180,270])for(const [w,h,d] of [[900,800,1900],[1900,1100,2100],[2200,1350,2300]])for(const finish of ['sand','walnut','sage']){
 const project=newProject('bedroom'),p={...project.pieces.find(q=>q.type==='bed'),x:100,z:120,w,h,d,rotation,finish};project.pieces=[p];project.room={w:6000,d:6000,h:3000};assert.deepEqual(validate(project),[]);
 const before=JSON.stringify([project,estimate(project),bom(project)]),pure=geometry(project,null,.58,{styledFurniture:false}).filter(f=>f.id===p.id),style=geometry(project,null,.58,{styledFurniture:true}).filter(f=>f.id===p.id),detail=detailGeometry(project,{focusId:p.id});
 assert.deepEqual(style.filter(f=>!f.part?.startsWith('bed-bedding-')),pure);
 const cs=pure.filter(f=>f.part?.startsWith('bed-headboard-channel-'));const N=Math.max(3,Math.min(6,Math.floor(w/280)));assert.equal(new Set(cs.map(f=>f.part)).size,N);
 const gap=Math.min(18,w*.025,d*.025),headD=Math.min(125,d*.085),leg=Math.min(105,h*.115),sw=rotation%180!==0,tx=p.x+(sw?d:w)/2,tz=p.z+(sw?w:d)/2,ca=Math.cos(rotation*Math.PI/180),sa=Math.sin(rotation*Math.PI/180);
 const local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
 const frame=pure.filter(f=>f.part==='bed-headboard-frame').flatMap(f=>f.vs.map(local));const crest=Math.max(...frame.map(v=>v[1])),shoulders=Math.max(...frame.filter(v=>Math.abs(v[0])>=w*.43).map(v=>v[1]));assert.ok(Math.abs(crest-h)<1e-6&&shoulders<crest-Math.min(h*.03,w*.01),'The authentic headboard crest reaches measured height, with rounded shoulders');
 for(let i=0;i<N;i++){
   const fs=cs.filter(f=>f.part==='bed-headboard-channel-'+i),vs=fs.flatMap(f=>f.vs.map(local)),channelW=(w-2*gap)/N,mid=-w/2+gap+channelW*(i+.5);assert.ok(fs.length>=160);
   for(const [x,y,z] of vs){assert.ok(Math.abs(x-mid)<=channelW/2+1e-6);assert.ok(y>=leg+gap-1e-6&&y<=h-gap+1e-6);assert.ok(z>=-d/2+headD*.265-1e-6&&z<=-d/2+headD*.995+1e-6)}
   // The back actually touches the 30%-depth attachment frame; broad front is crowned.
   const range=vs.reduce(([lo,hi],v)=>[Math.min(lo,v[2]),Math.max(hi,v[2])],[Infinity,-Infinity]);assert.ok(range[0]<-d/2+headD*.30&&range[1]>-d/2+headD*.98);
   const front=fs.filter(f=>f.vn?.some(n=>n[0]*sa+n[2]*ca>.9));assert.ok(front.length>20);
   for(const f of fs){assert.equal(f.material,4);for(const n of f.vn)assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6)}
 }
 assert.ok(detail.faces.some(f=>f.part?.startsWith('bed-headboard-channel-')));
 assert.equal(JSON.stringify([project,estimate(project),bom(project)]),before);
 cases++;
}
console.log('PASS',cases,'tailored headboard cases: exact bounded existing part IDs, actual attachment, crowned fronts, normals, rotations, model/BOM/quote and optional style invariant');
