// Catalogue illustrations are schematic type icons, not marketing photographs or
// room previews. A component's editable model is still placed by the canonical app.
import {COLLECTION_CATALOGUE} from './collection-catalogue.mjs';
const NS='http://www.w3.org/2000/svg',canonicalPrices=new Map(COLLECTION_CATALOGUE.map(c=>[c.type,c]));
const descriptions={
 'platform-bed':['Upholstered platform with mattress envelope, no integrated headboard','منصة منجدة مع حيز للمرتبة دون رأسية مدمجة'],
 'room-divider':['Two open bays, fixed central divider, adjustable shelf levels; no back or doors','قسمان مفتوحان وفاصل مركزي ثابت ومستويات رفوف قابلة للتعديل؛ دون ظهر أو درف'],
 'blind-corner-base':['Left fixed front and right hinged access bay; no pull-out hardware','واجهة ثابتة يساراً وفتحة وصول بدرفة مفصلية يميناً؛ دون آلية سحب'],
 'shoe-storage':['Shallow shoe cabinet with editable level shelves','خزانة أحذية بعمق صغير وأرفف أفقية قابلة للتعديل'],
 'dressing-island':['Floor-standing dressing storage island with editable drawers','جزيرة تخزين لغرفة الملابس قائمة على الأرض بأدراج قابلة للتعديل'],
 'floating-media':['Wall-mounted media storage; measured rear contact and elevation','تخزين تلفاز معلّق؛ تماس مع الجدار المقاس وارتفاع محدد'],
 'wall-cladding':['Fluted decorative wall panel, measured rear contact required','كسوة جدارية مخددة تتطلب تماساً مع الجدار المقاس'],
 base:['Lower storage with worktop','تخزين سفلي مع سطح عمل'],drawer:['Drawer storage with worktop','تخزين أدراج مع سطح عمل'],sink:['Sink cabinet envelope','حيز خزانة الحوض'],wall:['Elevated wall storage','تخزين علوي'],tall:['Full-height pantry storage','تخزين مونة كامل الارتفاع'],island:['Freestanding kitchen work surface','جزيرة وسطح عمل مستقل'],
 wardrobe:['Configurable hanging and shelves','تعليق ورفوف قابلة للتعديل'],shelving:['Open shelving display','عرض رفوف مفتوحة'],desk:['Workstation with storage','مكتب مع تخزين'],sideboard:['Dining storage and serving surface','تخزين سفرة وسطح تقديم'],tv:['Media storage; screen excluded','تخزين تلفاز؛ الشاشة مستثناة'],bedside:['Compact bedside storage','تخزين جانبي للسرير'],bed:['Bed platform and headboard concept','تصور سرير ولوح رأس'],
 sofa:['Three-seat seating','جلسة ثلاثية'],chair:['Dining or desk seating','مقعد سفرة أو مكتب'],'dining-table':['Table for dining compositions','طاولة ضمن توزيع السفرة'],'coffee-table':['Low lounge surface','طاولة منخفضة للجلوس'],'lounge-chair':['Individual lounge seating','مقعد استرخاء فردي'],sectional:['L-shaped lounge seating','جلسة زاوية'],dresser:['Bedroom drawer storage','أدراج تخزين غرفة النوم'],vanity:['Dressing surface with mirror and conceptual drawers','تسريحة مع مرآة وأدراج تصورية'],console:['Entrance console with conceptual drawer storage','كونسول مدخل بتخزين أدراج تصوري'],bench:['Upholstered entrance seating','مقعد مدخل مبطن'],display:['Glazed display storage','تخزين عرض زجاجي'],'media-wall':['Tall media wall storage; screen excluded','تخزين حائط تلفاز؛ الشاشة مستثناة'],'side-table':['Small accent surface','طاولة جانبية صغيرة'],fridge:['Appliance allowance only','حيز جهاز فقط'],'oven-tower':['Cabinet envelope; appliance excluded','حيز خزانة؛ الجهاز مستثنى'],'hob-base':['Cooking-zone cabinet; cooktop supply excluded','خزانة منطقة الطبخ؛ توريد الموقد مستثنى'],'dishwasher':['Dishwasher allowance with worktop; appliance excluded','حيز جلاية مع سطح العمل؛ الجهاز مستثنى'],'washer-space':['Editable washer space allowance; supply and installation excluded','حيز غسالة قابل للتعديل؛ التوريد والتركيب مستثنيان'],'dryer-space':['Editable dryer space allowance; supply and installation excluded','حيز نشافة قابل للتعديل؛ التوريد والتركيب مستثنيان']
};
export function catalogMatches(c,category='all'){
 if(category==='all'||!category)return true;
 if(['living','office'].includes(category)&&c.type==='room-divider')return true;
 if(category==='dressing')return ['wardrobe','dressing-island','vanity','dresser','shelving','bench','shoe-storage'].includes(c.type);
 if(category==='laundry')return ['washer-space','dryer-space','sink','base','drawer','tall','wall','shelving'].includes(c.type);
 if(category==='wall-finishes')return c.type==='wall-cladding';
 if(category==='storage'&&c.type==='wall-cladding')return false;
 if(category==='storage')return ['wardrobe','furniture'].includes(c.category)||['tall','dresser','sideboard','display','media-wall','shoe-storage'].includes(c.type);
 return c.category===category;
}
// Limits deliberately concern default unrotated catalogue references only.
// No claim of placement feasibility or silently substituted custom dimensions.
export function parseCatalogSizeLimits(values={}){
 const limits={},invalid=[];for(const key of ['w','d','h']){
  const raw=values[key];if(raw==null||String(raw).trim()==='')continue;
  const n=Number(raw);if(!Number.isInteger(n)||n<1||n>20000){invalid.push(key);continue;}limits[key]=n;
 }return {limits,invalid};
}
export function catalogSizeMatches(c,limits={}){
 const reference=canonicalPrices.get(c.type);if(!reference)return false;
 return ['w','d','h'].every(k=>limits[k]==null||reference[k]<=limits[k]);
}
const shape=(tag,attrs)=>{const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,String(v));return e};
function iconFor(c){
 const s=shape('svg',{viewBox:'0 0 96 74',class:'catalog-figure',role:'presentation','aria-hidden':'true'});
 const rect=(x,y,w,h,fill='#ab8a68',rx=1)=>s.append(shape('rect',{x,y,width:w,height:h,rx,fill,stroke:'#645142','stroke-width':1.2}));
 const line=(x1,y1,x2,y2,color='#655143')=>s.append(shape('line',{x1,y1,x2,y2,stroke:color,'stroke-width':1.5,'stroke-linecap':'round'}));
 const poly=(points,fill='#bc9b79')=>s.append(shape('polygon',{points,fill,stroke:'#645142','stroke-width':1.2}));
 const ellipse=(cx,cy,rx,ry,fill)=>s.append(shape('ellipse',{cx,cy,rx,ry,fill}));
 const t=c.type;
 ellipse(50,62,34,5,'#bdb19e');
 if(t==='sofa'||t==='sectional'||t==='lounge-chair'||t==='chair'||t==='bench'){
  const wide=t==='sofa'||t==='sectional'||t==='bench',x=wide?11:28,w=wide?73:40;
  if(t!=='bench')rect(x+7,22,w-14,25,'#b7a38b',5);
  rect(x,42,w,15,'#b9a58c',4);
  if(t==='sofa'||t==='sectional'||t==='lounge-chair'){rect(x,36,11,20,'#d0bea5',4);rect(x+w-11,36,11,20,'#d0bea5',4)}
  if(t==='sectional'){rect(x+4,48,27,17,'#d0bea5',4);line(x+31,48,x+31,64)}
  if(wide&&t!=='bench'){line(x+w/3,43,x+w/3,55);line(x+w*2/3,43,x+w*2/3,55)}
  line(x+6,57,x+6,63);line(x+w-6,57,x+w-6,63);
 }else if(t.includes('table')||t==='console'||t==='desk'||t==='vanity'){
  const low=t==='coffee-table',small=t==='side-table',x=small?31:14,w=small?33:69,y=low?42:28;
  poly(`${x},${y} ${x+11},${y-9} ${x+w},${y-9} ${x+w-5},${y}`,'#d1b58e');rect(x,y,w-5,5,'#906b4d');
  line(x+5,y+5,x+5,62);line(x+w-11,y+5,x+w-11,62);
  if(t==='desk'||t==='vanity'||t==='console'){rect(x+7,y+5,22,t==='console'?10:26,'#b8946c');line(x+9,y+14,x+26,y+14)}
  if(t==='vanity'){rect(43,5,25,19,'#dce0d9',4)}
 }else if(t==='platform-bed'){poly('13,42 25,31 81,31 86,51 16,51','#b6a28d');rect(16,51,70,11,'#92775f');poly('19,38 29,28 78,28 82,44 21,44','#e9e1d4');line(21,44,82,44,'#b8ada0');line(21,62,21,65);line(81,62,81,65);
 }else if(t==='bed'){
  rect(17,12,61,38,'#b5a38d',3);poly('17,35 27,28 79,28 84,54 20,54','#e9e1d4');rect(20,51,64,10,'#92775f');rect(26,33,21,10,'#fcf8ef',2);rect(49,33,22,10,'#fcf8ef',2)
 }else if(t==='room-divider'){rect(12,8,72,55,'#cbb091');rect(16,12,64,47,'#f8f4ec');rect(46,12,4,47,'#ab8a68');for(let j=1;j<=3;j++)line(16,12+j*11.75,80,12+j*11.75);
 }else if(t==='blind-corner-base'){rect(11,23,74,39,'#b99670');poly('11,23 20,14 92,14 85,23','#e7dece');line(50,23,50,62);line(56,36,56,47);line(15,29,46,29,'#987c5f');
 }else if(t==='shoe-storage'){rect(20,9,57,54,'#b99670');rect(24,13,49,46,'#f2e4cd');for(let j=1;j<=4;j++)line(24,13+9*j,73,13+9*j);
 }else if(t==='dressing-island'){rect(15,19,66,42,'#ba9470');poly('15,19 24,10 88,10 81,19','#d6bb95');for(let j=1;j<=2;j++)line(15,19+14*j,81,19+14*j);for(let j=0;j<3;j++)line(39,26+14*j,57,26+14*j);
 }else if(t==='floating-media'){rect(14,22,68,23,'#b99670');line(14,45,82,45);line(16,55,80,55,'#9a8d7b');line(36,23,36,43);line(60,23,60,43);
 }else if(t==='wall-cladding'){rect(22,7,50,56,'#b99670');for(let i=0;i<8;i++)line(25+i*6,8,25+i*6,62,'#76563c');
 }else if(t==='washer-space'||t==='dryer-space'){
  rect(25,9,47,53,'#d3d0c8',2);rect(28,13,41,8,'#ece7dc');line(31,17,44,17,'#776b5d');ellipse(59,17,3,3,'#756e62');ellipse(48,39,15,15,'#858981');ellipse(48,39,11,11,t==='washer-space'?'#64777b':'#77766c');
 }else if(t==='dishwasher'){
  rect(22,23,52,39,'#c6c7c2',1);rect(19,20,59,5,'#eeeae2');rect(25,27,46,9,'#777973');line(33,32,62,32,'#e3ded7');rect(28,42,40,18,'#b4b2a8');
 }else if(t==='fridge'){
  const cage=shape('rect',{x:27,y:8,width:42,height:55,rx:2,fill:'#d2d0ca',stroke:'#857766','stroke-width':1.5,'stroke-dasharray':'4 3'});s.append(cage);line(28,28,68,28);line(32,34,32,45);line(32,14,32,23)
 }else{
  const tall=['tall','wardrobe','shelving','display','oven-tower','media-wall'].includes(t),low=['tv','sideboard'].includes(t),x=tall?22:12,y=tall?8:low?35:27,w=tall?49:71,h=62-y;
  rect(x,y,w,h,'#b99670');poly(`${x+w},${y} ${x+w+8},${y-5} ${x+w+8},57 ${x+w},62`,'#876349');poly(`${x},${y} ${x+8},${y-5} ${x+w+8},${y-5} ${x+w},${y}`,'#ceb08a');
  if(t==='shelving'||t==='display'){rect(x+4,y+4,w-8,h-8,t==='display'?'#b5c1b9':'#ede4d6');for(let j=1;j<=3;j++)line(x+4,y+h*j/4,x+w-4,y+h*j/4)}
  else if(t==='drawer'||t==='dresser'||t==='bedside'){for(let j=1;j<=2;j++)line(x,y+h*j/3,x+w,y+h*j/3);for(let j=0;j<3;j++)line(x+w/2-7,y+h*(j+.5)/3,x+w/2+7,y+h*(j+.5)/3)}
  else if(t==='oven-tower'){rect(x+8,y+19,w-16,18,'#777973');line(x+11,y+23,x+w-11,y+23)}
  else if(t==='media-wall'){rect(x+4,y+5,w-8,24,'#e3d8c8');line(x,y+35,x+w,y+35)}
  else{line(x+w/2,y,x+w/2,62);line(x+w/2-6,y+10,x+w/2-6,y+18);line(x+w/2+6,y+10,x+w/2+6,y+18)}
  if(['base','drawer','sink','island','hob-base'].includes(t)){poly(`${x-3},${y-2} ${x+8},${y-9} ${x+w+11},${y-9} ${x+w+3},${y-2}`,'#ece4d8');line(x-3,y-2,x+w+3,y-2,'#9d9587');if(t==='sink')ellipse(x+w/2,y-5,13,3,'#8a9898');if(t==='hob-base'){rect(x+w*.35,y-8,w*.34,7,'#373a38',1);ellipse(x+w*.45,y-4,3,2,'#777973');ellipse(x+w*.59,y-4,3,2,'#777973')}}
 }
 return s;
}
// Exact provisional reference for the same default oak model the studio
// places. No raw rate, invented supplier quote, or numeric price for excluded supply.
export function catalogPriceReference(type,lang='en'){
 const ar=lang==='ar',tr=(en,arabic)=>ar?arabic:en,e=canonicalPrices.get(type);
 if(!e||!Number.isFinite(e.amount))return {text:tr('Estimate unavailable','التقدير غير متاح'),scope:'',amount:null,priceStatus:'unavailable',defaultFinish:null};
 if(e.priceStatus==='excluded')return {text:['wall-cladding','floating-media','dressing-island','shoe-storage','blind-corner-base','room-divider','platform-bed'].includes(type)?tr('Supply and installation unquoted','التوريد والتركيب غير مسعّرين'):tr('Supply excluded','توريد الجهاز مستثنى'),scope:tr(e.scopeNote,e.scopeNoteAr),amount:null,priceStatus:e.priceStatus,defaultFinish:e.defaultFinish};
 const text=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{style:'currency',currency:'JOD',minimumFractionDigits:2,maximumFractionDigits:2}).format(e.amount);
 const label=tr('Default oak · provisional estimate','سنديان طبيعي افتراضي · تقدير مبدئي');
 return {text,scope:label+(e.incomplete?' · '+tr(e.scopeNote,e.scopeNoteAr):''),amount:e.amount,priceStatus:e.priceStatus,defaultFinish:e.defaultFinish};
}
export function catalogCardContent(c,lang='en'){
 const ar=lang==='ar',tr=(en,arabic)=>ar?arabic:en,wrap=document.createDocumentFragment(),thumb=document.createElement('span'),meta=document.createElement('span');
 thumb.className='catalog-thumbnail catalog-schematic';thumb.setAttribute('aria-hidden','true');thumb.append(iconFor(c));meta.className='catalog-meta';
 const title=document.createElement('strong');title.textContent=ar?(c.labelAr||c.label):c.label;
 const desc=document.createElement('span');desc.className='catalog-description';const d=descriptions[c.type];desc.textContent=d?tr(...d):tr('Editable component','قطعة قابلة للتعديل');
 const dims=document.createElement('small');dims.className='catalog-dims';dims.dir='ltr';dims.textContent=[c.w,c.d,c.h].join(' × ')+' mm';
 const reference=catalogPriceReference(c.type,lang),price=document.createElement('span');price.className='catalog-base-price';price.textContent=reference.text;
 price.dataset.amount=reference.amount==null?'':String(reference.amount);price.dataset.priceStatus=reference.priceStatus;price.dataset.defaultFinish=reference.defaultFinish??'';
 meta.append(title,desc,dims,price);
 if(reference.scope){const scope=document.createElement('span');scope.className='catalog-description catalog-price-scope';scope.textContent=reference.scope;meta.append(scope);}
 wrap.append(thumb,meta);return wrap;
}
