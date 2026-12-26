import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLE_PROFILE_TYPES,tableProfileFor,tableProfilePlan,newProject,applyEdit,duplicateComponent,validate,bounds,estimate,bom,hasUnquotedOptions} from './model.mjs';
import {reviewProject} from './review.mjs';
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const empty=()=>({...newProject('custom'),room:{w:8000,d:8000,h:3500},pieces:[]});
const patch=(p,id,value)=>applyEdit(p,{op:'update',id,patch:{tableProfile:value}});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
function insideRounded(x,z,p,r){const a=Math.max(0,Math.abs(x)-(p.w/2-r)),b=Math.max(0,Math.abs(z)-(p.d/2-r));return Math.hypot(a,b)<=r+1e-8;}
test('rounded table profile changes only explicit manual finish shape, exact conservative footprint, baseline estimate and assembly review',()=>{
 for(const type of TABLE_PROFILE_TYPES)for(const rotation of [0,90,180,270])for(const [w,d,h] of [[200,180,150],[200,2500,3000],[3500,180,150],[1200,620,380],[2000,1000,750],[3500,2500,3000]]){
  const p=add(empty(),{id:'t',type,x:1000,z:1000,w,d,h,rotation}),before=JSON.stringify([p,estimate(p),bom(p)]),q=patch(p,'t','rounded'),c=q.pieces[0],plan=tableProfilePlan(c);
  assert.equal(tableProfileFor(p.pieces[0]),'rectangular');assert.equal(tableProfileFor(c),'rounded');assert.deepEqual(bounds(c),bounds(p.pieces[0]));assert.deepEqual({...c,tableProfile:undefined},{...p.pieces[0],tableProfile:undefined});
  near(plan.radiusMm,Math.min(350,Math.min(w,d)*.22));near(plan.topY,h);near(plan.legHeightMm+plan.topThicknessMm,h);assert.equal(plan.legs.length,4);assert.equal(plan.aprons.length,type==='dining-table'?2:0);
  for(const leg of plan.legs)for(let i=0;i<32;i++){const a=i*Math.PI*2/32;assert.ok(insideRounded(leg.x+leg.w/2*Math.cos(a),leg.z+leg.d/2*Math.sin(a),c,plan.radiusMm));}
  for(const apron of plan.aprons)for(const dx of [-1,1])for(const dz of [-1,1])assert.ok(insideRounded(apron.x+dx*apron.w/2,apron.z+dz*apron.d/2,c,plan.radiusMm));
  const a=estimate(p),b=estimate(q);assert.equal(a.total,b.total);assert.equal(a.items[0].amount,b.items[0].amount);assert.deepEqual(b.unquotedTableProfiles,[{id:'t',type,tableProfile:'rounded',reason:'ROUNDED_TABLE_MACHINING_UNQUOTED'}]);assert.equal(b.items[0].tableProfilePriceStatus,'unquoted-rounded-table-profile');assert.equal(hasUnquotedOptions(b),true);
  const parts=bom(q);assert.equal(parts.panels.length,0);assert.equal(parts.nativeImportVerified,false);assert.equal(parts.status,'PRELIMINARY_NOT_FOR_PRODUCTION');assert.equal(parts.pieces[0].tableProfile.radiusMm,plan.radiusMm);assert.ok(parts.issues.some(x=>x.code==='ROUNDED_TABLE_MACHINING_TEMPLATE_REQUIRED'));assert.ok(parts.issues.some(x=>x.code==='ASSEMBLY_TEMPLATE_REQUIRED'));
  assert.deepEqual(validate(JSON.parse(JSON.stringify(q))),[]);assert.equal(JSON.stringify([p,estimate(p),bom(p)]),before);assert.deepEqual(patch(q,'t','rectangular'),p);assert.deepEqual(estimate(patch(q,'t','rectangular')),a);assert.deepEqual(bom(patch(q,'t','rectangular')),bom(p));
 }
});
test('saved explicit rectangular legacy-compatible shape, add/restore normalization, invalid enum/type rejected atomically',()=>{
 const p=add(empty(),{id:'t',type:'coffee-table',x:1000,z:1000}),q=add(empty(),{id:'t',type:'coffee-table',x:1000,z:1000,tableProfile:'rectangular'});assert.ok(!Object.hasOwn(q.pieces[0],'tableProfile'));
 const saved={...p,pieces:[{...p.pieces[0],tableProfile:'rectangular'}]};assert.deepEqual(validate(saved),[]);assert.deepEqual(estimate(saved),estimate(p));assert.deepEqual(bom(saved),bom(p));assert.equal(tableProfileFor(saved.pieces[0]),'rectangular');
 for(const v of ['circle','oval',null,1,true,{},undefined])assert.throws(()=>patch(p,'t',v),/profile/);
 const chair=add(empty(),{id:'c',type:'chair',x:1000,z:1000});assert.equal(tableProfileFor(chair.pieces[0]),null);assert.equal(tableProfilePlan(chair.pieces[0]),null);for(const v of ['rounded','rectangular']){assert.throws(()=>patch(chair,'c',v),/profile/);assert.throws(()=>add(empty(),{id:'c',type:'chair',x:1000,z:1000,tableProfile:v}),/profile/);}
});
test('duplicate, resize, rotate and move preserve profile, distinct quote flags and preliminary position',()=>{
 const p=add(empty(),{id:'t',type:'dining-table',x:1000,z:1000,tableProfile:'rounded'}),q=duplicateComponent(p,'t','copy');assert.equal(q.pieces[1].tableProfile,'rounded');assert.deepEqual(estimate(q).unquotedTableProfiles.map(x=>x.id),['t','copy']);assert.equal(bom(q).issues.filter(x=>x.code==='ROUNDED_TABLE_MACHINING_TEMPLATE_REQUIRED').length,2);
 const r=applyEdit(p,{op:'update',id:'t',patch:{x:1400,z:1800,w:2400,d:1200,rotation:90}});assert.equal(r.pieces[0].tableProfile,'rounded');near(tableProfilePlan(r.pieces[0]).radiusMm,264);assert.deepEqual(bom(r).pieces[0].position,{x:1400,z:1800,y:0});assert.throws(()=>applyEdit(r,{op:'update',id:'t',patch:{w:199}}),/dimensions/);
});
test('rounded table retains rectangular collision reserve and incomplete budget, also when combined with other unquoted options',()=>{
 const p=patch(add(empty(),{id:'t',type:'dining-table',x:1000,z:1000,w:2000,d:1000}),'t','rounded');assert.throws(()=>add(p,{id:'c',type:'chair',x:2950,z:1950,w:200,d:180}),/overlap/);
 const q=reviewProject(p,7000);assert.ok(q.checks.some(x=>x.code==='UNQUOTED_TABLE_PROFILE'));assert.ok(q.checks.some(x=>x.code==='BUDGET_INCOMPLETE'&&x.completePrice===false));assert.ok(!q.checks.some(x=>x.code==='BUDGET_WITHIN'));
 const low=reviewProject(p,1);assert.ok(low.checks.some(x=>x.code==='BUDGET_OVER'&&x.completePrice===false));const r=add(p,{id:'wardrobe',type:'wardrobe',x:4000,z:0,w:1200,d:600,h:2400,interior:{front:'sliding-mirror',shelves:2,drawers:0,hanging:'long',panelMm:18},lighting:'vertical-led'});const quote=estimate(r);assert.equal(quote.unquotedTableProfiles.length,1);assert.equal(quote.unquotedLighting.length,1);assert.equal(quote.unquotedFronts.length,1);assert.equal(hasUnquotedOptions(quote),true);assert.ok(reviewProject(r,10000).checks.some(x=>x.code==='BUDGET_INCOMPLETE'));
});
