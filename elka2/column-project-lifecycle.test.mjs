import test from 'node:test';
import assert from 'node:assert/strict';
import {createProjectShelf,LEGACY_PROJECT_KEY} from './project-shelf.mjs';
import {newProject,applyEdit,estimate,bom,validate} from './model.mjs';
import {reviewProject} from './review.mjs';

class LocalStorage {
  records=new Map();
  get length(){return this.records.size;}
  key(i){return [...this.records.keys()][i]??null;}
  getItem(k){return this.records.get(k)??null;}
  setItem(k,v){this.records.set(k,String(v));}
}
const withColumns=(project,columns)=>applyEdit(project,{op:'room',patch:{columns}});
test('measured architecture survives exact local project revision, copy and JSON concept serialization without producing furniture',()=>{
  const original=newProject('living'), columns=[{id:'survey-c1',x:4300,z:2000,w:400,d:500}];
  const survey=withColumns(original,columns);
  const updated=withColumns(survey,[{...columns[0],z:2100}]);
  const reset=withColumns(updated,[]);
  assert.deepEqual(reset,original);
  assert.deepEqual(survey.pieces,original.pieces);
  assert.deepEqual(estimate(survey),estimate(original));
  const furnitureSchedule=bom(original), surveyedSchedule=bom(survey);
  assert.deepEqual(surveyedSchedule.pieces,furnitureSchedule.pieces);
  assert.deepEqual(surveyedSchedule.panels,furnitureSchedule.panels);
  assert.equal(surveyedSchedule.status,'PRELIMINARY_NOT_FOR_PRODUCTION');
  assert.equal(surveyedSchedule.nativeImportVerified,false);

  // Model snapshots include every measured revision, including the old absence.
  const storage=new LocalStorage(),shelf=createProjectShelf(storage);
  const data={project:survey,history:[original],future:[updated,reset],budget:7000};
  shelf.save(data);
  assert.deepEqual(shelf.load(original.id),data);
  assert.deepEqual(JSON.parse(storage.getItem(LEGACY_PROJECT_KEY)),data);
  const fork=shelf.duplicate(original.id,'copy-architecture',' copy');
  assert.deepEqual(fork.project.room,survey.room);
  assert.deepEqual(fork.project.pieces,survey.pieces);
  assert.deepEqual(fork.history,[]);
  assert.deepEqual(fork.future,[]);
  assert.equal(fork.budget,7000);
  shelf.save(fork);
  assert.equal(shelf.list().length,2);
  assert.deepEqual(shelf.load(original.id),data);

  // Same data shape used by the workspace concept-download handler.
  const exportData=JSON.parse(JSON.stringify({format:'ELKA-2.0-concept-v1',manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',project:survey,estimate:estimate(survey),review:reviewProject(survey,7000),bom:surveyedSchedule}));
  assert.deepEqual(exportData.project,survey);
  assert.deepEqual(exportData.project.room.columns,columns);
  assert.deepEqual(validate(exportData.project),[]);
  assert.deepEqual(exportData.bom.panels,furnitureSchedule.panels);
  assert.deepEqual(exportData.estimate,estimate(original));
});

test('persisted malformed/colliding column revisions are filtered and bad snapshots cannot replace a valid saved project',()=>{
  const original=newProject('living'),survey=withColumns(original,[{id:'survey-c1',x:4300,z:2000,w:400,d:500}]);
  const invalid=structuredClone(survey);
  invalid.room.columns[0].x=1600;invalid.room.columns[0].z=0;
  assert.notEqual(validate(invalid).length,0);
  const storage=new LocalStorage(),shelf=createProjectShelf(storage), data={project:survey,history:[original,invalid],future:[invalid],budget:5000};
  shelf.save(data);
  assert.deepEqual(shelf.load(survey.id),{...data,history:[original],future:[]});
  assert.throws(()=>shelf.save({...data,project:invalid}),/Invalid project snapshot/);
  assert.deepEqual(shelf.load(survey.id).project,survey);
});
