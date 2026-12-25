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
