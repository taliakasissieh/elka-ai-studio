import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,duplicateComponent,sectionalHandFor,sectionalPlan,sectionalPlanFootprints,bounds,estimate,bom,hasUnquotedOptions,validate} from './model.mjs';
import {reviewProject} from './review.mjs';
const empty=()=>({...newProject('custom'),room:{w:8000,d:8000,h:3500},pieces:[]});
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const patch=(p,id,value)=>applyEdit(p,{op:'update',id,patch:{sectionalHand:value}});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('actual chaise and sofa slabs mirror exactly; conservative bounds and demonstration subtotal unchanged',()=>{
 for(const [w,d,h] of [[200,180,150],[200,2500,3000],[3500,180,150],[2900,1750,850],[3500,2500,3000]])for(const rotation of [0,90,180,270]){
  const p=add(empty(),{id:'s',type:'sectional',x:1000,z:1000,w,d,h,rotation}),before=JSON.stringify([p,estimate(p),bom(p)]),q=patch(p,'s','right'),a=sectionalPlan(p.pieces[0]),b=sectionalPlan(q.pieces[0]),bound=bounds(p.pieces[0]);
  assert.equal(a.hand,'left');assert.equal(b.hand,'right');assert.equal(a.mirrorX,1);assert.equal(b.mirrorX,-1);near(a.chaiseW,w*.38);near(a.mainD,d*.55);near(a.chaiseX,-b.chaiseX);near(a.mainX,-b.mainX);
  for(const key of ['baseChaise','baseSofa'])assert.deepEqual({...a[key],x:-a[key].x},b[key]);
  assert.deepEqual(bounds(q.pieces[0]),bound);assert.deepEqual({...q.pieces[0],sectionalHand:undefined},{...p.pieces[0],sectionalHand:undefined});
  for(const piece of [p.pieces[0],q.pieces[0]]){
   const f=sectionalPlanFootprints(piece),plan=sectionalPlan(piece),sw=rotation%180!==0;
   assert.equal(f.length,2);assert.deepEqual(f.map(r=>r.part),['sectional-base-chaise','sectional-base-sofa']);
   for(let i=0;i<f.length;i++){const r=f[i],m=i?plan.baseSofa:plan.baseChaise;near(r.w,sw?m.d:m.w);near(r.d,sw?m.w:m.d);assert.ok(r.x>=bound.x-1e-8&&r.x+r.w<=bound.x+bound.w+1e-8&&r.z>=bound.z-1e-8&&r.z+r.d<=bound.z+bound.d+1e-8);}
   const gap=sw?Math.max(f[0].z-f[1].z-f[1].d,f[1].z-f[0].z-f[0].d):Math.max(f[0].x-f[1].x-f[1].w,f[1].x-f[0].x-f[0].w);near(gap,3);
  }
  const orig=estimate(p),quote=estimate(q);assert.equal(orig.total,quote.total);assert.equal(orig.items[0].amount,quote.items[0].amount);assert.deepEqual(quote.unquotedSectionalHands,[{id:'s',type:'sectional',sectionalHand:'right',reason:'SECTIONAL_HAND_CONFIGURATION_UNQUOTED'}]);assert.equal(quote.items[0].sectionalHandPriceStatus,'unquoted-sectional-hand');assert.equal(hasUnquotedOptions(quote),true);
  const parts=bom(q);assert.equal(parts.panels.length,0);assert.equal(parts.nativeImportVerified,false);assert.equal(parts.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.deepEqual(parts.pieces[0].sectionalHand.baseChaise,b.baseChaise);assert.ok(parts.issues.some(x=>x.code==='SECTIONAL_HAND_CONFIGURATION_TEMPLATE_REQUIRED'));assert.ok(parts.issues.some(x=>x.code==='ASSEMBLY_TEMPLATE_REQUIRED'));
  assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);assert.deepEqual(patch(q,'s','left'),p);assert.deepEqual(estimate(patch(q,'s','left')),orig);assert.deepEqual(bom(patch(q,'s','left')),bom(p));
 }
});
test('explicit saved left has legacy estimate and BOM; invalid hand/type rejected, action left normalizes absence',()=>{
 const p=add(empty(),{id:'s',type:'sectional',x:1000,z:1000}),q=add(empty(),{id:'s',type:'sectional',x:1000,z:1000,sectionalHand:'left'});assert.ok(!Object.hasOwn(q.pieces[0],'sectionalHand'));
 const saved={...p,pieces:[{...p.pieces[0],sectionalHand:'left'}]};assert.deepEqual(validate(saved),[]);assert.equal(sectionalHandFor(saved.pieces[0]),'left');assert.deepEqual(estimate(saved),estimate(p));assert.deepEqual(bom(saved),bom(p));
 for(const v of ['center','LEFT',null,1,true,{},undefined])assert.throws(()=>patch(p,'s',v),/sectional hand/);
 const sofa=add(empty(),{id:'s',type:'sofa',x:1000,z:1000});assert.equal(sectionalHandFor(sofa.pieces[0]),null);assert.equal(sectionalPlan(sofa.pieces[0]),null);assert.deepEqual(sectionalPlanFootprints(sofa.pieces[0]),[]);for(const v of ['left','right']){assert.throws(()=>patch(sofa,'s',v),/sectional hand/);assert.throws(()=>add(empty(),{id:'s',type:'sofa',x:1000,z:1000,sectionalHand:v}),/sectional hand/);}
});
test('duplicate, rotate, resize and move preserve right chaise and distinct quote flags; collision remains full rectangle',()=>{
 const p=add(empty(),{id:'s',type:'sectional',x:1000,z:1000,sectionalHand:'right'}),q=duplicateComponent(p,'s','copy');assert.equal(q.pieces[1].sectionalHand,'right');assert.deepEqual(estimate(q).unquotedSectionalHands.map(x=>x.id),['s','copy']);assert.equal(bom(q).issues.filter(x=>x.code==='SECTIONAL_HAND_CONFIGURATION_TEMPLATE_REQUIRED').length,2);
 const r=applyEdit(p,{op:'update',id:'s',patch:{x:2000,z:1800,w:2500,d:1500,rotation:90}});assert.equal(r.pieces[0].sectionalHand,'right');near(sectionalPlan(r.pieces[0]).chaiseW,950);assert.deepEqual(bom(r).pieces[0].position,{x:2000,z:1800,y:0});assert.throws(()=>applyEdit(r,{op:'update',id:'s',patch:{w:199}}),/dimensions/);
 assert.throws(()=>add(p,{id:'c',type:'chair',x:1050,z:2550,w:200,d:180}),/overlap/);
});
test('right hand budget unknown alone and combined with other unquoted categories',()=>{
 const p=add(empty(),{id:'s',type:'sectional',x:1000,z:1000,sectionalHand:'right'}),r=reviewProject(p,10000);assert.ok(r.checks.some(c=>c.code==='UNQUOTED_SECTIONAL_HAND'));assert.ok(r.checks.some(c=>c.code==='BUDGET_INCOMPLETE'&&c.completePrice===false));assert.ok(!r.checks.some(c=>c.code==='BUDGET_WITHIN'));assert.ok(reviewProject(p,1).checks.some(c=>c.code==='BUDGET_OVER'&&c.completePrice===false));
 const q=add(p,{id:'t',type:'coffee-table',x:5000,z:5000,tableProfile:'rounded'}),quote=estimate(q);assert.equal(quote.unquotedTableProfiles.length,1);assert.equal(quote.unquotedSectionalHands.length,1);assert.equal(hasUnquotedOptions(quote),true);assert.ok(reviewProject(q,10000).checks.some(c=>c.code==='BUDGET_INCOMPLETE'));
});
