// Actual single-component catalogue references, built only from the canonical
// editable model. Not inventory, a supplier quote, or a production template.
import {CATALOG,newProject,applyEdit,estimate,bom,hasUnquotedOptions} from './model.mjs';

const DEFAULT_FINISH='oak';
const categories=Object.freeze({
 kitchen:['Kitchen','مطبخ'],wardrobe:['Wardrobe','خزانة ملابس'],
 furniture:['Storage furniture','أثاث تخزين'],office:['Office','مكتب'],laundry:['Laundry','غرفة غسيل'],
 dining:['Dining','سفرة'],living:['Living','معيشة'],
 bedroom:['Bedroom','غرفة نوم'],entryway:['Entryway','مدخل']
});
const scopes=Object.freeze({
 'platform-bed':['Headboardless upholstered platform; base, mattress, bedding, load/support and installation unquoted. Mattress envelope is dimensional only, not a supplied mattress or bedding SKU.','منصة سرير منجدة بدون رأسية؛ القاعدة والمرتبة والمفروشات والتحمل والدعم والتركيب غير مسعّرة. حيز المرتبة يوضح الأبعاد فقط وليس مرتبة أو مفروشات مورّدة.'],
 'room-divider':['Freestanding open room divider supply, boards, stability, anchoring and installation unquoted. Two open bays, fixed center divider and editable shelf levels; no doors or back.','توريد فاصل الغرفة المفتوح وألواحه وثباته وتثبيته وتركيبه غير مسعّرة. قسمان مفتوحان وفاصل مركزي ثابت ومستويات رفوف قابلة للتعديل؛ دون درف أو ظهر.'],
 'blind-corner-base':['Blind-corner base cabinet supply, worktop, fitting and installation unquoted; left fixed front and right hinged access bay only. No pull-out or corner mechanism.','توريد خزانة الزاوية السفلية وسطح العمل والتثبيت والتركيب غير مسعّرة؛ واجهة ثابتة يساراً ودرفة مفصلية لفتحة الوصول يميناً فقط. لا آلية سحب أو زاوية.'],
 'shoe-storage':['Shoe storage cabinet supply and installation unquoted; editable level shelves only, no tilt-out shoe mechanism.','توريد خزانة الأحذية وتركيبها غير مسعّرين؛ أرفف أفقية قابلة للتعديل فقط، دون آلية أحذية مائلة.'],
 'dressing-island':['Dressing island cabinet supply and installation unquoted; editable cabinet storage only, no fitted jewellery accessories.','توريد جزيرة غرفة الملابس وتركيبها غير مسعّرين؛ تخزين الخزانة قابل للتعديل فقط دون إكسسوارات مجوهرات مركّبة.'],
 'floating-media':['Floating media cabinet supply, mounting and installation unquoted; screen supply excluded. Actual measured wall contact required.','توريد خزانة التلفاز المعلقة وتثبيتها وتركيبها غير مسعّر؛ توريد الشاشة مستثنى. يلزم تماسها مع الجدار المقاس الفعلي.'],
 'wall-cladding':['Fluted wall cladding supply and installation are unquoted; existing measured wall contact required.','توريد الكسوة الجدارية المخددة وتركيبها غير مسعّرين؛ يلزم اتصالها بالجدار المقاس الحالي.'],
 'washer-space':['Washer allowance only; appliance supply and installation excluded.','حيز الغسالة فقط؛ توريد الجهاز وتركيبه غير مشمولين.'],'dryer-space':['Dryer allowance only; appliance supply and installation excluded.','حيز النشافة فقط؛ توريد الجهاز وتركيبه غير مشمولين.'],
 fridge:['Appliance supply excluded; allowance only.','توريد الثلاجة غير مشمول؛ الحيز فقط.'],
 'oven-tower':['Cabinet reference only; oven supply excluded.','مرجع الخزانة فقط؛ توريد الفرن غير مشمول.'],
 'hob-base':['Cabinet reference only; cooktop supply excluded.','مرجع الخزانة فقط؛ توريد سطح الطبخ غير مشمول.'],
 dishwasher:['Worktop reference only; dishwasher supply excluded.','مرجع سطح العمل فقط؛ توريد غسالة الصحون غير مشمول.'],
 bed:['Bed platform reference; illustrated bedding is not separately quoted.','مرجع السرير؛ أغطية السرير التوضيحية غير مسعّرة بصورة منفصلة.'],
 tv:['Media cabinet reference; screen supply excluded.','مرجع خزانة التلفاز؛ توريد الشاشة غير مشمول.'],
 'media-wall':['Media wall storage reference; screen supply excluded.','مرجع وحدة حائط التلفاز؛ توريد الشاشة غير مشمول.']
});

function defaultConcept(c){
 const room=newProject('custom');
 const project=applyEdit(room,{op:'add',piece:{id:'collection-'+c.type,type:c.type,
  x:Math.floor((room.room.w-c.w)/2),z:['wall-cladding','floating-media'].includes(c.type)?0:Math.floor((room.room.d-c.d)/2),
  w:c.w,d:c.d,h:c.h,rotation:0,finish:DEFAULT_FINISH,...(c.type==='floating-media'?{y:250}:{})}});
 project.name=c.label;
 return {project,piece:project.pieces[0],estimate:estimate(project),bom:bom(project)};
}
const freezeDeep=x=>{
 if(x&&typeof x==='object'){for(const value of Object.values(x))freezeDeep(value);Object.freeze(x);}
 return x;
};
function entryFor(c){
 const {estimate:q}=defaultConcept(c),line=q.items[0],scope=scopes[c.type];
 const priceStatus=line.priceStatus??'provisional';
 return freezeDeep({
  id:c.type,type:c.type,label:c.label,labelAr:c.labelAr,category:c.category,
  categoryLabel:c.type==='wall-cladding'?'Wall finishes':categories[c.category][0],categoryLabelAr:c.type==='wall-cladding'?'تشطيبات الجدران':categories[c.category][1],
  w:c.w,h:c.h,d:c.d,defaultFinish:DEFAULT_FINISH,priceStatus,
  amount:line.amount,provisional:true,excludedItems:q.excludedItems,
  unquoted:hasUnquotedOptions(q),
  incomplete:!!(q.excludedItems.length||scope||hasUnquotedOptions(q)),
  scopeNote:scope?.[0]??'Provisional editable furniture reference; not an approved ELKA quotation.',
  scopeNoteAr:scope?.[1]??'مرجع مبدئي للأثاث القابل للتعديل؛ ليس عرض سعر معتمداً من إلكا.'
 });
}
export const COLLECTION_CATALOGUE=Object.freeze(CATALOG.map(entryFor));
const entries=new Map(COLLECTION_CATALOGUE.map(e=>[e.type,e]));
const catalogByType=new Map(CATALOG.map(c=>[c.type,c]));

// The detached project is fresh on every call; stable collection ID is the
// type, while projects have their own canonical identity.
export function collectionConcept(type){
 const entry=entries.get(type);
 if(!entry)throw new Error('Unknown collection component');
 return {entry,...defaultConcept(catalogByType.get(type))};
}

export function filterCollectionCatalogue({category='all',query=''}={}){
 if(typeof category!=='string'||typeof query!=='string')return [];
 const term=query.trim().toLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u0670]/g,'');
 return COLLECTION_CATALOGUE.filter(e=>{
  const matchCategory=category==='all'||!category||e.category===category||
   category==='dressing'&&['wardrobe','dressing-island','vanity','dresser','shelving','bench','shoe-storage'].includes(e.type)||
   category==='laundry'&&['washer-space','dryer-space','sink','base','drawer','tall','wall','shelving'].includes(e.type)||
   category==='wall-finishes'&&e.type==='wall-cladding'||
   ['living','office'].includes(category)&&e.type==='room-divider'||
   category==='storage'&&e.type!=='wall-cladding'&&(['wardrobe','furniture'].includes(e.category)||['tall','dresser','sideboard','display','media-wall','shoe-storage'].includes(e.type));
  if(!matchCategory)return false;
  const words=[e.label,e.labelAr,e.type,e.category,e.categoryLabel,e.categoryLabelAr].join(' ').toLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u0670]/g,'');
  return term.split(/\s+/).every(t=>words.includes(t));
 });
}
