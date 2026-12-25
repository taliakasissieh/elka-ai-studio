// Ephemeral viewing/inspection controls. Never edit, price or persist the model.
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
 if(!piece){root.append(el('p','operation-note',tr('Select a cabinet in the 3D view or floor plan to open its movable fronts.','اختر خزانة في المشهد ثلاثي الأبعاد أو المخطط لفتح درفها المتحركة.')));return root}
 const raw=capabilities??(typeof operationPlan==='function'?operationPlan(piece,{door:1,drawer:1}):null);
 const supported=countsFrom(raw),hasDoor=typeof raw?.door==='boolean'?raw.door:supported.door>0,hasDrawer=typeof raw?.drawer==='boolean'?raw.drawer:supported.drawer>0;
 if(!hasDoor&&!hasDrawer){root.append(el('p','operation-note',tr('This selected component has no movable fronts in the model.','القطعة المحددة لا تحتوي على درف متحركة في النموذج.')));return root}
 if(pieceLabel)root.append(el('p','operation-piece',pieceLabel));
 const normalize=s=>({door:hasDoor?clamp(s?.door):0,drawer:hasDrawer?clamp(s?.drawer):0});
 let active=normalize(state),busy=false,providedWarnings=null;
 const fields=el('div','operation-fields'),advisory=el('p','operation-advisory'),status=el('p','operation-status');
 advisory.id=uid+'-advisory';advisory.setAttribute('role','status');advisory.setAttribute('aria-live','polite');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const controls=[];
 const number=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{maximumFractionDigits:0,style:'percent'});
 function check(){
  let count=providedWarnings;if(count===null&&(active.door>0||active.drawer>0)){
   if(typeof operationClearance==='function')try{count=warningCount(operationClearance(project,piece.id,{...active}));}catch{}
  }
  advisory.dataset.warning=String(count!=null&&count>0);advisory.dataset.warningCount=String(count??0);
  advisory.textContent=count!=null&&count>0?tr('Possible modeled obstruction detected. Check clearance before use. This is a visual preview, not a physical safety approval.','تم رصد عائق محتمل في النموذج. تحقّق من مسافة الحركة قبل الاستخدام. هذه معاينة بصرية وليست موافقة على السلامة الفعلية.'):tr('Visual movement only. Physical swing, drawer clearance, installation and hardware must be checked on site. No design, estimate or history changes.','حركة بصرية فقط. يلزم التحقق في الموقع من مجال فتح الدرف والأدراج والتركيب والإكسسوارات. لا تغييرات في التصميم أو التقدير أو السجل.');
 }
 function refresh(){
  for(const c of controls){c.range.value=String(Math.round(active[c.key]*100));c.output.textContent=number.format(active[c.key]);c.range.setAttribute('aria-valuetext',number.format(active[c.key]));c.range.disabled=busy;c.open.disabled=busy||active[c.key]===1;c.close.disabled=busy||active[c.key]===0;}
  check();
 }
 async function change(key,value){
  if(busy)return;const next={...active,[key]:clamp(value)};if(next[key]===active[key])return;
  busy=true;status.textContent='';status.dataset.error='false';refresh();
  try{const result=await onOperation(piece.id,{...next});if(result===false||result?.ok===false)throw Error('Operation unavailable');active=normalize(result?.state??next);providedWarnings=warningCount(result);}
  catch{status.dataset.error='true';status.textContent=tr('Movement unavailable. The design is unchanged.','الحركة غير متاحة. لم يتغيّر التصميم.');}
  finally{busy=false;refresh()}
 }
 function add(key,en,arabic){
  const plural=key==='door'?'doors':'drawers',row=el('div','operation-row'),label=el('label','operation-label',tr(en,arabic)),output=el('output','operation-percent');
  const range=el('input','operation-range');Object.assign(range,{type:'range',min:'0',max:'100',step:'5',id:'operation-'+plural,value:String(Math.round(active[key]*100))});label.htmlFor=range.id;range.setAttribute('aria-describedby',advisory.id);
  output.htmlFor=range.id;const top=el('div','operation-row-top');top.append(label,output);
  const buttons=el('div','operation-row-buttons'),open=el('button','operation-open',key==='door'?tr('Open doors','افتح الدرف'):tr('Open drawers','افتح الأدراج')),close=el('button','operation-close',key==='door'?tr('Close doors','أغلق الدرف'):tr('Close drawers','أغلق الأدراج'));
  open.type=close.type='button';open.id='open-'+plural;close.id='close-'+plural;
  open.addEventListener('click',()=>change(key,1));close.addEventListener('click',()=>change(key,0));
  // Draw-state is requested only when the range is committed, not on every
  // touch sample. This avoids costly redraws on older iPads.
  range.addEventListener('input',()=>{const v=Number(range.value)/100;output.textContent=number.format(v);range.setAttribute('aria-valuetext',number.format(v))});
  range.addEventListener('change',()=>change(key,Number(range.value)/100));
  buttons.append(open,close);row.append(top,range,buttons);fields.append(row);controls.push({key,range,output,open,close});
 }
 if(hasDoor)add('door','Door opening','فتح الدرف');if(hasDrawer)add('drawer','Drawer opening','فتح الأدراج');
 root.setState=(next,warnings)=>{active=normalize(next);providedWarnings=warningCount(warnings);refresh()};const limitNote=el('p','operation-limit-note',ar?(raw?.noteAr||''):(raw?.note||''));limitNote.hidden=!limitNote.textContent;root.append(fields,limitNote,advisory,status);refresh();return root;
}
export function mountOperationUI(options={}){const wrap=el('div','operation-view-ui');const views=mountViewControls(options),operations=mountOperationControls(options);if(views)wrap.append(views);if(operations)wrap.append(operations);return wrap}
