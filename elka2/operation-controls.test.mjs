import test from 'node:test';import assert from 'node:assert/strict';
import {mountOperationControls,mountBatchOperationControls,mountFrontPickControls} from './operation-ui.mjs';
import {planBatchCabinetOperations} from './batch-operation.mjs';
import {planPickedCabinetOperation} from './part-operation.mjs';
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
test('sliding wardrobe uses exclusive panel radio and exact one-leaf travel',async()=>{
 const savedDoc=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  let project=newProject('custom');project=applyEdit(project,{op:'add',piece:{id:'mirror',type:'wardrobe',x:0,z:0,w:1200,h:2400,d:600,interior:{front:'sliding-mirror',drawers:0,shelves:2,hanging:'long',panelMm:18}}});
  const piece=project.pieces[0],original=JSON.stringify({project,quote:estimate(project),bom:bom(project)}),calls=[];
  const ui=mountOperationControls({project,piece,capabilities:cabinetOperationPlan(piece),onOperation:async(id,state)=>{calls.push(structuredClone(state));return {state,warnings:[]}}});
  const get=id=>findAll(ui,x=>x.id===id)[0],part=id=>findAll(ui,x=>x.dataset.operationPart===id)[0];
  assert.equal(ui.dataset.doorMode,'sliding');assert.equal(part('door-1').type,'radio');assert.equal(part('door-1').name,part('door-2').name);
  assert.equal(part('door-1').checked,true);assert.equal(part('door-2').checked,false);assert.equal(get('open-drawers'),undefined);
  get('open-doors').events.click();await settle();assert.deepEqual(calls.at(-1).doorParts,['door-1']);
  let t=cabinetOperationPlan(piece,calls.at(-1)).transforms;assert.equal(t['door-1'].kind,'slide');assert.ok(!t['door-2']);
  part('door-2').checked=true;part('door-2').events.change();await settle();assert.deepEqual(calls.at(-1).doorParts,['door-2']);assert.equal(part('door-1').checked,false);
  t=cabinetOperationPlan(piece,calls.at(-1)).transforms;assert.equal(t['door-2'].kind,'slide');assert.ok(!t['door-1']);
  get('close-doors').events.click();await settle();assert.equal(calls.at(-1).door,0);
  assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),original);
 }finally{globalThis.document=savedDoc}
});
test('desk-specific bilingual controls identify bottom middle and top drawers and actual obstructed travel',async()=>{
 const savedDoc=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  let project=newProject('office');project=applyEdit(project,{op:'add',piece:{id:'desk-obstacle',type:'shelving',x:0,z:800,w:300,d:250,h:2100}});
  const piece=project.pieces[0],before=JSON.stringify({project,quote:estimate(project),bom:bom(project)});
  for(const lang of ['en','ar']){
   const calls=[];const ui=mountOperationControls({project,piece,lang,capabilities:cabinetOperationPlan(piece),operationClearance:cabinetOperationClearance,onOperation:async(id,s)=>{calls.push(s);return {state:s,warnings:cabinetOperationClearance(project,id,s).warnings}}});
   const get=id=>findAll(ui,x=>x.id===id)[0],part=id=>findAll(ui,x=>x.dataset.operationPart===id)[0];
   const title=findAll(ui,x=>x.className==='operation-title')[0];assert.equal(title.textContent,lang==='ar'?'فتح أدراج المكتب':'Open desk drawers');
   const labels=findAll(ui,x=>x.className==='operation-part-option').map(x=>x.children[1].textContent);assert.deepEqual(labels,lang==='ar'?['الدرج السفلي','الدرج الأوسط','الدرج العلوي']:['Bottom drawer','Middle drawer','Top drawer']);
   part('desk-drawer-0').checked=false;part('desk-drawer-0').events.change();part('desk-drawer-2').checked=false;part('desk-drawer-2').events.change();
   get('open-drawers').events.click();await settle();assert.deepEqual(calls.at(-1).drawerParts,['desk-drawer-1']);
   const list=findAll(ui,x=>x.className==='operation-warning-details')[0];assert.equal(list.hidden,false);assert.match(list.children[0].textContent,lang==='ar'?/الدرج الأوسط.*388 ملم/:/Middle drawer.*388 mm/);assert.doesNotMatch(list.children[0].textContent,/desk-obstacle/);
   get('close-drawers').events.click();await settle();assert.equal(list.hidden,true);
  }
  assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),before);
 }finally{globalThis.document=savedDoc}
});
test('console-specific bilingual selected, half, all and close controls reflect actual drawer obstruction without mutation',async()=>{
 const savedDoc=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  let project=applyEdit(newProject('custom'),{op:'add',piece:{id:'console',type:'console',x:0,z:0,w:1200,d:350,h:800,rotation:0,finish:'walnut'}});project=applyEdit(project,{op:'add',piece:{id:'private-obstacle',type:'shelving',x:100,z:400,w:300,d:250,h:2100,rotation:0,finish:'oak'}});
  const piece=project.pieces[0],before=JSON.stringify({project,quote:estimate(project),bom:bom(project)}),cap=cabinetOperationPlan(piece);assert.equal(cap.drawers.length,2);
  for(const lang of ['en','ar']){
   const calls=[],ui=mountOperationControls({project,piece,lang,capabilities:cap,operationClearance:cabinetOperationClearance,onOperation:async(id,state)=>{assert.equal(id,piece.id);calls.push(structuredClone(state));return {state,warnings:cabinetOperationClearance(project,id,state).warnings}}});const get=id=>findAll(ui,x=>x.id===id)[0],part=id=>findAll(ui,x=>x.dataset.operationPart===id)[0];
   assert.equal(findAll(ui,x=>x.className==='operation-title')[0].textContent,lang==='ar'?'فتح أدراج الكونسول':'Open console drawers');
   assert.deepEqual(findAll(ui,x=>x.className==='operation-part-option').map(x=>x.children[1].textContent),lang==='ar'?['الدرج الأيسر (١)','الدرج الأيمن (٢)']:['Left drawer (1)','Right drawer (2)']);assert.equal(get('open-doors'),undefined);
   const list=findAll(ui,x=>x.className==='operation-warning-details')[0],summary=findAll(ui,x=>x.className==='operation-part-summary')[0];assert.match(summary.textContent,lang==='ar'?/واجهة الكونسول/:/facing the console front/);
   part('console-drawer-body-0').checked=false;part('console-drawer-body-0').events.change();assert.equal(calls.length,0);get('half-drawers').events.click();await settle();assert.deepEqual(calls.at(-1).drawerParts,['console-drawer-body-1']);assert.equal(calls.at(-1).drawer,.5);let t=cabinetOperationPlan(piece,calls.at(-1)).transforms;assert.ok(t['console-drawer-body-1']&&t['console-drawer-1']);assert.ok(!t['console-drawer-body-0']&&!t['console-drawer-0']);assert.equal(list.hidden,true);
   get('open-drawers').events.click();await settle();assert.equal(calls.at(-1).drawer,1);assert.deepEqual(calls.at(-1).drawerParts,['console-drawer-body-1']);assert.equal(list.hidden,true);get('close-drawers').events.click();await settle();assert.equal(calls.at(-1).drawer,0);
   part('console-drawer-body-1').checked=false;part('console-drawer-body-1').events.change();assert.ok(get('open-drawers').disabled&&get('half-drawers').disabled&&!get('all-drawers').disabled);
   get('all-drawers').events.click();await settle();assert.equal(calls.at(-1).drawer,1);assert.ok(!Object.hasOwn(calls.at(-1),'drawerParts'));assert.ok(part('console-drawer-body-0').checked&&part('console-drawer-body-1').checked);t=cabinetOperationPlan(piece,calls.at(-1)).transforms;assert.ok(t['console-drawer-body-0']&&t['console-drawer-body-1']);assert.equal(list.hidden,false);assert.match(list.children[0].textContent,lang==='ar'?/الدرج الأيسر \(١\).*ملم/:/Left drawer \(1\).*mm/);assert.doesNotMatch(list.children[0].textContent,/private-obstacle|console-drawer-body/);assert.equal(list.children.length,1);
   part('console-drawer-body-1').checked=false;part('console-drawer-body-1').events.change();await settle();assert.deepEqual(calls.at(-1).drawerParts,['console-drawer-body-0']);get('half-drawers').events.click();await settle();assert.equal(calls.at(-1).drawer,.5);assert.deepEqual(calls.at(-1).drawerParts,['console-drawer-body-0']);assert.equal(list.hidden,false);get('close-drawers').events.click();await settle();assert.equal(calls.at(-1).drawer,0);assert.equal(list.hidden,true);
  }
  assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),before);const tiny={...piece,w:300,d:250,h:400},tinyUI=mountOperationControls({project,piece:tiny,capabilities:cabinetOperationPlan(tiny),onOperation:()=>{throw Error('unsupported operation')}});assert.equal(findAll(tinyUI,x=>x.id==='open-drawers').length,0);assert.equal(findAll(tinyUI,x=>x.id==='all-drawers').length,0);assert.match(findAll(tinyUI,x=>x.className==='operation-note')[0].textContent,/400 mm wide/);
 }finally{globalThis.document=savedDoc}
});

test('vanity-specific bilingual bottom middle top and all controls identify actual obstruction without changing project',async()=>{
 const savedDoc=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  let project=applyEdit(newProject('custom'),{op:'add',piece:{id:'vanity',type:'vanity',x:0,z:0,w:1200,d:500,h:1800,rotation:0,finish:'oak'}});project=applyEdit(project,{op:'add',piece:{id:'private-block',type:'shelving',x:0,z:550,w:300,d:250,h:2100,rotation:0,finish:'oak'}});
  const piece=project.pieces[0],before=JSON.stringify({project,quote:estimate(project),bom:bom(project)}),cap=cabinetOperationPlan(piece);assert.equal(cap.drawers.length,3);
  for(const lang of ['en','ar']){
   const calls=[],ui=mountOperationControls({project,piece,lang,capabilities:cap,operationClearance:cabinetOperationClearance,onOperation:async(id,state)=>{calls.push(structuredClone(state));return {state,warnings:cabinetOperationClearance(project,id,state).warnings}}});const get=id=>findAll(ui,x=>x.id===id)[0],part=id=>findAll(ui,x=>x.dataset.operationPart===id)[0];
   assert.equal(findAll(ui,x=>x.className==='operation-title')[0].textContent,lang==='ar'?'فتح أدراج التسريحة':'Open vanity drawers');assert.deepEqual(findAll(ui,x=>x.className==='operation-part-option').map(x=>x.children[1].textContent),lang==='ar'?['الدرج السفلي','الدرج الأوسط','الدرج العلوي']:['Bottom drawer','Middle drawer','Top drawer']);
   for(const i of [0,2]){const item=part('vanity-drawer-body-'+i);item.checked=false;item.events.change();}
   get('half-drawers').events.click();await settle();assert.deepEqual(calls.at(-1),{door:0,drawer:.5,drawerParts:['vanity-drawer-body-1']});assert.deepEqual(Object.keys(cabinetOperationPlan(piece,calls.at(-1)).transforms).sort(),['vanity-drawer-1','vanity-drawer-body-1']);
   const list=findAll(ui,x=>x.className==='operation-warning-details')[0];assert.equal(list.hidden,false);assert.match(list.children[0].textContent,lang==='ar'?/الدرج الأوسط.*98 ملم/:/Middle drawer.*98 mm/);assert.doesNotMatch(list.children[0].textContent,/private-block|vanity-drawer-body/);
   get('open-drawers').events.click();await settle();assert.equal(calls.at(-1).drawer,1);get('close-drawers').events.click();await settle();assert.equal(list.hidden,true);
   const mid=part('vanity-drawer-body-1');mid.checked=false;mid.events.change();assert.ok(get('open-drawers').disabled&&get('half-drawers').disabled&&!get('all-drawers').disabled);
   get('all-drawers').events.click();await settle();assert.equal(Object.keys(cabinetOperationPlan(piece,calls.at(-1)).transforms).length,6);assert.equal(list.children.length,3);get('close-drawers').events.click();await settle();assert.equal(list.hidden,true);
  }
  assert.equal(JSON.stringify({project,quote:estimate(project),bom:bom(project)}),before);const tiny={...piece,w:599,d:250,h:900},ui=mountOperationControls({project,piece:tiny,capabilities:cabinetOperationPlan(tiny),onOperation:()=>{throw Error('no operation')}});assert.equal(findAll(ui,x=>x.id==='open-drawers').length,0);assert.match(findAll(ui,x=>x.className==='operation-note')[0].textContent,/600 mm wide/);
 }finally{globalThis.document=savedDoc}
});
test('room-wide controls reflect actual checked subset and unsupported/moved/skipped counts, no model mutation',async()=>{
 const doc=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  let project=newProject('living'),operations={},result=null,calls=[];
  const ui=mountBatchOperationControls({onBatch:kind=>{calls.push(kind);const next=planBatchCabinetOperations(project,{operations,kind});operations=next.operations;result={...next,kind};ui.setState({operations,result});return result;}});
  const get=id=>findAll(ui,x=>x.id===id)[0],before=JSON.stringify({project,estimate:estimate(project),bom:bom(project)});
  ui.setState({project,operations,capabilities:{doors:true,drawers:false}});
  assert.equal(get('batch-close-all').disabled,true);assert.equal(get('batch-open-drawers').disabled,true);
  get('batch-open-doors').events.click();await settle();
  assert.deepEqual(calls,['doors']);assert.equal(get('batch-operation-status').dataset.skippedParts,'3');assert.equal(get('batch-operation-status').dataset.openedParts,'0');assert.equal(get('batch-operation-status').dataset.unsupportedPieces,'4');
  const rows=findAll(ui,x=>x.dataset.reason==='STATIC_CLEARANCE');assert.equal(rows.length,3);assert.match(rows[0].textContent,/Door 1.*Possible modeled obstruction.*Lounge chair/i);assert.doesNotMatch(rows[0].textContent,/piece-5/);
  ui.setState({lang:'ar'});assert.match(findAll(ui,x=>x.dataset.reason==='STATIC_CLEARANCE')[0].textContent,/درفة .*عائق محتمل/);assert.equal(calls.length,1);
  assert.equal(JSON.stringify({project,estimate:estimate(project),bom:bom(project)}),before);
  project=newProject('kitchen');operations={};ui.setState({lang:'en',project,operations,result:null,capabilities:{doors:true,drawers:true}});
  get('batch-open-doors').events.click();await settle();assert.equal(get('batch-operation-status').dataset.openedPieces,'6');assert.equal(get('batch-operation-count').dataset.operatedPieces,'6');
  get('batch-open-drawers').events.click();await settle();assert.equal(get('batch-operation-count').dataset.operatedPieces,'7');assert.equal(get('batch-operation-status').dataset.openedParts,'3');
  get('batch-close-all').events.click();await settle();assert.equal(get('batch-operation-status').dataset.closedPieces,'7');assert.equal(get('batch-operation-count').dataset.operatedPieces,'0');assert.equal(get('batch-close-all').disabled,true);
  ui.setState({result:null});assert.equal(get('batch-operation-status').dataset.closedPieces,'0');assert.equal(get('batch-operation-status').textContent,'');
 }finally{globalThis.document=doc;}
});
test('exact front picker: manual selection is passive, open at existing travel, close only selected, bilingual blocked reason',async()=>{
 const doc=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  let project=newProject('wardrobe'),selected=project.pieces[0].id,partId=null,operations={[selected]:{door:.45,drawer:0,doorParts:['door-1']}},notice=null,calls=[];
  const ui=mountFrontPickControls({onToggle:()=>{throw Error('fallback direct pick must be disabled')},onPiece:id=>{selected=id;partId=null;ui.setState({selected,partId});},onPart:id=>{partId=id;ui.setState({partId,source:'manual',notice:{kind:'picked'}});},onAction:action=>{calls.push([selected,partId,action]);const result=planPickedCabinetOperation(project,{operations,pieceId:selected,partId,action});if(result.ok)operations=result.operations;notice={kind:'result',reason:result.reason,result};ui.setState({operations,notice});}});
  const get=id=>findAll(ui,x=>x.id===id)[0],before=JSON.stringify({project,estimate:estimate(project),bom:bom(project)});
  ui.setState({lang:'en',project,selected,operations,partId,available:false,enabled:false});
  assert.equal(get('front-pick-toggle').disabled,true);assert.equal(get('front-pick-open').disabled,true);
  get('front-pick-part').value='door-2';get('front-pick-part').events.change();
  assert.equal(calls.length,0);assert.equal(ui.dataset.pickedPart,'door-2');assert.equal(ui.dataset.pickSource,'manual');
  get('front-pick-open').events.click();await settle();assert.deepEqual(calls,[[selected,'door-2','open']]);assert.equal(get('front-pick-selection').dataset.fraction,'0.45');assert.match(get('front-pick-status').textContent,/existing shared travel: 45%/);assert.deepEqual(operations[selected].doorParts,['door-1','door-2']);
  get('front-pick-close').events.click();await settle();assert.deepEqual(operations[selected].doorParts,['door-1']);assert.equal(operations[selected].door,.45);assert.equal(get('front-pick-selection').dataset.fraction,'0');
  assert.equal(JSON.stringify({project,estimate:estimate(project),bom:bom(project)}),before);
  project=newProject('living');selected=project.pieces.find(p=>p.type==='sideboard').id;partId='door-1';operations={};ui.setState({lang:'ar',project,selected,partId,operations,available:true,enabled:true,source:'canvas',notice:{kind:'picked'},reveal:true});
  assert.equal(ui.dataset.pickSource,'canvas');assert.equal(get('front-pick-toggle').attrs['aria-pressed'],'true');assert.equal(get('front-pick-fields').open,true);
  get('front-pick-open').events.click();await settle();assert.equal(get('front-pick-status').dataset.reason,'STATIC_CLEARANCE');assert.match(get('front-pick-status').textContent,/عائق محتمل/);assert.deepEqual(operations,{});
  ui.setState({partId:null,notice:{kind:'miss',reason:'unsupported-face'}});assert.equal(get('front-pick-open').disabled,true);assert.equal(get('front-pick-close').disabled,true);assert.match(get('front-pick-status').textContent,/ليس درفة أو درجاً قابلاً للحركة/);
 }finally{globalThis.document=doc;}
});
