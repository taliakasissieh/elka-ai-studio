import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,partitionPlan} from './model.mjs';
import {buildProjectsQuote,quoteCostGroups,projectsQuoteCsv} from './projects-quote.mjs';
import {compareDesigns} from './design-critique.mjs';
test('family totals are exact canonical priced references, sorted by amount without charging excluded supply',()=>{
 for(const kind of ['kitchen','wardrobe','bedroom','living','dining','office','dressing','entryway','laundry','custom','full']){
  const p=newProject(kind),snapshot=JSON.stringify(p),q=buildProjectsQuote(p,7000),g=quoteCostGroups(q.lines);
  assert.equal(g.reduce((n,x)=>n+Math.round(x.amount*100),0),Math.round(q.total*100));
  assert.equal(g.reduce((n,x)=>n+x.count,0),q.lines.length);
  assert.equal(g.reduce((n,x)=>n+x.excludedCount,0),q.lines.filter(x=>x.priceStatus==='excluded').length);
  assert.ok(g.every((x,i)=>!i||g[i-1].amount>=x.amount));
  for(const x of g){const rows=q.lines.filter(l=>l.type===x.type);
   assert.equal(x.amount,Math.round(rows.filter(l=>l.priceStatus!=='excluded').reduce((a,b)=>a+b.amount,0)*100)/100);
   assert.deepEqual(x.scopeCodes,[...new Set(rows.flatMap(l=>[...l.excludedItems,...l.unquotedOptions,...l.furnishingExclusions].map(r=>r.reason)))].sort());
   assert.equal(x.count,rows.length);
  }
  assert.equal(JSON.stringify(p),snapshot);
 }
});
test('actual custom divider has exact opening geometry and unquoted scope in quote lines, CSV and same-layout comparison',()=>{
 let p=newProject('custom');p=applyEdit(p,{op:'add',piece:{id:'shelf',type:'shelving',x:0,z:0,w:1200,h:2400,d:600,finish:'oak',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18}}});
 const q=applyEdit(p,{op:'update',id:'shelf',patch:{partitionCenterMm:500}}),before=buildProjectsQuote(p,7000),after=buildProjectsQuote(q,7000),g=quoteCostGroups(after.lines);
 assert.deepEqual(partitionPlan(q.pieces[0]),{centerMm:500,thicknessMm:18,leftClearMm:473,rightClearMm:673});assert.equal(before.total,after.total);
 assert.equal(after.lines[0].partitionCenterMm,500);assert.equal(after.scopeIncomplete,true);assert.equal(after.budget.fullStatus,'unknown');
 assert.deepEqual(g[0].scopeCodes,['CUSTOM_VERTICAL_PARTITION_CONFIGURATION_UNQUOTED']);
 const csv=projectsQuoteCsv(after);assert.match(csv,/"partition_center_from_left_mm"/);assert.match(csv,/"CUSTOM_VERTICAL_PARTITION_CONFIGURATION_UNQUOTED"/);
 const pair=compareDesigns([{id:'a',project:p},{id:'b',project:q}]).pairs[0];assert.equal(pair.distinction,'same-layout-different-configuration');assert.equal(pair.distinctSpatialPlan,false);
});
