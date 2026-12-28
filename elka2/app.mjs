import {mountRecordedLocalAI} from './recorded-local-ai.mjs';
import {recordedLocalAIData} from './recorded-local-ai-data.mjs';
import {mountDesignExamples} from './design-examples-ui.mjs';
import {mountKnowledgePreview} from './knowledge-preview.mjs';
import {mountWorkspaceLayout} from './workspace-layout.mjs';
import {platformBedPlan} from './model.mjs';
import {roomDividerPlan} from './model.mjs';
import {createCatalogueFavorites,catalogueScopeMatches} from './catalogue-favorites.mjs';
import {mountReferenceUnderlay} from './reference-underlay.mjs';
import {proposeGroupRotation} from './group-rotation.mjs';
import {proposeGroupCopy} from './group-copy.mjs';
import {proposeGroupEdgeAlignment} from './group-edge-alignment.mjs';
import {proposeCladdingTap,proposeQuickCladding} from './cladding-placement.mjs';
import {mountCenteredRotation} from './centered-rotation-ui.mjs';
import {proposeGroupDistribution} from './group-distribution.mjs';
import {mountMeasuredCopy} from './measured-copy-ui.mjs';
import {proposeBatchFinish} from './batch-finish.mjs';
import {placedPieceRecords,matchingPlacedPieces} from './piece-finder.mjs';
import {wallMountingDimensions} from './wall-mounting.mjs';
import {mountDrawingPackage} from './drawing-package-ui.mjs';
import {railHeightRangeMm,shelfThicknessFor,SHELF_THICKNESSES_MM,drawerOpeningHeightsFor,partitionPlan,partitionRangeMm,backThicknessFor,BACK_THICKNESSES_MM,plinthHeightFor,plinthPlan,PLINTH_HEIGHTS_MM} from './model.mjs';
import {mountRoomElevation} from './room-elevation-ui.mjs';
import {mountHandleSystemControls} from './handle-system-ui.mjs';
import {mountDoorHingeControls} from './door-hinge-ui.mjs';
import {mountComponentDrawing} from './component-drawing-ui.mjs';
import {roomOutline,roomNotchRect,roomWallRuns} from './room-footprint.mjs';
import {featureZone} from './room-features.mjs';
import {mountLibraryConfigurator,validateLibraryDraft,configuredPlacementPiece,libraryDraftSummary,libraryDraftPrice} from './library-configure.mjs';
import {shelfElevationsMm,doorHingeFor} from './model.mjs';
import {buildTechnicalPackage} from './technical-package.mjs';
import { CATALOG, newProject, applyEdit, validate, estimate, bounds, bom, interiorFor, worktopFor, tableProfilePlan, sectionalPlanFootprints, sectionalHandFor, upholsteryProfilePlan, glazingProfileFor, glazingProfilePlan, duplicateComponent, hasUnquotedOptions } from './model.mjs';
import { createRenderer } from './render.mjs';
import { renderDesignPreview as renderPreview } from './preview.mjs';
import { planOptions } from './planner.mjs';
import {mountNotchPlanning} from './notch-planner-ui.mjs';
import { mountBrief } from './brief.mjs';
import { mountShowroom } from './showroom.mjs';
import {mountCollectionsFurniture,mountCollectionsMaterials} from './collections-ui.mjs';
import {mountProjectsDashboard} from './projects-ui.mjs';
import {mountRevisionHistory} from './revision-history.mjs';
import {createRevisionCheckpointStore,sameCheckpointProject} from './revision-checkpoints.mjs';
import {mountCheckpointControls} from './revision-checkpoint-ui.mjs';
import {mountPresentation} from './presentation.mjs';
import { reviewProject } from './review.mjs';
import {mountInteriorControls} from './interior-ui.mjs';
import {cabinetInteriorSummary} from './interior-accessibility.mjs';
import {applyLocalizedAccessibility} from './accessibility.mjs';
import {mountRoomFeatures,drawRoomFeatures,mountRoomColumns,drawRoomColumns,mountRoomUtilities,drawRoomUtilities,mountRoomFootprint} from './room-ui.mjs';
import {mountWorktopControls} from './worktop-ui.mjs';
import {mountTableProfileControls} from './table-profile-ui.mjs';
import {mountSectionalHandControls} from './sectional-hand-ui.mjs';
import {mountUpholsteryProfileControls} from './upholstery-profile-ui.mjs';
import {mountGlazingProfileControls} from './glazing-profile-ui.mjs';
import {createLocalReader,designSpeechSummary,selectedFurnitureSpeechSummary,pieceDisplayLabel,unquotedFurnishingNote,unquotedTableProfileNote,unquotedSectionalHandNote,unquotedUpholsteryProfileNote,unquotedGlazingProfileNote,entrywayClearanceNote} from './voice.mjs';
import {catalogMatches,catalogCardContent,catalogSizeMatches,parseCatalogSizeLimits} from './catalog-ui.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import {mountOperationControls,mountViewControls,mountBatchOperationControls,mountFrontPickControls} from './operation-ui.mjs';
import {planBatchCabinetOperations} from './batch-operation.mjs';
import {resolveOperablePart,planPickedCabinetOperation} from './part-operation.mjs';
import {validateProposal,approveProposal,projectRevision} from './ai.mjs';
import {mountDesignerPanel,approveLocalFinish,approveLocalDimension,approveLocalRotation,approveLocalMove,approveLocalRoomDimension,approveLocalWorktop,approveLocalStorage} from './designer-panel.mjs';
import {createReviewDesignerService} from './designer-service.mjs';
import {createProjectShelf} from './project-shelf.mjs';
import {parseConceptPackage,independentConceptCopy,MAX_CONCEPT_BYTES} from './project-import.mjs';
import {proposePlanMove,proposeWallAlignment,proposePieceAlignment,proposeGroupMove} from './plan-movement.mjs';
import {PLAN_ZOOM_LEVELS,initialPlanCamera,planCameraViewBox,updatePlanCamera} from './plan-camera.mjs';
import {createFinishComparison} from './finish-comparison-ui.mjs';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clone=o=>JSON.parse(JSON.stringify(o));
const LANG='elka2.lang.v1';
let projectShelf,checkpointStore;try{projectShelf=createProjectShelf(localStorage);checkpointStore=createRevisionCheckpointStore(localStorage)}catch{projectShelf=createProjectShelf(null);checkpointStore=createRevisionCheckpointStore(null)}
let operations=Object.create(null),cameraMode='orbit',lightingMode='day',designerView=null,knowledgePreview=null,recordedAIExample=null;
let batchView=null,batchResult=null,batchCapabilitiesRef=null,batchCapabilities=null;
let frontPickView=null,frontPickEnabled=false,frontChoice=null,frontNotice=null;
let configureLibrary=false,configuredPlacement=null;
const catalogueFavorites=createCatalogueFavorites(CATALOG.map(c=>c.type));
let walkState={active:false,blocked:false,reason:null,pose:null};
let moveMode=false,planDrag=null,ignorePlanClickUntil=0,alignment=null;
let groupPicking=false;
let groupRotationPreview=null,groupCopyPreview=null,groupEdgePreview=null,groupDistributionPreview=null,groupFinishPreview=null,groupIds=new Set(),groupPreview=null,groupListRef=null,groupListLang=null;
// Pure transient 2D viewing state, never persisted in a project or history.
let planCamera=null,planCameraKey=null;
let collectionFurniture=null,collectionMaterials=null,collectionTab='furniture',projectsView=null;
let project=null, savedToken=null, budgetFieldKey=null, pendingAdd=null, selected=null, inspectId=null, history=[], future=[], mode='3d', lang='en', dirty=false, briefView=null, showroomView=null, presentationView=null, activeBudget=null;
const referenceUnderlay=mountReferenceUnderlay({panel:$('#plan-reference-controls'),plan:$('#plan'),getRoom:()=>project?.room,getLang:()=>lang});
try { lang=localStorage.getItem(LANG)==='ar'?'ar':'en'; } catch {}
const tr=(a,b)=>lang==='ar'?b:a;
const designExamplesView=mountDesignExamples({getProject:()=>project,getLanguage:()=>lang});$('#design-examples-mount').append(designExamplesView);
// Native browsers may suppress leave warnings (notably on mobile).
// Only protect meaningful unsaved working state; never autosave on departure.
function warnBeforeUnload(e){if(dirty){e.preventDefault();e.returnValue='';}}
function paintDirtyIndicator(){
 const badge=$('#studio-unsaved');if(!badge)return;
 badge.hidden=!dirty;
 badge.textContent=tr('Unsaved changes · Save to keep','تعديلات غير محفوظة · احفظ للاحتفاظ بها');
}
function setDirty(value){
 const next=!!value;
 if(next!==dirty){
  dirty=next;
  if(dirty)window.addEventListener('beforeunload',warnBeforeUnload);
  else window.removeEventListener('beforeunload',warnBeforeUnload);
 }
 paintDirtyIndicator();
}
const label=(entry)=>typeof entry?.label==='object'?entry.label[lang]||entry.label.en:lang==='ar'?(entry?.labelAr||entry?.ar||entry?.label||entry?.type):entry?.label||entry?.type;
const finishes={walnut:['Warm walnut','جوز دافئ','#75503b'],oak:['Natural oak','سنديان طبيعي','#bca177'],white:['Ivory','عاجي','#f3eee4'],sage:['Sage','أخضر هادئ','#6e8171'],charcoal:['Charcoal','فحمي','#38403b'],sand:['Sand','رملي','#d6bd9b']};
const money=n=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',minimumFractionDigits:0,maximumFractionDigits:2}).format(n);
const uid=()=>globalThis.crypto?.randomUUID?.()||'p-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
function status(en,ar,error=false){const e=!$('#projects-page').hidden?$('#projects-status'):!$('#collections-page').hidden?$('#collections-status'):$('#studio').hidden?($('#welcome-status')||$('#status')):$('#status');e.textContent=tr(en,ar);e.dataset.error=String(error);}
function translate(){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';for(const el of $$('[data-en][data-ar]'))el.textContent=el.dataset[lang];for(const el of $$('[data-alt-en][data-alt-ar]'))el.alt=el.dataset[lang==='ar'?'altAr':'altEn'];for(const el of $$('[data-placeholder-en][data-placeholder-ar]'))el.placeholder=el.dataset[lang==='en'?'placeholderEn':'placeholderAr'];try{localStorage.setItem(LANG,lang)}catch{};if($('#lang'))$('#lang').textContent=lang==='ar'?'English':'العربية';paintDirtyIndicator();applyLocalizedAccessibility({lang,project,selected,titleFor});}
const make=(tag,attrs={},text='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='class')e.className=v;else e.setAttribute(k,String(v))}if(text)e.textContent=text;return e};
const svg=(tag,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,String(v));return e};
const validBudget=n=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=1000000;
// Workspace panes are presentation only. They never create a model revision.
let workspaceTab='design',leftTab='chat',workspaceMode='designer',revisionHistoryView=null,checkpointView=null,checkpointContext=null;
const compactWorkspace=()=>globalThis.matchMedia?.('(max-width:1179px)').matches??false;
const workspaceLayout=mountWorkspaceLayout({studio:$('#studio'),controls:$('#workspace-layout-controls'),getTab:()=>workspaceTab,getLanguage:()=>lang,isCompact:compactWorkspace,onChange:nextLayout=>{
 if(!workspaceLayout.isPaneVisible('chat'))designerView?.stopDictation?.();
 if(!workspaceLayout.isPaneVisible('details')&&(readerState==='speaking'||readerState==='paused'))reader.stop();
 cancelPlanDrag();syncWorkspaceShell();syncGroupPickUI();designerView?.refreshDictation?.();
 if(project&&designVisible())requestAnimationFrame(()=>{if(project&&designVisible()){renderViews();if(nextLayout==='focus')$('#workspace-layout-controls').scrollIntoView({block:'start',behavior:'auto'});}});
}});

// Original V1 compact tool disclosure on all widths. Preserve the user's
// deliberate open/close state across rendering and device rotation.
const workspaceMore=$('#workspace-more-tools');
workspaceMore.addEventListener('keydown',e=>{if(e.key==='Escape'&&workspaceMore.open){e.preventDefault();workspaceMore.open=false;workspaceMore.querySelector('summary')?.focus();}});
function syncWorkspaceMore(){
 workspaceMore.querySelector('.workspace-more-actions').setAttribute('aria-label',tr('Project and drawing tools','أدوات المشروع والرسومات'));
}

const designVisible=()=>!$('#studio').hidden&&(!compactWorkspace()||workspaceTab==='design');
const workspaceNodes={chat:'#workspace-chat-content',brief:'#workspace-brief-content',history:'#workspace-history-content',library:'#workspace-library'};
function syncWorkspaceShell(){
 syncWorkspaceMore();workspaceLayout.refresh();
 const studio=$('#studio');studio.dataset.workspaceTab=workspaceTab;studio.dataset.leftTab=leftTab;studio.dataset.workspaceMode=workspaceMode;
 const local=(selector,en,ar)=>$(selector)?.setAttribute('aria-label',tr(en,ar));
 local('#workspace-tabs','Studio workspace','مساحة عمل الاستوديو');local('#workspace-left-tabs','Consultation sections','أقسام الاستشارة');
 for(const b of $$('#workspace-tabs [data-workspace-tab]')){const active=b.dataset.workspaceTab===workspaceTab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;}
 for(const b of $$('#workspace-left-tabs [data-left-tab]')){const active=b.dataset.leftTab===leftTab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;}
 for(const [key,selector] of Object.entries(workspaceNodes))$(selector).hidden=key!==leftTab;
 const libraryActive=String(leftTab==='library'&&workspaceLayout.isPaneVisible('chat'));$('#studio-library').setAttribute('aria-pressed',libraryActive);$('#workspace-quick-library').setAttribute('aria-pressed',libraryActive);
 const toggle=$('#studio-mode'),modeLabel=$('#studio-mode-label'),designer=workspaceMode==='designer';toggle.setAttribute('aria-pressed',String(designer));modeLabel.dataset.en=designer?'Designer mode':'Customer mode';modeLabel.dataset.ar=designer?'وضع المصمم':'وضع العميل';modeLabel.textContent=tr(modeLabel.dataset.en,modeLabel.dataset.ar);
 $('#workspace-edit-selected').disabled=!current();designerView?.refreshDictation?.();
}
function showWorkspace(tab,{left=null,scroll=false,focus=false}={}){
 if(!['chat','design','details'].includes(tab))return false;
 if(tab!=='design'&&compactWorkspace()){cancelPlanDrag();endFrontPick();endWalk();}
 if(compactWorkspace()&&workspaceTab==='details'&&tab!=='details')reader.stop();
 workspaceTab=tab;if(left&&Object.hasOwn(workspaceNodes,left))leftTab=left;workspaceLayout.reveal(tab);syncWorkspaceShell();syncGroupPickUI();if(leftTab==='history')refreshRevisionHistory(true);
 if(tab==='design'&&project&&!$('#studio').hidden)requestAnimationFrame(()=>{if(designVisible())renderViews()});
 const panel=$('#workspace-'+tab);
 if(scroll)panel?.scrollIntoView({block:'start',behavior:'auto'});
 if(focus)$('#workspace-tab-'+tab)?.focus({preventScroll:true});
 return true;
}
function resetWorkspace(){workspaceTab='design';leftTab='chat';workspaceLayout.reset();syncWorkspaceShell();}
function navigateLocalWorkspace(action){
 if(!project)return false;
 if(action==='library'){showWorkspace('chat',{left:'library',scroll:true});$('#workspace-left-library')?.focus({preventScroll:true});return true;}
 if(action==='plan'){mode='plan';showWorkspace('design',{scroll:true,focus:compactWorkspace()});renderViews();return true;}
 if(action==='design')return showWorkspace('design',{scroll:true,focus:compactWorkspace()});
 if(action==='estimate'){showWorkspace('details',{focus:compactWorkspace()});$('#estimate')?.scrollIntoView({block:'start',behavior:'auto'});return true;}
 if(action==='materials'){
  if(!current()){showWorkspace('design');$('#piece-select')?.scrollIntoView({block:'center',behavior:'auto'});$('#piece-select')?.focus({preventScroll:true});status('Select furniture in the room, then open Materials to view its actual finish choices.','اختر أثاثاً في الغرفة، ثم افتح الخامات لعرض خيارات تشطيبه الفعلية.');return false;}
  showWorkspace('details',{focus:compactWorkspace()});$('#select-panel .finish-palette')?.scrollIntoView({block:'start',behavior:'auto'});return !!$('#select-panel .finish-palette');
 }
 if(action==='compare'){
  const comparator=$('#finish-comparison');if(!comparator)return false;
  showWorkspace('details',{focus:compactWorkspace()});comparator.open=true;
  if(!validBudget(activeBudget)){$('#studio-budget-form')?.scrollIntoView({block:'start',behavior:'auto'});status('Set a budget target, then choose Compare cabinetry. No comparison has been calculated.','حدّد ميزانية مستهدفة، ثم اختر مقارنة الخزائن. لم تُحسب مقارنة بعد.');return false;}
  comparator.scrollIntoView({block:'start',behavior:'auto'});return true;
 }
 return false;
}
function checkpointProjectSaved(id){return projectShelf.list().some(r=>r.id===id);}
function refreshCheckpointUI(reload=false){
 if(!project||leftTab!=='history')return;
 if(!checkpointView){checkpointView=mountCheckpointControls({onSave:saveNamedCheckpoint,onRestore:restoreNamedCheckpoint,onRemove:removeNamedCheckpoint});$('#workspace-checkpoint-mount').replaceChildren(checkpointView);}
 if(reload||checkpointContext?.id!==project.id){
  let records=[],saved=false,storageError=null;
  try{saved=checkpointProjectSaved(project.id);records=checkpointStore.list(project.id);}catch(e){storageError=e?.code??'STORAGE_UNAVAILABLE';}
  checkpointContext={id:project.id,records,saved,storageError};
 }
 checkpointView.update({project,lang,saved:checkpointContext.saved,records:checkpointContext.records,storageError:checkpointContext.storageError});
}
function saveNamedCheckpoint(name){
 if(!project)return {ok:false,reason:'INVALID_PROJECT'};
 try{
  if(!checkpointProjectSaved(project.id))return {ok:false,reason:'UNSAVED_PROJECT'};
  const record=checkpointStore.save(project,name);refreshCheckpointUI(true);
  return {ok:true,reason:'SAVED',record};
 }catch(e){refreshCheckpointUI(true);return {ok:false,reason:e?.code??'STORAGE_UNAVAILABLE'};}
}
function restoreNamedCheckpoint(id){
 if(!project)return {ok:false,reason:'INVALID_PROJECT'};
 try{
  if(!checkpointProjectSaved(project.id))return {ok:false,reason:'UNSAVED_PROJECT'};
  const record=checkpointStore.load(project.id,id),next=record.project;
  if(sameCheckpointProject(project,next))return {ok:true,reason:'ALREADY_CURRENT'};
  if(!confirm(tr('Restore named checkpoint “'+record.name+'” as a new revision? Current budget is unchanged. Undo will return to the current model.','هل تريد استعادة المراجعة المسماة «'+record.name+'» كمراجعة جديدة؟ ستبقى الميزانية الحالية دون تغيير، ويمكنك التراجع للعودة إلى النموذج الحالي.')))return {ok:false,reason:'CANCELLED'};
  commit(next);
  if(!sameCheckpointProject(project,next))return {ok:false,reason:'RESTORE_FAILED'};
  status('Named checkpoint restored as a new revision. Current budget unchanged.','استُعيدت المراجعة المسماة كمراجعة جديدة. بقيت الميزانية الحالية دون تغيير.');
  return {ok:true,reason:'RESTORED'};
 }catch(e){refreshCheckpointUI(true);return {ok:false,reason:e?.code??'RESTORE_FAILED'};}
}
function removeNamedCheckpoint(observed){
 if(!project||observed?.project?.id!==project.id)return {ok:false,reason:'CHECKPOINT_CHANGED'};
 const id=project.id;
 try{
  const record=checkpointStore.load(id,observed.id);
  if(!sameCheckpointProject(record,observed))throw Object.assign(Error('Checkpoint changed'),{code:'CHECKPOINT_CHANGED'});
  if(!confirm(tr('Remove named checkpoint “'+record.name+'” from this device? This cannot be undone. Your current design, budget and Undo/Redo history are unchanged.','هل تريد إزالة المراجعة المسماة «'+record.name+'» من هذا الجهاز؟ لا يمكن التراجع عن إزالتها. لن يتغيّر التصميم الحالي أو الميزانية أو سجل التراجع والإعادة.')))return {ok:false,reason:'REMOVE_CANCELLED'};
  if(project?.id!==id)throw Object.assign(Error('Project changed'),{code:'CHECKPOINT_CHANGED'});
  checkpointStore.remove(id,record);refreshCheckpointUI(true);
  return {ok:true,reason:'REMOVED'};
 }catch(e){refreshCheckpointUI(true);return {ok:false,reason:e?.code==='NOT_FOUND'?'CHECKPOINT_CHANGED':e?.code==='STORAGE_WRITE_FAILED'?'REMOVE_WRITE_FAILED':e?.code??'STORAGE_UNAVAILABLE'};}
}
function refreshRevisionHistory(reloadCheckpoints=false){
 if(!project||leftTab!=='history')return;
 if(!revisionHistoryView){revisionHistoryView=mountRevisionHistory();$('#workspace-history-summary').replaceChildren(revisionHistoryView);}
 revisionHistoryView.update({project,history,future,lang});refreshCheckpointUI(reloadCheckpoints);
}
function refreshWorkspaceSummary(){
 if(!project)return;syncWorkspaceShell();designExamplesView.refresh();
 const summary=$('#workspace-brief-summary'),room=project.room,dl=make('dl',{class:'workspace-brief-data'});
 const rows=[[tr('Room','الغرفة'),tr(project.kind.replace(/-/g,' '),({kitchen:'مطبخ',wardrobe:'خزانة ملابس',bedroom:'غرفة نوم',living:'غرفة معيشة',dining:'غرفة سفرة',office:'مكتب',dressing:'غرفة ملابس',entryway:'مدخل',laundry:'غرفة غسيل',custom:'غرفة مخصصة',full:'غرفة'})[project.kind]||project.kind)],[tr('Measured dimensions','القياسات'),room.w+' × '+room.d+' × '+room.h+' '+tr('mm','مم')],[tr('Openings','الفتحات'),String(room.features?.length??0)],[tr('Fixed columns','الأعمدة الثابتة'),String(room.columns?.length??0)],[tr('Furniture','الأثاث'),String(project.pieces.length)],[tr('Budget target','الميزانية المستهدفة'),activeBudget?money(activeBudget):tr('Not set','غير محددة')]];
 for(const [label,value]of rows)dl.append(make('dt',{},label),make('dd',{},value));summary.replaceChildren(dl);
 refreshRevisionHistory();
 $('#workspace-history-undo').disabled=!history.length;$('#workspace-history-redo').disabled=!future.length;
}
function wireWorkspaceTabs(container,attribute,select){
 const buttons=$$(container+' ['+attribute+']');
 for(const button of buttons){button.addEventListener('click',()=>select(button.getAttribute(attribute)));button.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const i=buttons.indexOf(button),delta=(e.key==='ArrowRight'?1:-1)*(lang==='ar'?-1:1),next=e.key==='Home'?buttons[0]:e.key==='End'?buttons.at(-1):buttons[(i+delta+buttons.length)%buttons.length];select(next.getAttribute(attribute));next.focus();});}
}
wireWorkspaceTabs('#workspace-tabs','data-workspace-tab',tab=>showWorkspace(tab,{left:tab==='chat'?'chat':null}));
wireWorkspaceTabs('#workspace-left-tabs','data-left-tab',left=>showWorkspace('chat',{left}));
for(const button of [$('#studio-library'),$('#workspace-quick-library')])button.addEventListener('click',()=>showWorkspace('chat',{left:leftTab==='library'&&workspaceLayout.isPaneVisible('chat')?'chat':'library',scroll:compactWorkspace()}));
$('#studio-estimate-link').addEventListener('click',()=>navigateLocalWorkspace('estimate'));
$('#workspace-edit-selected').addEventListener('click',()=>navigateLocalWorkspace('materials'));
$('#workspace-open-chat').addEventListener('click',()=>showWorkspace('chat',{left:'chat',scroll:true}));
$('#workspace-return-design').addEventListener('click',()=>showWorkspace('design',{scroll:true}));
$('#workspace-brief-design').addEventListener('click',()=>showWorkspace('design',{scroll:true}));
$('#workspace-history-undo').addEventListener('click',()=>travel(history,future));
$('#workspace-history-redo').addEventListener('click',()=>travel(future,history));
$('#studio-mode').addEventListener('click',()=>{workspaceMode=workspaceMode==='designer'?'customer':'designer';$('#workspace-precision').open=workspaceMode==='designer';syncWorkspaceShell();status(workspaceMode==='designer'?'Designer view: precise tools expanded.':'Customer view: precise tools collapsed, still available.',''+(workspaceMode==='designer'?'وضع المصمم: أدوات الدقة مفتوحة.':'وضع العميل: أدوات الدقة مطوية لكنها متاحة.'));});

const current=()=>project?.pieces.find(p=>p.id===selected);
function titleFor(p){return ((p?.type==='wardrobe'&&['sliding','sliding-mirror'].includes(interiorFor(p)?.front)||sectionalHandFor(p)==='right'||!!upholsteryProfilePlan(p)?.color||!!glazingProfilePlan(p)?.color)?pieceDisplayLabel(p,lang):label(CATALOG.find(x=>x.type===p.type)))||p.type}
const cameras=new Set(['orbit','eye','front','top','left','right','back']);
const walkActions={
 forward:['Move forward','تحرّك إلى الأمام'],back:['Move backward','تحرّك إلى الخلف'],left:['Step left','تحرّك يساراً'],right:['Step right','تحرّك يميناً'],
 'turn-left':['Turn left','استدر يساراً'],'turn-right':['Turn right','استدر يميناً'],'look-up':['Look up','انظر إلى الأعلى'],'look-down':['Look down','انظر إلى الأسفل']
};
function syncWalkUI(){
 const panel=$('#walk-panel'),toggle=$('#walk-toggle'),controls=$('#walk-controls'),message=$('#walk-status'),canvas=$('#viewport');
 if(!panel||!toggle)return;
 const active=!!walkState.active;
 panel.hidden=!project||mode!=='3d';panel.dataset.walkActive=String(active);toggle.setAttribute('aria-pressed',String(active));
 toggle.dataset.en=active?'Exit walk':'Start walk';toggle.dataset.ar=active?'اخرج من التجوّل':'ابدأ التجوّل';toggle.textContent=tr(toggle.dataset.en,toggle.dataset.ar);
 controls.hidden=!active;$('#view-controls-mount').hidden=active;$('#front-pick-mount').hidden=!project||mode!=='3d'||active;$('#batch-operation-mount').hidden=!project||mode!=='3d'||active;
 for(const b of $$('[data-walk-action]')){const text=walkActions[b.dataset.walkAction];if(text)b.setAttribute('aria-label',tr(...text));b.disabled=!active;}
 $('#walk-reset').disabled=!active;$('#walk-focus').disabled=!active;$('#walk-capture').disabled=!active;
 let text='';
 if(walkState.reason==='no-clear-position')text=tr('No clear standing position in this modeled room. Walk mode was not started.','لا توجد نقطة وقوف خالية في الغرفة المصممة. لم يبدأ التجوّل.');
 else if(walkState.reason==='unavailable')text=tr('Interactive walkthrough is unavailable. The current view is unchanged.','التجوّل التفاعلي غير متاح. لم يتغيّر العرض الحالي.');
 else if(walkState.reason==='project-changed')text=tr('Walk mode ended because the modeled room changed.','انتهى التجوّل لأن الغرفة المصممة تغيّرت.');
 else if(active&&walkState.blocked)text=tr('Movement blocked by modeled furniture, a column or a room boundary. Try another direction.','أُوقفت الحركة بسبب أثاث أو عمود أو حدّ الغرفة في النموذج. جرّب اتجاهاً آخر.');
 else if(active)text=tr('Walk mode active · viewpoint only.','التجوّل نشط · للمعاينة فقط.');
 if(message.textContent!==text)message.textContent=text;message.dataset.blocked=String(!!walkState.blocked||!!(walkState.reason&&!active));
 const wasActive=canvas.dataset.walkActive==='true';canvas.dataset.walkActive=String(active);
 for(const k of ['x','y','z','yaw','pitch']){const name='walk'+k[0].toUpperCase()+k.slice(1);if(active&&Number.isFinite(walkState.pose?.[k]))canvas.dataset[name]=String(walkState.pose[k]);else delete canvas.dataset[name];}
 if(active){canvas.setAttribute('aria-label',tr('Interactive walkthrough of the modeled room. W A S D and arrows move or turn, drag to look, Home resets walking position, Escape exits.','تجوّل تفاعلي في الغرفة المصممة. W A S D والأسهم للتحرّك أو الاستدارة، اسحب للنظر، Home لإعادة نقطة الوقوف، وEscape للخروج.'));canvas.setAttribute('aria-keyshortcuts','W A S D ArrowUp ArrowDown ArrowLeft ArrowRight Home Escape');}
 else if(wasActive)applyLocalizedAccessibility({lang,project,selected,titleFor});
}
function walkChanged(state){walkState={active:state?.active===true,blocked:state?.blocked===true,reason:state?.reason??null,pose:state?.pose??null};syncWalkUI();}
function endWalk({clear=true}={}){
 if(walkState.active||cameraMode==='walk')renderer?.exitWalk?.();
 if(clear){walkState={active:false,blocked:false,reason:null,pose:null};syncWalkUI();}
}
function startWalk(){
 if(!project||mode!=='3d'||!designVisible()||renderer.backend==='unavailable'||typeof renderer.enterWalk!=='function'){walkChanged({reason:'unavailable'});return false;}
 endFrontPick();
 // Renderer owns view pose, collision checks and return to the exact prior camera.
 renderer.render(project,selected,viewOptions());
 const ok=renderer.enterWalk();
 const state=renderer.getWalkState?.();
 if(state)walkChanged(state);else if(!ok)walkChanged({reason:'unavailable'});
 if(ok&&walkState.active){$('#viewport').focus({preventScroll:true});return true;}
 return false;
}
function clearOperationView(resetCamera=false){endFrontPick();endWalk();operations=Object.create(null);inspectId=null;batchResult=null;if(resetCamera)cameraMode='orbit';}
const activeOperation=id=>Object.hasOwn(operations,id)?operations[id]:{door:0,drawer:0};
const viewOptions=()=>({inspectId,operations,camera:cameraMode,lightingMode});
function syncLightingUI(){const controls=$('#studio-lighting-controls');if(!controls)return;controls.hidden=!project||mode!=='3d';controls.setAttribute('aria-label',tr('Concept lighting','إضاءة المشهد'));for(const b of controls.querySelectorAll('[data-lighting-mode]'))b.setAttribute('aria-pressed',String(b.dataset.lightingMode===lightingMode));$('#viewport').dataset.lightingMode=lightingMode;}
function setLightingMode(next){if(!project||mode!=='3d'||!['day','evening'].includes(next))return false;if(!renderer.setLightingMode(next))return false;lightingMode=next;syncLightingUI();return true;}

function setCabinetOperation(id,next){
 const p=project?.pieces.find(p=>p.id===id);if(!p||id!==selected)return {state:{door:0,drawer:0},warnings:[]};
 const capabilities=cabinetOperationPlan(p),clamp=n=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):0;
 const state={door:capabilities.doors.length?clamp(next?.door):0,drawer:capabilities.drawers.length?clamp(next?.drawer):0};
 for(const [key,parts]of [['doorParts',capabilities.doors],['drawerParts',capabilities.drawers]])if(Array.isArray(next?.[key]))state[key]=[...new Set(next[key].filter(id=>parts.some(p=>p.part===id)))];
 if(state.drawerParts?.length===0)state.drawer=0;if(state.doorParts?.length===0)state.door=0;
 if(capabilities.doorMode==='sliding'){const requested=state.doorParts??[capabilities.doors[0]?.part];state.doorParts=requested.filter(id=>capabilities.doors.some(p=>p.part===id)).slice(0,1);if(!state.doorParts.length)state.door=0;state.drawer=0;delete state.drawerParts;}
 endWalk();batchResult=null;frontNotice=null;if(state.door||state.drawer)operations[id]=state;else delete operations[id];
 inspectId=null;$('#interior-inspect')?.setAttribute('aria-pressed','false');pendingAdd=null;mode='3d';const review=cabinetOperationClearance(project,id,state);
 renderViews();status('Furniture operation is view-only. Design, estimate and manufacturing data are unchanged.','حركة الأثاث للعرض فقط. لا تغيير في التصميم أو التقدير أو بيانات التصنيع.');
 return {state,warnings:review.warnings};
}
function syncBatchOperationUI(){
 const mount=$('#batch-operation-mount');if(!mount)return;
 mount.hidden=!project||mode!=='3d'||walkState.active;
 if(!batchView){batchView=mountBatchOperationControls({onBatch:runBatchOperation});if(batchView)mount.replaceChildren(batchView);}
 if(!batchView)return;
 if(batchCapabilitiesRef!==project){
  batchCapabilitiesRef=project;batchCapabilities={doors:false,drawers:false};
  for(const p of project?.pieces??[]){const plan=cabinetOperationPlan(p);batchCapabilities.doors||=plan.doors.length>0;batchCapabilities.drawers||=plan.drawers.length>0;if(batchCapabilities.doors&&batchCapabilities.drawers)break;}
 }
 batchView.setState({lang,project,operations,inspectId,pieceLabel:titleFor,capabilities:batchCapabilities,result:batchResult});
}
function runBatchOperation(kind){
 if(!project||mode!=='3d'||!designVisible()||!['doors','drawers','close'].includes(kind))return false;
 // Plan the entire conservative subset before changing any preview state.
 const planned=planBatchCabinetOperations(project,{operations,kind}),inspectionEnded=!!inspectId&&(planned.changed||kind==='close');
 batchResult={...planned,kind,inspectionEnded};
 if(planned.changed||inspectionEnded){
  endWalk();frontNotice=null;operations=Object.assign(Object.create(null),planned.operations);inspectId=null;pendingAdd=null;
  if(inspectionEnded)renderProperties();
  renderOperationUI();renderViews();
  status('Room-wide furniture inspection updated. Design, estimate and manufacturing data are unchanged.','تم تحديث معاينة أثاث الغرفة. لم يتغيّر التصميم أو التقدير أو بيانات التصنيع.');
 }else syncBatchOperationUI();
 return batchResult;
}
function syncFrontPickUI(reveal=false){
 const mount=$('#front-pick-mount'),canvas=$('#viewport');if(!mount)return;
 const visible=!!project&&mode==='3d'&&!walkState.active;
 mount.hidden=!visible;
 if(frontPickEnabled&&!renderer?.getPartPickEnabled?.()){frontPickEnabled=false;frontChoice=null;frontNotice={kind:'unavailable',reason:'unavailable'};}
 canvas.dataset.frontPickActive=String(frontPickEnabled);$('#front-pick-badge').hidden=!frontPickEnabled;if(frontPickEnabled)canvas.setAttribute('aria-describedby','front-pick-note');else if(canvas.getAttribute('aria-describedby')==='front-pick-note')canvas.removeAttribute('aria-describedby');
 if(!frontPickView){frontPickView=mountFrontPickControls({onToggle:toggleFrontPick,onPiece:choose,onPart:chooseManualFront,onAction:runFrontOperation});if(frontPickView)mount.replaceChildren(frontPickView);}
 frontPickView?.setState({lang,project,selected,operations,partId:frontChoice?.pieceId===selected?frontChoice.part:null,source:frontChoice?.source,notice:frontNotice,available:visible&&renderer?.backend==='webgl'&&typeof renderer?.setPartPickEnabled==='function',enabled:frontPickEnabled,pieceLabel:titleFor,reveal});
}
function endFrontPick({clear=true,sync=true}={}){
 if(frontPickEnabled)renderer?.setPartPickEnabled?.(false);frontPickEnabled=false;
 if(clear){frontChoice=null;frontNotice=null;}
 if(sync)syncFrontPickUI();
}
function toggleFrontPick(on){
 if(!on){endFrontPick();return true;}
 if(!project||mode!=='3d'||!designVisible()||walkState.active||typeof renderer?.setPartPickEnabled!=='function'){frontNotice={kind:'unavailable',reason:'unavailable'};syncFrontPickUI(true);return false;}
 // Refresh the actual renderer's current model before enabling hit testing.
 renderer.render(project,selected,viewOptions());
 frontPickEnabled=renderer.setPartPickEnabled(true)===true;frontChoice=null;frontNotice=frontPickEnabled?null:{kind:'unavailable',reason:'unavailable'};
 syncFrontPickUI(true);if(frontPickEnabled)$('#viewport').focus({preventScroll:true});return frontPickEnabled;
}
function chooseManualFront(partId){
 const found=resolveOperablePart(current(),partId);
 frontChoice=found?{...found,source:'manual'}:null;frontNotice=found?{kind:'picked'}:null;syncFrontPickUI(true);
}
function frontPicked(hit){
 if(!frontPickEnabled||!project||mode!=='3d'||!designVisible()||walkState.active)return;
 if(hit?.status!=='picked'){
  frontChoice=null;
  if(hit?.reason==='unavailable'){endFrontPick({clear:false,sync:false});frontNotice={kind:'unavailable',reason:'unavailable'};}
  else frontNotice={kind:'miss',reason:hit?.reason??'no-hit'};
  syncFrontPickUI(true);return;
 }
 const p=project.pieces.find(x=>x.id===hit.pieceId),found=resolveOperablePart(p,hit.part);
 if(!found||found.kind!==hit.kind){frontChoice=null;frontNotice={kind:'miss',reason:'unsupported-face'};syncFrontPickUI(true);return;}
 // Picking is deliberate view-only selection. No movement is requested here.
 choose(found.pieceId);frontChoice={...found,source:'canvas'};frontNotice={kind:'picked'};syncFrontPickUI(true);
}
function runFrontOperation(action){
 if(!project||mode!=='3d'||!designVisible()||walkState.active||!frontChoice||frontChoice.pieceId!==selected||!['open','close'].includes(action))return false;
 const result=planPickedCabinetOperation(project,{operations,pieceId:frontChoice.pieceId,partId:frontChoice.part,action});
 frontNotice={kind:'result',reason:result.reason,result};
 if(result.ok&&result.changed){
  batchResult=null;operations=Object.assign(Object.create(null),result.operations);
  const previousInspect=inspectId;inspectId=null;pendingAdd=null;if(previousInspect)renderProperties();
  renderOperationUI();renderViews();
  status('Selected furniture front updated for viewing only. Design, estimate and manufacturing data are unchanged.','تم تحديث الدرفة أو الدرج المحدد للمعاينة فقط. لم يتغيّر التصميم أو التقدير أو بيانات التصنيع.');
 }else syncFrontPickUI(true);
 return result;
}
function setCamera(view){if(!cameras.has(view))return false;endWalk();cameraMode=view;mode='3d';pendingAdd=null;renderer.setView?.(view);renderViews();return true;}
let finderProjectId=null;
function refreshPieceSelect(){
 const list=$('#piece-select'),count=$('#piece-select-count'),search=$('#piece-search');if(!list||!project)return;
 if(finderProjectId!==project.id){finderProjectId=project.id;search.value='';}
 const records=placedPieceRecords(project.pieces,{names:p=>[pieceDisplayLabel(p,'en'),pieceDisplayLabel(p,'ar'),CATALOG.find(c=>c.type===p.type)?.label,CATALOG.find(c=>c.type===p.type)?.labelAr],finishNames:p=>[p.finish,...(finishes[String(p.finish).replace(/^m-/,'')]?.slice(0,2)??[])]}),matches=matchingPlacedPieces(records,search.value),selectedId=current()?.id??'',retained=selectedId&&!matches.some(r=>r.piece.id===selectedId)?records.find(r=>r.piece.id===selectedId):null;
 list.replaceChildren(make('option',{value:''},tr('Choose from this room','اختر من هذه الغرفة')));
 for(const row of [...matches,...(retained?[retained]:[])]){const p=row.piece,title=titleFor(p)+(row.duplicate?' '+row.index:'')+' · '+p.w+' × '+p.h+' × '+p.d+' '+tr('mm','مم')+(row===retained?tr(' · Selected, outside search',' · محددة، خارج البحث'):'');list.append(make('option',{value:p.id},title));}
 list.value=selectedId;list.disabled=matches.length===0&&!retained;
 $('#piece-search-clear').disabled=!search.value;$('#piece-locate-plan').disabled=!selectedId;
 if(count)count.textContent=search.value.trim()?tr(matches.length+' of '+records.length+' placed pieces match',matches.length+' من '+records.length+' قطعة موضوعة تطابق البحث')+(retained?tr(' · Current selection retained',' · تم الاحتفاظ بالقطعة المحددة'):''):tr(records.length+' editable pieces in this room',records.length+' قطعة قابلة للتعديل في هذه الغرفة');
}
$('#piece-search').addEventListener('input',refreshPieceSelect);
$('#piece-search-clear').addEventListener('click',()=>{$('#piece-search').value='';refreshPieceSelect();$('#piece-search').focus({preventScroll:true});});
$('#piece-locate-plan').addEventListener('click',()=>{const p=current();if(!p)return;$('#view-plan').click();const c=ensurePlanCamera();changePlanCamera({type:'center',bounds:bounds(p),zoom:c.zoom===1?2:c.zoom});$('#plan').scrollIntoView({block:'center',behavior:'auto'});const selectedGroup=[...$('#plan').querySelectorAll('[data-piece]')].find(g=>g.dataset.piece===p.id);selectedGroup?.focus({preventScroll:true});});
$('#piece-select')?.addEventListener('change',e=>{const id=e.target.value;choose(project?.pieces.some(p=>p.id===id)?id:null)});
function renderOperationUI(){
 const views=$('#view-controls-mount'),controls=$('#operation-controls-mount'),p=current();
 if(views){const control=mountViewControls({lang,camera:cameraMode,onCamera:setCamera,onReset:()=>{endWalk();cameraMode='orbit';renderer.reset();renderer.setView?.('orbit');renderViews();return true;}});views.replaceChildren(control);}
 if(controls){const state=p?activeOperation(p.id):{door:0,drawer:0},capabilities=p?cabinetOperationPlan(p):{supported:false,doors:[],drawers:[]};
  const element=mountOperationControls({project,piece:p,lang,state,capabilities,operationClearance:cabinetOperationClearance,pieceLabel:p?titleFor(p):'',onOperation:(id,next)=>p?setCabinetOperation(id,next):{state,warnings:[]}});
  controls.replaceChildren(...(element?[element]:[]));
 }
}

function mayReplace(){return !dirty||confirm(tr('You have unsaved changes. Start or reopen another project and discard these changes?','لديك تعديلات غير محفوظة. هل تريد فتح مشروع آخر وتجاهل هذه التعديلات؟'));}
// Guided/curated candidates are stable while previewing and comparing. On
// repeated selection, use an independent project identity rather than inheriting
// a previously saved (or removed) design's optimistic save token or checkpoints.
const openedTemplateIdentities=new Set();
function openTemplateProject(next,budget=null,draftNote=''){
 if(!mayReplace())return false;
 try{
  if(validate(next).length)throw Error('Invalid template');
  const occupied=id=>project?.id===id||openedTemplateIdentities.has(id)||projectShelf.hasIdentity(id)||checkpointStore.list(id).length>0;
  let id=next.id;
  if(occupied(id)){
   id=null;
   for(let i=0;i<5;i++){const candidate=uid();if(!occupied(candidate)){id=candidate;break;}}
   if(!id)throw Error('Independent template identity unavailable');
  }
  const chosen=id===next.id?next:{...clone(next),id};
  if(!openProject(chosen,budget,draftNote))return false;
  openedTemplateIdentities.add(next.id);openedTemplateIdentities.add(id);
  return true;
 }catch{
  status('Could not safely open an independent design copy. Check local project storage and try again. Current design and saved copies are unchanged.','تعذّر فتح نسخة تصميم مستقلة بأمان. تحقّق من تخزين المشاريع المحلي وحاول مجدداً. لم يتغيّر التصميم الحالي أو النسخ المحفوظة.',true);
  return false;
 }
}
function boot(kind){if(!mayReplace())return;activeBudget=null;openProject(newProject(kind));}
function openProject(next,budget=null,draftNote=''){if(validate(next).length){status('Invalid project.','مشروع غير صالح.',true);return false;}referenceUnderlay.reset();stopPlanMove();planCamera=null;planCameraKey=null;reader.stop();clearOperationView(true);lightingMode='day';project=clone(next);savedToken=null;activeBudget=validBudget(budget)?budget:null;budgetFieldKey=null;
 // A generated, populated or explicitly measured design is already valuable
 // work even before its first edit. Bare default empty rooms remain disposable.
 setDirty(next.kind!=='custom'||next.pieces.length>0||activeBudget!==null||!!next.room.notch||['features','columns','utilities'].some(k=>next.room[k]?.length)||next.room.w!==5000||next.room.d!==4000||next.room.h!==2700);
 history=[];future=[];selected=null;inspectId=null;pendingAdd=null;$('#welcome').hidden=true;$('#collections-page').hidden=true;$('#projects-page').hidden=true;$('#studio').hidden=false;mode='3d';resetWorkspace();renderer?.reset();render();markNav('designer');if(typeof draftNote==='string'&&draftNote.trim())designerView?.setDraftText?.(draftNote.slice(0,800));status('Your editable project is ready.','تم تجهيز مشروعك القابل للتعديل.');return true;}
function commit(next){if(!project)return;cancelPlanDrag();clearAlignment();resetGroup();const errors=validate(next);if(errors.length)throw Error(errors.join('; '));if(JSON.stringify(project)===JSON.stringify(next))return;reader.stop();clearOperationView();history.push(clone(project));if(history.length>60)history.shift();future=[];project=next;setDirty(true);if(selected&&!current()){selected=null;inspectId=null;}render();status('Design updated.','تم تحديث التصميم.');}
function edit(action){try{commit(applyEdit(project,action));return true}catch(e){status('Change not applied: '+e.message,'لم يُطبّق التعديل: '+e.message,true);return false}}
function travel(from,to){cancelPlanDrag();clearAlignment();resetGroup();if(!from.length)return;const next=from.at(-1);if(next?.id!==project.id||validate(next).length){from.pop();render();status('Invalid revision ignored.','تم تجاهل مراجعة غير صالحة.',true);return;}reader.stop();clearOperationView();to.push(clone(project));project=from.pop();setDirty(true);pendingAdd=null;if(selected&&!current()){selected=null;inspectId=null;}render();status('Revision restored.','تمت استعادة المراجعة.');}
function choose(id){if(id!==selected){if(readerSelectionId!==null)reader.stop();frontChoice=null;frontNotice=null;inspectId=null;clearAlignment();resetGroup();}selected=id;pendingAdd=null;render();}
function drawPlan(){
 cancelPlanDrag();const p=project, plan=$('#plan');const focused=plan.contains(document.activeElement)?document.activeElement.closest('[data-piece]')?.dataset.piece:null;applyPlanCamera();plan.replaceChildren();
 const defs=svg('defs',{}),grid=svg('pattern',{id:'draft-grid',width:100,height:100,patternUnits:'userSpaceOnUse'});grid.append(svg('path',{d:'M100 0H0V100',fill:'none',stroke:'#e5e1d9','stroke-width':2}));defs.append(grid);plan.append(defs);
 if(p.room.notch){const points=roomOutline(p.room).map(q=>q.x+','+q.z).join(' ');plan.append(svg('polygon',{points,fill:'#fbfaf7',stroke:'#6f7469','stroke-width':16,'data-room-outline':'notch'}));plan.append(svg('polygon',{points,fill:'url(#draft-grid)','pointer-events':'none'}));}else{plan.append(svg('rect',{x:0,y:0,width:p.room.w,height:p.room.d,fill:'#fbfaf7',stroke:'#6f7469','stroke-width':16}));plan.append(svg('rect',{x:0,y:0,width:p.room.w,height:p.room.d,fill:'url(#draft-grid)','pointer-events':'none'}));}
 referenceUnderlay.paint();
 const ordered=[...p.pieces].sort((a,b)=>(a.y||0)-(b.y||0));
 for(const piece of ordered){
 const b=bounds(piece),profile=piece.tableProfile==='rounded'?tableProfilePlan(piece):null,sectional=sectionalHandFor(piece),footprints=sectional?sectionalPlanFootprints(piece):null,upholstery=upholsteryProfilePlan(piece),glazing=glazingProfilePlan(piece);
 const g=svg('g',{'data-piece':piece.id,tabindex:0,role:'button','aria-label':titleFor(piece),'aria-pressed':String(piece.id===selected),...(profile?{'data-table-profile':'rounded'}:{}),...(sectional?{'data-sectional-hand':sectional}:{}),...(upholstery?.color?{'data-upholstery-profile':upholstery.profile}:{}),...(glazing?.color?{'data-glazing-profile':glazing.profile}:{})});
 const isSelected=piece.id===selected,paint={fill:upholstery?.color||finishes[piece.finish]?.[2]||'#a28e74','fill-opacity':piece.y>0?'0.45':'0.94',stroke:isSelected?'#14291f':'#6c6254','stroke-width':isSelected?20:8,'stroke-dasharray':piece.y>0?'30 18':'none'};
 const reserve={x:b.x,y:b.z,width:b.w,height:b.d,fill:'none',stroke:'#9a784f','stroke-width':6,'stroke-dasharray':'24 18','pointer-events':'none','data-reserved-footprint':'true','aria-hidden':'true'};
 if(footprints?.length){
  // The shaded base slabs are the actual sectional's measured plan, not the
  // conservative reserved rectangle used for validation; keep reserve first.
  g.append(svg('rect',{...reserve,z:b.z,fill:'transparent','pointer-events':'all'}));
  for(const f of footprints)g.append(svg('rect',{x:f.x,y:f.z,width:f.w,height:f.d,rx:8,...paint,'data-sectional-part':f.part}));
 }else{
  g.append(svg('rect',{x:b.x,z:b.z,y:b.z,width:b.w,height:b.d,rx:profile?.radiusMm??8,...paint}));
  if(profile)g.append(svg('rect',reserve));
 }
 // The plan marks only the actual glass-front edge; the cabinet carcass retains its finish.
 if(glazing?.color){const inset=18,edge=piece.rotation===90?[b.x+b.w-inset,b.z,b.x+b.w-inset,b.z+b.d]:piece.rotation===180?[b.x,b.z+inset,b.x+b.w,b.z+inset]:piece.rotation===270?[b.x+inset,b.z,b.x+inset,b.z+b.d]:[b.x,b.z+b.d-inset,b.x+b.w,b.z+b.d-inset];g.append(svg('line',{x1:edge[0],y1:edge[1],x2:edge[2],y2:edge[3],stroke:glazing.color,'stroke-width':36,'pointer-events':'none','data-glazing-front':'true','aria-hidden':'true'}));}
 const size=Math.max(38,Math.min(110,b.w*.15,b.d*.20));const txt=svg('text',{x:b.x+b.w/2,y:b.z+b.d/2,'font-size':size,'text-anchor':'middle','dominant-baseline':'middle',fill:upholstery?.profile==='linen-charcoal'?'#fbfaf7':'#222a22','pointer-events':'none'});txt.textContent=titleFor(piece);g.append(txt);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!pickGroupPiece(piece.id))choose(piece.id)}});plan.append(g)}
 const dims=[{x:p.room.w/2,y:-100,v:p.room.w+' mm'},{x:-110,y:p.room.d/2,v:p.room.d+' mm'}];for(const [i,d]of dims.entries()){const t=svg('text',{x:d.x,y:d.y,'text-anchor':'middle','font-size':75,fill:'#67716a',...(i?{transform:'rotate(-90 '+d.x+' '+d.y+')'}:{})});t.textContent=d.v;plan.append(t)}
 drawRoomFeatures(plan,p.room,svg,lang);
 drawRoomColumns(plan,p.room,svg,lang);
 drawRoomUtilities(plan,p.room,svg,lang);
 const cp=current();if(cp){const b=bounds(cp),size=Math.max(48,Math.min(76,Math.min(b.w,b.d)*.14)),g=svg('g',{'data-selected-plan-measurements':cp.id,'pointer-events':'none','aria-label':tr('Selected plan footprint: ','مساحة القطعة في المخطط: ')+b.w+' × '+b.d+' mm'});
 const y=b.z+b.d-Math.min(42,b.d*.13),x=b.x+Math.min(42,b.w*.13),c='#173c36';
 const dim=(x1,y1,x2,y2)=>g.append(svg('line',{x1,y1,x2,y2,stroke:c,'stroke-width':8,'stroke-linecap':'round'}));
 dim(b.x+8,y,b.x+b.w-8,y);dim(b.x+8,y-size*.26,b.x+8,y+size*.26);dim(b.x+b.w-8,y-size*.26,b.x+b.w-8,y+size*.26);
 dim(x,b.z+8,x,b.z+b.d-8);dim(x-size*.26,b.z+8,x+size*.26,b.z+8);dim(x-size*.26,b.z+b.d-8,x+size*.26,b.z+b.d-8);
 const tx=b.x+b.w/2,ty=y-size*.25,wy=b.z+b.d/2,wx=x+size*.35;
 const w=svg('text',{x:tx,y:ty,'text-anchor':'middle','font-size':size,fill:c,stroke:'#fbfaf7','stroke-width':4,'paint-order':'stroke'});w.textContent=b.w+' '+tr('mm','مم');
 const d=svg('text',{x:wx,y:wy,'text-anchor':'middle','font-size':size,fill:c,stroke:'#fbfaf7','stroke-width':4,'paint-order':'stroke',transform:'rotate(-90 '+wx+' '+wy+')'});d.textContent=b.d+' '+tr('mm','مم');
 g.append(w,d);plan.append(g);}
 plan.classList.toggle('placing',!!pendingAdd);if(focused){[...plan.querySelectorAll('[data-piece]')].find(g=>g.dataset.piece===focused)?.focus({preventScroll:true})}
}
function activeConfiguredPlacement(){return configuredPlacement&&project?.id===configuredPlacement.projectId&&pendingAdd===configuredPlacement.draft.spec.type?configuredPlacement.draft:null;}
function syncConfiguredPlacement(){
 if(!pendingAdd||configuredPlacement&&configuredPlacement.projectId!==project?.id)configuredPlacement=null;
 const draft=activeConfiguredPlacement(),panel=$('#configured-placement-panel');
 panel.hidden=!draft||mode!=='plan';
 if(draft){$('#configured-placement-summary').textContent=libraryDraftSummary(draft,lang);$('#configured-placement-price').textContent=tr('Provisional component reference: ','مرجع سعري مبدئي للقطعة: ')+libraryDraftPrice(draft,lang);panel.dataset.configuredType=draft.spec.type;}
 else{delete panel.dataset.configuredType;$('#configured-placement-summary').textContent='';$('#configured-placement-price').textContent='';}
}
function armConfiguredPlacement(projectId,draft){
 if(!project||project.id!==projectId)return false;
 const fresh=validateLibraryDraft(project.room,draft.spec);if(!fresh.ok){status('Configured component no longer fits the room envelope. Choose it again.','لم تعد مواصفات القطعة تناسب حدود الغرفة. اخترها مجدداً.',true);return false;}
 stopPlanMove();configuredPlacement={projectId,draft:fresh};pendingAdd=fresh.spec.type;mode='plan';showWorkspace('design',{scroll:compactWorkspace()});render();
 if(['wall-cladding','floating-media'].includes(fresh.spec.type))status('Wall-mounted component ready. Tap near a compatible measured wall or use Quick place; nothing added.','القطعة الجدارية جاهزة. المس قرب جدار مقاس متوافق أو استخدم الوضع السريع؛ لم تُضف بعد.');else status('Configured component ready. Choose a clear position; nothing has been added.','القطعة المضبوطة جاهزة. اختر موضعاً خالياً؛ لم تُضف بعد.');
 $('#view-plan').focus({preventScroll:true});return true;
}
function commitConfiguredPosition(draft,x,z){
 if(!project||activeConfiguredPlacement()!==draft)return false;
 try{const piece=configuredPlacementPiece(draft.spec,uid(),x,z),next=applyEdit(project,{op:'add',piece});pendingAdd=null;configuredPlacement=null;inspectId=null;selected=piece.id;commit(next);status('Configured component placed exactly.','وُضعت القطعة بالمواصفات المحددة.');return true;}
 catch{status('This position is blocked by room boundaries, furniture or measured architecture. The configured draft is retained.','هذا الموضع محجوب بحدود الغرفة أو الأثاث أو المعمار المقاس. بقيت المسودة المضبوطة متاحة.',true);return false;}
}
// Keep the historical quick-place search first, then try bounded exact
// architectural edge combinations it could not sample. Each candidate still
// passes the full canonical model validator; no completeness/fit guarantee.
function measuredQuickFallback(room,w,d,oldX,oldZ,seen,tryPlace){
 const rects=[...(room.columns??[])],notch=roomNotchRect(room);
 if(notch)rects.push(notch);
 for(const feature of room.features??[]){
  const zone=featureZone(room,feature,feature.type==='door'?Math.min(feature.widthMm,900):100);
  if(zone)rects.push(zone);
 }
 const xs=new Set(),zs=new Set();
 for(const r of rects){xs.add(r.x+r.w);xs.add(r.x-w);zs.add(r.z+r.d);zs.add(r.z-d);}
 const X=[...xs].filter(x=>x>=0&&x+w<=room.w).sort((a,b)=>a-b),Z=[...zs].filter(z=>z>=0&&z+d<=room.d).sort((a,b)=>a-b);
 let attempts=0;
 for(const [ax,az] of [[X,Z],[X,oldZ],[oldX,Z]])for(const z of az)for(const x of ax){
  const key=x+','+z;if(seen.has(key))continue;seen.add(key);
  if(attempts++>=600)return false; // 600 legacy + at most 600 new canonical checks
  if(tryPlace(x,z))return true;
 }
 return false;
}
function quickConfiguredPlacement(draft){
 const b=draft.footprint,r=project.room,xs=new Set([0,r.w-b.w]),zs=new Set([0,r.d-b.d]);
 for(const item of project.pieces){const a=bounds(item);xs.add(a.x+a.w);xs.add(a.x-b.w);zs.add(a.z+a.d);zs.add(a.z-b.d);}
 for(const c of r.columns??[]){xs.add(c.x+c.w);xs.add(c.x-b.w);zs.add(c.z+c.d);zs.add(c.z-b.d);}
 for(let x=0;x<=r.w-b.w;x+=600)xs.add(x);for(let z=0;z<=r.d-b.d;z+=600)zs.add(z);
 const X=[...xs].filter(x=>x>=0&&x+b.w<=r.w).sort((a,b)=>a-b),Z=[...zs].filter(z=>z>=0&&z+b.d<=r.d).sort((a,b)=>a-b);
 const seen=new Set(),tryPlace=(x,z)=>{try{const p=configuredPlacementPiece(draft.spec,uid(),x,z),next=applyEdit(project,{op:'add',piece:p});pendingAdd=null;configuredPlacement=null;inspectId=null;selected=p.id;commit(next);status('Configured component placed exactly.','وُضعت القطعة بالمواصفات المحددة.');return true;}catch{return false;}};
 let attempts=0;for(const z of Z){for(const x of X){if(++attempts>600)break;seen.add(x+','+z);if(tryPlace(x,z))return true;}if(attempts>600)break;}
 if(measuredQuickFallback(r,b.w,b.d,X,Z,seen,tryPlace))return true;
 status('No clear position found in the quick search. Try another location on the plan; draft retained.','لم نجد موضعاً خالياً بالبحث السريع. جرّب موضعاً آخر على المخطط؛ بقيت المسودة.',true);return false;
}
function placeCladding(x,z,quick=false,type=pendingAdd){const active=activeConfiguredPlacement(),draft=active?.spec.type===type?active:null,c=CATALOG.find(c=>c.type===type&&['wall-cladding','floating-media'].includes(c.type));if(!c||!project)return false;const spec=draft?.spec??{type:c.type,w:c.w,d:c.d,h:c.h,rotation:0,finish:'oak',y:c.type==='floating-media'?250:0},id=uid();const result=quick?proposeQuickCladding(project,spec,id,{fixedRotation:!!draft}):proposeCladdingTap(project,spec,id,x,z,{fixedRotation:!!draft});if(!result){status('No clear measured wall placement. Tap within 200 mm of a compatible wall, with enough length for the entire component, or try Quick place. Draft retained.','لا يوجد موضع خالٍ على الجدار المقاس. المس ضمن ٢٠٠ مم من جدار متوافق وبطول كافٍ للقطعة، أو جرّب الوضع السريع. بقيت المسودة.',true);return false;}try{pendingAdd=null;configuredPlacement=null;inspectId=null;selected=id;commit(result.nextProject);status(c.type==='floating-media'?'Floating cabinet placed at its measured wall and elevation. Supply and installation unquoted.':'Cladding placed against the exact measured wall. Supply and installation unquoted.',c.type==='floating-media'?'تم وضع الخزانة المعلقة على الجدار المقاس وبارتفاعها المحدد. التوريد والتركيب غير مسعّرين.':'تم وضع الكسوة ملاصقة للجدار المقاس بدقة. التوريد والتركيب غير مسعّرين.');return true;}catch{status('Wall cladding not placed. Design unchanged.','لم توضع الكسوة الجدارية. لم يتغيّر التصميم.',true);return false;}}
function place(type,x,z){if(['wall-cladding','floating-media'].includes(type))return placeCladding(x,z,false,type);const draft=activeConfiguredPlacement();if(draft&&draft.spec.type===type){const b=draft.footprint;return commitConfiguredPosition(draft,Math.max(0,Math.min(project.room.w-b.w,Math.round((x-b.w/2)/50)*50)),Math.max(0,Math.min(project.room.d-b.d,Math.round((z-b.d/2)/50)*50)));}const c=CATALOG.find(c=>c.type===type);if(!c)return;const p={id:uid(),type:c.type,x:Math.max(0,Math.min(project.room.w-c.w,Math.round((x-c.w/2)/50)*50)),z:Math.max(0,Math.min(project.room.d-c.d,Math.round((z-c.d/2)/50)*50)),w:c.w,d:c.d,h:c.h,rotation:0,finish:'oak',y:c.type==='wall'?1450:0};
 if(edit({op:'add',piece:p})){pendingAdd=null;inspectId=null;selected=p.id;render();}}
function quickPlace(){
  if(['wall-cladding','floating-media'].includes(pendingAdd))return placeCladding(null,null,true);
  const draft=activeConfiguredPlacement();if(draft)return quickConfiguredPlacement(draft);
  const c=CATALOG.find(c=>c.type===pendingAdd);if(!c||!project)return;
  const p=project, xs=new Set([0,p.room.w-c.w]),zs=new Set([0,p.room.d-c.d]);
  for(const item of p.pieces){const b=bounds(item);xs.add(b.x+b.w);xs.add(b.x-c.w);zs.add(b.z+b.d);zs.add(b.z-c.d);}
  for(let v=0;v<=p.room.w-c.w;v+=600)xs.add(v);for(let v=0;v<=p.room.d-c.d;v+=600)zs.add(v);
  const X=[...xs].filter(v=>v>=0&&v+c.w<=p.room.w).sort((a,b)=>a-b),Z=[...zs].filter(v=>v>=0&&v+c.d<=p.room.d).sort((a,b)=>a-b);
  const seen=new Set(),tryPlace=(x,z)=>{const piece={id:uid(),type:c.type,x,z,w:c.w,d:c.d,h:c.h,rotation:0,finish:'oak',y:c.type==='wall'?1450:0};try{const next=applyEdit(p,{op:'add',piece});pendingAdd=null;inspectId=null;selected=piece.id;commit(next);return true;}catch{return false;}};
  let n=0;for(const z of Z){for(const x of X){if(++n>600)break;seen.add(x+','+z);if(tryPlace(x,z))return;}if(n>600)break;}
  if(measuredQuickFallback(p.room,c.w,c.d,X,Z,seen,tryPlace))return;
  status('No clear position found in the quick search. Try placing on the plan.','لم نجد مكاناً خالياً بالبحث السريع. جرّب الوضع على المخطط.',true);
}
$('#quick-place').addEventListener('click',quickPlace);
$('#configured-placement-cancel').addEventListener('click',()=>{if(!activeConfiguredPlacement())return;pendingAdd=null;configuredPlacement=null;render();status('Configured placement cancelled. Design unchanged.','تم إلغاء وضع القطعة المضبوطة. لم يتغيّر التصميم.');});
function point(e,inverse=null){try{const p=$('#plan'),matrix=inverse??p.getScreenCTM()?.inverse();if(!matrix)return null;const r=p.createSVGPoint();r.x=e.clientX;r.y=e.clientY;const q=r.matrixTransform(matrix);return Number.isFinite(q.x)&&Number.isFinite(q.y)?q:null;}catch{return null;}}
function ensurePlanCamera(){
 if(!project)return null;const key=project.id+'|'+project.room.w+'|'+project.room.d;
 if(!planCamera||key!==planCameraKey){planCamera=initialPlanCamera(project.room);planCameraKey=key;}
 return planCamera;
}
function applyPlanCamera(){
 const camera=ensurePlanCamera();if(!camera)return;
 const plan=$('#plan'),box=planCameraViewBox(project.room,camera);plan.setAttribute('viewBox',box.join(' '));plan.dataset.planZoom=String(Math.round(camera.zoom*100));
}
function syncPlanCameraControls(){
 const panel=$('#plan-camera-controls');if(!panel)return;
 const usable=!!project&&mode==='plan'&&!$('#studio').hidden;panel.hidden=!usable;if(!usable)return;
 const c=ensurePlanCamera(),zoomIndex=PLAN_ZOOM_LEVELS.indexOf(c.zoom),out=$('#plan-zoom-status'),percentage=Math.round(c.zoom*100);
 out.dataset.zoom=String(percentage);out.textContent=lang==='ar'?new Intl.NumberFormat('ar-JO',{style:'percent',maximumFractionDigits:0}).format(c.zoom):percentage+'%';
 panel.setAttribute('aria-label',tr('2D plan camera','عرض المخطط ثنائي الأبعاد'));panel.querySelector('.plan-camera-magnify').setAttribute('aria-label',tr('Plan magnification','تكبير المخطط'));panel.querySelector('.plan-camera-pan').setAttribute('aria-label',tr('Pan plan viewpoint','تحريك عرض المخطط'));
 const labels={'#plan-zoom-out':['Zoom out','تصغير المخطط'],'#plan-zoom-in':['Zoom in','تكبير المخطط'],'#plan-pan-left':['Pan left','تحريك العرض يساراً'],'#plan-pan-up':['Pan up','تحريك العرض لأعلى'],'#plan-pan-down':['Pan down','تحريك العرض لأسفل'],'#plan-pan-right':['Pan right','تحريك العرض يميناً']};
 for(const [selector,names] of Object.entries(labels))$(selector).setAttribute('aria-label',tr(...names));
 $('#plan-fit').disabled=c.zoom===1;$('#plan-zoom-out').disabled=zoomIndex<=0;$('#plan-zoom-in').disabled=zoomIndex===PLAN_ZOOM_LEVELS.length-1;$('#plan-center-selected').disabled=!current();
 for(const direction of ['left','right','up','down']){const n=updatePlanCamera(project.room,c,{type:'pan',direction});$('#plan-pan-'+direction).disabled=Math.abs(n.cx-c.cx)<1e-6&&Math.abs(n.cz-c.cz)<1e-6;}
}
function changePlanCamera(action){
 if(!project||mode!=='plan'||$('#studio').hidden)return;
 // Camera changes cancel a captured move before changing any screen mapping.
 if(cancelPlanDrag())planMoveHint('Movement cancelled. Design unchanged.','تم إلغاء النقل. لم يتغيّر التصميم.');
 const c=ensurePlanCamera();try{
  planCamera=updatePlanCamera(project.room,c,action);applyPlanCamera();syncPlanCameraControls();
  const feedback=$('#plan-camera-feedback');if(feedback)feedback.textContent=tr('View only. Center X '+Math.round(planCamera.cx)+' · Z '+Math.round(planCamera.cz)+' mm.','تغيير العرض فقط. المركز X '+Math.round(planCamera.cx)+' · Z '+Math.round(planCamera.cz)+' مم.');
 }catch{status('Plan view unchanged.','لم يتغيّر عرض المخطط.',true);}
}
$('#plan-fit')?.addEventListener('click',()=>changePlanCamera({type:'fit'}));
for(const [selector,delta] of [['#plan-zoom-out',-1],['#plan-zoom-in',1]])$(selector)?.addEventListener('click',()=>{if(!project)return;const c=ensurePlanCamera(),zoom=PLAN_ZOOM_LEVELS[PLAN_ZOOM_LEVELS.indexOf(c.zoom)+delta];if(zoom!==undefined)changePlanCamera({type:'zoom',zoom});});
$('#plan-center-selected')?.addEventListener('click',()=>{const p=current();if(!p)return;const c=ensurePlanCamera();changePlanCamera({type:'center',bounds:bounds(p),zoom:c.zoom===1?2:c.zoom});});
for(const direction of ['left','right','up','down'])$('#plan-pan-'+direction)?.addEventListener('click',()=>changePlanCamera({type:'pan',direction}));
function planMoveHint(en,ar,error=false){const h=$('#plan-move-hint');if(!h)return;const message=tr(en,ar);if(h.textContent!==message)h.textContent=message;h.dataset.error=String(error);}
function syncPlanMove(){
 const plan=$('#plan'),panel=$('#plan-move-controls'),toggle=$('#plan-move-toggle'),settings=$('#plan-move-settings');if(!panel||!toggle||!settings)return;
 const usable=!!project&&mode==='plan'&&!$('#studio').hidden;
 if(!usable||pendingAdd||!project?.pieces.length){cancelPlanDrag();moveMode=false;}
 panel.hidden=!usable;toggle.disabled=!project?.pieces.length||!!pendingAdd;toggle.setAttribute('aria-pressed',String(moveMode));settings.hidden=!moveMode;plan.classList.toggle('moving-pieces',moveMode);
 if(!planDrag)planMoveHint(moveMode?'Drag a piece. Green means a valid position; red means a conflict. Release to apply a valid move.':'Turn on Move furniture to drag a piece in the plan. For precise editing use X position and Depth position in Details.',moveMode?'اسحب قطعة؛ الأخضر يعني موضعاً صالحاً والأحمر تعارضاً. أفلت لتطبيق النقل.':'فعّل تحريك الأثاث لسحب القطعة على المخطط. للتعديل الدقيق استخدم الموضع X والموضع Z في التفاصيل.');
}
function cancelPlanDrag(){
 const d=planDrag;planDrag=null;if(!d)return false;
 if(d.frame)cancelAnimationFrame(d.frame);
 d.ghost?.remove();const plan=$('#plan');delete plan.dataset.dragging;
 if(d.capture){try{if(plan.hasPointerCapture(d.pointerId))plan.releasePointerCapture(d.pointerId);}catch{}}
 ignorePlanClickUntil=performance.now()+600;return true;
}
function stopPlanMove(){cancelPlanDrag();clearAlignment();resetGroup(true);moveMode=false;syncPlanMove();}
function dragStillCurrent(d){return !!d&&moveMode&&mode==='plan'&&!pendingAdd&&!$('#studio').hidden&&project===d.ref&&selected===d.id;}
function moveCandidate(d,e){
 if(!dragStillCurrent(d))return null;const q=point(e,d.inverse);if(!q)return null;
 const result=proposePlanMove(d.ref,d.id,d.start.x+(q.x-d.origin.x),d.start.z+(q.y-d.origin.y),{gridMm:d.gridMm,snapEdges:d.snapEdges,snapThresholdMm:35});
 return result;
}
function moveReason(result){
 const r=String(result?.reason||'').toLowerCase();
 if(/measured wall run/.test(r))return ['Footprint does not fit the selected measured wall segment.','لا تتوافق مساحة القطعة مع امتداد الجدار المقاس المحدد.'];
 if(/overlap|collision|intersect/.test(r))return ['Overlaps furniture or a reserved opening.','تداخل مع أثاث أو مساحة فتحة محجوزة.'];
 if(/opening|door|window/.test(r))return ['Conflicts with a measured opening.','تعارض مع فتحة مقاسة.'];
 if(/outside|bound|room/.test(r))return ['Outside the room.','خارج حدود الغرفة.'];
 return ['This position is not valid.','هذا الموضع غير صالح.'];
}
// Alignment previews are independent transient UI state. Only a fresh,
// explicit Apply enters the canonical edit/history path; no provider calls.
function alignmentStatus(en,ar,error=false){const h=$('#plan-align-status');if(!h)return;h.textContent=tr(en,ar);h.dataset.error=String(error);}
const alignmentMode=()=>$('#plan-align-mode')?.value==='piece'?'piece':'wall';
function clearAlignment(){
 alignment=null;$('#plan')?.querySelectorAll('.plan-align-ghost,.plan-align-reference').forEach(el=>el.remove());
 const apply=$('#plan-align-apply');if(apply)apply.disabled=true;
 if(alignmentMode()==='piece')alignmentStatus('Choose reference furniture and a relation, then Preview. Only the selected piece moves.','اختر القطعة المرجعية وعلاقة المحاذاة ثم اعرض المعاينة. تتحرك القطعة المحددة فقط.');
 else alignmentStatus('Choose a wall and distance, then Preview.','اختر الجدار والمسافة، ثم اعرض المعاينة.');
}
function alignmentUsable(){return !!project&&mode==='plan'&&!pendingAdd&&!$('#studio').hidden&&!!current();}
function alignFields(){
 const kind=alignmentMode(),wall=kind==='wall'?$('#plan-align-wall')?.value:null,relation=kind==='piece'?$('#plan-align-relation')?.value:null,referenceId=kind==='piece'?$('#plan-align-reference')?.value:null;
 const raw=$('#plan-align-gap')?.value??'',gap=raw.trim()===''?NaN:Number(raw);
 return {kind,wall,relation,referenceId,gap};
}
function validReference(id){return !!id&&id!==selected&&!!project?.pieces.some(p=>p.id===id);}
function refreshAlignmentReference(){
 const list=$('#plan-align-reference');if(!list||!project)return;
 const chosen=list.value,counts=new Map(),totals=new Map();
 for(const p of project.pieces)totals.set(p.type,(totals.get(p.type)||0)+1);
 list.replaceChildren(make('option',{value:''},tr('Choose reference furniture','اختر القطعة المرجعية')));
 for(const p of project.pieces){
  const n=(counts.get(p.type)||0)+1;counts.set(p.type,n);
  if(p.id===selected)continue;
  const title=(totals.get(p.type)>1?n+' · ':'')+titleFor(p)+' · '+p.w+' × '+p.h+' × '+p.d+' '+tr('mm','مم');
  list.append(make('option',{value:p.id},title));
 }
 list.value=validReference(chosen)?chosen:'';
}
function freshAlignment(a){
 const f=alignFields();
 return !!a&&alignmentUsable()&&a.ref===project&&a.id===selected&&a.kind===f.kind&&a.wall===f.wall&&a.referenceId===f.referenceId&&a.relation===f.relation&&Object.is(a.gap,f.gap)&&(a.kind!=='piece'||validReference(a.referenceId));
}
function alignmentProposal(a){return a.kind==='piece'?proposePieceAlignment(project,a.id,a.referenceId,a.relation,a.gap):proposeWallAlignment(project,a.id,a.wall,a.gap);}
function showAlignment(a){
 const r=a.result,p=current(),plan=$('#plan');if(!p)return;
 plan.querySelectorAll('.plan-align-ghost,.plan-align-reference').forEach(el=>el.remove());
 if(a.kind==='piece'){
  const reference=project.pieces.find(q=>q.id===a.referenceId&&q.id!==p.id);
  if(!reference){alignmentStatus('Choose a different reference piece. Design unchanged.','اختر قطعة مرجعية مختلفة. لم يتغيّر التصميم.',true);return;}
  const rb=bounds(reference),g=svg('g',{'class':'plan-align-reference','aria-hidden':'true','pointer-events':'none','data-reference-id':reference.id});
  const size=Math.max(42,Math.min(80,Math.min(rb.w,rb.d)*.16)),label=svg('text',{x:rb.x+rb.w/2,y:rb.z+Math.min(size,rb.d*.2),'text-anchor':'middle','dominant-baseline':'middle','font-size':size});
  label.textContent=tr('Reference','مرجع');g.append(svg('rect',{x:rb.x,y:rb.z,width:rb.w,height:rb.d,rx:8}),label);plan.append(g);
 }
 const validGap=Number.isInteger(a.gap)&&a.gap>=0&&a.gap<=1000&&(!a.relation?.startsWith('align-')||a.gap===0);
 if(!validGap){alignmentStatus('Enter a whole millimetre distance from 0 to 1000.','أدخل مسافة صحيحة بالملليمتر من ٠ إلى ١٠٠٠.',true);return;}
 const coordinates=Number.isFinite(r.x)&&Number.isFinite(r.z);
 const pos=coordinates?' X '+r.x+' · Z '+r.z+' mm.':'',posAr=coordinates?' X '+r.x+' · Z '+r.z+' مم.':'';
 if(r.valid){
  if(r.changed)alignmentStatus('Valid preview.'+pos+(a.kind==='piece'?' Reference remains fixed. Apply to move the selected piece.':' Apply to move the piece.'),'معاينة صالحة.'+posAr+(a.kind==='piece'?' تبقى القطعة المرجعية ثابتة. اختر تطبيق لنقل القطعة المحددة.':' اختر تطبيق لنقل القطعة.'));
  else alignmentStatus('Already aligned.'+pos+' No change needed.','القطعة محاذاة بالفعل.'+posAr+' لا حاجة للتعديل.');
 }else{const [en,ar]=moveReason(r);alignmentStatus(en+pos+' Design unchanged.',ar+posAr+' لم يتغيّر التصميم.',true);}
 if(!coordinates)return;
 const b=bounds(p),ghost=svg('g',{'class':'plan-align-ghost','aria-hidden':'true','pointer-events':'none','data-valid':String(r.valid),'data-x':r.x,'data-z':r.z});
 const size=Math.max(42,Math.min(85,Math.min(b.w,b.d)*.17)),rect=svg('rect',{x:r.x,y:r.z,width:b.w,height:b.d,rx:8});
 const caption=svg('text',{x:r.x+b.w/2,y:r.z+b.d/2,'text-anchor':'middle','dominant-baseline':'middle','font-size':size});
 caption.textContent=r.valid?(r.changed?tr('Preview','معاينة'):tr('Aligned','محاذاة')):tr('Conflict','تعارض');
 ghost.append(rect,caption);plan.append(ghost);
}
function refreshAlignmentWalls(field){
 if(!field||!project)return;
 const chosen=field.value,available=new Set(roomWallRuns(project.room).map(r=>r.id));
 for(const [id,en,ar] of [['notch-horizontal','Inner horizontal return · measured wall','جدار الرجوع الداخلي الأفقي · مقاس'],['notch-vertical','Inner vertical return · measured wall','جدار الرجوع الداخلي العمودي · مقاس']]){
  let option=[...field.options].find(o=>o.value===id);
  if(!available.has(id)){option?.remove();continue;}
  if(!option){option=make('option',{value:id});field.append(option);}
  option.textContent=tr(en,ar);
 }
 field.value=available.has(chosen)?chosen:'north';
}
function syncAlignment(){
 const panel=$('#plan-align-controls');if(!panel)return;
 const usable=alignmentUsable(),pieceMode=alignmentMode()==='piece';panel.hidden=!usable;
 const modeField=$('#plan-align-mode'),wallField=$('#plan-align-wall'),reference=$('#plan-align-reference'),relation=$('#plan-align-relation'),gap=$('#plan-align-gap'),preview=$('#plan-align-preview'),gapLabel=$('#plan-align-gap-label');
 $('#plan-align-wall-fields').hidden=pieceMode;$('#plan-align-piece-fields').hidden=!pieceMode;
 modeField.disabled=!usable;wallField.disabled=!usable||pieceMode;
 refreshAlignmentWalls(wallField);
 if(usable)refreshAlignmentReference();
 reference.disabled=!usable||!pieceMode||project.pieces.length<2;
 relation.disabled=!usable||!pieceMode||!validReference(reference.value);
 const matchEdge=pieceMode&&relation.value.startsWith('align-');
 if(matchEdge)gap.value='0';
 gap.disabled=!usable||matchEdge||(pieceMode&&!validReference(reference.value));
 preview.disabled=!usable||(pieceMode&&!validReference(reference.value));
 const help=$('#plan-align-help');if(help)help.textContent=pieceMode?tr('Only one axis moves; the reference piece stays in place. Directions follow the plan, even in Arabic.','يتغيّر موضع القطعة على محور واحد فقط؛ تبقى القطعة المرجعية ثابتة. الاتجاهات بحسب المخطط حتى في العربية.'):tr('Only one axis moves. Directions follow the plan, even in Arabic.','يتغيّر موضع القطعة على محور واحد فقط. الاتجاهات بحسب المخطط حتى في العربية.');
 if(gapLabel)gapLabel.textContent=pieceMode?(matchEdge?tr('Matching edges · 0 mm','حواف متطابقة · ٠ مم'):tr('Gap from reference edge (mm)','المسافة عن حافة القطعة المرجعية (مم)')):tr('Gap from wall (mm)','المسافة عن الجدار (مم)');
 if(!usable){clearAlignment();return;}
 if(alignment&&!freshAlignment(alignment))clearAlignment();
 if(alignment){showAlignment(alignment);$('#plan-align-apply').disabled=!(alignment.result.valid&&alignment.result.changed);}
 else {$('#plan-align-apply').disabled=true;if(pieceMode&&project.pieces.length<2)alignmentStatus('Add another furniture piece to use reference alignment.','أضف قطعة أثاث أخرى لاستخدام المحاذاة المرجعية.');}
}
for(const selector of ['#plan-align-mode','#plan-align-wall','#plan-align-reference','#plan-align-relation','#plan-align-gap'])for(const event of ['input','change'])$(selector)?.addEventListener(event,()=>{clearAlignment();if(selector!=='#plan-align-gap')syncAlignment();});
$('#plan-align-controls')?.addEventListener('toggle',e=>{if(!e.currentTarget.open)clearAlignment();else resetGroup(true);});
$('#plan-align-preview')?.addEventListener('click',()=>{
 if(!alignmentUsable())return;
 resetGroup(true);cancelPlanDrag();moveMode=false;syncPlanMove();
 const fields=alignFields(),p=current();
 if(fields.kind==='piece'&&!validReference(fields.referenceId)){clearAlignment();return;}
 const proposed={ref:project,id:p.id,...fields};proposed.result=alignmentProposal(proposed);alignment=proposed;
 syncAlignment();
});
$('#plan-align-apply')?.addEventListener('click',()=>{
 const a=alignment;if(!freshAlignment(a)||!a.result.valid||!a.result.changed){clearAlignment();return;}
 const r=alignmentProposal(a);
 if(!r.valid||!r.changed||r.x!==a.result.x||r.z!==a.result.z){clearAlignment();alignmentStatus('Preview expired. Design unchanged.','انتهت صلاحية المعاينة. لم يتغيّر التصميم.',true);return;}
 clearAlignment();
 if(edit({op:'update',id:a.id,patch:{x:r.x,z:r.z}})){
  const pos=' X '+r.x+' · Z '+r.z+' mm.',posAr=' X '+r.x+' · Z '+r.z+' مم.';
  alignmentStatus('Furniture aligned.'+pos+(a.kind==='piece'?' Reference unchanged.':''),'تمت محاذاة القطعة.'+posAr+(a.kind==='piece'?' القطعة المرجعية لم تتغيّر.':''));
  status('Furniture aligned.'+pos,'تمت محاذاة القطعة.'+posAr);
 }
});
// Transient multi-selection, never a persistent group or AI action.
function groupStatus(en,ar,error=false){const el=$('#plan-group-status');if(el){el.textContent=tr(en,ar);el.dataset.error=String(error);}}
const groupUsable=()=>!!project&&mode==='plan'&&!pendingAdd&&!$('#studio').hidden&&project.pieces.length>=2;
const groupBoxes=()=>Array.from($('#plan-group-pieces')?.querySelectorAll('input[data-piece-id]')??[]);
function clearGroupPreview(){groupPreview=null;$('#plan')?.querySelectorAll('.plan-group-ghost').forEach(el=>el.remove());const apply=$('#plan-group-apply');if(apply)apply.disabled=true;}
function resetGroup(close=false){
 groupPicking=false;clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();clearGroupPreview();groupIds.clear();groupListRef=null;
 $('#plan')?.querySelectorAll('.plan-group-member').forEach(el=>el.remove());
 for(const input of groupBoxes())input.checked=false;
 const panel=$('#plan-group-controls');if(panel&&close)panel.open=false;
 for(const id of ['#plan-group-dx','#plan-group-dz']){const input=$(id);if(input)input.value='0';}
 groupStatus('Choose at least two pieces and enter the exact movement.','اختر قطعتين على الأقل وأدخل مقدار النقل بدقة.');
 syncGroupButtons();
}
function syncGroupPickUI(){
 const panel=$('#plan-group-controls'),toggle=$('#plan-group-pick-toggle'),banner=$('#plan-group-pick-banner'),clear=$('#plan-group-clear-members');if(!toggle||!banner)return;
 const enabled=groupUsable()&&!!panel?.open&&designVisible();
 if(!enabled)groupPicking=false;
 toggle.disabled=!enabled;toggle.setAttribute('aria-pressed',String(groupPicking));
 clear.disabled=!groupUsable()||!panel?.open||!groupIds.size;
 banner.hidden=!groupPicking;
 $('#plan-group-pick-banner-text').textContent=tr(groupIds.size+' of 20 selected · Tap furniture to select or deselect.',groupIds.size+' من ٢٠ محددة · المس الأثاث لتحديده أو إلغاء تحديده.');
 const plan=$('#plan');plan.dataset.groupPicking=String(groupPicking);
 for(const g of plan.querySelectorAll('[data-piece]'))g.setAttribute('aria-pressed',String(groupPicking?groupIds.has(g.dataset.piece):g.dataset.piece===selected));
}
function changeGroupMembership(id,checked){
 if(!groupUsable()||!$('#plan-group-controls')?.open||!project.pieces.some(p=>p.id===id))return false;
 if(checked&&groupIds.size>=20&&!groupIds.has(id)){for(const box of groupBoxes())box.checked=groupIds.has(box.dataset.pieceId);syncGroup();return false;}
 checked?groupIds.add(id):groupIds.delete(id);
 for(const box of groupBoxes())box.checked=groupIds.has(box.dataset.pieceId);
 clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();clearGroupPreview();syncGroup();return true;
}
function pickGroupPiece(id){
 if(!groupPicking)return false;
 if(!groupUsable()||!designVisible()||!$('#plan-group-controls')?.open){syncGroupPickUI();return false;}
 if(id&&!changeGroupMembership(id,!groupIds.has(id)))$('#plan-group-pick-banner-text').textContent=tr('20 piece limit. Deselect one before adding another.','الحد الأقصى ٢٠ قطعة. ألغِ تحديد قطعة قبل إضافة أخرى.');
 return true;
}
$('#plan-group-pick-toggle')?.addEventListener('click',()=>{
 if(!groupUsable()||!designVisible()||!$('#plan-group-controls').open)return;
 groupPicking=!groupPicking;syncGroupPickUI();
 if(groupPicking)$('#plan-group-pick-banner').scrollIntoView({block:'start',behavior:'auto'});
});
$('#plan-group-pick-exit')?.addEventListener('click',()=>{groupPicking=false;syncGroupPickUI();$('#plan-group-pick-toggle')?.focus({preventScroll:false});});
$('#plan-group-clear-members')?.addEventListener('click',()=>{
 if(!groupUsable()||!$('#plan-group-controls').open)return;
 groupIds.clear();for(const box of groupBoxes())box.checked=false;
 clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();clearGroupPreview();syncGroup();
});
function groupFields(){
 const read=id=>{const v=$(id)?.value??'';return v.trim()===''?NaN:Number(v);};
 return {ids:groupBoxes().filter(el=>el.checked).map(el=>el.dataset.pieceId),dx:read('#plan-group-dx'),dz:read('#plan-group-dz')};
}
const validGroupDelta=n=>Number.isInteger(n)&&Math.abs(n)<=20000;
function clearGroupFinishPreview(){groupFinishPreview=null;const apply=$('#plan-group-finish-apply');if(apply)apply.disabled=true;}
function freshGroupFinish(a){const f=groupFields(),finish=$('#plan-group-finish')?.value;return !!a&&groupUsable()&&$('#plan-group-controls')?.open&&a.ref===project&&a.primary===selected&&a.finish===finish&&a.ids.length===f.ids.length&&a.ids.every((id,i)=>id===f.ids[i]);}
function syncGroupFinish(){
 const select=$('#plan-group-finish'),preview=$('#plan-group-finish-preview'),apply=$('#plan-group-finish-apply'),line=$('#plan-group-finish-status');if(!select||!preview||!apply||!line)return;
 const n=groupFields().ids.length,eligible=groupUsable()&&$('#plan-group-controls')?.open&&n>=2&&n<=20;select.disabled=preview.disabled=!eligible;
 if(groupFinishPreview&&!freshGroupFinish(groupFinishPreview))clearGroupFinishPreview();
 const a=groupFinishPreview,r=a?.result;apply.disabled=!(eligible&&r?.valid&&r.changed);
 const swatches=$('#plan-group-finish-swatches'),changes=$('#plan-group-finish-changes');
 swatches?.setAttribute('aria-label',tr('Base finish swatches','عينات التشطيب الأساسي'));
 for(const button of swatches?.querySelectorAll('[data-group-finish-swatch]')??[]){button.disabled=!eligible;button.setAttribute('aria-pressed',String(button.dataset.groupFinishSwatch===select.value));}
 if(changes){changes.replaceChildren();changes.hidden=!(r?.valid&&r.changed);if(!changes.hidden){for(const c of r.changes){const p=project.pieces.find(p=>p.id===c.id);if(!p)continue;const row=make('li',{'data-group-finish-change':c.id}),label=make('span',{},titleFor(p)),before=finishes[String(c.before).replace(/^m-/,'')],after=finishes[c.after];row.append(label,make('b',{},tr(before?.[0]??c.before,before?.[1]??c.before)+' → '+tr(after?.[0]??c.after,after?.[1]??c.after)));changes.append(row);}}}
 line.removeAttribute('data-before-jod');line.removeAttribute('data-after-jod');line.removeAttribute('data-price-delta');line.removeAttribute('data-changed-count');
 if(!r){line.textContent=tr('Choose 2–20 pieces, then preview the proposed base finish.','اختر من ٢ إلى ٢٠ قطعة، ثم عاين التشطيب الأساسي المقترح.');return;}
 if(!r.valid){line.textContent=tr('Finish preview unavailable. No furniture was changed.','معاينة التشطيب غير متاحة. لم يتغيّر أي أثاث.');return;}
 line.dataset.beforeJod=String(r.beforeJOD);line.dataset.afterJod=String(r.afterJOD);line.dataset.priceDelta=String(r.deltaJOD);line.dataset.changedCount=String(r.changes.length);
 line.textContent=tr(r.changes.length+' of '+a.ids.length+' pieces change · Priced subtotal: ',r.changes.length+' من '+a.ids.length+' قطعة ستتغيّر · المجموع المسعّر: ')+money(r.beforeJOD)+' → '+money(r.afterJOD)+' ('+(r.deltaJOD>0?'+':r.deltaJOD<0?'−':'')+money(Math.abs(r.deltaJOD))+') · '+tr('Provisional reference only; supplier and site exclusions remain. Full budget fit is not confirmed.','مرجع مبدئي فقط؛ تبقى استثناءات المورد والموقع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.')+(r.quoteIncomplete?' '+tr('Unquoted or excluded items remain.','تبقى عناصر غير مسعّرة أو مستثناة.'):'')+(!r.changed?' '+tr('No change needed.','لا حاجة للتغيير.'):'');
}
function clearGroupDistributionPreview(){groupDistributionPreview=null;$('#plan')?.querySelectorAll('.plan-distribution-ghost').forEach(el=>el.remove());const apply=$('#plan-group-distribution-apply');if(apply)apply.disabled=true;}
function freshGroupDistribution(a){const f=groupFields();return !!a&&groupUsable()&&$('#plan-group-controls')?.open&&a.ref===project&&a.primary===selected&&a.axis===$('#plan-group-distribution-axis').value&&a.ids.length===f.ids.length&&a.ids.every((id,i)=>id===f.ids[i]);}
function syncGroupDistribution(){
 const axis=$('#plan-group-distribution-axis'),preview=$('#plan-group-distribution-preview'),apply=$('#plan-group-distribution-apply'),line=$('#plan-group-distribution-status');if(!axis||!preview||!apply||!line)return;
 const n=groupFields().ids.length,eligible=groupUsable()&&$('#plan-group-controls')?.open&&n>=3&&n<=20;axis.disabled=preview.disabled=!eligible;
 if(groupDistributionPreview&&!freshGroupDistribution(groupDistributionPreview))clearGroupDistributionPreview();
 const a=groupDistributionPreview,r=a?.result;apply.disabled=!(eligible&&r?.valid&&r.changed);line.removeAttribute('data-gaps');line.dataset.valid=String(!!r?.valid);
 if(!r){line.textContent=tr('Choose 3–20 pieces to preview measured spacing.','اختر من ٣ إلى ٢٠ قطعة لمعاينة التباعد المقاس.');return;}
 if(!r.valid){const reasons={AMBIGUOUS_ORDER:['Some selected pieces share the same coordinate on this axis. Choose another axis or selection.','بعض القطع المحددة لها الإحداثي نفسه على هذا المحور. اختر محوراً أو قطعاً أخرى.'],INSUFFICIENT_SPAN:['The anchored span is too short for non-overlapping projected gaps.','المسافة بين القطعتين المثبتتين أقصر من أن تسمح بفجوات إسقاطية دون تداخل.'],PLACEMENT_BLOCKED:['Projected positions conflict with the room, measured openings, columns or other furniture.','المواضع المقترحة تتعارض مع الغرفة أو الفتحات المقاسة أو الأعمدة أو الأثاث الآخر.']};line.textContent=tr(...(reasons[r.reason]??['Distribution is unavailable for the selected pieces.','التوزيع غير متاح للقطع المحددة.']))+' '+tr('The design is unchanged.','لم يتغيّر التصميم.');return;}
 line.dataset.gaps=JSON.stringify(r.gaps);line.textContent=tr('Projected edge gaps in physical order: ','الفجوات الإسقاطية بين الحواف بالترتيب الفعلي: ')+r.gaps.join(' / ')+' '+tr('mm. Anchors stay fixed. Actual access, hardware operation and fabrication require review.','مم. تبقى القطعتان الطرفيتان ثابتتين. يلزم مراجعة الوصول الفعلي وحركة الإكسسوارات والتصنيع.')+(r.changed?'':' '+tr('Already distributed. No change needed.','التوزيع متساوٍ بالفعل. لا حاجة للتغيير.'));
}
function drawGroupDistribution(plan){const r=groupDistributionPreview?.result;if(!r)return;for(const m of r.moves){const p=project.pieces.find(p=>p.id===m.id);if(!p)continue;const b=bounds(p),ghost=svg('g',{class:'plan-distribution-ghost','data-piece-id':m.id,'data-valid':String(r.valid),'data-x':m.x,'data-z':m.z,'aria-hidden':'true','pointer-events':'none'});ghost.append(svg('rect',{x:m.x,y:m.z,width:b.w,height:b.d,rx:8}));plan.append(ghost);}}
function clearGroupEdgePreview(){groupEdgePreview=null;$('#plan')?.querySelectorAll('.plan-group-edge-ghost').forEach(el=>el.remove());const apply=$('#plan-group-edge-apply');if(apply)apply.disabled=true;}
function freshGroupEdge(a){const f=groupFields();return !!a&&groupUsable()&&$('#plan-group-controls')?.open&&a.ref===project&&a.primary===selected&&a.referenceId===$('#plan-group-edge-reference').value&&a.edge===$('#plan-group-edge').value&&a.ids.length===f.ids.length&&a.ids.every((id,i)=>id===f.ids[i]);}
function syncGroupEdge(){
 const reference=$('#plan-group-edge-reference'),edge=$('#plan-group-edge'),preview=$('#plan-group-edge-preview'),apply=$('#plan-group-edge-apply'),line=$('#plan-group-edge-status');if(!reference||!edge||!preview||!apply||!line)return;
 const ids=groupFields().ids,eligible=groupUsable()&&$('#plan-group-controls')?.open&&ids.length>=2&&ids.length<=20,old=reference.value;reference.replaceChildren(make('option',{value:''},tr('Choose fixed reference','اختر القطعة المرجعية الثابتة')));
 for(const id of ids){const p=project?.pieces.find(p=>p.id===id),box=groupBoxes().find(e=>e.dataset.pieceId===id);if(p)reference.append(make('option',{value:id},box?.closest('label')?.innerText||titleFor(p)));}
 reference.value=ids.includes(old)?old:ids.includes(selected)?selected:'';
 reference.disabled=edge.disabled=!eligible;preview.disabled=!eligible||!reference.value;
 if(groupEdgePreview&&!freshGroupEdge(groupEdgePreview))clearGroupEdgePreview();
 const a=groupEdgePreview,r=a?.result;apply.disabled=!(eligible&&r?.valid&&r.changed);line.removeAttribute('data-edge-coordinate');line.dataset.valid=String(!!r?.valid);
 if(!r){line.textContent=tr('Choose 2–20 pieces and a fixed reference, then preview alignment.','اختر من ٢ إلى ٢٠ قطعة وقطعة مرجعية ثابتة، ثم عاين المحاذاة.');return;}
 if(!r.valid){line.textContent=tr('Aligned positions conflict with measured room, openings, columns or furniture. No pieces moved.','تتعارض المحاذاة مع الغرفة المقاسة أو الفتحات أو الأعمدة أو الأثاث. لم تتحرك أي قطعة.');return;}
 line.dataset.edgeCoordinate=String(r.coordinate);line.textContent=tr('Target physical edge at ','الحافة الفعلية المستهدفة عند ')+(['west','east'].includes(r.edge)?'X ':'Z ')+r.coordinate+' '+tr('mm. Fixed reference unchanged; other coordinate unchanged. Modeled fit, not certified operational clearance.','مم. القطعة المرجعية والإحداثي الآخر دون تغيير. ملاءمة النموذج، وليست خلوص حركة معتمداً.')+(r.changed?'':' '+tr('Already aligned. No change needed.','المحاذاة موجودة بالفعل. لا حاجة للتغيير.'));
}
function drawGroupEdge(plan){const r=groupEdgePreview?.result;if(!r)return;for(const m of r.moves){const p=project.pieces.find(p=>p.id===m.id);if(!p)continue;const b=bounds(p),ghost=svg('g',{class:'plan-group-edge-ghost','data-piece-id':m.id,'data-reference':String(m.id===r.referenceId),'data-valid':String(r.valid),'data-x':m.x,'data-z':m.z,'aria-hidden':'true','pointer-events':'none'});ghost.append(svg('rect',{x:m.x,y:m.z,width:b.w,height:b.d,rx:8}));plan.append(ghost);}}
function clearGroupCopyPreview(){groupCopyPreview=null;$('#plan')?.querySelectorAll('.plan-group-copy-ghost').forEach(el=>el.remove());const apply=$('#plan-group-copy-apply');if(apply)apply.disabled=true;}
function freshGroupCopy(a){const f=groupFields();return !!a&&groupUsable()&&$('#plan-group-controls')?.open&&a.ref===project&&a.primary===selected&&a.dx===f.dx&&a.dz===f.dz&&a.ids.length===f.ids.length&&a.ids.every((id,i)=>id===f.ids[i]);}
function syncGroupCopy(){
 const preview=$('#plan-group-copy-preview'),apply=$('#plan-group-copy-apply'),line=$('#plan-group-copy-status');if(!preview||!apply||!line)return;
 const f=groupFields(),n=f.ids.length,eligible=groupUsable()&&$('#plan-group-controls')?.open&&n>=2&&n<=20&&validGroupDelta(f.dx)&&validGroupDelta(f.dz)&&!!(f.dx||f.dz);preview.disabled=!eligible;
 if(groupCopyPreview&&!freshGroupCopy(groupCopyPreview))clearGroupCopyPreview();
 const a=groupCopyPreview,r=a?.result;apply.disabled=!(eligible&&r?.valid);line.dataset.valid=String(!!r?.valid);for(const k of ['beforeJod','afterJod','priceDelta','copyCount'])delete line.dataset[k];
 if(!r){line.textContent=tr('Choose at least two pieces and nonzero measured offsets, then preview the copy.','اختر قطعتين على الأقل وإزاحات مقاسة غير صفرية، ثم عاين النسخ.');return;}
 if(!r.valid){line.textContent=tr('Exact group copy blocked by measured room or furniture, component count or invalid IDs. Nothing was added or moved.','تعذّر نسخ المجموعة بدقة بسبب الغرفة المقاسة أو الأثاث أو عدد القطع أو المعرفات غير الصالحة. لم تُضف أو تُحرّك أي قطعة.');return;}
 Object.assign(line.dataset,{beforeJod:String(r.beforeJOD),afterJod:String(r.afterJOD),priceDelta:String(r.deltaJOD),copyCount:String(r.copies.length)});
 line.textContent=tr(r.copies.length+' proposed copies · priced subtotal ',r.copies.length+' نسخ مقترحة · المجموع المسعّر ')+money(r.beforeJOD)+' → '+money(r.afterJOD)+' ('+(r.deltaJOD<0?'−':'+')+money(Math.abs(r.deltaJOD))+') · '+tr('Originals remain. Provisional reference; supplier, site and other exclusions remain. No full budget fit claimed.','تبقى القطع الأصلية. مرجع مبدئي؛ تبقى استثناءات المورد والموقع وغيرها. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.')+(r.quoteIncomplete?' '+tr('Unquoted items remain.','تبقى عناصر غير مسعّرة.'):'');
}
function drawGroupCopy(plan){const r=groupCopyPreview?.result;if(!r)return;for(const c of r.copies){const p=c.piece,b=bounds(p),ghost=svg('g',{class:'plan-group-copy-ghost','data-source-id':c.sourceId,'data-copy-id':p.id,'data-valid':String(r.valid),'data-x':p.x,'data-z':p.z,'pointer-events':'none','aria-hidden':'true'}),text=svg('text',{x:b.x+b.w/2,y:b.z+b.d/2,'text-anchor':'middle','dominant-baseline':'middle','font-size':Math.max(42,Math.min(78,Math.min(b.w,b.d)*.15))});text.textContent=r.valid?tr('Copy','نسخة'):tr('Conflict','تعارض');ghost.append(svg('rect',{x:b.x,y:b.z,width:b.w,height:b.d,rx:8}),text);plan.append(ghost);}}
function clearGroupRotationPreview(){groupRotationPreview=null;$('#plan')?.querySelectorAll('.plan-group-rotation-ghost,.plan-group-rotation-center').forEach(el=>el.remove());const apply=$('#plan-group-rotation-apply');if(apply)apply.disabled=true;}
function freshGroupRotation(a){const f=groupFields();return !!a&&groupUsable()&&$('#plan-group-controls')?.open&&a.ref===project&&a.primary===selected&&a.delta===Number($('#plan-group-rotation-delta').value)&&a.ids.length===f.ids.length&&a.ids.every((id,i)=>id===f.ids[i]);}
function syncGroupRotation(){
 const delta=$('#plan-group-rotation-delta'),preview=$('#plan-group-rotation-preview'),apply=$('#plan-group-rotation-apply'),line=$('#plan-group-rotation-status');if(!delta||!preview||!apply||!line)return;
 const n=groupFields().ids.length,eligible=groupUsable()&&$('#plan-group-controls')?.open&&n>=2&&n<=20;delta.disabled=preview.disabled=!eligible;
 if(groupRotationPreview&&!freshGroupRotation(groupRotationPreview))clearGroupRotationPreview();
 const a=groupRotationPreview,r=a?.result;apply.disabled=!(eligible&&r?.valid&&r.changed);line.dataset.valid=String(!!r?.valid);for(const k of ['centerX','centerZ','priceDelta'])delete line.dataset[k];
 if(!r){line.textContent=tr('Choose 2–20 pieces and preview their exact rotation.','اختر من قطعتين إلى ٢٠ قطعة، ثم عاين دورانها الدقيق.');return;}
 if(!r.valid){line.textContent=r.reason==='FRACTIONAL_CENTER'?tr('Exact group rotation requires half-millimetre positions. Nothing was rounded or changed. Choose a different angle or group.','يتطلب دوران المجموعة الدقيق مواضع بنصف المليمتر. لم يتم تقريب أو تغيير شيء. اختر زاوية أو مجموعة أخرى.'):tr('Rotated group conflicts with the measured room, openings, columns, wall contact or furniture. Nothing changed.','تتعارض المجموعة بعد الدوران مع الغرفة المقاسة أو الفتحات أو الأعمدة أو تماس الجدار أو الأثاث. لم يتغيّر شيء.');return;}
 Object.assign(line.dataset,{centerX:String(r.center.x),centerZ:String(r.center.z),priceDelta:String(r.deltaJOD)});
 line.textContent=tr('Fixed center X ','المركز الثابت X ')+r.center.x+' · Z '+r.center.z+' '+tr('mm · ', 'مم · ')+tr('Priced subtotal ','المجموع المسعّر ')+money(r.beforeJOD)+' → '+money(r.afterJOD)+' · '+tr('Modeled fit only; hardware operation and site/factory review remain separate.','ملاءمة النموذج فقط؛ تبقى حركة الإكسسوارات ومراجعة الموقع والمصنع منفصلة.')+(r.quoteIncomplete?' '+tr('Unquoted/excluded items remain.','تبقى عناصر غير مسعّرة أو مستثناة.'):'');
}
function drawGroupRotation(plan){const r=groupRotationPreview?.result;if(!r)return;for(const m of r.moves){const p=project.pieces.find(p=>p.id===m.id);if(!p)continue;const b=bounds({...p,rotation:m.rotation}),ghost=svg('g',{class:'plan-group-rotation-ghost','data-piece-id':m.id,'data-valid':String(r.valid),'data-x':m.x,'data-z':m.z,'data-rotation':m.rotation,'aria-hidden':'true','pointer-events':'none'});ghost.append(svg('rect',{x:m.x,y:m.z,width:b.w,height:b.d,rx:8}));plan.append(ghost);}if(r.center)plan.append(svg('circle',{cx:r.center.x,cy:r.center.z,r:30,class:'plan-group-rotation-center','pointer-events':'none','aria-hidden':'true'}));}
function syncGroupButtons(){
 const f=groupFields(),n=f.ids.length,el=$('#plan-group-count'),panel=$('#plan-group-controls');
 if(el)el.textContent=tr(n+' selected · 2–20 pieces',n+' قطعة محددة · من ٢ إلى ٢٠');
 for(const box of groupBoxes())box.disabled=!box.checked&&n>=20;
 for(const id of ['#plan-group-dx','#plan-group-dz']){const input=$(id);if(input)input.disabled=!groupUsable()||!panel?.open||n<2||n>20;}
 const preview=$('#plan-group-preview');if(preview)preview.disabled=!groupUsable()||!panel?.open||n<2||n>20||!validGroupDelta(f.dx)||!validGroupDelta(f.dz);
 syncGroupRotation();syncGroupCopy();syncGroupEdge();syncGroupDistribution();syncGroupFinish();syncGroupPickUI();
}
function freshGroup(a){
 const f=groupFields();
 return !!a&&groupUsable()&&$('#plan-group-controls')?.open&&a.ref===project&&a.primary===selected&&a.ids.length===f.ids.length&&a.ids.every((id,i)=>id===f.ids[i])&&Object.is(a.dx,f.dx)&&Object.is(a.dz,f.dz);
}
function drawGroup(){
 const plan=$('#plan');plan.querySelectorAll('.plan-group-member,.plan-group-ghost,.plan-distribution-ghost,.plan-group-edge-ghost,.plan-group-copy-ghost,.plan-group-rotation-ghost,.plan-group-rotation-center').forEach(el=>el.remove());
 if(!groupUsable()||!$('#plan-group-controls')?.open)return;
 for(const id of groupIds){
  const p=project.pieces.find(p=>p.id===id);if(!p)continue;
  const b=bounds(p),member=svg('g',{class:'plan-group-member','data-piece-id':id,'aria-hidden':'true','pointer-events':'none'});
  member.append(svg('rect',{x:b.x,y:b.z,width:b.w,height:b.d,rx:8}));plan.append(member);
 }
 drawGroupRotation(plan);drawGroupCopy(plan);drawGroupEdge(plan);drawGroupDistribution(plan);
 if(!groupPreview)return;
 const r=groupPreview.result;
 for(const m of r.moves){
  const p=project.pieces.find(p=>p.id===m.id);if(!p||!Number.isFinite(m.x)||!Number.isFinite(m.z))continue;
  const b=bounds(p),ghost=svg('g',{class:'plan-group-ghost','data-piece-id':m.id,'data-valid':String(r.valid),'data-x':m.x,'data-z':m.z,'aria-hidden':'true','pointer-events':'none'});
  const t=svg('text',{x:m.x+b.w/2,y:m.z+b.d/2,'text-anchor':'middle','dominant-baseline':'middle','font-size':Math.max(42,Math.min(78,Math.min(b.w,b.d)*.15))});
  t.textContent=r.valid?(r.changed?tr('Preview','معاينة'):tr('Unchanged','دون تغيير')):tr('Conflict','تعارض');
  ghost.append(svg('rect',{x:m.x,y:m.z,width:b.w,height:b.d,rx:8}),t);plan.append(ghost);
 }
 const count=groupPreview.ids.length;
 if(r.valid)groupStatus(r.changed?'Valid preview. Apply to move all '+count+' selected pieces together.':'No movement needed. Design unchanged.',r.changed?'معاينة صالحة. اختر تطبيق لنقل '+count+' قطعة محددة معاً.':'لا حاجة للنقل. لم يتغيّر التصميم.');
 else {const [en,ar]=moveReason(r);groupStatus(en+' None of the pieces will move.',ar+' لن تُنقل أي قطعة.',true);}
 $('#plan-group-apply').disabled=!(r.valid&&r.changed);
}
function syncGroup(){
 const panel=$('#plan-group-controls'),list=$('#plan-group-pieces');if(!panel||!list)return;
 panel.hidden=!groupUsable();
 if(!groupUsable()){if(panel.open||groupIds.size||groupPreview||groupDistributionPreview||groupEdgePreview||groupCopyPreview||groupRotationPreview)resetGroup(true);syncGroupButtons();return;}
 if(groupListRef!==project||groupListLang!==lang){
  groupListRef=project;groupListLang=lang;const counts=new Map(),totals=new Map();
  for(const p of project.pieces)totals.set(p.type,(totals.get(p.type)||0)+1);
  list.replaceChildren();
  for(const p of project.pieces){
   const n=(counts.get(p.type)||0)+1;counts.set(p.type,n);
   const label=make('label',{class:'plan-group-option'}),box=make('input',{type:'checkbox','data-piece-id':p.id});
   box.checked=groupIds.has(p.id);
   label.append(box,make('span',{},(totals.get(p.type)>1?n+' · ':'')+titleFor(p)+' · '+p.w+' × '+p.h+' × '+p.d+' '+tr('mm','مم')));list.append(label);
  }
 }
 if(groupPreview&&!freshGroup(groupPreview))clearGroupPreview();
 if(!groupPreview)groupStatus('Choose at least two pieces and enter the exact movement.','اختر قطعتين على الأقل وأدخل مقدار النقل بدقة.');
 syncGroupButtons();drawGroup();
}
$('#plan-group-controls')?.addEventListener('toggle',e=>{
 if(!e.currentTarget.open){resetGroup();return;}
 if(!groupUsable()){resetGroup(true);return;}
 cancelPlanDrag();moveMode=false;syncPlanMove();clearAlignment();
 const align=$('#plan-align-controls');if(align)align.open=false;
 if(current())groupIds.add(current().id);
 groupListRef=null;syncGroup();
});
$('#plan-group-pieces')?.addEventListener('change',e=>{
 const box=e.target.closest('input[data-piece-id]');if(!box||!groupUsable())return;
 if(!changeGroupMembership(box.dataset.pieceId,box.checked))box.checked=groupIds.has(box.dataset.pieceId);
});
for(const id of ['#plan-group-dx','#plan-group-dz'])for(const event of ['input','change'])$(id)?.addEventListener(event,()=>{clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();clearGroupPreview();syncGroup();});
$('#plan-group-preview')?.addEventListener('click',()=>{
 clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();
 if(!groupUsable()||!$('#plan-group-controls').open)return;
 cancelPlanDrag();moveMode=false;syncPlanMove();clearAlignment();
 const f=groupFields();if(f.ids.length<2||f.ids.length>20||!validGroupDelta(f.dx)||!validGroupDelta(f.dz)){clearGroupPreview();syncGroup();return;}
 groupIds=new Set(f.ids);groupPreview={ref:project,primary:selected,...f,result:proposeGroupMove(project,f.ids,f.dx,f.dz)};syncGroup();
});
$('#plan-group-rotation-delta')?.addEventListener('change',()=>{clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();clearGroupPreview();syncGroup();});
$('#plan-group-rotation-preview')?.addEventListener('click',()=>{if(!groupUsable()||!$('#plan-group-controls').open)return;clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();clearGroupPreview();const f=groupFields(),delta=Number($('#plan-group-rotation-delta').value);groupRotationPreview={ref:project,primary:selected,ids:f.ids,delta,result:proposeGroupRotation(project,f.ids,delta)};syncGroup();});
$('#plan-group-rotation-apply')?.addEventListener('click',()=>{const a=groupRotationPreview;if(!freshGroupRotation(a)||!a.result.valid||!a.result.changed){clearGroupRotationPreview();syncGroup();return;}const r=proposeGroupRotation(project,a.ids,a.delta);if(!r.valid||!r.changed||JSON.stringify(r.nextProject)!==JSON.stringify(a.result.nextProject)){clearGroupRotationPreview();syncGroup();status('Group rotation preview expired. Design unchanged.','انتهت صلاحية معاينة دوران المجموعة. لم يتغيّر التصميم.',true);return;}try{commit(r.nextProject);status('Exact group rotation applied in one revision.','تم تطبيق دوران المجموعة الدقيق في مراجعة واحدة.');}catch{clearGroupRotationPreview();syncGroup();status('Group rotation not applied. Design unchanged.','لم يُطبّق دوران المجموعة. لم يتغيّر التصميم.',true);}});
$('#plan-group-copy-preview')?.addEventListener('click',()=>{if(!groupUsable()||!$('#plan-group-controls').open)return;clearGroupRotationPreview();clearGroupPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();const f=groupFields();if(!validGroupDelta(f.dx)||!validGroupDelta(f.dz)||f.ids.length<2||f.ids.length>20||!f.dx&&!f.dz){clearGroupCopyPreview();syncGroup();return;}const newIds=f.ids.map(()=>uid());groupCopyPreview={ref:project,primary:selected,ids:f.ids,dx:f.dx,dz:f.dz,newIds,result:proposeGroupCopy(project,f.ids,newIds,f.dx,f.dz)};syncGroup();});
$('#plan-group-copy-apply')?.addEventListener('click',()=>{const a=groupCopyPreview;if(!freshGroupCopy(a)||!a.result.valid){clearGroupCopyPreview();syncGroup();return;}const r=proposeGroupCopy(project,a.ids,a.newIds,a.dx,a.dz);if(!r.valid||JSON.stringify(r.nextProject)!==JSON.stringify(a.result.nextProject)){clearGroupCopyPreview();syncGroup();status('Copy preview expired. Design unchanged.','انتهت صلاحية معاينة النسخ. لم يتغيّر التصميم.',true);return;}try{commit(r.nextProject);status('Exact group copy added in one revision. Originals remain.','تم نسخ المجموعة بدقة في مراجعة واحدة. بقيت القطع الأصلية.');}catch{clearGroupCopyPreview();syncGroup();status('Group copy not applied. Design unchanged.','لم تُنسخ المجموعة. لم يتغيّر التصميم.',true);}});
for(const id of ['#plan-group-edge-reference','#plan-group-edge'])$(id)?.addEventListener('change',()=>{clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();clearGroupPreview();syncGroup();});
$('#plan-group-edge-preview')?.addEventListener('click',()=>{if(!groupUsable()||!$('#plan-group-controls').open)return;clearGroupRotationPreview();clearGroupCopyPreview();clearGroupPreview();clearGroupDistributionPreview();clearGroupFinishPreview();const f=groupFields(),referenceId=$('#plan-group-edge-reference').value,edge=$('#plan-group-edge').value;groupEdgePreview={ref:project,primary:selected,ids:f.ids,referenceId,edge,result:proposeGroupEdgeAlignment(project,f.ids,referenceId,edge)};syncGroup();});
$('#plan-group-edge-apply')?.addEventListener('click',()=>{const a=groupEdgePreview;if(!freshGroupEdge(a)||!a.result.valid||!a.result.changed){clearGroupEdgePreview();syncGroup();return;}const r=proposeGroupEdgeAlignment(project,a.ids,a.referenceId,a.edge);if(!r.valid||!r.changed||JSON.stringify(r.nextProject)!==JSON.stringify(a.result.nextProject)){clearGroupEdgePreview();syncGroup();status('Group alignment preview expired. Design unchanged.','انتهت صلاحية معاينة محاذاة المجموعة. لم يتغيّر التصميم.',true);return;}try{commit(r.nextProject);status('Group alignment applied in one revision.','تم تطبيق محاذاة المجموعة في مراجعة واحدة.');}catch{clearGroupEdgePreview();syncGroup();status('Group alignment not applied. Design unchanged.','لم تُطبّق محاذاة المجموعة. لم يتغيّر التصميم.',true);}});
$('#plan-group-distribution-axis')?.addEventListener('change',()=>{clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupPreview();clearGroupFinishPreview();syncGroup();});
$('#plan-group-distribution-preview')?.addEventListener('click',()=>{if(!groupUsable()||!$('#plan-group-controls').open)return;clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupPreview();clearGroupFinishPreview();const f=groupFields(),axis=$('#plan-group-distribution-axis').value;groupDistributionPreview={ref:project,primary:selected,ids:f.ids,axis,result:proposeGroupDistribution(project,f.ids,axis)};syncGroup();});
$('#plan-group-distribution-apply')?.addEventListener('click',()=>{const a=groupDistributionPreview;if(!freshGroupDistribution(a)||!a.result.valid||!a.result.changed){clearGroupDistributionPreview();syncGroup();return;}const r=proposeGroupDistribution(project,a.ids,a.axis);if(!r.valid||!r.changed||JSON.stringify(r.nextProject)!==JSON.stringify(a.result.nextProject)){clearGroupDistributionPreview();syncGroup();status('Distribution preview expired. Design unchanged.','انتهت صلاحية معاينة التوزيع. لم يتغيّر التصميم.',true);return;}try{commit(r.nextProject);status('Group distribution applied in one design revision.','تم تطبيق توزيع المجموعة في مراجعة تصميم واحدة.');}catch{clearGroupDistributionPreview();syncGroup();status('Distribution not applied. Design unchanged.','لم يُطبّق التوزيع. لم يتغيّر التصميم.',true);}});
for(const b of $$('#plan-group-finish-swatches [data-group-finish-swatch]'))b.addEventListener('click',()=>{if(b.disabled)return;const select=$('#plan-group-finish');select.value=b.dataset.groupFinishSwatch;select.dispatchEvent(new Event('change',{bubbles:true}));});
$('#plan-group-finish')?.addEventListener('change',()=>{clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupFinishPreview();clearGroupPreview();syncGroup();});
$('#plan-group-finish-preview')?.addEventListener('click',()=>{if(!groupUsable()||!$('#plan-group-controls').open)return;clearGroupRotationPreview();clearGroupCopyPreview();clearGroupEdgePreview();clearGroupDistributionPreview();clearGroupPreview();const f=groupFields(),finish=$('#plan-group-finish').value;groupFinishPreview={ref:project,primary:selected,ids:f.ids,finish,result:proposeBatchFinish(project,f.ids,finish)};syncGroup();});
$('#plan-group-finish-apply')?.addEventListener('click',()=>{const a=groupFinishPreview;if(!freshGroupFinish(a)||!a.result.valid||!a.result.changed){clearGroupFinishPreview();syncGroup();return;}const r=proposeBatchFinish(project,a.ids,a.finish);if(!r.valid||!r.changed||JSON.stringify(r.nextProject)!==JSON.stringify(a.result.nextProject)){clearGroupFinishPreview();syncGroup();status('Finish preview expired. Design unchanged.','انتهت صلاحية معاينة التشطيب. لم يتغيّر التصميم.',true);return;}try{commit(r.nextProject);status('Group finish updated in one design revision.','تم تحديث تشطيب المجموعة في مراجعة تصميم واحدة.');}catch{clearGroupFinishPreview();syncGroup();status('Finish not applied. Design unchanged.','لم يُطبّق التشطيب. لم يتغيّر التصميم.',true);}});
$('#plan-group-apply')?.addEventListener('click',()=>{
 const a=groupPreview;if(!freshGroup(a)||!a.result.valid||!a.result.changed){clearGroupPreview();syncGroup();return;}
 const r=proposeGroupMove(project,a.ids,a.dx,a.dz);
 if(!r.valid||!r.changed||!r.nextProject||JSON.stringify(r.moves)!==JSON.stringify(a.result.moves)){clearGroupPreview();syncGroup();groupStatus('Preview expired. Design unchanged.','انتهت صلاحية المعاينة. لم يتغيّر التصميم.',true);return;}
 try{commit(r.nextProject);groupStatus('Moved '+a.ids.length+' pieces together in one revision.','تم نقل '+a.ids.length+' قطعة معاً في مراجعة واحدة.');status('Furniture moved together.','تم نقل الأثاث معاً.');}
 catch{resetGroup();syncGroup();groupStatus('Movement not applied. Design unchanged.','لم يُطبّق النقل. لم يتغيّر التصميم.',true);}
});
function showMoveGhost(d,result){
 if(!result||!Number.isFinite(result.x)||!Number.isFinite(result.z))return;
 d.ghost?.remove();const rect=svg('rect',{x:result.x,y:result.z,width:d.footprint.w,height:d.footprint.d,rx:8});
 const ghost=svg('g',{'class':'plan-move-ghost','aria-hidden':'true','data-valid':String(result.valid),'data-x':result.x,'data-z':result.z});
 const size=Math.max(42,Math.min(85,Math.min(d.footprint.w,d.footprint.d)*.17));const text=svg('text',{x:result.x+d.footprint.w/2,y:result.z+d.footprint.d/2,'text-anchor':'middle','dominant-baseline':'middle','font-size':size});text.textContent=result.valid?(result.snapLabel?tr('Snapped','محاذاة'):tr('Fits','صالح')):tr('Conflict','تعارض');ghost.append(rect,text);$('#plan').append(ghost);d.ghost=ghost;
 const pos='X '+result.x+' · Z '+result.z+' mm',posAr='X '+result.x+' · Z '+result.z+' مم';
 if(result.valid)planMoveHint((result.snapLabel?'Snapped to nearby edge. ':'Valid position. ')+pos,(result.snapLabel?'تمت محاذاة الحافة. ':'موضع صالح. ')+posAr);
 else {const [en,ar]=moveReason(result);planMoveHint(en+' '+pos,ar+' '+posAr,true);}
}
$('#plan-move-toggle')?.addEventListener('click',()=>{if(moveMode){stopPlanMove();return;}if(!project||mode!=='plan'||pendingAdd||!project.pieces.length)return;clearAlignment();resetGroup(true);moveMode=true;syncPlanMove();});
for(const input of ['#plan-move-grid','#plan-move-edges'])$(input)?.addEventListener('change',()=>{if(cancelPlanDrag())planMoveHint('Movement cancelled.','تم إلغاء النقل.');else syncPlanMove();});
$('#plan').addEventListener('pointerdown',e=>{
 if(planDrag&&planDrag.pointerId!==e.pointerId){cancelPlanDrag();planMoveHint('Movement cancelled. Design unchanged.','تم إلغاء النقل. لم يتغيّر التصميم.');if(e.cancelable)e.preventDefault();return;}
 ignorePlanClickUntil=0;
 if(!project||mode!=='plan'||!moveMode||pendingAdd||e.button!==0||!e.isPrimary)return;
 clearAlignment();resetGroup(true);
 const g=e.target.closest('[data-piece]'),p=g&&project.pieces.find(p=>p.id===g.dataset.piece);let inverse;try{inverse=$('#plan').getScreenCTM()?.inverse();}catch{return;}
 const origin=inverse&&point(e,inverse);if(!p||!origin)return;
 if(planDrag)cancelPlanDrag();
 if(selected!==p.id)choose(p.id);
 const plan=$('#plan'),chosen=project.pieces.find(q=>q.id===p.id);if(!chosen)return;
 const d={pointerId:e.pointerId,id:chosen.id,ref:project,revision:projectRevision(project),inverse,origin,start:{x:chosen.x,z:chosen.z},footprint:bounds(chosen),clientX:e.clientX,clientY:e.clientY,gridMm:Number($('#plan-move-grid').value),snapEdges:$('#plan-move-edges').checked,moved:false,frame:0,capture:false,ghost:null};
 planDrag=d;try{plan.setPointerCapture(e.pointerId);d.capture=plan.hasPointerCapture(e.pointerId);}catch{}
 if(!d.capture){cancelPlanDrag();planMoveHint('Could not start movement. Use the position fields.','تعذّر بدء النقل. استخدم حقول الموضع.',true);return;}
 e.preventDefault();
});
$('#plan').addEventListener('pointermove',e=>{
 const d=planDrag;if(!d||d.pointerId!==e.pointerId)return;if(!dragStillCurrent(d)){cancelPlanDrag();return;}
 if(!d.moved&&Math.hypot(e.clientX-d.clientX,e.clientY-d.clientY)<5)return;
 d.moved=true;$('#plan').dataset.dragging='true';e.preventDefault();d.latest={clientX:e.clientX,clientY:e.clientY};if(!d.frame)d.frame=requestAnimationFrame(()=>{d.frame=0;if(planDrag===d)showMoveGhost(d,moveCandidate(d,d.latest));});
});
$('#plan').addEventListener('pointerup',e=>{
 const d=planDrag;if(!d||d.pointerId!==e.pointerId)return;e.preventDefault();
 const rect=$('#plan').getBoundingClientRect(),inside=e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom;
 const wasDragged=d.moved||Math.hypot(e.clientX-d.clientX,e.clientY-d.clientY)>=5;
 const fresh=dragStillCurrent(d)&&projectRevision(project)===d.revision,result=fresh&&inside&&wasDragged?moveCandidate(d,e):null;
 cancelPlanDrag();if(!wasDragged)return;
 if(!fresh||!inside||!result){planMoveHint('Movement cancelled. Design unchanged.','تم إلغاء النقل. لم يتغيّر التصميم.',true);status('Movement cancelled. Design unchanged.','تم إلغاء النقل. لم يتغيّر التصميم.',true);return;}
 if(!result.valid){const [en,ar]=moveReason(result);planMoveHint(en+' Design unchanged.',ar+' لم يتغيّر التصميم.',true);status(en+' Design unchanged.',ar+' لم يتغيّر التصميم.',true);return;}
 if(result.x===d.start.x&&result.z===d.start.z){planMoveHint('Position unchanged.','الموضع لم يتغيّر.');return;}
 // Commit one canonical transaction, never the ghost or intermediate positions.
 if(edit({op:'update',id:d.id,patch:{x:result.x,z:result.z}})){const pos='X '+result.x+' · Z '+result.z;planMoveHint('Furniture moved. '+pos+' mm.','تم نقل القطعة. '+pos+' مم.');status('Furniture moved. '+pos+' mm.','تم نقل القطعة. '+pos+' مم.');}
});
for(const event of ['pointercancel','lostpointercapture'])$('#plan').addEventListener(event,e=>{if(planDrag?.pointerId===e.pointerId){cancelPlanDrag();planMoveHint('Movement cancelled. Design unchanged.','تم إلغاء النقل. لم يتغيّر التصميم.');}});
window.addEventListener('blur',()=>{if(cancelPlanDrag())planMoveHint('Movement cancelled.','تم إلغاء النقل.');});
$('#plan').addEventListener('click',e=>{if(!project||performance.now()<ignorePlanClickUntil)return;if(pendingAdd){const q=point(e);if(q)place(pendingAdd,q.x,q.y);return;}const g=e.target.closest('[data-piece]');if(pickGroupPiece(g?.dataset.piece))return;if(g)choose(g.dataset.piece);else choose(null)});
$('#plan').addEventListener('dragover',e=>e.preventDefault());
$('#plan').addEventListener('drop',e=>{e.preventDefault();if(!project)return;const type=e.dataTransfer.getData('text/plain');if(CATALOG.some(c=>c.type===type)){configuredPlacement=null;const q=point(e);if(q)place(type,q.x,q.y)}});
function renderCatalog(){const box=$('#catalog'),filter=$('#search').value.trim().toLowerCase(),category=$('#catalog-category').value,scope=$('#catalog-scope').value;$('#catalog-configure-toggle').setAttribute('aria-pressed',String(configureLibrary));$('#catalog-configure-note').textContent=configureLibrary?tr('On · choose furniture, then set dimensions and finish.','مفعّل · اختر الأثاث ثم اضبط القياسات والخامة.'):tr('Off · choose furniture for standard placement.','غير مفعّل · اختر الأثاث للوضع القياسي.');box.replaceChildren();const sizeInputs=Object.fromEntries(['w','d','h'].map(k=>[k,$('#catalog-max-'+k)])),size=parseCatalogSizeLimits(Object.fromEntries(Object.entries(sizeInputs).map(([k,input])=>[k,input.value])));for(const [k,input]of Object.entries(sizeInputs)){if(input.validity.badInput&&!size.invalid.includes(k))size.invalid.push(k);input.setAttribute('aria-invalid',String(size.invalid.includes(k)));}const n=Object.keys(size.limits).length;$('#catalog-size-active').textContent=size.invalid.length?tr('Check input','تحقق من الإدخال'):n?tr(n+' active','حدود مفعّلة: '+n):'';$('#catalog-size-clear').disabled=!n&&!size.invalid.length;$('#catalog-size-status').textContent=size.invalid.length?tr('Enter whole millimetres from 1 to 20,000, or clear the field. No matches shown until corrected.','أدخل عدداً صحيحاً من ١ إلى ٢٠٠٠٠ مم، أو امسح الحقل. لن تُعرض نتائج حتى التصحيح.'):n?tr('Matching default dimensions only; actual room fit checked during placement.','تطابق القياسات الافتراضية فقط؛ تُفحص ملاءمة الغرفة الفعلية عند الوضع.'):'';const visible=size.invalid.length?[]:CATALOG.filter(c=>catalogueScopeMatches(c.type,scope,catalogueFavorites,project)&&catalogMatches(c,category)&&catalogSizeMatches(c,size.limits)&&[label(c),c.label,c.labelAr,c.category,c.type].join(' ').toLowerCase().includes(filter));$('#catalog-count').textContent=tr(visible.length+' components',visible.length+' قطعة');if(!visible.length)box.append(make('p',{class:'muted'},size.invalid.length?tr('Correct size limits to see library results.','صحّح حدود القياسات لعرض نتائج المكتبة.'):tr('No matching references. Adjust or clear filters.','لا توجد قطع مرجعية مطابقة. عدّل المرشحات أو امسحها.')));for(const c of visible){const b=make('button',{type:'button','data-add':c.type,class:'catalog-item',draggable:!configureLibrary,'aria-pressed':pendingAdd===c.type});b.append(catalogCardContent(c,lang));const row=make('div',{class:'catalog-reference-row'}),favorite=make('button',{type:'button',class:'catalog-reference-favorite','data-catalog-favorite':c.type,'aria-pressed':String(catalogueFavorites.has(c.type)),'aria-label':tr('Favorite: ','المفضلة: ')+label(c)},catalogueFavorites.has(c.type)?'♥':'♡');favorite.addEventListener('click',()=>{const result=catalogueFavorites.toggle(c.type);$('#catalog-favorites-status').textContent=result.persisted?tr('Favorites saved on this device.','تم حفظ المفضلة على هذا الجهاز.'):tr('Favorites kept for this session only; device storage unavailable.','المفضلة محفوظة لهذه الجلسة فقط؛ تخزين الجهاز غير متاح.');renderCatalog();collectionFurniture?.refreshFavorites?.();($('[data-catalog-favorite='+c.type+']')??$('#catalog-scope')).focus({preventScroll:true});});b.addEventListener('click',()=>{if(configureLibrary){libraryConfigurator.show(project,c.type);return;}stopPlanMove();configuredPlacement=null;pendingAdd=c.type;mode='plan';showWorkspace('design',{scroll:compactWorkspace()});render();status(['wall-cladding','floating-media'].includes(c.type)?'Tap near a measured wall or use Quick place.':'Tap a clear position on the plan.',['wall-cladding','floating-media'].includes(c.type)?'المس قرب جدار مقاس أو استخدم الوضع السريع.':'المس مكاناً فارغاً على المخطط.')});b.addEventListener('dragstart',e=>{if(configureLibrary){e.preventDefault();return;}stopPlanMove();configuredPlacement=null;e.dataTransfer.setData('text/plain',c.type);pendingAdd=c.type;mode='plan';showWorkspace('design');renderViews()});row.append(b,favorite);box.append(row)}}
const componentDrawing=mountComponentDrawing();
const roomElevation=mountRoomElevation();
$('#room-elevation-open').addEventListener('click',e=>{if(project)roomElevation.show(project,{lang,trigger:e.currentTarget});});
// Preserve editable main-form drafts across view-only redraws of the exact
// same canonical object and component. Never carry them across a transaction.
let propertyDraftProject=null,propertyDraftId=null,roomDraftProject=null;
const fieldSignature=el=>JSON.stringify([el.tagName,el.type,el.min,el.max,el.step,el.required,el.readOnly,el.disabled,el.tagName==='SELECT'?[...el.options].map(o=>[o.value,o.disabled]):null]);
function renderProperties(){const box=$('#select-panel'),p=current();
 const draft=new Map();
 if(project===propertyDraftProject&&p?.id===propertyDraftId)
  for(const el of box.querySelectorAll('form > .property-fields [data-field]'))
   if(!el.validity.badInput)draft.set(el.dataset.field,{value:el.value,signature:fieldSignature(el)});
 propertyDraftProject=project;propertyDraftId=p?.id??null;box.replaceChildren();if(!p){box.append(make('p',{class:'muted'},tr('Select a piece in the plan or 3D view to edit its dimensions and finish.','اختر قطعة في المخطط أو المشهد ثلاثي الأبعاد لتعديل القياسات والخامة.')));return}
 const f=make('form',{'aria-label':tr('Piece properties','خصائص القطعة')});f.append(make('h3',{},titleFor(p)));
 const drawingButton=make('button',{id:'component-drawing-open',type:'button',class:'outline'},tr('Technical drawing','الرسم الفني'));drawingButton.addEventListener('click',()=>{if(current()?.id===p.id)componentDrawing.show(project,p.id,{lang,trigger:drawingButton});});box.append(drawingButton);
 const labels={x:['X position','الموضع X'],z:['Depth position','الموضع Z'],y:['Lower mounting height (mm)','ارتفاع أسفل الخزانة (مم)'],w:['Width','العرض'],d:['Depth','العمق'],h:['Height','الارتفاع'],rotation:['Rotation','الدوران'],finish:['Finish','الخامة']};
 const fields=make('div',{class:'property-fields'});
 for(const k of Object.keys(labels)){if(k==='y'&&!['wall','floating-media'].includes(p.type))continue;const wrap=make('label',{});wrap.append(make('span',{},tr(...labels[k])));let input;if(k==='finish'||k==='rotation'){input=make('select',{'data-field':k,'aria-label':tr(...labels[k])});const vals=k==='finish'?Object.entries(finishes).map(([v,a])=>[v,tr(a[0],a[1])]):[0,90,180,270].map(v=>[v,v+'°']);for(const [v,n]of vals)input.append(make('option',{value:v},String(n)));input.value=k==='finish'?String(p[k]??'walnut').replace(/^m-/,''):String(p[k]??0);}else{input=make('input',{type:'number',min:k==='y'?(p.type==='floating-media'?150:1):['w','d','h'].includes(k)?50:0,step:1,required:'required','data-field':k,'aria-label':tr(...labels[k])});input.value=p[k]??(k==='y'&&p.type==='wall'?1450:0)}wrap.append(input);fields.append(wrap)}
 if(p.type==='wall-cladding'){const depth=fields.querySelector('[data-field=d]');depth.min='40';depth.max='40';depth.readOnly=true;const w=fields.querySelector('[data-field=w]'),h=fields.querySelector('[data-field=h]');w.min='400';w.max='3500';h.min='600';h.max='3000';f.append(make('p',{class:'muted'},tr('Fluted cladding: fixed 40 mm depth, floor-start and full rear contact with an existing measured wall. Supply and installation are unquoted.','الكسوة المخددة: عمق ثابت ٤٠ مم، تبدأ من الأرض وتلامس الجدار المقاس الحالي بكامل حافتها الخلفية. التوريد والتركيب غير مسعّرين.')));}
 if(p.type==='shoe-storage'){for(const [k,min,max]of [['w',600,1500],['d',320,450],['h',900,1800]]){const f=fields.querySelector('[data-field='+k+']');f.min=String(min);f.max=String(max);}f.append(make('p',{class:'muted'},tr('Floor-standing shoe cabinet with actual level shelves. Supply and installation require a separate supplier quotation.','خزانة أحذية قائمة على الأرض بأرفف أفقية فعلية. التوريد والتركيب يحتاجان إلى عرض سعر منفصل من المورد.')));}
 if(p.type==='blind-corner-base'){for(const [k,min,max]of [['w',900,1500],['d',550,700],['h',750,950]]){const f=fields.querySelector('[data-field='+k+']');f.min=String(min);f.max=String(max);}f.append(make('p',{class:'muted'},tr('Left blind panel stays fixed; single hinged right-side access and worktop. Cabinet supply, worktop, hardware and installation are unquoted.','تبقى الواجهة العمياء اليسرى ثابتة؛ درفة وصول مفصلية واحدة على اليمين وسطح عمل. توريد الخزانة وسطح العمل والإكسسوارات والتركيب غير مسعّرة.')));}
 if(p.type==='room-divider'){for(const [k,min,max]of [['w',900,2200],['d',300,500],['h',1200,2400]]){const f=fields.querySelector('[data-field='+k+']');f.min=String(min);f.max=String(max);}f.append(make('p',{class:'muted'},tr('Freestanding open room divider: two open bays, fixed center divider, no doors or back. Stability, anchoring, load and installation require qualified review and separate supplier pricing.','فاصل غرفة مفتوح قائم بذاته: قسمان مفتوحان وفاصل مركزي ثابت دون درف أو ظهر. يتطلب الثبات والتثبيت والحمولة والتركيب مراجعة مختصة وتسعيراً منفصلاً من المورد.')));}
 if(p.type==='platform-bed'){for(const [k,min,max]of [['w',1000,2400],['d',1900,2400],['h',400,700]]){const f=fields.querySelector('[data-field='+k+']');f.min=String(min);f.max=String(max);}f.append(make('p',{class:'muted'},tr('Headboardless upholstered platform bed. The mattress envelope is dimensional only; no mattress or bedding SKU is supplied. Base, fabric, load/support and installation require separate supplier pricing and verification.','سرير منصة منجد بدون رأسية. حيز المرتبة يوضح الأبعاد فقط؛ لا يتم توريد مرتبة أو مفروشات محددة. تحتاج القاعدة والقماش والتحمل والدعم والتركيب إلى تسعير وتحقق منفصلين من المورد.')));const bed=platformBedPlan(p);if(bed)f.append(make('p',{class:'muted',id:'platform-bed-envelope'},tr('Actual modeled base: ','القاعدة في النموذج الفعلي: ')+p.w+' × '+p.d+' × '+bed.baseHeightMm+' '+tr('mm; feet ','مم؛ الأرجل ')+bed.feetHeightMm+' '+tr('mm; mattress envelope ','مم؛ حيز المرتبة ')+bed.mattressWidthMm+' × '+bed.mattressDepthMm+' × '+bed.mattressHeightMm+' '+tr('mm; overall height ','مم؛ الارتفاع الكلي ')+bed.overallHeightMm+' '+tr('mm (includes mattress envelope).','مم (يشمل حيز المرتبة).')));}



 if(p.type==='dressing-island'){for(const [k,min,max]of [['w',800,1800],['d',450,900],['h',700,1100]]){const f=fields.querySelector('[data-field='+k+']');f.min=String(min);f.max=String(max);}f.append(make('p',{class:'muted'},tr('Floor-standing dressing island with actual editable storage. Supply, accessories and installation require separate supplier review.','جزيرة غرفة ملابس قائمة على الأرض بتخزين فعلي قابل للتعديل. التوريد والإكسسوارات والتركيب تحتاج مراجعة وتسعيراً منفصلاً من المورد.')));}
 if(p.type==='floating-media'){for(const [k,min,max]of [['w',600,3000],['d',250,550],['h',300,900]]){const f=fields.querySelector('[data-field='+k+']');f.min=String(min);f.max=String(max);}}
 f.append(fields);
 if(['wall','floating-media'].includes(p.type)){
  const mount=wallMountingDimensions(project.room,p,project.pieces),height=fields.querySelector('[data-field=h]'),lower=fields.querySelector('[data-field=y]');
  const syncLimit=()=>{const h=Number(height.value);lower.max=String(Math.max(0,project.room.h-h));};height.addEventListener('input',syncLimit);syncLimit();
  const note=make('p',{class:'muted','data-wall-mounting':'true'},tr('Current mounted envelope: ','حدود التركيب الحالية: ')+mount.lowerMm+'–'+mount.upperMm+' mm · '+tr('ceiling gap ','الخلوص للسقف ')+mount.ceilingGapMm+' mm');
  const wallLabels={north:['north','الشمالي'],south:['south','الجنوبي'],east:['east','الشرقي'],west:['west','الغربي']};
  const alignment=make('p',{class:'muted','data-wall-mounting-alignment':mount.status},tr('Rear edge on '+wallLabels[mount.rearSide][0]+' wall: ','الظهر على الجدار '+wallLabels[mount.rearSide][1]+': ')+mount.contactMm+' / '+mount.rearWidthMm+' mm'+(mount.status==='rear-edge-aligned'?'':tr(' · review mounting position',' · راجع موضع التركيب')));
  const under=mount.nearestBelow?make('p',{class:'muted','data-wall-mounting-below':'true'},tr('Gap above nearest furniture: ','الخلوص فوق أقرب أثاث: ')+mount.nearestBelow.gapMm+' mm'+(mount.nearestWorktop?' · '+tr('above worktop: ','فوق سطح العمل: ')+mount.nearestWorktop.gapMm+' mm':'')):make('p',{class:'muted'},tr('No underlying furniture within this footprint.','لا يوجد أثاث أسفل حدود هذه الخزانة.'));
  const caution=make('p',{class:'muted'},tr('Measured concept only. Wall backing, anchors, hardware, load and installation need site/supplier review. Installation is unquoted.','قياس تصوري فقط. يلزم مراجعة الجدار والمثبتات والإكسسوارات والأحمال والتركيب ميدانياً ومع المورد. التركيب غير مسعّر.'));
  const defaultLower=p.type==='floating-media'?250:1450,reset=make('button',{id:'wall-mounting-reset',type:'button',class:'outline'},tr('Restore default '+defaultLower+' mm','استعد الارتفاع الافتراضي '+defaultLower+' مم'));reset.disabled=mount.lowerMm===defaultLower;reset.addEventListener('click',()=>{if(current()?.id===p.id)edit({op:'update',id:p.id,patch:{y:defaultLower}});});
  f.append(note,alignment,under,caution,reset);
 }
 // Same canonical finish as the precise select, with actual local appearance maps.
 // These are illustration swatches, not physical sample or approved stock claims.
 const finishInput=fields.querySelector('[data-field=finish]'),palette=make('fieldset',{class:'finish-palette','data-finish-palette':'true'});
 palette.append(make('legend',{},tr('Finish palette','مجموعة الخامات')));
 const swatchGrid=make('div',{class:'finish-palette-grid'}),swatchStatus=make('p',{class:'finish-palette-note',role:'status'});
 const swatches=[],fabric=['sofa','sectional','bed','platform-bed','chair','lounge-chair','bench'].includes(p.type),textured=fabric?(['sectional','lounge-chair','bench'].includes(p.type)?'boucle':'linen'):null;
 for(const [key,entry] of Object.entries(finishes)){
  const button=make('button',{type:'button',class:'finish-swatch','data-finish-swatch':key,'aria-pressed':'false'}),surface=make('span',{class:'finish-sample','aria-hidden':'true'});
  surface.style.backgroundColor=entry[2];const map=textured||(['walnut','oak'].includes(key)?key:null);
  if(map)surface.style.backgroundImage='url(assets/finishes/'+map+'.jpg)';
  button.append(surface,make('span',{},tr(entry[0],entry[1])));button.addEventListener('click',()=>{finishInput.value=key;finishInput.dispatchEvent(new Event('change',{bubbles:true}));});swatches.push(button);swatchGrid.append(button);
 }
 const syncSwatches=()=>{for(const b of swatches)b.setAttribute('aria-pressed',String(b.dataset.finishSwatch===finishInput.value));const pending=finishInput.value!==String(p.finish??'walnut').replace(/^m-/,'');swatchStatus.textContent=pending?tr('Selected finish is a draft. Apply changes to update this model and estimate.','الخامة المختارة مسودة. طبّق التعديلات لتحديث النموذج والتقدير.'):tr('Illustrative colors and textures. Confirm physical material samples with ELKA.','ألوان وملمس إرشاديان. تحقق من العينات الفعلية للخامات مع إلكا.');};
 finishInput.addEventListener('change',syncSwatches);palette.append(swatchGrid,swatchStatus);syncSwatches();f.append(palette);
 const controls=make('div',{class:'property-actions'});controls.append(make('button',{id:'apply-piece',type:'submit',class:'primary'},tr('Apply changes','تطبيق التعديلات')));const del=make('button',{id:'remove-piece',type:'button',class:'secondary'},tr('Remove piece','حذف القطعة'));del.onclick=()=>edit({op:'remove',id:p.id});const duplicate=make('button',{id:'duplicate-piece',type:'button',class:'outline'},tr('Duplicate piece','نسخ القطعة'));duplicate.addEventListener('click',()=>{try{const id=uid(),next=duplicateComponent(project,p.id,id);selected=id;pendingAdd=null;inspectId=null;commit(next);status('Exact duplicate placed in a clear nearby position.','تم وضع نسخة مطابقة في مكان قريب خالٍ.');}catch(e){status('Duplicate not placed: '+e.message,'لم توضع النسخة: '+e.message,true);}});controls.append(duplicate,del);f.append(controls);
 f.addEventListener('submit',e=>{e.preventDefault();const patch={};for(const el of f.querySelectorAll('[data-field]')){const k=el.dataset.field,value=k==='finish'?el.value:Number(el.value),before=k==='finish'?String(p.finish??'walnut').replace(/^m-/,''):p[k]??(k==='y'&&p.type==='wall'?1450:0);if(value!==before)patch[k]=value;}if(Object.keys(patch).length)edit({op:'update',id:p.id,patch});else status('No property changes to apply.','لا توجد تغييرات في الخصائص لتطبيقها.');});box.append(f);
 // Height first, since the mounted-base constraint is derived from its draft.
 for(const k of ['h','x','z','w','d','rotation','finish','y']){
  const saved=draft.get(k),el=fields.querySelector('[data-field='+k+']');
  if(!saved||!el||saved.signature!==fieldSignature(el))continue;
  if(el.value!==saved.value){el.value=saved.value;if(k==='h')el.dispatchEvent(new Event('input',{bubbles:true}));if(k==='finish')el.dispatchEvent(new Event('change',{bubbles:true}));}
 }
 const precisionCopy=mountMeasuredCopy({project,piece:p,lang,createId:uid,getProject:()=>project,getSelected:()=>current()?.id,onApply:(next,id)=>{try{if(current()?.id!==p.id)return false;selected=id;pendingAdd=null;inspectId=null;commit(next);status('Exact alongside copy added in one revision.','تمت إضافة النسخة الدقيقة بمحاذاة القطعة في مراجعة واحدة.');return true;}catch{selected=p.id;return false;}}});if(precisionCopy)box.append(precisionCopy);
 const centered=mountCenteredRotation({project,piece:p,lang,getProject:()=>project,getSelected:()=>current()?.id,onApply:next=>{try{if(current()?.id!==p.id)return false;commit(next);status('Exact center rotation applied in one revision.','تم تطبيق الدوران حول المركز الدقيق في مراجعة واحدة.');return true;}catch{return false;}}});if(centered)box.append(centered);


 const handles=mountHandleSystemControls({piece:p,lang,onApply:patch=>current()?.id===p.id&&edit({op:'update',id:p.id,patch})});if(handles)box.append(handles);
 const hinge=mountDoorHingeControls({piece:p,lang,onApply:patch=>current()?.id===p.id&&edit({op:'update',id:p.id,patch})});if(hinge)box.append(hinge);
 if(p.doorHinge==='right')box.append(make('p',{class:'muted','data-door-hinge-reset-required':'true'},tr('Right hinge is custom. Reset to Standard left before changing to an incompatible cabinet front or width.','المفصل الأيمن مخصص. استعد اليسار القياسي قبل تغيير واجهة أو عرض غير متوافق.')));
 const glaze=glazingProfileFor(p);
 if(glaze&&glaze!=='standard')box.append(make('p',{class:'glazing-profile-front-note','data-glazing-reset-required':'true'},tr('Custom glass is active. Apply Standard in Glass appearance below before switching to a non-glass front.','الزجاج المخصص نشط. طبّق المظهر القياسي في قسم مظهر الزجاج أدناه قبل تغيير نوع الواجهة إلى غير الزجاج.')));
 const controlsInside=mountInteriorControls({piece:p,lang,inspected:inspectId===p.id,defaultInterior:interiorFor,onApply:(spec,extra={})=>{
   if(current()?.id!==p.id)return false;
   if(spec.front!=='glass'&&glaze&&glaze!=='standard'){status('Reset Glass appearance to Standard before changing to a non-glass front. Design unchanged.','أعد مظهر الزجاج إلى القياسي قبل تغيير نوع الواجهة إلى غير الزجاج. لم يتغيّر التصميم.',true);return false;}
   return edit({op:'update',id:p.id,patch:{interior:spec,...extra,...(spec.front!=='glass'&&p.glazingProfile==='standard'?{glazingProfile:'standard'}:{})}});
 },onInspect:next=>{
   if(current()?.id!==p.id)return false;
   endWalk();batchResult=null;frontNotice=null;if(next)delete operations[p.id];inspectId=next?p.id:null;mode='3d';showWorkspace('design',{scroll:compactWorkspace()});renderOperationUI();renderViews();
   status(next?'Inside view only. Design and estimate unchanged.':'Exterior view restored.',next?'معاينة الداخل فقط. لم يتغير التصميم أو التقدير.':'تمت استعادة عرض الواجهة.');
   return true;
 }});
 if(controlsInside){box.append(controlsInside);const divider=roomDividerPlan(p),summary=divider?tr('Actual open bays: ','الأقسام المفتوحة الفعلية: ')+divider.leftClearMm+' / '+divider.rightClearMm+' '+tr('mm clear width','مم عرض صافٍ')+' · '+divider.shelfLevels+' '+tr('shelf levels per bay','مستويات رفوف لكل قسم')+' · '+divider.shelfBoardThicknessMm+' '+tr('mm shelf board','مم سماكة لوح الرف')+' · '+divider.minClearGapMm+' '+tr('mm minimum clear shelf gap','مم أدنى خلوص بين الرفوف'):cabinetInteriorSummary({...p,interior:interiorFor(p)},lang);if(summary)box.append(make('p',{id:'interior-summary',class:'muted'},summary));}
 const plinthHeight=plinthHeightFor(p);
 if(plinthHeight!==null){
  const details=make('details',{class:'interior-controls',id:'plinth-height-controls'});details.append(make('summary',{},tr('Recessed plinth height','ارتفاع القاعدة الغاطسة')));
  const plinth=plinthPlan(p);details.append(make('p',{class:'muted'},tr('70 mm front setback, 18 mm conceptual boards. Outer cabinet and worktop height stay fixed; body height and automatic shelf/drawer spacing adapt. Custom fixed drawer heights must remain valid. Added boards, edging, joinery, fitting and support are unquoted; no load or installation approval.','تراجع أمامي ٧٠ مم وألواح تصورية ١٨ مم. يبقى ارتفاع الخزانة وسطح العمل ثابتاً؛ يتكيف ارتفاع الجسم وتوزيع الأرفف والأدراج التلقائي. يجب الحفاظ على صحة ارتفاعات الأدراج المخصصة. الألواح الإضافية والتلبيس والتجميع والتركيب والدعامات غير مسعّرة؛ لا اعتماد للحمل أو التركيب.')));
  if(plinth)details.append(make('p',{class:'muted',id:'plinth-body-height'},tr('Actual cabinet body height: ','ارتفاع جسم الخزانة الفعلي: ')+plinth.bodyHeightMm+' '+tr('mm','مم')));
  const form=make('form',{'aria-label':tr('Recessed plinth height','ارتفاع القاعدة الغاطسة')}),label=make('label',{for:'plinth-height-mm'},tr('Height (mm)','الارتفاع (مم)')),select=make('select',{id:'plinth-height-mm'});
  for(const value of PLINTH_HEIGHTS_MM)select.append(make('option',{value:String(value)},String(value)+' '+tr('mm','مم')+(value===0?tr(' · no plinth',' · بدون قاعدة'):'')));
  select.value=String(plinthHeight);label.append(select);form.append(label,make('button',{id:'plinth-height-apply',type:'submit',class:'primary'},tr('Apply plinth height','طبّق ارتفاع القاعدة')));
  form.addEventListener('submit',e=>{e.preventDefault();if(current()?.id!==p.id)return;const value=Number(select.value);if(value===plinthHeight&&!(value===0&&Object.hasOwn(p,'plinthHeightMm'))){status('No plinth height change.','لا تغيير في ارتفاع القاعدة.');return;}edit({op:'update',id:p.id,patch:{plinthHeightMm:value}});});details.append(form);box.append(details);
 }
 const backThickness=backThicknessFor(p);
 if(backThickness!==null){
  const details=make('details',{class:'interior-controls',id:'back-thickness-controls'});details.append(make('summary',{},tr('Cabinet back board thickness','سماكة لوح ظهر الخزانة')));
  details.append(make('p',{class:'muted'},tr('8 mm default or 18 mm concept back board. Outer cabinet and front do not move; 18 mm reduces usable interior depth by 10 mm and drawer travel follows actual depth. Board, edging, joinery and support unquoted; no structural backing or load approval.','لوح ظهر افتراضي ٨ مم أو تصوري ١٨ مم. لا تتغير حدود الخزانة والواجهة؛ سماكة ١٨ مم تخفض العمق الداخلي ١٠ مم وتتبّع حركة الأدراج العمق الفعلي. اللوح والتلبيس والتجميع والدعامات غير مسعّرة؛ لا اعتماد إنشائي أو للحمل.')));
  const form=make('form',{'aria-label':tr('Back board thickness','سماكة لوح الظهر')}),label=make('label',{for:'back-thickness-mm'},tr('Thickness (mm)','السماكة (مم)')),select=make('select',{id:'back-thickness-mm'});
  for(const value of BACK_THICKNESSES_MM)select.append(make('option',{value:String(value)},String(value)+' '+tr('mm','مم')+(value===8?tr(' · default',' · افتراضي'):'')));
  select.value=String(backThickness);label.append(select);form.append(label,make('button',{id:'back-thickness-apply',type:'submit',class:'primary'},tr('Apply back board thickness','طبّق سماكة لوح الظهر')));
  form.addEventListener('submit',e=>{e.preventDefault();if(current()?.id!==p.id)return;const value=Number(select.value);if(value===backThickness&&!(value===8&&Object.hasOwn(p,'backThicknessMm'))){status('No back thickness change.','لا تغيير في سماكة الظهر.');return;}edit({op:'update',id:p.id,patch:{backThicknessMm:value}});});details.append(form);box.append(details);
 }
 const divisionRange=partitionRangeMm(p);
 if(divisionRange){
  const division=partitionPlan(p),details=make('details',{class:'interior-controls',id:'partition-controls'});details.append(make('summary',{},tr('Vertical divider position','موضع الفاصل العمودي')));
  details.append(make('p',{class:'muted'},tr('Open shelf-only cabinet. Divider 18 mm, measured from local left edge; minimum 200 mm clear on both sides. Shelves split at the divider. Added board, edging, machining and supports are unquoted; no stability or load approval.','خزانة رفوف مفتوحة فقط. فاصل بسماكة ١٨ مم؛ القياس من يسار الخزانة، خلوص ٢٠٠ مم على الأقل في كل قسم. تنقسم الرفوف عند الفاصل. اللوح الإضافي والتلبيس والتصنيع والدعامات غير مسعّرة؛ لا اعتماد للثبات أو الحمل.')));
  const form=make('form',{'aria-label':tr('Vertical divider center','مركز الفاصل العمودي')}),label=make('label',{for:'partition-center-mm'},tr('Center from left (mm)','المركز من اليسار (مم)')),input=make('input',{id:'partition-center-mm',type:'number',min:String(divisionRange.min),max:String(divisionRange.max),step:'1',required:true});input.value=String(divisionRange.value);
  const bays=make('p',{class:'muted',id:'partition-clear-bays',role:'status'}),sync=()=>{const c=Number(input.value);bays.textContent=tr('Clear left / right: ','الخلوص يسار / يمين: ')+(c-27)+' / '+(p.w-c-27)+' '+tr('mm','مم');};input.addEventListener('input',sync);sync();
  label.append(input);form.append(label,bays,make('button',{id:'partition-apply',type:'submit',class:'primary'},tr(division?'Apply divider position':'Add vertical divider',division?'طبّق موضع الفاصل':'أضف الفاصل العمودي')));
  form.addEventListener('submit',e=>{e.preventDefault();if(current()?.id!==p.id||!form.reportValidity())return;const value=Number(input.value);if(division?.centerMm===value){status('No divider position change.','لا تغيير في موضع الفاصل.');return;}edit({op:'update',id:p.id,patch:{partitionCenterMm:value}});});
  const reset=make('button',{id:'partition-reset',type:'button',class:'outline'},tr('Remove divider / restore full-width shelves','أزل الفاصل / استعد الرفوف كاملة العرض'));reset.disabled=!division;reset.onclick=()=>{if(current()?.id===p.id)edit({op:'update',id:p.id,patch:{partitionCenterMm:null}});};details.append(form,reset);box.append(details);
 }
 const drawerHeights=drawerOpeningHeightsFor(p);
 if(drawerHeights){
  const details=make('details',{class:'interior-controls',id:'drawer-opening-controls'});details.append(make('summary',{},tr('Individual drawer opening heights','ارتفاعات فتحات الأدراج الفردية')));
  const total=drawerHeights.reduce((a,b)=>a+b,0);
  details.append(make('p',{class:'muted'},tr('Bottom to top. Keep the exact drawer bank total of ','من الأسفل إلى الأعلى. حافظ على الارتفاع الإجمالي لمجموعة الأدراج ')+total+' '+tr('mm; each opening at least 140 mm. Drawer count, total bank, shelves and hanging space stay fixed. Actual runners, machining and supports are unquoted; no load approval.','مم؛ كل فتحة ١٤٠ مم على الأقل. يبقى عدد الأدراج وإجمالي المجموعة والرفوف ومساحة التعليق ثابتاً. السحابات والتصنيع والدعامات غير مسعّرة؛ لا اعتماد للحمل.')));
  const form=make('form',{'aria-label':tr('Drawer opening heights','ارتفاعات فتحات الأدراج')}),inputs=drawerHeights.map((height,i)=>{const label=make('label',{}),input=make('input',{type:'number',min:'140',max:String(total-140*(drawerHeights.length-1)),step:'1',required:true,'data-drawer-opening-index':String(i)});input.value=String(height);label.append(make('span',{},tr('Drawer '+(i+1)+' opening (mm)','فتحة الدرج '+(i+1)+' (مم)')),input);form.append(label);return input;});
  const currentTotal=make('p',{class:'muted',id:'drawer-opening-total',role:'status'}),sync=()=>{const sum=inputs.reduce((a,x)=>a+Number(x.value),0);currentTotal.textContent=tr('Total: ','الإجمالي: ')+sum+' / '+total+' '+tr('mm','مم');};inputs.forEach(x=>x.addEventListener('input',sync));sync();
  form.append(currentTotal,make('button',{id:'drawer-opening-apply',type:'submit',class:'primary'},tr('Apply exact drawer openings','طبّق فتحات الأدراج الدقيقة')));
  form.addEventListener('submit',e=>{e.preventDefault();if(current()?.id!==p.id||!form.reportValidity())return;const values=inputs.map(x=>Number(x.value));if(values.every((v,i)=>v===drawerHeights[i])){status('No drawer opening changes.','لا تغييرات في فتحات الأدراج.');return;}edit({op:'update',id:p.id,patch:{drawerOpeningHeightsMm:values}});});
  const reset=make('button',{id:'drawer-opening-reset',type:'button',class:'outline'},tr('Restore equal drawer openings','استعد فتحات الأدراج المتساوية'));reset.disabled=!p.drawerOpeningHeightsMm?.length;reset.onclick=()=>{if(current()?.id===p.id)edit({op:'update',id:p.id,patch:{drawerOpeningHeightsMm:[]}});};details.append(form,reset);box.append(details);
 }
 const shelfThickness=shelfThicknessFor(p);
 if(shelfThickness!==null){
  const details=make('details',{class:'interior-controls',id:'shelf-thickness-controls'});details.append(make('summary',{},tr('Shelf board thickness','سماكة لوح الرف')));
  details.append(make('p',{class:'muted'},tr('Shelf boards only. Carcass and front visualization remain 18 mm. Automatic shelf spacing adjusts; exact custom shelf undersides, existing drawer/hanging zones and at least 100 mm clear gaps must remain valid. Thicker board, edging, machining and supports are unquoted; no span or load approval.','ألواح الرفوف فقط. تبقى سماكة جسم الخزانة والواجهات التصورية ١٨ مم. يتكيف التوزيع التلقائي؛ يجب الحفاظ على مواضع أسفل الرفوف المخصصة ومساحات الأدراج والتعليق وخلوص ١٠٠ مم على الأقل. اللوح السميك والتلبيس والتصنيع والدعامات غير مسعّرة؛ لا اعتماد للبحر أو الحمل.')));
  const form=make('form',{'aria-label':tr('Shelf board thickness','سماكة لوح الرف')}),label=make('label',{for:'shelf-thickness-mm'},tr('Thickness (mm)','السماكة (مم)')),select=make('select',{id:'shelf-thickness-mm'});
  for(const value of SHELF_THICKNESSES_MM)select.append(make('option',{value:String(value)},String(value)+' '+tr('mm','مم')+(value===18?tr(' · default',' · افتراضي'):'')));
  select.value=String(shelfThickness);label.append(select);form.append(label,make('button',{id:'shelf-thickness-apply',type:'submit',class:'primary'},tr('Apply shelf thickness','طبّق سماكة الرف')));
  form.addEventListener('submit',e=>{e.preventDefault();if(current()?.id!==p.id)return;const value=Number(select.value);if(value===shelfThickness&&!Object.hasOwn(p,'shelfThicknessMm')){status('No shelf thickness change.','لا تغيير في سماكة الرف.');return;}if(value===shelfThickness&&value!==18){status('No shelf thickness change.','لا تغيير في سماكة الرف.');return;}edit({op:'update',id:p.id,patch:{shelfThicknessMm:value}});});
  details.append(form);box.append(details);
 }
 if(p.type==='wardrobe'){
  const elevations=shelfElevationsMm(p);
  if(elevations?.length){
   const details=make('details',{class:'interior-controls'});details.append(make('summary',{},tr('Precise shelf heights (mm)','ارتفاعات الرفوف الدقيقة (مم)')));
   details.append(make('p',{class:'muted'},tr('Measured from the floor to the underside of each shelf. Keep 100 mm clear gaps and the existing hanging/drawer space. Custom positioning does not change the demonstration panel count; factory support and machining review required. Reset before changing an incompatible shelf count.','القياس من الأرض إلى أسفل كل رف. حافظ على خلوص ١٠٠ مم ومساحة التعليق والأدراج. لا يغيّر موضع الرف عدد الألواح في التقدير التجريبي؛ يلزم تدقيق التثبيت والتصنيع. أعد التوزيع التلقائي قبل تغيير عدد الرفوف غير المتوافق.')));
   const form=make('form',{'aria-label':tr('Shelf elevations','ارتفاعات الرفوف')});
   const inputs=elevations.map((value,i)=>{const label=make('label',{}),input=make('input',{type:'number',min:'0',max:String(p.h),step:'1',required:true});input.value=String(value);label.append(make('span',{},tr('Shelf '+(i+1)+' underside (mm)','أسفل الرف '+(i+1)+' (مم)')),input);form.append(label);return input;});
   form.append(make('button',{type:'submit',class:'primary'},tr('Apply exact heights','طبّق الارتفاعات الدقيقة')));
   form.addEventListener('submit',e=>{e.preventDefault();if(current()?.id!==p.id||!form.reportValidity())return;edit({op:'update',id:p.id,patch:{shelfHeightsMm:inputs.map(i=>Number(i.value))}});});
   const reset=make('button',{type:'button',class:'outline'},tr('Restore automatic spacing','استعد التوزيع التلقائي'));reset.disabled=!p.shelfHeightsMm?.length;reset.addEventListener('click',()=>{if(current()?.id===p.id)edit({op:'update',id:p.id,patch:{shelfHeightsMm:[]}});});
   details.append(form,reset);box.append(details);
  }
 }
 const railRange=railHeightRangeMm(p);
 if(railRange){
  const details=make('details',{class:'interior-controls',id:'rail-height-controls'});details.append(make('summary',{},tr('Precise hanging rail height (mm)','ارتفاع قضيب التعليق الدقيق (مم)')));
  details.append(make('p',{class:'muted'},tr('Rail center from cabinet floor. Actual allowed range: ','مركز القضيب من أرضية الخزانة. المجال المسموح: ')+railRange.min+'–'+railRange.max+' '+tr('mm. Preserves garment drop and a concept overhead reserve; supplier hardware, support and boring are unquoted.','مم. يحافظ على خلوص الملابس والفراغ العلوي التصوري؛ الأجهزة والتثبيت والحفر غير مسعّرة.')));
  const form=make('form',{'aria-label':tr('Hanging rail center','مركز قضيب التعليق')}),label=make('label',{for:'rail-height-mm'},tr('Rail center (mm)','مركز القضيب (مم)')),input=make('input',{id:'rail-height-mm',type:'number',step:'1',inputmode:'numeric',min:String(railRange.min),max:String(railRange.max),required:true});input.value=String(railRange.value);
  label.append(input);form.append(label,make('button',{id:'rail-height-apply',type:'submit',class:'primary'},tr('Apply exact rail height','طبّق ارتفاع التعليق')));
  form.addEventListener('submit',e=>{e.preventDefault();if(current()?.id!==p.id||!form.reportValidity())return;const h=Number(input.value);if(h===railRange.value){status('No rail height change.','لا تغيير في ارتفاع التعليق.');return;}edit({op:'update',id:p.id,patch:{railHeightMm:h}});});
  const reset=make('button',{id:'rail-height-reset',type:'button',class:'outline'},tr('Restore automatic rail height','استعد ارتفاع التعليق التلقائي'));reset.disabled=!Object.hasOwn(p,'railHeightMm');reset.onclick=()=>{if(current()?.id===p.id)edit({op:'update',id:p.id,patch:{railHeightMm:null}});};
  details.append(form,reset);box.append(details);
 }
 const glazingControls=mountGlazingProfileControls({piece:p,lang,onApply:patch=>{if(current()?.id!==p.id)return false;return edit({op:'update',id:p.id,patch});}});
 if(glazingControls)box.append(glazingControls);
 const surfaces=mountWorktopControls({piece:p,lang,defaultWorktop:worktopFor,onApply:spec=>{if(current()?.id!==p.id)return false;return edit({op:'update',id:p.id,patch:{worktop:spec}});}});
 if(surfaces)box.append(surfaces);
 const profileControls=mountTableProfileControls({piece:p,lang,onApply:patch=>{if(current()?.id!==p.id)return false;return edit({op:'update',id:p.id,patch});}});
 if(profileControls)box.append(profileControls);
 const handControls=mountSectionalHandControls({piece:p,lang,onApply:patch=>{if(current()?.id!==p.id)return false;return edit({op:'update',id:p.id,patch});}});
 if(handControls)box.append(handControls);
 const upholsteryControls=mountUpholsteryProfileControls({piece:p,lang,onApply:patch=>{if(current()?.id!==p.id)return false;return edit({op:'update',id:p.id,patch});}});
 if(upholsteryControls)box.append(upholsteryControls);

}
let readerState='idle',readerSummaryOpen=false,readerSelectedOpen=false,readerSelectionId=null;
function refreshReader(){
 const wrap=$('#reader-controls');if(!wrap)return;if(readerSelectionId!==null&&readerSelectionId!==selected){readerSelectionId=null;reader.stop();return;}const read=$('#read-design'),pause=$('#pause-reading'),stop=$('#stop-reading'),msg=$('#reader-status'),caption=$('#reader-summary-text'),captionLabel=$('#reader-summary-label');
 read.textContent=tr('Read design summary','اقرأ ملخص التصميم');stop.textContent=tr('Stop','إيقاف');
 const activeRead=readerState==='speaking'||readerState==='paused';
 const selectedRead=$('#read-selected'),selCaption=$('#reader-selected-text'),selLabel=$('#reader-selected-label');
 let selectedText='';try{selectedText=selectedFurnitureSpeechSummary(project,{selectedId:selected,lang});}catch{}
 if(selectedRead) {selectedRead.textContent=tr('Read selected furniture','اقرأ الأثاث المحدد');selectedRead.disabled=!selectedText||!reader.available(lang)||activeRead;}
 if(selCaption&&selLabel){selLabel.textContent=tr('Selected furniture summary text','نص ملخص الأثاث المحدد');selCaption.textContent=selectedText||tr('Select one furniture piece to see its local summary.','اختر قطعة أثاث واحدة لعرض ملخصها المحلي.');selCaption.lang=lang==='ar'?'ar-JO':'en';selCaption.dir=lang==='ar'?'rtl':'ltr';}
 read.disabled=!project||!reader.available(lang)||activeRead;stop.disabled=!activeRead;
 pause.textContent=readerState==='paused'?tr('Resume','متابعة'):tr('Pause','إيقاف مؤقت');pause.disabled=!activeRead||!reader.supportsPause();pause.hidden=!reader.supportsPause();
 msg.textContent=readerState==='paused'?tr('Local playback paused. Resume or stop.','القراءة المحلية متوقفة مؤقتاً. تابع أو أوقف القراءة.'):readerState==='speaking'?tr('Reading on this device…','تجري القراءة على هذا الجهاز…'):readerState==='error'||readerState==='summary-unavailable'?tr('Local playback failed. Text remains available.','تعذرت القراءة المحلية. النص متاح.'):readerState==='speech-unavailable'?tr('No local voice available for this language. Read the summary text below.','لا يتوفر صوت محلي لهذه اللغة. اقرأ نص الملخص أدناه.'):!reader.available(lang)?tr('No local voice available for this language. Read the summary text below.','لا يتوفر صوت محلي لهذه اللغة. اقرأ نص الملخص أدناه.'):tr('Uses only local device voices; no microphone or AI request.','يستخدم أصوات الجهاز المحلية فقط؛ دون ميكروفون أو طلب ذكاء اصطناعي.');
 // The same canonical summary is accessible even when the browser has no
 // device-local speech voice. Updating text never activates speech or a mic.
 if(caption&&captionLabel){
  captionLabel.textContent=tr('Design summary text','نص ملخص التصميم');
  let text='';try{if(project)text=designSpeechSummary(project,{lang,estimate:estimate(project),budgetJOD:activeBudget});}catch{}
  const next=text||tr('No design summary available.','لا يتوفر ملخص للتصميم.');
  if(caption.textContent!==next)caption.textContent=next;
  caption.lang=lang==='ar'?'ar-JO':'en';caption.dir=lang==='ar'?'rtl':'ltr';
 }
}
const reader=createLocalReader({onStatus:state=>{readerState=state;if(state!=='speaking'&&state!=='paused')readerSelectionId=null;refreshReader();},onAvailability:()=>refreshReader()});
function readerControls(){
 const wrap=make('div',{id:'reader-controls',class:'reader-controls'});
 const read=make('button',{id:'read-design',type:'button',class:'outline'}),selectedRead=make('button',{id:'read-selected',type:'button',class:'outline'}),pause=make('button',{id:'pause-reading',type:'button',class:'outline'}),stop=make('button',{id:'stop-reading',type:'button',class:'outline'}),msg=make('p',{id:'reader-status',role:'status',class:'muted'});
 read.onclick=()=>{if(project){readerSelectionId=null;designerView?.stopDictation?.();reader.readDesign(project,{lang,estimate:estimate(project),budgetJOD:activeBudget});}};
 selectedRead.onclick=()=>{if(project&&selected){designerView?.stopDictation?.();readerSelectionId=selected;if(!reader.readSelected(project,{selectedId:selected,lang}))readerSelectionId=null;}};
 pause.onclick=()=>readerState==='paused'?reader.resume():reader.pause();
 stop.onclick=()=>reader.stop();
 const details=make('details',{id:'reader-summary',class:'reader-summary'}),label=make('summary',{id:'reader-summary-label'}),caption=make('p',{id:'reader-summary-text'});
 details.open=readerSummaryOpen;details.addEventListener('toggle',()=>{if(details.isConnected)readerSummaryOpen=details.open;});
 details.append(label,caption);const selectedDetails=make('details',{id:'reader-selected-summary',class:'reader-summary'}),selectedLabel=make('summary',{id:'reader-selected-label'}),selectedCaption=make('p',{id:'reader-selected-text'});selectedDetails.open=readerSelectedOpen;selectedDetails.addEventListener('toggle',()=>{if(selectedDetails.isConnected)readerSelectedOpen=selectedDetails.open;});selectedDetails.append(selectedLabel,selectedCaption);wrap.append(read,selectedRead,pause,stop,msg,details,selectedDetails);return wrap;
}
const finishComparison=createFinishComparison(),worktopComparison=createFinishComparison({worktops:true});
$('#studio-budget-form').after(finishComparison.element,worktopComparison.element);
function renderBudgetTarget(q){
 const input=$('#studio-budget'),msg=$('#studio-budget-status');if(!input||!msg||!project)return;
 const comparisonContext={project,budgetJOD:activeBudget,selectedId:selected,lang,currentQuote:q};finishComparison.update(comparisonContext);worktopComparison.update(comparisonContext);
 const key=project.id+'|'+(activeBudget??'');if(budgetFieldKey!==key){input.value=activeBudget??'';budgetFieldKey=key;}
 if(!validBudget(activeBudget)){msg.textContent=tr('No budget target set.','لم تُحدد ميزانية مستهدفة.');delete msg.dataset.state;return;}
 const gap=Math.round((q.total-activeBudget)*100)/100,excluded=q.excludedItems?.length>0,applianceExcluded=q.excludedItems?.some(x=>!['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(x.type)),claddingExcluded=q.excludedItems?.some(x=>x.type==='wall-cladding'),floatingExcluded=q.excludedItems?.some(x=>x.type==='floating-media'),dressingIslandExcluded=q.excludedItems?.some(x=>x.type==='dressing-island'),shoeStorageExcluded=q.excludedItems?.some(x=>x.type==='shoe-storage'),blindCornerExcluded=q.excludedItems?.some(x=>x.type==='blind-corner-base'),roomDividerExcluded=q.excludedItems?.some(x=>x.type==='room-divider'),platformBedExcluded=q.excludedItems?.some(x=>x.type==='platform-bed'),furnishing=unquotedFurnishingNote(project,lang),unquoted=hasUnquotedOptions(q)||!!furnishing||excluded;
 msg.dataset.state=gap>0?'over':unquoted?'incomplete':'within';
 msg.textContent=tr('Target: ','الميزانية: ')+money(activeBudget)+' · '+(gap>0?tr('Priced scope over by ','تجاوزت العناصر المسعّرة بمقدار ')+money(gap):unquoted?tr('Priced reference only; total budget fit cannot be confirmed','مرجع سعري فقط؛ لا يمكن تأكيد توافق الإجمالي مع الميزانية'):tr('Priced scope within target by ','العناصر المسعّرة أقل من الميزانية بـ ')+money(Math.max(0,-gap)))+(applianceExcluded?tr(' · Appliance supply excluded',' · توريد الأجهزة مستثنى'):'')+(claddingExcluded?tr(' · Wall cladding supply and installation unquoted',' · توريد وتركيب الكسوة الجدارية غير مسعّرين'):'')+(floatingExcluded?tr(' · Floating cabinet supply and mounting unquoted',' · توريد وتثبيت الخزانة المعلقة غير مسعّرين'):'')+(dressingIslandExcluded?tr(' · Dressing island supply and installation unquoted',' · توريد وتركيب جزيرة غرفة الملابس غير مسعّرين'):'')+(shoeStorageExcluded?tr(' · Shoe cabinet supply and installation unquoted',' · توريد وتركيب خزانة الأحذية غير مسعّرين'):'')+(platformBedExcluded?tr(' · Platform bed, mattress, upholstery, support and installation unquoted',' · سرير المنصة والمرتبة والتنجيد والدعم والتركيب غير مسعّرة'):'')+(roomDividerExcluded?tr(' · Open divider supply, stability/support, fixing and installation unquoted',' · توريد فاصل الغرفة المفتوح ودعمه وتثبيته وتركيبه غير مسعّرة'):'')+(blindCornerExcluded?tr(' · Blind-corner cabinet supply and installation unquoted',' · توريد وتركيب خزانة الزاوية غير مسعّرين'):'')+(q.unquotedFronts?.length?tr(' · Sliding track, hardware and front finish surcharge unquoted',' · تكلفة مسار السحب والإكسسوارات وتشطيب الدرف غير مسعّرة'):'')+(q.unquotedLighting?.length?tr(' · LED, driver, wiring and installation unquoted',' · إضاءة LED والمشغّل والأسلاك والتركيب غير مسعّرة'):'')+(q.unquotedTableProfiles?.length?tr(' · Rounded tabletop fabrication unquoted',' · تشكيل زوايا سطح الطاولة غير مسعّر'):'')+(q.unquotedSectionalHands?.length?tr(' · Right-hand sectional supplier configuration unquoted',' · تكوين الكنبة ذات الامتداد الأيمن غير مسعّر'):'')+(q.unquotedUpholsteryProfiles?.length?tr(' · Custom upholstery supplier configuration unquoted',' · تكوين التنجيد المخصص غير مسعّر'):'')+(q.unquotedGlazingProfiles?.length?tr(' · Custom glass treatment unquoted',' · معالجة الزجاج المخصصة غير مسعّرة'):'')+(q.unquotedShelfPositions?.length?tr(' · Custom shelf machining and attachment unquoted',' · حفر الرفوف المخصصة وتثبيتها غير مسعّرين'):'')+(furnishing?tr(' · Some pictured room furnishings are not quoted',' · بعض محتويات الغرفة المعروضة غير مسعّرة'):'');
}
$('#studio-budget-form').addEventListener('submit',e=>{e.preventDefault();if(!project)return;const input=$('#studio-budget'),raw=input.value.trim(),n=raw===''?null:Number(raw);if(n!==null&&(!validBudget(n)||!input.reportValidity())){status('Budget must be between 0.01 and 1,000,000 JOD.','يجب أن تكون الميزانية بين ٠٫٠١ ومليون دينار.',true);return;}if(n===activeBudget)return;reader.stop();activeBudget=n;refreshReader();setDirty(true);budgetFieldKey=null;renderBudgetTarget(estimate(project));renderReview();refreshWorkspaceSummary();designerView?.refresh?.();status('Budget target updated. Furniture and geometry are unchanged.','تم تحديث الميزانية المستهدفة. الأثاث والهندسة لم يتغيرا.');});
function renderQuote(){const q=estimate(project),e=$('#estimate'),furnishing=unquotedFurnishingNote(project,lang);$('#studio-estimate-total').textContent=money(q.total);$('#studio-estimate-link').dataset.incomplete=String(hasUnquotedOptions(q)||!!furnishing||!!q.excludedItems?.length);renderBudgetTarget(q);e.replaceChildren();e.append(make('strong',{class:'estimate-value'},money(q.total)),make('p',{class:'muted'},(hasUnquotedOptions(q)||!!furnishing||!!q.excludedItems?.length)?tr('Incomplete provisional priced reference • not an ELKA quotation','مرجع سعري مبدئي غير مكتمل • ليس عرض سعر معتمداً'):tr('Provisional furniture estimate • not an ELKA quotation','تقدير الأثاث المبدئي • ليس عرض سعر معتمداً')));if(q.excludedItems?.some(x=>x.type==='wall-cladding'))e.append(make('p',{class:'muted','data-cladding-excluded':'true'},tr('Fluted wall cladding supply, fabrication, support and installation are unquoted; the excluded line is not free.','توريد وتصنيع وتثبيت وتركيب الكسوة الجدارية المخددة غير مسعّرة؛ الاستثناء لا يعني أنها مجانية.')));if(q.excludedItems?.some(x=>x.type==='floating-media'))e.append(make('p',{class:'muted','data-floating-media-excluded':'true'},tr('Floating media cabinet supply, fabrication, anchorage and installation are unquoted; a screen is not included. The excluded line is not free.','توريد وتصنيع وتثبيت وتركيب خزانة التلفاز المعلقة غير مسعّرة؛ الشاشة غير مشمولة. الاستثناء لا يعني أنها مجانية.')));if(q.excludedItems?.some(x=>x.type==='dressing-island'))e.append(make('p',{class:'muted','data-dressing-island-excluded':'true'},tr('Dressing island supply, boards, drawer mechanisms and installation are unquoted. The excluded line is not free.','توريد جزيرة غرفة الملابس والألواح وآليات الأدراج والتركيب غير مسعّرة؛ الاستثناء لا يعني أنها مجانية.')));if(q.excludedItems?.some(x=>x.type==='shoe-storage'))e.append(make('p',{class:'muted','data-shoe-storage-excluded':'true'},tr('Shoe cabinet supply, boards, hardware, shelf supports and installation are unquoted. The excluded line is not free.','توريد خزانة الأحذية والألواح والإكسسوارات ودعامات الرفوف والتركيب غير مسعّرة؛ الاستثناء لا يعني أنها مجانية.')));if(q.excludedItems?.some(x=>x.type==='platform-bed'))e.append(make('p',{class:'muted','data-platform-bed-excluded':'true'},tr('Headboardless platform bed, mattress, upholstery, support/feet, bedding and installation are unquoted. The excluded item is not free; actual support and load suitability require supplier and factory review.','سرير المنصة دون رأسية والمرتبة والتنجيد والدعم والأرجل والمفروشات والتركيب غير مسعّرة؛ العنصر المستثنى ليس مجانياً، والملاءمة الإنشائية والحمل يحتاجان مراجعة المورد والمصنع.')));if(q.excludedItems?.some(x=>x.type==='room-divider'))e.append(make('p',{class:'muted','data-room-divider-excluded':'true'},tr('Open room divider boards, fabrication, stability/support, fixing and installation are unquoted. The excluded item is not free; both faces are open and actual load/anchors require supplier and site review.','ألواح فاصل الغرفة المفتوح وتصنيعه والدعم والتثبيت والتركيب غير مسعّرة؛ العنصر المستثنى ليس مجانياً، والواجهتان مفتوحتان ويتطلب التحمل والتثبيت مراجعة المورد والموقع.')));if(q.excludedItems?.some(x=>x.type==='blind-corner-base'))e.append(make('p',{class:'muted','data-blind-corner-excluded':'true'},tr('Blind-corner cabinet supply, board fabrication, worktop, hinge hardware and installation are unquoted. The excluded line is not free. Full blind-zone reach and installation require supplier review.','توريد خزانة الزاوية وتصنيع الألواح وسطح العمل وإكسسوارات المفصل والتركيب غير مسعّرة؛ الاستثناء لا يعني أنها مجانية. يلزم التحقق من الوصول إلى الجزء الثابت والتركيب لدى المورد.')));if(q.excludedItems?.some(x=>!['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(x.type)))e.append(make('p',{class:'muted','data-appliances-excluded':'true'},tr('Appliance supply is excluded. Lines marked cabinet-only or worktop-only cover only that furniture or surface.','توريد الأجهزة غير مشمول. الأسعار المبيّنة للخزانة أو سطح العمل فقط لا تشمل الجهاز.')));if(project.pieces.some(p=>['washer-space','dryer-space'].includes(p.type)))e.append(make('p',{class:'muted','data-laundry-excluded':'true'},tr('Laundry appliance allowances are unpriced. Actual washer/dryer supply, plumbing, drainage, electrical, ventilation and installation require separate site and supplier verification.','حيزا الغسالة والنشافة غير مسعّرين. توريد الأجهزة الفعلية والسباكة والصرف والكهرباء والتهوية والتركيب تحتاج تسعيراً وتحققاً منفصلين من الموقع والمورد.')));if(q.unquotedFronts?.length)e.append(make('p',{class:'muted','data-unquoted-fronts':'true'},tr('Sliding track, hardware and front finish/mirror surcharge require a separate supplier quotation. The shown amount is only a baseline reference, not the total price.','تتطلب تكلفة مسار السحب والإكسسوارات وتشطيب الدرف أو المرايا عرض سعر منفصلاً من المورد. المبلغ المعروض مرجع أساسي فقط وليس السعر الإجمالي.')));if(q.unquotedLighting?.length)e.append(make('p',{class:'muted','data-unquoted-lighting':'true'},tr('Requested vertical cabinet lighting is illustrative. LED, driver, wiring and installation require a separate supplier quote and staff review; shown amount is not the total price.','إضاءة الخزانة العمودية المطلوبة توضيحية. تحتاج إضاءة LED والمشغّل والأسلاك والتركيب إلى عرض سعر منفصل ومراجعة مختصة؛ المبلغ المعروض ليس السعر الإجمالي.')));if(q.unquotedTableProfiles?.length)e.append(make('p',{class:'muted','data-unquoted-table-profiles':'true'},unquotedTableProfileNote(project,lang)));if(q.unquotedSectionalHands?.length)e.append(make('p',{class:'muted','data-unquoted-sectional-hands':'true'},unquotedSectionalHandNote(project,lang)));if(q.unquotedUpholsteryProfiles?.length)e.append(make('p',{class:'muted','data-unquoted-upholstery-profiles':'true'},unquotedUpholsteryProfileNote(project,lang)));if(q.unquotedShelfPositions?.length)e.append(make('p',{class:'muted','data-unquoted-shelf-positions':'true'},tr('Custom shelf drilling, attachment and support verification are unquoted. Shelf underside heights: ','حفر الرفوف المخصصة وتثبيتها والتحقق من الدعامات غير مسعّرة. ارتفاعات أسفل الرفوف: ')+q.unquotedShelfPositions.map(x=>x.shelfHeightsMm.join(', ')+' '+tr('mm','مم')).join('; ')));if(q.unquotedPlinths?.length)e.append(make('p',{class:'muted','data-unquoted-plinths':'true'},tr('Recessed plinth boards, joinery, fitting and support are unquoted. Height: ','ألواح القاعدة الغاطسة والتجميع والتركيب والدعامات غير مسعّرة. الارتفاع: ')+q.unquotedPlinths.map(x=>x.plinthHeightMm+' '+tr('mm','مم')).join('; ')));if(q.unquotedBackThicknesses?.length)e.append(make('p',{class:'muted','data-unquoted-back-thicknesses':'true'},tr('Custom back board, edging, joinery and support are unquoted. Thickness: ','لوح الظهر المخصص والتلبيس والتجميع والدعامات غير مسعّرة. السماكة: ')+q.unquotedBackThicknesses.map(x=>x.backThicknessMm+' '+tr('mm','مم')).join('; ')));if(q.unquotedPartitions?.length)e.append(make('p',{class:'muted','data-unquoted-partitions':'true'},tr('Added divider, split shelves, edging, machining and supports are unquoted. Center from cabinet left: ','الفاصل الإضافي والرفوف المقسمة والتلبيس والتصنيع والدعامات غير مسعّرة. المركز من يسار الخزانة: ')+q.unquotedPartitions.map(x=>x.partitionCenterMm+' '+tr('mm','مم')).join('; ')));if(q.unquotedDrawerOpeningHeights?.length)e.append(make('p',{class:'muted','data-unquoted-drawer-openings':'true'},tr('Custom drawer runners, machining and supports are unquoted. Openings bottom to top: ','سحابات الأدراج المخصصة والتصنيع والدعامات غير مسعّرة. الفتحات من الأسفل إلى الأعلى: ')+q.unquotedDrawerOpeningHeights.map(x=>x.drawerOpeningHeightsMm.join(', ')+' '+tr('mm','مم')).join('; ')));if(q.unquotedShelfThicknesses?.length)e.append(make('p',{class:'muted','data-unquoted-shelf-thicknesses':'true'},tr('Thicker shelf board, edging, machining and supports are unquoted. Board thickness: ','لوح الرف السميك والتلبيس والتصنيع والدعامات غير مسعّرة. سماكة اللوح: ')+q.unquotedShelfThicknesses.map(x=>x.shelfThicknessMm+' '+tr('mm','مم')).join('; ')));if(q.unquotedRailPositions?.length)e.append(make('p',{class:'muted','data-unquoted-rail-positions':'true'},tr('Custom rail supports, boring and fitting unquoted. Rail centers from cabinet floor: ','تثبيت قضيب التعليق المخصص وحفره وتركيبه غير مسعّرة. ارتفاعات مركز القضيب من أرضية الخزانة: ')+q.unquotedRailPositions.map(x=>x.railHeightMm+' mm').join('; ')));if(q.unquotedHandleSystems?.length)e.append(make('p',{class:'muted','data-unquoted-handle-systems':'true'},tr('Handleless push-to-open appearance is conceptual. Mechanisms, drilling, fitting and installation are unquoted; baseline priced reference only.','مظهر الفتح بالضغط بدون مقابض تصوري. الآليات والحفر والتثبيت والتركيب غير مسعّرة؛ المرجع المسعّر أساسي فقط.')));if(q.unquotedDoorHinges?.length)e.append(make('p',{class:'muted','data-unquoted-door-hinges':'true'},tr('Custom right-side hinge hardware and installation are unquoted. The priced reference is not the total supplier quote.','إكسسوارات المفصل الأيمن المخصص والتركيب غير مسعّرة. المرجع المسعّر ليس إجمالي عرض المورد.')));if(q.unquotedGlazingProfiles?.length)e.append(make('p',{class:'muted','data-unquoted-glazing-profiles':'true'},unquotedGlazingProfileNote(project,lang)));if(furnishing)e.append(make('p',{class:'muted','data-unquoted-furnishings':'true'},furnishing));const dl=make('div',{class:'price-lines'});for(const i of q.items){const p=project.pieces.find(p=>p.id===i.id);if(!p)continue;const row=make('div',{class:'price-row'});const amount=i.priceStatus==='excluded'?(['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(p.type)?tr('Supply / installation unquoted','التوريد والتركيب غير مسعّرين'):tr('Supply excluded','التوريد غير مشمول')):money(i.amount)+(i.frontPriceStatus==='unquoted-sliding-front'?tr(' · reference only; front surcharge unquoted',' · مرجع فقط؛ تكلفة الدرف غير مسعّرة'):'')+(i.lightingPriceStatus==='unquoted-integrated-lighting'?tr(' · lighting unquoted',' · الإضاءة غير مسعّرة'):'')+(i.tableProfilePriceStatus==='unquoted-rounded-table-profile'?tr(' · reference only; rounded fabrication unquoted',' · مرجع فقط؛ تصنيع السطح المستدير غير مسعّر'):'')+(i.sectionalHandPriceStatus==='unquoted-sectional-hand'?tr(' · reference only; right-hand configuration unquoted',' · مرجع فقط؛ تكوين الامتداد الأيمن غير مسعّر'):'')+(i.upholsteryProfilePriceStatus==='unquoted-upholstery-profile'?tr(' · reference only; custom upholstery unquoted',' · مرجع فقط؛ التنجيد المخصص غير مسعّر'):'')+(i.shelfPositionPriceStatus==='unquoted-shelf-position-machining'?tr(' · custom shelf drilling unquoted',' · حفر الرفوف المخصصة غير مسعّر'):'')+(i.plinthPriceStatus==='unquoted-custom-plinth'?tr(' · recessed plinth boards and support unquoted',' · ألواح القاعدة الغاطسة والدعامات غير مسعّرة'):'')+(i.backThicknessPriceStatus==='unquoted-custom-back-board'?tr(' · custom back board and support unquoted',' · لوح الظهر المخصص والدعامات غير مسعّرة'):'')+(i.partitionPriceStatus==='unquoted-custom-partition'?tr(' · divider and split shelves unquoted',' · الفاصل والرفوف المقسمة غير مسعّرة'):'')+(i.drawerOpeningPriceStatus==='unquoted-custom-drawer-openings'?tr(' · custom drawer runners and machining unquoted',' · سحابات الأدراج المخصصة والتصنيع غير مسعّرة'):'')+(i.shelfThicknessPriceStatus==='unquoted-shelf-thickness'?tr(' · thicker shelf board and supports unquoted',' · لوح الرف السميك والدعامات غير مسعّرة'):'')+(i.railPositionPriceStatus==='unquoted-rail-position-hardware'?tr(' · rail support/boring unquoted',' · تثبيت وحفر قضيب التعليق غير مسعّرين'):'')+(i.handleSystemPriceStatus==='unquoted-push-to-open-hardware'?tr(' · push-to-open hardware unquoted',' · إكسسوارات الفتح بالضغط غير مسعّرة'):'')+(i.doorHingePriceStatus==='unquoted-door-hardware-configuration'?tr(' · custom hinge hardware unquoted',' · إكسسوارات المفصل المخصص غير مسعّرة'):'')+(i.glazingProfilePriceStatus==='unquoted-glazing-profile'?tr(' · reference only; custom glass treatment unquoted',' · مرجع فقط؛ معالجة الزجاج المخصصة غير مسعّرة'):'')+(i.priceStatus==='cabinet-only'?tr(' · cabinet',' · الخزانة فقط'):i.priceStatus==='worktop-only'?tr(' · worktop only',' · سطح العمل فقط'):'');row.append(make('span',{},titleFor(p)),make('b',{},amount));dl.append(row)}e.append(dl);e.nextElementSibling?.classList.contains('reader-controls')&&e.nextElementSibling.remove();e.after(readerControls());refreshReader()}
function renderViews(){syncConfiguredPlacement();if(mode!=='3d'){endFrontPick();endWalk();}syncWorkspaceShell();syncWalkUI();syncFrontPickUI();syncBatchOperationUI();syncLightingUI();$('#workspace-precision').hidden=mode!=='plan';referenceUnderlay.refresh(mode==='plan');syncPlanMove();syncPlanCameraControls();syncAlignment();syncGroup();const renderDetail=$('#render-selected-detail'),caption=$('#detail-render-caption'),p=current();
 if(renderDetail)renderDetail.disabled=!p;
 if(caption){const state=p?activeOperation(p.id):null,parts=[];if(state?.door>0){const n=Array.isArray(state.doorParts)?state.doorParts.length:cabinetOperationPlan(p).doors.length;parts.push(cabinetOperationPlan(p).doorMode==='sliding'?tr('One sliding panel · '+Math.round(state.door*100)+'% travel','درفة سحّابة واحدة · '+Math.round(state.door*100)+'٪ من الحركة'):tr(n+' '+(n===1?'door':'doors')+' '+Math.round(state.door*100)+'% open',n+' درفة مفتوحة '+Math.round(state.door*100)+'٪'));}if(state?.drawer>0){const n=Array.isArray(state.drawerParts)?state.drawerParts.length:cabinetOperationPlan(p).drawers.length;parts.push(tr(n+' '+(n===1?'drawer':'drawers')+' '+Math.round(state.drawer*100)+'% open',n+' درج مفتوح '+Math.round(state.drawer*100)+'٪'));}caption.textContent=p?titleFor(p)+' · '+(parts.length?parts.join(tr(', ','، ')):inspectId===p.id?tr('inside inspection','فحص الداخل'):tr('selected furniture','الأثاث المحدد')):tr('Select furniture in the model or plan to see its close-up.','اختر أثاثاً في النموذج أو المخطط لعرض تفاصيله.');}
 const renderActions=$('#workspace-render-actions');renderActions?.setAttribute('aria-label',tr('Render current design','عرض التصميم الحالي'));
 const inspectButton=$('#inspect-selected');inspectButton.hidden=!current()||current().type==='room-divider'||!interiorFor(current());inspectButton.setAttribute('aria-pressed',String(!!inspectId&&inspectId===selected));if(current())inspectButton.setAttribute('aria-label',tr('Inspect inside: ','عاين الداخل: ')+titleFor(current()));$('#quick-place').hidden=!pendingAdd||mode!=='plan';$('#plan').toggleAttribute('hidden',mode==='3d');$('#viewport').toggleAttribute('hidden',mode!=='3d');$('#viewport').dataset.cameraMode=cameraMode;$('#viewport').dataset.operatedPieces=String(Object.keys(operations).length);$('#view-plan').setAttribute('aria-pressed',String(mode==='plan'));$('#view-3d').setAttribute('aria-pressed',String(mode==='3d'));if(mode==='3d'&&designVisible())requestAnimationFrame(()=>{if(project&&mode==='3d'&&designVisible())renderer?.render(project,selected,viewOptions())})}
function renderReview(){const e=$('#project-review');if(!e||!project)return;const r=reviewProject(project,activeBudget);e.replaceChildren();const h=make('h3',{},tr('Design review','مراجعة التصميم'));e.append(h);const entryAccess=entrywayClearanceNote(project,lang);if(entryAccess)e.append(make('p',{class:'review-check','data-entry-access':'true','data-severity':'info'},entryAccess));const order={error:0,warning:1,info:2};for(const c of [...(r.checks||[])].sort((a,b)=>order[a.severity]-order[b.severity])){const p=make('p',{class:'review-check','data-severity':c.severity},lang==='ar'?(c.detailAr||c.detail):c.detail);e.append(p)}if(!r.checks?.length)e.append(make('p',{},tr('No checked geometry conflicts found.','لا توجد تعارضات هندسية ضمن الفحوص المتاحة.')));}
function applyMeasuredColumns(columns,candidateId,removed=false){
 try{
  const next=applyEdit(project,{op:'room',patch:{columns}});
  if(JSON.stringify(project)===JSON.stringify(next)){status('No column changes to apply.','لا توجد تغييرات على العمود لتطبيقها.');return true;}
  commit(next);status(removed?'Measured column removed. Furniture and priced subtotal are unchanged.':'Measured column saved. Furniture and priced subtotal are unchanged.',removed?'تم حذف العمود المقاس. لم يتغيّر الأثاث أو المجموع الجزئي المسعّر.':'تم حفظ العمود المقاس. لم يتغيّر الأثاث أو المجموع الجزئي المسعّر.');return true;
 }catch(error){
  const message=String(error.message||''),errors=message.split('; '),columnConflict=errors.some(e=>e.startsWith(candidateId+' overlaps measured column ')||e.includes(' overlaps measured column '+candidateId)&&!project.pieces.some(p=>e.startsWith(p.id+' ')));
  const reasons=message.includes('column dimensions')?['Check column dimensions and room bounds.','تحقّق من قياسات العمود وحدود الغرفة.']:message.includes('measured door reserve')?['Column blocks the measured door access reserve.','يتداخل العمود مع مساحة دخول الباب المقاسة.']:message.includes('measured window reserve')?['Column blocks the measured window reserve.','يتداخل العمود مع المساحة المحجوزة للنافذة المقاسة.']:columnConflict?['Column overlaps another measured column.','يتداخل العمود مع عمود مقاس آخر.']:message.includes('overlaps measured column')?['Column overlaps existing furniture.','يتداخل العمود مع الأثاث الحالي.']:['Check the measured column and site dimensions.','تحقّق من العمود المقاس وقياسات الموقع.'];
  status('Column change not applied. '+reasons[0]+' Design unchanged.','لم يُطبّق تعديل العمود. '+reasons[1]+' لم يتغيّر التصميم.',true);return false;
 }
}
let measuredDraftProject=null;
function renderRoomOpenings(){
 const mount=$('#room-features-mount');if(!mount)return;
 const wasOpen=mount.querySelector('#room-features')?.open??false,columnOpen=mount.querySelector('#room-columns')?.open??false,utilityOpen=mount.querySelector('#room-utilities')?.open??false,footprintOpen=mount.querySelector('#room-footprint')?.open??false;
 const draftIds=['room-features','room-columns','room-utilities','room-footprint'],drafts=new Map();
 if(measuredDraftProject===project)for(const id of draftIds){const draft=mount.querySelector('#'+id)?.getDraft?.();if(draft)drafts.set(id,draft);}
 measuredDraftProject=project;
 const controls=mountRoomFeatures({room:project.room,lang,createId:uid,onApply:feature=>{const features=[...(project.room.features??[])],i=features.findIndex(f=>f.id===feature.id);if(i<0)features.push(feature);else{if(sameCheckpointProject(features[i],feature)){status('No opening changes to apply.','لا توجد تغييرات على الفتحة لتطبيقها.');return true;}features[i]=feature;}return edit({op:'room',patch:{features}});},onRemove:id=>edit({op:'room',patch:{features:(project.room.features??[]).filter(f=>f.id!==id)}})});controls.open=wasOpen;
 const columnControls=mountRoomColumns({room:project.room,lang,createId:uid,onApply:column=>{const columns=[...(project.room.columns??[])],i=columns.findIndex(c=>c.id===column.id);if(i<0)columns.push(column);else columns[i]=column;return applyMeasuredColumns(columns,column.id);},onRemove:id=>applyMeasuredColumns((project.room.columns??[]).filter(c=>c.id!==id),id,true)});
 columnControls.open=columnOpen;
 const utilities=mountRoomUtilities({room:project.room,lang,createId:uid,onApply:point=>{const records=[...(project.room.utilities??[])],idx=records.findIndex(x=>x.id===point.id);if(idx<0)records.push(point);else records[idx]=point;return edit({op:'room',patch:{utilities:records}});},onRemove:id=>edit({op:'room',patch:{utilities:(project.room.utilities??[]).filter(u=>u.id!==id)}})});
 utilities.open=utilityOpen;const footprint=mountRoomFootprint({room:project.room,lang,onApply:notch=>edit({op:'room',patch:{notch}})});footprint.open=footprintOpen;mount.replaceChildren(footprint,controls,columnControls,utilities);
 for(const control of [footprint,controls,columnControls,utilities])if(drafts.has(control.id))control.restoreDraft?.(drafts.get(control.id));
 if(project.room.notch){const comparison=mountNotchPlanning({project,getProject:()=>project,getBudget:()=>activeBudget,lang,onPreview:(next,label)=>presentationView.show(next,label,{notchDraft:true,budget:activeBudget}),onApply:(next,revision)=>{if(!project||projectRevision(project)!==revision||JSON.stringify(next.room)!==JSON.stringify(project.room)||next.id!==project.id)return false;if(!confirm(tr('Replace all furniture with this measured layout? Existing manual configurations will be replaced. Room measurements stay unchanged. You can Undo.','استبدال الأثاث بهذا التقسيم؟ ستُستبدل الإعدادات اليدوية. تبقى القياسات دون تغيير ويمكنك التراجع.')))return false;if(projectRevision(project)!==revision)return false;try{stopPlanMove();pendingAdd=null;configuredPlacement=null;selected=null;inspectId=null;commit(next);showWorkspace('design',{scroll:true});status('Measured L-shaped layout applied as one revision.','تم تطبيق التقسيم المقاس كتعديل واحد.');return true;}catch{return false;}}});if(comparison)mount.append(comparison);}

}
function render(){if(!project)return;$('#project-name').value=project.name;if(roomDraftProject!==project){roomDraftProject=project;$('#room-w').value=project.room.w;$('#room-d').value=project.room.d;$('#room-h').value=project.room.h;}$('#undo').disabled=!history.length;$('#redo').disabled=!future.length;drawPlan();renderRoomOpenings();renderCatalog();renderProperties();renderQuote();renderReview();refreshPieceSelect();renderOperationUI();refreshWorkspaceSummary();renderViews();designerView?.refresh?.();knowledgePreview?.refresh?.();applyLocalizedAccessibility({lang,project,selected,titleFor});syncWalkUI();}
const renderer=createRenderer($('#viewport'),id=>choose(id),{onPartPick:frontPicked,onWalkChange:walkChanged,onViewChange:view=>{if(cameras.has(view)||view==='walk'){cameraMode=view;$('#viewport').dataset.cameraMode=view;if(view!=='walk')$('#workspace-view-controls')?.setCamera?.(view);}}});
for(const b of $$('#studio-lighting-controls [data-lighting-mode]'))b.addEventListener('click',()=>setLightingMode(b.dataset.lightingMode));
$('#walk-toggle').addEventListener('click',()=>{if(walkState.active){endWalk();$('#walk-toggle').focus({preventScroll:true});}else startWalk();});
$('#walk-reset').addEventListener('click',()=>{if(!walkState.active)return;renderer.resetWalk?.();const state=renderer.getWalkState?.();if(state)walkChanged(state);});
$('#walk-focus').addEventListener('click',()=>{if(walkState.active)$('#viewport').focus({preventScroll:true});});
for(const button of $$('[data-walk-action]'))button.addEventListener('click',()=>{if(!walkState.active)return;const state=renderer.walkStep?.(button.dataset.walkAction);if(state)walkChanged(state);});
for(const b of $$('[data-start]'))b.addEventListener('click',()=>boot(b.dataset.start));
$('#home').addEventListener('click',()=>{stopPlanMove();reader.stop();clearOperationView(true);designerView?.cancel?.();collectionFurniture?.close?.();projectsView?.close?.();$('#studio').hidden=true;$('#collections-page').hidden=true;$('#projects-page').hidden=true;$('#welcome').hidden=false;$('#continue-project').hidden=!project;pendingAdd=null;markNav('discover');renderProjectShelf()});
$('#continue-project').addEventListener('click',()=>{if(!project)return;$('#welcome').hidden=true;$('#collections-page').hidden=true;$('#projects-page').hidden=true;$('#studio').hidden=false;showWorkspace('design');render();markNav('designer');status('Current project continued.','تمت متابعة المشروع الحالي.');});
$('#lang').addEventListener('click',()=>{reader.stop();lang=lang==='en'?'ar':'en';if(!alignment)clearAlignment();translate();briefView?.setLanguage?.(lang);showroomView?.setLanguage?.(lang);collectionFurniture?.setLanguage?.(lang);collectionMaterials?.setLanguage?.(lang);projectsView?.setLanguage?.(lang);$('#collections-tabs')?.setAttribute('aria-label',tr('Collections','المجموعات'));presentationView?.setLanguage?.(lang);designerView?.setLanguage?.(lang);recordedAIExample?.refresh?.();render();renderProjectShelf();status('Language changed.','تم تغيير اللغة.')});
$('#inspect-selected').addEventListener('click',()=>$('#interior-inspect')?.click());
$('#view-plan').addEventListener('click',()=>{mode='plan';renderViews()});
$('#view-3d').addEventListener('click',()=>{endWalk();mode='3d';pendingAdd=null;renderViews()});
$('#search').addEventListener('input',renderCatalog);
$('#catalog-category').addEventListener('change',renderCatalog);
$('#catalog-scope').addEventListener('change',renderCatalog);
for(const k of ['w','d','h'])$('#catalog-max-'+k).addEventListener('input',renderCatalog);
$('#catalog-size-clear').addEventListener('click',()=>{for(const k of ['w','d','h'])$('#catalog-max-'+k).value='';renderCatalog();});
$('#catalog-configure-toggle').addEventListener('click',()=>{configureLibrary=!configureLibrary;renderCatalog();});
const libraryConfigurator=mountLibraryConfigurator({getLanguage:()=>lang,onChoose:armConfiguredPlacement});
$('#undo').addEventListener('click',()=>travel(history,future));
$('#redo').addEventListener('click',()=>travel(future,history));
$('#room-apply').addEventListener('click',e=>{e.preventDefault();edit({op:'room',patch:{w:Number($('#room-w').value),d:Number($('#room-d').value),h:Number($('#room-h').value)}})});
$('#project-name').addEventListener('change',()=>{const name=$('#project-name').value.trim().slice(0,100);if(name&&name!==project.name)commit({...clone(project),name});else render()});
function save(){try{if(!project)throw Error('empty');const result=projectShelf.save({project,history,future,...(activeBudget?{budget:activeBudget}:{})},{expectedToken:savedToken});savedToken=result.token;setDirty(false);renderProjectShelf();refreshCheckpointUI(true);if(result.quickResume)status('Saved on this device.','تم الحفظ على هذا الجهاز.');else status('Saved in Projects on this device; quick resume storage was full.','تم الحفظ في المشاريع على هذا الجهاز؛ مساحة الاستئناف السريع ممتلئة.');}catch(e){if(e?.code==='SAVED_COPY_CHANGED'){renderProjectShelf();status('The saved copy changed or was removed in another tab. Nothing was saved. Export this working design or reopen the latest saved copy before editing further.','تغيّرت النسخة المحفوظة أو أُزيلت في تبويب آخر. لم يُحفظ شيء. صدّر هذا التصميم العامل أو افتح أحدث نسخة محفوظة قبل متابعة التعديل.',true);return;}if(e?.code==='SHELF_FULL'){status('Twenty saved projects are already stored. Export a copy, then remove a saved copy in Projects to make space. Your current design is unchanged.','هناك عشرون مشروعاً محفوظاً بالفعل. صدّر نسخة، ثم أزل نسخة محفوظة من المشاريع لإتاحة مساحة. لم يتغيّر تصميمك الحالي.',true);return;}status('Could not save on this device. Export the project to keep a copy; existing saved projects are unchanged.','تعذّر الحفظ على هذا الجهاز. صدّر المشروع للاحتفاظ بنسخة؛ المشاريع المحفوظة السابقة لم تتغيّر.',true)}}
function restoreSaved(data,token){if(!data?.project||validate(data.project).length)throw Error('invalid');referenceUnderlay.reset();stopPlanMove();planCamera=null;planCameraKey=null;reader.stop();clearOperationView(true);lightingMode='day';project=clone(data.project);savedToken=token;activeBudget=validBudget(data.budget)?data.budget:null;budgetFieldKey=null;setDirty(false);history=Array.isArray(data.history)?data.history.filter(x=>x?.id===data.project.id&&!validate(x).length).slice(-60):[];future=Array.isArray(data.future)?data.future.filter(x=>x?.id===data.project.id&&!validate(x).length).slice(-60):[];selected=null;inspectId=null;pendingAdd=null;mode='3d';$('#welcome').hidden=true;$('#collections-page').hidden=true;$('#projects-page').hidden=true;$('#studio').hidden=false;resetWorkspace();renderer.reset();render();markNav('designer');status('Saved project reopened.','تم فتح المشروع المحفوظ.');return true;}
function load(id){if(!mayReplace())return;try{const loaded=projectShelf.loadWithToken(typeof id==='string'?id:undefined);return restoreSaved(loaded.data,loaded.token)}catch{status('No valid saved project on this device.','لا يوجد مشروع محفوظ صالح على هذا الجهاز.',true);return false;}}
function renderProjectShelf(){
 if(!projectsView)return;
 let records=[],storageError=false;try{records=projectShelf.list()}catch{storageError=true;}
 let detachedCheckpoints=[],unreadableCheckpoints=0;
 if(!storageError&&!$('#projects-page').hidden){try{const retained=checkpointStore.listDetached([...records.map(r=>r.id),...(project?[project.id]:[])]);detachedCheckpoints=retained.records;unreadableCheckpoints=retained.unreadable;}catch{unreadableCheckpoints=1;}}
 projectsView.update({project,records,storageError,dirty,history,future,budget:activeBudget,selected,detachedCheckpoints,unreadableCheckpoints});
}
function recoverDetachedCheckpoint(observed){
 try{
  const projectId=observed?.project?.id,checkpointId=observed?.id;
  function verified(){
   if(project?.id===projectId||projectShelf.list().some(r=>r.id===projectId))throw Error('Checkpoint project is available in Projects');
   const record=checkpointStore.load(projectId,checkpointId);
   if(record.name!==observed.name||record.savedAt!==observed.savedAt||!sameCheckpointProject(record.project,observed.project))throw Error('Checkpoint changed');return record;
  }
  let record=verified();const warning=dirty?tr(' Unsaved changes in your current design will be discarded.',' سيتم تجاهل التعديلات غير المحفوظة في التصميم الحالي.'):'';
  if(!confirm(tr('Recover an independent unsaved copy of checkpoint “','استعد نسخة مستقلة غير محفوظة من نقطة المراجعة «')+record.name+tr('”? No budget or Undo/Redo history is retained in the checkpoint. The original checkpoint will not change.','»؟ لا تحتوي نقطة المراجعة على ميزانية أو سجل تراجع وإعادة. لن تتغيّر نقطة المراجعة الأصلية.')+warning)){status('Recovery cancelled. Current design and stored checkpoints are unchanged.','أُلغيت الاستعادة. لم يتغيّر التصميم الحالي أو نقاط المراجعة المخزنة.');return false;}
  record=verified();
  const occupied=new Set([projectId,project?.id,...projectShelf.list().map(r=>r.id)]);
  let id;for(let i=0;i<5;i++){const candidate=uid();if(occupied.has(candidate))continue;try{if(!checkpointStore.list(candidate).length){id=candidate;break;}}catch{}}
  if(!id)throw Error('Independent ID unavailable');
  const next=independentConceptCopy({project:record.project,budget:null},id,tr(' · Recovered',' · مستعاد'));
  if(!openProject(next.project,null))throw Error('Open failed');setDirty(true);
  status('Independent checkpoint copy opened. Set a new budget and save it if desired; the original checkpoint is unchanged.','فُتحت نسخة مستقلة من نقطة المراجعة. حدّد ميزانية جديدة واحفظها إن رغبت؛ لم تتغيّر نقطة المراجعة الأصلية.');return true;
 }catch(e){renderProjectShelf();status('Could not recover this checkpoint. Check the refreshed Projects list; current design and stored checkpoints are unchanged.','تعذّرت استعادة نقطة المراجعة. راجع قائمة المشاريع المحدّثة؛ لم يتغيّر التصميم الحالي أو نقاط المراجعة المخزنة.',true);return false;}
}
function duplicateSavedProject(id){
 if(!mayReplace())return false;
 try{const duplicate=projectShelf.duplicate(id,uid(),tr(' · Copy',' · نسخة'));if(openProject(duplicate.project,duplicate.budget??null)){setDirty(true);status('Independent copy ready. Save to add it to Projects.','النسخة المستقلة جاهزة. احفظها لإضافتها إلى المشاريع.');return true;}}
 catch{status('Could not duplicate this saved project.','تعذّر نسخ هذا المشروع المحفوظ.',true);}return false;
}
function removeSavedProject(id,observedData){
 try{
  const entry=projectShelf.list().find(r=>r.id===id);if(!entry||JSON.stringify(entry.data)!==JSON.stringify(observedData))throw Object.assign(Error('Saved copy changed'),{code:'SAVED_COPY_CHANGED'});
  if(!confirm(tr('Remove the saved copy of “','أزل النسخة المحفوظة من «')+entry.data.project.name+tr('” from this device? Its saved geometry and Undo/Redo history will be removed. Any active working design and separately named checkpoints are retained.','» من هذا الجهاز؟ ستُزال هندستها المحفوظة وسجل التراجع والإعادة المحفوظ. يبقى التصميم الحالي العامل ونقاط المراجعة المسماة المنفصلة.'))){status('Removal cancelled. Saved designs unchanged.','أُلغيت الإزالة. لم تتغيّر التصاميم المحفوظة.');return false;}
  projectShelf.remove(id,{expectedToken:JSON.stringify(observedData)});
  if(project?.id===id){savedToken=null;setDirty(true);}
  renderProjectShelf();refreshCheckpointUI(true);$('#projects-saved-heading')?.focus({preventScroll:true});
  status('Saved copy removed from this device. Active design unchanged; named checkpoints retained.','أُزيلت النسخة المحفوظة من هذا الجهاز. لم يتغيّر التصميم الحالي؛ بقيت نقاط المراجعة المسماة.');return true;
 }catch(e){renderProjectShelf();($$('[data-remove-saved]').find(x=>x.dataset.removeSaved===id)||$('#projects-saved-heading'))?.focus({preventScroll:true});if(e?.code==='SAVED_COPY_CHANGED')status('The saved copy changed or was removed in another tab. No saved design was removed by this action. Review the refreshed Projects list; your working design is unchanged.','تغيّرت النسخة المحفوظة أو أُزيلت في تبويب آخر. لم يُزل هذا الإجراء تصميماً محفوظاً. راجع قائمة المشاريع المحدّثة؛ لم يتغيّر التصميم العامل.',true);
 else status('Could not confirm removal of the saved copy. Check Projects before retrying; your working design is unchanged.','تعذّر تأكيد إزالة النسخة المحفوظة. تحقّق من المشاريع قبل إعادة المحاولة؛ التصميم العامل لم يتغيّر.',true);return false;}
}
function openProjects(){designerView?.stopDictation?.();
 if(!$('#studio').hidden){endFrontPick();endWalk();stopPlanMove();reader.stop();pendingAdd=null;/* Keep current model, selection, history, budget and consultant state. */}
 collectionFurniture?.close?.();$('#studio').hidden=true;$('#welcome').hidden=true;$('#collections-page').hidden=true;$('#projects-page').hidden=false;$('#projects-status').textContent='';
 markNav('projects');renderProjectShelf();window.scrollTo({top:0,behavior:'auto'});return true;
}
function markNav(name){for(const n of ['discover','designer','collections','projects']){const b=$('#nav-'+n);if(b){if(n===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}}}
function scrollToSection(target){const e=$(target);e?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});}
function showWelcome(){if($('#welcome').hidden)$('#home').click();}
const collectionPanels={rooms:'#collections-rooms',furniture:'#collections-products',materials:'#collections-materials'};
function syncCollectionTab(tab){
 if(!Object.hasOwn(collectionPanels,tab))return false;collectionTab=tab;$('#collections-page').dataset.collectionTab=tab;
 for(const [key,target]of Object.entries(collectionPanels)){$(target).hidden=key!==tab;const button=$('#collections-tab-'+key);button.setAttribute('aria-selected',String(key===tab));button.tabIndex=key===tab?0:-1;}
 return true;
}
function openCollections(tab='furniture',roomKind=null){designerView?.stopDictation?.();
 if(!Object.hasOwn(collectionPanels,tab))return false;
 if(!$('#studio').hidden){endFrontPick();endWalk();stopPlanMove();reader.stop();pendingAdd=null;/* Pending consultant drafts remain in memory; no project revision or model call. */}
 projectsView?.close?.();$('#studio').hidden=true;$('#welcome').hidden=true;$('#projects-page').hidden=true;$('#collections-page').hidden=false;$('#collections-return-design').hidden=!project;$('#collections-status').textContent='';syncCollectionTab(tab);markNav('collections');
 if(roomKind&&tab==='rooms')requestAnimationFrame(()=>$('#collection-'+roomKind)?.scrollIntoView({block:'start',behavior:'auto'}));
 else window.scrollTo({top:0,behavior:'auto'});return true;
}
function addCollectionComponent(type){
 if(!CATALOG.some(c=>c.type===type))return false;
 if(!project){if(!confirm(tr('Start an empty 5000 × 4000 × 2700 mm room to place this component? You can change the room measurements before placing.','هل تريد بدء غرفة فارغة بقياس ٥٠٠٠ × ٤٠٠٠ × ٢٧٠٠ مم لوضع القطعة؟ يمكنك تغيير قياساتها قبل الوضع.')))return false;openProject(newProject('custom'));}
 else{$('#collections-page').hidden=true;$('#projects-page').hidden=true;$('#welcome').hidden=true;$('#studio').hidden=false;markNav('designer');}
 stopPlanMove();configuredPlacement=null;pendingAdd=type;mode='plan';showWorkspace('design',{scroll:true});render();requestAnimationFrame(()=>$('#view-plan')?.focus({preventScroll:true}));status('Choose a clear position on the actual plan to add this component. Nothing has been placed yet.','اختر موضعاً خالياً في المخطط الفعلي لإضافة القطعة. لم توضع أي قطعة بعد.');return true;
}
for(const button of $$('#collections-tabs [data-collection-tab]')){button.addEventListener('click',()=>syncCollectionTab(button.dataset.collectionTab));button.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const tabs=$$('#collections-tabs [data-collection-tab]'),i=tabs.indexOf(button),d=(e.key==='ArrowRight'?1:-1)*(lang==='ar'?-1:1),next=e.key==='Home'?tabs[0]:e.key==='End'?tabs.at(-1):tabs[(i+d+tabs.length)%tabs.length];syncCollectionTab(next.dataset.collectionTab);next.focus();});}
$('#collections-return-design').addEventListener('click',()=>{if(!project)return;collectionFurniture?.close?.();$('#continue-project').click();window.scrollTo({top:0,behavior:'auto'});});

function openBrief(kind=null){showWelcome();if(kind){const input=$('#brief-kind');if(input&&[...input.options].some(o=>o.value===kind)){input.value=kind;input.dispatchEvent(new Event('change',{bubbles:true}));}}markNav('designer');scrollToSection('#brief-mount');$('#brief-kind')?.focus({preventScroll:true});}
$('#save').addEventListener('click',save);$('#load').addEventListener('click',load);
let importSequence=0;
$('#import-concept').addEventListener('click',()=>$('#import-concept-file').click());
$('#import-concept-file').addEventListener('change',async e=>{
 const input=e.currentTarget,file=input.files?.[0],request=++importSequence,original=project;
 input.value='';if(!file)return;
 const stillCurrent=()=>request===importSequence&&!$('#projects-page').hidden&&project===original;
 try{
  if(file.size>MAX_CONCEPT_BYTES)throw Error('oversize');
  const parsed=parseConceptPackage(await file.text());
  if(!stillCurrent())return;
  const warning=dirty?tr(' Unsaved changes in your current design will be discarded.',' سيتم تجاهل التعديلات غير المحفوظة في التصميم الحالي.'):'';
  if(!confirm(tr('Open an independent editable copy of “','افتح نسخة مستقلة قابلة للتعديل من «')+parsed.project.name+tr('”? Existing saved projects will not be overwritten.','»؟ لن تُستبدل المشاريع المحفوظة.')+warning)){
   status('Import cancelled. Design unchanged.','أُلغي الاستيراد. لم يتغيّر التصميم.');return;
  }
  if(!stillCurrent())return;
  const occupied=new Set([parsed.project.id,project?.id]);try{for(const r of projectShelf.list())occupied.add(r.id)}catch{}
  let id;for(let i=0;i<5;i++){const candidate=uid();if(!occupied.has(candidate)){id=candidate;break}}
  if(!id)throw Error('unique id unavailable');
  const next=independentConceptCopy(parsed,id,tr(' · Imported',' · مستورد'));
  if(!openProject(next.project,next.budget))throw Error('open failed');
  setDirty(true);
  status('Independent editable copy imported. Save it to keep it on this device. Prices and checks were recalculated.','تم استيراد نسخة مستقلة قابلة للتعديل. احفظها للاحتفاظ بها على هذا الجهاز. أُعيد حساب الأسعار والفحوص.');
 }catch{
  if(stillCurrent())status('Could not open this concept JSON. Choose a supported, valid preliminary ELKA export up to 8 MiB. Design unchanged.','تعذّر فتح ملف التصميم JSON. اختر ملف إلكا مبدئياً صالحاً ومدعوماً حتى ٨ ميغابايت. لم يتغيّر التصميم.',true);
 }
});

const drawingPackage=mountDrawingPackage({getProject:()=>project,getSelected:()=>selected,getLanguage:()=>lang,validateProject:validate,labelFor:titleFor});
$('#drawing-package-open').addEventListener('click',e=>{if(!drawingPackage.show(e.currentTarget))status('No valid editable project for a drawing bundle.','لا يوجد مشروع قابل للتعديل صالح لحزمة الرسومات.',true);});
$('#export-technical').addEventListener('click',()=>{if(!project)return;try{const pkg=buildTechnicalPackage(project,activeBudget,{includeSiteSurvey:$('#technical-include-site-survey')?.checked===true,includeMountedSchedule:$('#technical-include-mounted-schedule')?.checked===true});const url=URL.createObjectURL(new Blob([pkg.bytes],{type:'application/zip'}));const a=make('a',{href:url,download:pkg.filename});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Preliminary technical ZIP exported. Not for production; factory review required.','تم تصدير الملف التقني المبدئي. غير صالح للتصنيع؛ يلزم تدقيق المصنع.');}catch{status('Could not export the technical review package. Design unchanged.','تعذّر تصدير ملف المراجعة التقنية. لم يتغيّر التصميم.',true);}});
$('#export').addEventListener('click',()=>{if(!project)return;const data={format:'ELKA-2.0-concept-v1',manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',project,...(validBudget(activeBudget)?{budgetJOD:activeBudget}:{}),estimate:estimate(project),review:reviewProject(project,activeBudget),bom:bom(project)};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=make('a',{href:url,download:'elka-concept-'+project.id+'.json'});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Concept package exported. Factory review required.','تم تصدير ملف التصميم المبدئي. يلزم تدقيق المصنع.')});
document.addEventListener('keydown',e=>{if(!project||$('#studio').hidden||e.defaultPrevented||e.isComposing||e.keyCode===229||document.querySelector('dialog[open]'))return;if(e.target?.closest?.('input,select,textarea')||e.target?.isContentEditable)return;if(e.key==='Escape'&&frontPickEnabled){e.preventDefault();endFrontPick();$('#front-pick-toggle')?.focus({preventScroll:true});return;}if(e.key==='Escape'&&walkState.active){e.preventDefault();endWalk();$('#walk-toggle').focus({preventScroll:true});return;}if(e.key==='Escape'&&$('#plan-group-controls')?.open&&groupUsable()){e.preventDefault();resetGroup(true);return;}if(e.key==='Escape'&&alignment){e.preventDefault();clearAlignment();alignmentStatus('Alignment preview cancelled. Design unchanged.','تم إلغاء معاينة المحاذاة. لم يتغيّر التصميم.');return;}if(e.key==='Escape'&&moveMode){e.preventDefault();if(cancelPlanDrag()){planMoveHint('Movement cancelled. Design unchanged.','تم إلغاء النقل. لم يتغيّر التصميم.');}else stopPlanMove();return;}if(!e.altKey&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?travel(future,history):travel(history,future)}else if(!e.altKey&&!e.shiftKey&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='y'){e.preventDefault();travel(future,history)}else if(e.key==='Escape'&&pendingAdd){e.preventDefault();pendingAdd=null;configuredPlacement=null;render();status('Placement cancelled.','تم إلغاء الإضافة.')}});
window.addEventListener('resize',()=>{workspaceLayout.refresh();syncWorkspaceShell();syncGroupPickUI();designerView?.refreshDictation?.();if(frontPickEnabled&&!designVisible())endFrontPick();if(walkState.active&&!designVisible())endWalk();if(cancelPlanDrag())planMoveHint('Movement cancelled.','تم إلغاء النقل.');if(compactWorkspace()&&workspaceTab!=='details'&&(readerState==='speaking'||readerState==='paused'))reader.stop();if(project&&mode==='3d'&&designVisible())renderer.render(project,selected,viewOptions())});
translate();
presentationView=mountPresentation({renderPreview,getLanguage:()=>lang,onEdit:(next,details)=>{if(details?.notchDraft){showWorkspace('design');$('#notch-layout-comparison')?.querySelector('summary')?.focus({preventScroll:true});return;}if(details?.aiDraft){showWorkspace('chat',{left:'chat',scroll:true});return;}if(details?.existing){if(project?.id===next.id){mode=details.returnMode==='plan'?'plan':'3d';showWorkspace('design');renderViews();(details.walkPose&&walkState.active?$('#walk-capture'):mode==='plan'?$('#view-plan'):$('#view-3d'))?.focus({preventScroll:true})}return;}openTemplateProject(next,Number.isFinite(details?.budget)?details.budget:null,details?.draftNote??'');}});
function renderCurrentDesign(initialView='room'){
 if(!project)return;
 let walkPose,walkFrame;
 if(initialView==='walk'){
  const live=renderer.getWalkState?.(),canvas=$('#viewport'),rect=canvas.getBoundingClientRect();
  if(mode!=='3d'||renderer.getView?.()!=='walk'||!live?.active||!live.pose||!['x','y','z','yaw','pitch'].every(k=>Number.isFinite(live.pose[k]))||!(rect.width>0&&rect.height>0)){
   status('No active walkthrough viewpoint to render.','لا توجد زاوية تجوّل نشطة لعرضها.',true);return false;
  }
  walkPose=clone(live.pose);walkFrame={width:canvas.width||rect.width,height:canvas.height||rect.height};
 }else {endFrontPick();endWalk();}
 cancelPlanDrag();const p=current();if(initialView==='detail'&&!p)return;const entry=p?CATALOG.find(x=>x.type===p.type):null;
 return presentationView.show(project,project.name,{existing:true,returnMode:mode,inspectId,operations:clone(operations),selectedId:p?.id??null,initialView,lightingMode,...(walkPose?{walkPose,walkFrame}:{}),selectedLabel:entry?(p.type==='wardrobe'&&['sliding','sliding-mirror'].includes(interiorFor(p)?.front)?{en:pieceDisplayLabel(p,'en'),ar:pieceDisplayLabel(p,'ar')}:{en:entry.label,ar:entry.labelAr}):null});
}
$('#presentation').addEventListener('click',()=>renderCurrentDesign());
$('#render-current-room').addEventListener('click',()=>renderCurrentDesign());
$('#render-selected-detail').addEventListener('click',()=>renderCurrentDesign('detail'));
$('#walk-capture').addEventListener('click',()=>renderCurrentDesign('walk'));
const designerMount=$('#ai-panel'),reviewDesignerService=createReviewDesignerService();
// The review-origin adapter only indicates where access may be checked;
// it does not grant adult authentication, cloud consent, or online access.
if(reviewDesignerService){
  const reviewModeCopy=(el,en,ar)=>{if(!el)return;el.dataset.en=en;el.dataset.ar=ar;el.textContent=tr(en,ar);};
  reviewModeCopy($('.atelier-release>span'),'Demonstration version · Illustrative pricing · Manufacturing unverified · AI access checked in Studio','نسخة تجريبية · أسعار توضيحية · التصنيع غير معتمد · يُتحقّق من صلاحية الذكاء الاصطناعي داخل الاستوديو');
  reviewModeCopy($('#heritage-design-mode'),'Guided design · AI access checked in Studio. Your description opens the local design brief; no request is sent.','تصميم إرشادي · يُتحقّق من صلاحية الذكاء الاصطناعي داخل الاستوديو. يفتح وصفك متطلبات التصميم المحلية؛ لا يُرسل أي طلب.');
}
knowledgePreview=mountKnowledgePreview({element:$('#knowledge-preview'),getProject:()=>project,getLanguage:()=>lang});
designerView=mountDesignerPanel({
 getProject:()=>project,getLanguage:()=>lang,service:reviewDesignerService,replyOptions:{isVisible:()=>!$('#studio').hidden&&leftTab==='chat'&&workspaceLayout.isPaneVisible('chat')&&!document.querySelector('dialog[open]'),beforeRead:()=>{reader.stop();return true;}},dictationOptions:{isVisible:()=>!$('#studio').hidden&&leftTab==='chat'&&workspaceLayout.isPaneVisible('chat')&&!document.querySelector('dialog[open]'),beforeStart:()=>{reader.stop();return true;}},onOpenDesign:()=>showWorkspace('design',{scroll:true}),localActions:['design','plan','estimate','library','materials','compare'],onNavigateLocal:navigateLocalWorkspace,getDesignContext:()=>({budgetJOD:activeBudget,selectedId:selected}),
 onHistory:command=>{if(!project||!['undo','redo'].includes(command))return false;const before=projectRevision(project);command==='undo'?travel(history,future):travel(future,history);return projectRevision(project)!==before;},
 onLocalFinish:review=>{try{if(!project||selected!==review.selectedId)return false;const next=approveLocalFinish(project,selected,review);commit(next);return true;}catch{return false;}},
 onLocalDimension:review=>{try{if(!project||selected!==review.selectedId)return false;const next=approveLocalDimension(project,selected,review);commit(next);return true;}catch{return false;}},
 onLocalRotation:review=>{try{if(!project||selected!==review.selectedId)return false;const next=approveLocalRotation(project,selected,review);commit(next);return true;}catch{return false;}},
 onLocalMove:review=>{try{if(!project||selected!==review.selectedId)return false;const next=approveLocalMove(project,selected,review);commit(next);return true;}catch{return false;}},
 onLocalRoomDimension:review=>{try{if(!project)return false;const next=approveLocalRoomDimension(project,review);commit(next);return true;}catch{return false;}},
 onLocalWorktop:review=>{try{if(!project||selected!==review.selectedId)return false;const next=approveLocalWorktop(project,selected,review);commit(next);return true;}catch{return false;}},
 onLocalStorage:review=>{try{if(!project||selected!==review.selectedId)return false;const next=approveLocalStorage(project,selected,review);commit(next);return true;}catch{return false;}},
 onPrepare:proposal=>validateProposal(project,proposal),
 onPreview:(candidate,title,details)=>presentationView.show(candidate,title,{...details,aiDraft:true}),
 onApply:(proposal,reviewed)=>{try{const next=approveProposal(project,proposal,reviewed);commit(next.project);return true;}catch(e){status('AI proposal was not applied: '+e.message,'لم يتم تطبيق اقتراح الذكاء الاصطناعي: '+e.message,true);return false;}}
});
if(designerMount&&designerView){
 designerMount.replaceChildren(designerView.element??designerView);
 if(reviewDesignerService){
  const reviewerActions=make('div',{class:'designer-actions','id':'adult-review-actions'});
  const link=make('a',{href:'/review/consent',class:'outline','data-en':'Review adult cloud consent','data-ar':'مراجعة موافقة البالغ على الخدمة السحابية'},tr('Review adult cloud consent','مراجعة موافقة البالغ على الخدمة السحابية'));
  const logout=make('form',{action:'/review/logout',method:'post'}),exit=make('button',{class:'outline',type:'submit',name:'logout',value:'1','data-en':'Sign out of adult review','data-ar':'تسجيل خروج المراجع البالغ'},tr('Sign out of adult review','تسجيل خروج المراجع البالغ'));logout.append(exit);reviewerActions.append(link,logout);designerMount.append(reviewerActions);
 }
}

briefView=mountBrief({lang,planOptions,renderPreview,onPreview:(next,label,brief)=>presentationView.show(next,label,{budget:brief?.budget??null,draftNote:brief?.draftNote??''}),kinds:['kitchen','wardrobe','bedroom','living','dining','office','dressing','entryway','laundry'],onChoose:(next,brief)=>openTemplateProject(next,Number.isFinite(brief?.budget)?brief.budget:null,brief?.draftNote??'')});$('#brief-mount')?.append(briefView);
showroomView=mountShowroom({lang,newProject,planOptions,renderPreview,onPreview:(next,label)=>presentationView.show(next,label),onChoose:(next)=>openTemplateProject(next)});$('#showroom-mount')?.append(showroomView);
collectionFurniture=mountCollectionsFurniture({lang,renderPreview,onAdd:addCollectionComponent,favoriteStore:catalogueFavorites,onFavoritesChange:()=>{if(project)renderCatalog()}});$('#collections-products').append(collectionFurniture.element);
collectionMaterials=mountCollectionsMaterials({lang,onOpenMaterials:()=>{if(!project){status('Open or create a design first to edit actual furniture materials.','افتح أو أنشئ تصميماً أولاً لتعديل خامات الأثاث الفعلية.');return false;}$('#collections-return-design').click();return navigateLocalWorkspace('materials');}});$('#collections-materials').append(collectionMaterials.element);

$('#showroom-start')?.addEventListener('click',()=>openCollections('rooms'));
$('#brief-start')?.addEventListener('click',()=>{markNav('designer');const target=$('#brief-mount');target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});target.querySelector('input,select,button')?.focus({preventScroll:true});});
if($('#resume-project'))$('#resume-project').addEventListener('click',load);
$('#home-design-start')?.addEventListener('click',()=>{const note=$('#home-design-prompt')?.value?.trim()??'';briefView?.setDraftNote?.(note);openBrief();status(note?'Your description is retained locally. Choose measurements; no AI request was sent.':'Choose your room and measurements.',''+(note?'تم الاحتفاظ بوصفك محلياً. اختر القياسات؛ لم يُرسل طلب للذكاء الاصطناعي.':'اختر نوع الغرفة والقياسات.'));});
for(const b of $$('[data-brief-kind]'))b.addEventListener('click',()=>openBrief(b.dataset.briefKind));
$('#nav-discover')?.addEventListener('click',()=>{showWelcome();markNav('discover');window.scrollTo({top:0,behavior:'auto'});});
$('#nav-designer')?.addEventListener('click',()=>{if(project){if($('#studio').hidden)$('#continue-project').click();markNav('designer');showWorkspace('chat',{left:'chat',scroll:true});}else openBrief();});
$('#nav-collections')?.addEventListener('click',()=>openCollections('furniture'));
for(const a of $$('#inspiration-collections a'))a.addEventListener('click',e=>{e.preventDefault();const href=a.getAttribute('href')||'';openCollections('rooms',href.startsWith('#collection-')?href.slice(12):null);});
$('#home-materials-link')?.addEventListener('click',e=>{e.preventDefault();openCollections('materials');});
projectsView=mountProjectsDashboard({lang,onOpenCurrent:()=>{$('#continue-project').click();window.scrollTo({top:0,behavior:'auto'});},onSave:save,onOpenSaved:load,onDuplicate:duplicateSavedProject,onRemoveSaved:removeSavedProject,onRecoverCheckpoint:recoverDetachedCheckpoint,onStartDesign:()=>openBrief(),onStartEmpty:()=>boot('custom'),onResume:()=>load()});$('#projects-dashboard-mount').append(projectsView.element);
$('#nav-projects')?.addEventListener('click',openProjects);
$('#home-projects-link')?.addEventListener('click',openProjects);
// Original V1 header/menu routes wired only to existing local editor and
// collection actions. No legacy service, staff authentication or contact links.
const heritageMenu=$('#heritage-menu'),heritageMenuOpen=$('#heritage-menu-open');
heritageMenuOpen.addEventListener('click',()=>{if(heritageMenu.open)return;$('#heritage-menu-current').hidden=!project;$('#heritage-menu-examples').hidden=!project;heritageMenu.showModal();heritageMenuOpen.setAttribute('aria-expanded','true');$('#heritage-menu-close').focus();});
$('#heritage-menu-close').addEventListener('click',()=>heritageMenu.close());
heritageMenu.addEventListener('close',()=>heritageMenuOpen.setAttribute('aria-expanded','false'));
heritageMenu.addEventListener('click',e=>{if(e.target===heritageMenu){const b=heritageMenu.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)heritageMenu.close();}});
$('#heritage-menu-language').addEventListener('click',()=>$('#lang').click());
function heritageRoute(route){
 if(heritageMenu.open)heritageMenu.close();
 if(route==='home')return $('#nav-discover').click();
 if(route==='studio')return $('#nav-designer').click();
 if(route==='brief')return openBrief();
 if(route==='custom')return $('[data-start=custom]').click();
 if(['rooms','furniture','materials'].includes(route))return openCollections(route);
 if(route==='projects')return openProjects();
 if(route==='current'&&project)return $('#continue-project').click();
 if(route==='inspiration'){showWelcome();markNav('discover');scrollToSection('#inspiration-collections');return;}
 if(route==='examples'&&project){if($('#studio').hidden)$('#continue-project').click();showWorkspace('chat',{left:'brief',scroll:true});const examples=$('#design-examples');if(examples){examples.open=true;requestAnimationFrame(()=>examples.scrollIntoView({block:'start',behavior:'auto'}));}}
}
for(const button of $$('[data-heritage-route]'))button.addEventListener('click',()=>heritageRoute(button.dataset.heritageRoute));
$('#heritage-header-start').addEventListener('click',()=>heritageRoute('studio'));
$('#heritage-open-studio').addEventListener('click',()=>heritageRoute('studio'));
$('#heritage-open-library').addEventListener('click',()=>heritageRoute('furniture'));
$('#heritage-custom-start').addEventListener('click',()=>heritageRoute('custom'));
$('#heritage-footer-inspiration').addEventListener('click',()=>heritageRoute('inspiration'));
$('#heritage-footer-projects').addEventListener('click',()=>heritageRoute('projects'));
for(const b of $$('[data-heritage-material]'))b.addEventListener('click',()=>{const material=b.dataset.heritageMaterial;openCollections('materials');requestAnimationFrame(()=>$('#collections-materials [data-collection-material="'+material+'"]')?.scrollIntoView({block:'start',behavior:'auto'}));});
$('#home-design-prompt').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('#home-design-start').click();}});

recordedAIExample=mountRecordedLocalAI({root:$('#recorded-local-ai'),data:recordedLocalAIData,getLanguage:()=>lang,openExample:turn=>{
 if(!mayReplace())return false;
 try{
  const parsed=parseConceptPackage(JSON.stringify({format:'ELKA-2.0-concept-v1',manufacturingStatus:'PRELIMINARY_NOT_FOR_PRODUCTION',project:turn.project,budgetJOD:turn.budgetJOD}));
  const occupied=new Set([parsed.project.id,project?.id]);try{for(const r of projectShelf.list())occupied.add(r.id)}catch{}
  let id;for(let i=0;i<5;i++){const candidate=uid();if(!occupied.has(candidate)){id=candidate;break}}
  if(!id)throw Error('unique id unavailable');
  const next=independentConceptCopy(parsed,id,tr(' · Recorded model example',' · مثال نموذجي مسجل'));
  if(!openProject(next.project,next.budget))throw Error('open failed');setDirty(true);
  status('Recorded local model design opened as a new editable copy. No AI call made.','فُتح تصميم النموذج المحلي المسجل كنسخة جديدة قابلة للتعديل. لم يُرسل طلب ذكاء اصطناعي.');return true;
 }catch{status('Recorded example could not be opened. Design unchanged.','تعذّر فتح المثال المسجّل. لم يتغيّر التصميم.',true);return false;}
}});

renderProjectShelf();
// New project model only. No requests to V15, API keys, provider calls or consent bypass.
