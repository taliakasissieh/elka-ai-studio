import assert from 'node:assert/strict';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
import {planOptions} from './planner.mjs';
import {newProject,estimate,applyEdit,deskConceptPlan,consoleConceptPlan,vanityConceptPlan,bom} from './model.mjs';
import {createVoice, localSpeechAvailable, designSpeechSummary, createLocalReader, unquotedLightingNote, deskDrawerViewNote, entrywayClearanceNote, consoleDrawerViewNote, vanityDrawerViewNote, unquotedTableProfileNote, unquotedSectionalHandNote, unquotedUpholsteryProfileNote, unquotedGlazingProfileNote, unquotedShelfPositionNote, laundryApplianceNote, designKindLabel, measuredColumnNote, measuredUtilityNote, measuredFootprintNote, unquotedDoorHingeNote, unquotedHandleSystemNote, unquotedRailPositionNote, unquotedShelfThicknessNote, measuredOpeningCounts, measuredReturnOpeningNote, designBudgetNote, unquotedDrawerOpeningNote, unquotedPartitionNote, selectedFurnitureSpeechSummary, unquotedBackThicknessNote, unquotedPlinthNote, unquotedCladdingNote, unquotedFloatingMediaNote, unquotedDressingIslandNote, unquotedShoeStorageNote, unquotedBlindCornerNote} from './voice.mjs';
let active=false, red=0, restarts=0, speakCount=0, cancelCount=0, consent=false, lastRecognition, lastUtterance;
const events=new Map(), transcripts=[], statuses=[];
class Rec {
  constructor(){lastRecognition=this;}
  start(){active=true;restarts++;this.onstart?.();}
  abort(){active=false;red++;this.onend?.();}
}
class Utterance { constructor(text){this.text=text;lastUtterance=this;} }
const doc={hidden:false,addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
globalThis.window={document:doc,SpeechRecognition:Rec,SpeechSynthesisUtterance:Utterance,confirm(message){assert.match(message,/18/);return consent;},speechSynthesis:{getVoices:()=>[{lang:'ar-SA',name:'local Arabic',localService:true},{lang:'en-US',name:'local English',localService:true},{lang:'ar-JO',name:'remote',localService:false}],speak(u){assert.equal(active,false);speakCount++;},cancel(){cancelCount++;}},addEventListener:(k,f)=>events.set(k,f),removeEventListener:k=>events.delete(k)};
const voice=createVoice({onTranscript:(value,meta)=>transcripts.push({value,meta}),onStatus:(state,detail)=>statuses.push({state,detail})});
assert.equal(voice.supported,true);
assert.equal(voice.start('en'),false);
assert.equal(restarts,0);
assert.equal(statuses.at(-1).state,'consent-required');
consent=true;
assert.equal(voice.start('ar'),true);
assert.equal(lastRecognition.lang,'ar-JO');
assert.equal(lastRecognition.continuous,false);
assert.equal(lastRecognition.interimResults,false);
assert.equal(voice.start('en'),false);
const result=lastRecognition.onresult;
const final=Object.assign([{transcript:'مطبخ خشبي'}],{isFinal:true});
result({results:[final]});
assert.equal(active,false);
assert.equal(transcripts.length,1);
assert.equal(transcripts[0].value,'مطبخ خشبي');
assert.equal(transcripts[0].meta.lang,'ar-JO');
result({results:[final]});
assert.equal(transcripts.length,1);
assert.equal(restarts,1);
assert.equal(voice.start('en'),true);
assert.equal(lastRecognition.lang,'en-US');
const late=lastRecognition.onresult;
assert.equal(voice.speak('مرحبا','ar'),true);
assert.equal(lastUtterance.lang,'ar-SA');
assert.equal(speakCount,1);
assert.equal(active,false);
late({results:[final]});
assert.equal(transcripts.length,1);
assert.equal(voice.start('en'),true);
assert.equal(cancelCount,1);
const stopped=lastRecognition.onresult;
voice.stop();
stopped({results:[final]});
assert.equal(transcripts.length,1);
assert.equal(active,false);
assert.equal(voice.start(),true);
doc.hidden=true;events.get('visibilitychange')();
assert.equal(active,false);
assert.equal(voice.start(),false);
doc.hidden=false;
voice.dispose();
assert.equal(events.size,0);
assert.equal(voice.start(),false);
assert.equal(voice.speak('hello'),false);
console.log('PASS: blocked non-adult/no consent, bilingual locale, final-only single transcript, no automatic restart, half-duplex TTS, old events ignored, stop/hidden/dispose, local Arabic fallback.');

const model={id:'private-id',name:'Private customer name',notes:'Secret note',kind:'wardrobe',room:{w:4000,d:3300,h:2800},pieces:[{id:'p1'},{id:'p2'}]};
const enSummary=designSpeechSummary(model,{lang:'en',estimate:{total:1250.25}});
const arSummary=designSpeechSummary(model,{lang:'ar-JO',estimate:{total:1250.25}});
assert.match(enSummary,/Wardrobe/);
assert.match(enSummary,/Width 4000 millimetres/);
assert.match(enSummary,/Editable pieces: 2/);
assert.match(enSummary,/1250 Jordanian dinars and 250 fils/);
assert.match(arSummary,/خزانة ملابس/);
assert.match(arSummary,/١٢٥٠ دينار أردني و٢٥٠ فلس/);
assert.match(arSummary,/ليس عرض سعر نهائياً/);
assert.doesNotMatch(enSummary,/Private|Secret|p1|private-id/);
assert.equal(designSpeechSummary({room:{w:-5,d:1000,h:2000},pieces:[]}), '');
assert.match(designSpeechSummary(model,{estimate:0.0005}),/No illustrative estimate/);
assert.equal(localSpeechAvailable('ar'),true);
assert.equal(localSpeechAvailable('en'),true);
const allVoices=window.speechSynthesis.getVoices;
window.speechSynthesis.getVoices=()=>[{lang:'ar-JO',localService:false}];
assert.equal(localSpeechAvailable('ar'),false);
assert.equal(localSpeechAvailable('en'),false);
const localOnly=createVoice();
assert.equal(localOnly.supportsLocalSpeech('ar'),false);
assert.equal(localOnly.speak('مرحبا','ar'),false);
localOnly.dispose();
window.speechSynthesis.getVoices=allVoices;
const hiddenVoice=createVoice();
doc.hidden=true;
const spokenBefore=speakCount;
assert.equal(hiddenVoice.speak(enSummary,'en'),false);
assert.equal(speakCount,spokenBefore);
doc.hidden=false;
assert.equal(hiddenVoice.speak(enSummary,'en'),true);
assert.equal(lastUtterance.lang,'en-US');
hiddenVoice.dispose();
let leaked=0, stopOnIdle=false;
const reentrant=createVoice({onTranscript:()=>{leaked++},onStatus:state=>{if(state==='idle'&&stopOnIdle){stopOnIdle=false;reentrant.stop();}}});
assert.equal(reentrant.start('en'),true);
const callback=lastRecognition.onresult;
stopOnIdle=true;
callback({results:[final]});
assert.equal(leaked,0);
reentrant.dispose();
console.log('PASS: local-only capability, hidden playback refused, reentrant Stop suppresses late transcript, bilingual exact-fils model summary excludes project name, IDs and notes.');

let availabilityHandler=null, availability=null, localStatuses=[];
window.speechSynthesis.addEventListener=(event,fn)=>{assert.equal(event,'voiceschanged');availabilityHandler=fn;};
window.speechSynthesis.removeEventListener=(event,fn)=>{assert.equal(event,'voiceschanged');assert.equal(fn,availabilityHandler);availabilityHandler=null;};
const reader=createLocalReader({onAvailability:value=>availability=value,onStatus:state=>localStatuses.push(state)});
assert.equal('start' in reader,false);
assert.equal(reader.available('ar'),true);
availabilityHandler();assert.deepEqual(availability,{en:true,ar:true});
assert.equal(reader.readDesign(model,{lang:'ar',estimate:1250.25}),true);
assert.match(lastUtterance.text,/٢٥٠ فلس/);
reader.stop();assert.equal(localStatuses.at(-1),'idle');
reader.dispose();assert.equal(availabilityHandler,null);
assert.equal(reader.readDesign(model),false);
console.log('PASS: local-reader UI API has no microphone method, handles local voice availability and explicit Stop.');

const entry=newProject('entryway'),entryQuote=estimate(entry);
const entryEn=designSpeechSummary(entry,{lang:'en',estimate:entryQuote});
const entryAr=designSpeechSummary(entry,{lang:'ar',estimate:entryQuote});
assert.match(entryEn,/^Entryway/);
assert.match(entryEn,/Entry console: 1/);
assert.match(entryEn,/Upholstered bench: 1/);
assert.match(entryAr,/^مدخل المنزل/);
assert.match(entryAr,/كونسول مدخل: ١/);
assert.match(entryEn,/No measured openings recorded/);
const roomWithDoor={...entry,room:{...entry.room,features:[{type:'door',wall:'south',offsetMm:400,widthMm:900,sillMm:0,heightMm:2100,id:'private-door'}]}};
assert.match(designSpeechSummary(roomWithDoor),/Recorded measured openings: doors 1, windows 0/);
assert.doesNotMatch(designSpeechSummary(roomWithDoor),/private-door/);
const ap=applyEdit(newProject('custom'),{op:'add',piece:{type:'fridge',id:'fridge-test',x:0,z:0}});
const applianceEn=designSpeechSummary(ap,{lang:'en',estimate:estimate(ap)});
const applianceAr=designSpeechSummary(ap,{lang:'ar',estimate:estimate(ap)});
assert.match(applianceEn,/Refrigerator supply excluded: 1/);
assert.match(applianceAr,/توريد الثلاجات غير مشمول: ١/);
assert.doesNotMatch(applianceEn,/fridge-test/);
console.log('PASS: actual entryway furniture catalogue labels, measured opening counts without IDs, real refrigerator estimate exclusion.');

let cooking=newProject('custom');
for(const [type,x] of [['hob-base',0],['dishwasher',800],['oven-tower',1400],['fridge',2000]]) {
  cooking=applyEdit(cooking,{op:'add',piece:{type,id:'private-'+type,x,z:0}});
}
const cookingQuote=estimate(cooking);
assert.equal(cookingQuote.excludedItems.length,4);
assert.equal(cookingQuote.items.find(i=>i.type==='hob-base').priceStatus,'cabinet-only');
assert.equal(cookingQuote.items.find(i=>i.type==='dishwasher').priceStatus,'worktop-only');
const cookingEn=designSpeechSummary(cooking,{lang:'en',estimate:cookingQuote});
const cookingAr=designSpeechSummary(cooking,{lang:'ar',estimate:cookingQuote});
assert.match(cookingEn,/Cooking cabinet \(cooktop excluded\): 1/);
assert.match(cookingEn,/Dishwasher space with worktop \(appliance excluded\): 1/);
assert.match(cookingEn,/Refrigerator supply excluded: 1/);
assert.match(cookingEn,/Oven appliance supply excluded \(cabinet only\): 1/);
assert.match(cookingAr,/خزانة طبخ سفلية \(سطح الطبخ غير مشمول\): ١/);
assert.match(cookingAr,/حيز غسالة صحون مع سطح عمل \(الجهاز غير مشمول\): ١/);
assert.doesNotMatch(cookingEn,/private-/);
assert.doesNotMatch(cookingAr,/private-/);
console.log('PASS: bilingual cooking and dishwasher inventory from canonical catalogue, priced cabinet/worktop exclusions and private IDs omitted.');

assert.match(cookingEn,/Cooktop appliance supply excluded \(cabinet only\): 1/);
assert.match(cookingEn,/Dishwasher appliance supply excluded \(worktop only\): 1/);
assert.match(cookingAr,/توريد أسطح الطبخ غير مشمول \(الخزائن فقط\): ١/);
assert.match(cookingAr,/توريد غسالات الصحون غير مشمول \(سطح العمل فقط\): ١/);
assert.doesNotMatch(cookingEn,/Other excluded items/);
const unknown=designSpeechSummary(cooking,{estimate:{...cookingQuote,excludedItems:[...cookingQuote.excludedItems,{type:'future-unknown',reason:'APPLIANCE_SUPPLY_EXCLUDED'}]}});
assert.match(unknown,/Refrigerator supply excluded: 1/);
assert.match(unknown,/Other excluded items: 1/);
console.log('PASS: distinct appliance exclusions, unknown appliance not mislabeled as refrigerator.');

// The actual wardrobe front, not the catalogue's default hinge label, drives
// both the spoken inventory and incomplete-price warning.
let slidingProject=newProject('wardrobe');
slidingProject=applyEdit(slidingProject,{op:'update',id:slidingProject.pieces[0].id,patch:{interior:{front:'sliding'}}});
slidingProject=applyEdit(slidingProject,{op:'update',id:slidingProject.pieces[1].id,patch:{interior:{front:'sliding-mirror'}}});
const slidingQuote=estimate(slidingProject),slidingEn=designSpeechSummary(slidingProject,{lang:'en',estimate:slidingQuote}),slidingAr=designSpeechSummary(slidingProject,{lang:'ar',estimate:slidingQuote});
assert.equal(slidingQuote.unquotedFronts.length,2);
assert.match(slidingEn,/Model contents: Sliding-door wardrobe: 1, Mirrored sliding-door wardrobe: 1/);
assert.doesNotMatch(slidingEn,/Hinged wardrobe: /);
assert.match(slidingEn,/Illustrative priced subtotal:/);
assert.match(slidingEn,/Sliding tracks, mechanisms and mirror or finish surcharges are unquoted/);
assert.match(slidingEn,/Full budget fit cannot be confirmed/);
assert.match(slidingAr,/خزانة ملابس بأبواب سحّابة: ١/);
assert.match(slidingAr,/خزانة ملابس بأبواب سحّابة مرايا: ١/);
assert.match(slidingAr,/المجموع الجزئي الإرشادي للعناصر المسعّرة/);
assert.match(slidingAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
for(const piece of slidingProject.pieces)assert.ok(!slidingEn.includes(piece.id));
console.log('PASS: actual sliding and mirror wardrobe counts, truthful bilingual priced subtotal, supplier/factory surcharge excluded, private IDs omitted.');


// Vertical lighting is an explicit editable furniture setting. Counts and quote
// warnings are based on the model, never on a rendered decorative glow.
assert.equal(unquotedLightingNote(newProject('wardrobe')),'');
const litFixture=structuredClone(slidingProject);
litFixture.pieces[0].lighting='vertical-led';
litFixture.pieces[1].lighting='none';
assert.match(unquotedLightingNote(litFixture),/Vertical LED lighting in 1 furniture unit\./);
assert.match(unquotedLightingNote(litFixture,'ar'),/إضاءة LED عمودية في ١ من وحدات الأثاث/);
const litFixtureEn=designSpeechSummary(litFixture,{lang:'en',estimate:{total:1250.25}});
const litFixtureAr=designSpeechSummary(litFixture,{lang:'ar',estimate:{total:1250.25}});
assert.match(litFixtureEn,/Illustrative priced subtotal: 1250 Jordanian dinars and 250 fils/);
assert.match(litFixtureEn,/LED strips, drivers, wiring and installation are unquoted/);
assert.match(litFixtureEn,/Sliding tracks, mechanisms and mirror or finish surcharges are unquoted/);
assert.match(litFixtureEn,/Full budget fit cannot be confirmed/);
assert.match(litFixtureAr,/١٢٥٠ دينار أردني و٢٥٠ فلس/);
assert.match(litFixtureAr,/مزوّدات الطاقة أو الأسلاك أو التركيب/);
assert.match(litFixtureAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
for(const piece of litFixture.pieces)assert.ok(!litFixtureEn.includes(piece.id));
console.log('PASS: bilingual lighting count, unquoted LED hardware and installation, sliding warnings and exact JOD/fils retained.');

const combinedBase=applyEdit(slidingProject,{op:'add',piece:{type:'fridge',id:'private-fridge',x:0,z:1800}});
let combinedLit=applyEdit(combinedBase,{op:'update',id:combinedBase.pieces[0].id,patch:{lighting:'vertical-led'}});
const baseQuote=estimate(combinedBase),litQuote=estimate(combinedLit);
assert.equal(litQuote.total,baseQuote.total);
assert.equal(litQuote.unquotedLighting.length,1);
assert.equal(litQuote.unquotedLighting[0].reason,'LED_AND_INSTALLATION_UNQUOTED');
assert.equal(litQuote.unquotedFronts.length,2);
const combinedEn=designSpeechSummary(combinedLit,{estimate:litQuote});
assert.match(combinedEn,/Illustrative priced subtotal/);
assert.match(combinedEn,/Vertical LED lighting in 1 furniture unit/);
assert.match(combinedEn,/Refrigerator supply excluded: 1/);
assert.match(combinedEn,/Sliding tracks, mechanisms and mirror or finish surcharges are unquoted/);
combinedLit=applyEdit(combinedLit,{op:'update',id:combinedLit.pieces[0].id,patch:{lighting:'none'}});
assert.equal(unquotedLightingNote(combinedLit),'');
assert.equal(estimate(combinedLit).unquotedLighting?.length||0,0);
assert.doesNotMatch(designSpeechSummary(combinedLit,{estimate:estimate(combinedLit)}),/Vertical LED lighting/);
console.log('PASS: canonical editable LED setting, baseline estimate unchanged, simultaneous sliding/appliance exclusions, none removes lighting warning.');


// Actual premium room models: inventory must describe the furniture that is
// really present, not staged decor, and supplier scope is spoken explicitly.
const bedroom=planOptions({kind:'bedroom',w:6000,d:5000,h:2800,style:'luxury'}).find(o=>['bed','bedside','wardrobe','vanity'].every(type=>o.project.pieces.some(p=>p.type===type)));
const living=planOptions({kind:'living',w:6000,d:5000,h:2800,style:'luxury'}).find(o=>['sectional','media-wall','lounge-chair'].every(type=>o.project.pieces.some(p=>p.type===type)));
assert.ok(bedroom&&living);
for(const o of [bedroom,living]){
 const p={...o.project,name:'PRIVATE CUSTOMER NAME'},q=estimate(p);
 const en=designSpeechSummary(p,{lang:'en',estimate:q}),ar=designSpeechSummary(p,{lang:'ar',estimate:q});
 assert.match(en,/Illustrative priced subtotal/);assert.match(ar,/المجموع الجزئي الإرشادي للعناصر المسعّرة/);
 assert.doesNotMatch(en,/PRIVATE CUSTOMER NAME/);assert.doesNotMatch(ar,/PRIVATE CUSTOMER NAME/);
 for(const piece of p.pieces){assert.ok(!en.includes(piece.id));assert.ok(!ar.includes(piece.id));}
 const amount=Math.round(q.total*1000),dinar=Math.floor(amount/1000),fils=amount%1000;
 assert.ok(en.includes(dinar+' Jordanian dinars'+(fils?' and '+fils+' fils':'')));
 if(p.kind==='bedroom'){
   assert.match(en,/Bed platform: 1/);assert.match(en,/Bedside cabinet: 2/);
   assert.match(en,/Hinged wardrobe:/);assert.match(en,/Dressing table with mirror: 1/);
   assert.match(en,/Illustrated bedding is staging only, not a separately quoted product/);
   assert.match(ar,/تسريحة مع مرآة: ١/);assert.match(ar,/أغطية السرير المعروضة للتوضيح فقط/);
 }else{
   assert.match(en,/L-shaped sectional sofa: 1/);assert.match(en,/Media wall storage \(screen excluded\): 1/);
   assert.match(en,/Lounge chair: 1/);assert.match(en,/Television screen supply is excluded and requires supplier pricing/);
   assert.match(ar,/كنبة زاوية: ١/);assert.match(ar,/توريد الشاشات غير مشمول/);
 }
}
console.log('PASS: premium bedroom and sectional/media living room actual inventory, staged bedding/screen exclusions, exact JOD/fils and private information excluded.');

// A consent callback may synchronously dismiss/stop the current operation
// (e.g. navigation, pagehide, or a future modal/controller). Approval after
// that cancellation must never initiate a new recording.
for(const language of ['en','ar-JO']){
 const beforeStarts=restarts;
 let gate;
 gate=createVoice({requestConsent:(message,locale)=>{
   assert.equal(locale,language==='en'?'en-US':'ar-JO');
   gate.stop();return true;
 }});
 assert.equal(gate.start(language),false);
 assert.equal(restarts,beforeStarts);assert.equal(active,false);
 gate.dispose();
}
console.log('PASS: stopping while consent is being resolved prevents a stale recording in English and Jordanian Arabic.');

// A glass display is not a TV screen, and a real edited front must not
// continue to be announced as glass after the designer opens the cabinet.
let displayRoom=newProject('custom');
displayRoom=applyEdit(displayRoom,{op:'add',piece:{type:'media-wall',id:'private-media',x:0,z:0}});
displayRoom=applyEdit(displayRoom,{op:'add',piece:{type:'display',id:'private-display',x:2800,z:0}});
displayRoom=applyEdit(displayRoom,{op:'update',id:'private-display',patch:{interior:{front:'open'},lighting:'vertical-led'}});
const displayQuote=estimate(displayRoom),displayEn=designSpeechSummary(displayRoom,{estimate:displayQuote}),displayAr=designSpeechSummary(displayRoom,{lang:'ar',estimate:displayQuote});
assert.match(displayEn,/Media wall storage \(screen excluded\): 1/);
assert.match(displayEn,/Open display cabinet: 1/);
assert.doesNotMatch(displayEn,/Glass display cabinet: 1/);
assert.match(displayEn,/Media units: 1\. Television screen supply is excluded/);
assert.match(displayEn,/illustrative screen in a styled preview is not editable model geometry/);
assert.match(displayAr,/ليست جزءاً من النموذج القابل للتعديل أو السعر أو قائمة المواد/);
assert.match(displayEn,/Vertical LED lighting in 1 furniture unit/);
assert.match(displayAr,/خزانة عرض مفتوحة: ١/);
assert.match(displayAr,/عدد وحدات التلفاز ١/);
assert.match(displayAr,/إضاءة LED عمودية في ١ من وحدات الأثاث/);
console.log('PASS: actual display front, separate media screen supply, explicit lighting count in English and Arabic.');
displayRoom=applyEdit(displayRoom,{op:'update',id:'private-display',patch:{interior:{front:'hinged'},lighting:'none'}});
const closedDisplay=designSpeechSummary(displayRoom,{estimate:estimate(displayRoom)});
assert.match(closedDisplay,/Hinged display cabinet: 1/);
assert.doesNotMatch(closedDisplay,/Vertical LED lighting/);
const shelfRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'shelving',id:'private-shelf',x:0,z:0,interior:{front:'glass'}}});
assert.match(designSpeechSummary(shelfRoom),/Glass-front shelving: 1/);
assert.match(designSpeechSummary(shelfRoom,{lang:'ar'}),/رفوف بأبواب زجاجية: ١/);
console.log('PASS: changed front and disabled LED reflect actual model; closed shelving is not misidentified as open.');

// A home-office layout has actual desk and dining-chair models; the latter
// must not be presented as a certified ergonomic task chair. Styling is
// optional, illustrative, and excluded from model price/manufacturing data.
const offices=planOptions({kind:'office',w:5000,d:4000,h:2700,style:'luxury'});
const dualOffice=offices.find(o=>o.project.pieces.filter(p=>p.type==='desk').length===2);
assert.ok(dualOffice);
const officeProject=dualOffice.project,officeQuote=estimate(officeProject);
const officeEn=designSpeechSummary(officeProject,{estimate:officeQuote}),officeAr=designSpeechSummary(officeProject,{lang:'ar',estimate:officeQuote});
assert.match(officeEn,/Desk with storage: 2/);
assert.match(officeEn,/Dining chair: 2/);
assert.match(officeEn,/Editable work desks: 2/);
assert.match(officeEn,/not verified ergonomic task chairs/);
assert.match(officeEn,/desk lamp or notebook in a styled preview is excluded/);
assert.match(officeEn,/Illustrative books on open shelving are excluded/);
assert.match(officeEn,/Illustrative priced subtotal/);
assert.match(officeAr,/مكتب بتخزين: ٢/);
assert.match(officeAr,/عدد كراسي الطعام المستخدمة كمقاعد للمكتب ٢/);
assert.match(officeAr,/مصباح مكتبي أو دفتر توضيحي/);
assert.match(officeAr,/الكتب التوضيحية على الرفوف المفتوحة غير مشمولة/);
for(const piece of officeProject.pieces)assert.ok(!officeEn.includes(piece.id));
console.log('PASS: actual shared office inventory and ordinary dining-chair limitations, optional styling exclusions, bilingual subtotal and private IDs.');


const deskBefore=structuredClone(officeProject),deskEstimate=estimate(officeProject),deskBom=bom(officeProject);
const officeDesks=officeProject.pieces.filter(p=>p.type==='desk');
const totalDeskDrawers=officeDesks.reduce((sum,p)=>sum+deskConceptPlan(p).drawers.length,0);
assert.ok(totalDeskDrawers>0);
for(const desk of officeDesks){
 const plan=deskConceptPlan(desk),drawer=plan.drawers[0];
 const op=cabinetOperationPlan(desk,{drawer:1,drawerParts:[drawer.part]});
 assert.equal(op.drawers.length,plan.drawers.length);
 assert.equal(Object.keys(op.transforms).length,2);
}
const deskEn=deskDrawerViewNote(officeProject),deskAr=deskDrawerViewNote(officeProject,'ar-JO');
assert.ok(deskEn.includes('Desk drawers available for individual inspection: '+totalDeskDrawers));
assert.match(deskEn,/viewing only; the model, estimate and bill of materials do not change/);
assert.match(deskEn,/conceptual; actual drawer runners and clearance require factory verification/);
assert.match(deskAr,/لل معاينة|للمعاينة فقط/);
assert.match(deskAr,/لا يتغيّر النموذج أو التقدير أو قائمة المواد/);
assert.match(deskAr,/التحقق من سكك الأدراج والخلوص مع المصنع/);
assert.equal(deskDrawerViewNote(newProject('kitchen')),'');
assert.ok(designSpeechSummary(officeProject,{estimate:deskEstimate}).includes(deskEn));
assert.deepEqual(officeProject,deskBefore);assert.deepEqual(estimate(officeProject),deskEstimate);assert.deepEqual(bom(officeProject),deskBom);
console.log('PASS: actual shared desk drawer counts and individual view transform, bilingual no model/estimate/BOM change, factory runner verification.');


// Entryway front clearances use the actual review geometry, not nominal
// template clearances or inferred connected circulation.
let narrowEntry={...newProject('entryway'),pieces:[]};
narrowEntry=applyEdit(narrowEntry,{op:'room',patch:{w:1800,d:1500,h:2700}});
narrowEntry=applyEdit(narrowEntry,{op:'add',piece:{type:'console',id:'private-console',x:0,z:0}});
narrowEntry=applyEdit(narrowEntry,{op:'add',piece:{type:'bench',id:'private-bench',x:0,z:500}});
const foyerEn=entrywayClearanceNote(narrowEntry),foyerAr=entrywayClearanceNote(narrowEntry,'ar-JO');
assert.match(foyerEn,/minimum console front clearance 150 millimetres/);
assert.match(foyerEn,/minimum bench front clearance 550 millimetres/);
assert.match(foyerEn,/Front access checks below the advisory design target: 1/);
assert.match(foyerEn,/not certification of a connected entry route or building-code compliance/);
assert.match(foyerAr,/أقل خلوص أمام الكونسول ١٥٠ مليمتر/);
assert.match(foyerAr,/عدد نقاط الخلوص دون الهدف الإرشادي للتصميم: ١/);
assert.doesNotMatch(foyerEn,/private-console|private-bench/);
assert.equal(entrywayClearanceNote(newProject('kitchen')),'');
assert.ok(designSpeechSummary(narrowEntry,{estimate:estimate(narrowEntry)}).includes(foyerEn));
narrowEntry=applyEdit(narrowEntry,{op:'update',id:'private-bench',patch:{x:600,z:1000,rotation:180}});
assert.notEqual(entrywayClearanceNote(narrowEntry),foyerEn);
console.log('PASS: measured bilingual entryway front access from shared geometry after edit, warning count, no linked path/code claim or IDs.');


// Console geometry, not the catalogue label, determines whether the two
// independently inspectable concept drawers are actually available.
let consoleRoom={...newProject('entryway'),pieces:[]};
consoleRoom=applyEdit(consoleRoom,{op:'add',piece:{type:'console',id:'private-normal-console',x:0,z:0,rotation:90}});
consoleRoom=applyEdit(consoleRoom,{op:'add',piece:{type:'console',id:'private-small-console',x:1200,z:0,w:350,d:200,h:350}});
const consoleBefore=structuredClone(consoleRoom),consolePrice=estimate(consoleRoom),consoleBom=bom(consoleRoom);
const goodConsole=consoleRoom.pieces[0],smallConsole=consoleRoom.pieces[1];
const consolePlan=consoleConceptPlan(goodConsole);
assert.equal(consolePlan.drawers.length,2);
assert.equal(cabinetOperationPlan(smallConsole).supported,false);
const enConsole=consoleDrawerViewNote(consoleRoom),arConsole=consoleDrawerViewNote(consoleRoom,'ar-JO');
assert.match(enConsole,/Console drawers available for individual inspection: 2 in 1 supported console unit\./);
assert.match(enConsole,/left or right drawer relative to the console front/);
assert.match(enConsole,/Viewing only; the model, estimate and bill of materials remain unchanged/);
assert.match(enConsole,/drawer runners and clearances require factory verification/);
assert.match(arConsole,/عدد أدراج الكونسول المتاحة للمعاينة الفردية: ٢ في ١ من الوحدات/);
assert.match(arConsole,/الدرج الأيسر أو الأيمن بالنسبة لواجهة الكونسول/);
assert.match(arConsole,/المعاينة لا تغيّر النموذج أو التقدير أو قائمة المواد/);
assert.doesNotMatch(enConsole,/private-normal-console|private-small-console/);
assert.ok(designSpeechSummary(consoleRoom,{estimate:consolePrice}).includes(enConsole));
for(const drawer of consolePlan.drawers){
 const op=cabinetOperationPlan(goodConsole,{drawer:1,drawerParts:[drawer.part]});
 assert.equal(op.supported,true);assert.equal(op.drawers.length,consolePlan.drawers.length);
 assert.deepEqual(Object.keys(op.transforms).sort(),[drawer.part,drawer.frontPart].sort());
}
assert.deepEqual(consoleRoom,consoleBefore);assert.deepEqual(estimate(consoleRoom),consolePrice);assert.deepEqual(bom(consoleRoom),consoleBom);
assert.equal(consoleDrawerViewNote({...consoleRoom,pieces:[smallConsole]}),'');
console.log('PASS: actual supported console drawer counts, rotated left/right relative to front, unsupported sizes omitted, unchanged model/estimate/BOM, bilingual factory warning.');


// Vanity drawers are actual inspectable conceptual geometry, not inferred
// from a vanity label or mirror. Tiny static furniture advertises no controls.
let vanityRoom={...newProject('bedroom'),pieces:[]};
vanityRoom=applyEdit(vanityRoom,{op:'add',piece:{type:'vanity',id:'private-good-vanity',x:0,z:0,rotation:90}});
vanityRoom=applyEdit(vanityRoom,{op:'add',piece:{type:'vanity',id:'private-tiny-vanity',x:1200,z:0,w:350,d:200,h:600}});
const vanityBefore=structuredClone(vanityRoom),vanityQuote=estimate(vanityRoom),vanityBom=bom(vanityRoom),goodVanity=vanityRoom.pieces[0],tinyVanity=vanityRoom.pieces[1];
const vanityPlan=vanityConceptPlan(goodVanity);
assert.equal(vanityPlan.drawers.length,3);
assert.equal(cabinetOperationPlan(tinyVanity).supported,false);
const vanityEn=vanityDrawerViewNote(vanityRoom),vanityAr=vanityDrawerViewNote(vanityRoom,'ar-JO');
assert.match(vanityEn,/Vanity drawers available for individual inspection: 3 in 1 supported vanity unit/);
assert.match(vanityEn,/bottom, middle or top drawer/);
assert.match(vanityEn,/Viewing only; design edit history, the model, estimate and bill of materials remain unchanged/);
assert.match(vanityEn,/drawer runners and clearances require factory verification/);
assert.match(vanityAr,/عدد أدراج التسريحة المتاحة للمعاينة الفردية: ٣ في ١ من الوحدات المدعومة/);
assert.match(vanityAr,/الدرج السفلي أو الأوسط أو العلوي/);
assert.match(vanityAr,/لا تغيّر سجل تعديلات التصميم أو النموذج أو التقدير أو قائمة المواد/);
assert.doesNotMatch(vanityEn,/private-good-vanity|private-tiny-vanity/);
assert.ok(designSpeechSummary(vanityRoom,{estimate:vanityQuote}).includes(vanityEn));
for(const drawer of vanityPlan.drawers){
 const op=cabinetOperationPlan(goodVanity,{drawer:1,drawerParts:[drawer.part]});
 assert.equal(op.supported,true);assert.equal(op.drawers.length,vanityPlan.drawers.length);
 assert.deepEqual(Object.keys(op.transforms).sort(),[drawer.part,drawer.frontPart].sort());
}
assert.deepEqual(vanityRoom,vanityBefore);assert.deepEqual(estimate(vanityRoom),vanityQuote);assert.deepEqual(bom(vanityRoom),vanityBom);
assert.equal(vanityDrawerViewNote({...vanityRoom,pieces:[tinyVanity]}),'');
console.log('PASS: three actual independent vanity drawers, tiny unsupported excluded, bilingual conceptual viewing and unchanged model/estimate/BOM.');


// Rounded corners are real editable tabletop geometry, but custom shaping
// remains an unquoted option over a rectangular-priced baseline.
let tableRoom=newProject('custom');
tableRoom=applyEdit(tableRoom,{op:'add',piece:{type:'dining-table',id:'private-dining-table',x:0,z:0}});
tableRoom=applyEdit(tableRoom,{op:'add',piece:{type:'coffee-table',id:'private-coffee-table',x:2500,z:2000}});
const tableBaseline=estimate(tableRoom);
for(const piece of tableRoom.pieces)tableRoom=applyEdit(tableRoom,{op:'update',id:piece.id,patch:{tableProfile:'rounded'}});
const tableQuote=estimate(tableRoom);
assert.equal(tableQuote.total,tableBaseline.total);
assert.equal(tableQuote.unquotedTableProfiles.length,2);
assert.ok(tableQuote.unquotedTableProfiles.every(x=>x.reason==='ROUNDED_TABLE_MACHINING_UNQUOTED'));
const tableEn=designSpeechSummary(tableRoom,{estimate:tableQuote}),tableAr=designSpeechSummary(tableRoom,{lang:'ar-JO',estimate:tableQuote});
assert.match(tableEn,/Tables with rounded tabletop corners: 2/);
assert.match(tableEn,/rectangular tabletop baseline/);
assert.match(tableEn,/Custom shaping, finish and assembly are unquoted/);
assert.match(tableEn,/Full budget fit cannot be confirmed/);
assert.match(tableEn,/Illustrative priced subtotal/);
assert.match(tableAr,/عدد الطاولات ذات الزوايا المستديرة: ٢/);
assert.match(tableAr,/السعر الأساسي للطاولات المستطيلة/);
assert.match(tableAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(tableEn,/private-dining-table|private-coffee-table/);
assert.match(designSpeechSummary(tableRoom,{estimate:{total:1250.25}}),/1250 Jordanian dinars and 250 fils/);
for(const piece of tableRoom.pieces)tableRoom=applyEdit(tableRoom,{op:'update',id:piece.id,patch:{tableProfile:'rectangular'}});
assert.equal(unquotedTableProfileNote(tableRoom),'');
assert.equal(estimate(tableRoom).unquotedTableProfiles?.length||0,0);
assert.doesNotMatch(designSpeechSummary(tableRoom,{estimate:estimate(tableRoom)}),/rounded tabletop corners/);
console.log('PASS: actual rounded dining/coffee tables, unchanged baseline, bilingual unquoted shaping and full budget uncertainty, exact fils, reset rectangular removes warning.');


// The hand is relative to the sofa front, not a room cardinal direction or
// Arabic RTL. A right-hand configuration retains the default baseline price.
let sectionalRoom=newProject('custom');
sectionalRoom=applyEdit(sectionalRoom,{op:'add',piece:{type:'sectional',id:'private-left-sofa',x:0,z:0}});
sectionalRoom=applyEdit(sectionalRoom,{op:'add',piece:{type:'sectional',id:'private-right-sofa',x:0,z:2100,rotation:180}});
const sectionalBaseline=estimate(sectionalRoom);
assert.equal(unquotedSectionalHandNote(sectionalRoom),'');
assert.match(designSpeechSummary(sectionalRoom,{estimate:sectionalBaseline}),/L-shaped sectional sofa: 2/);
sectionalRoom=applyEdit(sectionalRoom,{op:'update',id:'private-right-sofa',patch:{sectionalHand:'right'}});
const sectionalQuote=estimate(sectionalRoom);
assert.equal(sectionalQuote.total,sectionalBaseline.total);
assert.equal(sectionalQuote.unquotedSectionalHands.length,1);
assert.equal(sectionalQuote.unquotedSectionalHands[0].reason,'SECTIONAL_HAND_CONFIGURATION_UNQUOTED');
assert.equal(sectionalQuote.items.find(i=>i.id==='private-right-sofa').sectionalHandPriceStatus,'unquoted-sectional-hand');
const sectionalEn=designSpeechSummary(sectionalRoom,{estimate:sectionalQuote}),sectionalAr=designSpeechSummary(sectionalRoom,{lang:'ar-JO',estimate:sectionalQuote});
assert.match(sectionalEn,/L-shaped sectional sofa: 1/);
assert.match(sectionalEn,/right-hand return when facing the sofa/);
assert.match(sectionalEn,/right-hand return as viewed facing the sofa: 1/);
assert.match(sectionalEn,/default left-hand configuration baseline/);
assert.match(sectionalEn,/require separate supplier and factory pricing/);
assert.match(sectionalEn,/Illustrative priced subtotal/);
assert.match(sectionalEn,/Full budget fit cannot be confirmed/);
assert.match(sectionalAr,/الامتداد إلى اليمين عند مواجهة الكنبة: ١/);
assert.match(sectionalAr,/للامتداد الافتراضي إلى اليسار/);
assert.match(sectionalAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(sectionalEn,/private-left-sofa|private-right-sofa/);
assert.match(designSpeechSummary(sectionalRoom,{estimate:{total:1250.25}}),/1250 Jordanian dinars and 250 fils/);
sectionalRoom=applyEdit(sectionalRoom,{op:'update',id:'private-right-sofa',patch:{sectionalHand:'left'}});
assert.equal(unquotedSectionalHandNote(sectionalRoom),'');
assert.equal(estimate(sectionalRoom).unquotedSectionalHands?.length||0,0);
assert.match(designSpeechSummary(sectionalRoom,{estimate:estimate(sectionalRoom)}),/L-shaped sectional sofa: 2/);
console.log('PASS: actual right-hand sectional relative to sofa front even when rotated, exact baseline and bilingual unquoted configuration/cost, reset left restores default summary.');


// Upholstery is a separate visual profile, not a certified fabric spec or a
// change to the wood finish. Combined right-hand sectional terminology survives.
let upholsteryRoom=newProject('custom');
for(const [type,x,z,id] of [['sofa',0,0,'private-sofa'],['sectional',0,1200,'private-sectional'],['lounge-chair',3800,0,'private-lounge']]){
 upholsteryRoom=applyEdit(upholsteryRoom,{op:'add',piece:{type,id,x,z,finish:'oak'}});
}
const standardSummary=designSpeechSummary(upholsteryRoom,{estimate:estimate(upholsteryRoom)});
assert.equal(unquotedUpholsteryProfileNote(upholsteryRoom),'');
assert.match(standardSummary,/Three-seat sofa: 1/);
assert.match(standardSummary,/L-shaped sectional sofa: 1/);
assert.match(standardSummary,/Lounge chair: 1/);
upholsteryRoom=applyEdit(upholsteryRoom,{op:'update',id:'private-sectional',patch:{sectionalHand:'right'}});
const upholsteryBase=estimate(upholsteryRoom);
for(const [id,profile] of [['private-sofa','linen-ivory'],['private-sectional','boucle-taupe'],['private-lounge','linen-charcoal']]){
 upholsteryRoom=applyEdit(upholsteryRoom,{op:'update',id,patch:{upholsteryProfile:profile}});
}
const upholsteryQuote=estimate(upholsteryRoom);
assert.equal(upholsteryQuote.total,upholsteryBase.total);
assert.equal(upholsteryQuote.unquotedUpholsteryProfiles.length,3);
assert.ok(upholsteryQuote.unquotedUpholsteryProfiles.every(x=>x.reason==='UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED'));
assert.ok(upholsteryQuote.items.every(i=>i.upholsteryProfilePriceStatus==='unquoted-upholstery-profile'));
assert.ok(upholsteryRoom.pieces.every(p=>p.finish==='oak'));
assert.equal(upholsteryQuote.unquotedSectionalHands.length,1);
const upholsteryEn=designSpeechSummary(upholsteryRoom,{estimate:upholsteryQuote}),upholsteryAr=designSpeechSummary(upholsteryRoom,{lang:'ar-JO',estimate:upholsteryQuote});
assert.match(upholsteryEn,/Three-seat sofa · Ivory linen-look upholstery: 1/);
assert.match(upholsteryEn,/L-shaped sectional sofa \(right-hand return when facing the sofa\) · Taupe bouclé-look upholstery: 1/);
assert.match(upholsteryEn,/Lounge chair · Charcoal linen-look upholstery: 1/);
assert.match(upholsteryEn,/standard upholstery baseline/);
assert.match(upholsteryEn,/Selected fabric, upholstery and finishing costs are unquoted/);
assert.match(upholsteryEn,/supplier sample\/specification review/);
assert.match(upholsteryEn,/Full budget fit cannot be confirmed/);
assert.match(upholsteryEn,/right-hand configuration and assembly require separate supplier and factory pricing/i);
assert.match(upholsteryEn,/Illustrative priced subtotal/);
assert.match(upholsteryAr,/تنجيد عاجي بنمط الكتان: ١/);
assert.match(upholsteryAr,/الامتداد يميناً عند مواجهة الكنبة/);
assert.match(upholsteryAr,/تنجيد بوكليه رمادي مائل للبني: ١/);
assert.match(upholsteryAr,/تنجيد فحمي بنمط الكتان: ١/);
assert.match(upholsteryAr,/السعر|سعر التنجيد القياسي الأساسي/);
assert.match(upholsteryAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(upholsteryEn,/private-sofa|private-sectional|private-lounge/);
assert.match(designSpeechSummary(upholsteryRoom,{estimate:{total:1250.25}}),/1250 Jordanian dinars and 250 fils/);
for(const piece of upholsteryRoom.pieces)upholsteryRoom=applyEdit(upholsteryRoom,{op:'update',id:piece.id,patch:{upholsteryProfile:'standard'}});
assert.equal(unquotedUpholsteryProfileNote(upholsteryRoom),'');
assert.equal(estimate(upholsteryRoom).unquotedUpholsteryProfiles?.length||0,0);
assert.equal(estimate(upholsteryRoom).unquotedSectionalHands.length,1);
assert.match(designSpeechSummary(upholsteryRoom,{estimate:estimate(upholsteryRoom)}),/L-shaped sectional sofa \(right-hand return when facing the sofa\): 1/);
assert.doesNotMatch(designSpeechSummary(upholsteryRoom,{estimate:estimate(upholsteryRoom)}),/Visual upholstery choices/);
console.log('PASS: actual three upholstery profiles, independent wood finish and right-hand sectional, unchanged standard baseline, bilingual exact quote limitations, standard restores existing labels.');


// Optional glass finishes are on actual effective glass fronts only, not
// mirrored sliding fronts. Standard visuals return to the original labels.
let glassRoom=newProject('custom');
for(const [type,x,id] of [['display',0,'private-glass-display'],['wardrobe',1300,'private-glass-wardrobe'],['wardrobe',2600,'private-mirror-wardrobe']]){
 glassRoom=applyEdit(glassRoom,{op:'add',piece:{type,id,x,z:0}});
}
glassRoom=applyEdit(glassRoom,{op:'update',id:'private-glass-wardrobe',patch:{interior:{front:'glass'}}});
glassRoom=applyEdit(glassRoom,{op:'update',id:'private-mirror-wardrobe',patch:{interior:{front:'sliding-mirror'}}});
glassRoom=applyEdit(glassRoom,{op:'update',id:'private-glass-display',patch:{lighting:'vertical-led'}});
const glazingBase=estimate(glassRoom);
assert.equal(unquotedGlazingProfileNote(glassRoom),'');
assert.match(designSpeechSummary(glassRoom,{estimate:glazingBase}),/Glass display cabinet: 1/);
assert.match(designSpeechSummary(glassRoom,{estimate:glazingBase}),/Glass-front wardrobe: 1/);
glassRoom=applyEdit(glassRoom,{op:'update',id:'private-glass-display',patch:{glazingProfile:'bronze-smoked'}});
glassRoom=applyEdit(glassRoom,{op:'update',id:'private-glass-wardrobe',patch:{glazingProfile:'soft-frosted'}});
const glazingQuote=estimate(glassRoom);
assert.equal(glazingQuote.total,glazingBase.total);
assert.equal(glazingQuote.unquotedGlazingProfiles.length,2);
assert.ok(glazingQuote.unquotedGlazingProfiles.every(x=>x.reason==='GLAZING_PROFILE_CONFIGURATION_UNQUOTED'));
assert.equal(glazingQuote.items.filter(i=>i.glazingProfilePriceStatus==='unquoted-glazing-profile').length,2);
assert.equal(glazingQuote.unquotedFronts.length,1);assert.equal(glazingQuote.unquotedLighting.length,1);
assert.throws(()=>applyEdit(glassRoom,{op:'update',id:'private-mirror-wardrobe',patch:{glazingProfile:'bronze-smoked'}}));
const glazingEn=designSpeechSummary(glassRoom,{estimate:glazingQuote}),glazingAr=designSpeechSummary(glassRoom,{lang:'ar-JO',estimate:glazingQuote});
assert.match(glazingEn,/Glass display cabinet · Bronze-smoked glass look: 1/);
assert.match(glazingEn,/Glass-front wardrobe · Soft-frosted glass look: 1/);
assert.match(glazingEn,/Mirrored sliding-door wardrobe: 1/);
assert.match(glazingEn,/standard glazing baseline/);
assert.match(glazingEn,/Selected glass, finish and hardware costs are unquoted/);
assert.match(glazingEn,/Actual glass samples, thickness and supplier specifications require review/);
assert.match(glazingEn,/Full budget fit cannot be confirmed/);
assert.match(glazingEn,/Illustrative priced subtotal/);
assert.match(glazingEn,/LED strips, drivers, wiring and installation are unquoted/);
assert.match(glazingEn,/Sliding tracks, mechanisms and mirror or finish surcharges are unquoted/);
assert.match(glazingAr,/مظهر زجاج برونزي مدخّن: ١/);
assert.match(glazingAr,/مظهر زجاج مطفأ ناعم: ١/);
assert.match(glazingAr,/السعر الأساسي للزجاج القياسي/);
assert.match(glazingAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(glazingEn,/private-glass-display|private-glass-wardrobe|private-mirror-wardrobe/);
assert.match(designSpeechSummary(glassRoom,{estimate:{total:1250.25}}),/1250 Jordanian dinars and 250 fils/);
for(const id of ['private-glass-display','private-glass-wardrobe'])glassRoom=applyEdit(glassRoom,{op:'update',id,patch:{glazingProfile:'standard'}});
assert.equal(unquotedGlazingProfileNote(glassRoom),'');
assert.equal(estimate(glassRoom).unquotedGlazingProfiles?.length||0,0);
assert.equal(estimate(glassRoom).unquotedFronts.length,1);assert.equal(estimate(glassRoom).unquotedLighting.length,1);
assert.match(designSpeechSummary(glassRoom,{estimate:estimate(glassRoom)}),/Glass display cabinet: 1/);
assert.doesNotMatch(designSpeechSummary(glassRoom,{estimate:estimate(glassRoom)}),/Visual glazing choices/);
console.log('PASS: actual smoked/frosted glazing profiles on effective glass only, baseline price unchanged, bilingual supplier quote and combined sliding/LED flags, standard restores labels.');


// Measured existing columns are site obstructions, not countable furniture
// or supplied construction components; the full-height representation is
// a site-verification assumption, not a structural certification.
const columnBase=structuredClone(glassRoom),columnBaseQuote=estimate(columnBase),columnBaseBom=bom(columnBase);
assert.equal(measuredColumnNote(columnBase.room),'');
const columns=[{id:'private-column-one',x:300,z:2000,w:400,d:500},{id:'private-column-two',x:3500,z:2400,w:300,d:300}];
let columnRoom=applyEdit(columnBase,{op:'room',patch:{columns}});
assert.deepEqual(estimate(columnRoom),columnBaseQuote);
assert.deepEqual(bom(columnRoom).panels,columnBaseBom.panels);
assert.equal(columnRoom.pieces.length,columnBase.pieces.length);
const columnEn=designSpeechSummary(columnRoom,{estimate:estimate(columnRoom)}),columnAr=designSpeechSummary(columnRoom,{lang:'ar-JO',estimate:estimate(columnRoom)});
assert.match(columnEn,/Recorded existing room columns: 2/);
assert.match(columnEn,/modeled as full-height; verify dimensions and actual structure on site/);
assert.match(columnEn,/not furniture and are excluded from the furniture estimate and construction quantities/);
assert.match(columnEn,/Editable pieces: 3/);
assert.match(columnEn,/LED strips, drivers, wiring and installation are unquoted/);
assert.match(columnEn,/Sliding tracks, mechanisms and mirror or finish surcharges are unquoted/);
assert.match(columnAr,/الأعمدة القائمة المسجّلة في الغرفة: ٢/);
assert.match(columnAr,/ممثّلة بارتفاع الغرفة كاملاً/);
assert.match(columnAr,/ليست أثاثاً ولا يشملها تقدير الأثاث أو كميات الإنشاء/);
assert.doesNotMatch(columnEn+columnAr,/private-column-one|private-column-two/);
assert.match(designSpeechSummary(columnRoom,{estimate:{total:1250.25}}),/1250 Jordanian dinars and 250 fils/);
assert.match(designSpeechSummary(columnRoom,{lang:'ar-JO',estimate:{total:1250.25}}),/١٢٥٠ دينار أردني و٢٥٠ فلس/);
assert.equal(measuredColumnNote({...columnRoom.room,columns:[{...columns[0],w:-1}]}),'');
assert.equal(measuredColumnNote({...columnRoom.room,columns:[columns[0],columns[0]]}),'');
columnRoom=applyEdit(columnRoom,{op:'room',patch:{columns:[]}});
assert.equal(measuredColumnNote(columnRoom.room),'');
assert.equal(designSpeechSummary(columnRoom,{estimate:estimate(columnRoom)}),designSpeechSummary(columnBase,{estimate:columnBaseQuote}));
console.log('PASS: actual measured full-height columns excluded from furniture/BOM/quote, exact bilingual counts and JOD/fils, existing exclusions, invalid column records and absent legacy unchanged.');

// Actual column-aware deterministic room alternatives: retain measured site
// constraints when copied and edited, while speaking actual appliance scope.
const columnBrief={kind:'kitchen',w:6000,d:5000,h:2800,style:'luxury',
 features:[{id:'private-generated-door',type:'door',wall:'south',offsetMm:0,widthMm:900,sillMm:0,heightMm:2100},{id:'private-generated-window',type:'window',wall:'north',offsetMm:2800,widthMm:1200,sillMm:1000,heightMm:1200}],
 columns:[{id:'private-generated-column',x:5500,z:4500,w:300,d:300}]};
const columnOptions=planOptions(columnBrief);
const columnOption=columnOptions.find(o=>o.estimate.excludedItems.some(i=>i.type==='fridge')&&o.estimate.excludedItems.some(i=>i.type==='oven-tower')&&o.estimate.excludedItems.some(i=>i.type==='hob-base'));
assert.ok(columnOption);
assert.deepEqual(columnOption.project.room.features,columnBrief.features);
assert.deepEqual(columnOption.project.room.columns,columnBrief.columns);
const copiedColumnProject=structuredClone(columnOption.project);
const editableColumnPiece=copiedColumnProject.pieces.find(p=>p.type==='base');
assert.ok(editableColumnPiece);
const editedColumnProject=applyEdit(copiedColumnProject,{op:'update',id:editableColumnPiece.id,patch:{finish:editableColumnPiece.finish==='walnut'?'oak':'walnut'}});
assert.deepEqual(editedColumnProject.room,copiedColumnProject.room);
assert.deepEqual(copiedColumnProject,columnOption.project);
for(const p of [columnOption.project,editedColumnProject]){
 const q=estimate(p),en=designSpeechSummary(p,{estimate:q}),ar=designSpeechSummary(p,{lang:'ar-JO',estimate:q});
 assert.match(en,/Recorded measured openings: doors 1, windows 1/);
 assert.match(en,/Recorded existing room columns: 1/);
 assert.match(en,/modeled as full-height; verify dimensions and actual structure on site/);
 assert.match(en,/Refrigerator supply excluded: 1/);
 assert.match(en,/Oven appliance supply excluded/);
 assert.match(en,/Cooktop appliance supply excluded/);
 assert.match(ar,/الأبواب ١، النوافذ ١/);
 assert.match(ar,/الأعمدة القائمة المسجّلة في الغرفة: ١/);
 const amount=Math.round(q.total*1000),dinar=Math.floor(amount/1000),fils=amount%1000,num=new Intl.NumberFormat('ar-JO',{useGrouping:false,maximumFractionDigits:0});
 assert.ok(en.includes(dinar+' Jordanian dinars'+(fils?' and '+fils+' fils':'')));
 assert.ok(ar.includes(num.format(dinar)+' دينار أردني'+(fils?' و'+num.format(fils)+' فلس':'')));
 assert.doesNotMatch(en+ar,/private-generated-door|private-generated-window|private-generated-column|AI-generated|certified structure/);
}
const legacyColumnFree=structuredClone(columnOption.project);delete legacyColumnFree.room.columns;
const legacyEn=designSpeechSummary(legacyColumnFree,{estimate:estimate(legacyColumnFree)});
assert.doesNotMatch(legacyEn,/Recorded existing room columns/);
assert.match(legacyEn,/Recorded measured openings: doors 1, windows 1/);
console.log('PASS: actual column-aware deterministic kitchen option with door/window/appliance exclusions, accurate bilingual counts/JOD/fils, copy and manual edit preserve measured notes, legacy absent unchanged.');


// Actual custom wardrobe shelf underside elevations: preserve exact heights,
// per-piece grouping, baseline amount, localized numbers and price caveat.
let customShelves=newProject('custom');
customShelves=applyEdit(customShelves,{op:'add',piece:{type:'wardrobe',id:'private-custom-shelf-one',x:0,z:0,w:1200,d:600,h:2400,interior:{front:'sliding-mirror',shelves:3,drawers:0,hanging:'none'},lighting:'vertical-led'}});
customShelves=applyEdit(customShelves,{op:'add',piece:{type:'wardrobe',id:'private-custom-shelf-two',x:1200,z:0,w:1200,d:600,h:2400,interior:{front:'hinged',shelves:2,drawers:0,hanging:'none'}}});
const shelfBaseline=estimate(customShelves),shelfOriginal=structuredClone(customShelves);
assert.equal(unquotedShelfPositionNote(customShelves),'');
customShelves=applyEdit(customShelves,{op:'update',id:'private-custom-shelf-one',patch:{shelfHeightsMm:[300,815,1700]}});
customShelves=applyEdit(customShelves,{op:'update',id:'private-custom-shelf-two',patch:{shelfHeightsMm:[475,1380]}});
const customShelfQuote=estimate(customShelves),shelfEn=designSpeechSummary(customShelves,{estimate:customShelfQuote}),shelfAr=designSpeechSummary(customShelves,{lang:'ar-JO',estimate:customShelfQuote});
assert.equal(customShelfQuote.total,shelfBaseline.total);
assert.deepEqual(customShelfQuote.unquotedShelfPositions.map(x=>x.shelfHeightsMm),[[300,815,1700],[475,1380]]);
assert.ok(customShelfQuote.items.every(x=>x.shelfPositionPriceStatus==='unquoted-shelf-position-machining'));
assert.match(shelfEn,/from the cabinet base to each shelf underside: Custom wardrobe 1: 300 millimetres, 815 millimetres, 1700 millimetres; Custom wardrobe 2: 475 millimetres, 1380 millimetres/);
assert.match(shelfEn,/Custom drilling, attachments and shelf supports are unquoted/);
assert.match(shelfEn,/Illustrative priced subtotal/);
assert.match(shelfEn,/Full budget fit cannot be confirmed/);
assert.match(shelfEn,/Sliding tracks, mechanisms and mirror or finish surcharges are unquoted/);
assert.match(shelfEn,/LED strips, drivers, wiring and installation are unquoted/);
assert.match(shelfAr,/من قاعدة الخزانة إلى أسفل كل رف: خزانة مخصصة ١: ٣٠٠ مليمتر، ٨١٥ مليمتر، ١٧٠٠ مليمتر؛ خزانة مخصصة ٢: ٤٧٥ مليمتر، ١٣٨٠ مليمتر/);
assert.match(shelfAr,/أعمال التخريم والتثبيت ودعامات الرفوف المخصصة غير مسعّرة/);
assert.match(shelfAr,/المجموع الجزئي الإرشادي للعناصر المسعّرة/);
assert.doesNotMatch(shelfEn+shelfAr,/private-custom-shelf/);
assert.equal(unquotedShelfPositionNote({pieces:[{...customShelves.pieces[0],shelfHeightsMm:[300,315,500]}]}),'');
assert.match(designSpeechSummary(customShelves,{estimate:{total:1250.25}}),/1250 Jordanian dinars and 250 fils/);
assert.match(designSpeechSummary(customShelves,{lang:'ar-JO',estimate:{total:1250.25}}),/١٢٥٠ دينار أردني و٢٥٠ فلس/);
for(const p of customShelves.pieces)customShelves=applyEdit(customShelves,{op:'update',id:p.id,patch:{shelfHeightsMm:[]}});
assert.equal(unquotedShelfPositionNote(customShelves),'');
assert.deepEqual(customShelves,shelfOriginal);
assert.equal(designSpeechSummary(customShelves,{estimate:estimate(customShelves)}),designSpeechSummary(shelfOriginal,{estimate:shelfBaseline}));
console.log('PASS: exact validated custom wardrobe shelf heights per unit, bilingual quote exclusions and combined sliding/LED cautions, reset preserves legacy transcript and JOD/fils.');


// Laundry room: canonical appliance allowances are separate from cabinetry
// and do not represent appliance purchases or installation/service quotes.
const laundryProject=newProject('laundry'),laundryQuote=estimate(laundryProject);
assert.equal(designKindLabel('laundry'),'Laundry room');
assert.equal(designKindLabel('laundry','ar-JO'),'غرفة الغسيل');
assert.deepEqual(laundryQuote.excludedItems.map(x=>[x.type,x.reason]),[['washer-space','WASHER_SUPPLY_EXCLUDED'],['dryer-space','DRYER_SUPPLY_EXCLUDED']]);
assert.ok(laundryQuote.items.filter(x=>['washer-space','dryer-space'].includes(x.type)).every(x=>x.amount===0));
const laundryEn=designSpeechSummary(laundryProject,{estimate:laundryQuote}),laundryAr=designSpeechSummary(laundryProject,{lang:'ar-JO',estimate:laundryQuote});
assert.match(laundryEn,/Laundry room. Width 3500 millimetres/);
assert.match(laundryEn,/Washing machine allowance \(supply excluded\): 1/);
assert.match(laundryEn,/Tumble dryer allowance \(supply excluded\): 1/);
assert.match(laundryEn,/Washing machine space allowances: 1. Tumble dryer space allowances: 1/);
assert.match(laundryEn,/Illustrative priced subtotal/);
assert.match(laundryEn,/Appliance purchase, installation and water, drainage, electrical and ventilation services are excluded/);
assert.match(laundryEn,/Full budget fit cannot be confirmed/);
assert.doesNotMatch(laundryEn,/Other excluded items/);
assert.match(laundryAr,/غرفة الغسيل/);
assert.match(laundryAr,/عدد المساحات المخصصة لغسالات الملابس: ١؛ عدد المساحات المخصصة لنشافات الملابس: ١/);
assert.match(laundryAr,/لا يشمل التقدير شراء الأجهزة أو تركيبها أو تمديدات المياه والصرف والكهرباء والتهوية اللازمة/);
assert.match(laundryAr,/المجموع الجزئي الإرشادي للعناصر المسعّرة/);
assert.match(laundryAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.match(designSpeechSummary(laundryProject,{estimate:1250.25}),/Illustrative priced subtotal: 1250 Jordanian dinars and 250 fils/);
assert.match(designSpeechSummary(laundryProject,{lang:'ar-JO',estimate:1250.25}),/١٢٥٠ دينار أردني و٢٥٠ فلس/);
assert.equal(laundryApplianceNote(newProject('kitchen')),'');
const allowanceOnly=applyEdit(newProject('custom'),{op:'add',piece:{type:'dryer-space',x:0,z:0,id:'private-laundry-space'}});
const allowanceText=designSpeechSummary(allowanceOnly,{estimate:estimate(allowanceOnly)});
assert.match(allowanceText,/Tumble dryer space allowances: 1/);
assert.doesNotMatch(allowanceText,/Washing machine space allowances|private-laundry-space|Other excluded items/);
console.log('PASS: actual laundry model allowances, zero appliance supply prices, separate bilingual installation/services and incomplete budget caveats, precise numeric-only JOD/fils and custom-room privacy.');


// Measured utilities are existing point references, not operating services
// or installation work; unchanged quote and actual prior appliance exclusions.
const privateUtilities=[
 {id:'private-utility-water-1',type:'water',wall:'north',offsetMm:1800,heightMm:400},
 {id:'private-utility-water-2',type:'water',wall:'north',offsetMm:1950,heightMm:400},
 {id:'private-utility-drain',type:'drain',wall:'north',offsetMm:1850,heightMm:200},
 {id:'private-utility-electric',type:'electrical',wall:'west',offsetMm:300,heightMm:1000},
 {id:'private-utility-vent',type:'ventilation',wall:'east',offsetMm:900,heightMm:2200}
];
const utilityProject=applyEdit(laundryProject,{op:'room',patch:{utilities:privateUtilities}}),utilityQuote=estimate(utilityProject);
assert.deepEqual(utilityQuote,laundryQuote);
assert.equal(utilityProject.pieces.length,laundryProject.pieces.length);
assert.deepEqual(bom(utilityProject).panels,bom(laundryProject).panels);
const utilityEn=designSpeechSummary(utilityProject,{estimate:utilityQuote}),utilityAr=designSpeechSummary(utilityProject,{lang:'ar-JO',estimate:utilityQuote});
assert.match(utilityEn,/Recorded existing measured utility points: 5; water 2, drainage 1, electrical 1, ventilation 1/);
assert.match(utilityEn,/Site reference points only, not verified functioning services or installation routes/);
assert.match(utilityEn,/utility work and installation are excluded from the furniture estimate/);
assert.match(utilityEn,/Tumble dryer space allowances: 1/);
assert.match(utilityEn,/Illustrative priced subtotal/);
assert.match(utilityAr,/نقاط الخدمات القائمة المقاسة والمسجّلة: ٥؛ المياه ٢، الصرف ١، الكهرباء ١، التهوية ١/);
assert.match(utilityAr,/لا تؤكد جاهزية الخدمات للتشغيل أو مسارات التمديدات/);
assert.match(utilityAr,/أعمال الخدمات والتركيب ليست ضمن تقدير الأثاث/);
assert.match(utilityAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(utilityEn+utilityAr,/private-utility/);
assert.match(designSpeechSummary(utilityProject,{estimate:1250.25}),/1250 Jordanian dinars and 250 fils/);
assert.match(designSpeechSummary(utilityProject,{lang:'ar-JO',estimate:1250.25}),/١٢٥٠ دينار أردني و٢٥٠ فلس/);
assert.equal(measuredUtilityNote({...utilityProject.room,utilities:[{...privateUtilities[0],heightMm:2800}]}),'');
assert.equal(measuredUtilityNote({...utilityProject.room,utilities:[privateUtilities[0],privateUtilities[0]]}),'');
assert.equal(measuredUtilityNote(laundryProject.room),'');
const utilityReset=applyEdit(utilityProject,{op:'room',patch:{utilities:[]}});
assert.deepEqual(utilityReset,laundryProject);
assert.equal(designSpeechSummary(utilityReset,{estimate:estimate(utilityReset)}),laundryEn);
console.log('PASS: actual measured utility points by type and exact bilingual count, unchanged quote/BOM, existing laundry exclusions, invalid records suppressed, absent summary unchanged, local JOD/fils and privacy.');


// L-shaped measured outline: exact geometry (even non-round mm²), not
// occupied area, certified clear circulation, or a structural assessment.
const notchedLaundry=applyEdit(utilityProject,{op:'room',patch:{notch:{corner:'south-east',w:1251,d:703}}});
const notchedQuote=estimate(notchedLaundry),notchedEn=designSpeechSummary(notchedLaundry,{estimate:notchedQuote}),notchedAr=designSpeechSummary(notchedLaundry,{lang:'ar-JO',estimate:notchedQuote});
assert.deepEqual(notchedQuote,utilityQuote);
assert.match(notchedEn,/Measured L-shaped room outline. Missing south-east corner: width 1251 millimetres, depth 703 millimetres/);
assert.match(notchedEn,/Net modeled floor area, before deducting columns and furniture: 8.570547 square metres/);
assert.match(notchedEn,/not structural or verified accessibility approval/);
assert.match(notchedEn,/Recorded existing measured utility points: 5/);
assert.match(notchedEn,/Tumble dryer space allowances: 1/);
assert.match(notchedEn,/Illustrative priced subtotal/);
assert.match(notchedAr,/الزاوية المستقطعة: الجنوبية الشرقية، العرض ١٢٥١ مليمتر والعمق ٧٠٣ مليمتر/);
assert.match(notchedAr,/مساحة الأرضية الصافية حسب المخطط، قبل خصم الأعمدة والأثاث: ٨٫٥٧٠٥٤٧ متر مربع/);
assert.match(notchedAr,/ليس اعتماداً إنشائياً أو تأكيداً لسهولة الوصول والحركة/);
assert.match(notchedAr,/نقاط الخدمات القائمة المقاسة والمسجّلة: ٥/);
assert.match(notchedAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.equal(measuredFootprintNote(utilityProject.room),'');
assert.equal(measuredFootprintNote({...utilityProject.room,notch:{corner:'south-east',w:3400,d:703}}),'');
for(const [corner,arabic] of [['north-west','الشمالية الغربية'],['north-east','الشمالية الشرقية'],['south-west','الجنوبية الغربية'],['south-east','الجنوبية الشرقية']]){
 const r={w:5000,d:4000,h:2700,notch:{corner,w:1000,d:1000}};
 assert.ok(measuredFootprintNote(r).includes('Missing '+corner+' corner'));
 assert.ok(measuredFootprintNote(r,'ar-JO').includes(arabic));
 assert.match(measuredFootprintNote(r),/19 square metres/);
}
const resetNotch=applyEdit(notchedLaundry,{op:'room',patch:{notch:null}});
assert.deepEqual(resetNotch,utilityProject);
assert.equal(designSpeechSummary(resetNotch,{estimate:estimate(resetNotch)}),utilityEn);
console.log('PASS: measured L-shaped room missing-corner dimensions, exact localized net modeled floor area, all four physical corners, site/accessibility caveat, unchanged quote and prior utility/laundry warnings, rectangle reset.');


// Actual custom right hinge of eligible single hinged/glass leaf: local
// direction is relative to cabinet front, not room rotation or RTL.
let hingeVoice=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'private-hinge',w:600,d:600,h:900,x:500,z:500,rotation:90,interior:{front:'hinged',shelves:1,drawers:0,hanging:'none'}}});
const hingeVoiceBase=structuredClone(hingeVoice),hingeVoiceQ0=estimate(hingeVoice);
assert.equal(unquotedDoorHingeNote(hingeVoice),'');
hingeVoice=applyEdit(hingeVoice,{op:'update',id:'private-hinge',patch:{doorHinge:'right'}});
const hingeVoiceQ=estimate(hingeVoice),hingeVoiceEn=designSpeechSummary(hingeVoice,{estimate:hingeVoiceQ}),hingeVoiceAr=designSpeechSummary(hingeVoice,{lang:'ar-JO',estimate:hingeVoiceQ});
assert.equal(hingeVoiceQ0.total,hingeVoiceQ.total);
assert.equal(hingeVoiceQ.items[0].doorHingePriceStatus,'unquoted-door-hardware-configuration');
assert.deepEqual(hingeVoiceQ.unquotedDoorHinges,[{id:'private-hinge',type:'base',doorHinge:'right',reason:'CUSTOM_DOOR_HARDWARE_CONFIGURATION_UNQUOTED'}]);
assert.match(hingeVoiceEn,/Single doors hinged on the right when facing the cabinet front/);
assert.match(hingeVoiceEn,/Actual hinge hardware, drilling and fitting are unquoted/);
assert.match(hingeVoiceEn,/Illustrative priced subtotal/);
assert.match(hingeVoiceEn,/Full budget fit cannot be confirmed/);
assert.match(hingeVoiceAr,/أبواب مفردة بمفصلات على اليمين عند مواجهة واجهة الخزانة/);
assert.match(hingeVoiceAr,/المفصلات والملحقات الفعلية والتخريم والتركيب الخاص غير مسعّرة/);
assert.match(hingeVoiceAr,/المجموع الجزئي الإرشادي للعناصر المسعّرة/);
assert.match(hingeVoiceAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(hingeVoiceEn+hingeVoiceAr,/private-hinge/);
assert.match(designSpeechSummary(hingeVoice,{estimate:1250.25}),/1250 Jordanian dinars and 250 fils/);
assert.match(designSpeechSummary(hingeVoice,{lang:'ar-JO',estimate:1250.25}),/١٢٥٠ دينار أردني و٢٥٠ فلس/);
for(const rotation of [0,90,180,270])for(const front of ['hinged','glass']){
 const rotated=applyEdit(hingeVoice,{op:'update',id:'private-hinge',patch:{rotation,interior:{front}}});
 assert.match(unquotedDoorHingeNote(rotated),/right when facing the cabinet front/);
}
assert.equal(unquotedDoorHingeNote({pieces:[{...hingeVoice.pieces[0],w:1200}]}),'');
assert.equal(unquotedDoorHingeNote({pieces:[{...hingeVoice.pieces[0],interior:{front:'open'}}]}),'');
hingeVoice=applyEdit(hingeVoice,{op:'update',id:'private-hinge',patch:{doorHinge:'left'}});
assert.deepEqual(hingeVoice,hingeVoiceBase);
assert.equal(designSpeechSummary(hingeVoice,{estimate:estimate(hingeVoice)}),designSpeechSummary(hingeVoiceBase,{estimate:hingeVoiceQ0}));
console.log('PASS: actual right hinge single leaf, all cardinal rotations and glass/hinged fronts, bilingual incomplete quote/JOD/fils, invalid unsupported suppressed and default left reset unchanged.');

// Handleless visual configuration on actual hinged board and open drawer
// front units, with separate hinge hardware caution and no mechanism claim.
let handlesVoice=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'private-handle-base',w:600,d:600,h:900,x:500,z:500,rotation:90,doorHinge:'right'}});
handlesVoice=applyEdit(handlesVoice,{op:'add',piece:{type:'drawer',id:'private-handle-drawer',x:1800,z:500,interior:{front:'open',drawers:3,shelves:0,hanging:'none'}}});
const handlesBase=structuredClone(handlesVoice),handlesQ0=estimate(handlesBase);
assert.equal(unquotedHandleSystemNote(handlesVoice),'');
for(const p of handlesVoice.pieces)handlesVoice=applyEdit(handlesVoice,{op:'update',id:p.id,patch:{handleSystem:'push-to-open'}});
const handlesQ=estimate(handlesVoice),handlesEn=designSpeechSummary(handlesVoice,{estimate:handlesQ}),handlesAr=designSpeechSummary(handlesVoice,{lang:'ar-JO',estimate:handlesQ});
assert.equal(handlesQ.total,handlesQ0.total);
assert.equal(handlesQ.unquotedHandleSystems.length,2);
assert.ok(handlesQ.items.every(x=>x.handleSystemPriceStatus==='unquoted-push-to-open-hardware'));
assert.equal(handlesQ.unquotedDoorHinges.length,1);
assert.match(handlesEn,/Units with handleless fronts \(push-to-open appearance\)/);
assert.match(handlesEn,/not a verified push-to-open mechanism/);
assert.match(handlesEn,/Push-to-open hardware, drilling and installation are unquoted/);
assert.match(handlesEn,/Single doors hinged on the right when facing the cabinet front/);
assert.match(handlesEn,/Illustrative priced subtotal/);
assert.match(handlesEn,/Full budget fit cannot be confirmed/);
assert.match(handlesAr,/وحدات بواجهات دون مقابض \(مظهر فتح بالضغط\)/);
assert.match(handlesAr,/ليس آلية فتح بالضغط معتمدة/);
assert.match(handlesAr,/آليات الفتح بالضغط والتخريم والتركيب الخاص غير مسعّرة/);
assert.match(handlesAr,/أبواب مفردة بمفصلات على اليمين عند مواجهة واجهة الخزانة/);
assert.match(handlesAr,/المجموع الجزئي الإرشادي للعناصر المسعّرة/);
assert.doesNotMatch(handlesEn+handlesAr,/private-handle/);
assert.match(designSpeechSummary(handlesVoice,{estimate:1250.25}),/1250 Jordanian dinars and 250 fils/);
assert.match(designSpeechSummary(handlesVoice,{lang:'ar-JO',estimate:1250.25}),/١٢٥٠ دينار أردني و٢٥٠ فلس/);
assert.equal(unquotedHandleSystemNote({pieces:[{...handlesVoice.pieces[0],interior:{front:'glass'}}]}),'');
assert.equal(unquotedHandleSystemNote({pieces:[{...handlesVoice.pieces[1],interior:{front:'open',drawers:0}}]}),'');
for(const p of handlesVoice.pieces)handlesVoice=applyEdit(handlesVoice,{op:'update',id:p.id,patch:{handleSystem:'standard'}});
assert.deepEqual(handlesVoice,handlesBase);
assert.equal(designSpeechSummary(handlesVoice,{estimate:estimate(handlesVoice)}),designSpeechSummary(handlesBase,{estimate:handlesQ0}));
console.log('PASS: compatible hinged and open drawer handleless visuals, actual quote flags/counts, separate right-hinge caveat, exact bilingual JOD/fils, unsupported and standard-reset unchanged.');

// Native pause/resume never re-enqueues text. Delayed termination callbacks
// from an interrupted utterance cannot change a later read; hidden and
// navigation stop while paused. No microphone methods exposed.
const synth=window.speechSynthesis,priorReaderSpeaks=speakCount;
assert.equal(typeof synth.pause,'undefined');
const absentPause=createLocalReader();
assert.equal(absentPause.supportsPause(),false);assert.equal(absentPause.pause(),false);absentPause.dispose();
let pauses=0,resumes=0,pausedState=false,speakingState=false,queuedState=false,pauseNoop=false;
Object.defineProperties(synth,{paused:{configurable:true,get:()=>pausedState},speaking:{configurable:true,get:()=>speakingState},pending:{configurable:true,get:()=>queuedState}});
synth.speak=u=>{assert.equal(pausedState,false);speakingState=true;speakCount++;};
synth.pause=()=>{pauses++;if(!pauseNoop)pausedState=true;};
synth.resume=()=>{resumes++;pausedState=false;};
synth.cancel=()=>{cancelCount++;speakingState=false;queuedState=false;};
const pauseStatuses=[],pauseReader=createLocalReader({onStatus:s=>pauseStatuses.push(s)});
assert.equal(pauseReader.supportsPause(),true);
assert.equal(pauseReader.pause(),false);assert.equal(pauseReader.resume(),false);
assert.equal(pauseReader.readDesign(model,{lang:'ar',estimate:1250.25}),true);
assert.match(lastUtterance.text,/١٢٥٠ دينار أردني و٢٥٠ فلس/);
const pausedU=lastUtterance,staleEnd=pausedU.onend,staleError=pausedU.onerror;
assert.equal(pauseReader.pause(),true);assert.equal(pauseStatuses.at(-1),'paused');
assert.equal(pauseReader.pause(),false);assert.equal(pauses,1);
assert.equal(pauseReader.resume(),true);assert.equal(pauseStatuses.at(-1),'speaking');
assert.equal(pauseReader.resume(),false);assert.equal(resumes,1);
assert.equal(lastUtterance,pausedU);assert.equal(speakCount,priorReaderSpeaks+1);
assert.equal(pauseReader.pause(),true);assert.equal(pauseReader.stop(),true);
assert.equal(pauseStatuses.at(-1),'idle');assert.equal(pausedState,false);
assert.equal(pauseReader.resume(),false);assert.equal(speakCount,priorReaderSpeaks+1);
assert.equal(pauseReader.readDesign(model,{lang:'en',estimate:1250.25}),true);
staleEnd();staleError({error:'interrupted'});assert.equal(pauseStatuses.at(-1),'speaking');
assert.equal(pauseReader.pause(),true);doc.hidden=true;events.get('visibilitychange')();
assert.equal(pauseStatuses.at(-1),'idle');assert.equal(pauseReader.resume(),false);
doc.hidden=false;
assert.equal(pauseReader.readDesign(model,{lang:'en'}),true);
assert.equal(pauseReader.pause(),true);events.get('pagehide')();
assert.equal(pauseStatuses.at(-1),'idle');assert.equal(pauseReader.resume(),false);
assert.equal(pauseReader.readDesign(model,{lang:'en'}),true);
pauseNoop=true;assert.equal(pauseReader.pause(),false);assert.equal(pauseStatuses.at(-1),'error');assert.equal(pauseReader.resume(),false);
pauseNoop=false;
assert.equal(speakCount,priorReaderSpeaks+4);
pauseReader.dispose();
assert.equal(pauseReader.supportsPause(),false);
assert.equal(pauseReader.resume(),false);
console.log('PASS: native pause/resume same utterance, rapid controls guarded, stop/hide/pagehide while paused, stale terminal event ignored, unsupported/no-op fail closed, AR/JOD/fils remains exact and no unwanted restart.');

// Custom actual wardrobe rail centre is localized in mm; independent
// shelf and LED quote flags remain incomplete and canonical reset is exact.
let railVoice=applyEdit(newProject('custom'),{op:'add',piece:{type:'wardrobe',id:'private-rail-voice',x:1000,z:1000,w:1200,h:2600,d:600,rotation:90,interior:{front:'open',shelves:2,drawers:0,hanging:'long'},shelfHeightsMm:[1800,2200],lighting:'vertical-led'}});
const railVoiceBase=structuredClone(railVoice),railVoiceQ0=estimate(railVoiceBase);
assert.equal(unquotedRailPositionNote(railVoice),'');
railVoice=applyEdit(railVoice,{op:'update',id:'private-rail-voice',patch:{railHeightMm:1700}});
const railQ=estimate(railVoice),railEn=designSpeechSummary(railVoice,{estimate:railQ}),railAr=designSpeechSummary(railVoice,{lang:'ar-JO',estimate:railQ});
assert.equal(railQ.total,railVoiceQ0.total);
assert.deepEqual(railQ.unquotedRailPositions,[{id:'private-rail-voice',type:'wardrobe',railHeightMm:1700,reason:'CUSTOM_RAIL_POSITION_SUPPORT_UNQUOTED'}]);
assert.match(railEn,/Custom clothes rail centre height from the cabinet base: Custom wardrobe 1: 1700 millimetres/);
assert.match(railEn,/Actual rail hardware, supports, drilling and fitting are unquoted/);
assert.match(railEn,/Custom drilling, attachments and shelf supports are unquoted/);
assert.match(railEn,/LED strips, drivers, wiring and installation are unquoted/);
assert.match(railEn,/Illustrative priced subtotal/);
assert.match(railAr,/ارتفاع مركز قضيب تعليق الملابس المخصص من قاعدة الخزانة: خزانة مخصصة ١: ١٧٠٠ مليمتر/);
assert.match(railAr,/ملحقات قضيب التعليق الفعلية والدعامات والتخريم والتثبيت الخاص غير مسعّرة/);
assert.match(railAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(railEn+railAr,/private-rail-voice/);
assert.match(designSpeechSummary(railVoice,{estimate:1250.25}),/1250 Jordanian dinars and 250 fils/);
assert.match(designSpeechSummary(railVoice,{lang:'ar-JO',estimate:1250.25}),/١٢٥٠ دينار أردني و٢٥٠ فلس/);
assert.equal(unquotedRailPositionNote({pieces:[{...railVoice.pieces[0],railHeightMm:400}]}),'');
railVoice=applyEdit(railVoice,{op:'update',id:'private-rail-voice',patch:{railHeightMm:null}});
assert.deepEqual(railVoice,railVoiceBase);
assert.equal(designSpeechSummary(railVoice,{estimate:estimate(railVoice)}),designSpeechSummary(railVoiceBase,{estimate:railVoiceQ0}));
console.log('PASS actual custom rail centre exact bilingual heights, baseline unchanged, concurrent shelf/LED unquoted and exact JOD/fils, invalid suppressed, canonical automatic reset.');

// Custom shelves count exact thickness groups without implying changed carcass.
let thickVoice=applyEdit(newProject('custom'),{op:'add',piece:{type:'wardrobe',id:'private-thick-shelf',x:500,z:500,w:1200,d:600,h:2600,interior:{front:'open',shelves:2,drawers:0,hanging:'long'},shelfHeightsMm:[1800,2200],railHeightMm:1700,lighting:'vertical-led'}});
thickVoice=applyEdit(thickVoice,{op:'add',piece:{type:'shelving',id:'private-thick-open',x:2000,z:500}});
const thickBase=structuredClone(thickVoice),thickQ0=estimate(thickBase);
thickVoice=applyEdit(thickVoice,{op:'update',id:'private-thick-shelf',patch:{shelfThicknessMm:36}});
thickVoice=applyEdit(thickVoice,{op:'update',id:'private-thick-open',patch:{shelfThicknessMm:25}});
const thickQ=estimate(thickVoice),thickEn=designSpeechSummary(thickVoice,{estimate:thickQ}),thickAr=designSpeechSummary(thickVoice,{lang:'ar-JO',estimate:thickQ});
assert.equal(thickQ.total,thickQ0.total);assert.equal(thickQ.unquotedShelfThicknesses.length,2);
assert.match(thickEn,/Custom shelf thicknesses: 25 millimetres: 1 unit; 36 millimetres: 1 unit/);
assert.match(thickEn,/Cabinet carcass thickness is unchanged/);
assert.match(thickEn,/Material, edging, machining and supports are unquoted/);
assert.match(thickEn,/Actual rail hardware, supports, drilling and fitting are unquoted/);
assert.match(thickEn,/Illustrative priced subtotal/);
assert.match(thickAr,/سماكات الرفوف المخصصة: ٢٥ مليمتر: ١ وحدة؛ ٣٦ مليمتر: ١ وحدة/);
assert.match(thickAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(thickEn+thickAr,/private-thick/);
assert.match(designSpeechSummary(thickVoice,{estimate:1250.25}),/1250 Jordanian dinars and 250 fils/);
for(const p of thickVoice.pieces)thickVoice=applyEdit(thickVoice,{op:'update',id:p.id,patch:{shelfThicknessMm:18}});
assert.deepEqual(thickVoice,thickBase);assert.equal(unquotedShelfThicknessNote(thickVoice),'');
assert.equal(designSpeechSummary(thickVoice,{estimate:estimate(thickVoice)}),designSpeechSummary(thickBase,{estimate:thickQ0}));
console.log('PASS custom 25/36 mm actual shelf thickness groups, standard 18 mm baseline, unchanged carcass and quote, bilingual uncertainty and existing rail/shelf/LED warnings.');

// Actual inner L-return opening references, both physical walls and all four
// notch corners; no price or structural/door swing claim.
for(const corner of ['north-west','north-east','south-west','south-east']){
 const baseReturn=applyEdit(newProject('custom'),{op:'room',patch:{notch:{corner,w:1500,d:1400},features:[{id:'private-outer',type:'window',wall:corner.startsWith('north')?'south':'north',offsetMm:1000,widthMm:900,sillMm:900,heightMm:1100}]}});
 const returnFeatures=[...baseReturn.room.features,{id:'private-h-return',type:'window',wall:'notch-horizontal',offsetMm:100,widthMm:1000,sillMm:900,heightMm:1000},{id:'private-v-return',type:'door',wall:'notch-vertical',offsetMm:150,widthMm:850,sillMm:0,heightMm:2100}];
 const withReturns=applyEdit(baseReturn,{op:'room',patch:{features:returnFeatures}}),returnQuote=estimate(withReturns),returnEn=designSpeechSummary(withReturns,{estimate:returnQuote}),returnAr=designSpeechSummary(withReturns,{lang:'ar-JO',estimate:returnQuote});
 assert.deepEqual(returnQuote,estimate(baseReturn));
 assert.deepEqual(measuredOpeningCounts(withReturns.room,withReturns.pieces),{door:1,window:2});
 assert.match(returnEn,/Recorded measured openings: doors 1, windows 2/);
 assert.match(returnEn,/horizontal inner return: doors 0, windows 1; vertical inner return: doors 1, windows 0/);
 assert.match(returnEn,/verify dimensions, installation, lintels, door swing and actual clearance on site/);
 assert.match(returnEn,/not structural or accessibility approval/);
 assert.match(returnAr,/الأبواب ١، النوافذ ٢/);
 assert.match(returnAr,/الجدار الداخلي الأفقي للزاوية المستقطعة: الأبواب ٠، النوافذ ١؛ الجدار الداخلي العمودي للزاوية المستقطعة: الأبواب ١، النوافذ ٠/);
 assert.match(returnAr,/اتجاه فتح الأبواب والخلوص الفعلي في الموقع/);
 assert.doesNotMatch(returnEn+returnAr,/private-(outer|h-return|v-return)/);
 assert.equal(measuredReturnOpeningNote(baseReturn.room),'');
 assert.equal(measuredReturnOpeningNote({...withReturns.room,notch:null}),'');
 assert.equal(measuredReturnOpeningNote({...withReturns.room,features:[{...returnFeatures[1],offsetMm:1300}]}),'');
 const restored=applyEdit(withReturns,{op:'room',patch:{features:baseReturn.room.features}});
 assert.equal(designSpeechSummary(restored,{estimate:estimate(restored)}),designSpeechSummary(baseReturn,{estimate:estimate(baseReturn)}));
}
console.log('PASS actual measured inner return openings all four physical corners, exact bilingual total and per-wall counts, unchanged price, invalid records suppressed, restored exterior-only summary and no structural/access approval.');

// Optional exact local budget comparison is priced scope only, with no
// automatic final-price claim or misleading rounded dinar/fils.
const budgetVoice=newProject('custom'),budgetEstimate={total:1250.25};
assert.equal(designBudgetNote(budgetVoice,{estimate:budgetEstimate}),'');
assert.equal(designBudgetNote(budgetVoice,{estimate:budgetEstimate,budgetJOD:0}),'');
assert.equal(designBudgetNote(budgetVoice,{estimate:budgetEstimate,budgetJOD:1200.0001}),'');
assert.match(designSpeechSummary(budgetVoice,{estimate:budgetEstimate,budgetJOD:1250.125}),/Target budget: 1250 Jordanian dinars and 125 fils. Priced scope exceeds the target by 0 Jordanian dinars and 125 fils/);
assert.match(designSpeechSummary(budgetVoice,{lang:'ar-JO',estimate:budgetEstimate,budgetJOD:1250.125}),/الميزانية المستهدفة: ١٢٥٠ دينار أردني و١٢٥ فلس. العناصر المسعّرة تتجاوز الهدف بمقدار ٠ دينار أردني و١٢٥ فلس/);
assert.match(designSpeechSummary(budgetVoice,{estimate:budgetEstimate,budgetJOD:1250.251}),/Priced scope is below the target by 0 Jordanian dinars and 1 fils/);
assert.match(designSpeechSummary(budgetVoice,{estimate:budgetEstimate,budgetJOD:1250.25}),/Priced scope equals the target exactly/);
assert.match(designSpeechSummary(budgetVoice,{estimate:budgetEstimate,budgetJOD:1250.25}),/not a final quotation or confirmation of total cost/);
assert.match(designBudgetNote(budgetVoice,{budgetJOD:1000}),/No reliable priced comparison is available/);
const fridgeBudget=applyEdit(budgetVoice,{op:'add',piece:{type:'fridge',x:0,z:0,id:'private-budget-fridge'}});
const fridgeBudgetQ=estimate(fridgeBudget);
assert.match(designSpeechSummary(fridgeBudget,{estimate:fridgeBudgetQ}),/Illustrative priced subtotal/);
const fridgeBudgetEn=designSpeechSummary(fridgeBudget,{estimate:fridgeBudgetQ,budgetJOD:1500}),fridgeBudgetAr=designSpeechSummary(fridgeBudget,{lang:'ar-JO',estimate:fridgeBudgetQ,budgetJOD:1500});
assert.match(fridgeBudgetEn,/Refrigerator supply excluded: 1/);
assert.match(fridgeBudgetEn,/Unquoted costs remain; full budget fit cannot be confirmed/);
assert.match(fridgeBudgetAr,/توجد تكاليف غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(fridgeBudgetEn+fridgeBudgetAr,/private-budget-fridge/);
assert.match(designBudgetNote(fridgeBudget,{estimate:1250.25,budgetJOD:1500}),/full budget fit cannot be confirmed/);
assert.match(designBudgetNote(thickBase,{estimate:1250.25,budgetJOD:1500}),/full budget fit cannot be confirmed/);
assert.doesNotMatch(designSpeechSummary(budgetVoice,{estimate:budgetEstimate}),/Target budget/);
console.log('PASS exact budget target and over/under/equal gaps in integer fils EN/AR, incomplete appliance-only and custom scope, invalid target/no estimate handled and no-budget unchanged.');

// Actual custom drawer openings preserve the entire bank and quote.
const drawBase=applyEdit(newProject('custom'),{op:'add',piece:{type:'drawer',id:'private-voice-drawer',x:500,z:500}});
const drawCustom=applyEdit(drawBase,{op:'update',id:'private-voice-drawer',patch:{drawerOpeningHeightsMm:[231,271,251]}});
const drawQ=estimate(drawCustom),drawEn=designSpeechSummary(drawCustom,{estimate:drawQ,budgetJOD:1500}),drawAr=designSpeechSummary(drawCustom,{lang:'ar-JO',estimate:drawQ,budgetJOD:1500});
assert.equal(drawQ.total,estimate(drawBase).total);
assert.deepEqual(drawQ.unquotedDrawerOpeningHeights,[{id:'private-voice-drawer',type:'drawer',drawerOpeningHeightsMm:[231,271,251],reason:'CUSTOM_DRAWER_OPENING_CONFIGURATION_UNQUOTED'}]);
assert.match(drawEn,/Custom drawer opening heights from bottom to top: .*231 millimetres, 271 millimetres, 251 millimetres/);
assert.match(drawEn,/Total drawer-bank height and baseline price are unchanged/);
assert.match(drawEn,/Actual drawer runners, machining and supports are unquoted/);
assert.match(drawEn,/Illustrative priced subtotal/);
assert.match(drawAr,/ارتفاعات فتحات الأدراج المخصصة من الأسفل إلى الأعلى: .*٢٣١ مليمتر، ٢٧١ مليمتر، ٢٥١ مليمتر/);
assert.match(drawAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(drawEn+drawAr,/private-voice-drawer/);
assert.equal(unquotedDrawerOpeningNote(drawBase),'');
assert.equal(unquotedDrawerOpeningNote({pieces:[{...drawCustom.pieces[0],drawerOpeningHeightsMm:[1,2,3]}]}),'');
const drawReset=applyEdit(drawCustom,{op:'update',id:'private-voice-drawer',patch:{drawerOpeningHeightsMm:[]}});
assert.deepEqual(drawReset,drawBase);
assert.equal(designSpeechSummary(drawReset,{estimate:estimate(drawReset)}),designSpeechSummary(drawBase,{estimate:estimate(drawBase)}));
console.log('PASS actual custom bottom-to-top drawer openings exact EN/AR, unchanged quote and bank, incomplete budget, invalid suppressed, reset exact legacy.');

// Selected piece readout uses canonical selected ID internally, actual
// dimensions and line amount, no private IDs or unrelated whole-room totals.
let selectRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'wardrobe',id:'private-select',x:500,z:500,w:1200,d:600,h:2400,rotation:90,finish:'oak',interior:{front:'open',shelves:3,drawers:0,hanging:'none'},partitionCenterMm:500}});
selectRoom=applyEdit(selectRoom,{op:'add',piece:{type:'fridge',id:'private-other',x:2200,z:500}});
const selEn=selectedFurnitureSpeechSummary(selectRoom,{selectedId:'private-select'}),selAr=selectedFurnitureSpeechSummary(selectRoom,{selectedId:'private-select',lang:'ar-JO'});
assert.match(selEn,/Selected furniture: Open wardrobe. Width 1200 millimetres, depth 600 millimetres, height 2400 millimetres. Model rotation 90 degrees/);
assert.match(selEn,/Model finish: Natural oak/);assert.match(selEn,/shelves 3, drawers 0, hanging none/);
assert.match(selEn,/divider centre 500 millimetres from the left outer edge when facing the unit, thickness 18 millimetres, left clear bay 473 and right clear bay 673 millimetres/);
assert.match(selEn,/Partial priced reference for this piece/);assert.match(selEn,/Additional divider, split panels, edging, machining and supports are unquoted/);
assert.match(selAr,/العرض ١٢٠٠ مليمتر، العمق ٦٠٠ مليمتر، الارتفاع ٢٤٠٠ مليمتر/);
assert.match(selAr,/مركز الفاصل ٥٠٠ مليمتر/);assert.match(selAr,/الفراغ الصافي يساراً ٤٧٣ ويميناً ٦٧٣ مليمتر/);
assert.doesNotMatch(selEn+selAr,/private-select|private-other|Refrigerator/);
assert.equal(selectedFurnitureSpeechSummary(selectRoom,{selectedId:'missing'}),'');
const fridgeSelect=selectedFurnitureSpeechSummary(selectRoom,{selectedId:'private-other'});
assert.match(fridgeSelect,/Unpriced space allowance; appliance supply is excluded/);
assert.doesNotMatch(fridgeSelect,/Illustrative estimate for this piece: 0/);
const selectedQuote=estimate(selectRoom);
assert.match(designSpeechSummary(selectRoom,{estimate:selectedQuote}),/left clear bay 473 and right clear bay 673 millimetres/);
const partitionReset=applyEdit(selectRoom,{op:'update',id:'private-select',patch:{partitionCenterMm:null}});
assert.equal(unquotedPartitionNote(partitionReset),'');assert.equal(estimate(partitionReset).total,selectedQuote.total);
const selectedReader=createLocalReader();
const speakBefore=speakCount;assert.equal(selectedReader.readSelected(selectRoom,{selectedId:'missing'}),false);assert.equal(speakCount,speakBefore);
assert.equal(selectedReader.readSelected(selectRoom,{selectedId:'private-select',lang:'ar-JO'}),true);assert.equal(lastUtterance.text,selAr);selectedReader.stop();selectedReader.dispose();
console.log('PASS selected actual furniture exact dimensions, finish, price and model partition bays in EN/AR, appliance allowance not zero price quote, explicit same local reader and no IDs.');

// Actual 18 mm custom back, unchanged outside/price and reduced inside.
let backRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'wardrobe',id:'private-back-voice',x:500,z:500,w:1200,h:2400,d:600,interior:{front:'open',shelves:3,drawers:0,hanging:'none'}}});
const backBase=structuredClone(backRoom),backQ0=estimate(backRoom);
assert.equal(unquotedBackThicknessNote(backRoom),'');
backRoom=applyEdit(backRoom,{op:'update',id:'private-back-voice',patch:{backThicknessMm:18}});
const backQuote=estimate(backRoom),backEn=designSpeechSummary(backRoom,{estimate:backQuote,budgetJOD:1500}),backAr=designSpeechSummary(backRoom,{lang:'ar-JO',estimate:backQuote,budgetJOD:1500});
assert.equal(backQuote.total,backQ0.total);
assert.deepEqual(backQuote.unquotedBackThicknesses,[{id:'private-back-voice',type:'wardrobe',backThicknessMm:18,reason:'CUSTOM_BACK_BOARD_CONFIGURATION_UNQUOTED'}]);
assert.match(backEn,/Custom back-board thickness 18 millimetres instead of 8 millimetres/);
assert.match(backEn,/Interior depth is reduced by 10 millimetres with unchanged exterior dimensions/);
assert.match(backEn,/Actual board, edging, joinery, fitting and supports are unquoted/);
assert.match(backAr,/لوح الظهر المخصص بسماكة ١٨ مليمتر بدلاً من ٨ مليمتر/);
assert.match(backAr,/يقل العمق الداخلي بمقدار ١٠ مليمتر دون تغيير الأبعاد الخارجية/);
assert.match(backAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.match(selectedFurnitureSpeechSummary(backRoom,{selectedId:'private-back-voice'}),/Partial priced reference for this piece.*Custom back-board thickness 18 millimetres/);
assert.doesNotMatch(backEn+backAr,/private-back-voice/);
backRoom=applyEdit(backRoom,{op:'update',id:'private-back-voice',patch:{backThicknessMm:8}});
assert.deepEqual(backRoom,backBase);
assert.equal(designSpeechSummary(backRoom,{estimate:estimate(backRoom)}),designSpeechSummary(backBase,{estimate:backQ0}));
console.log('PASS actual 18 mm custom back, price and exterior unchanged, 10 mm less interior depth and incomplete EN/AR quote, selected readout, default reset unchanged.');

// Actual recessed plinth preserves outside/worktop height with reduced
// cabinet body and explicit unquoted baseline, both summary modes.
let plinthRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'base',id:'private-plinth',x:500,z:500,w:600,d:600,h:900}});
const plinthBase=structuredClone(plinthRoom),plinthQ0=estimate(plinthRoom);
plinthRoom=applyEdit(plinthRoom,{op:'update',id:'private-plinth',patch:{plinthHeightMm:100}});
const plinthQ=estimate(plinthRoom),plinthEn=designSpeechSummary(plinthRoom,{estimate:plinthQ,budgetJOD:1000}),plinthAr=designSpeechSummary(plinthRoom,{lang:'ar-JO',estimate:plinthQ,budgetJOD:1000});
assert.equal(plinthQ.total,plinthQ0.total);
assert.deepEqual(plinthQ.unquotedPlinths,[{id:'private-plinth',type:'base',plinthHeightMm:100,reason:'CUSTOM_RECESSED_PLINTH_CONFIGURATION_UNQUOTED'}]);
assert.match(plinthEn,/recessed plinth height 100 millimetres, setback 70 millimetres, cabinet body height 770 millimetres/);
assert.match(plinthEn,/Exterior unit and worktop height are unchanged/);
assert.match(plinthEn,/Plinth boards, edging, joinery, supports and fitting are unquoted/);
assert.match(plinthAr,/ارتفاع القاعدة المرتدة ١٠٠ مليمتر، الارتداد ٧٠ مليمتر، ارتفاع الجسم ٧٧٠ مليمتر/);
assert.match(plinthAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.match(selectedFurnitureSpeechSummary(plinthRoom,{selectedId:'private-plinth'}),/Partial priced reference for this piece.*recessed plinth height 100 millimetres/);
assert.doesNotMatch(plinthEn+plinthAr,/private-plinth/);
plinthRoom=applyEdit(plinthRoom,{op:'update',id:'private-plinth',patch:{plinthHeightMm:0}});
assert.deepEqual(plinthRoom,plinthBase);assert.equal(unquotedPlinthNote(plinthRoom),'');
console.log('PASS actual recessed plinth exact body/setback/height, unchanged quote/exterior, full and selected bilingual unquoted scope, default reset.');

// Actual editable wall cladding geometry is not an appliance or free stock.
const cladRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'wall-cladding',id:'private-clad',x:500,z:0,rotation:0,w:1200,d:40,h:2400,finish:'oak'}});
const cladQuote=estimate(cladRoom),cladEn=designSpeechSummary(cladRoom,{estimate:cladQuote,budgetJOD:1000}),cladAr=designSpeechSummary(cladRoom,{lang:'ar-JO',estimate:cladQuote,budgetJOD:1000});
assert.deepEqual(cladQuote.excludedItems,[{id:'private-clad',type:'wall-cladding',reason:'FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);
assert.match(cladEn,/Cladding unit 1: 15 slats, 18 millimetre backing and 22 millimetre slat thickness/);
assert.match(cladEn,/Cladding supply, installation and mounting are unquoted/);
assert.match(cladAr,/وحدة كسوة ١: ١٥ شريحة، لوح خلفي ١٨ مليمتر وسماكة الشرائح ٢٢ مليمتر/);
assert.match(cladAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(cladEn+cladAr,/Other excluded items|private-clad|appliance supply/);
const cladSelected=selectedFurnitureSpeechSummary(cladRoom,{selectedId:'private-clad'});
assert.match(cladSelected,/Cladding supply and installation are unquoted/);
assert.doesNotMatch(cladSelected,/appliance supply|estimate for this piece: 0|space allowance/);
console.log('PASS actual cladding full/selected exact EN/AR slat/backing dimensions, not appliance/free, supply and installation unquoted, full budget unknown.');

// Actual floating cabinet has measured wall contact and exact bottom/top
// elevations, not a screen or price for supplied hardware/installation.
const floatRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'floating-media',id:'private-floating',x:500,z:0,rotation:0,y:250,w:1800,h:400,d:450}});
const floatQ=estimate(floatRoom),floatEn=designSpeechSummary(floatRoom,{estimate:floatQ,budgetJOD:1000}),floatAr=designSpeechSummary(floatRoom,{lang:'ar-JO',estimate:floatQ,budgetJOD:1000});
assert.deepEqual(floatQ.excludedItems,[{id:'private-floating',type:'floating-media',reason:'FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);
assert.match(floatEn,/bottom elevation 250 millimetres and top elevation 650 millimetres above room floor; full modeled rear contact with the north wall/);
assert.match(floatEn,/Cabinet supply, installation and anchors are unquoted; no television screen is included/);
assert.match(floatEn,/does not approve wall strength, mounting or load/);
assert.match(floatAr,/الحافة السفلية ٢٥٠ مليمتر والعلوية ٦٥٠ مليمتر من أرض الغرفة؛ تلامس خلفي كامل مع الجدار الشمالي/);
assert.match(floatAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(floatEn+floatAr,/Other excluded items|private-floating|appliance supply/);
const floatSelected=selectedFurnitureSpeechSummary(floatRoom,{selectedId:'private-floating'});
assert.match(floatSelected,/Floating cabinet supply and installation are unquoted/);
assert.doesNotMatch(floatSelected,/appliance supply|estimate for this piece: 0|space allowance/);
const floatRaised=applyEdit(floatRoom,{op:'update',id:'private-floating',patch:{y:350}});
assert.match(unquotedFloatingMediaNote(floatRaised),/bottom elevation 350 millimetres and top elevation 750 millimetres/);
assert.equal(estimate(floatRaised).total,floatQ.total);
console.log('PASS actual floating cabinet default and changed bottom/top above room floor, measured rear contact, bilingual supply/installation/anchors unquoted, no screen or free/appliance claim.');

// Actual dressing island is one-face floor storage, not an appliance or
// free catalogue item; actual drawers and board top, no extra promises.
const dressingIslandRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'dressing-island',id:'private-dressing-island',x:1000,z:1000}});
const dressingIslandQ=estimate(dressingIslandRoom),dressingIslandEn=designSpeechSummary(dressingIslandRoom,{estimate:dressingIslandQ,budgetJOD:1000}),dressingIslandAr=designSpeechSummary(dressingIslandRoom,{lang:'ar-JO',estimate:dressingIslandQ,budgetJOD:1000});
assert.deepEqual(dressingIslandQ.excludedItems,[{id:'private-dressing-island',type:'dressing-island',reason:'DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);
assert.match(dressingIslandEn,/one access face, drawers 3, shelves 0, top board thickness 18 millimetres/);
assert.match(dressingIslandEn,/Island supply and installation are unquoted. No stone top, jewellery organiser or second access face/);
assert.match(dressingIslandAr,/واجهة وصول واحدة، الأدراج ٣، الرفوف ٠، سماكة اللوح العلوي ١٨ مليمتر/);
assert.match(dressingIslandAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(dressingIslandEn+dressingIslandAr,/Other excluded items|private-dressing-island|appliance supply/);
const selectedDressingIsland=selectedFurnitureSpeechSummary(dressingIslandRoom,{selectedId:'private-dressing-island'});
assert.match(selectedDressingIsland,/Dressing island supply and installation are unquoted/);
assert.doesNotMatch(selectedDressingIsland,/appliance supply|estimate for this piece: 0|space allowance/);
console.log('PASS dressing island exact actual drawer/board/single-face model, bilingual unquoted supply/install, no stone/organiser/second face, not appliance/free.');

// Actual shoe-storage geometry, no invented capacity or engineering approval.
const shoeRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'shoe-storage',id:'private-shoe',x:500,z:500}});
const shoeQuote=estimate(shoeRoom),shoeEn=designSpeechSummary(shoeRoom,{estimate:shoeQuote,budgetJOD:1000}),shoeAr=designSpeechSummary(shoeRoom,{lang:'ar-JO',estimate:shoeQuote,budgetJOD:1000});
assert.deepEqual(shoeQuote.excludedItems,[{id:'private-shoe',type:'shoe-storage',reason:'SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);
assert.match(shoeEn,/open front, 4 shelves, shelf depth 342 millimetres, minimum clear vertical gap 218 millimetres, access from the cabinet front/);
assert.match(shoeEn,/Cabinet supply, hardware, fixing and installation are unquoted/);
assert.match(shoeEn,/No shoe-count capacity, ventilation or load approval is claimed/);
assert.match(shoeAr,/عمق الرف ٣٤٢ مليمتر، أقل فراغ رأسي صافٍ ٢١٨ مليمتر/);
assert.match(shoeAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(shoeEn+shoeAr,/Other excluded items|private-shoe|appliance supply/);
const shoeSelected=selectedFurnitureSpeechSummary(shoeRoom,{selectedId:'private-shoe'});
assert.match(shoeSelected,/Shoe cabinet supply and installation are unquoted/);
assert.doesNotMatch(shoeSelected,/appliance supply|estimate for this piece: 0|space allowance/);
console.log('PASS shoe-storage exact actual shelf depth/clear gap/count/access, EN/AR unquoted supply/install, no shoe capacity or load/ventilation approval, not appliance/free.');

// Actual blind corner stationary face and single right access, separate
// worktop spec; excluded item is not a zero-price or appliance allowance.
let blindVoice=applyEdit(newProject('custom'),{op:'add',piece:{type:'blind-corner-base',id:'private-blind',x:500,z:0}});
const blindQuote=estimate(blindVoice),blindEn=designSpeechSummary(blindVoice,{estimate:blindQuote,budgetJOD:1000}),blindAr=designSpeechSummary(blindVoice,{lang:'ar-JO',estimate:blindQuote,budgetJOD:1000});
assert.deepEqual(blindQuote.excludedItems,[{id:'private-blind',type:'blind-corner-base',reason:'BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);
assert.match(blindEn,/stationary left blind front 560 millimetres wide when facing the cabinet, right access bay nominal width 500 millimetres with one hinged door 496 millimetres wide, shelves 1, quartz worktop 30 millimetres thick/);
assert.match(blindEn,/Cabinet supply, hardware and installation are unquoted/);
assert.match(blindEn,/does not verify blind-side reach, capacity or a corner pull-out mechanism/);
assert.match(blindAr,/واجهة ثابتة يساراً بعرض ٥٦٠ مليمتر.*حيز وصول يميناً بعرض اسمي ٥٠٠ مليمتر وباب مفصلي واحد بعرض ٤٩٦ مليمتر/);
assert.match(blindAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.doesNotMatch(blindEn+blindAr,/Other excluded items|private-blind|appliance supply/);
const blindSelected=selectedFurnitureSpeechSummary(blindVoice,{selectedId:'private-blind'});
assert.match(blindSelected,/Blind corner cabinet supply and installation are unquoted/);
assert.doesNotMatch(blindSelected,/appliance supply|estimate for this piece: 0|space allowance/);
blindVoice=applyEdit(blindVoice,{op:'update',id:'private-blind',patch:{worktop:{thicknessMm:40}}});
assert.match(unquotedBlindCornerNote(blindVoice),/right access bay nominal width 500 millimetres with one hinged door 496 millimetres wide, shelves 1, quartz worktop 40 millimetres thick/);
console.log('PASS blind-corner actual stationary front/bay/leaf/shelf/worktop EN/AR, excluded supply/hardware/install, selected readout not zero/appliance, no capacity approval.');

// Mounted cladding readout uses actual physical wall contact and elevations.
const mountedCladRoom=applyEdit(newProject('custom'),{op:'add',piece:{type:'wall-cladding',id:'private-mounted-clad',x:700,z:0,w:1200,d:40,h:2400,rotation:0}});
const mountedCladEn=designSpeechSummary(mountedCladRoom,{estimate:estimate(mountedCladRoom)}),mountedCladAr=selectedFurnitureSpeechSummary(mountedCladRoom,{selectedId:'private-mounted-clad',lang:'ar-JO'});
assert.match(mountedCladEn,/full modeled rear contact with the north wall, bottom elevation 0 and top elevation 2400 millimetres above room floor/);
assert.match(mountedCladEn,/No structural mounting approval/);
assert.match(mountedCladAr,/تلامس خلفي كامل في النموذج مع الجدار الشمالي، الحافة السفلية ٠ والعلوية ٢٤٠٠ مليمتر/);
assert.doesNotMatch(mountedCladEn+mountedCladAr,/private-mounted-clad/);
console.log('PASS actual mounted cladding wall-contact/elevation bilingual readout, no anchor/structural approval or private ID.');

// Actual two-sided open divider geometry; not an enclosed cabinet or zero-price appliance.
const dividerVoice=applyEdit(newProject('custom'),{op:'add',piece:{type:'room-divider',id:'private-divider',x:800,z:800}});
const dividerQuote=estimate(dividerVoice),dividerEn=designSpeechSummary(dividerVoice,{estimate:dividerQuote,budgetJOD:4000}),dividerAr=designSpeechSummary(dividerVoice,{lang:'ar-JO',estimate:dividerQuote,budgetJOD:4000});
assert.deepEqual(dividerQuote.excludedItems,[{id:'private-divider',type:'room-divider',reason:'ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);
assert.match(dividerEn,/open on both sides, 3 shelf levels per bay, two boards per level/);
assert.match(dividerEn,/shelf thickness 18 millimetres, shelf depth 400 millimetres, minimum clear vertical gap 427 millimetres, centre divider thickness 18 millimetres, clear bay widths 773 and 773 millimetres/);
assert.match(dividerAr,/مفتوح من الجانبين، ٣ مستويات رفوف في كل حيز، لوحان لكل مستوى/);
assert.match(dividerEn,/Divider supply, fixing and installation are unquoted. Stability, load capacity and fixing suitability are not verified/);
assert.match(dividerAr,/لا يمكن تأكيد ملاءمة الميزانية الإجمالية/);
assert.match(dividerEn,/Illustrative priced subtotal/);
const dividerSelected=selectedFurnitureSpeechSummary(dividerVoice,{selectedId:'private-divider'});
assert.match(dividerSelected,/Room divider supply and installation are unquoted/);
assert.doesNotMatch(dividerEn+dividerAr+dividerSelected,/Other excluded items|private-divider|appliance supply|estimate for this piece: 0|Front: open/);
const dividerChanged=applyEdit(dividerVoice,{op:'update',id:'private-divider',patch:{interior:{shelves:4}}});
assert.match(designSpeechSummary(dividerChanged,{estimate:estimate(dividerChanged)}),/4 shelf levels per bay, two boards per level/);
console.log('PASS actual two-sided room divider shelf levels/boards, bilingual supplier stability/install exclusion and selected transcript; no free/appliance or private ID claim.');
const dividerApproach=applyEdit(dividerVoice,{op:'add',piece:{type:'base',id:'private-adjacent',x:800,z:1700}});
const approachEn=selectedFurnitureSpeechSummary(dividerApproach,{selectedId:'private-divider'}),approachAr=selectedFurnitureSpeechSummary(dividerApproach,{selectedId:'private-divider',lang:'ar-JO'});
assert.match(approachEn,/toward south 500 millimetres and toward north 800 millimetres/);
assert.match(approachEn,/not certification of a connected circulation route, accessibility, stability or building-code compliance/);
assert.match(approachAr,/باتجاه الجنوب ٥٠٠ مليمتر، وباتجاه الشمال ٨٠٠ مليمتر/);
assert.doesNotMatch(approachEn+approachAr,/private-adjacent|private-divider/);
const thickDivider=applyEdit(dividerVoice,{op:'update',id:'private-divider',patch:{shelfThicknessMm:36}});
const thickSummary=designSpeechSummary(thickDivider,{estimate:estimate(thickDivider)});
assert.match(thickSummary,/shelf thickness 36 millimetres/);
assert.doesNotMatch(thickSummary,/The estimate uses the standard 18 millimetre shelf baseline/);
console.log('PASS selected divider uses full-project actual adjacent-obstacle clearance on both sides and Arabic digits; optional thick shelves remain wholly unquoted.');

// Actual headboardless platform-bed body/support/mattress dimensions and full unquoted scope.
const platformVoice=applyEdit(newProject('custom'),{op:'add',piece:{type:'platform-bed',id:'private-platform-bed',x:800,z:800,upholsteryProfile:'boucle-taupe'}});
const platformQuote=estimate(platformVoice),platformEn=designSpeechSummary(platformVoice,{estimate:platformQuote,budgetJOD:1000}),platformAr=designSpeechSummary(platformVoice,{lang:'ar-JO',estimate:platformQuote,budgetJOD:1000});
assert.deepEqual(platformQuote.excludedItems,[{id:'private-platform-bed',type:'platform-bed',reason:'PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED'}]);
assert.match(platformEn,/no headboard, overall width 1900, depth 2100 and height 520 millimetres, upholstered base height 280 millimetres on 4 feet 40 millimetres high, mattress envelope width 1800, depth 2000 and height 200 millimetres/);
assert.match(platformEn,/base upholstery appearance: Taupe bouclé-look upholstery/);
assert.match(platformEn,/Bed, mattress, cover fabric, upholstery, support hardware, bedding, fixing and installation are unquoted/);
assert.match(platformAr,/ارتفاع القاعدة المنجدة ٢٨٠ مليمتر على ٤ قوائم بارتفاع ٤٠ مليمتر، أبعاد نموذج المرتبة العرض ١٨٠٠ والعمق ٢٠٠٠ والارتفاع ٢٠٠ مليمتر/);
const selectedPlatform=selectedFurnitureSpeechSummary(platformVoice,{selectedId:'private-platform-bed'});
assert.match(selectedPlatform,/Platform bed supply and installation are unquoted/);
assert.doesNotMatch(platformEn+platformAr+selectedPlatform,/Other excluded items|private-platform-bed|appliance supply|estimate for this piece: 0|standard upholstery baseline|Front: open/);
assert.match(platformEn,/modeled sleeping-area side clearances toward west 800 millimetres and toward east 2300 millimetres, foot clearance toward south 1100 millimetres/);
const nextPlatform=applyEdit(platformVoice,{op:'update',id:'private-platform-bed',patch:{w:2000,h:600}});
assert.match(designSpeechSummary(nextPlatform,{estimate:estimate(nextPlatform)}),/upholstered base height 360 millimetres on 4 feet 40 millimetres high, mattress envelope width 1900/);
const obstructionPlatform=applyEdit(platformVoice,{op:'add',piece:{type:'base',id:'private-neighbour',x:3000,z:1800}});
const obstaclePlatform=selectedFurnitureSpeechSummary(obstructionPlatform,{selectedId:'private-platform-bed',lang:'ar-JO'});
assert.match(obstaclePlatform,/باتجاه الشرق ٣٠٠ مليمتر/);
assert.doesNotMatch(obstaclePlatform,/private-neighbour|private-platform-bed/);
console.log('PASS headboardless platform bed exact overall/base/mattress and support geometry, EN/AR supplier scope, no appliance/free or upholstery baseline claim, actual selected clearance includes neighbour.');
