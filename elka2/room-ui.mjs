import {NOTCH_CORNERS,roomOutline,validateRoomFootprint} from './room-footprint.mjs';
import {WALLS,OPENING_WALLS,openingWallRun,featureWorldSpan,featureZone,UTILITY_TYPES,roomUtilityPosition} from './room-features.mjs';
const text={'notch-horizontal':['Inner horizontal return · offset from left end','جدار الرجوع الداخلي الأفقي · الإزاحة من الطرف الأيسر'],'notch-vertical':['Inner vertical return · offset from top end','جدار الرجوع الداخلي العمودي · الإزاحة من الطرف العلوي'],north:['North / back','الشمال / الخلف'],south:['South / front','الجنوب / الأمام'],west:['West / left','الغرب / اليسار'],east:['East / right','الشرق / اليمين'],door:['Door opening','فتحة باب'],window:['Window','نافذة']};
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const label=(lang,key)=>tr(lang,...text[key]);
const make=(tag,attrs={},content='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));e.textContent=content;return e;};
// Transient DOM-only form drafts. The caller restores these only on a
// redraw of the same canonical project object; never persisted or applied.
const captureFields=fields=>Object.fromEntries(Object.entries(fields).filter(([,el])=>!el.validity?.badInput).map(([k,el])=>[k,el.value]));
function restoreFields(fields,values){
 if(!values||typeof values!=='object')return;
 for(const [key,el] of Object.entries(fields)){
  if(typeof values[key]!=='string')continue;
  if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===values[key]))continue;
  el.value=values[key];
 }
}
function bindDraft(details,fields,getEdit,restoreEdit,sync){
 details.getDraft=()=>({editing:getEdit(),values:captureFields(fields)});
 details.restoreDraft=draft=>{if(!draft||!restoreEdit(draft.editing))return false;restoreFields(fields,draft.values);sync();return true;};
}
export function mountRoomFeatures({room,lang,onApply,onRemove,createId}){
 const details=make('details',{id:'room-features',class:'room-features'}),features=room.features??[];
 details.append(make('summary',{},tr(lang,'Measured windows & door openings','النوافذ وفتحات الأبواب المقاسة')+' ('+features.length+')'));
 const body=make('div',{class:'room-feature-body'});
 body.append(make('p',{},tr(lang,'Enter actual site measurements. Door access is reserved; swing and construction need site verification. Not included in furniture pricing.','أدخل قياسات الموقع الفعلية. تُحفظ مساحة لدخول الباب؛ تحتاج حركة الباب والإنشاء إلى تحقق ميداني. لا تُحتسب ضمن سعر الأثاث.')));
 const list=make('ul',{class:'room-feature-list','aria-label':tr(lang,'Existing openings','الفتحات الحالية')});
 const f=make('form',{id:'room-feature-form'}),fields=make('div',{class:'room-feature-fields'});
 let editing=null;
 const field=(key,translated,values)=>{
  const wrap=make('label',{for:'feature-'+key});wrap.append(make('span',{},translated));
  const el=values?make('select',{id:'feature-'+key}):make('input',{id:'feature-'+key,type:'number',inputmode:'numeric',required:'required',step:1,min:0,max:20000});
  if(values)for(const v of values)el.append(make('option',{value:v},label(lang,v)));
  wrap.append(el);fields.append(wrap);return el;
 };
 const type=field('type',tr(lang,'Type','النوع'),['window','door']),wall=field('wall',tr(lang,'Wall','الجدار'),OPENING_WALLS.filter(id=>openingWallRun(room,id))),offset=field('offset',tr(lang,'Offset from left/top (mm)','المسافة من اليسار/الأعلى (مم)')),width=field('width',tr(lang,'Width (mm)','العرض (مم)')),sill=field('sill',tr(lang,'Sill above floor (mm)','الارتفاع عن الأرض (مم)')),height=field('height',tr(lang,'Height (mm)','الارتفاع (مم)'));
 offset.value='';width.value='';sill.value='';height.value='';wall.value='south';
 const submit=make('button',{type:'submit',id:'feature-apply',class:'primary'},tr(lang,'Add opening','إضافة فتحة'));
 const discard=make('button',{type:'button',id:'feature-cancel',class:'outline',hidden:''},tr(lang,'Cancel edit','إلغاء التعديل'));
 const spanNote=make('p',{id:'feature-wall-range',class:'column-status',role:'status','aria-live':'polite'}),submitNote=make('p',{id:'feature-status',class:'column-status',role:'status','aria-live':'polite'});
 for(const control of [wall,offset,width])control.setAttribute('aria-describedby',spanNote.id);
 const syncWall=()=>{const run=openingWallRun(room,wall.value);if(!run){spanNote.textContent='';return;}
  const inner=!WALLS.includes(wall.value),horizontal=run.dx===1,min=run.offsetMm,end=min+run.widthMm;
  offset.min=String(min);offset.max=String(end);width.max=String(Math.min(type.value==='door'?2500:6000,Math.max(0,end-Number(offset.value||min))));
  width.min=type.value==='door'?'500':'300';height.min=type.value==='door'?'1900':'300';height.max=String(Math.max(0,room.h-Number(sill.value||0)));sill.max=String(room.h);
  const direction=horizontal?tr(lang,'left to right','من اليسار إلى اليمين'):tr(lang,'top to bottom','من الأعلى إلى الأسفل');
  spanNote.textContent=(inner?tr(lang,'Offset from the smaller-coordinate end of this actual inner return, ','الإزاحة من الطرف ذي الإحداثي الأصغر لهذا الجدار الداخلي الفعلي، '):tr(lang,'Offset on the original exterior wall axis, ','الإزاحة على محور الجدار الخارجي الأصلي، '))+direction+' · '+min+'–'+end+' '+tr(lang,'mm. Maximum width at this offset: ','مم. أقصى عرض عند هذه الإزاحة: ')+width.max+' '+tr(lang,'mm. Door access reserve points into the room, not the missing corner.','مم. يتجه حيز دخول الباب نحو الغرفة، وليس الزاوية الناقصة.');
 };
 const syncDoor=()=>{sill.disabled=type.value==='door';if(sill.disabled)sill.value='0';syncWall();};
 function reset(){editing=null;type.value='window';wall.value='south';offset.value='';width.value='';sill.value='';height.value='';syncDoor();discard.hidden=true;submit.textContent=tr(lang,'Add opening','إضافة فتحة');}
 type.addEventListener('change',()=>{width.value='';height.value='';sill.value='';syncDoor();});for(const field of [wall,offset,sill])field.addEventListener('input',syncWall);syncDoor();
 for(const field of [offset,width,sill,height])field.placeholder=tr(lang,'Measured mm','القياس بالملم');
 discard.addEventListener('click',reset);
 for(const a of features){
  const row=make('li',{}),desc=make('span',{},label(lang,a.type)+' · '+label(lang,a.wall)+' · '+tr(lang,'Offset ','الإزاحة ')+a.offsetMm+' '+tr(lang,'mm','مم')+' · '+a.widthMm+' × '+a.heightMm+' '+tr(lang,'mm','مم')+(a.type==='window'?tr(lang,' · Sill ',' · ارتفاع القاعدة ')+a.sillMm+' '+tr(lang,'mm','مم'):''));
  const edit=make('button',{type:'button',class:'outline','aria-label':tr(lang,'Edit '+a.id,'تعديل '+a.id)},tr(lang,'Edit','تعديل'));
  edit.onclick=()=>{editing=a.id;type.value=a.type;wall.value=a.wall;offset.value=a.offsetMm;width.value=a.widthMm;sill.value=a.sillMm;height.value=a.heightMm;syncDoor();discard.hidden=false;submit.textContent=tr(lang,'Save opening','حفظ الفتحة');type.focus();};
  const remove=make('button',{type:'button',class:'outline','aria-label':tr(lang,'Remove '+a.id,'حذف '+a.id)},tr(lang,'Remove','حذف'));
  remove.onclick=()=>onRemove(a.id);row.append(desc,edit,remove);list.append(row);
 }
 f.addEventListener('submit',e=>{e.preventDefault();if(![offset,width,sill,height].every(x=>x.value.trim()!==''))return;
  const proposed={id:editing??createId(),type:type.value,wall:wall.value,offsetMm:Number(offset.value),widthMm:Number(width.value),sillMm:Number(sill.value),heightMm:Number(height.value)};
  if(!featureWorldSpan(room,proposed)||onApply(proposed)!==true){submitNote.textContent=tr(lang,'Opening not applied. Check wall range, other openings and furniture or fixed-column reserves. The design is unchanged.','لم تُطبّق الفتحة. تحقّق من امتداد الجدار والفتحات الأخرى وحيز الأثاث أو الأعمدة الثابتة. لم يتغيّر التصميم.');submitNote.dataset.error='true';}
 });
 f.append(fields,spanNote,submit,discard,submitNote);body.append(list,f);details.append(body);
 bindDraft(details,{type,wall,offset,width,sill,height},()=>editing,id=>{if(id!==null&&!features.some(a=>a.id===id))return false;editing=id;return true;},()=>{syncDoor();discard.hidden=!editing;submit.textContent=editing?tr(lang,'Save opening','حفظ الفتحة'):tr(lang,'Add opening','إضافة فتحة');});
 return details;
}
export function drawRoomFeatures(plan,room,svg,lang){
 for(const a of room.features??[]){
  const span=featureWorldSpan(room,a);if(!span)continue;const {run,start,end}=span,horizontal=run.dx===1;
  const x1=start.x,y1=start.z,x2=end.x,y2=end.z,pos=horizontal?start.z:start.x;
  const g=svg('g',{'data-opening':a.id,'data-opening-wall':a.wall,'pointer-events':'none','aria-label':label(lang,a.type)+' '+a.widthMm+' mm'});
  if(a.type==='door'){
   const z=featureZone(room,a,Math.min(a.widthMm,900));if(!z)continue;
   const zone=svg('rect',{x:z.x,y:z.z,width:z.w,height:z.d,fill:'#ae8149','fill-opacity':.09,stroke:'#ae8149','stroke-width':8,'stroke-dasharray':'22 16','data-door-reserve':a.id});
   const title=svg('title',{});title.textContent=tr(lang,'Concept access reserve; not a door swing calculation','مساحة دخول تخطيطية؛ ليست حساب حركة الباب');zone.append(title);g.append(zone);
  }
  g.append(svg('line',{x1,y1,x2,y2,stroke:'#fbfaf7','stroke-width':38}));
  g.append(svg('line',{x1,y1,x2,y2,stroke:a.type==='window'?'#527f87':'#ae8149','stroke-width':18,'stroke-dasharray':a.type==='door'?'32 22':'none'}));
  const size=Math.max(42,Math.min(70,a.widthMm*.073));
  const x=horizontal?(x1+x2)/2:pos-run.nx*42,y=horizontal?pos-(run.nz===1?32:-(size+15)):(y1+y2)/2;
  const t=svg('text',{x,y,'text-anchor':'middle','font-size':size,fill:a.type==='window'?'#315b64':'#825a2f',...(horizontal?{}:{transform:'rotate(-90 '+x+' '+y+')'}),'data-opening-width-label':a.id});
  t.textContent=a.widthMm+' '+tr(lang,'mm','مم');g.append(t);
  const s=svg('title',{});s.textContent=label(lang,a.type)+' '+a.widthMm+' × '+a.heightMm+' mm';g.append(s);plan.append(g);
 }
}

// Existing measured full-height structural obstructions, not furniture or construction.
export function mountRoomColumns({room,lang,onApply,onRemove,createId}){
 const columns=room.columns??[],details=make('details',{id:'room-columns',class:'room-features room-columns'});
 details.append(make('summary',{},tr(lang,'Existing fixed columns','الأعمدة الثابتة الحالية')+' ('+columns.length+')'));
 const body=make('div',{class:'room-feature-body'}),intro=make('p',{},tr(lang,'Measure existing rectangular columns only, from the west (left) and north (top) edges of the plan. Full room height is assumed. They are fixed obstructions, not furniture or included construction costs. Verify dimensions on site.','قس الأعمدة المستطيلة الحالية فقط، من حافتي الغرب (اليسار) والشمال (الأعلى) في المخطط. يُفترض امتدادها إلى كامل ارتفاع الغرفة. هي عوائق ثابتة وليست أثاثاً أو تكاليف إنشاء مشمولة. تحقّق من القياسات في الموقع.'));
 const list=make('ul',{class:'room-feature-list','aria-label':tr(lang,'Existing fixed columns','الأعمدة الثابتة الحالية')});
 const f=make('form',{id:'room-column-form'}),fields=make('div',{class:'room-feature-fields column-fields'}),inputs={};
 let editing=null;
 const specs=[['x','X from west (mm)','الموضع من الغرب (مم)',0,room.w],['z','Z from north (mm)','الموضع من الشمال (مم)',0,room.d],['w','Width (mm)','العرض (مم)',100,Math.min(3000,room.w)],['d','Depth (mm)','العمق (مم)',100,Math.min(3000,room.d)]];
 for(const [key,en,ar,min,max] of specs){
  const id='column-'+key,wrap=make('label',{for:id}),input=make('input',{id,type:'number',inputmode:'numeric',required:'required',step:1,min,max,dir:'ltr',placeholder:tr(lang,'Measured mm','القياس بالملم')});
  wrap.append(make('span',{},tr(lang,en,ar)),input);fields.append(wrap);inputs[key]=input;
 }
 const actions=make('div',{class:'column-actions'}),submit=make('button',{id:'column-apply',type:'submit',class:'primary'},tr(lang,'Add column','إضافة عمود')),cancel=make('button',{id:'column-cancel',type:'button',class:'outline',hidden:''},tr(lang,'Cancel edit','إلغاء التعديل'));
 const status=make('p',{id:'column-status',role:'status','aria-live':'polite',class:'column-status'});
 function sync(){
  submit.disabled=!editing&&columns.length>=12;
  cancel.hidden=!editing;
  submit.textContent=editing?tr(lang,'Save column','حفظ العمود'):tr(lang,'Add column','إضافة عمود');
 }
 function reset(){editing=null;for(const input of Object.values(inputs))input.value='';status.textContent='';status.dataset.error='false';sync();}
 cancel.addEventListener('click',reset);
 for(const [index,column] of columns.entries()){
  const name=tr(lang,'Column ','العمود ')+(index+1),row=make('li',{'data-room-column-row':column.id});
  const desc=make('span',{},name+' · '+column.w+' × '+column.d+' '+tr(lang,'mm','مم')+' · X '+column.x+' / Z '+column.z);
  const edit=make('button',{type:'button',class:'outline','data-column-edit':column.id,'aria-label':tr(lang,'Edit ','تعديل ')+name},tr(lang,'Edit','تعديل'));
  edit.addEventListener('click',()=>{editing=column.id;for(const key of Object.keys(inputs))inputs[key].value=String(column[key]);status.textContent='';status.dataset.error='false';sync();inputs.x.focus();});
  const remove=make('button',{type:'button',class:'outline','data-column-remove':column.id,'aria-label':tr(lang,'Remove ','حذف ')+name},tr(lang,'Remove','حذف'));
  remove.addEventListener('click',()=>{if(onRemove(column.id)!==true){status.dataset.error='true';status.textContent=tr(lang,'Column not removed. The design is unchanged.','لم يُحذف العمود. لم يتغيّر التصميم.')}});
  row.append(desc,edit,remove);list.append(row);
 }
 f.addEventListener('submit',e=>{
  e.preventDefault();if(submit.disabled||!Object.values(inputs).every(input=>input.value.trim()!==''))return;
  const candidate={id:editing??createId(),...Object.fromEntries(Object.entries(inputs).map(([k,input])=>[k,Number(input.value)]))};
  if(onApply(candidate)!==true){
   status.dataset.error='true';status.textContent=tr(lang,'Column not saved. Check room bounds, furniture, other columns and measured door/window reserves. The design is unchanged.','لم يُحفظ العمود. تحقّق من حدود الغرفة والأثاث والأعمدة الأخرى والمساحات المحجوزة للأبواب والنوافذ المقاسة. لم يتغيّر التصميم.');
  }
 });
 actions.append(submit,cancel);f.append(fields,actions,status);body.append(intro,list,make('p',{},tr(lang,'Up to 12 measured columns. Remove only if the obstruction is absent at the real site.','حتى ١٢ عموداً مقاساً. احذف العمود فقط إذا لم يكن العائق موجوداً في الموقع الفعلي.')),f);details.append(body);sync();bindDraft(details,inputs,()=>editing,id=>{if(id!==null&&!columns.some(c=>c.id===id))return false;editing=id;return true;},sync);return details;
}
let columnHatchSequence=0;
export function drawRoomColumns(plan,room,svg,lang){
 const columns=room.columns??[];if(!columns.length)return;
 const hatchId='fixed-column-hatch-'+(++columnHatchSequence),defs=svg('defs',{}),pattern=svg('pattern',{id:hatchId,width:48,height:48,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'});
 pattern.append(svg('rect',{width:48,height:48,fill:'#d8d5ce'}),svg('line',{x1:0,y1:0,x2:0,y2:48,stroke:'#8b8375','stroke-width':14}));defs.append(pattern);plan.append(defs);
 for(const [index,c] of columns.entries()){
  const label=tr(lang,'Column ','العمود ')+(index+1),g=svg('g',{'data-room-column':c.id,'pointer-events':'none','aria-label':label+' '+c.w+' × '+c.d+' '+tr(lang,'mm','مم')+' X '+c.x+' Z '+c.z});
  g.append(svg('rect',{x:c.x,y:c.z,width:c.w,height:c.d,fill:'url(#'+hatchId+')',stroke:'#55493d','stroke-width':12,'data-column-footprint':c.id}));
  const size=Math.max(32,Math.min(65,c.w*.18,c.d*.23)),t=svg('text',{x:c.x+c.w/2,y:c.z+c.d/2,'font-size':size,'text-anchor':'middle','dominant-baseline':'middle',fill:'#302b24',stroke:'#fbfaf7','stroke-width':3,'paint-order':'stroke','aria-hidden':'true'});
  t.textContent=c.w>=380?label:String(index+1);g.append(t);
  const title=svg('title',{});title.textContent=label+' · '+c.w+' × '+c.d+' '+tr(lang,'mm','مم')+' · X '+c.x+' / Z '+c.z;g.append(title);plan.append(g);
 }
}

const utilityLabels={water:['Water reference','مرجع مياه'],drain:['Drain reference','مرجع صرف'],electrical:['Electrical reference','مرجع كهرباء'],ventilation:['Ventilation reference','مرجع تهوية']};
const utilityColors={water:'#146998',drain:'#477872',electrical:'#8b6020',ventilation:'#785d94'};
export function mountRoomUtilities({room,lang,onApply,onRemove,createId}){
 const points=room.utilities??[],details=make('details',{id:'room-utilities',class:'room-features'});
 details.append(make('summary',{},tr(lang,'Existing utility reference points','نقاط الخدمات المرجعية الحالية')+' ('+points.length+')'));
 const body=make('div',{class:'room-feature-body'});
 body.append(make('p',{},tr(lang,'Enter measured existing wall points only. These are reference markers, not verified services or installation/connection designs. No included supply, circuit, piping or construction cost.','أدخل نقاطاً جدارية حالية مقاسة فقط. هذه علامات مرجعية وليست خدمات مؤكدة أو تصميمات تركيب وربط. لا تشمل تكاليف التوريد أو الدوائر أو الأنابيب أو الإنشاء.')));
 const list=make('ul',{class:'room-feature-list'}),form=make('form',{id:'room-utility-form'}),fields=make('div',{class:'room-feature-fields column-fields'}),inputs={};let editing=null;
 for(const [key,title,opts] of [['type',tr(lang,'Utility reference','مرجع الخدمة'),UTILITY_TYPES],['wall',tr(lang,'Wall','الجدار'),WALLS]]){
  const wrap=make('label',{for:'utility-'+key}),select=make('select',{id:'utility-'+key,required:''});select.append(make('option',{value:''},tr(lang,'Select measured type','اختر النوع المقاس')));
  for(const v of opts)select.append(make('option',{value:v},key==='type'?tr(lang,...utilityLabels[v]):label(lang,v)));
  wrap.append(make('span',{},title),select);fields.append(wrap);inputs[key]=select;
 }
 for(const [key,en,ar,max] of [['offsetMm','Offset along wall (mm)','الإزاحة على الجدار (مم)',Math.max(room.w,room.d)],['heightMm','Height from floor (mm)','الارتفاع من الأرض (مم)',room.h]]){
  const wrap=make('label',{for:'utility-'+key}),input=make('input',{id:'utility-'+key,type:'number',step:1,min:0,max,required:'',inputmode:'numeric',dir:'ltr'});wrap.append(make('span',{},tr(lang,en,ar)),input);fields.append(wrap);inputs[key]=input;
 }
 const submit=make('button',{id:'utility-apply',type:'submit',class:'primary'},tr(lang,'Add measured point','إضافة نقطة مقاسة')),cancel=make('button',{type:'button',class:'outline',id:'utility-cancel'},tr(lang,'Cancel edit','إلغاء التعديل')),status=make('p',{role:'status',id:'utility-status','aria-live':'polite'});
 function sync(){inputs.offsetMm.max=['north','south'].includes(inputs.wall.value)?room.w:inputs.wall.value?room.d:Math.max(room.w,room.d);submit.disabled=!editing&&points.length>=24;cancel.hidden=!editing;submit.textContent=editing?tr(lang,'Save measured point','حفظ نقطة مقاسة'):tr(lang,'Add measured point','إضافة نقطة مقاسة');}
 function reset(){editing=null;for(const x of Object.values(inputs))x.value='';status.textContent='';sync();}
 inputs.wall.addEventListener('change',sync);cancel.addEventListener('click',reset);
 for(const p of points){const row=make('li',{'data-utility-row':p.id}),description=make('span',{},tr(lang,...utilityLabels[p.type])+' · '+label(lang,p.wall)+' · '+p.offsetMm+' / '+p.heightMm+' '+tr(lang,'mm','مم'));
  const edit=make('button',{type:'button',class:'outline','data-utility-edit':p.id},tr(lang,'Edit','تعديل'));edit.onclick=()=>{editing=p.id;for(const [key,x] of Object.entries(inputs))x.value=String(p[key]);sync();inputs.type.focus();};
  const remove=make('button',{type:'button',class:'outline','data-utility-remove':p.id},tr(lang,'Remove','حذف'));remove.onclick=()=>{if(onRemove(p.id)!==true)status.textContent=tr(lang,'Point not removed. Design unchanged.','لم تُحذف النقطة. لم يتغير التصميم.');};
  row.append(description,edit,remove);list.append(row);
 }
 form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity()||submit.disabled)return;const point={id:editing??createId(),type:inputs.type.value,wall:inputs.wall.value,offsetMm:Number(inputs.offsetMm.value),heightMm:Number(inputs.heightMm.value)};if(onApply(point)!==true)status.textContent=tr(lang,'Point not saved. Check wall bounds and duplicate positions.','لم تُحفظ النقطة. تحقّق من حدود الجدار وتكرار المواضع.');});
 form.append(fields,submit,cancel,status);body.append(list,form);details.append(body);sync();bindDraft(details,inputs,()=>editing,id=>{if(id!==null&&!points.some(p=>p.id===id))return false;editing=id;return true;},sync);return details;
}
export function drawRoomUtilities(plan,room,svg,lang){
 for(const u of room.utilities??[]){
  const {x,z,y}=roomUtilityPosition(room,u),name=tr(lang,...utilityLabels[u.type]),color=utilityColors[u.type],g=svg('g',{'data-room-utility':u.id,'data-utility-x':x,'data-utility-z':z,'data-utility-height-mm':y,'pointer-events':'none','aria-label':name+' '+y+' '+tr(lang,'mm above floor','مم فوق الأرض')});
  g.append(svg('circle',{cx:x,cy:z,r:43,fill:'#fffaf2',stroke:color,'stroke-width':18}));
  const inwardX=u.wall==='west'?1:u.wall==='east'?-1:0,inwardZ=u.wall==='north'?1:u.wall==='south'?-1:0;
  const text=svg('text',{x:x+inwardX*95,y:z+inwardZ*115,'font-size':65,'text-anchor':inwardX===1?'start':inwardX===-1?'end':'middle',fill:color,stroke:'#fffaf2','stroke-width':10,'paint-order':'stroke','pointer-events':'none'});
  text.textContent=name+' · '+y+' '+tr(lang,'mm','مم');g.append(text);const title=svg('title',{});title.textContent=name+' · '+label(lang,u.wall)+' · '+u.offsetMm+' / '+y+' '+tr(lang,'mm','مم');g.append(title);plan.append(g);
 }
}

// One measured missing exterior corner, not a column or a furniture item.
export function mountRoomFootprint({room,lang,onApply}){
 const t=(en,ar)=>tr(lang,en,ar),corners={'north-west':['North-west · top left','شمال غرب · أعلى اليسار'],'north-east':['North-east · top right','شمال شرق · أعلى اليمين'],'south-west':['South-west · bottom left','جنوب غرب · أسفل اليسار'],'south-east':['South-east · bottom right','جنوب شرق · أسفل اليمين']};
 const details=make('details',{id:'room-footprint',class:'room-features room-footprint'});
 details.append(make('summary',{},t('Measured room shape','شكل الغرفة المقاس')+' · '+(room.notch?t('L-shaped','على شكل L'):t('Rectangular','مستطيل'))));
 const body=make('div',{class:'room-feature-body'}),form=make('form',{id:'room-footprint-form'}),fields=make('div',{class:'room-feature-fields footprint-fields'});
 body.append(make('p',{},t('Use the full bounding width and depth above, then enter the one missing outside corner. Directions follow the physical plan, even in Arabic. This records existing measured architecture only, not construction or furniture cost.','استخدم العرض والعمق الكليين أعلاه، ثم أدخل قياسات الزاوية الخارجية الناقصة. الاتجاهات تتبع المخطط الفعلي حتى في العربية. يمثل ذلك قياسات الموقع فقط، وليس أعمال إنشاء أو تكلفة أثاث.')));
 function field(id,caption,node){const l=make('label',{for:id});node.id=id;l.append(make('span',{},caption),node);fields.append(l);return node;}
 const shape=field('footprint-shape',t('Room shape','شكل الغرفة'),make('select'));
 shape.append(make('option',{value:'rectangle'},t('Rectangle','مستطيل')),make('option',{value:'notch'},t('L-shaped · missing corner','على شكل L · زاوية ناقصة')));
 const corner=field('footprint-corner',t('Missing corner','الزاوية الناقصة'),make('select'));
 for(const v of NOTCH_CORNERS)corner.append(make('option',{value:v},t(...corners[v])));
 const number=(id,caption,max)=>field(id,caption,make('input',{type:'number',inputmode:'numeric',min:100,max:Math.max(100,max),step:1}));
 const w=number('footprint-w',t('Missing width (mm)','عرض الجزء الناقص (مم)'),room.w-1000),d=number('footprint-d',t('Missing depth (mm)','عمق الجزء الناقص (مم)'),room.d-1000);
 shape.value=room.notch?'notch':'rectangle';corner.value=room.notch?.corner??'north-west';w.value=room.notch?.w??'';d.value=room.notch?.d??'';
 const ns='http://www.w3.org/2000/svg',svg=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;}; 
 const preview=svg('svg',{id:'footprint-preview',viewBox:[-100,-100,room.w+200,room.d+200].join(' '),role:'img','aria-label':t('Draft measured room shape, north is up','مسودة شكل الغرفة المقاس، الشمال في الأعلى'),class:'footprint-preview'});
 const status=make('p',{id:'footprint-status',class:'column-status',role:'status','aria-live':'polite'});
 const apply=make('button',{type:'submit',id:'footprint-apply',class:'primary'},t('Apply measured shape','طبّق الشكل المقاس'));
 const msg=(en,ar,error=false)=>{status.textContent=t(en,ar);status.dataset.error=String(error)};
 const draft=()=>shape.value==='rectangle'?null:{corner:corner.value,w:Number(w.value),d:Number(d.value)};
 const roomDraft=n=>{const r={...room};if(n===null)delete r.notch;else r.notch=n;return r;};
 const changesReturn=n=>(room.features??[]).some(f=>!WALLS.includes(f.wall)&&JSON.stringify(openingWallRun(room,f.wall))!==JSON.stringify(openingWallRun(roomDraft(n),f.wall)));
 const validDraft=n=>!changesReturn(n)&&(n===null||w.value.trim()!==''&&d.value.trim()!==''&&!validateRoomFootprint(roomDraft(n)).length);
 function sync(){
  const active=shape.value==='notch';for(const f of [corner,w,d]){f.disabled=!active;f.closest('label').hidden=!active;}
  const n=draft(),valid=validDraft(n),r=valid?roomDraft(n):room;
  preview.replaceChildren(svg('rect',{x:0,y:0,width:room.w,height:room.d,fill:'#ece5d9',stroke:'#b8ab99','stroke-dasharray':'50 30','stroke-width':10}),svg('polygon',{points:roomOutline(r).map(p=>p.x+','+p.z).join(' '),fill:'#fbfaf7',stroke:'#6d553f','stroke-width':24,'data-footprint-draft':valid?'true':'false'}));
  apply.disabled=!valid;
  if(valid)msg('Preview only. Apply to change the editable room.','معاينة فقط. طبّق لتغيير شكل الغرفة القابل للتعديل.');
  else if(changesReturn(n))msg('Remove or explicitly remeasure inner return openings before changing the measured return wall. The existing openings will not move automatically.','أزل فتحات الجدران الداخلية أو أعد قياسها صراحةً قبل تغيير جدار الرجوع المقاس. لن تتحرك الفتحات الحالية تلقائياً.',true);
  else msg('Enter both missing dimensions (at least 100 mm), leaving at least 1000 mm on each remaining arm. Existing wall markers and openings must remain on measured walls.','أدخل قياسي الجزء الناقص (١٠٠ مم على الأقل)، مع بقاء ١٠٠٠ مم على الأقل لكل ذراع. يجب أن تبقى الفتحات والعلامات على الجدران المقاسة.',true);
 }
 for(const f of [shape,corner,w,d])f.addEventListener('input',sync);
 form.addEventListener('submit',e=>{e.preventDefault();const n=draft();if(!validDraft(n))return;if(onApply(n)!==true)msg('Shape not applied. Check furniture, fixed columns, openings and utility markers against the measured missing corner. The design is unchanged.','لم يُطبّق الشكل. تحقق من الأثاث والأعمدة الثابتة والفتحات وعلامات الخدمات بالنسبة للزاوية الناقصة. لم يتغيّر التصميم.',true);else msg('Measured room shape saved in this design.','تم تطبيق شكل الغرفة المقاس في التصميم.');});
 form.append(fields,preview,apply,status);body.append(form);details.append(body);sync();bindDraft(details,{shape,corner,w,d},()=>null,id=>id===null,sync);return details;
}
