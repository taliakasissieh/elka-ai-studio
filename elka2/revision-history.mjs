// Read-only professional history from actual canonical undo/redo snapshots.
// No saved-schema change, fabricated timestamps, model mutation or restore API.
import {claddingPlan,plinthHeightFor,backThicknessFor,partitionPlan,railHeightFor,drawerOpeningHeightsFor,shelfThicknessFor, CATALOG,estimate,interiorFor,worktopFor,tableProfileFor,sectionalHandFor,upholsteryProfileFor,glazingProfileFor,hasUnquotedOptions,shelfElevationsMm,doorHingeFor,handleSystemFor} from './model.mjs';
import {projectPlanMini} from './projects-ui.mjs';
import {unquotedFurnishingNote} from './voice.mjs';
const catalogue=new Map(CATALOG.map(c=>[c.type,c]));
const same=(a,b)=>Object.is(a,b)||(a!=null&&b!=null&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k])));
const asMap=list=>new Map((list??[]).map(p=>[p.id,p]));
const field=(key,before,after)=>({key,before,after});
function settings(p){
 const i=interiorFor(p),w=worktopFor(p);
 return {type:p.type,w:p.w,d:p.d,h:p.h,x:p.x,z:p.z,y:p.y??(p.type==='wall'?1450:0),rotation:p.rotation,finish:String(p.finish).replace(/^m-/,''),
  front:i?.front??null,shelves:i?.shelves??null,drawers:i?.drawers??null,hanging:i?.hanging??null,panelMm:i?.panelMm??null,shelfHeightsMm:shelfElevationsMm(p)??null,shelfThicknessMm:shelfThicknessFor(p),partitionCenterMm:partitionPlan(p)?.centerMm??null,backThicknessMm:backThicknessFor(p),plinthHeightMm:plinthHeightFor(p),claddingSlatCount:claddingPlan(p)?.slatCount??null,railHeightMm:railHeightFor(p),drawerOpeningHeightsMm:drawerOpeningHeightsFor(p),
  worktopMaterial:w?.material??null,worktopThickness:w?.thicknessMm??null,lighting:p.lighting??'none',tableProfile:tableProfileFor(p),sectionalHand:sectionalHandFor(p),upholsteryProfile:upholsteryProfileFor(p),glazingProfile:glazingProfileFor(p),doorHinge:doorHingeFor(p),handleSystem:handleSystemFor(p)};
}
function compareFields(a,b){return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>!same(a[k],b[k])).map(k=>field(k,a[k]??null,b[k]??null));}
function changesById(before,after,compare){
 const a=asMap(before),b=asMap(after),added=[],removed=[],modified=[];
 for(const p of after??[]){const old=a.get(p.id);if(!old)added.push({after:p});else if(!same(old,p)){const changes=compare(old,p);modified.push({before:old,after:p,changes});}}
 for(const p of before??[])if(!b.has(p.id))removed.push({before:p});
 return {added,removed,modified};
}
const totalOf=q=>q&&Number.isFinite(q.total)?q.total:null;
const difference=(a,b)=>a==null||b==null?null:Math.round((b-a)*100)/100;
export function revisionDifference(before,after,{quoteBefore,quoteAfter}={}){
 if(!after||before&&before.id!==after.id)throw Error('Same canonical project required');
 const price=(p,q)=>{if(!p)return null;try{return q??estimate(p)}catch{return null;}};
 const qa=price(before,quoteBefore),qb=price(after,quoteAfter),beforeTotal=totalOf(qa),afterTotal=totalOf(qb);
 const pieces=before?changesById(before.pieces,after.pieces,(a,b)=>compareFields(settings(a),settings(b))):{added:[],removed:[],modified:[]};
 const openings=before?changesById(before.room.features,after.room.features,(a,b)=>compareFields(a,b).filter(x=>x.key!=='id')):{added:[],removed:[],modified:[]};
 const columns=before?changesById(before.room.columns,after.room.columns,(a,b)=>compareFields(a,b).filter(x=>x.key!=='id')):{added:[],removed:[],modified:[]};
 const utilities=before?changesById(before.room.utilities,after.room.utilities,(a,b)=>compareFields(a,b).filter(x=>x.key!=='id')):{added:[],removed:[],modified:[]};
 const roomFields=r=>({w:r.w,d:r.d,h:r.h,roomShape:r.notch?'notched':'rectangle',notchCorner:r.notch?.corner??null,notchW:r.notch?.w??null,notchD:r.notch?.d??null});
 const room=before?compareFields(roomFields(before.room),roomFields(after.room)):[];
 const name=before?compareFields({name:before.name,kind:before.kind},{name:after.name,kind:after.kind}):[];
 return {hasBaseline:!!before,pieces,openings,columns,utilities,room,name,beforeTotal,afterTotal,delta:difference(beforeTotal,afterTotal),pricedScopeIncomplete:!!(qb&&(hasUnquotedOptions(qb)||qb.excludedItems?.length||unquotedFurnishingNote(after))),beforeScopeIncomplete:!!(qa&&(hasUnquotedOptions(qa)||qa.excludedItems?.length||unquotedFurnishingNote(before)))};
}
export function revisionTimeline(project,history=[],future=[],limit=8){
 if(!project)return [];
 const old=history.filter(x=>x?.id===project.id),next=future.filter(x=>x?.id===project.id).slice().reverse();
 return [{key:'current',project,before:old.at(-1)??null,offset:0},
  ...old.slice(-limit).reverse().map((snapshot,i)=>({key:'past',project:snapshot,before:old[old.length-i-2]??null,offset:i+1})),
  ...next.slice(0,limit).map((snapshot,i)=>({key:'future',project:snapshot,before:i?next[i-1]:project,offset:i+1}))];
}
const tr=(lang,en,ar)=>lang==='ar'?ar:en;
const num=(v,lang)=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{maximumFractionDigits:2}).format(v);
const money=(v,lang)=>new Intl.NumberFormat(lang==='ar'?'ar-JO':'en-JO',{style:'currency',currency:'JOD',minimumFractionDigits:2,maximumFractionDigits:2}).format(v);
const labels={claddingSlatCount:['Fluted cladding slat count','عدد شرائح الكسوة المخددة'],plinthHeightMm:['Recessed plinth height','ارتفاع القاعدة الغاطسة'],backThicknessMm:['Back board thickness','سماكة لوح الظهر'],partitionCenterMm:['Vertical divider center from cabinet left','مركز الفاصل العمودي من يسار الخزانة'],railHeightMm:['Clothes rail centre from cabinet base','ارتفاع مركز قضيب التعليق من قاعدة الخزانة'],drawerOpeningHeightsMm:['Drawer openings bottom to top','ارتفاعات فتحات الأدراج من الأسفل إلى الأعلى'],shelfThicknessMm:['Shelf board thickness','سماكة لوح الرف'],handleSystem:['Cabinet handle appearance','مظهر مقابض الخزانة'],doorHinge:['Single-door hinge side','جهة مفصل الدرفة المفردة'],roomShape:['Measured room shape','شكل الغرفة المقاس'],notchCorner:['Missing corner','الزاوية الناقصة'],notchW:['Missing corner width','عرض الجزء الناقص'],notchD:['Missing corner depth','عمق الجزء الناقص'],shelfHeightsMm:['Shelf undersides above cabinet floor','ارتفاع أسفل الأرفف عن أرضية الخزانة'],w:['Width','العرض'],d:['Depth','العمق'],h:['Height','الارتفاع'],x:['X from west wall','X من الجدار الغربي'],z:['Z from north wall','Z من الجدار الشمالي'],y:['Height above floor','الارتفاع عن الأرض'],rotation:['Rotation','الدوران'],finish:['Finish','التشطيب'],type:['Furniture type','نوع الأثاث'],front:['Front','الدرفة'],shelves:['Shelves','الأرفف'],drawers:['Drawers','الأدراج'],hanging:['Hanging','التعليق'],panelMm:['Panel thickness','سماكة اللوح'],worktopMaterial:['Worktop material','خامة سطح العمل'],worktopThickness:['Worktop thickness','سماكة سطح العمل'],lighting:['Integrated lighting','الإضاءة المدمجة'],tableProfile:['Table profile','شكل سطح الطاولة'],sectionalHand:['Chaise side','جهة امتداد الكنبة'],upholsteryProfile:['Upholstery','التنجيد'],glazingProfile:['Glazing','الزجاج'],name:['Project name','اسم المشروع'],kind:['Room type','نوع الغرفة'],wall:['Wall','الجدار'],offsetMm:['Offset','المسافة من طرف الجدار'],widthMm:['Opening width','عرض الفتحة'],heightMm:['Opening height','ارتفاع الفتحة'],sillMm:['Sill height','ارتفاع قاعدة النافذة']};
const words={'notch-horizontal':['Inner horizontal return','جدار الرجوع الداخلي الأفقي'],'notch-vertical':['Inner vertical return','جدار الرجوع الداخلي العمودي'],'push-to-open':['Handleless · push-to-open concept','بدون مقابض · تصور الفتح بالضغط'],notched:['L-shaped','على شكل L'],rectangle:['Rectangle','مستطيل'],'north-west':['North-west / top left','شمال غرب / أعلى اليسار'],'north-east':['North-east / top right','شمال شرق / أعلى اليمين'],'south-west':['South-west / bottom left','جنوب غرب / أسفل اليسار'],'south-east':['South-east / bottom right','جنوب شرق / أسفل اليمين'],walnut:['Warm walnut','جوز دافئ'],oak:['Natural oak','سنديان طبيعي'],white:['Ivory','عاجي'],sage:['Sage','أخضر هادئ'],charcoal:['Charcoal','فحمي'],sand:['Sand','رملي'],hinged:['Hinged','مفصلية'],open:['Open','مفتوحة'],glass:['Glass','زجاج'],sliding:['Sliding','سحّابة'],'sliding-mirror':['Mirror sliding','مرايا سحّابة'],none:['None','بدون'],short:['Short','قصير'],long:['Long','طويل'],quartz:['Quartz','كوارتز'],laminate:['Laminate','لامينيت'],granite:['Granite','جرانيت'],'vertical-led':['Vertical LED','إضاءة LED عمودية'],rectangular:['Rectangular','مستطيل'],rounded:['Rounded corners','زوايا مستديرة'],left:['Left','يسار'],right:['Right','يمين'],standard:['Standard','قياسي'],'linen-ivory':['Ivory linen-look','مظهر كتان عاجي'],'boucle-taupe':['Taupe bouclé-look','مظهر بوكليه رمادي بني'],'linen-charcoal':['Charcoal linen-look','مظهر كتان فحمي'],'bronze-smoked':['Bronze smoked','برونزي مدخّن'],'soft-frosted':['Soft frosted','مصنفر ناعم'],north:['North','شمال'],south:['South','جنوب'],east:['East','شرق'],west:['West','غرب'],water:['Water point','نقطة مياه'],drain:['Drain point','نقطة تصريف'],electrical:['Electrical point','نقطة كهرباء'],ventilation:['Ventilation point','نقطة تهوية'],door:['Door','باب'],window:['Window','نافذة'],kitchen:['Kitchen','مطبخ'],wardrobe:['Wardrobe','خزانة ملابس'],bedroom:['Bedroom','غرفة نوم'],living:['Living room','غرفة معيشة'],dining:['Dining room','غرفة سفرة'],office:['Home office','مكتب منزلي'],dressing:['Dressing room','غرفة ملابس'],entryway:['Entryway','مدخل'],laundry:['Laundry room','غرفة غسيل'],custom:['Custom room','غرفة مخصصة'],full:['Full room','غرفة متكاملة']};
const mmKeys=new Set(['plinthHeightMm','backThicknessMm','partitionCenterMm','railHeightMm','shelfThicknessMm','notchW','notchD','w','d','h','x','z','y','panelMm','worktopThickness','offsetMm','widthMm','heightMm','sillMm']);
function valueLabel(key,value,lang){
 if(['shelfHeightsMm','drawerOpeningHeightsMm'].includes(key)&&Array.isArray(value))return value.length?value.map(v=>num(v,lang)).join(' / ')+tr(lang,' mm',' مم'):tr(lang,'None','بدون');
 if(value==null)return tr(lang,'Not applicable','غير منطبق');
 if(Number.isFinite(value))return num(value,lang)+(mmKeys.has(key)?tr(lang,' mm',' مم'):key==='rotation'?'°':'');
 if(key==='name')return String(value);
 if(key==='type'&&catalogue.has(value)){const c=catalogue.get(value);return tr(lang,c.label,c.labelAr);}
 if(Object.hasOwn(words,value))return tr(lang,...words[value]);
 return tr(lang,'Recorded value','قيمة مسجلة');
}
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const countDiff=r=>r.added.length+r.removed.length+r.modified.length;
function itemName(p,project,lang){
 if(!p)return tr(lang,'Furniture','أثاث');const type=catalogue.get(p.type),name=type?tr(lang,type.label,type.labelAr):tr(lang,'Furniture','أثاث'),sameType=project.pieces.filter(x=>x.type===p.type),index=sameType.findIndex(x=>x.id===p.id);return name+(sameType.length>1&&index>=0?' '+num(index+1,lang):'');
}
const dims=(p,lang)=>[p.w,p.d,p.h].map(v=>num(v,lang)).join(' × ')+tr(lang,' mm',' مم');
function renderField(row,lang,kind){
 const li=el('li','revision-field'),utilityLabel=kind==='utilities'?{type:['Utility marker type','نوع علامة الخدمات'],heightMm:['Height above floor','الارتفاع عن الأرض'],offsetMm:['Offset along wall','المسافة على امتداد الجدار']}[row.key]:null,keyLabel=utilityLabel?tr(lang,...utilityLabel):labels[row.key]?tr(lang,...labels[row.key]):tr(lang,'Recorded property','خاصية مسجلة');
 li.append(el('strong','',keyLabel),el('span','',valueLabel(row.key,row.before,lang)+tr(lang,' → ',' ← ')+valueLabel(row.key,row.after,lang)));li.dataset.field=row.key;return li;
}
function architectureName(p,kind,project,lang){
 const list=project.room[kind]??[],index=list.findIndex(x=>x.id===p.id);
 return (kind==='columns'?tr(lang,'Fixed column','عمود ثابت'):valueLabel('type',p.type,lang))+(index>=0?' '+num(index+1,lang):'');
}
function architectureDescription(p,kind,lang){
 if(kind==='utilities')return valueLabel('wall',p.wall,lang)+tr(lang,' · offset ',' · إزاحة ')+num(p.offsetMm,lang)+tr(lang,' mm · height above floor ',' مم · الارتفاع عن الأرض ')+num(p.heightMm,lang)+tr(lang,' mm',' مم');
 return kind==='columns'?num(p.w,lang)+' × '+num(p.d,lang)+tr(lang,' mm · X ',' مم · X ')+num(p.x,lang)+' · Z '+num(p.z,lang):valueLabel('wall',p.wall,lang)+' · '+num(p.widthMm,lang)+' × '+num(p.heightMm,lang)+tr(lang,' mm · offset ',' مم · إزاحة ')+num(p.offsetMm,lang);
}
function detailsFor(card,delta,lang){
 const host=el('div','revision-card-details'),before=card.before,after=card.project;
 const plan=projectPlanMini(after,lang);plan.removeAttribute('id');plan.classList.add('revision-plan');plan.setAttribute('aria-label',tr(lang,'Scaled plan of this revision snapshot','مخطط بمقياس نسبي لهذه المراجعة'));plan.setAttribute('data-revision-plan',card.key+'-'+card.offset);
 const planNote=el('p','revision-note',tr(lang,'Actual snapshot plan · measurements only, not a construction drawing.','مخطط المراجعة الفعلية · قياسات فقط، ليس مخطط تنفيذ.'));
 const groups=el('div','revision-change-groups');
 function group(title,entries){if(!entries.length)return;const box=el('section','revision-change-group');box.append(el('h4','',title),...entries);groups.append(box);}
 function items(rows,kind,category){
  const list=el('ul','revision-items');
  for(const row of rows){const p=row.after??row.before,from=row.before?before:after,to=row.after?after:before,li=el('li','revision-item');li.dataset.revisionChange=category;li.dataset.component=p.id;
   const name=kind==='pieces'?itemName(p,to,lang):architectureName(p,kind,to,lang),d=kind==='pieces'?dims(p,lang):architectureDescription(p,kind,lang);
   li.append(el('strong','',name),el('span','revision-item-description',d));
   if(row.changes?.length){const details=el('ul','revision-fields');details.append(...row.changes.map(c=>renderField(c,lang,kind)));li.append(details);}
   else if(row.changes&&row.changes.length===0)li.append(el('span','revision-item-description',tr(lang,'Stored record updated; effective modeled values unchanged.','تم تحديث السجل؛ القيم الفعلية للنموذج دون تغيير.')));
   list.append(li);
  }
  return list;
 }
 for(const [key,label]of [['pieces',['Furniture','الأثاث']],['openings',['Measured openings','الفتحات المقاسة']],['columns',['Fixed columns','الأعمدة الثابتة']],['utilities',['Measured utility markers','علامات الخدمات المقاسة']]]){
  const data=delta[key];for(const [type,text]of [['added',['Added','أضيف']],['removed',['Removed','حُذف']],['modified',['Changed','تغيّر']]])if(data[type].length)group(tr(lang,...label)+' · '+tr(lang,...text),[items(data[type],key,type)]);
 }
 const fields=[...delta.room,...delta.name];
 if(fields.length){const l=el('ul','revision-fields');l.append(...fields.map(c=>renderField(c,lang)));group(tr(lang,'Room or project details','تفاصيل الغرفة أو المشروع'),[l]);}
 if(!groups.children.length)groups.append(el('p','revision-note',delta.hasBaseline?tr(lang,'No effective recorded differences from the preceding retained snapshot.','لا توجد فروق فعلية مسجلة عن المراجعة السابقة المتاحة.'):tr(lang,'No earlier retained snapshot to compare.','لا توجد مراجعة أقدم متاحة للمقارنة.')));
 host.append(groups,plan,planNote);if(before?.room.utilities?.length||after.room.utilities?.length)host.append(el('p','revision-note',tr(lang,'Utility markers record measured locations and heights only. They do not confirm working services, wiring, connections, capacity or installation costs.','تسجل علامات الخدمات المواقع والارتفاعات المقاسة فقط. ولا تؤكد عمل الخدمات أو التمديدات أو التوصيلات أو السعة أو تكاليف التركيب.')));return host;
}
export function mountRevisionHistory(){
 const root=el('section','revision-history');root.id='revision-history';
 let last=null;const expanded=new WeakSet(),prices=new WeakMap(),quote=p=>{if(!p)return null;if(!prices.has(p)){try{prices.set(p,estimate(p));}catch{prices.set(p,null);}}return prices.get(p)};
 root.update=({project,history=[],future=[],lang='en'}={})=>{
  const refs=[project,lang,...history,null,...future];if(last&&last.length===refs.length&&last.every((x,i)=>x===refs[i]))return;last=refs;
  root.dir=lang==='ar'?'rtl':'ltr';root.replaceChildren();if(!project)return;
  const note=el('p','revision-note',tr(lang,'Snapshot comparisons use the current demonstration pricing rules. Deltas cover priced items only; supplier, appliance and site exclusions still apply. Undo/Redo are the only actions that change the design.','تستخدم مقارنة المراجعات قواعد التسعير الإرشادي الحالية. فروق الأسعار للعناصر المسعّرة فقط؛ تبقى استثناءات المورد والأجهزة والموقع. التراجع والإعادة فقط يغيّران التصميم.'));
  root.append(el('p','revision-history-count',num(history.length,lang)+tr(lang,' undo · ',' تراجع · ')+num(future.length,lang)+tr(lang,' redo',' إعادة')),note);
  const list=el('div','revision-timeline');root.append(list);
  for(const card of revisionTimeline(project,history,future)){
   const delta=revisionDifference(card.before,card.project,{quoteBefore:quote(card.before),quoteAfter:quote(card.project)}),entry=el('article','revision-card');entry.dataset.revisionKind=card.key;entry.dataset.revisionOffset=String(card.offset);entry.dataset.priceDelta=delta.delta==null?'':String(delta.delta);entry.dataset.pricedTotal=delta.afterTotal==null?'':String(delta.afterTotal);entry.dataset.added=String(delta.pieces.added.length);entry.dataset.removed=String(delta.pieces.removed.length);entry.dataset.modified=String(delta.pieces.modified.length);
   const heading=el('div','revision-card-title'),title=card.key==='current'?tr(lang,'Current revision','المراجعة الحالية'):card.key==='past'?tr(lang,'Previous revision ','مراجعة سابقة ')+num(card.offset,lang):tr(lang,'Redo revision ','مراجعة إعادة ')+num(card.offset,lang);
   heading.append(el('strong','',title),el('span','',num(card.project.pieces.length,lang)+tr(lang,card.project.pieces.length===1?' piece':' pieces',' قطعة')));entry.append(heading);
   const changes=el('p','revision-summary');
   if(delta.hasBaseline){const rows=[];for(const [k,v,en,ar]of [['added',delta.pieces.added.length,'added','مضافة'],['removed',delta.pieces.removed.length,'removed','محذوفة'],['modified',delta.pieces.modified.length,'changed','معدّلة']])if(v)rows.push(num(v,lang)+' '+tr(lang,en,ar));const site=countDiff(delta.openings)+countDiff(delta.columns)+countDiff(delta.utilities)+delta.room.length;if(site)rows.push(num(site,lang)+tr(lang,' room changes',' تغييرات في الغرفة'));if(delta.name.length)rows.push(tr(lang,'Project details changed','تغيّرت تفاصيل المشروع'));changes.textContent=rows.join(' · ')||tr(lang,'No effective recorded changes','لا تغييرات فعلية مسجلة');}
   else changes.textContent=tr(lang,'Earliest available snapshot · no comparison baseline','أقدم مراجعة متاحة · لا توجد مراجعة للمقارنة');
   entry.append(changes);
   const price=el('div','revision-price');price.append(el('strong','',delta.afterTotal==null?tr(lang,'Price unavailable','السعر غير متاح'):money(delta.afterTotal,lang)),el('small','',tr(lang,'Priced subtotal','المجموع المسعّر')));
   if(delta.delta!=null){const d=el('span','revision-delta',(delta.delta>0?'+':delta.delta<0?'−':'')+money(Math.abs(delta.delta),lang)+tr(lang,' vs prior',' عن السابقة'));d.dataset.direction=delta.delta>0?'up':delta.delta<0?'down':'same';d.setAttribute('aria-label',tr(lang,'Priced subtotal change from preceding snapshot: ','فرق المجموع المسعّر عن المراجعة السابقة: ')+(delta.delta>0?'+':delta.delta<0?'−':'')+money(Math.abs(delta.delta),lang));price.append(d);}
   entry.append(price);if(delta.pricedScopeIncomplete||delta.beforeScopeIncomplete)entry.append(el('p','revision-note',tr(lang,'Unquoted or excluded items in this comparison.','عناصر غير مسعّرة أو مستثناة في هذه المقارنة.')));
   const details=el('details','revision-details'),summary=el('summary','',tr(lang,'View snapshot & exact changes','اعرض المراجعة والتغييرات الدقيقة'));details.append(summary);
   if(expanded.has(card.project)){details.open=true;details.append(detailsFor(card,delta,lang));}
   details.addEventListener('toggle',()=>{if(details.open){expanded.add(card.project);if(details.children.length===1)details.append(detailsFor(card,delta,lang));}else expanded.delete(card.project);});entry.append(details);list.append(entry);
  }
  if(history.length>8||future.length>8)root.append(el('p','revision-note',tr(lang,'Showing the nearest 8 revisions in each direction. All retained revisions remain accessible through Undo/Redo.','تُعرض أقرب ٨ مراجعات في كل اتجاه. تبقى جميع المراجعات المحفوظة متاحة بالتراجع والإعادة.')));
 };
 return root;
}
