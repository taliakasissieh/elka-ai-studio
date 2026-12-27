import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,doorHingeFor,interiorPlan,bounds,estimate,bom,validate} from './model.mjs';
import {geometry,detailGeometry,resolveOperationFace} from './render.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const door=f=>f.id==='cab'&&f.part==='door-1';
const onlyGeometry=faces=>faces.map(({grip,...f})=>f);
test('single hinge right reverses only actual leaf transform and timber grip cue; stable parts, all rotations and actual detail camera',()=>{
 let checks=0;
 for(const type of ['base','wall','wardrobe'])for(const front of ['hinged','glass'])for(const rotation of [0,90,180,270]){
  const left=applyEdit(newProject('custom'),{op:'add',piece:{id:'cab',type,w:600,x:1200,z:1200,rotation,finish:'walnut',interior:{front,shelves:2,drawers:0,hanging:'none',panelMm:18}}});
  const right=applyEdit(left,{op:'update',id:'cab',patch:{doorHinge:'right'}});
  const reset=applyEdit(right,{op:'update',id:'cab',patch:{doorHinge:'left'}});
  assert.deepEqual(reset,left);assert.deepEqual(validate(right),[]);const p=right.pieces[0],l=left.pieces[0];
  assert.equal(doorHingeFor(l),'left');assert.equal(doorHingeFor(p),'right');
  assert.deepEqual(interiorPlan(l),interiorPlan(p));
  const q=estimate(right),m=bom(right),snapshot=JSON.stringify(right);assert.equal(q.total,estimate(left).total);assert.equal(q.unquotedDoorHinges.length,1);assert.equal(m.panels.length,bom(left).panels.length);
  const leftClosed=geometry(left,null,.58),rightClosed=geometry(right,null,.58);
  assert.deepEqual(onlyGeometry(rightClosed),onlyGeometry(leftClosed));
  assert.deepEqual(rightClosed.filter(f=>!door(f)),leftClosed.filter(f=>!door(f)));
  assert.equal(rightClosed.filter(door).length,6);
  assert.deepEqual(leftClosed.filter(door).filter(f=>f.grip).map(f=>f.grip),front==='glass'?[]:[2]);
  assert.deepEqual(rightClosed.filter(door).filter(f=>f.grip).map(f=>f.grip),front==='glass'?[]:[3]);
  const a=rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),b=bounds(p),tx=p.x+b.w/2,tz=p.z+b.d/2,local=([x,y,z])=>[(x-tx)*c-(z-tz)*s,y,(x-tx)*s+(z-tz)*c],world=([x,y,z])=>[tx+x*c+z*s,y,tz-x*s+z*c];
  const panel=interiorPlan(p).boxes.find(b=>b.part==='door-1');
  for(const hand of ['left','right']){
   const project=hand==='left'?left:right,closed=hand==='left'?leftClosed:rightClosed,sign=hand==='left'?-1:1;
   for(const fraction of [0,.37,1]){
    const state={door:fraction,doorParts:['door-1']},operations={cab:state},op=cabinetOperationPlan(project.pieces[0],state),h=op.doors[0],moved=geometry(project,null,.58,{operations}),part=moved.filter(door),old=closed.filter(door);
    near(h.pivotX,panel.x+sign*panel.w/2);near(h.pivotZ,panel.z+panel.d/2);near(h.maxAngleRadians,sign*Math.PI/2);
    assert.deepEqual(moved.filter(f=>!door(f)),closed.filter(f=>!door(f)));assert.equal(part.length,6);
    const theta=sign*Math.PI/2*fraction,cc=Math.cos(theta),ss=Math.sin(theta);
    for(let i=0;i<6;i++){
     const x=part[i];assert.equal(x.part,old[i].part);assert.equal(x.material,old[i].material);assert.equal(x.grip,old[i].grip);assert.deepEqual(x.edge,old[i].edge);
     for(let j=0;j<4;j++){const [u,v,w]=local(old[i].vs[j]),dx=u-h.pivotX,dz=w-h.pivotZ;const expected=world([h.pivotX+dx*cc+dz*ss,v,h.pivotZ-dx*ss+dz*cc]);x.vs[j].forEach((n,k)=>near(n,expected[k]));}
     near(Math.hypot(...x.n),1);
     const exp=[old[i].n[0]*cc+old[i].n[2]*ss,old[i].n[1],-old[i].n[0]*ss+old[i].n[2]*cc];x.n.forEach((n,k)=>near(n,exp[k]));
    }
    assert.deepEqual(resolveOperationFace(project,part[0]).part,'door-1');
    const detail=detailGeometry(project,{focusId:'cab',operations});assert.deepEqual(detail.faces.filter(door),part);
    near(detail.az,a+(fraction>.01?(hand==='left'?.38:-.38):.34));
    assert.ok(detail.faces.flatMap(f=>f.vs).every(v=>v.every((n,k)=>n>=detail.min[k]-1e-6&&n<=detail.max[k]+1e-6)));
    checks++;
   }
  }
  assert.equal(JSON.stringify(right),snapshot);assert.deepEqual(estimate(right),q);assert.deepEqual(bom(right),m);
 }
 assert.equal(checks,144);
});
