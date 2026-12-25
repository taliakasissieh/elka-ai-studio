import test from 'node:test';import assert from 'node:assert/strict';
import {mountOperationControls} from './operation-ui.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {newProject,applyEdit,estimate,bom} from './model.mjs';
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.events={};this.attrs={};this.checked=false;this.disabled=false}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=[...nodes]}
 setAttribute(name,value){this.attrs[name]=String(value)}
 addEventListener(name,fn){this.events[name]=fn}
}
const findAll=(el,p)=>[...(p(el)?[el]:[]),...el.children.flatMap(x=>findAll(x,p))];
const settle=()=>new Promise(r=>setTimeout(r,0));
test('individual door leaves and drawers use exact selected part IDs without editing geometry',async()=>{
 const savedDoc=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  let project=newProject('custom');project=applyEdit(project,{op:'add',piece:{id:'wardrobe',type:'wardrobe',x:0,z:0,w:1200,h:2400,d:600,interior:{front:'hinged',drawers:2,shelves:2,hanging:'short',panelMm:18}}});
  const piece=project.pieces[0],original=JSON.stringify({project,quote:estimate(project),bom:bom(project)}),calls=[];
  const capabilities=cabinetOperationPlan(piece);assert.equal(capabilities.doors.length,2);assert.equal(capabilities.drawers.length,2);
  const ui=mountOperationControls({project,piece,capabilities,state:{door:0,drawer:0},operationClearance:cabinetOperationClearance,onOperation:async(id,state)=>{calls.push(structuredClone(state));return {state,warnings:[]}}});
  const get=id=>findAll(ui,x=>x.id===id)[0],part=id=>findAll(ui,x=>x.dataset.operationPart===id)[0];
  assert.ok(part('door-1').checked&&part('door-2').checked&&part('drawer-1').checked&&part('drawer-2').checked);
  part('door-2').checked=false;part('door-2').events.change();assert.equal(calls.length,0);
  get('open-doors').events.click();await settle();assert.deepEqual(calls.at(-1).doorParts,['door-1']);assert.equal(calls.at(-1).door,1);
  const moving=cabinetOperationPlan(piece,calls.at(-1)).transforms;assert.ok(moving['door-1']);assert.ok(!moving['door-2']);
  part('drawer-1').checked=false;part('drawer-1').events.change();get('open-drawers').events.click();await settle();
  assert.deepEqual(calls.at(-1).drawerParts,['drawer-2']);assert.deepEqual(calls.at(-1).doorParts,['door-1']);
  part('door-2').checked=true;part('door-2').events.change();await settle();assert.ok(!Object.hasOwn(calls.at(-1),'doorParts'));assert.equal(calls.at(-1).door,1);
  part('door-1').checked=false;part('door-1').events.change();await settle();part('door-2').checked=false;part('door-2').events.change();await settle();
  assert.equal(calls.at(-1).door,0);assert.deepEqual(calls.at(-1).doorParts,[]);assert.ok(get('open-doors').disabled);
  assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),original);
 }finally{globalThis.document=savedDoc}
});
test('operation obstruction card identifies actual measured opening without exposing record IDs',async()=>{
 const savedDoc=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  const project=newProject('wardrobe'),piece=project.pieces.find(p=>p.type==='wardrobe');
  const warnings=[{code:'POSSIBLE_OPENING_SWEEP',part:'door-1',targetType:'window',targetId:'private-opening-id'}];
  const ui=mountOperationControls({project,piece,capabilities:cabinetOperationPlan(piece),onOperation:async(id,s)=>({state:s,warnings})});
  findAll(ui,x=>x.id==='open-doors')[0].events.click();await settle();
  const list=findAll(ui,x=>x.className==='operation-warning-details')[0];assert.equal(list.hidden,false);
  assert.match(list.children[0].textContent,/Door 1.*window clearance/);assert.doesNotMatch(list.children[0].textContent,/private-opening-id/);
 }finally{globalThis.document=savedDoc}
});
