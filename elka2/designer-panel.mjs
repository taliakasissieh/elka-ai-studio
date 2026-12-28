import {createReplyReader} from './reply-reader.mjs';
import {safeProposalDiagnostic} from './designer-service.mjs';
import {safeProposalDetail} from './proposal-diagnostics.mjs';
import {STYLE_PROFILE_FIELDS,normalizeStyleProfile} from './design-preferences.mjs';
import {mountDictation} from './dictation-ui.mjs';
import {featureWorldSpan,roomUtilityPosition} from './room-features.mjs';
import {proposePlanMove} from './plan-movement.mjs';
import {proposeCenteredRotation} from './centered-rotation.mjs';
import {projectPlanMini} from './projects-ui.mjs';
// ELKA 2.0 designer panel: an explicit, authorized server proposal workflow.
// No provider credentials or login lives here; optional dictation has its own local-only module.
// The owner/minor preview mounts without a service and performs zero requests.
import { validateClarification, validateAdvisory } from './ai-contract.mjs';
import { estimate, applyEdit, hasUnquotedOptions, rearWallContact, bounds, worktopFor, interiorFor, interiorPlan, roomDividerPlan } from './model.mjs';
import { designKindLabel, pieceDisplayLabel, unquotedSlidingFrontNote, unquotedLightingNote, unquotedTableProfileNote, unquotedSectionalHandNote, unquotedUpholsteryProfileNote, unquotedGlazingProfileNote, unquotedShelfPositionNote, unquotedDoorHingeNote, unquotedHandleSystemNote, unquotedRailPositionNote, unquotedShelfThicknessNote, unquotedDrawerOpeningNote, unquotedPartitionNote, unquotedBackThicknessNote, unquotedPlinthNote, unquotedCladdingNote, unquotedFloatingMediaNote, unquotedDressingIslandNote, unquotedShoeStorageNote, unquotedBlindCornerNote, unquotedRoomDividerNote, unquotedPlatformBedNote, unquotedFurnishingNote } from './voice.mjs';
import { projectRevision, validateProposal, approveProposal, layoutCandidates } from './ai.mjs';
const ar=lang=>/^ar(?:[-_]|$)/i.test(String(lang||''));
const tr=(lang,en,a)=>ar(lang)?a:en;
const copy=value=>structuredClone(value);
let seq=0;
const safeImage=value=>typeof value==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(value);
const validQuota=v=>Number.isSafeInteger(v)&&v>=0;
const SOURCE_REAL='workers-ai',SOURCE_TEST='fixture';
export function authorizedDesignerStatus(status,{testOnly=false}={}){
  return !!status&&status.enabled===true&&status.adultAuthenticated===true&&status.consented===true&&
    (testOnly===true?status.source===SOURCE_TEST:status.source===SOURCE_REAL)&&
    typeof status.model==='string'&&status.model.length>0&&status.model.length<=120&&validQuota(status.remaining);
}
const errors={
  auth_required:['Adult review authentication is required.','يلزم تسجيل دخول لمراجعة البالغين.'],
  consent_required:['The authenticated adult must approve server-side model consent.','يلزم موافقة البالغ المسجّل دخوله على معالجة النموذج من الخادم.'],
  quota:['No AI requests remain in the current allowance.','لا توجد طلبات ذكاء اصطناعي متبقية في الحصة الحالية.'],
  rate:['The service is temporarily rate limited.','الخدمة محدودة مؤقتاً بسبب معدل الطلبات.'],
  not_configured:['The approved AI designer service is not configured.','خدمة المصمّم المعتمدة غير مهيأة.'],
  quota_unavailable:['Usage allowance could not be verified. No new request was enabled.','تعذّر التحقق من الحصة؛ لم يُفعّل طلب جديد.'],
  planner_unavailable:['The design validation service is temporarily unavailable. Your design has not changed. Check the request allowance before trying again.','خدمة التحقق من التصميم غير متاحة مؤقتاً. لم يتغيّر تصميمك. تحقّق من حصة الطلبات قبل المحاولة مجدداً.'],
  provider_unavailable:['The approved model is unavailable. No design was changed.','النموذج المعتمد غير متاح. لم يتغيّر التصميم.'],
  invalid_request:['The request was rejected. Check the design and request.','رُفض الطلب. تحقق من التصميم والطلب.'],
  stale_revision:['The design changed; request a new proposal.','تغيّر التصميم؛ اطلب مقترحاً جديداً.'],
  stale_context:['The selected furniture or target budget changed. Request a new proposal.','تغيّرت القطعة المحددة أو الميزانية المستهدفة. اطلب مقترحاً جديداً.'],
  invalid_response:['The model did not return a valid editable proposal. Nothing was applied.','لم يرجع النموذج مقترحاً صالحاً قابلاً للتعديل. لم يُطبّق أي تغيير.'],
  timeout:['The request timed out. Nothing was applied.','انتهت مهلة الطلب. لم يُطبّق أي تغيير.'],
  blocked:['The request was blocked. No design was changed.','حُجب الطلب. لم يتغيّر التصميم.'],
  origin:['The private review origin is not authorized.','مصدر المراجعة الخاصة غير مصرح به.'],
};
function errorCode(error){return Object.hasOwn(errors,error?.code)?error.code:'provider_unavailable';}
function revisionOf(project){try{return project?projectRevision(project):null;}catch{return null;}}
function projectOf(fn){try{return fn?.()||null;}catch{return null;}}
export function snapshotDesignContext(project,getDesignContext){
  let raw;try{raw=getDesignContext?.()||{};}catch{raw={};}
  const context={};
  if(Number.isFinite(raw.budgetJOD)&&raw.budgetJOD>0&&raw.budgetJOD<=1000000)context.budgetJOD=raw.budgetJOD;
  const index=typeof raw.selectedId==='string'&&Array.isArray(project?.pieces)?project.pieces.findIndex(p=>p.id===raw.selectedId):-1;
  if(index>=0)context.selectedComponentIndex=index;
  try{const profile=normalizeStyleProfile(raw.styleProfile);if(profile)context.styleProfile=profile;}catch{}
  return context;
}
// Only exact local history phrases; a redesign or combined request is not history.
export function localHistoryIntent(text){
  const value=String(text||'').normalize('NFKC').toLowerCase().trim().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/[.!?؟،]+$/u,'').trim().replace(/\s+/g,' ');
  if(/^(undo|undo last (edit|change)|undo the last (edit|change)|تراجع|تراجع عن اخر (تعديل|تغيير)|الغاء (التعديل|التغيير) الاخير)$/u.test(value))return 'undo';
  if(/^(redo|redo last (edit|change)|redo the last (edit|change)|اعد اخر (تعديل|تغيير)|اعادة اخر (تعديل|تغيير)|اعادة (التعديل|التغيير) الاخير)$/u.test(value))return 'redo';
  return null;
}

// Explicit local view routes only. These are neither model tools nor chat
// replies, and the host must opt into each action it actually implements.
const LOCAL_NAVIGATION=Object.freeze([
  ['design','Show design','عرض التصميم'],['plan','2D plan','المخطط ثنائي الأبعاد'],
  ['estimate','Estimate','التقدير'],['library','Library','المكتبة'],
  ['materials','Materials','المواد'],['compare','Compare finishes','مقارنة التشطيبات']
]);
// Exact bilingual local navigation phrases only; never infer intent from
// a sentence, a design request, or an unresolved clarification answer.
export function localCommandIntent(text){
 const history=localHistoryIntent(text);if(history)return history;
 const value=String(text||'').normalize('NFKC').toLowerCase().trim().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/[.!?؟،]+$/u,'').trim().replace(/\s+/g,' ');
 const commands={
  design:['show design','show the design','عرض التصميم','اعرض التصميم'],
  plan:['2d plan','show 2d plan','show the 2d plan','المخطط ثنائي الابعاد','اعرض المخطط ثنائي الابعاد'],
  estimate:['estimate','show estimate','show the estimate','التقدير','اعرض التقدير'],
  library:['library','open library','open the library','المكتبة','افتح المكتبة'],
  materials:['materials','open materials','المواد','افتح المواد'],
  compare:['compare finishes','مقارنة التشطيبات','قارن التشطيبات']
 };
 return Object.keys(commands).find(k=>commands[k].includes(value))||null;
}
// Exact, explicitly local finish command. All other text stays an ordinary
// draft/request. A detached canonical review is required before committing.
export const LOCAL_FINISH_LABELS=Object.freeze({walnut:['Warm walnut','جوز دافئ'],oak:['Natural oak','سنديان طبيعي'],white:['Ivory','عاجي'],sage:['Sage','أخضر هادئ'],charcoal:['Charcoal','فحمي'],sand:['Sand','رملي']});
export function localFinishIntent(text){
 const value=String(text||'').normalize('NFKC').toLowerCase().trim().replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/[.!?؟،]+$/u,'').trim().replace(/\s+/g,' ');
 const aliases={walnut:['walnut','warm walnut','جوز','جوز دافئ','الجوز الدافئ'],oak:['oak','natural oak','light oak','سنديان','سنديان طبيعي','السنديان الطبيعي','بلوط','بلوط فاتح'],white:['white','ivory','عاجي','ابيض','العاجي'],sage:['sage','اخضر هادئ','الاخضر الهادئ'],charcoal:['charcoal','فحمي','الفحمي'],sand:['sand','رملي','الرملي']};
 for(const [finish,names] of Object.entries(aliases))for(const name of names){
  if(['set selected finish to ','change selected finish to ','change the selected finish to ','غير تشطيب القطعة المحددة الى ','غير تشطيب المحدد الى '].some(prefix=>value===prefix+name))return finish;
 }
 return null;
}
export function prepareLocalFinish(project,selectedId,finish){
 if(!Object.hasOwn(LOCAL_FINISH_LABELS,finish)||typeof selectedId!=='string')throw Error('Invalid local finish');
 const piece=project?.pieces?.find(x=>x.id===selectedId);
 if(!piece||['fridge','washer-space','dryer-space','dishwasher'].includes(piece.type)||String(piece.finish).replace(/^m-/,'')===finish)throw Error('No eligible changed selected finish');
 const baseRevision=projectRevision(project),candidate=applyEdit(project,{op:'update',id:selectedId,patch:{finish}}),beforeQuote=estimate(project),afterQuote=estimate(candidate);
 return {baseRevision,selectedId,finish,beforeFinish:String(piece.finish).replace(/^m-/,''),candidate,beforeQuote,afterQuote};
}
export function approveLocalFinish(project,selectedId,review){
 if(review?.selectedId!==selectedId||review.baseRevision!==projectRevision(project))throw Error('Stale local finish');
 const fresh=prepareLocalFinish(project,selectedId,review.finish);
 if(projectRevision(fresh.candidate)!==projectRevision(review.candidate)||fresh.beforeFinish!==review.beforeFinish)throw Error('Changed local finish review');
 return fresh.candidate;
}
// Exact whole dimension with explicit unit (Arabic and Persian digits
// accepted). Canonical model validation, not parser guesses, decides fit.
export const LOCAL_DIMENSION_LABELS=Object.freeze({w:['Width','العرض'],d:['Depth','العمق'],h:['Height','الارتفاع'],y:['Bottom elevation above room floor','ارتفاع أسفل القطعة عن أرض الغرفة']});
function dimensionCommandText(text){return String(text||'').normalize('NFKC').toLowerCase().trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x6f0?0x6f0:0x660))).replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/[!?؟،]+$/u,'').trim().replace(/\s+/g,' ');}
export function localDimensionIntent(text){
 const value=dimensionCommandText(text);
 const en=value.match(/^(?:set|change) (?:the )?selected (width|depth|height|bottom elevation(?: above (?:the )?room floor)?) to ([0-9]{1,8}) ?(mm|cm)$/u);
 const arabic=value.match(/^(?:غير|حدد) (?:(عرض|عمق|ارتفاع) القطعة المحددة|ارتفاع اسفل القطعة المحددة عن الارض) الى ([0-9]{1,8}) ?(مم|ملم|مليمتر|سم|سنتيمتر)$/u);
 const m=en||arabic;if(!m)return null;
 const key=(en&&m[1].startsWith('bottom elevation')||!en&&!m[1])?'y':{width:'w',depth:'d',height:'h','عرض':'w','عمق':'d','ارتفاع':'h'}[m[1]];
 return {key,valueMm:Number(m[2])*(['cm','سم','سنتيمتر'].includes(m[3])?10:1)};
}
function localDimensionLike(text){return /^(?:(?:set|change) (?:the )?selected (?:width|depth|height|bottom elevation)(?: |$)|(?:غير|حدد) (?:(?:عرض|عمق|ارتفاع) القطعة المحددة|ارتفاع اسفل القطعة المحددة)(?: |$))/u.test(dimensionCommandText(text));}
export function prepareLocalDimension(project,selectedId,command){
 const key=command?.key,valueMm=command?.valueMm,piece=project?.pieces?.find(x=>x.id===selectedId);
 const beforeValue=key==='y'?piece?.y??(piece?.type==='wall'?1450:piece?.type==='floating-media'?250:0):piece?.[key];
 if(!piece||!Object.hasOwn(LOCAL_DIMENSION_LABELS,key)||key==='y'&&(!['wall','floating-media'].includes(piece.type)||!rearWallContact(project.room,piece))||!Number.isSafeInteger(valueMm)||valueMm<=0||beforeValue===valueMm)throw Error('No eligible changed selected dimension');
 const baseRevision=projectRevision(project),candidate=applyEdit(project,{op:'update',id:selectedId,patch:{[key]:valueMm}}),beforeQuote=estimate(project),afterQuote=estimate(candidate);
 return {baseRevision,selectedId,dimension:key,valueMm,beforeDimension:beforeValue,candidate,beforeQuote,afterQuote};
}
export function approveLocalDimension(project,selectedId,review){
 if(review?.selectedId!==selectedId||review.baseRevision!==projectRevision(project))throw Error('Stale local dimension');
 const fresh=prepareLocalDimension(project,selectedId,{key:review.dimension,valueMm:review.valueMm});
 if(projectRevision(fresh.candidate)!==projectRevision(review.candidate)||fresh.beforeDimension!==review.beforeDimension)throw Error('Changed local dimension review');
 return fresh.candidate;
}
// Relative model angle: +90 is counterclockwise/left in the top plan,
// -90 clockwise/right. Physical directions are independent of RTL.
function rotationCommandText(text){return dimensionCommandText(text).replace(/−/g,'-');}
export function localRotationIntent(text){
 const value=rotationCommandText(text);
 let m=value.match(/^(?:rotate|turn) (?:the )?selected(?: furniture)?(?: by)? ([+-]90|\+?180)(?: degrees|°)$/u)||value.match(/^دور القطعة المحددة(?: بمقدار)? ([+-]90|\+?180) ?(?:درجة|°)$/u);
 if(m)return Number(m[1]);
 m=value.match(/^(?:rotate|turn) (?:the )?selected(?: furniture)? (left|right) 90(?: degrees|°)$/u)||value.match(/^دور القطعة المحددة (يسارا|يمينا) 90 ?(?:درجة|°)$/u);
 if(m)return ['left','يسارا'].includes(m[1])?90:-90;
 return null;
}
function localRotationLike(text){return /^(?:(?:rotate|turn) (?:the )?selected(?: |$)|دور القطعة المحددة(?: |$))/u.test(rotationCommandText(text));}
export function prepareLocalRotation(project,selectedId,delta){
 const piece=project?.pieces?.find(x=>x.id===selectedId);
 if(!piece)throw Error('MISSING_COMPONENT');
 const result=proposeCenteredRotation(project,selectedId,delta);
 if(!result.valid)throw Error(result.reason);
 return {baseRevision:projectRevision(project),selectedId,rotationDelta:delta,beforeRotation:piece.rotation,candidate:result.nextProject,center:result.center,position:result.position,oldBounds:result.oldBounds,beforeQuote:estimate(project),afterQuote:estimate(result.nextProject)};
}
export function approveLocalRotation(project,selectedId,review){
 if(review?.selectedId!==selectedId||review.baseRevision!==projectRevision(project))throw Error('STALE');
 const fresh=prepareLocalRotation(project,selectedId,review.rotationDelta);
 if(projectRevision(fresh.candidate)!==projectRevision(review.candidate)||fresh.beforeRotation!==review.beforeRotation||JSON.stringify(fresh.center)!==JSON.stringify(review.center)||JSON.stringify(fresh.position)!==JSON.stringify(review.position))throw Error('TAMPERED_REVIEW');
 return fresh.candidate;
}
// Exact one-axis relative movement in top-plan physical directions.
// Width/rotation/elevation remain unchanged, no snapping or silent clamping.
function moveCommandText(text){return dimensionCommandText(text).replace(/−/g,'-');}
export function localMoveIntent(text){
 const value=moveCommandText(text);
 const signed=value.match(/^move (?:the )?selected(?: furniture)? ([xz]) ([+-][0-9]{1,8}) ?(mm|cm)$/u)||value.match(/^حرك القطعة المحددة ([xz]) ([+-][0-9]{1,8}) ?(مم|ملم|مليمتر|سم|سنتيمتر)$/u);
 if(signed){const d=Number(signed[2])*(['cm','سم','سنتيمتر'].includes(signed[3])?10:1);return d!==0?{dx:signed[1]==='x'?d:0,dz:signed[1]==='z'?d:0}:null;}
 const m=value.match(/^move (?:the )?selected(?: furniture)? (right|left|east|west|north|south) ([0-9]{1,8}) ?(mm|cm)$/u)||value.match(/^حرك القطعة المحددة (يمينا|يسارا|شرقا|غربا|شمالا|جنوبا) ([0-9]{1,8}) ?(مم|ملم|مليمتر|سم|سنتيمتر)$/u);
 if(!m)return null;const amount=Number(m[2])*(['cm','سم','سنتيمتر'].includes(m[3])?10:1);if(!amount)return null;
 const direction=m[1];return {dx:['right','east','يمينا','شرقا'].includes(direction)?amount:['left','west','يسارا','غربا'].includes(direction)?-amount:0,dz:['south','جنوبا'].includes(direction)?amount:['north','شمالا'].includes(direction)?-amount:0};
}
function localMoveLike(text){return /^(?:move (?:the )?selected(?: |$)|حرك القطعة المحددة(?: |$))/u.test(moveCommandText(text));}
export function prepareLocalMove(project,selectedId,{dx,dz}={}){
 const piece=project?.pieces?.find(x=>x.id===selectedId);
 if(!piece||![dx,dz].every(Number.isSafeInteger)||!(dx!==0&&dz===0||dx===0&&dz!==0))throw Error('INVALID_MOVE');
 const mounted=['wall','wall-cladding','floating-media'].includes(piece.type);
 if(mounted&&!rearWallContact(project.room,piece))throw Error('WALL_CONTACT_REQUIRED');
 const x=piece.x+dx,z=piece.z+dz,result=proposePlanMove(project,selectedId,x,z,{gridMm:1,snapEdges:false});
 if(!result.valid||!result.changed||result.x!==x||result.z!==z||result.rawX!==x||result.rawZ!==z)throw Error('PLACEMENT_BLOCKED');
 const next=result.nextProject,nextPiece=next.pieces.find(p=>p.id===selectedId);
 if(mounted&&!rearWallContact(next.room,nextPiece))throw Error('WALL_CONTACT_REQUIRED');
 return {baseRevision:projectRevision(project),selectedId,moveDelta:{dx,dz},beforePosition:{x:piece.x,z:piece.z},position:{x,z},oldBounds:bounds(piece),candidate:next,beforeQuote:estimate(project),afterQuote:estimate(next)};
}
export function approveLocalMove(project,selectedId,review){
 if(review?.selectedId!==selectedId||review.baseRevision!==projectRevision(project))throw Error('STALE');
 const fresh=prepareLocalMove(project,selectedId,review.moveDelta);
 if(projectRevision(fresh.candidate)!==projectRevision(review.candidate)||JSON.stringify(fresh.beforePosition)!==JSON.stringify(review.beforePosition)||JSON.stringify(fresh.position)!==JSON.stringify(review.position))throw Error('TAMPERED_REVIEW');
 return fresh.candidate;
}
// One exact room dimension only. The furniture and site records remain
// fixed: reject any change that would translate a measured wall feature,
// utility marker or known attached rear wall. No scaling/replanning.
export function localRoomDimensionIntent(text){
 const value=dimensionCommandText(text);
 const en=value.match(/^(?:set|change) (?:the )?room (width|depth|height) to ([0-9]{1,8}) ?(mm|cm)$/u);
 const arabic=value.match(/^(?:غير|حدد) (عرض|عمق|ارتفاع) الغرفة الى ([0-9]{1,8}) ?(مم|ملم|مليمتر|سم|سنتيمتر)$/u);
 const m=en||arabic;if(!m)return null;
 const key={width:'w',depth:'d',height:'h','عرض':'w','عمق':'d','ارتفاع':'h'}[m[1]];
 return {key,valueMm:Number(m[2])*(['cm','سم','سنتيمتر'].includes(m[3])?10:1)};
}
function localRoomDimensionLike(text){return /^(?:(?:set|change) (?:the )?room (?:width|depth|height)(?: |$)|(?:غير|حدد) (?:عرض|عمق|ارتفاع) الغرفة(?: |$))/u.test(dimensionCommandText(text));}
export function prepareLocalRoomDimension(project,{key,valueMm}={}){
 const room=project?.room;
 if(!room||!Object.hasOwn(LOCAL_DIMENSION_LABELS,key)||!['w','d','h'].includes(key)||!Number.isSafeInteger(valueMm)||valueMm<=0||room[key]===valueMm)throw Error('INVALID_ROOM_DIMENSION');
 if(room.notch&&key!=='h')throw Error('NOTCH_REMEASURE_REQUIRED');
 const candidate=applyEdit(project,{op:'room',patch:{[key]:valueMm}});
 if(JSON.stringify(candidate.pieces)!==JSON.stringify(project.pieces))throw Error('FURNITURE_MOVED');
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 for(const f of room.features??[]){
  const a=featureWorldSpan(room,f),b=featureWorldSpan(candidate.room,f);
  if(!a||!b||!same([a.start,a.end,a.center],[b.start,b.end,b.center]))throw Error('MEASURED_OPENING_MOVED');
 }
 for(const u of room.utilities??[])if(!same(roomUtilityPosition(room,u),roomUtilityPosition(candidate.room,u)))throw Error('MEASURED_UTILITY_MOVED');
 for(const p of project.pieces){
  if(!['wall','wall-cladding','floating-media'].includes(p.type))continue;
  const before=rearWallContact(room,p),after=rearWallContact(candidate.room,p);
  if((before&&!after)||(before&&after&&before.id!==after.id)||(!before&&key!=='h'))throw Error('MOUNTING_CONTACT_UNCERTAIN');
 }
 return {baseRevision:projectRevision(project),roomDimension:key,beforeDimension:room[key],valueMm,oldBounds:{x:0,z:0,w:room.w,d:room.d},candidate,beforeQuote:estimate(project),afterQuote:estimate(candidate)};
}
export function approveLocalRoomDimension(project,review){
 if(review?.baseRevision!==projectRevision(project))throw Error('STALE');
 const fresh=prepareLocalRoomDimension(project,{key:review.roomDimension,valueMm:review.valueMm});
 if(projectRevision(fresh.candidate)!==projectRevision(review.candidate)||fresh.beforeDimension!==review.beforeDimension)throw Error('TAMPERED_REVIEW');
 return fresh.candidate;
}
// Exact worktop material or thickness, one property per manual request.
export const LOCAL_WORKTOP_LABELS=Object.freeze({quartz:['Quartz','كوارتز'],granite:['Granite','جرانيت'],laminate:['Laminate','لامينيت']});
export function localWorktopIntent(text){
 const value=dimensionCommandText(text);
 const material=value.match(/^(?:set|change) (?:the )?selected worktop material to (quartz|granite|laminate)$/u)||value.match(/^(?:غير|حدد) خامة سطح عمل القطعة المحددة الى (كوارتز|جرانيت|غرانيت|لامينيت)$/u);
 if(material)return {material:({كوارتز:'quartz',جرانيت:'granite',غرانيت:'granite',لامينيت:'laminate'})[material[1]]||material[1]};
 const thickness=value.match(/^(?:set|change) (?:the )?selected worktop thickness to ([0-9]{1,8}) ?(mm|cm)$/u)||value.match(/^(?:غير|حدد) سماكة سطح عمل القطعة المحددة الى ([0-9]{1,8}) ?(مم|ملم|مليمتر|سم|سنتيمتر)$/u);
 if(!thickness)return null;return {thicknessMm:Number(thickness[1])*(['cm','سم','سنتيمتر'].includes(thickness[2])?10:1)};
}
function localWorktopLike(text){return /^(?:(?:set|change) (?:the )?selected worktop(?: |$)|(?:غير|حدد) (?:خامة|سماكة) سطح عمل القطعة المحددة(?: |$))/u.test(dimensionCommandText(text));}
export function prepareLocalWorktop(project,selectedId,change){
 const piece=project?.pieces?.find(x=>x.id===selectedId),before=worktopFor(piece),keys=Object.keys(change??{});
 if(!piece||!before||keys.length!==1)throw Error('INVALID_WORKTOP');
 const key=keys[0],v=change[key];
 if(!(key==='material'&&Object.hasOwn(LOCAL_WORKTOP_LABELS,v)||key==='thicknessMm'&&[20,30,40].includes(v))||before[key]===v)throw Error('INVALID_WORKTOP');
 const candidate=applyEdit(project,{op:'update',id:selectedId,patch:{worktop:{[key]:v}}}),after=worktopFor(candidate.pieces.find(x=>x.id===selectedId));
 if(!after||after[key]!==v||Object.keys(before).some(k=>k!==key&&before[k]!==after[k]))throw Error('WORKTOP_CHANGED');
 return {baseRevision:projectRevision(project),selectedId,worktopChange:{[key]:v},beforeWorktop:before,afterWorktop:after,candidate,beforeQuote:estimate(project),afterQuote:estimate(candidate)};
}
export function approveLocalWorktop(project,selectedId,review){
 if(review?.selectedId!==selectedId||review.baseRevision!==projectRevision(project))throw Error('STALE');
 const fresh=prepareLocalWorktop(project,selectedId,review.worktopChange);
 if(projectRevision(fresh.candidate)!==projectRevision(review.candidate)||JSON.stringify(fresh.beforeWorktop)!==JSON.stringify(review.beforeWorktop)||JSON.stringify(fresh.afterWorktop)!==JSON.stringify(review.afterWorktop))throw Error('TAMPERED_REVIEW');
 return fresh.candidate;
}
// Exact whole integer shelf OR drawer count on the selected editable
// interior only. No front/hanging/dimension changes or custom array resets.
export const LOCAL_STORAGE_LABELS=Object.freeze({shelves:['Shelf count','عدد الرفوف'],drawers:['Drawer count','عدد الأدراج']});
export function localStorageIntent(text){
 const value=dimensionCommandText(text);
 const m=value.match(/^(?:set|change) (?:the )?selected (shelf|drawer) count to ([0-9]{1,8})$/u)||value.match(/^(?:غير|حدد) عدد (رفوف|ادراج) القطعة المحددة الى ([0-9]{1,8})$/u);
 if(!m)return null;return {key:['shelf','رفوف'].includes(m[1])?'shelves':'drawers',count:Number(m[2])};
}
function localStorageLike(text){return /^(?:(?:set|change) (?:the )?selected (?:shelf|drawer)(?: |$)|(?:غير|حدد) عدد (?:رفوف|ادراج) القطعة المحددة(?: |$))/u.test(dimensionCommandText(text));}
export function prepareLocalStorage(project,selectedId,{key,count}={}){
 const p=project?.pieces?.find(x=>x.id===selectedId),before=interiorFor(p);
 if(!p||!before||!Object.hasOwn(LOCAL_STORAGE_LABELS,key)||!Number.isInteger(count)||count<0||count>(key==='shelves'?12:6)||before[key]===count)throw Error('INVALID_STORAGE');
 if(p.type==='room-divider'&&(key!=='shelves'||count<1||count>6))throw Error('INVALID_STORAGE');
 // Explicit measured custom arrays are never silently reset by a count command.
 if(p.shelfHeightsMm?.length||p.drawerOpeningHeightsMm?.length||p.railHeightMm!=null||p.partitionCenterMm!=null)throw Error('CUSTOM_STORAGE_REQUIRES_EDITOR');
 const candidate=applyEdit(project,{op:'update',id:selectedId,patch:{interior:{[key]:count}}}),next=candidate.pieces.find(x=>x.id===selectedId),after=interiorFor(next),plan=interiorPlan(next);
 if(!after||!plan||plan.issues.length||after[key]!==count||Object.keys(before).some(k=>k!==key&&before[k]!==after[k])||Object.keys(p).some(k=>k!=='interior'&&JSON.stringify(p[k])!==JSON.stringify(next[k])))throw Error('STORAGE_CHANGED');
 // Confirm actual geometry rather than accepting a config-only count.
 const actual=plan.boxes.filter(b=>key==='shelves'?/^shelf-\d+$/.test(b.part):/^drawer-front-\d+$/.test(b.part)).length;
 if(p.type==='room-divider'){const actualDivider=roomDividerPlan(next);if(!actualDivider||actualDivider.shelfLevels!==count||plan.boxes.filter(b=>/^shelf-\d+-left$/.test(b.part)).length!==count||plan.boxes.filter(b=>/^shelf-\d+-right$/.test(b.part)).length!==count)throw Error('STORAGE_GEOMETRY_UNSUPPORTED');}
 else if(actual!==count)throw Error('STORAGE_GEOMETRY_UNSUPPORTED');
 return {baseRevision:projectRevision(project),selectedId,storageChange:{key,count},beforeStorage:before,afterStorage:after,candidate,beforeQuote:estimate(project),afterQuote:estimate(candidate)};
}
export function approveLocalStorage(project,selectedId,review){
 if(review?.selectedId!==selectedId||review.baseRevision!==projectRevision(project))throw Error('STALE');
 const fresh=prepareLocalStorage(project,selectedId,review.storageChange);
 if(projectRevision(fresh.candidate)!==projectRevision(review.candidate)||JSON.stringify(fresh.beforeStorage)!==JSON.stringify(review.beforeStorage)||JSON.stringify(fresh.afterStorage)!==JSON.stringify(review.afterStorage))throw Error('TAMPERED_REVIEW');
 return fresh.candidate;
}
export function mountDesignerPanel({root=globalThis.document,getProject,getDesignContext,getLanguage=()=> 'en',onPrepare,onApply,onHistory,onLocalFinish,onLocalDimension,onLocalRotation,onLocalMove,onLocalRoomDimension,onLocalWorktop,onLocalStorage,onOpenDesign,onNavigateLocal,localActions,renderPreview,onPreview,service=null,testOnly=false,dictationOptions=null,replyOptions=null}={}){
  if(!root?.createElement||typeof getProject!=='function')throw new TypeError('Designer panel requires document and current project callback');
  const id='elka-designer-'+(++seq),configured=!!service&&typeof service.status==='function'&&typeof service.proposal==='function';
  const el=(tag,cls,text)=>{const e=root.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
  const routes=typeof onNavigateLocal==='function'&&Array.isArray(localActions)?LOCAL_NAVIGATION.filter(([key])=>localActions.includes(key)):[];
  const rootEl=el('section','designer-panel'+(routes.length?' designer-panel-compact':''));rootEl.id=id;rootEl.setAttribute('aria-labelledby',id+'-title');
  const head=el('header','designer-header'),brand=el('span','designer-brand','E'),eyebrow=el('p','designer-eyebrow'),title=el('h3','designer-title'),intro=el('p','designer-intro');title.id=id+'-title';const heading=el('div','designer-heading');heading.append(eyebrow,title,intro);brand.setAttribute('aria-hidden','true');head.append(brand,heading);
  const availability=el('p','designer-availability'),quota=el('p','designer-quota'),refresh=el('button','outline designer-refresh');refresh.type='button';refresh.hidden=!configured;
  const availabilityRow=el('div','designer-availability-row'),badge=el('span','designer-badge'),statusDot=el('span','designer-status-dot'),badgeText=el('span');statusDot.setAttribute('aria-hidden','true');badge.append(statusDot,badgeText);availabilityRow.append(badge,availability,quota,refresh);
  const currentCard=el('section','designer-current'),currentOverline=el('p','designer-current-overline'),currentTitle=el('h4','designer-current-title'),currentMeasures=el('p','designer-current-measures'),currentPrice=el('p','designer-current-price'),currentWarning=el('p','designer-current-warning'),openDesign=el('button','outline designer-open-design');openDesign.type='button';openDesign.hidden=typeof onOpenDesign!=='function'||routes.some(([key])=>key==='design');currentCard.append(currentOverline,currentTitle,currentMeasures,currentPrice,currentWarning,openDesign);
  const localNav=el('section','designer-local-nav'),localTitle=el('p','designer-local-title'),localList=el('div','designer-local-list'),localStatus=el('p','designer-local-status');
  localNav.setAttribute('aria-labelledby',id+'-local-title');localTitle.id=id+'-local-title';localStatus.setAttribute('role','status');localStatus.setAttribute('aria-live','polite');
  localNav.append(localTitle,localList,localStatus);
  const routeButtons=routes.map(([key,en,arabic])=>{
    const button=el('button','designer-local-action');button.type='button';button.setAttribute('data-local-action',key);localList.append(button);return {button,key,en,arabic};
  });
  const welcome=el('div','designer-welcome'),welcomeTitle=el('p','designer-welcome-title'),welcomeBody=el('p','designer-welcome-body');welcome.append(welcomeTitle,welcomeBody);
  const profileBox=el('details','designer-style-profile'),profileTitle=el('summary'),profileHint=el('p','designer-privacy'),profileFields=el('div','designer-style-fields'),profileClear=el('button','outline designer-style-clear');profileClear.type='button';
  const profileControls=STYLE_PROFILE_FIELDS.map(f=>{const wrap=el('label','designer-style-field'),label=el('span'),select=el('select','designer-style-choice');select.name=f.key;select.id=id+'-style-'+f.key;label.id=select.id+'-label';select.setAttribute('aria-labelledby',label.id);
    const blank=el('option');blank.value='';select.append(blank);
    const options=f.options.map(([value,en,arabic])=>{const o=el('option');o.value=value;select.append(o);return {o,en,arabic};});
    wrap.append(label,select);profileFields.append(wrap);return {f,label,select,blank,options};});
  profileBox.append(profileTitle,profileHint,profileFields,profileClear);
  const conversation=el('div','designer-conversation');conversation.setAttribute('role','log');conversation.setAttribute('aria-live','polite');conversation.setAttribute('aria-relevant','additions text');
  const contextNote=el('p','designer-context');contextNote.id=id+'-context';
  const form=el('form','designer-form'),label=el('label','designer-label'),prompt=el('textarea','designer-prompt');prompt.id=id+'-prompt';prompt.rows=4;prompt.maxLength=800;prompt.required=true;label.htmlFor=prompt.id;
  const briefHint=el('p','designer-privacy');briefHint.id=id+'-brief-hint';const privacy=el('p','designer-privacy');privacy.id=id+'-privacy';
  const examples=el('div','designer-examples'),examplesLabel=el('p','designer-examples-label'),exampleList=el('div','designer-example-list');examples.append(examplesLabel,exampleList);const exampleButtons=Array.from({length:3},()=>{const button=el('button','designer-example');button.type='button';exampleList.append(button);return button;});
  const scope=el('fieldset','designer-scope'),scopeLegend=el('legend');scope.append(scopeLegend);
  const makeCheck=(key)=>{const wrap=el('label','designer-checkbox'),box=el('input'),text=el('span');box.type='checkbox';box.name=key;wrap.append(box,text);scope.append(wrap);return {box,text,wrap};};
  const remove=makeCheck('allowRemove'),room=makeCheck('allowRoomChange'),compare=makeCheck('compareLayouts');
  const commandHint=el('p','designer-privacy');commandHint.id=id+'-commands';
  const scopeHint=el('p','designer-scope-hint');scopeHint.id=id+'-scope-hint';scope.append(scopeHint);remove.box.setAttribute('aria-describedby',scopeHint.id);
  // Keep privacy and proposal scope in view. The optional, lengthy brief and exact-command help
  // are still available in their original wording through a native keyboard-accessible disclosure.
  const guidance=el('details','designer-guidance'),guidanceTitle=el('summary','designer-guidance-title'),guidanceBody=el('div','designer-guidance-body');guidanceTitle.id=id+'-guidance';guidanceBody.append(briefHint,commandHint);guidance.append(guidanceTitle,guidanceBody);
  prompt.setAttribute('aria-describedby',contextNote.id+' '+privacy.id+' '+guidanceTitle.id);
  const actions=el('div','designer-actions'),send=el('button','primary designer-request'),cancel=el('button','outline designer-stop');send.type='submit';cancel.type='button';actions.append(send,cancel);form.append(label,contextNote,prompt,examples,guidance,privacy,scope,actions);
  const actionCard=el('div','designer-action-card'),actionTitle=el('p','designer-action-title'),statusLine=el('p','designer-status');actionCard.append(actionTitle,statusLine);statusLine.setAttribute('role','status');statusLine.setAttribute('aria-live','polite');
  const optionsPanel=el('section','designer-options');optionsPanel.hidden=true;const optionsHeading=el('h4','designer-options-title'),optionsHint=el('p','designer-context'),optionList=el('div','designer-options-list');optionsPanel.append(optionsHeading,optionsHint,optionList);
  const reviewPanel=el('section','designer-review');reviewPanel.hidden=true;reviewPanel.setAttribute('aria-labelledby',id+'-review-title');
  const reviewTitle=el('h4');reviewTitle.id=id+'-review-title';const draftContext=el('p','designer-context'),budgetNote=el('p','designer-budget-note');const layoutNote=el('p','designer-layout-note');layoutNote.hidden=true;const explanation=el('p','designer-explanation'),price=el('p','designer-price'),editCount=el('p','designer-edit-count'),reviewNote=el('p','designer-review-note'),previewImage=el('img','designer-preview-image');
  previewImage.hidden=true;
  const reviewActions=el('div','designer-actions'),preview=el('button','outline designer-preview'),apply=el('button','primary designer-apply'),discard=el('button','outline designer-discard');preview.type=apply.type=discard.type='button';reviewActions.append(preview,apply,discard);reviewPanel.append(reviewTitle,layoutNote,draftContext,explanation,price,budgetNote,editCount,reviewNote,previewImage,reviewActions);
  rootEl.append(head,availabilityRow,currentCard);if(routes.length)rootEl.append(localNav);rootEl.append(welcome,profileBox,conversation,form,actionCard,optionsPanel,reviewPanel);
  const localReview=el('section','designer-review local-finish-review'),localReviewTitle=el('h4'),localReviewDetail=el('p','designer-explanation'),localReviewPrice=el('p','designer-price'),localReviewNote=el('p','designer-review-note'),localReviewVisual=el('div','local-rotation-preview'),localReviewActions=el('div','designer-actions'),localApply=el('button','primary local-finish-apply'),localDiscard=el('button','outline local-finish-discard');localApply.type=localDiscard.type='button';localReviewActions.append(localApply,localDiscard);localReview.append(localReviewTitle,localReviewDetail,localReviewPrice,localReviewNote,localReviewVisual,localReviewActions);localReview.hidden=true;rootEl.append(localReview);

  let serverStatus=null,mode='idle',ticket=0,controller=null,disposed=false,pending=null,ready=false,projectId=null,knownRevision=null,knownContext=null,clarification=null,advisoryContext=null,history=[],messages=[],notice='initial',localBusy=false,localNotice='',localFinishReview=null;
  let projectStyle=null,proposalFailure=null,portfolio=null,portfolioIndex=0;
  const getActiveDesignContext=()=>{const raw=getDesignContext?.()||{},context={budgetJOD:raw.budgetJOD,selectedId:raw.selectedId};if(projectStyle&&projectOf(getProject)?.id===projectId)context.styleProfile=projectStyle;return context;};
  const resetStyle=()=>{projectStyle=null;for(const c of profileControls)c.select.value='';};
  const updateStyle=()=>{if(disposed||busy()||pending||localFinishReview||!projectOf(getProject))return;const values={};for(const c of profileControls)if(c.select.value)values[c.f.key]=c.select.value;try{projectStyle=normalizeStyleProfile(values);}catch{resetStyle();}syncProject();};
  for(const c of profileControls)c.select.addEventListener('change',updateStyle);
  profileClear.addEventListener('click',()=>{if(disposed||busy()||pending||localFinishReview)return;resetStyle();syncProject();});
  const lang=()=>getLanguage()||'en';const t=(en,a)=>tr(lang(),en,a);
  const isTest=()=>serverStatus?.source===SOURCE_TEST;
  const authorized=()=>configured&&authorizedDesignerStatus(serverStatus,{testOnly});
  const busy=()=>['checking','requesting','rendering','applying'].includes(mode);
  const canType=()=>authorized()&&!!revisionOf(projectOf(getProject))&&!busy()&&!pending&&!localFinishReview;
  const requestable=()=>canType()&&serverStatus.remaining>0;
  const localIntent=()=>clarification?null:localCommandIntent(prompt.value);
  const finishIntent=()=>clarification||typeof onLocalFinish!=='function'?null:localFinishIntent(prompt.value);
  const dimensionIntent=()=>clarification||typeof onLocalDimension!=='function'?null:localDimensionIntent(prompt.value);
  const rotationIntent=()=>clarification||typeof onLocalRotation!=='function'?null:localRotationIntent(prompt.value);
  const moveIntent=()=>clarification||typeof onLocalMove!=='function'?null:localMoveIntent(prompt.value);
  const roomDimensionIntent=()=>clarification||typeof onLocalRoomDimension!=='function'?null:localRoomDimensionIntent(prompt.value);
  const worktopIntent=()=>clarification||typeof onLocalWorktop!=='function'?null:localWorktopIntent(prompt.value);
  const storageIntent=()=>clarification||typeof onLocalStorage!=='function'?null:localStorageIntent(prompt.value);
  const invalidStorage=()=>!clarification&&typeof onLocalStorage==='function'&&localStorageLike(prompt.value)&&!storageIntent();
  const invalidWorktop=()=>!clarification&&typeof onLocalWorktop==='function'&&localWorktopLike(prompt.value)&&!worktopIntent();
  const invalidRoomDimension=()=>!clarification&&typeof onLocalRoomDimension==='function'&&localRoomDimensionLike(prompt.value)&&!roomDimensionIntent();
  const invalidMove=()=>!clarification&&typeof onLocalMove==='function'&&localMoveLike(prompt.value)&&!moveIntent();
  const invalidRotation=()=>!clarification&&typeof onLocalRotation==='function'&&localRotationLike(prompt.value)&&rotationIntent()===null;
  const invalidDimension=()=>!clarification&&typeof onLocalDimension==='function'&&localDimensionLike(prompt.value)&&!dimensionIntent();
  const selectedPiece=()=>{const p=projectOf(getProject),i=snapshotDesignContext(p,getActiveDesignContext).selectedComponentIndex;return Number.isInteger(i)?p?.pieces?.[i]:null;};
  const finishAvailable=()=>localReady()&&!!selectedPiece();
  const localReady=()=>!disposed&&!busy()&&!pending&&!localFinishReview&&!localBusy&&!!revisionOf(projectOf(getProject));
  const localAvailable=command=>localReady()&&((command==='undo'||command==='redo')?typeof onHistory==='function':routes.some(([key])=>key===command));
  const canDraft=()=>localReady()&&(authorized()||routes.length>0||typeof onHistory==='function'||typeof onLocalFinish==='function'||typeof onLocalDimension==='function'||typeof onLocalRotation==='function'||typeof onLocalMove==='function'||typeof onLocalRoomDimension==='function'||typeof onLocalWorktop==='function'||typeof onLocalStorage==='function'||!!dictationOptions)&&(!clarification||requestable());
  const contextKey=(p=projectOf(getProject))=>JSON.stringify(snapshotDesignContext(p,getActiveDesignContext));
  const currentContextMatches=context=>JSON.stringify(context)===contextKey();
  function updateQuota(){
    quota.textContent=authorized()?t('Remaining requests: ','الطلبات المتبقية: ')+new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO').format(serverStatus.remaining):'';
    if(authorized()&&serverStatus.resetAt!=null){const d=new Date(serverStatus.resetAt);if(!Number.isNaN(d.getTime()))quota.textContent+=t(' · resets ',' · تتجدّد الحصة ')+new Intl.DateTimeFormat(ar(lang())?'ar-JO':'en-JO',{dateStyle:'medium',timeStyle:'short'}).format(d);}
  }
  function statusText(){
    if(Object.hasOwn(errors,notice)){
      let message=t(...errors[notice]);
      if(notice==='invalid_response'&&proposalFailure){
        const details={response_envelope:['Reply envelope mismatch','تنسيق الرد غير متوافق'],unfinished_output:['Model output incomplete','خرج النموذج غير مكتمل'],final_content:['Missing or malformed final output','المخرج النهائي مفقود أو غير صالح'],model_metadata:['Model identity mismatch','هوية النموذج غير متوافقة'],token_accounting:['Usage information inconsistent','معلومات الحصة غير متوافقة'],json_format:['Structured reply invalid','تنسيق الرد المنظم غير صالح'],proposal_validation:['Editable design validation failed','فشل التحقق من التصميم القابل للتعديل'],client_validation:['Browser validation failed','فشل تحقق المتصفح']};
        const reasons={edit_count:['More changes than one proposal may contain','عدد التغييرات أكبر من المسموح في مقترح واحد'],edit_fields:['A change had missing or unexpected fields','حقول ناقصة أو غير متوقعة في أحد التغييرات'],unknown_component:['A change referred to a component that is not in this design','أشار أحد التغييرات إلى قطعة غير موجودة في التصميم'],unsupported_finish:['A finish outside the catalogue was requested','طُلب تشطيب غير موجود في الكتالوج'],explanation_policy:['The explanation contained figures or claims that are not allowed','تضمّن الشرح أرقاماً أو ادعاءات غير مسموحة'],advisory_policy:['The advice contained figures or claims that are not allowed','تضمّنت النصيحة أرقاماً أو ادعاءات غير مسموحة'],clarification_policy:['The question was not in an allowed form','صيغة السؤال غير مسموحة'],protected_component:['A manually protected setting would have changed','كان سيتغيّر إعداد يدوي محمي'],access_or_clearance:['Measured access or opening clearance would get worse','كانت ستسوء مسافات الحركة أو الفتح المقاسة'],geometry:['The result would not fit the measured room or cabinet rules','لا تتوافق النتيجة مع قياسات الغرفة أو قواعد الخزائن'],no_change:['The proposal did not change anything','لم يغيّر المقترح شيئاً'],layout_choice:['The layout choice was not available for this request','اختيار التوزيع غير متاح لهذا الطلب'],other:['Another design rule was not met','لم تتحقق قاعدة تصميم أخرى']};
        if(Object.hasOwn(details,proposalFailure.stage))message+=' '+t(...details[proposalFailure.stage])+'.';
        const d=proposalFailure.detail;
        if(d?.reason)message+=' '+t(...reasons[d.reason])+'.';
        if(d)message+=' '+t('Technical outline: ','ملخص تقني: ')+[d.envelope,d.finish,'calls '+d.toolCalls,'text '+(d.hasText?'yes':'no'),'output tokens '+(d.outputTokens??'?')].join(' / ')+'.';
        if(proposalFailure.requestId)message+=' '+t('Reference: ','المرجع: ')+proposalFailure.requestId+'.';
        if(Number.isSafeInteger(proposalFailure.remaining))message+=' '+t('Remaining requests: ','الطلبات المتبقية: ')+proposalFailure.remaining+'.';
      }
      if(notice==='provider_unavailable'&&proposalFailure?.stage==='request_rejected')message+=' '+t('The model service refused the request format; this is not an outage.','رفضت خدمة النموذج صيغة الطلب؛ وهذا ليس انقطاعاً في الخدمة.')+(proposalFailure.requestId?' '+t('Reference: ','المرجع: ')+proposalFailure.requestId+'.':'');
      return message;
    }
    const map={
      initial:['',''],checking:['Checking server authorization…','يجري التحقق من صلاحية الخادم…'],
      ready:['Choose a design request. Every model proposal requires review.','اكتب طلب التصميم. يتطلب كل مقترح من النموذج مراجعة.'],
      requesting:['Waiting for the model proposal. Nothing has been changed.','بانتظار مقترح النموذج. لم يتغيّر شيء.'],
      rendering:['Preparing the validated editable preview…','يجري إعداد معاينة النموذج القابل للتعديل بعد التحقق…'],
      reviewed:['Validated proposal ready. Review the model before applying.','المقترح صالح. راجع النموذج قبل التطبيق.'],
      preview_required:['Open a successful design preview before applying.','افتح معاينة ناجحة للتصميم قبل التطبيق.'],
      preview_failed:['The model preview could not be prepared. The current design is unchanged.','تعذّرت معاينة النموذج. لم يتغيّر التصميم الحالي.'],
      preview_ready:['Preview ready. Apply only if you want these exact changes.','المعاينة جاهزة. طبّق فقط إذا أردت هذه التعديلات بالتحديد.'],
      applying:['Applying the reviewed local changes…','يجري تطبيق التعديلات المحلية التي تمت مراجعتها…'],
      applied:['The reviewed changes were applied to the editable design.','تم تطبيق التعديلات التي تمت مراجعتها على التصميم القابل للتعديل.'],
      apply_failed:['The design was not confirmed as applied. Check the current design.','لم يتأكد تطبيق التصميم. تحقق من التصميم الحالي.'],
      cancelled:['Proposal discarded. The design is unchanged.','تم تجاهل المقترح. لم يتغيّر التصميم.'],
      stopped:['Stopped waiting. A request may still count; check the server allowance before trying again.','تم إيقاف الانتظار. قد يُحتسب الطلب؛ تحقق من حصة الخادم قبل المحاولة مجدداً.'],
      no_project:['Open an editable project first.','افتح مشروعاً قابلاً للتعديل أولاً.'],
      draft_local:['Design brief retained locally. Nothing has been sent to a model.','تم الاحتفاظ بطلب التصميم محلياً. لم يُرسل أي شيء إلى نموذج.'],
      undone:['Last design edit undone locally. No AI request used.','تم التراجع عن آخر تعديل محلياً دون استخدام طلب ذكاء اصطناعي.'],
      redone:['Last design edit redone locally. No AI request used.','تمت إعادة آخر تعديل محلياً دون استخدام طلب ذكاء اصطناعي.'],
      advisory:['Design advisory only. No design or estimate changed; this used one request.','إرشاد تصميمي فقط؛ لم يتغير التصميم أو التقدير. احتُسب طلب واحد.'],
      clarification:['One detail is needed before a proposal can be prepared. Answer the question or start a new request. No design changed; this used one request.','يلزم توضيح قبل إعداد المقترح. أجب عن السؤال أو ابدأ طلباً جديداً. لم يتغيّر التصميم؛ تم استخدام طلب واحد.'],
      clarification_draft:['Answer retained in the request draft. Review and send it explicitly; nothing has been sent.','تم الاحتفاظ بالإجابة في مسودة الطلب. راجعها وأرسلها صراحةً؛ لم يُرسل شيء.'],
      clarification_cancelled:['Clarification discarded. No design changed.','تم تجاهل طلب التوضيح. لم يتغيّر التصميم.'],
      local_storage_review:['Review the local cabinet storage count before applying. No AI request used.','راجع عدد عناصر تخزين الخزانة المحلي قبل التطبيق. لم يُستخدم طلب ذكاء اصطناعي.'],
      local_storage_unavailable:['Storage count is unchanged, unsupported, or conflicts with actual interior/custom dimensions. Nothing changed.','عدد عناصر التخزين لم يتغير أو غير مدعوم أو يتعارض مع هندسة الداخل أو القياسات المخصصة. لم يتغيّر شيء.'],
      local_storage_applied:['Local storage applied as one revision. No AI request used.','تم تطبيق التخزين المحلي كمراجعة واحدة دون طلب ذكاء اصطناعي.'],
      local_worktop_review:['Review the local worktop change before applying. No AI request used.','راجع تغيير سطح العمل المحلي قبل التطبيق. لم يُستخدم طلب ذكاء اصطناعي.'],
      local_worktop_unavailable:['Worktop change is unchanged, unsupported or invalid. Nothing changed.','تغيير سطح العمل لم يتغير أو غير مدعوم أو غير صالح. لم يتغيّر شيء.'],
      local_worktop_applied:['Local worktop applied as one revision. No AI request used.','تم تطبيق سطح العمل المحلي كمراجعة واحدة دون طلب ذكاء اصطناعي.'],
      local_room_review:['Review the local measured room dimension before applying. No AI request used.','راجع قياس الغرفة المحلي قبل التطبيق. لم يُستخدم طلب ذكاء اصطناعي.'],
      local_room_unavailable:['Room dimension cannot be changed safely or the command is ambiguous. Check fixed measurements, openings, services, mounting and furniture. Nothing changed.','لا يمكن تغيير قياس الغرفة بأمان أو أن الأمر غير واضح. تحقق من القياسات الثابتة والفتحات والخدمات والتثبيت والأثاث. لم يتغيّر شيء.'],
      local_room_applied:['Local room dimension applied as one revision. No AI request used.','تم تطبيق قياس الغرفة المحلي كمراجعة واحدة دون طلب ذكاء اصطناعي.'],
      local_move_review:['Review the exact local move before applying. No AI request used.','راجع الحركة المحلية الدقيقة قبل التطبيق. لم يُستخدم طلب ذكاء اصطناعي.'],
      local_move_unavailable:['Exact move unavailable or ambiguous. Check room limits, furniture, openings and wall contact. Nothing changed.','الحركة الدقيقة غير متاحة أو غير واضحة. تحقق من حدود الغرفة والأثاث والفتحات وتلامس الجدار. لم يتغيّر شيء.'],
      local_move_applied:['Local precision move applied as one revision. No AI request used.','تم تطبيق الحركة المحلية الدقيقة كمراجعة واحدة دون طلب ذكاء اصطناعي.'],
      local_rotation_review:['Review the local center rotation before applying. No AI request used.','راجع الدوران المحلي حول المركز قبل التطبيق. لم يُستخدم طلب ذكاء اصطناعي.'],
      local_rotation_fractional:['Exact rotation requires half-millimetre coordinates. Nothing was rounded or changed.','يتطلب الدوران الدقيق إحداثيات بنصف المليمتر. لم يتم تقريب أو تغيير شيء.'],
      local_rotation_unavailable:['Exact center rotation unavailable or ambiguous. Check boundaries, other furniture and wall contact; nothing changed.','الدوران حول المركز الدقيق غير متاح أو غير واضح. تحقق من الحدود والأثاث الآخر وتلامس الجدار؛ لم يتغيّر شيء.'],
      local_rotation_applied:['Local center rotation applied as one revision. No AI request used.','تم تطبيق الدوران المحلي حول المركز كمراجعة واحدة دون طلب ذكاء اصطناعي.'],
      local_dimension_review:['Review the local manual dimension change before applying. No AI request used.','راجع تغيير القياس المحلي اليدوي قبل التطبيق. لم يُستخدم طلب ذكاء اصطناعي.'],
      local_dimension_unavailable:['That dimension is unchanged or invalid for the selected piece. Nothing changed.','هذا القياس لم يتغير أو غير صالح للقطعة المحددة. لم يتغيّر شيء.'],
      local_dimension_applied:['Local dimension applied as one editable revision. No AI request used.','تم تطبيق القياس المحلي كمراجعة واحدة قابلة للتعديل دون طلب ذكاء اصطناعي.'],
      local_finish_review:['Review the local manual finish before applying. No AI request used.','راجع التشطيب المحلي اليدوي قبل التطبيق. لم يُستخدم طلب ذكاء اصطناعي.'],
      local_finish_unavailable:['No eligible finish change for the selected piece. Nothing changed.','لا يوجد تغيير تشطيب مناسب للقطعة المحددة. لم يتغيّر شيء.'],
      local_finish_applied:['Local finish applied as one editable revision. No AI request used.','تم تطبيق التشطيب المحلي كمراجعة واحدة قابلة للتعديل دون طلب ذكاء اصطناعي.'],
      local_navigation:['Local design tool opened. No AI request used.','تم فتح أداة التصميم المحلية دون استخدام طلب ذكاء اصطناعي.'],
      local_command_unavailable:['Local action was not completed. No AI request used.','تعذّر إكمال الإجراء المحلي دون استخدام طلب ذكاء اصطناعي.'],
      history_unavailable:['No matching design revision could be restored. No AI request used.','تعذّرت استعادة مراجعة التصميم المطلوبة. لم يُستخدم أي طلب ذكاء اصطناعي.'],
    };
    return t(...(map[notice]||map.initial));
  }
  const money=n=>new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{style:'currency',currency:'JOD',maximumFractionDigits:3}).format(n);
  function contextText(project,context){
    const bits=[];
    const p=project?.pieces?.[context.selectedComponentIndex];
    const item=pieceDisplayLabel(p,lang());
    if(item){const n=new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});bits.push(t('Selected furniture: ','القطعة المحددة: ')+item+t(' · width/depth/height ',' · العرض/العمق/الارتفاع ')+[p.w,p.d,p.h].map(x=>n.format(x)).join(' × ')+t(' mm',' مم'));}
    if(context.budgetJOD!=null)bits.push(t('Target budget: ','الميزانية المستهدفة: ')+money(context.budgetJOD));
    if(project?.room?.columns?.length){const n=new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO');bits.push(t('Fixed measured columns: ','الأعمدة الثابتة المقاسة: ')+n.format(project.room.columns.length));}
    return bits.join(' · ');
  }
  function examplePrompts(project,context){
    return [
      {label:t('Improve storage','تحسين التخزين'),prompt:t('Improve storage in this room while keeping measured openings and existing layout.','حسّن التخزين في هذه الغرفة مع الحفاظ على الفتحات المقاسة والتوزيع الحالي.')},
      {label:context.selectedComponentIndex!=null?t('Light oak finish','تشطيب بلوط فاتح'):t('Warm timber finish','تشطيب خشبي دافئ'),prompt:context.selectedComponentIndex!=null?t('Change the selected furniture finish to light oak without changing its dimensions.','غيّر تشطيب القطعة المحددة إلى البلوط الفاتح دون تغيير قياساتها.'):t('Suggest coordinated warm timber finishes for the current design without changing its layout.','اقترح تشطيبات خشبية دافئة ومتناسقة للتصميم الحالي دون تغيير توزيعه.')},
      {label:context.budgetJOD!=null?t('Review my budget','مراجعة الميزانية'):t('Refine the room design','تحسين تصميم الغرفة'),prompt:context.budgetJOD!=null?t('Suggest changes to reduce the priced subtotal while keeping the room layout and important furniture.','اقترح تعديلات لتخفيض المجموع الجزئي المسعّر مع الحفاظ على التوزيع والأثاث الأساسي.'):t('Refine the current room for a more sophisticated, functional design while preserving measured openings.','حسّن تصميم الغرفة الحالي ليصبح أكثر أناقة وعملية مع الحفاظ على الفتحات المقاسة.')}
    ];
  }
  function updateCurrentCard(project){
    currentCard.hidden=!project||!Array.isArray(project.pieces);
    if(currentCard.hidden)return;
    const n=new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
    currentOverline.textContent=t('CURRENT EDITABLE DESIGN','التصميم الحالي القابل للتعديل');
    currentTitle.textContent=designKindLabel(project.kind,lang());
    const dims=[project.room?.w,project.room?.d,project.room?.h];
    currentMeasures.textContent=dims.every(Number.isFinite)?dims.map(x=>n.format(x)).join(' × ')+t(' mm · ',' مم · ')+n.format(project.pieces.length)+t(' editable pieces',' قطعة قابلة للتعديل'):n.format(project.pieces.length)+t(' editable pieces',' قطعة قابلة للتعديل');
    if(project.room?.columns?.length)currentMeasures.textContent+=t(' · Fixed measured columns: ',' · الأعمدة الثابتة المقاسة: ')+n.format(project.room.columns.length);
    try{const quote=estimate(project),furnishing=unquotedFurnishingNote(project,lang()),unquoted=quote.excludedItems?.length||quote.unquotedFronts?.length||quote.unquotedLighting?.length||quote.unquotedTableProfiles?.length||quote.unquotedSectionalHands?.length||quote.unquotedUpholsteryProfiles?.length||quote.unquotedGlazingProfiles?.length||quote.unquotedShelfPositions?.length||quote.unquotedDoorHinges?.length||quote.unquotedHandleSystems?.length||quote.unquotedRailPositions?.length||quote.unquotedShelfThicknesses?.length||quote.unquotedDrawerOpeningHeights?.length||quote.unquotedPartitions?.length||quote.unquotedBackThicknesses?.length||quote.unquotedPlinths?.length||!!furnishing;currentPrice.textContent=(unquoted?t('Priced subtotal · ','المجموع الجزئي المسعّر · '):t('Illustrative estimate · ','التقدير الإرشادي · '))+money(quote.total);currentWarning.textContent=(quote.unquotedFronts?.length?t('Sliding-front hardware and mirror/finish surcharges require supplier and factory pricing. Not a final price.','تتطلب آليات الأبواب السحّابة وفرق تكلفة المرايا والتشطيب تسعير المورد والمصنع؛ ليس سعراً نهائياً.'):unquoted?t('Exclusions require a separate quote; not a final price.','تتطلب المستثنيات تسعيراً منفصلاً؛ ليس سعراً نهائياً.'):t('Demonstration estimate · not an ELKA quotation.','تقدير تجريبي · ليس عرض سعر معتمداً.'))+(quote.unquotedLighting?.length?' '+unquotedLightingNote(project,lang()):'')+(quote.unquotedTableProfiles?.length?' '+unquotedTableProfileNote(project,lang()):'')+(quote.unquotedSectionalHands?.length?' '+unquotedSectionalHandNote(project,lang()):'')+(quote.unquotedUpholsteryProfiles?.length?' '+unquotedUpholsteryProfileNote(project,lang()):'')+(quote.unquotedGlazingProfiles?.length?' '+unquotedGlazingProfileNote(project,lang()):'')+(quote.unquotedShelfPositions?.length?' '+unquotedShelfPositionNote(project,lang()):'')+(quote.unquotedDoorHinges?.length?' '+unquotedDoorHingeNote(project,lang()):'')+(quote.unquotedHandleSystems?.length?' '+unquotedHandleSystemNote(project,lang()):'')+(quote.unquotedRailPositions?.length?' '+unquotedRailPositionNote(project,lang()):'')+(quote.unquotedShelfThicknesses?.length?' '+unquotedShelfThicknessNote(project,lang()):'')+(quote.unquotedDrawerOpeningHeights?.length?' '+unquotedDrawerOpeningNote(project,lang()):'')+(quote.unquotedPartitions?.length?' '+unquotedPartitionNote(project,lang()):'')+(quote.unquotedBackThicknesses?.length?' '+unquotedBackThicknessNote(project,lang()):'')+(quote.unquotedPlinths?.length?' '+unquotedPlinthNote(project,lang()):'')+(project.pieces.some(p=>p.type==='wall-cladding')?' '+unquotedCladdingNote(project,lang()):'')+(project.pieces.some(p=>p.type==='floating-media')?' '+unquotedFloatingMediaNote(project,lang()):'')+(project.pieces.some(p=>p.type==='dressing-island')?' '+unquotedDressingIslandNote(project,lang()):'')+(project.pieces.some(p=>p.type==='shoe-storage')?' '+unquotedShoeStorageNote(project,lang()):'')+(project.pieces.some(p=>p.type==='blind-corner-base')?' '+unquotedBlindCornerNote(project,lang()):'')+(project.pieces.some(p=>p.type==='room-divider')?' '+unquotedRoomDividerNote(project,lang()):'')+(project.pieces.some(p=>p.type==='platform-bed')?' '+unquotedPlatformBedNote(project,lang()):'')+(furnishing?' '+furnishing:'');}catch{currentPrice.textContent=t('Estimate unavailable','التقدير غير متاح');currentWarning.textContent='';}
    if(project.room?.columns?.length)currentWarning.textContent+=' '+t('Columns are fixed site obstacles, not priced furniture. AI whole-room replacement is unavailable; only validated edits to the current design can be proposed.','الأعمدة عوائق ثابتة في الموقع وليست أثاثاً مسعّراً. استبدال الغرفة بالكامل بالذكاء الاصطناعي غير متاح؛ يمكن اقتراح تعديلات على التصميم الحالي والتحقق منها فقط.');
    openDesign.textContent=t('Open design tools','افتح أدوات التصميم');openDesign.hidden=typeof onOpenDesign!=='function'||routes.some(([key])=>key==='design');
  }
  function addMessage(role,text,source='local'){
    const row=el('div','designer-message designer-'+role),who=el('span','designer-message-role'),body=el('p','designer-message-text',String(text));row.append(who,body);const audio=replyReader?.add({role,text,source});if(audio)row.append(audio.element);conversation.append(row);messages.push({row,who,role,source,audio});audio?.announceNew();
    if(messages.length>12){const old=messages.shift();old.audio?.remove();old.row.remove();}
    if(typeof conversation.scrollTo==='function')conversation.scrollTo({top:conversation.scrollHeight,behavior:'auto'});
  }
  function clearConversation(){replyReader?.clear();messages=[];conversation.replaceChildren();history=[];clarification=null;advisoryContext=null;}
  const dictationKey=()=>JSON.stringify([knownRevision,knownContext,clarification]);
  const canDictate=()=>!disposed&&!busy()&&!pending&&!localFinishReview&&!!projectOf(getProject)&&(!clarification||requestable())&&dictationOptions?.isVisible()===true;
  function useDictatedDraft(text){
    if(!canDictate()||typeof text!=='string')return 'stale';
    // A dictated clarification answer is a draft, not a new request. Refuse
    // transfer if project, design context or question changed before use.
    const key=dictationKey();syncProject();
    if(!canDictate()||key!==dictationKey())return 'stale';
    const merged=[prompt.value.trim(),text.trim()].filter(Boolean).join('\n');
    if(!merged||merged.length>800)return 'too-long';
    if(clarification){prompt.value=merged;notice='clarification_draft';paint();return true;}
    return rootEl.setDraftText(merged)===true?true:'stale';
  }
  const dictation=dictationOptions?mountDictation({getLanguage:lang,isAvailable:canDictate,beforeStart:()=>{replyReader?.interrupt();return canDictate()&&dictationOptions.beforeStart()===true;},onUse:useDictatedDraft}):null;
  if(dictation)prompt.after(dictation.element);
  const replyReader=replyOptions?createReplyReader({root,getLanguage:lang,testOnly,isAuthorized:()=>authorized(),isVisible:()=>!disposed&&replyOptions.isVisible()===true,beforeRead:()=>{dictation?.stop();return replyOptions.beforeRead()===true;}}):null;
  if(replyReader)conversation.after(replyReader.element);
  function paint(){
    if(disposed)return;
    dictation?.update(dictationKey());replyReader?.update(JSON.stringify([knownRevision,knownContext]));
    rootEl.dir=ar(lang())?'rtl':'ltr';
    rootEl.setAttribute('data-mode',mode); // truthful local presentation state, never an authorization signal
    guidanceTitle.textContent=t('Design guidance & local commands','إرشادات التصميم والأوامر المحلية');
    profileTitle.textContent=t('Your style preferences (optional)','تفضيلات أسلوبك (اختياري)');profileHint.textContent=t('Tell ELKA how you use this room, what you like, and how you want it to feel. These choices stay in this design session and are sent only with an authorized proposal. No social accounts or personal data are accessed.','أخبر إلكا كيف تستخدم هذه الغرفة وما الذي تحبه والإحساس الذي تريده فيها. تُحفظ اختياراتك خلال جلسة التصميم وتُرسل فقط مع مقترح مصرح به. لا يتم الوصول لأي حسابات اجتماعية أو بيانات شخصية.');
    const profileLocked=busy()||!!pending||!!localFinishReview||!projectOf(getProject);profileClear.textContent=t('Clear preferences','مسح التفضيلات');profileClear.disabled=profileLocked;for(const c of profileControls){c.label.textContent=t(...c.f.label);c.blank.textContent=t('Not specified','غير محدد');for(const x of c.options)x.o.textContent=t(x.en,x.arabic);c.select.disabled=profileLocked;}
    eyebrow.textContent=testOnly===true?t('TEST FIXTURE · NOT LIVE AI','اختبار محاكاة فقط · ليس ذكاءً اصطناعياً مباشراً'):t('ELKA · DESIGN STUDIO','إلكا · استوديو التصميم');
    title.textContent=t('ELKA AI Designer','مصمّم إلكا الذكي');
    intro.textContent=t('Design through conversation. Review the measured, editable model before applying changes.','صمّم عبر المحادثة. راجع النموذج المقاس والقابل للتعديل قبل تطبيق التغييرات.');
    badgeText.textContent=!configured?t('Offline preview','معاينة غير متصلة'):authorized()?isTest()?t('Test fixture only','محاكاة اختبار فقط'):t('AI review authorized','مراجعة الذكاء الاصطناعي مصرح بها'):t('Private adult review','مراجعة خاصة بالبالغين');
    badge.className='designer-badge'+(authorized()&&!isTest()?' designer-badge-on':'');
    welcome.hidden=messages.length>0;welcomeTitle.textContent=t('Let’s make this space yours.','لنجعل هذه المساحة تناسبك.');
    welcomeBody.textContent=routes.length?(authorized()?t('Request a design change, preview it, then approve.','اطلب تغييراً في التصميم، عاينه ثم وافق عليه.'):t('Explore the editable design above. Online design requests are disabled in this preview.','استكشف التصميم القابل للتعديل أعلاه. الطلبات عبر الإنترنت غير مفعّلة في هذه المعاينة.')):authorized()?t('Ask about the layout, materials or storage, then review the actual proposed design. Each change is yours to approve.','اطلب تعديل التوزيع أو المواد أو التخزين، ثم راجع التصميم الفعلي المقترح. وافق على التغييرات التي تناسبك.'):t('Your design is ready to explore with the local editor. Online design requests are disabled in this preview; examples below show what an authorized consultation can request.','يمكنك استكشاف تصميمك وتعديله بالأدوات المحلية. الطلبات عبر الإنترنت غير مفعّلة في هذه المعاينة؛ توضّح الأمثلة أدناه الطلبات الممكنة في الاستشارة المصرّح بها.');

    availability.textContent=!configured?t('Not connected in this preview. A separately authorized adult review service is required. No request is sent.','غير متصل في هذه المعاينة. يلزم خادم مراجعة منفصل ومصرّح للبالغين. لا يُرسل أي طلب.'):authorized()?isTest()?t('Test fixture only. No genuine model request.','اختبار محاكاة فقط. لا يوجد طلب لنموذج حقيقي.'):t('Authorized designer service: ','خدمة المصمّم المصرّح بها: ')+serverStatus.model:t('Server authorization and adult consent are not verified.','صلاحية الخادم وموافقة البالغ غير مثبتتين.');
    refresh.textContent=t('Check server access','تحقق من صلاحية الخادم');refresh.disabled=busy()||!!pending;
    updateQuota();conversation.setAttribute('aria-label',t('Design conversation','محادثة التصميم'));
    for(const m of messages)m.who.textContent=m.role==='user'?t('You','أنت'):m.role==='advisory'?(m.source===SOURCE_TEST?t('Test advisory — not live AI','إرشاد اختبار — ليس ذكاءً اصطناعياً مباشراً'):t('Model design advisory','إرشاد تصميمي من النموذج')):m.role==='question'?(m.source===SOURCE_TEST?t('Test question — not live AI','سؤال اختبار — ليس ذكاءً اصطناعياً مباشراً'):t('Model clarification question','سؤال توضيحي من النموذج')):m.source===SOURCE_REAL?t('Model design intent','نية التصميم من النموذج'):m.source===SOURCE_TEST?t('Test proposal — not live AI','مقترح اختبار — ليس ذكاءً اصطناعياً مباشراً'):t('ELKA status','حالة إلكا');
    if(routes.length){
      localTitle.textContent=t('Quick design tools · local','أدوات التصميم السريعة · محلية');
      localStatus.textContent=localNotice==='unavailable'?t('That action was not completed. Your design and conversation are unchanged.','تعذّر إكمال هذا الإجراء. لم يتغيّر تصميمك أو محادثتك.'):'';localStatus.hidden=!localStatus.textContent;
      const localReady=!!revisionOf(projectOf(getProject))&&!localBusy&&!busy()&&!localFinishReview;
      for(const route of routeButtons){route.button.textContent=t(route.en,route.arabic);route.button.disabled=!localReady;}
    }
    label.textContent=t('Design request','طلب التصميم');
    const contextProject=projectOf(getProject),context=snapshotDesignContext(contextProject,getActiveDesignContext);updateCurrentCard(contextProject);contextNote.textContent=contextText(contextProject,context)||t('No furniture selected or target budget recorded.','لا توجد قطعة محددة أو ميزانية مستهدفة مسجّلة.');prompt.placeholder=clarification?t('Answer the clarification question','أجب عن سؤال التوضيح'):t('Describe the design or change you want','صف التصميم أو التعديل المطلوب');
    examples.hidden=!!clarification;examplesLabel.textContent=t('Ideas to start a design request','أفكار لبدء طلب تصميم');examplePrompts(contextProject,context).forEach((item,i)=>{exampleButtons[i].textContent=item.label;exampleButtons[i].disabled=!requestable();exampleButtons[i].setAttribute('aria-label',item.prompt);});
    briefHint.textContent=t('Include room dimensions, measured doors and windows, proposed cooking and appliance locations, storage and layout priorities, finishes and target budget. Verify actual utility connections with the site team.','اذكر قياسات الغرفة والأبواب والنوافذ المقاسة، ومواقع الطبخ والأجهزة المقترحة، وأولويات التخزين والتوزيع، والتشطيبات والميزانية المستهدفة. تحقّق من مواقع الخدمات الفعلية مع فريق الموقع.');
    commandHint.hidden=clarification||(!routes.length&&typeof onHistory!=='function'&&typeof onLocalRotation!=='function'&&typeof onLocalMove!=='function'&&typeof onLocalRoomDimension!=='function'&&typeof onLocalWorktop!=='function'&&typeof onLocalStorage!=='function');commandHint.textContent=t('Exact supported local commands, such as Undo, Redo or Show design, require an explicit button press; no AI request is used. Other text remains an editable draft when AI is offline.','الأوامر المحلية المدعومة حرفياً، مثل تراجع وإعادة آخر تعديل وعرض التصميم، تحتاج ضغط الزر صراحةً؛ لا يُستخدم طلب ذكاء اصطناعي. يبقى النص الآخر مسودة قابلة للتعديل عند عدم اتصال الذكاء الاصطناعي.');
    if(typeof onLocalRotation==='function')commandHint.textContent+=' '+t('For exact center rotation, use “Rotate selected +90 degrees” (left in top plan), “Rotate selected -90 degrees” (right), or “Rotate selected 180 degrees”. Review before applying.','للدوران حول المركز اكتب «دوّر القطعة المحددة +٩٠ درجة» (يساراً في المخطط من الأعلى)، أو «دوّر القطعة المحددة -٩٠ درجة» (يميناً)، أو «دوّر القطعة المحددة ١٨٠ درجة». راجع قبل التطبيق.');
    if(typeof onLocalMove==='function')commandHint.textContent+=' '+t('For one precise top-plan move use “Move selected right 300 mm”, “Move selected north 30 cm” or “Move selected X -300 mm”. Right/east = +X; south = +Z, regardless of language.','للحركة الدقيقة في المخطط من الأعلى استخدم «حرّك القطعة المحددة يميناً ٣٠٠ مم» أو «حرّك القطعة المحددة شمالاً ٣٠ سم» أو «حرّك القطعة المحددة X -٣٠٠ مم». اليمين/الشرق = +X والجنوب = +Z بغض النظر عن اللغة.');
    if(typeof onLocalRoomDimension==='function')commandHint.textContent+=' '+t('For a measured room resize, use “Set room width to 5200 mm”. Existing furniture and measured site points must stay fixed. Review before applying.','لتغيير قياس الغرفة، اكتب «غيّر عرض الغرفة إلى ٥٢٠ سم». يجب أن يبقى الأثاث ونقاط الموقع المقاسة في أماكنها. راجع قبل التطبيق.');
    if(typeof onLocalWorktop==='function')commandHint.textContent+=' '+t('For a worktop, use “Set selected worktop material to granite” or “Set selected worktop thickness to 40 mm”. Review before applying.','لسطح العمل استخدم «غيّر خامة سطح عمل القطعة المحددة إلى جرانيت» أو «غيّر سماكة سطح عمل القطعة المحددة إلى ٤٠ مم». راجع قبل التطبيق.');
    if(typeof onLocalStorage==='function')commandHint.textContent+=' '+t('For actual cabinet storage, use “Set selected shelf count to 3” or “Set selected drawer count to 2”. Review before applying; custom measured arrays require the editor.','لتخزين الخزانة الفعلي استخدم «غيّر عدد رفوف القطعة المحددة إلى ٣» أو «غيّر عدد أدراج القطعة المحددة إلى ٢». راجع قبل التطبيق؛ القياسات المخصصة الدقيقة تحتاج المحرر.');
    privacy.textContent=t('Demonstration designs only. Do not enter names, contact information, addresses or confidential customer details.','للتصاميم التجريبية فقط. لا تُدخل أسماء أو بيانات اتصال أو عناوين أو تفاصيل عملاء سرية.');
    scope.hidden=!authorized();scopeLegend.textContent=t('Proposal scope — approval is still required','نطاق المقترح — لا يزال التطبيق بحاجة إلى موافقة');
    remove.text.textContent=t('Allow proposed removals, including replacement of the existing layout','السماح باقتراح إزالة قطع، بما في ذلك استبدال التوزيع الحالي');
    const hasPieces=(projectOf(getProject)?.pieces?.length||0)>0;scopeHint.textContent=hasPieces?t('For this request, a complete new layout may replace the existing furniture only if you enable this option. Measured room openings are preserved, and every proposal requires your approval.','لهذا الطلب فقط، لا يمكن اقتراح توزيع جديد كامل يحل محل الأثاث الحالي إلا عند تفعيل هذا الخيار. تُحفظ فتحات الغرفة المقاسة، ويتطلب كل مقترح موافقتك.'):t('This empty project may receive a complete measured layout without enabling removals. Every proposal requires your approval.','يمكن اقتراح توزيع كامل وفق القياسات لهذا المشروع الفارغ دون تفعيل إزالة القطع. يتطلب كل مقترح موافقتك.');
    if(projectOf(getProject)?.pieces?.some(p=>p.lighting==='vertical-led'))scopeHint.textContent+=' '+t('Existing cabinet lighting is manual-only: lit furniture cannot be removed or replaced by AI. Turn lighting off manually first if a full replacement is needed.','إضاءة الخزائن الحالية تُعدّل يدوياً فقط؛ لا يجوز للذكاء الاصطناعي حذف القطع المضاءة أو استبدالها. أوقف الإضاءة يدوياً أولاً عند الحاجة لاستبدال التوزيع بالكامل.');
    room.text.textContent=t('Allow proposed room dimensions','السماح باقتراح تعديل قياسات الغرفة');
    const supportedComparison=authorized()&&(serverStatus.model==='@cf/openai/gpt-oss-120b'||isTest());
    compare.wrap.hidden=!supportedComparison;
    compare.text.textContent=t('Compare three distinct design options in one AI request','قارن ثلاثة خيارات تصميم مختلفة بطلب ذكاء اصطناعي واحد');
    compare.box.disabled=!requestable()||!supportedComparison||room.box.checked||hasPieces&&!remove.box.checked;
    if(!supportedComparison||room.box.checked||hasPieces&&!remove.box.checked)compare.box.checked=false;

    const localStorage=storageIntent(),localWorktop=worktopIntent(),localRoomDimension=roomDimensionIntent(),localMove=moveIntent(),localRotation=rotationIntent(),localDimension=dimensionIntent(),localFinish=finishIntent(),localCommand=localIntent(),route=routes.find(([key])=>key===localCommand);send.textContent=invalidStorage()?t('Specify one whole shelf or drawer count','حدد عدداً صحيحاً واحداً للرفوف أو الأدراج'):localStorage?t('Review local storage change','راجع تغيير التخزين المحلي'):invalidWorktop()?t('Specify one worktop material or thickness','حدد خامة أو سماكة واحدة لسطح العمل'):localWorktop?t('Review local worktop change','راجع تغيير سطح العمل المحلي'):invalidRoomDimension()?t('Specify one room dimension in whole mm/cm','حدد قياساً واحداً للغرفة بالمليمتر/السنتيمتر الكامل'):localRoomDimension?t('Review local room dimension','راجع قياس الغرفة المحلي'):invalidMove()?t('Specify one signed X/Z or physical direction and distance','حدد محور X/Z واحداً بإشارة أو اتجاهاً فعلياً ومسافة'):localMove?t('Review local precision move','راجع الحركة المحلية الدقيقة'):invalidRotation()?t('Specify +90, -90 or 180 degrees','حدد +٩٠ أو -٩٠ أو ١٨٠ درجة'):localRotation!==null?t('Review local center rotation','راجع الدوران المحلي حول المركز'):invalidDimension()?t('Use one whole mm/cm dimension','استخدم قياساً واحداً كاملاً مم/سم'):localDimension?t('Review local dimension change','راجع تغيير القياس المحلي'):localFinish?t('Review local finish change','راجع تغيير التشطيب المحلي'):localCommand==='undo'?t('Undo locally','تراجع محلياً'):localCommand==='redo'?t('Redo locally','أعد التعديل محلياً'):route?t(route[1]+' locally',route[2]+' محلياً'):localCommand?t('Local command unavailable','الأمر المحلي غير متاح'):(clarification?t('Send answer','أرسل الإجابة'):t('Request design proposal','اطلب مقترح تصميم'));cancel.textContent=mode==='requesting'?t('Stop waiting','إيقاف الانتظار'):t('Discard clarification','تجاهل التوضيح');
    prompt.disabled=!canDraft();remove.box.disabled=room.box.disabled=!requestable();send.disabled=invalidStorage()||invalidWorktop()||invalidRoomDimension()||invalidDimension()||invalidRotation()||invalidMove()?true:localRoomDimension?!localReady():localStorage||localWorktop||localMove||localRotation!==null||localDimension||localFinish?!finishAvailable():localCommand?!localAvailable(localCommand):!requestable();cancel.hidden=mode!=='requesting'&&!clarification;cancel.disabled=mode!=='requesting'&&(busy()||!clarification);
    statusLine.textContent=statusText();actionTitle.textContent=t('LATEST CONSULTANT ACTION','آخر إجراء في الاستشارة');actionCard.hidden=!statusLine.textContent;
    localReview.hidden=!localFinishReview;localReviewVisual.hidden=true;localReviewVisual.replaceChildren();
    if(localFinishReview){
      const r=localFinishReview,p=r.candidate.pieces.find(x=>x.id===r.selectedId),idx=ar(lang())?1:0;
      localReviewTitle.textContent=r.storageChange?t('LOCAL MANUAL STORAGE REVIEW · NOT AI','مراجعة تخزين محلية يدوية · ليست ذكاءً اصطناعياً'):r.worktopChange?t('LOCAL MANUAL WORKTOP REVIEW · NOT AI','مراجعة سطح عمل محلية يدوية · ليست ذكاءً اصطناعياً'):r.roomDimension?t('LOCAL MANUAL ROOM DIMENSION · NOT AI','قياس غرفة محلي يدوي · ليس ذكاءً اصطناعياً'):r.moveDelta?t('LOCAL MANUAL PRECISION MOVE · NOT AI','حركة محلية يدوية دقيقة · ليست ذكاءً اصطناعياً'):r.rotationDelta!==undefined?t('LOCAL MANUAL CENTER ROTATION · NOT AI','دوران محلي يدوي حول المركز · ليس ذكاءً اصطناعياً'):r.dimension?t('LOCAL MANUAL DIMENSION REVIEW · NOT AI','مراجعة قياس محلية يدوية · ليست ذكاءً اصطناعياً'):t('LOCAL MANUAL FINISH REVIEW · NOT AI','مراجعة تشطيب محلية يدوية · ليست ذكاءً اصطناعياً');
      localReviewDetail.textContent=r.roomDimension?(t('Measured room ','الغرفة المقاسة ')+LOCAL_DIMENSION_LABELS[r.roomDimension][idx]+': '+new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false}).format(r.beforeDimension)+' '+t('mm','مم')+' → '+new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false}).format(r.valueMm)+' '+t('mm','مم')):pieceDisplayLabel(p,lang())+' · '+(r.storageChange?(()=>{const n=new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false}),k=r.storageChange.key;return (p.type==='room-divider'?t('Shelf levels per bay','مستويات الرفوف في كل حيز'):LOCAL_STORAGE_LABELS[k][idx])+': '+n.format(r.beforeStorage[k])+' → '+n.format(r.afterStorage[k]);})():r.worktopChange?(()=>{const n=new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false});return LOCAL_WORKTOP_LABELS[r.beforeWorktop.material][idx]+' '+n.format(r.beforeWorktop.thicknessMm)+' '+t('mm','مم')+' → '+LOCAL_WORKTOP_LABELS[r.afterWorktop.material][idx]+' '+n.format(r.afterWorktop.thicknessMm)+' '+t('mm','مم');})():r.moveDelta?(()=>{const n=new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false});return t('Original corner X ','الركن الأصلي X ')+n.format(r.beforePosition.x)+' · Z '+n.format(r.beforePosition.z)+' '+t('mm → Proposed corner X ','مم ← الركن المقترح X ')+n.format(r.position.x)+' · Z '+n.format(r.position.z)+' '+t('mm','مم');})():r.rotationDelta!==undefined?(()=>{const n=new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:1});return t('Model angle ','زاوية النموذج ')+n.format(r.beforeRotation)+'° → '+n.format(r.position.rotation)+'° · '+t('Exact center unchanged X ','المركز الدقيق دون تغيير X ')+n.format(r.center.x)+' · Z '+n.format(r.center.z)+' '+t('mm · Proposed corner X ','مم · الركن المقترح X ')+n.format(r.position.x)+' · Z '+n.format(r.position.z)+' '+t('mm','مم');})():r.dimension?LOCAL_DIMENSION_LABELS[r.dimension][idx]+': '+new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false}).format(r.beforeDimension)+' '+t('mm','مم')+' → '+new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{useGrouping:false}).format(r.valueMm)+' '+t('mm','مم'):LOCAL_FINISH_LABELS[r.beforeFinish][idx]+' → '+LOCAL_FINISH_LABELS[r.finish][idx]);
      const incomplete=!!r.afterQuote.excludedItems?.length||hasUnquotedOptions(r.afterQuote)||!!unquotedFurnishingNote(r.candidate,lang());
      localReviewPrice.textContent=(r.roomDimension?'':t('Selected piece: ','القطعة المحددة: ')+(r.afterQuote.items.find(x=>x.id===r.selectedId).priceStatus==='excluded'?t('Supply / installation unquoted','التوريد والتركيب غير مسعّرين'):money(r.beforeQuote.items.find(x=>x.id===r.selectedId).amount)+' → '+money(r.afterQuote.items.find(x=>x.id===r.selectedId).amount))+' · ')+(incomplete?t('Priced subtotal: ','المجموع الجزئي المسعّر: '):t('Illustrative estimate: ','التقدير الإرشادي: '))+money(r.beforeQuote.total)+' → '+money(r.afterQuote.total);
      localReviewNote.textContent=(r.storageChange?t('Only the selected storage count changes; actual interior geometry is recalculated and checked. Front, hanging, exterior dimensions and unrelated settings stay unchanged. Hardware and final manufacturing require verification. Nothing applied until confirmed. Not an ELKA quotation.','يتغير عدد عناصر التخزين المحددة فقط؛ تُعاد حسابات هندسة الداخل الفعلية والتحقق منها. تبقى الواجهة والتعليق والأبعاد الخارجية والإعدادات الأخرى دون تغيير. يلزم التحقق من الإكسسوارات والتصنيع النهائي. لن يُطبق شيء قبل التأكيد. ليس عرض سعر معتمداً من إلكا.'):r.worktopChange?t('Only the selected worktop specification changes; exterior cabinet dimensions stay fixed. Model body and cutout geometry are checked. Supplier, fabrication and installation require verification. Nothing applied until confirmed. Not an ELKA quotation.','يتغير وصف سطح العمل للقطعة المحددة فقط؛ تبقى أبعاد الخزانة الخارجية ثابتة. تُراجع هندسة الجسم والفتحات في النموذج. يلزم التحقق من المورد والتصنيع والتركيب. لن يُطبق شيء قبل التأكيد. ليس عرض سعر معتمداً من إلكا.'):r.roomDimension?t('Only one measured room dimension changes. No furniture, measured opening or utility point moves; no automatic redesign. Canonical checks are not site or structural approval. Nothing applied until confirmed.','يتغير قياس واحد للغرفة فقط. لا ينتقل الأثاث أو الفتحات المقاسة أو نقاط الخدمات؛ لا إعادة تصميم تلقائية. فحوصات النموذج ليست اعتماداً موقعياً أو إنشائياً. لن يُطبق شيء قبل التأكيد.'):r.moveDelta?t('Exact plan move without snapping or rounding; all other model settings unchanged. Right/east = +X; south = +Z. Site clearances and mounting still require verification. Nothing applied until confirmed.','حركة دقيقة في المخطط دون التقاط أو تقريب؛ تبقى بقية إعدادات النموذج كما هي. اليمين/الشرق = +X، والجنوب = +Z. يلزم التحقق من الخلوص والتثبيت في الموقع. لن يُطبق شيء قبل التأكيد.'):r.rotationDelta!==undefined?t('Exact modeled center preserved. +90° is left, −90° right when viewed from above; all other settings unchanged. Site clearances and mounting still require verification. Nothing applied until confirmed.','يبقى مركز النموذج الدقيق ثابتاً. +٩٠ درجة يساراً و−٩٠ درجة يميناً من الأعلى؛ تبقى بقية الإعدادات كما هي. يلزم التحقق من الخلوص والتثبيت في الموقع. لن يُطبق شيء قبل التأكيد.'):r.dimension?t('Only the selected model dimension changes. Canonical geometry checked; actual fit and site clearances require verification. Nothing is applied until you confirm. Not an ELKA quotation.','يتغير قياس القطعة المحددة فقط. تم التحقق من هندسة النموذج، ويلزم التحقق من الملاءمة والخلوص في الموقع. لن يُطبق شيء قبل التأكيد. ليس عرض سعر معتمداً من إلكا.'):t('Only this model finish changes. Nothing is applied until you confirm. Not an ELKA quotation.','يتغير تشطيب هذه القطعة فقط. لن يُطبق شيء قبل التأكيد. ليس عرض سعر معتمداً من إلكا.'))+(r.dimension==='y'?t(' This is the lower edge measured from the room floor, not cabinet height. Real mounting and anchor suitability require qualified site verification.',' هذا ارتفاع الحافة السفلية عن أرض الغرفة، وليس ارتفاع الخزانة. يلزم تحقق موقعي مختص من التثبيت والمراسي الفعلية.'):'')+(incomplete?t(' Unquoted costs remain; full budget fit cannot be confirmed.',' توجد تكاليف غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'');
      if(p?.type==='platform-bed')localReviewNote.textContent+=' '+unquotedPlatformBedNote({pieces:[p],room:r.candidate.room},lang());
      if(r.storageChange&&p?.type==='room-divider')localReviewNote.textContent+=' '+unquotedRoomDividerNote({pieces:[p],room:r.candidate.room},lang());
      if(r.worktopChange&&p?.type==='blind-corner-base')localReviewNote.textContent+=' '+unquotedBlindCornerNote({pieces:[p],room:r.candidate.room},lang());
      if((r.roomDimension||r.moveDelta||r.rotationDelta!==undefined)&&typeof globalThis.document?.createElementNS==='function'){
        const plan=projectPlanMini(r.candidate,lang());plan.removeAttribute('id');plan.setAttribute('aria-label',r.roomDimension==='h'?t('Measured floor plan unchanged; only room height changes','المخطط الأرضي المقاس دون تغيير؛ يتغير ارتفاع الغرفة فقط'):r.roomDimension?t('Proposed room outline and original floor outline; furniture unchanged','محيط الغرفة المقترح والمحيط الأصلي؛ الأثاث دون تغيير'):r.moveDelta?t('Actual original and proposed moved footprints','المساحة الأصلية والمساحة المقترحة بعد الحركة'):t('Actual proposed rotated footprint, original footprint and unchanged center','المساحة المقترحة الفعلية بعد الدوران والمساحة الأصلية والمركز الثابت'));
        for(const g of plan.querySelectorAll('[data-project-piece]'))if(g.dataset.projectPiece===r.selectedId)g.classList.add('centered-rotation-highlight');
        const svg=(tag,attrs)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,String(v)));return node;};
        if(r.roomDimension){const W=Math.max(r.oldBounds.w,r.candidate.room.w),D=Math.max(r.oldBounds.d,r.candidate.room.d),pad=Math.max(W,D)*.06;plan.setAttribute('viewBox',[-pad,-pad,W+2*pad,D+2*pad].join(' '));}
        if(r.roomDimension!=='h')plan.append(svg('rect',{x:r.oldBounds.x,y:r.oldBounds.z,width:r.oldBounds.w,height:r.oldBounds.d,class:'centered-rotation-old'}));if(r.center)plan.append(svg('circle',{cx:r.center.x,cy:r.center.z,r:28,class:'centered-rotation-center'}));localReviewVisual.append(plan);localReviewVisual.hidden=false;
      }
      localApply.textContent=r.storageChange?t('Apply local storage','طبّق التخزين المحلي'):r.worktopChange?t('Apply local worktop','طبّق سطح العمل المحلي'):r.roomDimension?t('Apply local room dimension','طبّق قياس الغرفة المحلي'):r.moveDelta?t('Apply local move','طبّق الحركة المحلية'):r.rotationDelta!==undefined?t('Apply local rotation','طبّق الدوران المحلي'):r.dimension?t('Apply local dimension','طبّق القياس المحلي'):t('Apply local finish','طبّق التشطيب المحلي');localDiscard.textContent=t('Discard local review','تجاهل المراجعة المحلية');localApply.disabled=localDiscard.disabled=localBusy;
    }
    optionsPanel.hidden=!portfolio;optionList.replaceChildren();
    if(portfolio){
      optionsHeading.textContent=t('Compare three measured design proposals','قارن ثلاثة مقترحات تصميم مقاسة');
      optionsHint.textContent=isTest()?t('Scripted test fixture: distinct measured layouts with local provisional pricing. No live AI.','محاكاة اختبارية: توزيعات مختلفة بالقياسات والأسعار المحلية التقديرية. لا يوجد اتصال بنموذج حي.'):t('AI-selected distinct layouts with local provisional pricing. Select one to preview. Nothing changes until you approve.','توزيعات مختلفة اختارها النموذج بأسعار تقديرية محلية. اختر خياراً للمعاينة. لا يتغير شيء قبل الموافقة.');
      portfolio.forEach((option,i)=>{
        const btn=el('button','designer-option');btn.type='button';btn.disabled=busy();btn.setAttribute('aria-pressed',String(i===portfolioIndex));
        const title=el('strong','designer-option-title'),summary=el('p','designer-option-quote'),explain=el('p','designer-option-intent');
        title.textContent=(i===0?t('Recommended • ','موصى به • '):'')+t('Option ','الخيار ')+(i+1);
        const price=new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO',{style:'currency',currency:'JOD'}).format(option.review.estimate.total);
        summary.textContent=t('Illustrative subtotal: ','المجموع التقديري: ')+price+' · '+option.review.project.pieces.length+t(' editable pieces',' قطعة قابلة للتعديل');
        explain.textContent=option.review.explanation;
        try{const plan=projectPlanMini(option.review.project,lang());plan.removeAttribute('id');btn.append(title,plan,summary,explain);}catch{btn.append(title,summary,explain);}
        btn.addEventListener('click',()=>selectPortfolio(i));optionList.append(btn);
      });
    }
    reviewPanel.hidden=!pending;
    if(pending){
      reviewTitle.textContent=t('Validated proposal — not applied','مقترح صالح — لم يُطبّق');
      layoutNote.hidden=!pending.envelope.layout;
      if(pending.envelope.layout)layoutNote.textContent=pending.source===SOURCE_TEST?t('Test-selected measured layout — not live AI. The room planner constructed the exact editable furniture model.','توزيع مقاس اختاره الاختبار — ليس ذكاءً اصطناعياً مباشراً. أنشأ مخطط الغرفة نموذج الأثاث الفعلي القابل للتعديل.'):t('Model-selected measured layout. The room planner constructed the exact editable furniture model; review all proposed replacements.','توزيع مقاس اختاره النموذج. أنشأ مخطط الغرفة نموذج الأثاث الفعلي القابل للتعديل؛ راجع جميع الاستبدالات المقترحة.');
      draftContext.textContent=contextText(pending.requestProject,pending.context);draftContext.hidden=!draftContext.textContent;
      explanation.textContent=pending.review.explanation;
      const frontNote=unquotedSlidingFrontNote(pending.review.project,lang()),unquoted=pending.review.estimate.unquotedFronts?.length||0,lightingNote=unquotedLightingNote(pending.review.project,lang()),unquotedLighting=pending.review.estimate.unquotedLighting?.length||0,profileNote=unquotedTableProfileNote(pending.review.project,lang()),unquotedProfile=pending.review.estimate.unquotedTableProfiles?.length||0,handNote=unquotedSectionalHandNote(pending.review.project,lang()),unquotedHand=pending.review.estimate.unquotedSectionalHands?.length||0,upholsteryNote=unquotedUpholsteryProfileNote(pending.review.project,lang()),unquotedUpholstery=pending.review.estimate.unquotedUpholsteryProfiles?.length||0,glazingNote=unquotedGlazingProfileNote(pending.review.project,lang()),unquotedGlazing=pending.review.estimate.unquotedGlazingProfiles?.length||0,shelfNote=unquotedShelfPositionNote(pending.review.project,lang()),unquotedShelves=pending.review.estimate.unquotedShelfPositions?.length||0,hingeNote=unquotedDoorHingeNote(pending.review.project,lang()),unquotedHinges=pending.review.estimate.unquotedDoorHinges?.length||0,handleSystemNote=unquotedHandleSystemNote(pending.review.project,lang()),unquotedHandles=pending.review.estimate.unquotedHandleSystems?.length||0,railPositionNote=unquotedRailPositionNote(pending.review.project,lang()),unquotedRails=pending.review.estimate.unquotedRailPositions?.length||0,shelfThicknessNote=unquotedShelfThicknessNote(pending.review.project,lang()),unquotedThicknesses=pending.review.estimate.unquotedShelfThicknesses?.length||0,drawerOpeningNote=unquotedDrawerOpeningNote(pending.review.project,lang()),unquotedDrawerOpenings=pending.review.estimate.unquotedDrawerOpeningHeights?.length||0,partitionNote=unquotedPartitionNote(pending.review.project,lang()),unquotedPartitions=pending.review.estimate.unquotedPartitions?.length||0,backNote=unquotedBackThicknessNote(pending.review.project,lang()),unquotedBacks=pending.review.estimate.unquotedBackThicknesses?.length||0,plinthNote=unquotedPlinthNote(pending.review.project,lang()),unquotedPlinths=pending.review.estimate.unquotedPlinths?.length||0,furnishing=unquotedFurnishingNote(pending.review.project,lang());
      const incomplete=!!frontNote||unquoted>0||!!lightingNote||unquotedLighting>0||!!profileNote||unquotedProfile>0||!!handNote||unquotedHand>0||!!upholsteryNote||unquotedUpholstery>0||!!glazingNote||unquotedGlazing>0||!!shelfNote||unquotedShelves>0||!!hingeNote||unquotedHinges>0||!!handleSystemNote||unquotedHandles>0||!!railPositionNote||unquotedRails>0||!!shelfThicknessNote||unquotedThicknesses>0||!!drawerOpeningNote||unquotedDrawerOpenings>0||!!partitionNote||unquotedPartitions>0||!!backNote||unquotedBacks>0||!!plinthNote||unquotedPlinths>0||!!furnishing||!!pending.review.estimate.excludedItems?.length;
      price.textContent=(incomplete?t('Illustrative priced subtotal from proposed editable model: ','المجموع الجزئي الإرشادي للعناصر المسعّرة من النموذج المقترح القابل للتعديل: '):t('Illustrative estimate calculated from proposed editable model: ','تقدير إرشادي محسوب من النموذج المقترح القابل للتعديل: '))+money(pending.review.estimate.total);
      editCount.textContent=t('Validated operations: ','عدد العمليات التي تم التحقق منها: ')+new Intl.NumberFormat(ar(lang())?'ar-JO':'en-JO').format(pending.review.editCount);
      const excluded=pending.review.estimate.excludedItems?.length||0;
      const target=pending.context.budgetJOD;budgetNote.hidden=target==null;
      if(target!=null){const difference=pending.review.estimate.total-target;budgetNote.textContent=(difference>0?t('Priced scope over target by ','تتجاوز العناصر المسعّرة الميزانية بمقدار ')+money(difference):(incomplete||excluded?t('Priced subtotal does not exceed the target; full budget fit cannot be confirmed.','المجموع الجزئي المسعّر لا يتجاوز الميزانية المستهدفة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):t('Priced scope is within the target.','العناصر المسعّرة ضمن الميزانية المستهدفة.')))+(excluded?t(' Appliance or other supply exclusions still require a quote.',' لا تزال الأجهزة أو العناصر المستثناة بحاجة إلى تسعير.'):t(' This is not an ELKA quotation.',' هذا ليس عرض سعر معتمداً من إلكا.'));}
      reviewNote.textContent=t('Not a final quotation or factory approval. Nothing changes until you apply.','ليس عرض سعر نهائياً أو اعتماداً مصنعياً. لن يتغيّر شيء حتى التطبيق.')+(excluded?t(' Unpriced/excluded items: ',' عناصر غير مسعّرة أو مستثناة: ')+excluded+'.':'')+(frontNote?' '+frontNote:unquoted?t(' Sliding-front supplier and factory prices are missing; full budget fit cannot be confirmed.',' أسعار الأبواب السحّابة من المورد والمصنع غير متوفرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'' )+(lightingNote?' '+lightingNote:unquotedLighting?t(' LED hardware and installation are not priced; full budget fit cannot be confirmed.',' معدات الإضاءة وتركيبها غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(profileNote?' '+profileNote:unquotedProfile?t(' Rounded tabletop fabrication is not priced; full budget fit cannot be confirmed.',' تشكيل زوايا سطح الطاولة غير مسعّر؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(handNote?' '+handNote:unquotedHand?t(' Right-hand sectional configuration is not priced; full budget fit cannot be confirmed.','تكوين الكنبة الركنية بالجهة اليمنى غير مسعّر؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(upholsteryNote?' '+upholsteryNote:unquotedUpholstery?t(' Selected upholstery is not priced; full budget fit cannot be confirmed.','قماش التنجيد المختار غير مسعّر؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(glazingNote?' '+glazingNote:unquotedGlazing?t(' Selected glazing is not priced; full budget fit cannot be confirmed.','الزجاج المختار غير مسعّر؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(shelfNote?' '+shelfNote:unquotedShelves?t(' Custom shelf drilling, attachments and supports are unpriced; full budget fit cannot be confirmed.',' أعمال التخريم والتثبيت ودعامات الرفوف المخصصة غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(hingeNote?' '+hingeNote:unquotedHinges?t(' Custom hinge hardware, drilling and fitting are unpriced; full budget fit cannot be confirmed.',' المفصلات والتخريم والتركيب الخاص غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(handleSystemNote?' '+handleSystemNote:unquotedHandles?t(' Push-to-open hardware, drilling and installation are unpriced; full budget fit cannot be confirmed.',' آليات الفتح بالضغط والتخريم والتركيب الخاص غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(railPositionNote?' '+railPositionNote:unquotedRails?t(' Custom rail hardware, supports, drilling and fitting are unpriced; full budget fit cannot be confirmed.',' ملحقات قضيب التعليق والدعامات والتخريم والتثبيت الخاص غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(shelfThicknessNote?' '+shelfThicknessNote:unquotedThicknesses?t(' Custom shelf materials, edging, machining and supports are unpriced; full budget fit cannot be confirmed.',' مواد الرفوف المخصصة وتلبيس الحواف والتشغيل والدعامات غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(drawerOpeningNote?' '+drawerOpeningNote:unquotedDrawerOpenings?t(' Custom drawer runners, machining and supports are unpriced; full budget fit cannot be confirmed.',' سكك الأدراج والتشغيل والدعامات الخاصة غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(partitionNote?' '+partitionNote:unquotedPartitions?t(' Custom divider panels, edging, machining and supports are unpriced; full budget fit cannot be confirmed.',' الفاصل المخصص والألواح والتلبيس والتشغيل والدعامات غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(backNote?' '+backNote:unquotedBacks?t(' Custom back board, joinery and supports are unpriced; full budget fit cannot be confirmed.',' لوح الظهر المخصص والوصلات والدعامات غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(plinthNote?' '+plinthNote:unquotedPlinths?t(' Custom plinth board, fitting and supports are unpriced; full budget fit cannot be confirmed.',' ألواح القاعدة المخصصة والتثبيت والدعامات غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.'):'')+(pending.review.project.pieces.some(p=>p.type==='wall-cladding')?' '+unquotedCladdingNote(pending.review.project,lang()):'')+(pending.review.project.pieces.some(p=>p.type==='floating-media')?' '+unquotedFloatingMediaNote(pending.review.project,lang()):'')+(pending.review.project.pieces.some(p=>p.type==='dressing-island')?' '+unquotedDressingIslandNote(pending.review.project,lang()):'')+(pending.review.project.pieces.some(p=>p.type==='shoe-storage')?' '+unquotedShoeStorageNote(pending.review.project,lang()):'')+(pending.review.project.pieces.some(p=>p.type==='blind-corner-base')?' '+unquotedBlindCornerNote(pending.review.project,lang()):'')+(pending.review.project.pieces.some(p=>p.type==='room-divider')?' '+unquotedRoomDividerNote(pending.review.project,lang()):'')+(pending.review.project.pieces.some(p=>p.type==='platform-bed')?' '+unquotedPlatformBedNote(pending.review.project,lang()):'')+(furnishing?' '+furnishing:'');
      if(pending.review.project.room?.columns?.length)reviewNote.textContent+=' '+t('Measured columns remain unchanged as fixed site obstacles, not priced furniture.','تبقى الأعمدة المقاسة دون تغيير كعوائق ثابتة في الموقع وليست أثاثاً مسعّراً.');
      previewImage.alt=t('Actual proposed editable 3D model preview, not a photograph','معاينة ثلاثية الأبعاد للنموذج المقترح القابل للتعديل، وليست صورة حقيقية');
      preview.textContent=t('Preview proposed design','عاين التصميم المقترح');preview.hidden=typeof onPreview!=='function';preview.disabled=busy();
      apply.textContent=t('Apply reviewed changes','طبّق التعديلات بعد المراجعة');apply.disabled=busy()||!ready||typeof onApply!=='function'||revisionOf(projectOf(getProject))!==pending.review.baseRevision||!currentContextMatches(pending.context);
      discard.textContent=t('Discard proposal','تجاهل المقترح');discard.disabled=mode==='applying';
    }
  }
  function invalidate(){ticket++;controller?.abort();controller=null;}
  function clearProposal(){pending=null;portfolio=null;portfolioIndex=0;ready=false;previewImage.hidden=true;previewImage.removeAttribute('src');}
  function syncProject(){
    const p=projectOf(getProject),rev=revisionOf(p),wasRequesting=mode==='requesting';
    if(localFinishReview&&(rev!==localFinishReview.baseRevision||!localFinishReview.roomDimension&&selectedPiece()?.id!==localFinishReview.selectedId||contextKey(p)!==localFinishReview.context)){localFinishReview=null;notice='stale_context';}
    if(p?.id!==projectId){const first=projectId===null;projectId=p?.id||null;resetStyle();clearConversation();prompt.value='';remove.box.checked=false;room.box.checked=false;compare.box.checked=false;if(!first&&mode!=='applying'){invalidate();clearProposal();mode='idle';notice=wasRequesting?'stale_revision':'initial';if(wasRequesting)serverStatus=null;}}
    if(knownRevision!==null&&rev!==knownRevision&&mode!=='applying'){
      history=[];const hadClarification=!!clarification;clarification=null;advisoryContext=null;
      const activeRequest=mode==='requesting';
      if(activeRequest||pending||mode==='rendering'||hadClarification){invalidate();clearProposal();mode='idle';notice='stale_revision';if(activeRequest)serverStatus=null;}
    }
    const key=contextKey(p);
    if(knownContext!==null&&key!==knownContext&&mode!=='applying'){
      const hadClarification=!!clarification;clarification=null;advisoryContext=null;
      if(mode==='requesting'||pending||mode==='rendering'||hadClarification){
        const activeRequest=mode==='requesting';invalidate();clearProposal();mode='idle';notice='stale_context';if(activeRequest)serverStatus=null;
      }
    }
    knownRevision=rev;knownContext=key;paint();
  }
  async function refreshStatus(){
    if(!configured||disposed||busy()||pending||localFinishReview)return false;
    const n=++ticket;controller=new AbortController();mode='checking';notice='checking';serverStatus=null;paint();
    try{
      const result=await service.status({signal:controller.signal});if(disposed||n!==ticket)return false;
      if(!authorizedDesignerStatus(result,{testOnly})){clarification=null;notice=result?.adultAuthenticated===true&&result?.enabled!==true?'not_configured':result?.adultAuthenticated===true&&!result?.consented?'consent_required':'auth_required';mode='idle';paint();return false;}
      serverStatus={...result};mode='idle';notice=serverStatus.remaining>0?(clarification?'clarification':'ready'):'quota';paint();return true;
    }catch(error){if(disposed||n!==ticket)return false;mode='idle';notice=errorCode(error);paint();return false;}
    finally{if(n===ticket)controller=null;}
  }
  async function prepareImage(n){
    if(typeof renderPreview!=='function'){notice='preview_required';mode='idle';paint();return true;}
    mode='rendering';notice='rendering';paint();
    try{
      const result=await renderPreview(copy(pending.review.project),{width:720,height:480,view:'room',perspective:true});
      if(disposed||n!==ticket||!pending)return false;
      const data=typeof result==='string'?result:result?.dataURL;if(!safeImage(data))throw Error('invalid local preview');
      previewImage.src=data;if(typeof previewImage.decode==='function')await previewImage.decode();
      if(disposed||n!==ticket||!pending)return false;
      previewImage.hidden=false;ready=true;mode='idle';notice='preview_ready';paint();return true;
    }catch{if(disposed||n!==ticket||!pending)return false;previewImage.hidden=true;previewImage.removeAttribute('src');mode='idle';notice='preview_failed';paint();return false;}
  }
  async function submit(event){
    event?.preventDefault?.();const finishContext=(finishIntent()||dimensionIntent()||rotationIntent()!==null||moveIntent()||roomDimensionIntent()||worktopIntent()||storageIntent())?JSON.stringify([knownRevision,knownContext]):null;const answerContext=clarification?JSON.stringify([knownRevision,knownContext,clarification]):null;dictation?.stop();syncProject();
    if(finishContext!==null&&finishContext!==JSON.stringify([knownRevision,knownContext])||answerContext!==null&&answerContext!==JSON.stringify([knownRevision,knownContext,clarification])){notice='stale_context';paint();return false;}
    if(invalidStorage()){notice='local_storage_unavailable';paint();return false;}
    const storage=storageIntent();
    if(storage){
      if(!finishAvailable())return false;
      try{const p=projectOf(getProject);localFinishReview={...prepareLocalStorage(p,selectedPiece().id,storage),context:contextKey(p)};replyReader?.stop();prompt.value='';notice='local_storage_review';paint();return true;}
      catch{notice='local_storage_unavailable';paint();return false;}
    }
    if(invalidWorktop()){notice='local_worktop_unavailable';paint();return false;}
    const worktop=worktopIntent();
    if(worktop){
      if(!finishAvailable())return false;
      try{const p=projectOf(getProject);localFinishReview={...prepareLocalWorktop(p,selectedPiece().id,worktop),context:contextKey(p)};replyReader?.stop();prompt.value='';notice='local_worktop_review';paint();return true;}
      catch{notice='local_worktop_unavailable';paint();return false;}
    }
    if(invalidRoomDimension()){notice='local_room_unavailable';paint();return false;}
    const roomDimension=roomDimensionIntent();
    if(roomDimension){
      if(!localReady())return false;
      try{const p=projectOf(getProject);localFinishReview={...prepareLocalRoomDimension(p,roomDimension),context:contextKey(p)};replyReader?.stop();prompt.value='';notice='local_room_review';paint();return true;}
      catch{notice='local_room_unavailable';paint();return false;}
    }
    if(invalidMove()){notice='local_move_unavailable';paint();return false;}
    const move=moveIntent();
    if(move){
      if(!finishAvailable())return false;
      try{const p=projectOf(getProject);localFinishReview={...prepareLocalMove(p,selectedPiece().id,move),context:contextKey(p)};replyReader?.stop();prompt.value='';notice='local_move_review';paint();return true;}
      catch{notice='local_move_unavailable';paint();return false;}
    }
    if(invalidRotation()){notice='local_rotation_unavailable';paint();return false;}
    const rotation=rotationIntent();
    if(rotation!==null){
      if(!finishAvailable())return false;
      try{const p=projectOf(getProject);localFinishReview={...prepareLocalRotation(p,selectedPiece().id,rotation),context:contextKey(p)};replyReader?.stop();prompt.value='';notice='local_rotation_review';paint();return true;}
      catch(e){notice=e.message==='FRACTIONAL_CENTER'?'local_rotation_fractional':'local_rotation_unavailable';paint();return false;}
    }
    if(invalidDimension()){notice='local_dimension_unavailable';paint();return false;}
    const dimension=dimensionIntent();
    if(dimension){
      if(!finishAvailable())return false;
      try{const p=projectOf(getProject);localFinishReview={...prepareLocalDimension(p,selectedPiece().id,dimension),context:contextKey(p)};replyReader?.stop();prompt.value='';notice='local_dimension_review';paint();return true;}
      catch{notice='local_dimension_unavailable';paint();return false;}
    }
    const finish=finishIntent();
    if(finish){
      if(!finishAvailable())return false;
      try{const p=projectOf(getProject);localFinishReview={...prepareLocalFinish(p,selectedPiece().id,finish),context:contextKey(p)};replyReader?.stop();prompt.value='';notice='local_finish_review';paint();return true;}
      catch{notice='local_finish_unavailable';paint();return false;}
    }
    const command=localIntent();
    if(command&&!localAvailable(command))return false;
    if(command&&command!=='undo'&&command!=='redo'){
      localBusy=true;localNotice='';replyReader?.stop();paint();let done=false;
      try{done=await onNavigateLocal(command)===true;}catch{}finally{localBusy=false;}
      if(!disposed){if(done){prompt.value='';notice='local_navigation';}else notice='local_command_unavailable';paint();}return done;
    }
    if(command&&localAvailable(command)){
      const beforeProject=projectOf(getProject),prior=revisionOf(beforeProject);let changed=false;
      try{changed=onHistory?.(command)===true&&projectOf(getProject)?.id===beforeProject?.id&&revisionOf(projectOf(getProject))!==prior;}catch{}
      prompt.value='';remove.box.checked=false;room.box.checked=false;compare.box.checked=false;
      if(changed){history=[];clarification=null;advisoryContext=null;}notice=changed?(command==='undo'?'undone':'redone'):'history_unavailable';knownRevision=revisionOf(projectOf(getProject));paint();return changed;
    }
    if(!requestable())return false;
    proposalFailure=null;const text=String(prompt.value||'').trim();if(!text||text.length>800){notice='invalid_request';paint();return false;}
    const p=projectOf(getProject),rev=revisionOf(p);if(!rev){notice='no_project';paint();return false;}
    const context=snapshotDesignContext(p,getActiveDesignContext),previousClarification=clarification?copy(clarification):null;
    const expectedSource=serverStatus.source,n=++ticket,scopeRequest={allowRoomChange:room.box.checked===true,allowRemove:remove.box.checked===true,...(compare.box.checked&&!compare.box.disabled?{compareLayouts:true}:{})};let quotaKnown=false;remove.box.checked=false;room.box.checked=false;compare.box.checked=false;controller=new AbortController();mode='requesting';notice='requesting';replyReader?.interrupt();addMessage('user',text);prompt.value='';paint();
    try{
      const result=await service.proposal({project:copy(p),baseRevision:rev,prompt:text,priorRequests:history.slice(-4),scope:scopeRequest,demoOnly:true,...(Object.keys(context).length?{designContext:context}:{}),...(previousClarification?{clarificationContext:previousClarification}:advisoryContext?{advisoryContext:copy(advisoryContext)}:{})},{signal:controller.signal});
      if(disposed||n!==ticket)return false;
      if(!result||result.source!==expectedSource||result.model!==serverStatus.model||!validQuota(result.remaining)||result.remaining>serverStatus.remaining){serverStatus=null;throw Object.assign(Error(),{code:'invalid_response'});}
      serverStatus={...serverStatus,remaining:result.remaining,resetAt:result.resetAt??serverStatus.resetAt};quotaKnown=true;
      const current=projectOf(getProject);
      if(revisionOf(current)!==rev)throw Object.assign(Error(),{code:'stale_revision'});
      if(!currentContextMatches(context))throw Object.assign(Error(),{code:'stale_context'});
      if(Object.hasOwn(result,'advisory')){const answer=result.advisory?.answer;if(!result.advisory||Object.keys(result.advisory).length!==1||['proposal','review','clarification','alternatives'].some(k=>Object.hasOwn(result,k))||validateAdvisory(answer)!==answer)throw Object.assign(Error(),{code:'invalid_response'});clarification=null;advisoryContext={request:text.slice(0,800),answer};addMessage('advisory',answer,result.source);mode='idle';notice='advisory';paint();return true;}
      if(Object.hasOwn(result,'clarification')){
        const question=result.clarification?.question;
        if(!result.clarification||typeof result.clarification!=='object'||Array.isArray(result.clarification)||Object.keys(result.clarification).length!==1||Object.hasOwn(result,'proposal')||Object.hasOwn(result,'review')||Object.hasOwn(result,'alternatives')||
          validateClarification(question)!==question)throw Object.assign(Error(),{code:'invalid_response'});
        advisoryContext=null;clarification={request:text,question};addMessage('question',question,result.source);
        mode='idle';notice='clarification';paint();return true;
      }
      if(Object.hasOwn(result,'alternatives')){
        if(scopeRequest.compareLayouts!==true||Object.hasOwn(result,'proposal')||Object.hasOwn(result,'review')||!Array.isArray(result.alternatives)||result.alternatives.length!==3)throw Object.assign(Error(),{code:'invalid_response'});
        const layouts=layoutCandidates(current),seen=new Set(),spatial=new Set(),choices=[];
        for(const row of result.alternatives){
          if(!row||Object.keys(row).sort().join(',')!=='proposal,review'||!row.proposal?.layout||!row.review?.project||!Array.isArray(row.proposal.edits)||row.proposal.edits.length-row.proposal.layout.prefixCount>4||row.proposal.edits.some(e=>e.op==='room'||e.op==='remove'&&!scopeRequest.allowRemove))throw Object.assign(Error(),{code:'invalid_response'});
          const layout=layouts.find(l=>l.id===row.proposal.layout.candidate);
          if(!layout||seen.has(layout.topology))throw Object.assign(Error(),{code:'invalid_response'});seen.add(layout.topology);
          const review=validateProposal(current,row.proposal);
          const geometry=JSON.stringify(review.project.pieces.map(piece=>JSON.stringify([piece.type,piece.w,piece.d,piece.h,piece.x,piece.z,piece.y??0,piece.rotation])).sort());
          if(spatial.has(geometry)||revisionOf(row.review.project)!==revisionOf(review.project))throw Object.assign(Error(),{code:'invalid_response'});spatial.add(geometry);
          choices.push({envelope:copy(row.proposal),review,source:result.source,requests:previousClarification?[previousClarification.request,text]:[text],context,requestProject:copy(p)});
        }
        clarification=null;advisoryContext=null;portfolio=choices;portfolioIndex=0;pending=choices[0];
        if(typeof onPrepare==='function'){
          const prepared=await onPrepare(copy(pending.envelope));
          if(disposed||n!==ticket)return false;
          if(!prepared||revisionOf(prepared.project)!==revisionOf(pending.review.project)||prepared.baseRevision!==pending.review.baseRevision||revisionOf(projectOf(getProject))!==rev||!currentContextMatches(context))throw Object.assign(Error(),{code:'invalid_response'});
        }
        addMessage('assistant',pending.review.explanation,result.source);
        if(result.explanationTrimmed===true)addMessage('note',t('Part of the model’s explanation was left out. Review each measured option.','حُذف جزء من شرح النموذج. راجع كل خيار مقاس.'),'local');
        mode='idle';notice='reviewed';paint();return await prepareImage(n);
      }
      if(scopeRequest.compareLayouts===true)throw Object.assign(Error(),{code:'invalid_response'});
      // Never trust a remote calculated review. The authoritative local model checks every edit.
      if(result.proposal?.layout&&current.pieces.length>0&&!scopeRequest.allowRemove)throw Object.assign(Error(),{code:'invalid_response'});
      if(!Array.isArray(result.proposal?.edits)||result.proposal.edits.some(edit=>edit?.op==='room'&&!scopeRequest.allowRoomChange||edit?.op==='remove'&&!scopeRequest.allowRemove))throw Object.assign(Error(),{code:'invalid_response'});
      const review=validateProposal(current,result.proposal);
      if(typeof onPrepare==='function'){
        const prepared=await onPrepare(copy(result.proposal));
        if(disposed||n!==ticket)return false;
        if(!prepared||revisionOf(prepared.project)!==revisionOf(review.project)||prepared.baseRevision!==review.baseRevision)throw Object.assign(Error(),{code:'invalid_response'});
        if(revisionOf(projectOf(getProject))!==rev)throw Object.assign(Error(),{code:'stale_revision'});
        if(!currentContextMatches(context))throw Object.assign(Error(),{code:'stale_context'});
      }
      if(result.review?.project&&revisionOf(result.review.project)!==revisionOf(review.project))throw Object.assign(Error(),{code:'invalid_response'});
      clarification=null;advisoryContext=null;pending={envelope:copy(result.proposal),review,source:result.source,requests:previousClarification?[previousClarification.request,text]:[text],context,requestProject:copy(p)};
      addMessage('assistant',review.explanation,result.source);
      if(result.explanationTrimmed===true)addMessage('note',t('Part of the model’s explanation was left out because it contained figures or claims ELKA does not display. Review the actual proposed edits below.','حُذف جزء من شرح النموذج لأنه تضمّن أرقاماً أو ادعاءات لا تعرضها إلكا. راجع التعديلات المقترحة الفعلية أدناه.'),'local');
      mode='idle';notice='reviewed';paint();
      return await prepareImage(n);
    }catch(error){if(disposed||n!==ticket)return false;clearProposal();mode='idle';notice=error?.code?errorCode(error):'invalid_response';if(notice==='invalid_response'||notice==='provider_unavailable'&&error?.diagnostic==='request_rejected'){proposalFailure={detail:safeProposalDetail(error?.detail),stage:safeProposalDiagnostic(error?.diagnostic)??(quotaKnown?'client_validation':null),requestId:typeof error?.requestId==='string'&&/^[a-f0-9-]{36}$/i.test(error.requestId)?error.requestId:null,remaining:validQuota(error?.remaining)?error.remaining:null};addMessage('error',statusText(),'local');}if(['stale_revision','stale_context','auth_required','consent_required'].includes(notice))clarification=null;if(!quotaKnown||!['invalid_request','stale_revision','stale_context','blocked','invalid_response'].includes(notice))serverStatus=null;paint();return false;}
    finally{if(n===ticket)controller=null;}
  }
  async function selectPortfolio(i){
    syncProject();if(!portfolio||busy()||!Number.isInteger(i)||i<0||i>=portfolio.length||i===portfolioIndex)return false;
    const n=++ticket,choice=portfolio[i];pending=choice;portfolioIndex=i;ready=false;previewImage.hidden=true;previewImage.removeAttribute('src');mode='rendering';notice='rendering';replyReader?.interrupt();paint();
    try{
      if(typeof onPrepare==='function'){
        const prepared=await onPrepare(copy(choice.envelope));
        if(disposed||n!==ticket||pending!==choice)return false;
        if(!prepared||revisionOf(prepared.project)!==revisionOf(choice.review.project)||prepared.baseRevision!==choice.review.baseRevision)throw Error('Invalid preparation');
      }
      if(revisionOf(projectOf(getProject))!==choice.review.baseRevision||!currentContextMatches(choice.context))throw Error('Stale comparison');
      mode='idle';return await prepareImage(n);
    }catch{if(!disposed&&n===ticket){clearProposal();mode='idle';notice='stale_revision';paint();}return false;}
  }
  function stopWaiting(){if(mode!=='requesting')return false;replyReader?.stop();invalidate();serverStatus=null;clarification=null;clearProposal();mode='idle';notice='stopped';paint();return true;}
  async function openPreview(){
    syncProject();if(!pending||busy()||typeof onPreview!=='function')return false;const n=ticket,snapshot=pending;
    mode='rendering';notice='rendering';paint();
    try{const ok=await onPreview(copy(snapshot.review.project),snapshot.source===SOURCE_TEST?(snapshot.envelope.layout?t('Test-selected layout • not applied','توزيع اختباري • لم يُطبّق'):t('Test proposal • not applied','مقترح اختبار • لم يُطبّق')):(snapshot.envelope.layout?t('Model-selected measured layout • not applied','توزيع مقاس اختاره النموذج • لم يُطبّق'):t('AI proposal • not applied','مقترح ذكاء اصطناعي • لم يُطبّق')),{aiDraft:true,source:snapshot.source});if(disposed||n!==ticket||pending!==snapshot)return false;if(ok===true){ready=true;mode='idle';notice='preview_ready';paint();return true;}}catch{}
    if(!disposed&&n===ticket){mode='idle';notice='preview_failed';paint();}return false;
  }
  async function applyReview(){
    syncProject();if(!pending||!ready||busy()||typeof onApply!=='function')return false;const snapshot=pending;
    let next;try{next=approveProposal(projectOf(getProject),snapshot.envelope,snapshot.review);}catch{clearProposal();notice='stale_revision';paint();return false;}
    mode='applying';notice='applying';paint();
    try{
      const outcome=await onApply(copy(snapshot.envelope),copy(snapshot.review));
      if(disposed)return false;
      const changed=outcome!==false&&revisionOf(projectOf(getProject))===revisionOf(next.project);
      mode='idle';clearProposal();knownRevision=revisionOf(projectOf(getProject));if(changed){history.push(...snapshot.requests);history=history.slice(-4);}else history=[];notice=changed?'applied':'apply_failed';
      paint();return changed;
    }catch{if(disposed)return false;mode='idle';clearProposal();notice='apply_failed';paint();return false;}
  }
  function discardReview(){if(!pending||mode==='applying')return false;replyReader?.stop();invalidate();clearProposal();mode='idle';notice='cancelled';paint();return true;}
  function cancelPendingRequest(){if(mode==='requesting')return stopWaiting();if(mode==='checking'){invalidate();serverStatus=null;mode='idle';notice='initial';paint();return true;}return false;}
  function discardClarification(){if(!clarification||busy())return false;replyReader?.stop();clarification=null;notice='clarification_cancelled';paint();return true;}
  localApply.addEventListener('click',()=>{
    if(disposed||localBusy||!localFinishReview)return false;
    const r=localFinishReview,p=projectOf(getProject),selected=selectedPiece();
    try{
      if(contextKey(p)!==r.context||!r.roomDimension&&selected?.id!==r.selectedId)throw Error('Stale selection');
      const candidate=r.storageChange?approveLocalStorage(p,selected.id,r):r.worktopChange?approveLocalWorktop(p,selected.id,r):r.roomDimension?approveLocalRoomDimension(p,r):r.moveDelta?approveLocalMove(p,selected.id,r):r.rotationDelta!==undefined?approveLocalRotation(p,selected.id,r):r.dimension?approveLocalDimension(p,selected.id,r):approveLocalFinish(p,selected.id,r),expected=projectRevision(candidate);
      localFinishReview=null;localBusy=true;
      const applied=(r.storageChange?onLocalStorage(copy(r)):r.worktopChange?onLocalWorktop(copy(r)):r.roomDimension?onLocalRoomDimension(copy(r)):r.moveDelta?onLocalMove(copy(r)):r.rotationDelta!==undefined?onLocalRotation(copy(r)):r.dimension?onLocalDimension(copy(r)):onLocalFinish(copy(r)))===true&&revisionOf(projectOf(getProject))===expected;
      localBusy=false;notice=r.storageChange?(applied?'local_storage_applied':'local_storage_unavailable'):r.worktopChange?(applied?'local_worktop_applied':'local_worktop_unavailable'):r.roomDimension?(applied?'local_room_applied':'local_room_unavailable'):r.moveDelta?(applied?'local_move_applied':'local_move_unavailable'):r.rotationDelta!==undefined?(applied?'local_rotation_applied':'local_rotation_unavailable'):r.dimension?(applied?'local_dimension_applied':'local_dimension_unavailable'):(applied?'local_finish_applied':'local_finish_unavailable');syncProject();return applied;
    }catch{localBusy=false;localFinishReview=null;notice='stale_context';paint();return false;}
  });
  localDiscard.addEventListener('click',()=>{if(localBusy||!localFinishReview)return;localFinishReview=null;notice='cancelled';paint();});
  function cancelPanel(){if(localFinishReview){localFinishReview=null;notice='cancelled';paint();return true;}const cancelled=cancelPendingRequest()||discardReview();if(cancelled){clarification=null;paint();return true;}return discardClarification();}
  openDesign.addEventListener('click',()=>{if(typeof onOpenDesign==='function'&&projectOf(getProject))onOpenDesign();});
  for(const route of routeButtons)route.button.addEventListener('click',async()=>{
    if(disposed||busy()||localBusy||localFinishReview||!revisionOf(projectOf(getProject))||route.button.disabled)return false;
    localBusy=true;localNotice='';paint();
    try{if(await onNavigateLocal(route.key)!==true)localNotice='unavailable';}
    catch{localNotice='unavailable';}
    finally{localBusy=false;if(!disposed)paint();}
    return !localNotice;
  });

  exampleButtons.forEach((button,i)=>button.addEventListener('click',()=>{if(!requestable()||clarification)return;const p=projectOf(getProject),c=snapshotDesignContext(p,getActiveDesignContext);prompt.value=examplePrompts(p,c)[i].prompt;paint();prompt.focus?.();}));
  refresh.addEventListener('click',refreshStatus);remove.box.addEventListener('change',paint);room.box.addEventListener('change',paint);compare.box.addEventListener('change',paint);prompt.addEventListener('input',paint);form.addEventListener('submit',submit);cancel.addEventListener('click',()=>mode==='requesting'?stopWaiting():discardClarification());preview.addEventListener('click',openPreview);apply.addEventListener('click',applyReview);discard.addEventListener('click',discardReview);
  rootEl.setDraftText=text=>{
    if(disposed||busy()||pending||localFinishReview||clarification||typeof text!=='string')return false;
    syncProject();if(busy()||pending||localFinishReview||clarification||!projectOf(getProject))return false;
    const draft=text.trim().slice(0,800);if(!draft)return false;
    prompt.value=draft;notice='draft_local';paint();return true;
  };
  rootEl.refreshProject=syncProject;rootEl.refresh=syncProject;rootEl.setLanguage=paint;rootEl.refreshStatus=refreshStatus;rootEl.cancelPendingRequest=cancelPendingRequest;rootEl.cancel=()=>{replyReader?.stop();dictation?.stop({clear:true});return cancelPanel();};rootEl.stopDictation=()=>{replyReader?.stop();dictation?.stop();};rootEl.stopReply=()=>replyReader?.stop();rootEl.refreshDictation=()=>{dictation?.update(dictationKey());replyReader?.update(JSON.stringify([knownRevision,knownContext]));};
  rootEl.dispose=()=>{if(disposed)return;disposed=true;resetStyle();replyReader?.dispose();dictation?.dispose();invalidate();clearProposal();clearConversation();};
  syncProject();return rootEl;
}
