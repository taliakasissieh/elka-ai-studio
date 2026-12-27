import {claddingFixturePosition} from './cladding-fixture.mjs';
import assert from 'node:assert/strict';
import {geometry,detailGeometry} from './render.mjs';
import {glazingProfilePlan,applyEdit,validate,estimate,bom,INTERIOR_TYPES,interiorFor} from './model.mjs';
let cases=0,panes=0;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const dimensions={wardrobe:[1400,600,2400],display:[1000,420,2200],shelving:[1200,400,1800],wall:[800,350,720],base:[800,600,820],drawer:[800,600,820],tall:[900,600,2000],sideboard:[1200,480,800],bedside:[600,400,600],dresser:[1200,500,900],'floating-media':[1200,450,600],'dressing-island':[1200,700,850]};
for(const type of INTERIOR_TYPES.filter(t=>!['shoe-storage','blind-corner-base','room-divider'].includes(t)))for(const rotation of [0,90,180,270]){
 const [w,d,h]=dimensions[type],piece={id:'glass',type,w,d,h,...(type==='floating-media'?claddingFixturePosition({w:6000,d:6000},rotation,1400,d):{x:1400,z:1700}),rotation,finish:'walnut',...(type==='wall'?{y:1450}:type==='floating-media'?{y:250}:{})};
 piece.interior={...interiorFor(piece),front:'glass',shelves:2,drawers:0,hanging:'none'};
 const project={id:'glass-render',kind:'living',name:'Glass appearance',room:{w:6000,d:6000,h:3500,features:[{id:'window',type:'window',wall:'north',offsetMm:600,widthMm:1200,sillMm:900,heightMm:1200}]},pieces:[piece,{id:'mirror',type:'vanity',x:4000,z:4000,w:1200,d:500,h:1800,rotation:0,finish:'oak'}]},baseline=JSON.stringify([project,estimate(project),bom(project)]);
 assert.deepEqual(validate(project),[]);assert.deepEqual(applyEdit(project,{op:'update',id:piece.id,patch:{glazingProfile:'standard'}}),project);
 for(const profile of ['bronze-smoked','soft-frosted']){
  const custom=applyEdit(project,{op:'update',id:piece.id,patch:{glazingProfile:profile}}),appearance=glazingProfilePlan(custom.pieces[0]),snapshot=JSON.stringify([custom,estimate(custom),bom(custom)]);
  assert.equal(estimate(custom).total,estimate(project).total);assert.ok(estimate(custom).unquotedGlazingProfiles.some(p=>p.id===piece.id));assert.deepEqual(bom(custom).panels,bom(project).panels);
  for(const options of [{},{operations:{glass:{door:.5,doorParts:['door-1']}}},{operations:{glass:{door:1}}},{inspectId:'glass'}]){
   const opts={...options,fullWalls:true,styledFurniture:false},a=geometry(project,null,.58,opts),b=geometry(custom,null,.58,opts);assert.equal(a.length,b.length);let count=0;
   for(let i=0;i<a.length;i++){const old=a[i],next=b[i];if(old.material===5&&old.id===piece.id){const {c,glazing,...rest}=next,{c:legacyColor,...oldRest}=old;assert.deepEqual(rest,oldRest);assert.deepEqual(c,rgb(appearance.color));assert.deepEqual(glazing,{profile,treatment:appearance.treatment,opacity:appearance.opacity,roughness:appearance.roughness});count++;}else assert.deepEqual(next,old);}
   assert.equal(count===0,options.inspectId==='glass');panes+=count;cases++;
   const detail=detailGeometry(custom,{focusId:'glass',...options}).faces;assert.deepEqual(detail,b.filter(f=>f.id==='glass'));
  }
  assert.deepEqual(applyEdit(custom,{op:'update',id:piece.id,patch:{glazingProfile:'standard'}}),project);assert.equal(JSON.stringify([project,estimate(project),bom(project)]),baseline);assert.equal(JSON.stringify([custom,estimate(custom),bom(custom)]),snapshot);
 }
}
console.log('PASS',cases,'actual glazing geometry poses;',panes,'glass faces recolored only; all exact vertices, normals, IDs, frame edge cues, moving doors, unquoted options and non-glass/window/mirror surfaces preserved');
