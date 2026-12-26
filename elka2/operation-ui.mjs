// Ephemeral viewing/inspection controls. Never edit, price or persist the model.
import {CATALOG} from './model.mjs';
import {cabinetOperationPlan} from './cabinet-operation.mjs';
let nextId=0;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const clamp=v=>Math.min(1,Math.max(0,Number.isFinite(v)?v:0));
const CAMERAS=[['orbit','Orbit / full model','دوران / النموذج الكامل'],['eye','Eye level','مستوى النظر'],['front','Front','أمامي'],['top','Top','علوي'],['left','Left','يسار'],['right','Right','يمين'],['back','Back','خلفي']];
export function mountViewControls({lang='en',camera='orbit',onCamera,onReset}={}){
 if(typeof onCamera!=='function'||typeof onReset!=='function')return null;
 const ar=lang==='ar',tr=(en,arabic)=>ar?arabic:en;
 let active=CAMERAS.some(c=>c[0]===camera)?camera:'orbit',busy=false;
 const root=el('section','workspace-view-controls');root.id='workspace-view-controls';root.dir=ar?'rtl':'ltr';
 const head=el('div','workspace-view-head');head.append(el('strong','',tr('Viewpoint','زاوية النظر')),el('small','',tr('Viewing only','للمعاينة فقط')));
 const buttons=el('div','workspace-view-buttons');buttons.setAttribute('role','group');buttons.setAttribute('aria-label',tr('3D camera viewpoint','زاوية الكاميرا ثلاثية الأبعاد'));
 const status=el('p','workspace-view-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const controls=CAMERAS.map(([key,en,arabic])=>{const b=el('button','workspace-camera',tr(en,arabic));b.id='camera-'+key;b.dataset.camera=key;b.type='button';b.setAttribute('aria-pressed',String(key===active));b.addEventListener('click',()=>go(key));buttons.append(b);return b});
 const reset=el('button','workspace-camera-reset',tr('Reset viewpoint','إعادة زاوية النظر'));reset.id='camera-reset';reset.type='button';
 const refresh=()=>{for(const b of controls){b.setAttribute('aria-pressed',String(b.dataset.camera===active));b.disabled=busy}reset.disabled=busy};
 async function go(key){
  if(busy)return;busy=true;status.textContent='';refresh();
  try{const result=await onCamera(key);if(result===false||result?.ok===false)throw Error('View unavailable');active=key;}
  catch{status.textContent=tr('This viewpoint is unavailable. The design is unchanged.','زاوية النظر هذه غير متاحة. لم يتغيّر التصميم.');}
  finally{busy=false;refresh()}
 }
 reset.addEventListener('click',async()=>{if(busy)return;busy=true;status.textContent='';refresh();try{const result=await onReset();if(result===false||result?.ok===false)throw Error('Reset unavailable');active='orbit';}catch{status.textContent=tr('Could not reset the viewpoint.','تعذّر إعادة زاوية النظر.')}finally{busy=false;refresh()}});
 const help=el('p','workspace-view-help',tr('Rotate or zoom the 3D view with drag and pinch. Camera changes do not edit the project.','دوّر أو كبّر المشهد ثلاثي الأبعاد بالسحب والتقريب. تغيير الكاميرا لا يعدّل المشروع.'));
 root.setCamera=next=>{if(CAMERAS.some(c=>c[0]===next)){active=next;refresh()}};root.append(head,buttons,reset,help,status);return root;
}
// The canonical operation helper should report only physical fronts present in
// the selected component. No geometry is invented by this UI.
function countsFrom(plan){
 if(!plan)return {door:0,drawer:0};
 const count=(value)=>Array.isArray(value)?value.length:Number.isInteger(value)?Math.max(0,value):0;
 return {door:count(plan.doors??plan.doorParts??plan.doorCount),drawer:count(plan.drawers??plan.drawerParts??plan.drawerCount)};
}
function warningCount(result){
 if(Array.isArray(result))return result.length;
 if(Array.isArray(result?.warnings))return result.warnings.length;
 if(Array.isArray(result?.collisions))return result.collisions.length;
 if(Array.isArray(result?.issues))return result.issues.length;
 return Number.isInteger(result?.count)&&result.count>=0?result.count:null;
}
export function mountOperationControls({project,piece,lang='en',state={},onOperation,operationPlan,operationClearance,capabilities,pieceLabel}={}){
 if(typeof onOperation!=='function')return null;
 const ar=lang==='ar',tr=(en,arabic)=>ar?arabic:en,uid='cabinet-operation-'+(++nextId);
 const root=el('section','operation-controls');root.id='operation-controls';root.dir=ar?'rtl':'ltr';root.setAttribute('aria-labelledby',uid+'-heading');
 const header=el('div','operation-header'),title=el('h3','operation-title',tr('Open cabinet fronts','فتح درف الخزانة والأدراج'));title.id=uid+'-heading';header.append(title,el('span','operation-badge',tr('View only','معاينة فقط')));root.append(header);
 if(!piece){root.append(el('p','operation-note',tr('Select furniture in the 3D view or floor plan to open its movable doors or drawers.','اختر قطعة أثاث في المشهد ثلاثي الأبعاد أو المخطط لفتح الدرف أو الأدراج المتحركة.')));return root}
 const raw=capabilities??(typeof operationPlan==='function'?operationPlan(piece,{door:1,drawer:1}):null);
 const desk=piece.type==='desk'&&raw?.conceptAssembly===true;const deskNames=[tr('Bottom drawer','الدرج السفلي'),tr('Middle drawer','الدرج الأوسط'),tr('Top drawer','الدرج العلوي')];if(desk)title.textContent=tr('Open desk drawers','فتح أدراج المكتب');
 const consoleAssembly=piece.type==='console'&&raw?.conceptAssembly===true;
 const vanityAssembly=piece.type==='vanity'&&raw?.conceptAssembly===true;
 const multiDrawerAssembly=consoleAssembly||vanityAssembly;
 const vanityLabel=id=>{const m=/^vanity-drawer-(?:body-)?([012])$/.exec(id||'');return m?deskNames[Number(m[1])]:null;};
 if(vanityAssembly)title.textContent=tr('Open vanity drawers','فتح أدراج التسريحة');
 const consoleNames=[tr('Left drawer (1)','الدرج الأيسر (١)'),tr('Right drawer (2)','الدرج الأيمن (٢)')];
 const consoleLabel=id=>{const m=/^console-drawer-(?:body-)?([01])$/.exec(id||'');return m?consoleNames[Number(m[1])]:null;};
 if(consoleAssembly)title.textContent=tr('Open console drawers','فتح أدراج الكونسول');
 const sliding=raw?.doorMode==='sliding';if(sliding){title.textContent=tr('Slide wardrobe panels','حرّك درف الخزانة السحّابة');root.dataset.doorMode='sliding';}
 const supported=countsFrom(raw),hasDoor=typeof raw?.door==='boolean'?raw.door:supported.door>0,hasDrawer=typeof raw?.drawer==='boolean'?raw.drawer:supported.drawer>0;
 if(!hasDoor&&!hasDrawer){root.append(el('p','operation-note',piece.type==='vanity'?tr('Drawer inspection needs a vanity at least 600 mm wide, 250 mm deep and 900 mm high, with a viable drawer envelope. This smaller model remains closed.','تحتاج معاينة الأدراج إلى تسريحة بعرض ٦٠٠ مم وعمق ٢٥٠ مم وارتفاع ٩٠٠ مم على الأقل مع حيز درج مناسب. يبقى هذا النموذج الأصغر مغلقاً.'):piece.type==='console'?tr('Drawer inspection needs a console at least 400 mm wide, 250 mm deep and 400 mm high, with a viable drawer envelope. This smaller model remains closed.','تحتاج معاينة الأدراج إلى كونسول بعرض ٤٠٠ مم وعمق ٢٥٠ مم وارتفاع ٤٠٠ مم على الأقل مع حيز درج مناسب. يبقى هذا النموذج الأصغر مغلقاً.'):tr('This selected component has no movable fronts in the model.','القطعة المحددة لا تحتوي على درف متحركة في النموذج.')));return root}
 if(pieceLabel)root.append(el('p','operation-piece',pieceLabel));
 const partIds={door:Array.isArray(raw?.doors)?raw.doors.map(p=>p?.part).filter(x=>typeof x==='string'):[],drawer:Array.isArray(raw?.drawers)?raw.drawers.map(p=>p?.part).filter(x=>typeof x==='string'):[]};
 const normalize=s=>{const out={door:hasDoor?clamp(s?.door):0,drawer:hasDrawer?clamp(s?.drawer):0};if(sliding){const requested=Array.isArray(s?.doorParts)?s.doorParts:partIds.door.slice(0,1);out.doorParts=requested.filter(id=>partIds.door.includes(id)).slice(0,1);if(!out.doorParts.length)out.door=0;out.drawer=0;return out;}for(const key of ['door','drawer']){const list=partIds[key],k=key+'Parts';if(list.length&&Array.isArray(s?.[k])){const parts=list.filter(id=>s[k].includes(id));if(parts.length!==list.length)out[k]=parts;if(!parts.length)out[key]=0;}}return out;};
 const chosenParts=(key,s=active)=>s[key+'Parts']??partIds[key];
 let active=normalize(state),busy=false,providedWarnings=null,providedIssues=null;
 const fields=el('div','operation-fields'),advisory=el('p','operation-advisory'),issueList=el('ul','operation-warning-details'),status=el('p','operation-status');issueList.hidden=true;
 advisory.id=uid+'-advisory';advisory.setAttribute('role','status');advisory.setAttribute('aria-live','polite');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const controls=[];
 const number=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{maximumFractionDigits:0,style:'percent'});
 function check(){
  let count=providedWarnings,issues=providedIssues;if(count===null&&(active.door>0||active.drawer>0)){
   if(typeof operationClearance==='function')try{const result=operationClearance(project,piece.id,{...active});count=warningCount(result);issues=result?.warnings??null;}catch{}
  }
  issueList.replaceChildren();
  issueList.hidden=!Array.isArray(issues)||!issues.length;
  if(!issueList.hidden){for(const warning of issues.slice(0,5)){
   if(!warning||typeof warning!=='object')continue;
   const deskPart=/^desk-drawer-([012])$/.exec(warning.part||''),part=/^(door|drawer)-(\d+)$/.exec(warning.part||''),partName=(vanityAssembly?vanityLabel(warning.part):null)||(consoleAssembly?consoleLabel(warning.part):null)||(deskPart?deskNames[Number(deskPart[1])]:part?(part[1]==='door'?tr('Door ','درفة '):tr('Drawer ','درج '))+part[2]:tr('Moving front','درفة متحركة'));
   const target=project?.pieces?.find(p=>p.id===warning.targetId),catalog=target&&CATALOG.find(c=>c.type===target.type);
   const obstacle=warning.code==='POSSIBLE_ROOM_SWEEP'?tr('room boundary','حدود الغرفة'):warning.code==='POSSIBLE_OPENING_SWEEP'?(warning.targetType==='window'?tr('measured window clearance','خلوص النافذة المقاسة'):tr('measured doorway clearance','خلوص الباب المقاس')):catalog?(ar?catalog.labelAr:catalog.label):tr('nearby furniture','أثاث مجاور');
   const travel=Number.isFinite(warning.obstructedTravelMm)?' · '+tr('approx. '+Math.ceil(warning.obstructedTravelMm)+' mm of travel obstructed','حركة معاقة بنحو '+Math.ceil(warning.obstructedTravelMm)+' ملم'):'';
   issueList.append(el('li','',partName+' · '+tr('may meet ','قد تصطدم بـ ')+obstacle+travel));
  }if(issues.length>5)issueList.append(el('li','',tr('Additional possible obstructions: ','عوائق محتملة أخرى: ')+(issues.length-5)));}
  advisory.dataset.warning=String(count!=null&&count>0);advisory.dataset.warningCount=String(count??0);
  advisory.textContent=count!=null&&count>0?tr('Possible modeled obstruction detected. Check clearance before use. This is a visual preview, not a physical safety approval.','تم رصد عائق محتمل في النموذج. تحقّق من مسافة الحركة قبل الاستخدام. هذه معاينة بصرية وليست موافقة على السلامة الفعلية.'):sliding?tr('Sliding travel is a concept preview only. One panel moves at a time; track, overlap, mirror safety, hardware and installation require supplier and factory review. No design, estimate or history changes.','حركة السحب للمعاينة التصورية فقط. تتحرك درفة واحدة في كل مرة؛ يلزم مراجعة المسار والتداخل وسلامة المرايا والإكسسوارات والتركيب مع المورد والمصنع. لا تغييرات في التصميم أو التقدير أو السجل.'):tr('Visual movement only. Physical swing, drawer clearance, installation and hardware must be checked on site. No design, estimate or history changes.','حركة بصرية فقط. يلزم التحقق في الموقع من مجال فتح الدرف والأدراج والتركيب والإكسسوارات. لا تغييرات في التصميم أو التقدير أو السجل.');
 }
 function refresh(){
  for(const c of controls){const list=chosenParts(c.key),empty=c.parts.length>0&&!list.length;c.range.value=String(Math.round(active[c.key]*100));c.output.textContent=number.format(active[c.key]);c.range.setAttribute('aria-valuetext',number.format(active[c.key]));c.range.disabled=busy||empty;c.open.disabled=busy||empty||active[c.key]===1;c.close.disabled=busy||active[c.key]===0;if(c.half)c.half.disabled=busy||empty||active[c.key]===.5;if(c.all)c.all.disabled=busy||(active[c.key]===1&&list.length===partIds.drawer.length);for(const item of c.parts){item.box.checked=list.includes(item.id);item.box.disabled=busy;}if(c.partSummary)c.partSummary.textContent=sliding&&c.key==='door'?tr('Only one panel slides at a time. 100% means full modeled travel, not both doors open.','تتحرك درفة واحدة فقط. ١٠٠٪ تعني كامل الحركة التصورية، وليست فتح الدرفتين.'):tr(list.length+' of '+c.parts.length+' selected to move',list.length+' من '+c.parts.length+' محددة للحركة') +((desk||multiDrawerAssembly)?tr(' · 100% means full modeled travel, not full physical extension.',' · ١٠٠٪ تعني كامل الحركة التصورية، لا السحب الفعلي الكامل.'): '')+(consoleAssembly?tr(' Left/right as viewed facing the console front.',' اليسار واليمين عند النظر مباشرةً إلى واجهة الكونسول.'): '');}
  check();
 }
 async function apply(next){
  if(busy)return;next=normalize(next);if(JSON.stringify(next)===JSON.stringify(active))return;
  busy=true;status.textContent='';status.dataset.error='false';refresh();
  try{const result=await onOperation(piece.id,{...next});if(result===false||result?.ok===false)throw Error('Operation unavailable');active=normalize(result?.state??next);providedWarnings=warningCount(result);providedIssues=Array.isArray(result?.warnings)?result.warnings:null;}
  catch{status.dataset.error='true';status.textContent=tr('Movement unavailable. The design is unchanged.','الحركة غير متاحة. لم يتغيّر التصميم.');}
  finally{busy=false;refresh()}
 }
 function change(key,value){return apply({...active,[key]:clamp(value)});}
 function selectParts(key,parts){if(busy)return;const next=normalize({...active,[key+'Parts']:parts});if(active[key]===0){active=next;refresh();}else void apply(next);}
 function add(key,en,arabic){
  const plural=key==='door'?'doors':'drawers',row=el('div','operation-row'),label=el('label','operation-label',tr(en,arabic)),output=el('output','operation-percent');
  const range=el('input','operation-range');Object.assign(range,{type:'range',min:'0',max:'100',step:'5',id:'operation-'+plural,value:String(Math.round(active[key]*100))});label.htmlFor=range.id;range.setAttribute('aria-describedby',advisory.id);
  output.htmlFor=range.id;const top=el('div','operation-row-top');top.append(label,output);
  const buttons=el('div','operation-row-buttons'),open=el('button','operation-open',key==='door'?(sliding?tr('Slide selected panel','اسحب الدرفة المحددة'):tr('Open doors','افتح الدرف')):multiDrawerAssembly?tr('Open selected drawers','افتح الأدراج المحددة'):tr('Open drawers','افتح الأدراج')),close=el('button','operation-close',key==='door'?(sliding?tr('Close panel','أغلق الدرفة'):tr('Close doors','أغلق الدرف')):tr('Close drawers','أغلق الأدراج'));
  open.type=close.type='button';open.id='open-'+plural;close.id='close-'+plural;
  open.addEventListener('click',()=>change(key,1));close.addEventListener('click',()=>change(key,0));
  // Draw-state is requested only when the range is committed, not on every
  // touch sample. This avoids costly redraws on older iPads.
  range.addEventListener('input',()=>{const v=Number(range.value)/100;output.textContent=number.format(v);range.setAttribute('aria-valuetext',number.format(v))});
  range.addEventListener('change',()=>change(key,Number(range.value)/100));
  let half=null,all=null;
  if(multiDrawerAssembly&&key==='drawer'&&partIds.drawer.length){
    half=el('button','operation-open',tr('50% selected','نصف حركة المحدد'));half.id='half-drawers';half.type='button';half.addEventListener('click',()=>change(key,.5));
    all=el('button','operation-open',partIds.drawer.length===2?tr('Open both drawers','افتح الدرجين'):tr('Open all drawers','افتح جميع الأدراج'));all.id='all-drawers';all.type='button';all.addEventListener('click',()=>apply({...active,drawer:1,drawerParts:[...partIds.drawer]}));
    buttons.append(open,half,all,close);
  }else buttons.append(open,close);
  row.append(top,range,buttons);
  const parts=[];let partSummary=null;
  if(partIds[key].length>1){
   const set=el('fieldset','operation-part-select'),legend=el('legend','',key==='door'?(sliding?tr('Choose one sliding panel','اختر درفة سحّابة واحدة'):tr('Choose door leaves','اختر الدرف')):tr('Choose drawers','اختر الأدراج')),grid=el('div','operation-part-grid');set.append(legend);
   for(const [i,id] of partIds[key].entries()){const label=el('label','operation-part-option'),box=el('input','');box.type=sliding&&key==='door'?'radio':'checkbox';if(box.type==='radio')box.name=uid+'-sliding-panel';box.dataset.operationPart=id;box.checked=chosenParts(key).includes(id);label.append(box,el('span','',vanityAssembly&&key==='drawer'&&vanityLabel(id)?vanityLabel(id):desk&&key==='drawer'?deskNames[i]:consoleAssembly&&key==='drawer'&&consoleLabel(id)?consoleLabel(id):(key==='door'?tr('Door ','درفة '):tr('Drawer ','درج '))+(i+1)));grid.append(label);parts.push({id,box});box.addEventListener('change',()=>{if(sliding&&key==='door'){if(box.checked)selectParts(key,[id]);}else selectParts(key,parts.filter(p=>p.box.checked).map(p=>p.id));});}
   partSummary=el('p','operation-part-summary');partSummary.setAttribute('aria-live','polite');set.append(grid,partSummary);row.append(set);
  }
  fields.append(row);controls.push({key,range,output,open,close,parts,partSummary,half,all});
 }
 if(hasDoor)add('door',sliding?'Sliding travel':'Door opening',sliding?'مدى حركة السحب':'فتح الدرف');if(hasDrawer)add('drawer','Drawer opening','فتح الأدراج');
 root.setState=(next,warnings)=>{active=normalize(next);providedWarnings=warningCount(warnings);providedIssues=Array.isArray(warnings)?warnings:Array.isArray(warnings?.warnings)?warnings.warnings:null;refresh()};const limitNote=el('p','operation-limit-note',ar?(raw?.noteAr||''):(raw?.note||''));limitNote.hidden=!limitNote.textContent;root.append(fields,limitNote,advisory,issueList,status);refresh();return root;
}
export function mountOperationUI(options={}){const wrap=el('div','operation-view-ui');const views=mountViewControls(options),operations=mountOperationControls(options);if(views)wrap.append(views);if(operations)wrap.append(operations);return wrap}

// Room-wide, explicit modeled operation. The caller owns the exact validated
// operation map; these controls never infer geometry or manufacture warnings.
export function mountBatchOperationControls({onBatch}={}){
 if(typeof onBatch!=='function')return null;
 let lang='en',project=null,operations={},inspectId=null,result=null,busy=false,pieceLabel=null,capabilities=null,unavailable=false;
 const tr=(en,ar)=>lang==='ar'?ar:en,n=v=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO').format(Number.isFinite(v)?v:0);
 const root=el('section','batch-operation-controls');root.id='batch-operation-controls';
 const head=el('div','operation-header'),heading=el('h3','operation-title'),badge=el('span','operation-badge');heading.id='batch-operation-heading';root.setAttribute('aria-labelledby',heading.id);head.append(heading,badge);
 const count=el('p','batch-operation-count');count.id='batch-operation-count';count.setAttribute('role','status');count.setAttribute('aria-live','polite');
 const buttons=el('div','batch-operation-buttons'),actions=[['doors','batch-open-doors'],['drawers','batch-open-drawers'],['close','batch-close-all']].map(([kind,id])=>{const b=el('button',kind==='close'?'operation-close':'operation-open');b.type='button';b.id=id;b.dataset.batchOperation=kind;b.setAttribute('aria-describedby','batch-operation-note batch-operation-status');b.addEventListener('click',()=>run(kind));buttons.append(b);return b});
 const note=el('p','operation-note');note.id='batch-operation-note';
 const status=el('p','batch-operation-status');status.id='batch-operation-status';status.tabIndex=-1;status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 const detail=el('details','batch-operation-skipped');detail.id='batch-operation-skipped';const summary=el('summary'),list=el('ul','batch-operation-list');list.tabIndex=0;detail.append(summary,list);
 root.append(head,count,buttons,status,detail,note);
 const lookup=id=>project?.pieces?.find(p=>p.id===id);
 function name(id,type){
  const p=lookup(id),entry=CATALOG.find(x=>x.type===(p?.type??type)),base=p&&typeof pieceLabel==='function'?pieceLabel(p):entry?(lang==='ar'?entry.labelAr:entry.label):tr('Furniture','الأثاث');
  const same=p&&project?.pieces?.filter(x=>x.type===p.type);
  return same?.length>1?base+' '+n(same.findIndex(x=>x.id===id)+1):base;
 }
 function partsText(parts){
  return (parts??[]).map(part=>{
   const m=/^(door|drawer)-(\d+)$/.exec(part);
   if(m)return tr(m[1]==='door'?'Door ':'Drawer ',m[1]==='door'?'درفة ':'درج ')+n(Number(m[2]));
   const assembly=/^(desk|console|vanity)-drawer-(?:body-)?([012])$/.exec(part);
   if(assembly)return assembly[1]==='console'?Number(assembly[2])===0?tr('Left drawer','الدرج الأيسر'):tr('Right drawer','الدرج الأيمن'):[tr('Bottom drawer','الدرج السفلي'),tr('Middle drawer','الدرج الأوسط'),tr('Top drawer','الدرج العلوي')][Number(assembly[2])];
   return tr('Modeled moving front','درفة أو درج متحرك في النموذج');
  }).join(tr(', ','، '));
 }
 function reason(row){
  const target=row.targetId&&lookup(row.targetId);
  switch(row.reason){
   case 'STATIC_CLEARANCE':{
    const obstacles=[...new Set((row.warnings??[]).map(w=>w.code==='POSSIBLE_ROOM_SWEEP'?tr('room boundary','حدود الغرفة'):w.code==='POSSIBLE_OPENING_SWEEP'?w.targetType==='window'?tr('measured window clearance','خلوص النافذة المقاسة'):tr('measured doorway clearance','خلوص الباب المقاس'):w.targetType==='column'?tr('fixed column','عمود ثابت'):lookup(w.targetId)?name(w.targetId):tr('nearby modeled object','عنصر مصمم مجاور')))];
    return tr('Possible modeled obstruction','عائق محتمل في النموذج')+(obstacles.length?' · '+obstacles.join(tr(', ','، ')):'');
   }
   case 'POSSIBLE_BATCH_SWEEP':return tr('Possible overlap with another moving front','تداخل محتمل مع درفة أو درج متحرك آخر')+(target?' · '+name(target.id):'');
   case 'SHARED_FRACTION':return tr('Existing partial opening retained; changing its shared travel could conflict','تم الاحتفاظ بالفتح الجزئي الحالي؛ تغيير الحركة المشتركة قد يسبب تعارضاً');
   case 'SLIDING_ONE_LEAF':return tr('Only one sliding panel moves at a time','تتحرك درفة سحّابة واحدة فقط في كل مرة');
   case 'BATCH_LIMIT':return tr('Batch size limit; press the same open button again or inspect individually','حدّ حجم المعاينة الجماعية؛ اضغط زر الفتح نفسه مجدداً أو عاين القطعة منفردة');
   default:return tr('Not opened by the modeled batch check','لم تُفتح ضمن فحص الحركة الجماعية');
  }
 }
 function refresh(){
  root.dir=lang==='ar'?'rtl':'ltr';heading.textContent=tr('Room-wide inspection','معاينة أثاث الغرفة');badge.textContent=tr('View only','معاينة فقط');
  const active=Object.values(operations||{}).filter(o=>o?.door>0||o?.drawer>0).length;
  count.textContent=n(active)+tr(active===1?' piece with modeled fronts open':' pieces with modeled fronts open',' قطع ذات درف أو أدراج مفتوحة')+(inspectId?tr(' · inside inspection active',' · المعاينة الداخلية نشطة'):'');
  count.dataset.operatedPieces=String(active);
  actions[0].textContent=tr('Open checked doors','افتح الدرف بعد الفحص');actions[1].textContent=tr('Open checked drawers','افتح الأدراج بعد الفحص');actions[2].textContent=tr('Close all','أغلق الكل');
  actions[0].disabled=busy||!project||!capabilities?.doors;actions[1].disabled=busy||!project||!capabilities?.drawers;actions[2].disabled=busy||!project||(!active&&!inspectId);
  note.textContent=tr('Only fronts passing modeled checks open. Prior openings are retained, not newly approved. Up to 20 new pieces per action; press again to continue. Not site or hardware approval. Design, price and history stay unchanged.','تفتح فقط الدرف والأدراج التي تجتاز فحوص النموذج. تبقى المفتوحة مسبقاً دون اعتماد جديد. حتى ٢٠ قطعة جديدة في كل مرة؛ اضغط مجدداً للمتابعة. ليست موافقة على الموقع أو الإكسسوارات. لا تغيير في التصميم أو السعر أو السجل.');
  if(busy){status.textContent=tr('Checking modeled front movements…','يجري فحص حركة الدرف والأدراج في النموذج…');detail.hidden=true;return;}
  if(unavailable){status.dataset.error='true';status.textContent=tr('Room-wide inspection unavailable. The design and current view are unchanged.','المعاينة الجماعية غير متاحة. لم يتغيّر التصميم أو العرض الحالي.');detail.hidden=true;return;}
  status.dataset.error='false';for(const k of ['openedPieces','openedParts','skippedPieces','skippedParts','alreadyPieces','alreadyParts','unsupportedPieces','closedPieces'])status.dataset[k]='0';
  const s=result?.summary;
  if(!s){status.textContent='';detail.hidden=true;list.replaceChildren();return;}
  status.dataset.openedPieces=String(s.openedPieces??0);status.dataset.openedParts=String(s.openedParts??0);status.dataset.skippedPieces=String(s.skippedPieces??0);status.dataset.skippedParts=String(s.skippedParts??0);status.dataset.alreadyPieces=String(s.alreadyPieces??0);status.dataset.alreadyParts=String(s.alreadyParts??0);status.dataset.unsupportedPieces=String(s.unsupportedPieces??0);status.dataset.closedPieces=String(s.closedPieces??0);
  if(result.kind==='close')status.textContent=n(s.closedPieces)+tr(s.closedPieces===1?' piece closed.':' pieces closed.',' قطع أُغلقت.')+(result.inspectionEnded?tr(' Inside inspection ended.',' انتهت المعاينة الداخلية.'):'');
  else status.textContent=n(s.openedPieces)+tr(s.openedPieces===1?' piece opened or extended · ':' pieces opened or extended · ',' قطع تم فتحها أو زيادة فتحها · ')+n(s.openedParts)+tr(s.openedParts===1?' front moved · ':' fronts moved · ',' درف أو أدراج تحرّكت · ')+n(s.skippedParts)+tr(s.skippedParts===1?' front skipped · ':' fronts skipped · ',' درف أو أدراج تم تخطيها · ')+n(s.alreadyParts)+tr(' already open · ',' مفتوحة مسبقاً · ')+n(s.unsupportedPieces)+tr(' pieces without the requested movable fronts.',' قطع لا تحتوي على الدرف أو الأدراج المطلوبة.');
  const skipped=Array.isArray(result.skipped)?result.skipped:[];
  detail.hidden=!skipped.length;list.setAttribute('aria-label',tr('Skipped operation details','تفاصيل الحركات المتخطاة'));summary.textContent=tr('Skipped fronts and reasons','الدرف والأدراج المتخطاة والأسباب')+' · '+n(s.skippedParts);
  list.replaceChildren();for(const row of skipped){const li=el('li','',name(row.id,row.type)+' · '+partsText(row.parts)+': '+reason(row));li.dataset.batchSkipped=row.id;li.dataset.reason=row.reason;li.dataset.parts=(row.parts??[]).join(' ');list.append(li);}
 }
 async function run(kind){
  if(busy||!project||!actions.some(b=>b.dataset.batchOperation===kind&&!b.disabled))return;
  busy=true;unavailable=false;detail.open=false;refresh();
  try{const next=await onBatch(kind);if(!next?.summary)throw Error('Batch unavailable');result=next;}
  catch{unavailable=true;result=null;}
  finally{busy=false;refresh();if(kind==='close'&&actions[2].disabled)status.focus?.({preventScroll:true});}
 }
 root.setState=next=>{
  if('lang'in next)lang=next.lang==='ar'?'ar':'en';if('project'in next)project=next.project;if('operations'in next)operations=next.operations??{};if('inspectId'in next)inspectId=next.inspectId;if('pieceLabel'in next)pieceLabel=next.pieceLabel;if('capabilities'in next)capabilities=next.capabilities;if('result'in next){result=next.result;unavailable=false;if(!result)detail.open=false;}
  refresh();
 };
 refresh();return root;
}

// Explicit per-front inspection. The actual renderer or native selector
// identifies a canonical part, and the caller's pure planner owns movement.
export function mountFrontPickControls({onToggle,onPiece,onPart,onAction}={}){
 if(![onToggle,onPiece,onPart,onAction].every(f=>typeof f==='function'))return null;
 let state={},busy=false,pieceCache=null,cacheProject=null,cacheLang=null;
 const ar=()=>state.lang==='ar',tr=(en,arabic)=>ar()?arabic:en,n=v=>new Intl.NumberFormat(ar()?'ar-JO':'en-JO').format(v);
 const root=el('section','front-pick-controls');root.id='front-pick-controls';
 const head=el('div','front-pick-header'),intro=el('div'),title=el('h3','operation-title'),badge=el('small','operation-badge');title.id='front-pick-heading';root.setAttribute('aria-labelledby',title.id);intro.append(title,badge);
 const toggle=el('button','operation-close');toggle.id='front-pick-toggle';toggle.type='button';toggle.setAttribute('aria-controls','front-pick-fields');toggle.setAttribute('aria-describedby','front-pick-note front-pick-status');head.append(intro,toggle);
 const note=el('p','operation-note');note.id='front-pick-note';
 const fields=el('details','front-pick-fields');fields.id='front-pick-fields';const summary=el('summary');fields.append(summary);
 const grid=el('div','front-pick-selectors'),pieceLabel=el('label',''),pieceLabelText=el('span',''),piece=el('select',''),partLabel=el('label',''),partLabelText=el('span',''),part=el('select','');
 piece.id='front-pick-piece';part.id='front-pick-part';pieceLabel.htmlFor=piece.id;partLabel.htmlFor=part.id;pieceLabel.append(pieceLabelText,piece);partLabel.append(partLabelText,part);grid.append(pieceLabel,partLabel);
 const caution=el('p','front-pick-selection');const selection=el('p','front-pick-selection');selection.id='front-pick-selection';selection.setAttribute('role','status');selection.setAttribute('aria-live','polite');
 const controls=el('div','front-pick-actions'),open=el('button','operation-open'),close=el('button','operation-close');open.type=close.type='button';open.id='front-pick-open';close.id='front-pick-close';open.setAttribute('aria-describedby','front-pick-selection front-pick-status');close.setAttribute('aria-describedby','front-pick-selection front-pick-status');controls.append(open,close);fields.append(grid,selection,controls,caution);
 const status=el('p','front-pick-status');status.id='front-pick-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
 root.append(head,note,fields,status);
 const component=id=>state.project?.pieces?.find(x=>x.id===id);
 function pieceName(p){const entry=CATALOG.find(x=>x.type===p?.type),name=p&&typeof state.pieceLabel==='function'?state.pieceLabel(p):entry?(ar()?entry.labelAr:entry.label):tr('Furniture','الأثاث');const same=state.project?.pieces?.filter(x=>x.type===p?.type);return same?.length>1?name+' '+n(same.findIndex(x=>x.id===p.id)+1):name;}
 function partName(id,kind,cap){
  const m=/^(door|drawer)-(\d+)$/.exec(id??'');
  if(m)return tr(m[1]==='door'?(cap?.doorMode==='sliding'?'Sliding panel ':'Door '):'Drawer ',m[1]==='door'?(cap?.doorMode==='sliding'?'درفة سحّابة ':'درفة '):'درج ')+n(Number(m[2]));
  const assembly=/^(desk|console|vanity)-drawer-(?:body-)?([012])$/.exec(id??'');
  if(assembly)return assembly[1]==='console'?Number(assembly[2])===0?tr('Left drawer','الدرج الأيسر'):tr('Right drawer','الدرج الأيمن'):[tr('Bottom drawer','الدرج السفلي'),tr('Middle drawer','الدرج الأوسط'),tr('Top drawer','الدرج العلوي')][Number(assembly[2])];
  return kind==='drawer'?tr('Drawer','درج'):tr('Door','درفة');
 }
 function option(value,text){const o=el('option','',text);o.value=value;return o;}
 function refresh(){
  const p=component(state.selected),cap=p?cabinetOperationPlan(p):null,parts=[...(cap?.doors??[]).map(x=>({...x,kind:'door'})),...(cap?.drawers??[]).map(x=>({...x,kind:'drawer'}))],selected=parts.find(x=>x.part===state.partId),op=state.operations?.[p?.id]??{},activePlan=p?cabinetOperationPlan(p,op):null,moving=!!selected&&Object.hasOwn(activePlan?.transforms??{},selected.part),fraction=moving?Number(op[selected.kind])||0:0;
  if(cacheProject!==state.project||cacheLang!==state.lang){cacheProject=state.project;cacheLang=state.lang;pieceCache=(state.project?.pieces??[]).filter(p=>{const q=cabinetOperationPlan(p);return q.doors.length||q.drawers.length;});}
  root.dir=ar()?'rtl':'ltr';root.dataset.pickActive=String(!!state.enabled);root.dataset.pickedPiece=selected?p.id:'';root.dataset.pickedPart=selected?.part??'';root.dataset.pickSource=selected?state.source??'':'';
  title.textContent=tr('Inspect one door or drawer','عاين درفة أو درجاً بعينه');badge.textContent=tr('View only · checked movement','للمعاينة فقط · حركة مفحوصة');
  toggle.textContent=state.enabled?tr('Exit pick mode','اخرج من وضع التحديد'):tr('Pick a front','حدّد درفة أو درجاً');toggle.setAttribute('aria-pressed',String(!!state.enabled));toggle.disabled=busy||!state.available||!pieceCache?.length;
  note.textContent=!pieceCache?.length?tr('No movable fronts in this modeled room.','لا توجد درف أو أدراج متحركة في هذه الغرفة المصممة.'):state.available?(state.enabled?tr('Tap a visible door or drawer in the 3D view. Selection alone never opens it; use the checked action below. Drag to rotate.','المس درفة أو درجاً ظاهراً في المشهد ثلاثي الأبعاد. التحديد وحده لا يفتحه؛ استخدم إجراء الفتح المفحوص أدناه. اسحب للتدوير.'):tr('Pick a visible modeled front in 3D or choose one by name. No design or price changes.','حدّد درفة أو درجاً ظاهراً في النموذج ثلاثي الأبعاد أو اختره بالاسم. لا تغيير في التصميم أو السعر.')):tr('Direct 3D picking is unavailable in this graphics mode. Choose the actual furniture and front by name instead.','التحديد المباشر ثلاثي الأبعاد غير متاح في وضع الرسومات الحالي. اختر قطعة الأثاث والدرفة أو الدرج الفعلي بالاسم.');
  summary.textContent=tr('Choose furniture and front','اختر الأثاث والدرفة أو الدرج');pieceLabelText.textContent=tr('Furniture','الأثاث');partLabelText.textContent=tr('Door or drawer','الدرفة أو الدرج');
  piece.replaceChildren(option('',tr('Choose furniture','اختر الأثاث')),...(pieceCache??[]).map(p=>option(p.id,pieceName(p))));piece.value=pieceCache?.some(x=>x.id===state.selected)?state.selected:'';piece.disabled=busy||!pieceCache?.length;
  part.replaceChildren(option('',tr('Choose a front','اختر درفة أو درجاً')),...parts.map(x=>option(x.part,partName(x.part,x.kind,cap))));part.value=selected?.part??'';part.disabled=busy||!parts.length;
  selection.textContent=selected?pieceName(p)+' · '+partName(selected.part,selected.kind,cap)+' · '+(moving?tr('Open at ','مفتوح عند ')+new Intl.NumberFormat(ar()?'ar-JO':'en-JO',{style:'percent',maximumFractionDigits:0}).format(fraction):tr('Closed','مغلق')):tr('No front selected.','لم تُحدّد درفة أو درج.');
  selection.dataset.active=String(moving);selection.dataset.fraction=String(fraction);caution.textContent=tr('Modeled clearance check only; physical travel and hardware need site verification.','فحص خلوص النموذج فقط؛ يلزم التحقق في الموقع من الحركة الفعلية والإكسسوارات.');
  open.textContent=selected?.kind==='drawer'?tr('Open selected drawer','افتح الدرج المحدد'):tr('Open selected door','افتح الدرفة المحددة');close.textContent=selected?.kind==='drawer'?tr('Close selected drawer','أغلق الدرج المحدد'):tr('Close selected door','أغلق الدرفة المحددة');
  open.disabled=busy||!selected||moving;close.disabled=busy||!selected||!moving;
  const m=state.notice??{},reason=m.reason??'',result=m.result??{},warnings=result.warnings??[],target=component(result.targetId);
  status.dataset.reason=reason;status.dataset.error=String(m.kind==='miss'||m.kind==='unavailable'||m.kind==='result'&&result.ok!==true);status.textContent='';
  if(m.kind==='picked')status.textContent=tr('Front selected. Choose Open or Close to inspect it.','تم تحديد الدرفة أو الدرج. اختر الفتح أو الإغلاق لمعاينته.');
  else if(m.kind==='miss')status.textContent=reason==='no-hit'?tr('No visible movable front was hit. Try another angle or choose by name.','لم تُلمس درفة أو درج متحرك ظاهر. جرّب زاوية أخرى أو اختر بالاسم.'):tr('That visible surface is not an operable door or drawer. Choose a different front or use the list.','هذا السطح الظاهر ليس درفة أو درجاً قابلاً للحركة. اختر درفة أو درجاً آخر أو استخدم القائمة.');
  else if(m.kind==='unavailable')status.textContent=tr('Direct front picking is unavailable. Use the exact front list.','التحديد المباشر غير متاح. استخدم قائمة الدرف والأدراج المحددة.');
  else if(m.kind==='result'){
   if(result.ok){
    const pct=new Intl.NumberFormat(ar()?'ar-JO':'en-JO',{style:'percent',maximumFractionDigits:0}).format(result.fraction??fraction);
    status.textContent=reason==='OPENED_AT_EXISTING_FRACTION'?tr('Opened at the existing shared travel: ','تم الفتح عند مدى الحركة المشتركة الحالي: ')+pct+tr('. Other fronts unchanged.','؛ بقيت الدرف والأدراج الأخرى دون تغيير.'):reason==='OPENED'?tr('Selected front opened. Other fronts unchanged.','تم فتح الدرفة أو الدرج المحدد؛ بقيت الدرف والأدراج الأخرى دون تغيير.'):reason==='CLOSED'?tr('Selected front closed. Other fronts unchanged.','تم إغلاق الدرفة أو الدرج المحدد؛ بقيت الدرف والأدراج الأخرى دون تغيير.'):tr('Requested position already set.','الوضع المطلوب مضبوط مسبقاً.');
   }else if(reason==='SLIDING_OTHER_LEAF_OPEN')status.textContent=tr('Another sliding panel is open. Close it explicitly before sliding this one.','درفة سحّابة أخرى مفتوحة. أغلقها صراحةً قبل تحريك هذه الدرفة.');
   else if(reason==='STATIC_CLEARANCE'){
    const obstacles=[...new Set(warnings.map(w=>w.code==='POSSIBLE_ROOM_SWEEP'?tr('room boundary','حدود الغرفة'):w.code==='POSSIBLE_OPENING_SWEEP'?w.targetType==='window'?tr('measured window clearance','خلوص النافذة المقاسة'):tr('measured doorway clearance','خلوص الباب المقاس'):w.targetType==='column'?tr('fixed column','عمود ثابت'):component(w.targetId)?pieceName(component(w.targetId)):tr('nearby modeled object','عنصر مصمم مجاور')))];
    status.textContent=tr('Not opened: possible modeled obstruction','لم تُفتح: عائق محتمل في النموذج')+(obstacles.length?' · '+obstacles.join(tr(', ','، ')):'')+tr('. Current view unchanged.','؛ بقي العرض الحالي دون تغيير.');
   }else if(reason==='POSSIBLE_BATCH_SWEEP')status.textContent=tr('Not opened: possible overlap with another moving front','لم تُفتح: تداخل محتمل مع درفة أو درج متحرك آخر')+(target?' · '+pieceName(target):'')+tr('. Current view unchanged.','؛ بقي العرض الحالي دون تغيير.');
   else status.textContent=tr('This exact front could not be operated. Current view unchanged.','تعذّرت حركة هذه الدرفة أو الدرج المحدد. بقي العرض الحالي دون تغيير.');
  }
  if(busy)status.textContent=tr('Checking this modeled movement…','يجري فحص حركة الدرفة أو الدرج في النموذج…');
 }
 toggle.addEventListener('click',()=>{if(!toggle.disabled){const enabling=!state.enabled;onToggle(enabling);if(enabling)fields.open=true;}});
 piece.addEventListener('change',()=>{if(!piece.disabled)onPiece(piece.value||null);});
 part.addEventListener('change',()=>{if(!part.disabled)onPart(part.value||null);});
 async function operate(action){
  if(busy||(action==='open'?open.disabled:close.disabled))return;busy=true;refresh();
  try{await onAction(action);}catch{state.notice={kind:'result',reason:'UNAVAILABLE',result:{ok:false}};}
  finally{busy=false;refresh();}
 }
 open.addEventListener('click',()=>operate('open'));close.addEventListener('click',()=>operate('close'));
 root.setState=next=>{state={...state,...next};if(next.reveal)fields.open=true;refresh();};
 root.setState({lang:'en'});return root;
}
