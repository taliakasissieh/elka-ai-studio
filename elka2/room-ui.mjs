import {WALLS,featureZone} from './room-features.mjs';
const text={north:['North / back','الشمال / الخلف'],south:['South / front','الجنوب / الأمام'],west:['West / left','الغرب / اليسار'],east:['East / right','الشرق / اليمين'],door:['Door opening','فتحة باب'],window:['Window','نافذة']};
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const label=(lang,key)=>tr(lang,...text[key]);
const make=(tag,attrs={},content='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));e.textContent=content;return e;};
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
 const type=field('type',tr(lang,'Type','النوع'),['window','door']),wall=field('wall',tr(lang,'Wall','الجدار'),WALLS),offset=field('offset',tr(lang,'Offset from left/top (mm)','المسافة من اليسار/الأعلى (مم)')),width=field('width',tr(lang,'Width (mm)','العرض (مم)')),sill=field('sill',tr(lang,'Sill above floor (mm)','الارتفاع عن الأرض (مم)')),height=field('height',tr(lang,'Height (mm)','الارتفاع (مم)'));
 offset.value='';width.value='';sill.value='';height.value='';wall.value='south';
 const submit=make('button',{type:'submit',id:'feature-apply',class:'primary'},tr(lang,'Add opening','إضافة فتحة'));
 const discard=make('button',{type:'button',id:'feature-cancel',class:'outline',hidden:''},tr(lang,'Cancel edit','إلغاء التعديل'));
 const syncDoor=()=>{sill.disabled=type.value==='door';if(sill.disabled)sill.value='0';};
 function reset(){editing=null;type.value='window';wall.value='south';offset.value='';width.value='';sill.value='';height.value='';syncDoor();discard.hidden=true;submit.textContent=tr(lang,'Add opening','إضافة فتحة');}
 type.addEventListener('change',()=>{width.value='';height.value='';sill.value='';syncDoor();});
 for(const field of [offset,width,sill,height])field.placeholder=tr(lang,'Measured mm','القياس بالملم');
 discard.addEventListener('click',reset);
 for(const a of features){
  const row=make('li',{}),desc=make('span',{},label(lang,a.type)+' · '+label(lang,a.wall)+' · '+a.widthMm+' × '+a.heightMm+' mm');
  const edit=make('button',{type:'button',class:'outline','aria-label':tr(lang,'Edit '+a.id,'تعديل '+a.id)},tr(lang,'Edit','تعديل'));
  edit.onclick=()=>{editing=a.id;type.value=a.type;wall.value=a.wall;offset.value=a.offsetMm;width.value=a.widthMm;sill.value=a.sillMm;height.value=a.heightMm;syncDoor();discard.hidden=false;submit.textContent=tr(lang,'Save opening','حفظ الفتحة');type.focus();};
  const remove=make('button',{type:'button',class:'outline','aria-label':tr(lang,'Remove '+a.id,'حذف '+a.id)},tr(lang,'Remove','حذف'));
  remove.onclick=()=>onRemove(a.id);row.append(desc,edit,remove);list.append(row);
 }
 f.addEventListener('submit',e=>{e.preventDefault();if(![offset,width,sill,height].every(x=>x.value.trim()!==''))return;
  onApply({id:editing??createId(),type:type.value,wall:wall.value,offsetMm:Number(offset.value),widthMm:Number(width.value),sillMm:Number(sill.value),heightMm:Number(height.value)});
 });
 f.append(fields,submit,discard);body.append(list,f);details.append(body);return details;
}
export function drawRoomFeatures(plan,room,svg,lang){
 for(const a of room.features??[]){
  const horizontal=['north','south'].includes(a.wall),pos=a.wall==='south'?room.d:a.wall==='east'?room.w:0;
  const x1=horizontal?a.offsetMm:pos,y1=horizontal?pos:a.offsetMm,x2=horizontal?a.offsetMm+a.widthMm:pos,y2=horizontal?pos:a.offsetMm+a.widthMm;
  const g=svg('g',{'data-opening':a.id,'pointer-events':'none','aria-label':label(lang,a.type)+' '+a.widthMm+' mm'});
  if(a.type==='door'){
   const z=featureZone(room,a,Math.min(a.widthMm,900));
   const zone=svg('rect',{x:z.x,y:z.z,width:z.w,height:z.d,fill:'#ae8149','fill-opacity':.09,stroke:'#ae8149','stroke-width':8,'stroke-dasharray':'22 16','data-door-reserve':a.id});
   const title=svg('title',{});title.textContent=tr(lang,'Concept access reserve; not a door swing calculation','مساحة دخول تخطيطية؛ ليست حساب حركة الباب');zone.append(title);g.append(zone);
  }
  g.append(svg('line',{x1,y1,x2,y2,stroke:'#fbfaf7','stroke-width':38}));
  g.append(svg('line',{x1,y1,x2,y2,stroke:a.type==='window'?'#527f87':'#ae8149','stroke-width':18,'stroke-dasharray':a.type==='door'?'32 22':'none'}));
  const size=Math.max(42,Math.min(70,a.widthMm*.073));
  const x=horizontal?(x1+x2)/2:pos+(a.wall==='west'?-42:42),y=horizontal?pos+(a.wall==='north'?-32:size+15):(y1+y2)/2;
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
 actions.append(submit,cancel);f.append(fields,actions,status);body.append(intro,list,make('p',{},tr(lang,'Up to 12 measured columns. Remove only if the obstruction is absent at the real site.','حتى ١٢ عموداً مقاساً. احذف العمود فقط إذا لم يكن العائق موجوداً في الموقع الفعلي.')),f);details.append(body);sync();return details;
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
