// Ephemeral viewing/inspection controls. Never edit, price or persist the model.
import {CATALOG} from './model.mjs';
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
