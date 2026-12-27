import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {materialMapKey} from './pbr-materials.mjs';
import {upholsteryProfilePlan,applyEdit,validate,estimate,bom} from './model.mjs';
const opts={styledFurniture:true},profiles=['linen-ivory','boucle-taupe','linen-charcoal'],supported=['sofa','sectional','lounge-chair'];
const dimensions={sofa:[2400,950,850],sectional:[2900,1750,850],'lounge-chair':[850,900,850]};
const cloth=f=>f.material===4&&!String(f.part||'').startsWith('sofa-styling-pillow-'),map=(f,p)=>materialMapKey(f.material,p,f.part),sameGeom=(a,b)=>{const {c:ac,...A}=a,{c:bc,...B}=b;assert.deepEqual(A,B)};
let cases=0,changedFaces=0;
for(const type of supported)for(const rotation of [0,90,180,270])for(const hand of type==='sectional'?['left','right']:['left'])for(const finish of ['walnut','oak']){
 const [w,d,h]=dimensions[type],piece={id:'seat',type,x:300,z:400,w,d,h,rotation,finish,...(type==='sectional'&&hand==='right'?{sectionalHand:hand}:{})},project={id:'upholstery-test',name:'Upholstery test',kind:'living',room:{w:6000,d:6000,h:3500},pieces:[piece]},before=JSON.stringify([project,estimate(project),bom(project)]),base=geometry(project,null,.58,opts).filter(f=>f.id===piece.id);
 assert.deepEqual(validate(project),[]);assert.equal(upholsteryProfilePlan(piece).profile,'standard');
 assert.deepEqual(applyEdit(project,{op:'update',id:piece.id,patch:{upholsteryProfile:'standard'}}),project);
 for(const profile of profiles){
  const next=applyEdit(project,{op:'update',id:piece.id,patch:{upholsteryProfile:profile}}),p=next.pieces[0],plan=upholsteryProfilePlan(p),old=JSON.stringify([next,estimate(next),bom(next)]),g=geometry(next,null,.58,opts).filter(f=>f.id===piece.id);assert.deepEqual(validate(next),[]);assert.equal(g.length,base.length);assert.equal(plan.profile,profile);assert.equal(plan.texture,profile.startsWith('boucle')?'boucle':'linen');
  assert.equal(estimate(next).total,estimate(project).total);assert.equal(bom(next).panels.length,bom(project).panels.length);
  const altFinish=applyEdit(next,{op:'update',id:p.id,patch:{finish:finish==='walnut'?'oak':'walnut'}}),alt=geometry(altFinish,null,.58,opts).filter(f=>f.id===p.id);
  let actual=0;
  for(let i=0;i<g.length;i++){
   const a=base[i],b=g[i];sameGeom(a,b);
   if(cloth(a)){assert.equal(map(b,p),plan.texture);assert.deepEqual(b.c,alt[i].c,'actual upholstery color independent of timber finish');if(JSON.stringify(a.c)!==JSON.stringify(b.c))actual++;}
   else{assert.deepEqual(a,b,'legs, noncloth and optional styling unchanged');assert.equal(map(a,piece),map(b,p),'existing map unchanged');}
  }
  assert.ok(actual>100);changedFaces+=actual;
  const pure=geometry(next,null,.58,{styledFurniture:false}).filter(f=>f.id===piece.id);assert.deepEqual(detailGeometry(next,{focusId:p.id}).faces,pure);
  assert.deepEqual(applyEdit(next,{op:'update',id:p.id,patch:{upholsteryProfile:'standard'}}),project);assert.equal(JSON.stringify([project,estimate(project),bom(project)]),before);assert.equal(JSON.stringify([next,estimate(next),bom(next)]),old);cases++;
 }
}
for(const type of ['chair','bed','bench','dining-table']){const piece={type,finish:'oak'};assert.equal(upholsteryProfilePlan(piece),null);assert.equal(materialMapKey(4,piece),type==='bench'?'boucle':'linen');}
assert.equal(materialMapKey(4), 'linen');assert.equal(materialMapKey(1,{type:'sofa',finish:'walnut',upholsteryProfile:'boucle-taupe'}),'walnut');
console.log('PASS',cases,'actual upholstery variants;',changedFaces,'changed fabric color faces, no geometry/material ID/noncloth/styling changes, exact local map selection, independent timber finish, right-hand sectional and canonical quote/BOM invariance');
