import test from 'node:test';
import assert from 'node:assert/strict';
import {planOptions} from './planner.mjs';
import {validate,estimate,bom,bounds,hasUnquotedOptions,applyEdit} from './model.mjs';
import {reviewProject} from './review.mjs';
import {createProjectShelf} from './project-shelf.mjs';

const dims=[['kitchen',5000,4000],['wardrobe',5000,4000],['dressing',5000,4000],['bedroom',5500,4500],['living',6000,5000],['dining',5500,5000],['office',5000,4000],['entryway',4500,3500]];
const overlap=(a,n,b,m)=>a<b+m&&b<a+n;
function floorGap(project,p,direction){
 const b=bounds(p),r=project.room,others=[...project.pieces.filter(q=>q.id!==p.id&&(q.y??0)===0&&q.type!=='wall').map(bounds),...r.columns],gap={north:b.z,south:r.d-b.z-b.d,west:b.x,east:r.w-b.x-b.w};
 for(const q of others){
  if(overlap(b.x,b.w,q.x,q.w)){
   if(q.z+q.d<=b.z)gap.north=Math.min(gap.north,b.z-q.z-q.d);
   if(q.z>=b.z+b.d)gap.south=Math.min(gap.south,q.z-b.z-b.d);
  }
  if(overlap(b.z,b.d,q.z,q.d)){
   if(q.x+q.w<=b.x)gap.west=Math.min(gap.west,b.x-q.x-q.w);
   if(q.x>=b.x+b.w)gap.east=Math.min(gap.east,q.x-b.x-b.w);
  }
 }
 return gap[direction];
}
function audit(brief,result){
 assert.ok(result.length<=3);
 const signatures=new Set();let rows=0;
 for(const o of result){
  const p=o.project,r=reviewProject(p);
  assert.deepEqual(validate(p),[]);
  assert.deepEqual(p.room.columns,brief.columns);
  assert.deepEqual(p.room.features,brief.features);
  assert.deepEqual([p.room.w,p.room.d,p.room.h],[brief.w,brief.d,brief.h]);
  assert.ok([0,90,180,270].includes(o.review.orientationDegrees));
  assert.equal(o.review.measuredColumns,brief.columns.length);
  assert.deepEqual(o.estimate,estimate(p));
  assert.equal(o.review.withinBudget,brief.budget==null?null:o.estimate.total>brief.budget?false:(hasUnquotedOptions(o.estimate)||o.estimate.excludedItems.some(x=>['wall-cladding','floating-media','room-divider','platform-bed'].includes(x.type)))?null:true);
  assert.ok(o.review.clearances.length);
  for(const row of o.review.clearances){
   const piece=p.pieces.find(q=>q.id===row.component);
   assert.ok(piece,'clearance references a real editable piece');
   const trueReview=r.clearances.find(q=>q.pieceId===row.component&&q.direction===row.side);
   const floor=floorGap(p,piece,row.side);
   assert.ok(row.gapMm===floor||row.gapMm===trueReview?.mm,'actual rather than pre-column clearance');
   assert.ok(row.meetsPlanningMinimum&&row.gapMm>=row.planningMinimumMm);
   rows++;
  }
  assert.ok(!r.checks.some(q=>q.severity==='error'||q.severity==='warning'&&q.targetType==='column'),'no accepted collision or column operation sweep');
  const actualBom=bom(p);
  assert.equal(actualBom.pieces.length,p.pieces.length);
  assert.ok(!actualBom.pieces.some(q=>brief.columns.some(c=>c.id===q.id)));
  assert.ok(!actualBom.panels.some(q=>brief.columns.some(c=>c.id===q.pieceId)));
  const sig=JSON.stringify(p.pieces.map(({id,...v})=>v).sort((a,b)=>a.x-b.x||a.z-b.z||a.type.localeCompare(b.type)));
  assert.ok(!signatures.has(sig),'prepared alternatives must differ geometrically');
  signatures.add(sig);
 }
 return rows;
}
test('independent actual guided site-column sweep: exact architectural data, prices, directional rows and factory boundary',()=>{
 let briefs=0,options=0,rows=0;
 for(const [kind,w,d] of dims)for(const style of ['warm','luxury'])for(const [x,z] of [[Math.floor(w*.37),Math.floor(d*.38)],[Math.floor(w*.70),Math.floor(d*.55)],[w-350,d-350]]){
  const brief={kind,w,d,h:2700,style,budget:7600,features:[],columns:[{id:'survey-fixed-1',x,z,w:300,d:300}]},result=planOptions(brief);
  briefs++;options+=result.length;rows+=audit(brief,result);
 }
 assert.ok(options>45,'substantial actual alternatives across the fixture sweep');
 console.log('Independent guided fixed-column sweep:',briefs,'briefs,',options,'actual layouts,',rows,'recomputed clearance rows');
});
test('actual generated kitchen candidate remains exact editable state through save and ordinary finish edit',()=>{
 const brief={kind:'kitchen',style:'warm',w:5000,d:4000,h:2700,budget:7000,features:[{id:'win-1',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},{id:'door-1',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}],columns:[{id:'project-survey-1',x:2200,z:1000,w:300,d:300}]};
 const results=planOptions(brief);assert.ok(results.length>0);audit(brief,results);
 const chosen=results[0].project,old=structuredClone(chosen),piece=chosen.pieces.find(q=>q.finish!=='white'),edited=applyEdit(chosen,{op:'update',id:piece.id,patch:{finish:'white'}});
 assert.deepEqual(edited.room,chosen.room);assert.deepEqual(chosen,old);
 const map=new Map(),storage={get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))},shelf=createProjectShelf(storage);
 const saved={project:edited,history:[chosen],future:[],budget:brief.budget};
 shelf.save(saved);assert.deepEqual(shelf.load(edited.id),saved);
 const copy=shelf.duplicate(edited.id,'guided-survey-copy',' copy');assert.deepEqual(copy.project.room,edited.room);assert.deepEqual(copy.project.pieces,edited.pieces);assert.deepEqual(copy.history,[]);
});
