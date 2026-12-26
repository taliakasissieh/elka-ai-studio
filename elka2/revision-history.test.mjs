import test from 'node:test';import assert from 'node:assert/strict';
import {newProject,applyEdit,estimate,bom} from './model.mjs';
import {revisionDifference,revisionTimeline} from './revision-history.mjs';
const add=(p,piece)=>applyEdit(p,{op:'add',piece});
const upd=(p,id,patch)=>applyEdit(p,{op:'update',id,patch});
test('canonical diff distinguishes actual additions, removals, dimensions, placement, finish and interiors with exact priced delta',()=>{
 let p=newProject('custom');
 p=add(p,{id:'wardrobe',type:'wardrobe',x:300,z:0,w:1200,h:2400,d:600});
 p=add(p,{id:'seat',type:'chair',x:3000,z:2000});
 const original=JSON.stringify(p);
 let q=upd(p,'wardrobe',{w:1300,x:400,finish:'oak',interior:{shelves:4}});
 q=applyEdit(q,{op:'remove',id:'seat'});
 q=add(q,{id:'console',type:'console',x:2500,z:1000});
 const d=revisionDifference(p,q);
 assert.deepEqual(d.pieces.added.map(x=>x.after.id),['console']);assert.deepEqual(d.pieces.removed.map(x=>x.before.id),['seat']);
 assert.deepEqual(d.pieces.modified.map(x=>x.after.id),['wardrobe']);
 const fields=new Map(d.pieces.modified[0].changes.map(c=>[c.key,c]));
 for(const [k,x,y] of [['w',1200,1300],['x',300,400],['finish','walnut','oak']])assert.deepEqual(fields.get(k),{key:k,before:x,after:y});
 assert.ok(fields.has('shelves'));assert.equal(d.beforeTotal,estimate(p).total);assert.equal(d.afterTotal,estimate(q).total);assert.equal(d.delta,Math.round((estimate(q).total-estimate(p).total)*100)/100);
 assert.equal(JSON.stringify(p),original);assert.deepEqual(bom(p),bom(JSON.parse(original)));
});
test('actual measured opening/column changes with unchanged priced scope and name/room fields',()=>{
 let p=newProject('custom');
 p=applyEdit(p,{op:'room',patch:{features:[{id:'north-window',type:'window',wall:'north',offsetMm:1000,widthMm:1200,heightMm:1100,sillMm:900}],columns:[{id:'post',x:2000,z:2000,w:300,d:300}]}});
 const q=applyEdit(p,{op:'room',patch:{h:2800,features:[{...p.room.features[0],offsetMm:1200}],columns:[{...p.room.columns[0],w:400}]}});
 q.name='Revised measured room';
 const d=revisionDifference(p,q);
 assert.equal(d.delta,0);assert.deepEqual(d.room,[{key:'h',before:2700,after:2800}]);assert.equal(d.name[0].key,'name');
 assert.deepEqual(d.openings.modified[0].changes,[{key:'offsetMm',before:1000,after:1200}]);assert.deepEqual(d.columns.modified[0].changes,[{key:'w',before:300,after:400}]);
 assert.equal(d.pieces.modified.length,0);
});
test('timeline current, undo and redo compare actual adjacent retained snapshots in exact order',()=>{
 const p=newProject('custom'),a=add(p,{id:'chair',type:'chair',x:200,z:200}),b=upd(a,'chair',{finish:'oak'}),c=upd(b,'chair',{finish:'white'}),d=upd(c,'chair',{finish:'sage'});
 const prior=[p,a],future=[d,c],copy=JSON.stringify([prior,future,b]);
 const cards=revisionTimeline(b,prior,future);
 assert.deepEqual(cards.map(x=>[x.key,x.offset]),[['current',0],['past',1],['past',2],['future',1],['future',2]]);
 assert.equal(cards[0].before,a);assert.equal(cards[1].before,p);assert.equal(cards[2].before,null);assert.equal(cards[3].before,b);assert.equal(cards[3].project,c);assert.equal(cards[4].before,c);assert.equal(cards[4].project,d);
 assert.equal(JSON.stringify([prior,future,b]),copy);
 assert.equal(revisionDifference(null,p).delta,null);assert.throws(()=>revisionDifference(p,newProject('custom')));
});
test('unquoted configuration is honestly flagged despite a zero priced delta',()=>{
 const p=newProject('custom'),a=add(p,{id:'sofa',type:'sofa',x:300,z:300}),b=upd(a,'sofa',{upholsteryProfile:'linen-ivory'});
 const d=revisionDifference(a,b);
 assert.equal(d.pricedScopeIncomplete,true);assert.equal(d.beforeScopeIncomplete,false);assert.equal(d.delta,0);assert.deepEqual(d.pieces.modified[0].changes,[{key:'upholsteryProfile',before:'standard',after:'linen-ivory'}]);
});

test('custom wardrobe shelf elevations compare exact canonical underside heights and incomplete quote without a fabricated delta',()=>{
 const p=add(newProject('custom'),{type:'wardrobe',id:'ward',w:1200,d:600,h:2400,x:300,z:300,finish:'walnut',interior:{front:'open',shelves:2,drawers:0,hanging:'none',panelMm:18}});
 const q=upd(p,'ward',{shelfHeightsMm:[300,1000]});const d=revisionDifference(p,q);assert.equal(d.delta,0);assert.equal(d.pricedScopeIncomplete,true);const heights=d.pieces.modified[0].changes.find(x=>x.key==='shelfHeightsMm');assert.deepEqual(heights.after,[300,1000]);assert.notDeepEqual(heights.before,heights.after);
});

test('measured utility markers compare additions, removals and exact type, wall, offset and height with no priced or canonical mutation',()=>{
 const a=newProject('laundry');
 const u={id:'u-water',type:'water',wall:'north',offsetMm:300,heightMm:400},v={id:'u-drain',type:'drain',wall:'west',offsetMm:450,heightMm:100};
 const b=applyEdit(a,{op:'room',patch:{utilities:[u,v]}});
 const changed={...u,type:'electrical',wall:'east',offsetMm:700,heightMm:1050},added={id:'u-vent',type:'ventilation',wall:'south',offsetMm:2400,heightMm:2100};
 const c=applyEdit(b,{op:'room',patch:{utilities:[changed,added]}}),snapshot=JSON.stringify([a,b,c]);
 const diff=revisionDifference(b,c);
 assert.deepEqual(diff.utilities.added,[{after:added}]);assert.deepEqual(diff.utilities.removed,[{before:v}]);
 assert.deepEqual(diff.utilities.modified,[{before:u,after:changed,changes:[{key:'type',before:'water',after:'electrical'},{key:'wall',before:'north',after:'east'},{key:'offsetMm',before:300,after:700},{key:'heightMm',before:400,after:1050}]}]);
 assert.deepEqual(diff.room,[]);assert.deepEqual(diff.pieces,{added:[],removed:[],modified:[]});assert.equal(diff.delta,0);assert.deepEqual(estimate(b),estimate(c));assert.deepEqual(bom(b),bom(c));
 assert.equal(JSON.stringify([a,b,c]),snapshot);
 const timeline=revisionTimeline(b,[a],[c]);assert.equal(revisionDifference(timeline[2].before,timeline[2].project).utilities.modified.length,1);
 assert.deepEqual(revisionDifference(null,a).utilities,{added:[],removed:[],modified:[]});assert.equal(revisionDifference(a,b).utilities.added.length,2);
});

test('exact measured missing-corner shape comparison has no furniture price change',()=>{
 const a=newProject('custom'),b=applyEdit(a,{op:'room',patch:{notch:{corner:'north-west',w:1300,d:1200}}});
 const c=applyEdit(b,{op:'room',patch:{notch:{corner:'south-east',w:1000,d:1400}}});
 assert.deepEqual(revisionDifference(a,b).room,[{key:'roomShape',before:'rectangle',after:'notched'},{key:'notchCorner',before:null,after:'north-west'},{key:'notchW',before:null,after:1300},{key:'notchD',before:null,after:1200}]);
 assert.deepEqual(revisionDifference(b,c).room,[{key:'notchCorner',before:'north-west',after:'south-east'},{key:'notchW',before:1300,after:1000},{key:'notchD',before:1200,after:1400}]);
 assert.equal(revisionDifference(b,c).delta,0);assert.deepEqual(estimate(b),estimate(c));assert.deepEqual(bom(b),bom(c));assert.deepEqual(applyEdit(c,{op:'room',patch:{notch:null}}),a);
});


test('effective custom clothes rail centre appears exactly in history and default reset, not an empty change list',()=>{
 const p=add(newProject('custom'),{type:'wardrobe',id:'ward',w:1200,d:600,h:2600,x:300,z:300,finish:'walnut',interior:{front:'open',shelves:2,drawers:0,hanging:'long',panelMm:18},shelfHeightsMm:[1800,2200]});
 const q=upd(p,'ward',{railHeightMm:1700}),frozen=JSON.stringify([p,q]);
 const d=revisionDifference(p,q);
 assert.deepEqual(d.pieces.modified[0].changes,[{key:'railHeightMm',before:1531,after:1700}]);assert.equal(d.delta,0);assert.equal(d.pricedScopeIncomplete,true);
 const reset=upd(q,'ward',{railHeightMm:null});assert.deepEqual(reset,p);
 assert.deepEqual(revisionDifference(q,reset).pieces.modified[0].changes,[{key:'railHeightMm',before:1700,after:1531}]);
 assert.equal(JSON.stringify([p,q]),frozen);
});
test('history flags pictured furnishing and task-seat exclusions consistently with current quote scope',()=>{
 for(const kind of ['bedroom','living','office']){
  const a=newProject(kind),b=applyEdit(a,{op:'update',id:a.pieces[0].id,patch:{finish:a.pieces[0].finish==='white'?'oak':'white'}});
  const diff=revisionDifference(a,b);assert.equal(diff.pricedScopeIncomplete,true);assert.equal(diff.beforeScopeIncomplete,true);
  assert.equal(diff.delta,Math.round((estimate(b).total-estimate(a).total)*100)/100);
 }
 assert.equal(revisionDifference(null,newProject('custom')).pricedScopeIncomplete,false);
});
test('precise custom divider history shows add, move and removal without losing priced reference or other geometry',()=>{
 let p=add(newProject('custom'),{type:'shelving',id:'shelf',w:1200,d:600,h:2400,x:0,z:0,finish:'oak',interior:{front:'open',shelves:3,drawers:0,hanging:'none',panelMm:18}});
 const q=upd(p,'shelf',{partitionCenterMm:500}),r=upd(q,'shelf',{partitionCenterMm:600}),s=upd(r,'shelf',{partitionCenterMm:null});
 assert.deepEqual(s,p);
 for(const [a,b,from,to] of [[p,q,null,500],[q,r,500,600],[r,s,600,null]]){
  const diff=revisionDifference(a,b);assert.deepEqual(diff.pieces.modified[0].changes,[{key:'partitionCenterMm',before:from,after:to}]);assert.equal(diff.delta,0);assert.equal(diff.pricedScopeIncomplete,to!==null);assert.equal(diff.beforeScopeIncomplete,from!==null);
 }
});
