import test from 'node:test';
import assert from 'node:assert/strict';
import {newProject,applyEdit,validate,estimate,bom} from './model.mjs';
import {parseConceptPackage,independentConceptCopy,MAX_CONCEPT_BYTES} from './project-import.mjs';
const packet=(project,extra={})=>JSON.stringify({format:'ELKA-2.0-concept-v1',manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',project,...extra});
test('actual current concept formats copy exact geometry and declared budget, ignore untrusted derived fields and do not overwrite source',()=>{
 for(const kind of ['kitchen','wardrobe','bedroom','living','dining','office','entryway','laundry','dressing']){
  const p=newProject(kind),raw=packet(p,{budgetJOD:7000,estimate:{total:-1},review:{counts:{errors:0}},bom:['forged']});
  const d=parseConceptPackage(raw),copy=independentConceptCopy(d,'import-'+kind,' · Imported');
  assert.equal(d.budget,7000);assert.deepEqual(d.project,p);assert.equal(copy.project.id,'import-'+kind);assert.deepEqual(copy.project.pieces,p.pieces);assert.deepEqual(copy.project.room,p.room);assert.equal(copy.budget,7000);assert.deepEqual(validate(copy.project),[]);assert.equal(estimate(copy.project).total,estimate(p).total);
  assert.deepEqual(copy.project,{...p,id:'import-'+kind,name:p.name+' · Imported'});
  assert.equal(parseConceptPackage(packet(p,{review:{checks:[{targetJOD:1}]}})).budget,null);
  assert.throws(()=>independentConceptCopy(d,p.id),/Invalid independent/);
 }
});
test('rejects malformed, unsupported, oversized, unknown fields, invalid geometry and invalid explicit budget',()=>{
 const p=newProject('kitchen');
 for(const raw of ['not json','null','[]',JSON.stringify(p),packet(p,{format:'v999'}),packet(p,{manufacturingStatus:'APPROVED'}),packet(p,{history:[p]}),packet({...p,pieces:[{...p.pieces[0],x:-1}]}),packet({...p,pieces:[p.pieces[0],p.pieces[0]]}),packet(p,{budgetJOD:0}),packet(p,{budgetJOD:'7000'}),packet(p,{budgetJOD:1000001}),' '.repeat(MAX_CONCEPT_BYTES+1)])assert.throws(()=>parseConceptPackage(raw));
 const named={...p,name:'a'.repeat(100)},c=independentConceptCopy(parseConceptPackage(packet(named)),'fresh-copy',' · Imported');
 assert.equal(c.project.name.length,100);assert.deepEqual(c.project.room,p.room);
 assert.throws(()=>parseConceptPackage(packet({...p,room:{...p.room,wrongField:'x'}})));
 const literal='<img src=x onerror=alert(1)>';const textCopy=independentConceptCopy(parseConceptPackage(packet({...p,name:literal})),'literal-copy');assert.equal(textCopy.project.name,literal+' · Imported');
});
test('shared measured L-room import retains exact inner openings, rejects physically impossible return and preserves canonical room identity separately from project ID',()=>{
 const a={...newProject('custom'),room:{w:5000,d:4000,h:2700,notch:{corner:'north-west',w:1500,d:1200},features:[{id:'w-return',type:'window',wall:'notch-horizontal',offsetMm:200,widthMm:600,sillMm:950,heightMm:1100},{id:'d-return',type:'door',wall:'notch-vertical',offsetMm:200,widthMm:800,sillMm:0,heightMm:2100}]},pieces:[]};
 const imported=independentConceptCopy(parseConceptPackage(packet(a,{budgetJOD:7000,estimate:{total:1}})),'separate-l-room');
 assert.deepEqual(imported.project.room,a.room);assert.equal(imported.budget,7000);assert.deepEqual(validate(imported.project),[]);
 const invalid=structuredClone(a);delete invalid.room.notch;assert.throws(()=>parseConceptPackage(packet(invalid)));
 const misplaced=structuredClone(a);misplaced.room.features[1].offsetMm=600;assert.throws(()=>parseConceptPackage(packet(misplaced)));
});
