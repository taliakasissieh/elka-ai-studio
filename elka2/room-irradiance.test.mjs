import test from 'node:test';
import assert from 'node:assert/strict';
import {roomIrradianceSources} from './pbr.mjs';
import {newProject,estimate,bom,validate} from './model.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const room={x:5,y:2.7,z:4},camera={position:{x:.2,y:1.55,z:2}};
const directions={north:[0,0,1],south:[0,0,-1],west:[1,0,0],east:[-1,0,0]};
test('measured aperture irradiance uses exact physical aperture center, area and inward direction only',()=>{
  for(const [wall,dir] of Object.entries(directions)){
    const p={...newProject('custom'),room:{w:5000,d:4000,h:2700,features:[{id:'window',type:'window',wall,offsetMm:1000,widthMm:1200,sillMm:900,heightMm:1000}]}};
    assert.deepEqual(validate(p),[]);
    const old=JSON.stringify([p,estimate(p),bom(p)]),s=roomIrradianceSources(p,room,camera);
    assert.equal(s.length,2);assert.equal(s[0].kind,'measured-window');assert.equal(s[0].id,'window');
    const expected=wall==='north'?[1.6,1.4,-.025]:wall==='south'?[1.6,1.4,4.025]:wall==='west'?[-.025,1.4,1.6]:[5.025,1.4,1.6];
    s[0].position.toArray().forEach((n,i)=>near(n,expected[i]));s[0].normal.toArray().forEach((n,i)=>near(n,dir[i]));near(s[0].area,1.2);
    assert.equal(s[1].kind,'ceiling-bounce');assert.equal(JSON.stringify([p,estimate(p),bom(p)]),old);
  }
});
test('unmeasured conceptual light does not invent a window; bounded largest measured apertures only',()=>{
  const p=newProject('custom'),old=JSON.stringify(p);const unmeasured=roomIrradianceSources(p,room,camera);
  assert.deepEqual(unmeasured.slice(0,2).map(s=>s.kind),['ceiling-bounce','wall-bounce']);assert.ok(unmeasured.length<=3&&unmeasured.every(s=>s.kind.endsWith('-bounce')));assert.ok(unmeasured.every(s=>s.id===null));assert.equal(JSON.stringify(p),old);
  const x={...p,room:{...p.room,features:[
    {id:'small',type:'window',wall:'north',offsetMm:100,widthMm:500,heightMm:800,sillMm:900},
    {id:'medium',type:'window',wall:'south',offsetMm:1000,widthMm:1000,heightMm:1000,sillMm:900},
    {id:'large',type:'window',wall:'east',offsetMm:1000,widthMm:1800,heightMm:1200,sillMm:900}
  ]}};assert.deepEqual(validate(x),[]);const oldX=JSON.stringify(x);
  const measured=roomIrradianceSources(x,room,camera);assert.deepEqual(measured.map(s=>s.id),['large','medium',null]);assert.equal(JSON.stringify(x),oldX);
});

test('selected cabinet inspection studio fill follows actual component front, not installed hardware',async()=>{
  const {cabinetInspectionSources}=await import('./pbr.mjs');
  const {applyEdit,bounds,interiorFor}=await import('./model.mjs');
  for(const rotation of [0,90,180,270]){
    let project=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type:'wardrobe',x:600,z:600,rotation}});
    const piece=project.pieces[0],b=bounds(piece),before=JSON.stringify([project,estimate(project),bom(project)]);
    assert.deepEqual(cabinetInspectionSources(project,'missing',{},null),[]);
    assert.deepEqual(cabinetInspectionSources(project,'cab',{},null),[]);
    const [light]=cabinetInspectionSources(project,'cab',{cab:{door:1}},null);
    assert.equal(light.kind,'inspection-studio-fill');assert.equal(light.id,'cab');
    const a=rotation*Math.PI/180,front=[Math.sin(a),0,Math.cos(a)],fromCenter=piece.d/2000+.65;
    const expected=[(b.x+b.w/2)/1000+front[0]*fromCenter,piece.h*.58/1000,(b.z+b.d/2)/1000+front[2]*fromCenter];
    light.position.toArray().forEach((n,i)=>near(n,expected[i]));light.normal.toArray().forEach((n,i)=>near(n,-front[i]));
    near(light.area,piece.w*piece.h/1e6*.70);assert.equal(JSON.stringify([project,estimate(project),bom(project)]),before);
    const i=interiorFor(piece);project=applyEdit(project,{op:'update',id:'cab',patch:{interior:{...i,front:'glass'}}});
    assert.equal(cabinetInspectionSources(project,'cab',{},null).length,1);
  }
});
