import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom,bounds} from './model.mjs';
import {geometry} from './render.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
const rounded=x=>Math.round(x*1e5)/1e5;
const vertices=f=>f.flatMap(x=>x.vs);
const cloud=f=>vertices(f).map(v=>v.map(rounded).join(',')).sort();
const envelope=f=>[0,1,2].map(i=>[Math.min(...vertices(f).map(v=>v[i])),Math.max(...vertices(f).map(v=>v[i]))].map(rounded));
const pieceProject=(rotation=0,front='hinged')=>applyEdit(newProject('custom'),{op:'add',piece:{id:'motion-wardrobe',type:'wardrobe',x:1200,z:1200,rotation,interior:{front,shelves:2,drawers:2,hanging:'short',panelMm:18}}});
const moving=part=>/^door-\d+$|^drawer-\d+$|^drawer-front-\d+$/.test(part||'');
const group=(faces,part)=>faces.filter(f=>f.part===part);
function transformed(f,p,t){
  const b=bounds(p),cx=b.x+b.w/2,cz=b.z+b.d/2,a=p.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return f.map(face=>({...face,vs:face.vs.map(([X,Y,Z])=>{
    let x=(X-cx)*c-(Z-cz)*s,z=(X-cx)*s+(Z-cz)*c;
    if(t.kind==='translate')z+=t.dz;
    else {const dx=x-t.pivotX,dz=z-t.pivotZ,ca=Math.cos(t.angleRadians),sa=Math.sin(t.angleRadians);x=t.pivotX+dx*ca+dz*sa;z=t.pivotZ-dx*sa+dz*ca;}
    return [cx+x*c+z*s,Y,cz-x*s+z*c];
  })}));
}
test('actual door hinge and drawer travel meshes follow canonical transforms at 0, .25, .5, 1; all rotations',()=>{
 for(const rotation of [0,90,180,270])for(const front of ['hinged','glass']){
  const project=pieceProject(rotation,front),p=project.pieces[0],before=JSON.stringify(project),price=estimate(project),cut=bom(project);
  const base=geometry(project,null,.58).filter(f=>f.id===p.id);
  for(const amount of [0,.25,.5,1]){
    const state={door:amount,drawer:amount},move=cabinetOperationPlan(p,state);
    const actual=geometry(project,null,.58,{operations:{[p.id]:state}}).filter(f=>f.id===p.id);
    assert.deepEqual(actual.filter(f=>!moving(f.part)),base.filter(f=>!moving(f.part)),'stationary carcass, shelves, rails changed');
    for(const part of [...move.doors.map(d=>d.part),...move.drawers.flatMap(d=>[d.part,d.frontPart])]){
      const src=group(base,part),dst=group(actual,part),t=move.transforms[part];
      assert.ok(src.length&&dst.length,part);
      if(!t)assert.deepEqual(dst,src,part+' closed mesh changed');
      else if(/^drawer-\d+$/.test(part)){
        // Opened body may use an illustrative hollow envelope, but exact outer dimensions and travel preserved.
        assert.deepEqual(envelope(dst),envelope(transformed(src,p,t)),part+' actual drawer travel bounds');
        assert.ok(dst.length>=6);
      }else assert.deepEqual(cloud(dst),cloud(transformed(src,p,t)),part+' actual hinge/front vertex travel');
    }
    assert.equal(JSON.stringify(project),before);assert.deepEqual(estimate(project),price);assert.deepEqual(bom(project),cut);
  }
 }
});
test('individually operated leaf/drawer does not move unselected parts; unsupported/open fronts safe',()=>{
 const project=pieceProject(),p=project.pieces[0],base=geometry(project,null,.58),state={door:.5,drawer:1,doorParts:['door-1'],drawerParts:['drawer-2']};
 const moved=geometry(project,null,.58,{operations:{[p.id]:state}});
 assert.deepEqual(group(moved,'door-2'),group(base,'door-2'));
 assert.deepEqual(group(moved,'drawer-1'),group(base,'drawer-1'));
 assert.notDeepEqual(group(moved,'door-1'),group(base,'door-1'));
 assert.notDeepEqual(group(moved,'drawer-front-2'),group(base,'drawer-front-2'));
 const open=pieceProject(0,'open'),o=geometry(open,null,.58,{operations:{[p.id]:{door:1,drawer:1}}});
 assert.ok(!o.some(f=>/^door-\d+$/.test(f.part||'')));
 assert.ok(cabinetOperationPlan(open.pieces[0],{drawer:1}).drawers.length===2);
});
test('operation collision warning is view advisory and cannot affect model/price/BOM',()=>{
 let project=pieceProject();
 project=applyEdit(project,{op:'add',piece:{id:'neighbor',type:'bench',x:1200,z:1850,w:1200,h:480,d:450}});
 assert.deepEqual(validate(project),[]);
 const before=JSON.stringify(project),q=estimate(project),m=bom(project),r=cabinetOperationClearance(project,'motion-wardrobe',{door:1,drawer:1});
 assert.ok(r.approximate);assert.ok(r.warnings.some(w=>w.code==='POSSIBLE_NEIGHBOR_SWEEP'&&w.targetId==='neighbor'));
 assert.equal(JSON.stringify(project),before);assert.deepEqual(estimate(project),q);assert.deepEqual(bom(project),m);
});
