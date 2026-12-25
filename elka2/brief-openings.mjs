// Optional user-measured openings in the brief, never guessed or auto-populated.
import {WALLS,validateRoomFeatures,featureZone} from './room-features.mjs';
const NS='http://www.w3.org/2000/svg';
const words={north:['North / back','الشمال / الخلف'],south:['South / front','الجنوب / الأمام'],west:['West / left','الغرب / اليسار'],east:['East / right','الشرق / اليمين'],window:['Window','نافذة'],door:['Door opening','فتحة باب']};
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const svg=(tag,attrs)=>{const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n};
const roomValid=r=>r&&[r.w,r.d,r.h].every(Number.isSafeInteger)&&r.w>=1000&&r.w<=20000&&r.d>=1000&&r.d<=20000&&r.h>=1800&&r.h<=6000;
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const label=(lang,key)=>tr(lang,...words[key]);
const lineCoords=(r,f)=>{const horizontal=f.wall==='north'||f.wall==='south',fixed=f.wall==='south'?r.d:f.wall==='east'?r.w:0;return {x1:horizontal?f.offsetMm:fixed,y1:horizontal?fixed:f.offsetMm,x2:horizontal?f.offsetMm+f.widthMm:fixed,y2:horizontal?fixed:f.offsetMm+f.widthMm}};
export function drawMeasuredOpeningLines(target,room,lang='en',{reserved=true}={}){
 if(!roomValid(room))return;
 const stroke=Math.max(room.w,room.d)*.009;
 for(const f of room.features||[]){
  // An invalid edited room can retain an out-of-bounds opening until the user
  // corrects it. Do not draw such an opening outside the measured wall.
  if(validateRoomFeatures({...room,features:[f]},[]).length)continue;
  const g=svg('g',{'data-opening':f.id,'pointer-events':'none','aria-label':label(lang,f.type)+' · '+label(lang,f.wall)+' · '+f.widthMm+' mm'});
  if(reserved&&f.type==='door'){
   const z=featureZone(room,f,Math.min(f.widthMm,900));
   g.append(svg('rect',{x:z.x,y:z.z,width:z.w,height:z.d,fill:'#ba8c50','fill-opacity':.15,stroke:'#a2763e','stroke-width':stroke*.35,'stroke-dasharray':stroke+' '+stroke*.6}));
  }
  const coords=lineCoords(room,f);g.append(svg('line',{...coords,stroke:'#fbf8f1','stroke-width':stroke*2.6}));
  g.append(svg('line',{...coords,stroke:f.type==='window'?'#417780':'#a2763e','stroke-width':stroke*1.2,'stroke-dasharray':f.type==='door'?stroke*1.8+' '+stroke:'none','stroke-linecap':'butt'}));
  const title=svg('title',{});title.textContent=label(lang,f.type)+' · '+label(lang,f.wall)+' · '+f.widthMm+' × '+f.heightMm+' mm';g.append(title);target.append(g);
 }
}
function diagram(room,lang){
 if(!roomValid(room))return el('p','brief-opening-empty',tr(lang,'Enter valid room dimensions to see the diagram.','أدخل قياسات الغرفة الصحيحة لعرض المخطط.'));
 const pad=Math.max(room.w,room.d)*.10,textSize=pad*.36,stroke=pad*.07;
 const s=svg('svg',{class:'brief-opening-diagram',viewBox:[-pad,-pad,room.w+pad*2,room.d+pad*2].join(' '),role:'img','aria-label':tr(lang,'Measured room outline and exact opening positions','مخطط حدود الغرفة والمواضع الدقيقة للفتحات')});
 s.append(svg('rect',{x:0,y:0,width:room.w,height:room.d,fill:'#fffaf2',stroke:'#6c5c4c','stroke-width':stroke}));
 drawMeasuredOpeningLines(s,room,lang);
 const labels=[['north',room.w/2,-pad*.32],['south',room.w/2,room.d+pad*.57],['west',-pad*.40,room.d/2],['east',room.w+pad*.40,room.d/2]];
 for(const [wall,x,y]of labels){const attrs={x,y,fill:'#66523d','font-size':textSize,'text-anchor':'middle','dominant-baseline':'middle',...(wall==='west'?{transform:'rotate(-90 '+x+' '+y+')'}:wall==='east'?{transform:'rotate(90 '+x+' '+y+')'}:{})};const t=svg('text',attrs);t.textContent=label(lang,wall);s.append(t);}
 return s;
}
function explanation(errors,lang){
 if(!errors.length)return '';
 if(lang!=='ar')return errors.join(' · ');
 return errors.map(e=>e.includes('overlaps room opening')?'تتداخل الفتحات على الجدار نفسه.':e.includes('at most 24')?'يمكن إدخال ٢٤ فتحة كحد أقصى.':e.includes('exceeds wall')?'قياسات فتحة خارج حدود الجدار أو غير صحيحة.':'الفتحة غير صالحة أو مكررة.').join(' · ');
}
export function mountBriefOpenings({getRoom,lang='en',onChange}={}){
 if(typeof getRoom!=='function'||typeof onChange!=='function')throw TypeError('Measured openings require room and change callbacks');
 let locale=lang==='ar'?'ar':'en',features=[],editing=null,draft=false,counter=0,lastError='',errorType='';
 const t=(en,ar)=>tr(locale,en,ar),root=el('details','brief-openings');root.id='brief-openings';root.dir=locale==='ar'?'rtl':'ltr';
 const summary=el('summary','brief-opening-summary'),body=el('div','brief-opening-body'),intro=el('p','brief-opening-intro'),list=el('ul','brief-opening-list'),preview=el('div','brief-opening-preview'),legend=el('p','brief-opening-legend'),fields=el('div','brief-opening-fields');
 const fieldLabels={};const field=(key,values)=>{const l=el('label','brief-opening-field');const caption=el('span','');fieldLabels[key]=caption;const input=el(values?'select':'input','');input.id='brief-opening-'+key;
  if(values){for(const v of values){const option=el('option','',label(locale,v));option.value=v;input.append(option)}}else{input.type='number';input.inputMode='numeric';input.step='any';input.value='';}
  l.append(caption,input);fields.append(l);return input;};
 const type=field('type',['window','door']),wall=field('wall',WALLS),offset=field('offset'),width=field('width'),height=field('height'),sill=field('sill');
 const add=el('button','outline brief-opening-add');add.id='brief-opening-add';add.type='button';
 const discard=el('button','quiet brief-opening-discard');discard.id='brief-opening-discard';discard.type='button';
 const status=el('p','brief-opening-status');status.id='brief-opening-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const buttons=el('div','brief-opening-actions');buttons.append(add,discard);body.append(intro,preview,legend,list,fields,buttons,status);root.append(summary,body);
 const room=()=>({...getRoom(),features:structuredClone(features)});
 const syncDoor=()=>{sill.disabled=type.value==='door';if(sill.disabled)sill.value='0';};
 const setError=(code,text='')=>{errorType=code;lastError=text;drawError()};
 const drawError=()=>{status.dataset.error=String(!!errorType);status.textContent=errorType==='draft'?t('Add or discard the unfinished opening before comparing designs.','أضف الفتحة غير المكتملة أو تجاهلها قبل مقارنة التصاميم.'):errorType==='missing'?t('Enter every opening measurement in whole millimetres.','أدخل جميع قياسات الفتحة بالمليمتر الصحيح.'):errorType==='room'?t('Check the room dimensions first.','تحقق من قياسات الغرفة أولاً.'):errorType==='canonical'?lastError?explanation(lastError.split('|||'),locale):t('Check opening measurements.','تحقق من قياسات الفتحات.'):'';};
 function validateExisting(){if(!features.length)return true;if(!roomValid(room())){setError('room');return false;}const errors=validateRoomFeatures(room(),[]);if(errors.length){setError('canonical',errors.join('|||'));return false;}return true;}
 function refresh(){
  summary.textContent=t('Measured windows & door openings (optional)','النوافذ وفتحات الأبواب المقاسة (اختياري)')+' · '+features.length;
  preview.replaceChildren(diagram(room(),locale));
  list.replaceChildren();
  if(!features.length)list.append(el('li','brief-opening-empty',t('No openings entered. Nothing is assumed.','لم تُدخَل فتحات. لا يتم افتراض أي فتحات.')));
  for(const f of features){const row=el('li','brief-opening-item'),desc=el('div','brief-opening-item-desc'),name=el('strong','',label(locale,f.type)+' · '+label(locale,f.wall)),measure=el('small','',t('Offset ','المسافة ')+f.offsetMm+' '+t('mm','مم')+' · '+t('Width ','العرض ')+f.widthMm+' '+t('mm','مم')+' · '+t('Height ','الارتفاع ')+f.heightMm+' '+t('mm','مم')+' · '+t('Sill ','ارتفاع العتبة ')+f.sillMm+' '+t('mm','مم'));measure.dir=locale==='ar'?'rtl':'ltr';desc.append(name,measure);
   const edit=el('button','quiet',t('Edit','تعديل')),remove=el('button','quiet',t('Remove','حذف'));edit.type=remove.type='button';edit.dataset.editOpening=f.id;remove.dataset.removeOpening=f.id;edit.setAttribute('aria-label',t('Edit ','تعديل ')+name.textContent);remove.setAttribute('aria-label',t('Remove ','حذف ')+name.textContent);
   edit.addEventListener('click',()=>{editing=f.id;draft=true;type.value=f.type;wall.value=f.wall;offset.value=f.offsetMm;width.value=f.widthMm;height.value=f.heightMm;sill.value=f.sillMm;syncDoor();setError('');labels();onChange();type.focus();});
   remove.addEventListener('click',()=>{features=features.filter(v=>v.id!==f.id);if(editing===f.id)resetDraft();setError('');validateExisting();refresh();onChange();});row.append(desc,edit,remove);list.append(row);
  }
  add.textContent=editing?t('Save opening','حفظ الفتحة'):t('Add measured opening','إضافة فتحة مقاسة');
  discard.hidden=!draft;
 }
 function labels(){
  root.dir=locale==='ar'?'rtl':'ltr';
  intro.textContent=t('Only enter openings you measured on site. Offsets run left to right on north/south walls and top to bottom on west/east walls, as shown. Door access is reserved; swing, supply and construction require separate review.','أدخل فقط الفتحات التي قستها في الموقع. تُقاس المسافة من اليسار إلى اليمين على الجدارين الشمالي والجنوبي، ومن الأعلى إلى الأسفل على الجدارين الغربي والشرقي كما يظهر في المخطط. تُحفظ مساحة لدخول الباب؛ أما حركة الباب والتوريد والإنشاء فتحتاج إلى مراجعة مستقلة.');
  legend.textContent=t('Blue solid: window · bronze dashed: door and reserved access zone. Diagram is not a door-swing drawing.','خط أزرق متصل: نافذة · خط برونزي متقطع: باب ومساحة الدخول المحجوزة. المخطط لا يوضح حركة فتح الباب.');
  const names={type:['Opening type','نوع الفتحة'],wall:['Wall','الجدار'],offset:['Offset (mm)','المسافة من البداية (مم)'],width:['Width (mm)','العرض (مم)'],height:['Opening height (mm)','ارتفاع الفتحة (مم)'],sill:['Sill above floor (mm)','الارتفاع عن الأرض (مم)']};
  for(const [key,value]of Object.entries(names))fieldLabels[key].textContent=t(...value);
  for(const select of [type,wall])for(const o of select.options)o.textContent=label(locale,o.value);
  discard.textContent=t('Discard draft','تجاهل المسودة');drawError();refresh();
 }
 function resetDraft(){editing=null;draft=false;type.value='window';wall.value='north';for(const field of [offset,width,height,sill])field.value='';syncDoor();}
 function changed(){draft=true;setError('');discard.hidden=false;onChange();}
 type.addEventListener('change',()=>{const wasDoor=type.value==='window'&&sill.disabled;syncDoor();if(wasDoor)sill.value='';changed()});
 for(const input of [wall,offset,width,height,sill])input.addEventListener('input',changed);
 discard.addEventListener('click',()=>{resetDraft();setError('');validateExisting();refresh();onChange()});
 function save(){
  if(!roomValid(room())){setError('room');return}
  if(![offset,width,height,sill].every(e=>e.value!==''&&Number.isSafeInteger(Number(e.value)))){draft=true;discard.hidden=false;setError('missing');onChange();return}
  const f={id:editing||'brief-opening-'+(++counter),type:type.value,wall:wall.value,offsetMm:Number(offset.value),widthMm:Number(width.value),heightMm:Number(height.value),sillMm:Number(sill.value)};
  const next=editing?features.map(v=>v.id===editing?f:v):[...features,f],errors=validateRoomFeatures({...room(),features:next},[]);
  if(errors.length){draft=true;discard.hidden=false;setError('canonical',errors.join('|||'));onChange();return;}
  features=next;resetDraft();setError('');refresh();onChange();
 }
 add.addEventListener('click',save);
 for(const field of [type,wall,offset,width,height,sill])field.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();save()}});
 root.getFeatures=()=>structuredClone(features);
 root.validate=()=>{if(draft){setError('draft');root.open=true;return false}if(!validateExisting()){root.open=true;return false}setError('');return true};
 root.refreshRoom=()=>{setError('');validateExisting();refresh()};
 root.setLanguage=next=>{locale=next==='ar'?'ar':'en';labels()};
 resetDraft();labels();return root;
}
