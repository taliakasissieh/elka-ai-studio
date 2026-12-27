import assert from 'node:assert/strict';
import {newProject,validate,lightingPlan,estimate,bom} from './model.mjs';
import {geometry,detailGeometry} from './render.mjs';
import {cabinetLightingVisible,cabinetLedSources} from './pbr.mjs';
let checked=0;
for(const front of ['open','glass','hinged','sliding','sliding-mirror'])for(const rotation of [0,90,180,270]){
 const q=newProject('wardrobe'),p={...q.pieces[0],x:800,z:800,w:1600,d:650,h:2300,finish:'walnut',rotation,interior:{front,shelves:2,drawers:0,hanging:'short',panelMm:18},lighting:'vertical-led'},project={...q,room:{w:6000,d:5000,h:2800},pieces:[p]};
 assert.deepEqual(validate(project),[]);const plan=lightingPlan(p);assert.ok(plan?.segments.length);
 const off={...project,pieces:[{...p,lighting:'none'}]},before=JSON.stringify(project),closed=geometry(project,null,.58),baseline=geometry(off,null,.58),added=closed.filter(f=>f.part?.startsWith('led-'));
 assert.deepEqual(closed.filter(f=>!f.part?.startsWith('led-')),baseline,'non-light geometry identical');
 assert.equal(added.length,plan.segments.length);const a=rotation*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),tx=p.x+(rotation%180?p.d:p.w)/2,tz=p.z+(rotation%180?p.w:p.d)/2,local=([x,y,z])=>[(x-tx)*ca-(z-tz)*sa,y,(x-tx)*sa+(z-tz)*ca];
 for(const seg of plan.segments){const f=added.find(f=>f.part===seg.part),s=seg.side==='left'?1:-1;assert.ok(f&&f.material===16&&f.id===p.id);assert.equal(f.vs.length,4);const ls=f.vs.map(local);for(const [x,y,z]of ls){assert.ok(Math.abs(x-seg.x-s*.08)<1e-6);assert.ok(Math.abs(y-seg.y0)<1e-6||Math.abs(y-seg.y1)<1e-6);assert.ok(Math.abs(Math.abs(z-seg.z)-seg.widthMm/2)<1e-6);assert.ok(Math.abs(x)<=p.w/2&&y>=0&&y<=p.h&&Math.abs(z)<=p.d/2);}assert.ok(Math.abs(f.n[0]-s*ca)<1e-6&&Math.abs(f.n[2]+s*sa)<1e-6);}
 const transparent=['open','glass'].includes(front);assert.equal(cabinetLightingVisible(p),transparent);assert.equal(cabinetLightingVisible(p,{[p.id]:{door:0}},p.id),transparent);assert.equal(cabinetLightingVisible(p,undefined,p.id),true);
 const operations={[p.id]:{door:1,doorParts:['door-1']}};assert.equal(cabinetLightingVisible(p,operations),true);const moved=geometry(project,null,.58,{operations});assert.deepEqual(moved.filter(f=>f.part?.startsWith('led-')),added,'doors move, LED stays stationary');
 const detail=detailGeometry(project,{focusId:p.id,operations});assert.equal(detail.faces.filter(f=>f.part?.startsWith('led-')).length,added.length);assert.equal(cabinetLedSources(p).length,2);assert.ok(cabinetLedSources(p).every(x=>x.coverage>0&&x.coverage<=1));
 assert.deepEqual(bom(project).panels,bom(off).panels,'LED adds no panels');assert.equal(JSON.stringify(project),before);checked++;
}
console.log('PASS canonical LED exact gable surface segments, 20 front/rotation cases, closed/open/inspect gating, stationary line through opening and identical other geometry/BOM panels');
