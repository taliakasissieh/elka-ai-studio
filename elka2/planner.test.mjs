import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate,estimate,bounds} from './model.mjs';
import {planOptions} from './planner.mjs';
const kitchen={kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'};
const measured=(option,b)=>{
  assert.deepEqual(option.project.room,{w:b.w,d:b.d,h:b.h});
  assert.deepEqual(validate(option.project),[]);
  assert.deepEqual(option.estimate,estimate(option.project));
  assert.equal(option.estimate.provisional,true);
  assert.equal(option.review.factoryApproved,false);
  assert.equal(option.review.provisional,true);
  if(b.budget!==undefined){
    assert.equal(option.review.withinBudget,option.estimate.total<=b.budget);
    assert.equal(option.review.aboveBudgetJOD,Math.max(0,Math.round((option.estimate.total-b.budget)*100)/100));
  } else assert.equal(option.review.withinBudget,null);
  assert.ok(option.review.clearances.every(c=>c.gapMm>=c.planningMinimumMm&&c.meetsPlanningMinimum));
  assert.ok(option.project.pieces.every(p=>['oak','walnut','white','charcoal','sand'].includes(p.finish)));
};
test('three distinct kitchen designs use exact room and actual estimate',()=>{
  const options=planOptions(kitchen);
  assert.deepEqual(options.map(o=>o.id),['island','u-shape','galley']);
  options.forEach(o=>measured(o,kitchen));
  assert.equal(options[0].review.recommended,true);assert.equal(options.filter(o=>o.review.recommended).length,1);
  assert.ok(options[2].project.pieces.some(p=>p.z===3400&&p.rotation===180));
  assert.equal(options[1].project.pieces.some(p=>p.type==='island'),false);
  const islandPlan=options[0],i=islandPlan.project.pieces.find(p=>p.type==='island'),box=bounds(i);
  assert.ok(i);
  // Independently compute nearest actual floor obstacle/wall in each direction.
  const gaps={north:box.z,south:kitchen.d-box.z-box.d,west:box.x,east:kitchen.w-box.x-box.w};
  for(const p of islandPlan.project.pieces.filter(p=>p.type!=='wall'&&p.id!==i.id)){
    const o=bounds(p);
    if(o.x<box.x+box.w&&box.x<o.x+o.w){
      if(o.z+o.d<=box.z)gaps.north=Math.min(gaps.north,box.z-o.z-o.d);
      if(o.z>=box.z+box.d)gaps.south=Math.min(gaps.south,o.z-box.z-box.d);
    }
    if(o.z<box.z+box.d&&box.z<o.z+o.d){
      if(o.x+o.w<=box.x)gaps.west=Math.min(gaps.west,box.x-o.x-o.w);
      if(o.x>=box.x+box.w)gaps.east=Math.min(gaps.east,o.x-box.x-box.w);
    }
  }
  for(const c of islandPlan.review.clearances)assert.equal(c.gapMm,gaps[c.side]);
  assert.ok(gaps.north>=1100&&gaps.south>=1000&&gaps.east>=1000&&gaps.west>=1000);
});
test('wardrobe and bedroom designs are distinct editable topologies',()=>{
  for(const b of [{kind:'wardrobe',w:4000,d:3300,h:2800,style:'minimal'},{kind:'bedroom',w:5000,d:4000,h:2700,style:'luxury',budget:600}]){
    const options=planOptions(b);assert.equal(options.length,3);
    assert.equal(new Set(options.map(o=>o.review.topology)).size,3);
    assert.equal(new Set(options.map(o=>JSON.stringify(o.project.pieces.map(p=>[p.type,p.x,p.z,p.rotation])))).size,3);
    options.forEach(o=>measured(o,b));
  }
});
test('small rooms produce fewer or no options, never an invalid design',()=>{
  assert.equal(planOptions({...kitchen,w:2300,d:1800,h:2100}).length,1);
  assert.equal(planOptions({...kitchen,w:1000,d:1000,h:1800}).length,0);
  assert.ok(!planOptions({...kitchen,w:3799,d:3600}).some(o=>o.id==='island'));
  assert.ok(!planOptions({...kitchen,w:3800,d:3599}).some(o=>o.id==='island'));
  for(const kind of ['kitchen','wardrobe','bedroom'])for(const w of [1000,2000,2300,3000,3800,5000])for(const d of [1000,1800,2200,2800,3600,5000]){
    const b={kind,w,d,h:2300,style:'warm'};
    planOptions(b).forEach(o=>measured(o,b));
  }
});
test('strict measured brief rejects missing, unsupported or non-integer data',()=>{
  for(const invalid of [{...kitchen,w:NaN},{...kitchen,w:2300.5},{...kitchen,h:1799},{...kitchen,budget:-1},{...kitchen,budget:null},{...kitchen,style:'unknown'},{...kitchen,kind:'custom'},{...kitchen,price:0},{kind:'kitchen',w:5000,d:4000,h:2700}]){
    assert.throws(()=>planOptions(invalid));
  }
});

test('living dining office and dressing use distinct measured canonical furniture',()=>{
 const defs=[
  [{kind:'living',w:5000,d:4500,h:2700,style:'warm'},['media','conversation','corner']],
  [{kind:'dining',w:5000,d:4500,h:2700,style:'luxury'},['four','six','service']],
  [{kind:'office',w:5000,d:4000,h:2700,style:'minimal'},['focus','corner-office','shared']],
  [{kind:'dressing',w:4000,d:3300,h:2800,style:'warm'},['linear','corner','double']]
 ];
 for(const [b,ids] of defs){const options=planOptions(b);assert.deepEqual(options.map(o=>o.id),ids);options.forEach(o=>{measured(o,b);assert.equal(o.project.kind,b.kind);});assert.equal(new Set(options.map(o=>o.review.topology)).size,3);}
 const living=planOptions(defs[0][0]);assert.ok(living[0].project.pieces.some(p=>p.type==='sofa'));assert.equal(living[1].project.pieces.filter(p=>p.type==='lounge-chair').length,2);
 const dining=planOptions(defs[1][0]);assert.deepEqual(dining.map(o=>o.project.pieces.filter(p=>p.type==='chair').length),[4,6,6]);assert.ok(dining[2].project.pieces.some(p=>p.type==='sideboard'));
 const office=planOptions(defs[2][0]);assert.equal(office[2].project.pieces.filter(p=>p.type==='desk').length,2);
});
test('extended-room boundary sweeps never produce invalid options',()=>{
 for(const kind of ['living','dining','office','dressing'])for(const w of [1000,2200,3200,3400,4200,4300,5000])for(const d of [1000,1850,2300,3300,3500,3800,4300,5000]){const b={kind,w,d,h:2700,style:'warm',budget:1000};planOptions(b).forEach(o=>measured(o,b));}
});
