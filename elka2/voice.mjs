/**
 * ELKA 2.0 browser voice input. Browser speech recognition may be remote;
 * this module never sends audio, transcripts or requests to any AI provider.
 * Every mic start requires an explicit adult, browser-processing opt-in.
 */
import { CATALOG, interiorFor, interiorPlan, deskConceptPlan, shelfElevationsMm, doorHingeFor, handleSystemFor, railHeightFor, shelfThicknessFor, drawerOpeningHeightsFor, partitionPlan, backThicknessFor, plinthPlan, claddingPlan, rearWallContact, shoeStoragePlan, blindCornerPlan, roomDividerPlan, platformBedPlan, worktopFor, hasUnquotedOptions, estimate as modelEstimate } from './model.mjs';
import { cabinetOperationPlan } from './cabinet-operation.mjs';
import { validateRoomColumns, validateRoomUtilities, validateRoomFeatures, featureWorldSpan } from './room-features.mjs';
import { roomNotchRect, roomFloorRectangles, validateRoomFootprint } from './room-footprint.mjs';
import { reviewProject } from './review.mjs';

const localeFor = lang => /^ar(?:[-_]|$)/i.test(String(lang || '')) ? 'ar-JO' : 'en-US';

// Device-local playback only. No synthesis request is sent by this module.
function localVoiceFor(synthesis, lang) {
  const locale = localeFor(lang), prefix = locale.split('-')[0].toLowerCase();
  try {
    const voices = (synthesis?.getVoices?.() || []).filter(v => v.localService === true && String(v.lang).toLowerCase().split(/[-_]/)[0] === prefix);
    return voices.find(v => String(v.lang).toLowerCase().replace('_', '-') === locale.toLowerCase()) || voices[0] || null;
  } catch { return null; }
}
export function localSpeechAvailable(lang = 'en') {
  const w = globalThis.window;
  return typeof w?.SpeechSynthesisUtterance === 'function' && !!localVoiceFor(w.speechSynthesis, lang);
}

// Shared names for the editable model categories; never turn a marketing scene
// or an unrecognized external kind into a claim about the current geometry.
const DESIGN_KINDS=Object.freeze({kitchen:['Kitchen','مطبخ'],full:['Kitchen and furniture','مطبخ وأثاث'],wardrobe:['Wardrobe','خزانة ملابس'],dressing:['Dressing room','غرفة ملابس'],bedroom:['Bedroom','غرفة نوم'],living:['Living room','غرفة معيشة'],dining:['Dining room','غرفة طعام'],office:['Home office','مكتب منزلي'],entryway:['Entryway','مدخل المنزل'],laundry:['Laundry room','غرفة الغسيل'],custom:['Custom room','غرفة مخصصة']});
export function designKindLabel(kind,lang='en'){
  const ar=localeFor(lang)==='ar-JO';
  return Object.hasOwn(DESIGN_KINDS,kind)?DESIGN_KINDS[kind][ar?1:0]:(ar?'تصميم':'Design');
}
const WARDROBE_FRONTS=Object.freeze({
  hinged:['Hinged wardrobe','خزانة ملابس بأبواب مفصلية'],
  open:['Open wardrobe','خزانة ملابس مفتوحة'],
  glass:['Glass-front wardrobe','خزانة ملابس بأبواب زجاجية'],
  sliding:['Sliding-door wardrobe','خزانة ملابس بأبواب سحّابة'],
  'sliding-mirror':['Mirrored sliding-door wardrobe','خزانة ملابس بأبواب سحّابة مرايا']
});
const UPHOLSTERY_LABELS=Object.freeze({
  'linen-ivory':['Ivory linen-look upholstery','تنجيد عاجي بنمط الكتان'],
  'boucle-taupe':['Taupe bouclé-look upholstery','تنجيد بوكليه رمادي مائل للبني'],
  'linen-charcoal':['Charcoal linen-look upholstery','تنجيد فحمي بنمط الكتان']
});
function upholsteryDisplayLabel(piece,lang='en'){
  if(!['sofa','sectional','lounge-chair','platform-bed'].includes(piece?.type)||!Object.hasOwn(UPHOLSTERY_LABELS,piece.upholsteryProfile))return '';
  return UPHOLSTERY_LABELS[piece.upholsteryProfile][localeFor(lang)==='ar-JO'?1:0];
}
const GLAZING_LABELS=Object.freeze({
  'bronze-smoked':['Bronze-smoked glass look','مظهر زجاج برونزي مدخّن'],
  'soft-frosted':['Soft-frosted glass look','مظهر زجاج مطفأ ناعم']
});
function glazingDisplayLabel(piece,lang='en'){
  if(!Object.hasOwn(GLAZING_LABELS,piece?.glazingProfile))return '';
  try{if(interiorFor(piece)?.front!=='glass')return '';}catch{return '';}
  return GLAZING_LABELS[piece.glazingProfile][localeFor(lang)==='ar-JO'?1:0];
}
function withGlazingLabel(label,piece,lang){
  const glazing=glazingDisplayLabel(piece,lang);
  return glazing?label+' · '+glazing:label;
}
export function pieceDisplayLabel(piece,lang='en'){
  const ar=localeFor(lang)==='ar-JO', item=CATALOG.find(x=>x.type===piece?.type);
  if(!item)return '';
  if(piece.type==='wardrobe'){
    const front=interiorFor(piece)?.front;
    if(Object.hasOwn(WARDROBE_FRONTS,front))return withGlazingLabel(WARDROBE_FRONTS[front][ar?1:0],piece,lang);
    return ar?'خزانة ملابس':'Wardrobe';
  }
  // The catalogue defaults to glass display/open shelving, but those
  // fronts are editable. Read the actual front instead of the default name.
  if(piece.type==='display'||piece.type==='shelving'){
    const front=interiorFor(piece)?.front;
    const labels=piece.type==='display'?{
      glass:['Glass display cabinet','خزانة عرض زجاجية'],
      open:['Open display cabinet','خزانة عرض مفتوحة'],
      hinged:['Hinged display cabinet','خزانة عرض بأبواب مفصلية']
    }:{
      open:['Open shelving','رفوف مفتوحة'],
      glass:['Glass-front shelving','رفوف بأبواب زجاجية'],
      hinged:['Hinged-door shelving','رفوف بأبواب مفصلية']
    };
    if(Object.hasOwn(labels,front))return withGlazingLabel(labels[front][ar?1:0],piece,lang);
    return piece.type==='display'?(ar?'خزانة عرض':'Display cabinet'):(ar?'رفوف':'Shelving');
  }
  const label=piece.type==='sectional'&&piece.sectionalHand==='right'?(ar?'كنبة زاوية (الامتداد يميناً عند مواجهة الكنبة)':'L-shaped sectional sofa (right-hand return when facing the sofa)'):(ar?item.labelAr:item.label);
  const upholstery=upholsteryDisplayLabel(piece,lang);
  return withGlazingLabel(upholstery?label+' · '+upholstery:label,piece,lang);
}
export function slidingFrontCounts(project){
  const counts={sliding:0,mirror:0};
  for(const piece of Array.isArray(project?.pieces)?project.pieces:[]){
    if(piece?.type!=='wardrobe')continue;
    const front=interiorFor(piece)?.front;
    if(front==='sliding')counts.sliding++;
    if(front==='sliding-mirror')counts.mirror++;
  }
  return counts;
}
export function unquotedSlidingFrontNote(project,lang='en'){
  const {sliding,mirror}=slidingFrontCounts(project),ar=localeFor(lang)==='ar-JO';
  if(!sliding&&!mirror)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const count=sliding+mirror;
  return ar?`تسعير ${n.format(count)} من خزائن الأبواب السحّابة يعتمد على السعر الأساسي المكافئ للخزائن المفصلية؛ لا يشمل مسارات وآليات السحب أو فرق تكلفة التشطيب والمرايا، ويلزم تسعير المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Pricing for ${n.format(count)} sliding-door wardrobe${count===1?'':'s'} uses the equivalent hinged baseline. Sliding tracks, mechanisms and mirror or finish surcharges are unquoted and require supplier and factory pricing. Full budget fit cannot be confirmed.`;
}
// Count explicit lighting in the editable model, not decoration in the render.
export function unquotedLightingNote(project,lang='en'){
  const count=(Array.isArray(project?.pieces)?project.pieces:[]).filter(p=>p?.lighting==='vertical-led').length;
  if(!count)return '';
  const ar=localeFor(lang)==='ar-JO', n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  return ar?`إضاءة LED عمودية في ${n.format(count)} من وحدات الأثاث. التقدير لا يشمل شرائط الإضاءة أو مزوّدات الطاقة أو الأسلاك أو التركيب. يلزم تسعير المورد والمصنع؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Vertical LED lighting in ${n.format(count)} furniture unit${count===1?'':'s'}. LED strips, drivers, wiring and installation are unquoted and require supplier and factory pricing. Full budget fit cannot be confirmed.`;
}
// Only explicit rounded tabletop profiles on supported editable furniture
// are counted. The rectangular baseline is not a custom machining quote.
export function unquotedTableProfileNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO';
  const count=pieces.filter(p=>['dining-table','coffee-table'].includes(p?.type)&&p.tableProfile==='rounded').length;
  if(!count)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  return ar?`عدد الطاولات ذات الزوايا المستديرة: ${n.format(count)}. التقدير يعتمد على السعر الأساسي للطاولات المستطيلة؛ تشكيل الزوايا وتشطيبها وتجميعها الخاص غير مسعّر ويحتاج إلى تسعير المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Tables with rounded tabletop corners: ${n.format(count)}. The estimate uses the rectangular tabletop baseline. Custom shaping, finish and assembly are unquoted and require supplier and factory pricing. Full budget fit cannot be confirmed.`;
}
// The right-hand return is a real model choice, not a room-cardinal
// direction or an RTL mirror. The price remains a default-left baseline.
export function unquotedSectionalHandNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO';
  const count=pieces.filter(p=>p?.type==='sectional'&&p.sectionalHand==='right').length;
  if(!count)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  return ar?`عدد كنب الزاوية ذات الامتداد إلى اليمين عند مواجهة الكنبة: ${n.format(count)}. التقدير يعتمد على السعر الأساسي للامتداد الافتراضي إلى اليسار؛ تكلفة تكوين الامتداد الأيمن وتجميعه غير مسعّرة وتحتاج إلى تسعير المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Sectional sofas with a right-hand return as viewed facing the sofa: ${n.format(count)}. The estimate uses the default left-hand configuration baseline. The right-hand configuration and assembly require separate supplier and factory pricing. Full budget fit cannot be confirmed.`;
}
// Visual upholstery choices are not verified fabric specifications or
// supplier prices. Report real chosen profiles separately from frame finish.
export function unquotedUpholsteryProfileNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO',counts=new Map();
  for(const piece of pieces){if(piece?.type==='platform-bed')continue;const label=upholsteryDisplayLabel(piece,lang);if(label)counts.set(label,(counts.get(label)||0)+1);}
  if(!counts.size)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),names=[...counts].map(([label,count])=>label+': '+n.format(count)).join(ar?'، ':', ');
  return (ar?'خيارات التنجيد البصرية: ':'Visual upholstery choices: ')+names+'. '+(ar?'التقدير يعتمد على سعر التنجيد القياسي الأساسي. تكلفة الأقمشة المختارة والتنجيد والتشطيب غير مسعّرة وتحتاج إلى مراجعة عينات ومواصفات المورد وتسعير منفصل من المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'The estimate uses the standard upholstery baseline. Selected fabric, upholstery and finishing costs are unquoted and require supplier sample/specification review and separate supplier and factory pricing. Full budget fit cannot be confirmed.');
}
// Optional glazing appearance is not a supplier-certified glass finish,
// thickness, tint or hardware specification. Standard glass price remains.
export function unquotedGlazingProfileNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO',counts=new Map();
  for(const piece of pieces){const label=glazingDisplayLabel(piece,lang);if(label)counts.set(label,(counts.get(label)||0)+1);}
  if(!counts.size)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),names=[...counts].map(([label,count])=>label+': '+n.format(count)).join(ar?'، ':', ');
  return (ar?'خيارات مظهر الزجاج: ':'Visual glazing choices: ')+names+'. '+(ar?'التقدير يعتمد على السعر الأساسي للزجاج القياسي. تكلفة الزجاج المختار وتشطيبه وملحقاته غير مسعّرة، ويلزم التحقق من عينات الزجاج وسماكته ومواصفاته وتسعيره بشكل منفصل لدى المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'The estimate uses the standard glazing baseline. Selected glass, finish and hardware costs are unquoted. Actual glass samples, thickness and supplier specifications require review and separate supplier and factory pricing. Full budget fit cannot be confirmed.');
}
// Only actual, validated custom wardrobe shelf elevations are described.
// Heights are measured from the cabinet base to the shelf underside,
// not from an invented plinth, and never include component identifiers.
export function unquotedShelfPositionNote(project,lang='en'){
  const ar=localeFor(lang)==='ar-JO', elevations=[];
  for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
    if(p?.type!=='wardrobe'||!Array.isArray(p.shelfHeightsMm)||!p.shelfHeightsMm.length)continue;
    try{const heights=shelfElevationsMm(p);if(heights?.length===p.shelfHeightsMm.length)elevations.push(heights);}catch{}
  }
  if(!elevations.length)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const list=elevations.map((heights,i)=>ar?`خزانة مخصصة ${n.format(i+1)}: ${heights.map(v=>n.format(v)+' مليمتر').join('، ')}`:`Custom wardrobe ${n.format(i+1)}: ${heights.map(v=>n.format(v)+' millimetres').join(', ')}`).join(ar?'؛ ':'; ');
  return ar?`ارتفاعات الرفوف المخصصة من قاعدة الخزانة إلى أسفل كل رف: ${list}. التقدير يعتمد على العدد الأساسي للألواح. أعمال التخريم والتثبيت ودعامات الرفوف المخصصة غير مسعّرة، ويلزم التحقق والتسعير من المصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Custom shelf elevations from the cabinet base to each shelf underside: ${list}. The estimate uses the baseline panel count. Custom drilling, attachments and shelf supports are unquoted and require factory verification and pricing. Full budget fit cannot be confirmed.`;
}
// Only the actual eligible right-hinged single door counts. Cabinet-local
// right is defined when facing the front, independent of room rotation/RTL.
export function unquotedDoorHingeNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO',counts=new Map();
  for(const p of pieces){try{if(doorHingeFor(p)!=='right')continue;const label=pieceDisplayLabel(p,lang);if(label)counts.set(label,(counts.get(label)||0)+1);}catch{}}
  if(!counts.size)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const names=[...counts].map(([name,count])=>name+': '+n.format(count)).join(ar?'، ':', ');
  return ar?`أبواب مفردة بمفصلات على اليمين عند مواجهة واجهة الخزانة: ${names}. التقدير يعتمد على السعر الأساسي للباب بمفصلات على اليسار. المفصلات والملحقات الفعلية والتخريم والتركيب الخاص غير مسعّرة وتحتاج إلى تحقق وتسعير منفصل من المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Single doors hinged on the right when facing the cabinet front: ${names}. The estimate uses the default left-hinged baseline. Actual hinge hardware, drilling and fitting are unquoted and require separate supplier and factory verification and pricing. Full budget fit cannot be confirmed.`;
}
// The handleless option is an actual visual configuration on eligible
// board fronts; never describe it as a verified mechanical push latch.
export function unquotedHandleSystemNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO',counts=new Map();
  for(const p of pieces){try{if(handleSystemFor(p)!=='push-to-open')continue;const label=pieceDisplayLabel(p,lang);if(label)counts.set(label,(counts.get(label)||0)+1);}catch{}}
  if(!counts.size)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const names=[...counts].map(([name,count])=>name+': '+n.format(count)).join(ar?'، ':', ');
  return ar?`وحدات بواجهات دون مقابض (مظهر فتح بالضغط): ${names}. هذا خيار بصري، وليس آلية فتح بالضغط معتمدة. التقدير يعتمد على السعر الأساسي للمقابض القياسية. آليات الفتح بالضغط والتخريم والتركيب الخاص غير مسعّرة وتحتاج إلى تحقق وتسعير منفصل من المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Units with handleless fronts (push-to-open appearance): ${names}. This is visual intent, not a verified push-to-open mechanism. The estimate uses the standard handle baseline. Push-to-open hardware, drilling and installation are unquoted and require separate supplier and factory verification and pricing. Full budget fit cannot be confirmed.`;
}
// Custom rail center positions are conceptual measurements from cabinet
// base. Actual brackets, hardware and drilling require factory verification.
export function unquotedRailPositionNote(project,lang='en'){
  const ar=localeFor(lang)==='ar-JO', heights=[];
  for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
    if(p?.type!=='wardrobe'||!Number.isInteger(p.railHeightMm))continue;
    try{const value=railHeightFor(p);if(value===p.railHeightMm)heights.push(value);}catch{}
  }
  if(!heights.length)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const names=heights.map((v,i)=>ar?`خزانة مخصصة ${n.format(i+1)}: ${n.format(v)} مليمتر`:`Custom wardrobe ${n.format(i+1)}: ${n.format(v)} millimetres`).join(ar?'؛ ':'; ');
  return ar?`ارتفاع مركز قضيب تعليق الملابس المخصص من قاعدة الخزانة: ${names}. التقدير يعتمد على السعر الأساسي لموضع قضيب التعليق القياسي. ملحقات قضيب التعليق الفعلية والدعامات والتخريم والتثبيت الخاص غير مسعّرة وتحتاج إلى تحقق وتسعير منفصل من المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Custom clothes rail centre height from the cabinet base: ${names}. The estimate uses the standard rail-position baseline. Actual rail hardware, supports, drilling and fitting are unquoted and require separate supplier and factory verification and pricing. Full budget fit cannot be confirmed.`;
}
// Actual custom shelf thickness applies to the shelves, not the carcass.
export function unquotedShelfThicknessNote(project,lang='en'){
  const ar=localeFor(lang)==='ar-JO',counts=new Map(),n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
    try{if(p.type==='room-divider')continue;const mm=shelfThicknessFor(p);if(mm!==25&&mm!==36)continue;counts.set(mm,(counts.get(mm)||0)+1);}catch{}
  }
  if(!counts.size)return '';
  const names=[...counts].sort(([a],[b])=>a-b).map(([mm,count])=>ar?`${n.format(mm)} مليمتر: ${n.format(count)} وحدة`:`${n.format(mm)} millimetres: ${n.format(count)} unit${count===1?'':'s'}`).join(ar?'؛ ':'; ');
  return ar?`سماكات الرفوف المخصصة: ${names}. لا تتغيّر سماكة ألواح هيكل الخزانة. التقدير يعتمد على السعر الأساسي للرفوف بسماكة ١٨ مليمتر. تكلفة المواد وتلبيس الحواف والتخريم والتشغيل والدعامات غير مسعّرة وتحتاج إلى تحقق وتسعير منفصل من المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Custom shelf thicknesses: ${names}. Cabinet carcass thickness is unchanged. The estimate uses the standard 18 millimetre shelf baseline. Material, edging, machining and supports are unquoted and require separate supplier and factory verification and pricing. Full budget fit cannot be confirmed.`;
}
// Exact custom drawer-bank opening heights from bottom to top. These
// are openings, not drawer box internal dimensions or approved runners.
export function unquotedDrawerOpeningNote(project,lang='en'){
  const ar=localeFor(lang)==='ar-JO',entries=[],n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
    if(!Array.isArray(p?.drawerOpeningHeightsMm)||!p.drawerOpeningHeightsMm.length)continue;
    try{const heights=drawerOpeningHeightsFor(p);if(heights?.length===p.drawerOpeningHeightsMm.length)entries.push({label:pieceDisplayLabel(p,lang),heights});}catch{}
  }
  if(!entries.length)return '';
  const list=entries.map(({label,heights},i)=>ar?`${label} ${n.format(i+1)}: ${heights.map(v=>n.format(v)+' مليمتر').join('، ')}`:`${label} ${n.format(i+1)}: ${heights.map(v=>n.format(v)+' millimetres').join(', ')}`).join(ar?'؛ ':'; ');
  return ar?`ارتفاعات فتحات الأدراج المخصصة من الأسفل إلى الأعلى: ${list}. الارتفاع الإجمالي لمجموعة الأدراج والمرجع السعري الأساسي لم يتغيرا. سكك الأدراج والتشغيل والدعامات الخاصة غير مسعّرة وتحتاج إلى تحقق وتسعير منفصل من المورد والمصنع. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
    `Custom drawer opening heights from bottom to top: ${list}. Total drawer-bank height and baseline price are unchanged. Actual drawer runners, machining and supports are unquoted and require separate supplier and factory verification and pricing. Full budget fit cannot be confirmed.`;
}
// Actual local vertical divider coordinates and clear model bays, not
// load-rated structural supports or verified manufacturing details.
export function unquotedPartitionNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  try{const v=partitionPlan(p);if(!v)continue;const name=pieceDisplayLabel(p,lang);parts.push(ar?`${name}: مركز الفاصل ${n.format(v.centerMm)} مليمتر من الحافة الخارجية اليسرى عند مواجهة الوحدة، السماكة ${n.format(v.thicknessMm)} مليمتر، الفراغ الصافي يساراً ${n.format(v.leftClearMm)} ويميناً ${n.format(v.rightClearMm)} مليمتر`:`${name}: divider centre ${n.format(v.centerMm)} millimetres from the left outer edge when facing the unit, thickness ${n.format(v.thicknessMm)} millimetres, left clear bay ${n.format(v.leftClearMm)} and right clear bay ${n.format(v.rightClearMm)} millimetres`);}catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'الفاصل والألواح المقسمة والتلبيس والتشغيل والدعامات غير مسعّرة؛ المرجع السعري الأساسي فقط. يلزم تحقق وتسعير المورد والمصنع؛ لا اعتماد إنشائياً أو للحمل، ولا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'Additional divider, split panels, edging, machining and supports are unquoted; baseline price only. Supplier and factory verification and pricing are required; no structural or load approval, and full budget fit cannot be confirmed.');
}
// Actual custom back-board thickness changes usable interior depth only;
// no claim of approved structure, hardware or joinery.
export function unquotedBackThicknessNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),counts=new Map();
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){try{if(backThicknessFor(p)!==18)continue;const label=pieceDisplayLabel(p,lang);if(label)counts.set(label,(counts.get(label)||0)+1);}catch{}}
 if(!counts.size)return '';
 const names=[...counts].map(([label,count])=>label+': '+n.format(count)).join(ar?'، ':', ');
 return ar?`لوح الظهر المخصص بسماكة ١٨ مليمتر بدلاً من ٨ مليمتر: ${names}. يقل العمق الداخلي بمقدار ١٠ مليمتر دون تغيير الأبعاد الخارجية. سعر اللوح والتلبيس والوصلات والتثبيت والدعامات غير مسعّر؛ المرجع السعري الأساسي فقط. يلزم تحقق وتسعير المورد والمصنع؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.`:
 `Custom back-board thickness 18 millimetres instead of 8 millimetres: ${names}. Interior depth is reduced by 10 millimetres with unchanged exterior dimensions. Actual board, edging, joinery, fitting and supports are unquoted; baseline price only. Supplier and factory verification and pricing are required; full budget fit cannot be confirmed.`;
}
// Measured recessed plinth is model intent, not a verified load-bearing base.
export function unquotedPlinthNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  try{const v=plinthPlan(p);if(!v)continue;const name=pieceDisplayLabel(p,lang);parts.push(ar?`${name}: ارتفاع القاعدة المرتدة ${n.format(v.heightMm)} مليمتر، الارتداد ${n.format(v.setbackMm)} مليمتر، ارتفاع الجسم ${n.format(v.bodyHeightMm)} مليمتر`:`${name}: recessed plinth height ${n.format(v.heightMm)} millimetres, setback ${n.format(v.setbackMm)} millimetres, cabinet body height ${n.format(v.bodyHeightMm)} millimetres`);}catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'ارتفاع الوحدة الخارجي وسطح العمل لا يتغيّران. ألواح القاعدة والتلبيس والوصلات والدعامات والتثبيت غير مسعّرة؛ المرجع السعري الأساسي فقط. يلزم تحقق وتسعير المورد والمصنع؛ لا اعتماد للحمل ولا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'Exterior unit and worktop height are unchanged. Plinth boards, edging, joinery, supports and fitting are unquoted; baseline price only. Supplier and factory verification and pricing are required; no load approval, and full budget fit cannot be confirmed.');
}
// Actual editable fluted wall cladding panels are neither appliances nor
// free furniture. Profile counts describe the model, not supplier mounting.
export function unquotedCladdingNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  try{const v=claddingPlan(p);if(!v)continue;let note=ar?`وحدة كسوة ${n.format(parts.length+1)}: ${n.format(v.slatCount)} شريحة، لوح خلفي ${n.format(v.backingThicknessMm)} مليمتر وسماكة الشرائح ${n.format(v.slatThicknessMm)} مليمتر`:`Cladding unit ${n.format(parts.length+1)}: ${n.format(v.slatCount)} slats, ${n.format(v.backingThicknessMm)} millimetre backing and ${n.format(v.slatThicknessMm)} millimetre slat thickness`;
   const run=rearWallContact(project.room,p),walls={north:['north wall','الجدار الشمالي'],south:['south wall','الجدار الجنوبي'],west:['west wall','الجدار الغربي'],east:['east wall','الجدار الشرقي'],'notch-horizontal':['horizontal inner return','الجدار الداخلي الأفقي للزاوية المستقطعة'],'notch-vertical':['vertical inner return','الجدار الداخلي العمودي للزاوية المستقطعة']},wall=walls[run?.id];
   if(wall){const lo=p.y??0,hi=lo+p.h;note+=ar?`؛ تلامس خلفي كامل في النموذج مع ${wall[1]}، الحافة السفلية ${n.format(lo)} والعلوية ${n.format(hi)} مليمتر من أرض الغرفة`:`; full modeled rear contact with the ${wall[0]}, bottom elevation ${n.format(lo)} and top elevation ${n.format(hi)} millimetres above room floor`;}
   parts.push(note);}catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'توريد الكسوة وتركيبها وتثبيتها غير مسعّر؛ يلزم تحقق وتسعير المورد والمصنع والموقع. لا اعتماد للتثبيت الإنشائي، ولا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'Cladding supply, installation and mounting are unquoted, requiring separate supplier, factory and site verification and pricing. No structural mounting approval; full budget fit cannot be confirmed.');
}
// Floating-media mounting coordinates are actual measured model intent.
// A full rear wall contact is not approval of wall substrate or anchors.
export function unquotedFloatingMediaNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 const walls={north:['north wall','الجدار الشمالي'],south:['south wall','الجدار الجنوبي'],west:['west wall','الجدار الغربي'],east:['east wall','الجدار الشرقي'],'notch-horizontal':['horizontal inner return','الجدار الداخلي الأفقي للزاوية المستقطعة'],'notch-vertical':['vertical inner return','الجدار الداخلي العمودي للزاوية المستقطعة']};
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  if(p?.type!=='floating-media'||!Number.isInteger(p.y)||p.y<150||!Number.isInteger(p.h))continue;
  try{const run=rearWallContact(project.room,p),wall=walls[run?.id];if(!wall)continue;
    parts.push(ar?`خزانة معلقة ${n.format(parts.length+1)}: الحافة السفلية ${n.format(p.y)} مليمتر والعلوية ${n.format(p.y+p.h)} مليمتر من أرض الغرفة؛ تلامس خلفي كامل مع ${wall[1]} في النموذج`:`Floating cabinet ${n.format(parts.length+1)}: bottom elevation ${n.format(p.y)} millimetres and top elevation ${n.format(p.y+p.h)} millimetres above room floor; full modeled rear contact with the ${wall[0]}`);
  }catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'توريد الخزانة وتركيبها ومراسيها غير مسعّرة؛ لا تشمل شاشة تلفاز. تلامس النموذج ليس اعتماداً لقوة الجدار أو التثبيت أو الحمل. يلزم التحقق والتسعير من المورد والمصنع والموقع؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'Cabinet supply, installation and anchors are unquoted; no television screen is included. Modeled wall contact does not approve wall strength, mounting or load. Separate supplier, factory and site verification and pricing are required; full budget fit cannot be confirmed.');
}
// Dressing island is the actual single-face floor cabinet, not a stone
// countertop, two-sided access, organiser or approved supplier product.
export function unquotedDressingIslandNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  if(p?.type!=='dressing-island')continue;
  try{const ip=interiorPlan(p);if(!ip||ip.issues.length)continue;
   parts.push(ar?`جزيرة غرفة الملابس ${n.format(parts.length+1)}: واجهة وصول واحدة، الأدراج ${n.format(ip.config.drawers)}، الرفوف ${n.format(ip.config.shelves)}، سماكة اللوح العلوي ${n.format(ip.config.panelMm)} مليمتر`:`Dressing island ${n.format(parts.length+1)}: one access face, drawers ${n.format(ip.config.drawers)}, shelves ${n.format(ip.config.shelves)}, top board thickness ${n.format(ip.config.panelMm)} millimetres`);
  }catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'توريد الجزيرة وتركيبها غير مسعّر. لا يشمل النموذج سطحاً حجرياً أو منظم مجوهرات أو واجهة وصول ثانية؛ يلزم تحقق وتسعير المورد والمصنع، ولا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'Island supply and installation are unquoted. No stone top, jewellery organiser or second access face is included in the model; supplier and factory verification and pricing are required, and full budget fit cannot be confirmed.');
}
// Measured shoe-storage shelves are actual model geometry, not a claimed
// shoe count, ventilation or load rating.
export function unquotedShoeStorageNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  try{const v=shoeStoragePlan(p);if(!v)continue;parts.push(ar?`خزانة أحذية ${n.format(parts.length+1)}: واجهة ${v.front==='open'?'مفتوحة':'مفصلية'}، ${n.format(v.shelfCount)} رفوف، عمق الرف ${n.format(v.shelfDepthMm)} مليمتر، أقل فراغ رأسي صافٍ ${n.format(v.minClearGapMm)} مليمتر، وصول من الواجهة الأمامية`:`Shoe cabinet ${n.format(parts.length+1)}: ${v.front==='open'?'open':'hinged'} front, ${n.format(v.shelfCount)} shelves, shelf depth ${n.format(v.shelfDepthMm)} millimetres, minimum clear vertical gap ${n.format(v.minClearGapMm)} millimetres, access from the cabinet front`);}catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'توريد الخزانة والإكسسوارات والتثبيت والتركيب غير مسعّر. لا يعتمد هذا النموذج سعة عدد الأحذية أو التهوية أو الحمل؛ يلزم تحقق وتسعير المورد والمصنع والموقع، ولا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'Cabinet supply, hardware, fixing and installation are unquoted. No shoe-count capacity, ventilation or load approval is claimed; separate supplier, factory and site verification and pricing are required, and full budget fit cannot be confirmed.');
}
// Actual blind-corner left stationary front and right access bay. Do not
// invent usable reach, storage capacity or a pull-out corner mechanism.
export function unquotedBlindCornerNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 const materials={quartz:['quartz','كوارتز'],laminate:['laminate','لامينيت'],granite:['granite','جرانيت']};
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  try{const v=blindCornerPlan(p),top=worktopFor(p);if(!v||!top)continue;const mat=materials[top.material][ar?1:0];
   parts.push(ar?`خزانة زاوية عمياء ${n.format(parts.length+1)}: واجهة ثابتة يساراً بعرض ${n.format(v.blindFrontWidthMm)} مليمتر عند مواجهة الخزانة، حيز وصول يميناً بعرض اسمي ${n.format(v.accessBayWidthMm)} مليمتر وباب مفصلي واحد بعرض ${n.format(v.accessDoorWidthMm)} مليمتر، عدد الرفوف ${n.format(v.shelfCount)}، سطح العمل ${mat} بسماكة ${n.format(top.thicknessMm)} مليمتر`:`Blind corner cabinet ${n.format(parts.length+1)}: stationary left blind front ${n.format(v.blindFrontWidthMm)} millimetres wide when facing the cabinet, right access bay nominal width ${n.format(v.accessBayWidthMm)} millimetres with one hinged door ${n.format(v.accessDoorWidthMm)} millimetres wide, shelves ${n.format(v.shelfCount)}, ${mat} worktop ${n.format(top.thicknessMm)} millimetres thick`);
  }catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'توريد الخزانة والإكسسوارات والتركيب غير مسعّر؛ لا يعتمد النموذج سهولة الوصول إلى الركن المخفي أو السعة أو آلية سحب خاصة. يلزم تحقق وتسعير المورد والمصنع والموقع؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'Cabinet supply, hardware and installation are unquoted. The model does not verify blind-side reach, capacity or a corner pull-out mechanism. Separate supplier, factory and site verification and pricing are required; full budget fit cannot be confirmed.');
}
// Two genuinely open storage faces; actual shelf levels per bay and panel
// dimensions, not an enclosed cabinet or a verified load-bearing structure.
export function unquotedRoomDividerNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  try{const v=roomDividerPlan(p);if(!v)continue;
   parts.push(ar?`فاصل الغرفة ${n.format(parts.length+1)}: مفتوح من الجانبين، ${n.format(v.shelfLevels)} مستويات رفوف في كل حيز، لوحان لكل مستوى، سماكة الرف ${n.format(v.shelfBoardThicknessMm)} مليمتر، عمق الرف ${n.format(v.shelfDepthMm)} مليمتر، أقل فراغ رأسي صافٍ ${n.format(v.minClearGapMm)} مليمتر، سماكة الفاصل الأوسط ${n.format(v.dividerThicknessMm)} مليمتر، العرض الصافي للحيزين ${n.format(v.leftClearMm)} و${n.format(v.rightClearMm)} مليمتر`:`Room divider ${n.format(parts.length+1)}: open on both sides, ${n.format(v.shelfLevels)} shelf levels per bay, two boards per level, shelf thickness ${n.format(v.shelfBoardThicknessMm)} millimetres, shelf depth ${n.format(v.shelfDepthMm)} millimetres, minimum clear vertical gap ${n.format(v.minClearGapMm)} millimetres, centre divider thickness ${n.format(v.dividerThicknessMm)} millimetres, clear bay widths ${n.format(v.leftClearMm)} and ${n.format(v.rightClearMm)} millimetres`);
  }catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'لا يشمل النموذج ظهر خزانة أو أبواباً أو أدراجاً أو تعليقاً. التوريد والتثبيت والتركيب غير مسعّرة؛ لا يعتمد النموذج الثبات أو تحمّل الأحمال أو سلامة التثبيت. يلزم تحقق وتسعير المورد والمصنع والموقع؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'No cabinet back, doors, drawers or hanging are modeled. Divider supply, fixing and installation are unquoted. Stability, load capacity and fixing suitability are not verified; separate supplier, factory and site verification and pricing are required, and full budget fit cannot be confirmed.');
}
// Full-project review only: a selected divider must still account for all
// neighbouring pieces and measured physical zones. No route certification.
export function roomDividerClearanceNote(project,lang='en',selectedId){
 const entries=(project?.pieces||[]).filter(p=>p.type==='room-divider'&&(selectedId===undefined||p.id===selectedId));
 if(!entries.length)return '';
 let review;try{review=reviewProject(project);}catch{return '';}
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 const dirs={north:['north','الشمال'],south:['south','الجنوب'],east:['east','الشرق'],west:['west','الغرب'],N:['north','الشمال'],S:['south','الجنوب'],E:['east','الشرق'],W:['west','الغرب']};
 for(const p of entries){
  const rows=review.clearances||[],a=rows.find(r=>r.pieceId===p.id&&r.code==='ROOM_DIVIDER_FRONT_ACCESS'),b=rows.find(r=>r.pieceId===p.id&&r.code==='ROOM_DIVIDER_REAR_ACCESS');
  if(!a||!b||![a,b].every(x=>Number.isFinite(x.mm)&&x.mm>=0&&dirs[x.direction]))continue;
  const side=x=>dirs[x.direction][ar?1:0];
  parts.push(ar?`فاصل الغرفة ${n.format(parts.length+1)}: الخلوص المحسوب على الوجه المفتوح باتجاه ${side(a)} ${n.format(a.mm)} مليمتر، وباتجاه ${side(b)} ${n.format(b.mm)} مليمتر`:`Room divider ${n.format(parts.length+1)}: modeled open-face clearance toward ${side(a)} ${n.format(a.mm)} millimetres and toward ${side(b)} ${n.format(b.mm)} millimetres`);
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'الهدف الإرشادي ٩٠٠ مليمتر لكل وجه؛ هذه خلوصات مستقيمة في النموذج وليست اعتماداً لمسار حركة متصل أو لإمكانية الوصول أو الثبات أو اشتراطات البناء. يلزم التحقق ميدانياً.':'Advisory target 900 millimetres per face; these are straight-line modeled clearances, not certification of a connected circulation route, accessibility, stability or building-code compliance. Site verification is required.');
}
// Headboardless actual base, mattress envelope and supports; this family
// is fully unquoted, including its visual upholstery profile.
export function unquotedPlatformBedNote(project,lang='en'){
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 for(const p of Array.isArray(project?.pieces)?project.pieces:[]){
  try{const v=platformBedPlan(p);if(!v)continue;
   const profile=upholsteryDisplayLabel(p,lang);
   parts.push(ar?`سرير المنصة ${n.format(parts.length+1)}: بدون لوح رأسي، الأبعاد الكلية العرض ${n.format(p.w)} والعمق ${n.format(p.d)} والارتفاع ${n.format(p.h)} مليمتر، ارتفاع القاعدة المنجدة ${n.format(v.baseHeightMm)} مليمتر على ${n.format(v.feetCount)} قوائم بارتفاع ${n.format(v.feetHeightMm)} مليمتر، أبعاد نموذج المرتبة العرض ${n.format(v.mattressWidthMm)} والعمق ${n.format(v.mattressDepthMm)} والارتفاع ${n.format(v.mattressHeightMm)} مليمتر`:`Platform bed ${n.format(parts.length+1)}: no headboard, overall width ${n.format(p.w)}, depth ${n.format(p.d)} and height ${n.format(p.h)} millimetres, upholstered base height ${n.format(v.baseHeightMm)} millimetres on ${n.format(v.feetCount)} feet ${n.format(v.feetHeightMm)} millimetres high, mattress envelope width ${n.format(v.mattressWidthMm)}, depth ${n.format(v.mattressDepthMm)} and height ${n.format(v.mattressHeightMm)} millimetres`);
   if(profile)parts[parts.length-1]+=(ar?'؛ مظهر تنجيد القاعدة: ':'; base upholstery appearance: ')+profile;
  }catch{}
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'توريد السرير والمرتبة وأقمشة التنجيد والأغطية والدعامات والتثبيت والتركيب غير مسعّرة؛ لا يعتمد النموذج قدرة التحمل أو الثبات أو مواصفات المرتبة أو الأقمشة أو سلامة التصنيع. يلزم تحقق وتسعير المورد والمصنع والموقع؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'Bed, mattress, cover fabric, upholstery, support hardware, bedding, fixing and installation are unquoted. Modeled geometry does not verify load capacity, stability, mattress or textile specifications or manufacturing suitability. Separate supplier, factory and site verification and pricing are required; full budget fit cannot be confirmed.');
}
export function platformBedClearanceNote(project,lang='en',selectedId){
 const entries=(project?.pieces||[]).filter(p=>p.type==='platform-bed'&&(selectedId===undefined||p.id===selectedId));
 if(!entries.length)return '';
 let review;try{review=reviewProject(project);}catch{return '';}
 const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),parts=[];
 const dirs={north:['north','الشمال'],south:['south','الجنوب'],east:['east','الشرق'],west:['west','الغرب']};
 for(const p of entries){
  const rows=(review.clearances||[]).filter(r=>r.pieceId===p.id),sides=rows.filter(r=>r.code==='BED_SIDE_ACCESS'),foot=rows.find(r=>r.code==='BED_FOOT_ACCESS');
  if(sides.length!==2||!foot||![...sides,foot].every(x=>Number.isFinite(x.mm)&&x.mm>=0&&dirs[x.direction]))continue;
  const side=x=>dirs[x.direction][ar?1:0],description=[...sides].map(x=>ar?`باتجاه ${side(x)} ${n.format(x.mm)} مليمتر`:`toward ${side(x)} ${n.format(x.mm)} millimetres`).join(ar?'، ':' and ');
  parts.push(ar?`سرير المنصة ${n.format(parts.length+1)}: الخلوص المحسوب على جانبي منطقة النوم ${description}، وعند قدم السرير باتجاه ${side(foot)} ${n.format(foot.mm)} مليمتر`:`Platform bed ${n.format(parts.length+1)}: modeled sleeping-area side clearances ${description}, foot clearance toward ${side(foot)} ${n.format(foot.mm)} millimetres`);
 }
 if(!parts.length)return '';
 return parts.join(ar?'؛ ':'. ')+'. '+(ar?'الهدف الإرشادي ٦٠٠ مليمتر للجوانب وعند القدم؛ خلوصات مستقيمة في النموذج وليست اعتماداً لمسار حركة متصل أو لإمكانية الوصول أو اشتراطات البناء. يلزم التحقق ميدانياً.':'Advisory target 600 millimetres at each side and foot; straight-line modeled clearances are not certification of a connected circulation route, accessibility or building-code compliance. Site verification is required.');
}
// Laundry machines are editable space envelopes, not priced appliance
// purchases or installation/services. Count the actual model, even when a
// caller supplies only the numeric subtotal rather than full quote metadata.
export function laundryApplianceNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO';
  const washers=pieces.filter(p=>p?.type==='washer-space').length,dryers=pieces.filter(p=>p?.type==='dryer-space').length;
  if(!washers&&!dryers)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),names=[];
  if(washers)names.push(ar?`عدد المساحات المخصصة لغسالات الملابس: ${n.format(washers)}`:`Washing machine space allowances: ${n.format(washers)}`);
  if(dryers)names.push(ar?`عدد المساحات المخصصة لنشافات الملابس: ${n.format(dryers)}`:`Tumble dryer space allowances: ${n.format(dryers)}`);
  return names.join(ar?'؛ ':'. ')+'. '+(ar?'هذه مساحات مخصصة للأجهزة غير مسعّرة؛ لا يشمل التقدير شراء الأجهزة أو تركيبها أو تمديدات المياه والصرف والكهرباء والتهوية اللازمة. يلزم التحقق من أبعاد الأجهزة ومتطلبات الخدمات في الموقع وتسعيرها بشكل منفصل. لا يمكن تأكيد ملاءمة الميزانية الإجمالية.':'These are unpriced appliance space allowances only. Appliance purchase, installation and water, drainage, electrical and ventilation services are excluded. Actual appliance dimensions and service requirements need separate supplier/site verification and pricing. Full budget fit cannot be confirmed.');
}
// Bed linens are illustrative staging and media screens are excluded by the
// catalogue. Neither should silently be described as a priced room package.
export function unquotedFurnishingNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO';
  const beds=pieces.filter(p=>p?.type==='bed').length,media=pieces.filter(p=>['tv','media-wall'].includes(p?.type)).length;
  const office=project?.kind==='office',desks=office?pieces.filter(p=>p?.type==='desk').length:0,officeChairs=office?pieces.filter(p=>p?.type==='chair').length:0,officeShelves=office?pieces.filter(p=>p?.type==='shelving'&&interiorFor(p)?.front==='open').length:0;
  if(!beds&&!media&&!desks&&!officeChairs&&!officeShelves)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0}),notes=[];
  if(beds)notes.push(ar?`عدد الأسرّة ${n.format(beds)}؛ أغطية السرير المعروضة للتوضيح فقط وليست منتجات مسعّرة بصورة منفصلة.`:`Bed platforms: ${n.format(beds)}. Illustrated bedding is staging only, not a separately quoted product.`);
  if(media)notes.push(ar?`عدد وحدات التلفاز ${n.format(media)}؛ توريد الشاشات غير مشمول ويلزم تسعير المورد. أي شاشة توضيحية في العرض المنسّق ليست جزءاً من النموذج القابل للتعديل أو السعر أو قائمة المواد.`:`Media units: ${n.format(media)}. Television screen supply is excluded and requires supplier pricing. Any illustrative screen in a styled preview is not editable model geometry and is excluded from the price and bill of materials.`);
  if(desks)notes.push(ar?`عدد مكاتب العمل القابلة للتعديل ${n.format(desks)}؛ أي مصباح مكتبي أو دفتر توضيحي في العرض المنسّق ليس جزءاً من النموذج أو السعر أو قائمة المواد.`:`Editable work desks: ${n.format(desks)}. Any illustrative desk lamp or notebook in a styled preview is excluded from the editable model, price and bill of materials.`);
  if(officeShelves)notes.push(ar?'الكتب التوضيحية على الرفوف المفتوحة غير مشمولة في النموذج أو السعر أو قائمة المواد.':'Illustrative books on open shelving are excluded from the model, price and bill of materials.');
  if(officeChairs)notes.push(ar?`عدد كراسي الطعام المستخدمة كمقاعد للمكتب ${n.format(officeChairs)}؛ هذه ليست كراسي عمل مريحة معتمدة، ويلزم اختيار المقعد المناسب والتحقق منه.`:`Dining chairs used as office seating: ${n.format(officeChairs)}. These are not verified ergonomic task chairs; suitable work seating needs separate selection and review.`);
  notes.push(ar?'لا يمكن تأكيد ملاءمة الميزانية الإجمالية لمحتويات الغرفة.':'Full budget fit for the furnished room cannot be confirmed.');
  return notes.join(' ');
}
// Only advertise desk drawer inspection when the actual view operation
// exposes drawers; counts are derived from the same shared geometry.
export function deskDrawerViewNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO';
  const count=pieces.filter(p=>p?.type==='desk').reduce((sum,p)=>{
    try{const plan=deskConceptPlan(p);return sum+(plan&&!plan.issues.length?plan.drawers.length:0);}catch{return sum;}
  },0);
  if(!count)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  return ar?`عدد أدراج المكاتب المتاحة للمعاينة الفردية: ${n.format(count)}. استخدم أدوات فتح الأدراج في العرض ثلاثي الأبعاد للمعاينة فقط؛ لا يتغيّر النموذج أو التقدير أو قائمة المواد. التجميع تصوّري، ويلزم التحقق من سكك الأدراج والخلوص مع المصنع.`:
    `Desk drawers available for individual inspection: ${n.format(count)}. Use the 3D drawer opening controls for viewing only; the model, estimate and bill of materials do not change. The assembly is conceptual; actual drawer runners and clearance require factory verification.`;
}
// The same operation plan used by 3D controls determines whether console
// drawer inspection is actually supported at the current dimensions.
export function consoleDrawerViewNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO';
  let consoles=0,count=0;
  for(const piece of pieces.filter(p=>p?.type==='console')){
    try{const operation=cabinetOperationPlan(piece);
      if(operation.supported&&operation.drawers.length){consoles++;count+=operation.drawers.length;}
    }catch{/* Unsupported or invalid geometry must not advertise controls. */}
  }
  if(!count)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  return ar?`عدد أدراج الكونسول المتاحة للمعاينة الفردية: ${n.format(count)} في ${n.format(consoles)} من الوحدات. يمكن معاينة الدرج الأيسر أو الأيمن بالنسبة لواجهة الكونسول باستخدام أدوات العرض ثلاثي الأبعاد؛ المعاينة لا تغيّر النموذج أو التقدير أو قائمة المواد. التجميع تصوّري، ويلزم التحقق من سكك الأدراج والخلوص مع المصنع.`:
    `Console drawers available for individual inspection: ${n.format(count)} in ${n.format(consoles)} supported console unit${consoles===1?'':'s'}. Use the 3D opening controls for the left or right drawer relative to the console front. Viewing only; the model, estimate and bill of materials remain unchanged. The assembly is conceptual; drawer runners and clearances require factory verification.`;
}
// A vanity's supported drawer list is resolved by the same operation
// plan as the 3D controls; small/static vanity fronts advertise nothing.
export function vanityDrawerViewNote(project,lang='en'){
  const pieces=Array.isArray(project?.pieces)?project.pieces:[],ar=localeFor(lang)==='ar-JO';
  let vanities=0,count=0;
  for(const piece of pieces.filter(p=>p?.type==='vanity')){
    try{const operation=cabinetOperationPlan(piece);
      if(operation.supported&&operation.drawers.length){vanities++;count+=operation.drawers.length;}
    }catch{/* Invalid or unsupported geometry has no inspection controls. */}
  }
  if(!count)return '';
  const n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  return ar?`عدد أدراج التسريحة المتاحة للمعاينة الفردية: ${n.format(count)} في ${n.format(vanities)} من الوحدات المدعومة. يمكن معاينة الدرج السفلي أو الأوسط أو العلوي باستخدام أدوات العرض ثلاثي الأبعاد؛ المعاينة فقط لا تغيّر سجل تعديلات التصميم أو النموذج أو التقدير أو قائمة المواد. التجميع تصوّري؛ يلزم التحقق من سكك الأدراج والخلوص مع المصنع.`:
    `Vanity drawers available for individual inspection: ${n.format(count)} in ${n.format(vanities)} supported vanity unit${vanities===1?'':'s'}. Use the 3D controls for the bottom, middle or top drawer. Viewing only; design edit history, the model, estimate and bill of materials remain unchanged. The assembly is conceptual; drawer runners and clearances require factory verification.`;
}
// Report only measured model review rows from the shared geometry check.
// A front-access measurement is not a connected accessible path or code approval.
export function entrywayClearanceNote(project,lang='en'){
  if(project?.kind!=='entryway')return '';
  let review;try{review=reviewProject(project);}catch{return '';}
  const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const groups=[
    ['ENTRY_CONSOLE_FRONT_ACCESS','console','الكونسول'],
    ['ENTRY_STORAGE_FRONT_ACCESS','storage','وحدات التخزين'],
    ['ENTRY_BENCH_FRONT_ACCESS','bench','المقعد']
  ];
  const notes=[],used=new Set();
  for(const [code,en,arabic] of groups){
    const rows=(review.clearances||[]).filter(row=>(row.code===code||code==='ENTRY_STORAGE_FRONT_ACCESS'&&row.code==='WARDROBE_FRONT_ACCESS')&&Number.isFinite(row.mm)&&row.mm>=0);
    if(!rows.length)continue;
    for(const row of rows)used.add(row.code);
    const value=n.format(Math.min(...rows.map(row=>row.mm)));
    notes.push(ar?`أقل خلوص أمام ${arabic} ${value} مليمتر`:`minimum ${en} front clearance ${value} millimetres`);
  }
  if(!notes.length)return '';
  const below=(review.checks||[]).filter(check=>used.has(check.code)&&check.severity==='warning').length;
  return (ar?'الخلوص الأمامي المحسوب في نموذج المدخل: ':'Modeled entryway front access: ')+notes.join(ar?'، ':', ')+'. '+(below?(ar?`عدد نقاط الخلوص دون الهدف الإرشادي للتصميم: ${n.format(below)}. `:`Front access checks below the advisory design target: ${n.format(below)}. `):'')+(ar?'هذه قياسات أمامية إرشادية وليست إثباتاً لمسار دخول متصل أو توافقاً مع اشتراطات البناء؛ يلزم التحقق من الموقع.':'These are advisory straight-line front clearances, not certification of a connected entry route or building-code compliance; site verification is required.');
}
function actualInventory(pieces,lang,n) {
  const ar=localeFor(lang)==='ar-JO',counts=new Map();
  for(const piece of pieces){const label=pieceDisplayLabel(piece,lang);if(label)counts.set(label,(counts.get(label)||0)+1);}
  const named=[...counts].map(([label,count])=>label+': '+n.format(count));
  const known=[...counts.values()].reduce((a,b)=>a+b,0),other=pieces.length-known;
  if(other>0)named.push((ar?'قطع أخرى':'Other components')+': '+n.format(other));
  return named.length?(ar?' العناصر في النموذج: ':' Model contents: ')+named.join(ar?'، ':', ')+'.':(ar?' لا توجد قطع أثاث في النموذج.':' No furniture components in this model.');
}
// Return openings are counted only when the full canonical measured model
// accepts them. Keep the historical exterior-only summary untouched.
function measuredReturnOpenings(room,pieces=[]){
  const features=Array.isArray(room?.features)?room.features:[];
  const inner=features.filter(f=>['notch-horizontal','notch-vertical'].includes(f?.wall));
  if(!inner.length||!room?.notch||validateRoomFeatures(room,pieces).length||validateRoomFootprint(room,pieces).length||validateRoomColumns(room,pieces).length)return [];
  return inner.filter(f=>!!featureWorldSpan(room,f));
}
export function measuredReturnOpeningNote(room,lang='en',pieces=[]){
  const openings=measuredReturnOpenings(room,pieces);if(!openings.length)return '';
  const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const parts=[['notch-horizontal','horizontal inner return','الجدار الداخلي الأفقي للزاوية المستقطعة'],['notch-vertical','vertical inner return','الجدار الداخلي العمودي للزاوية المستقطعة']].map(([wall,en,a])=>{
    const door=openings.filter(f=>f.wall===wall&&f.type==='door').length,window=openings.filter(f=>f.wall===wall&&f.type==='window').length;
    return door||window?(ar?`${a}: الأبواب ${n.format(door)}، النوافذ ${n.format(window)}`:`${en}: doors ${n.format(door)}, windows ${n.format(window)}`):'';
  }).filter(Boolean);
  return ar?`تشمل الفتحات المقاسة جدران الزاوية المستقطعة الداخلية: ${parts.join('؛ ')}. هذه فتحات قائمة مسجّلة فقط؛ يلزم التحقق من القياسات والتركيب والعتبات الإنشائية واتجاه فتح الأبواب والخلوص الفعلي في الموقع. لا يعني ذلك اعتماداً إنشائياً أو اعتماد سهولة الوصول، ولا يشمل تقدير الأثاث أعمال الفتحات والتركيب.`:
    `Measured openings include inner notch returns: ${parts.join('; ')}. Recorded existing apertures only; verify dimensions, installation, lintels, door swing and actual clearance on site. This is not structural or accessibility approval, and opening work and installation are excluded from the furniture estimate.`;
}
export function measuredOpeningCounts(room,pieces=[]){
  const features=Array.isArray(room?.features)?room.features:[];
  // A door/window is only described as measured when its dimensions are supplied.
  const measured=features.filter(f=>['door','window'].includes(f?.type)&&['north','south','east','west'].includes(f.wall)&&[f.offsetMm,f.widthMm,f.sillMm,f.heightMm].every(Number.isInteger)&&f.offsetMm>=0&&f.widthMm>0&&f.sillMm>=0&&f.heightMm>0);
  const all=[...measured,...measuredReturnOpenings(room,pieces)];
  return {door:all.filter(f=>f.type==='door').length,window:all.filter(f=>f.type==='window').length};
}
// Existing architectural obstructions are not editable furniture or a
// construction quantity. Only announce complete measured column records.
export function measuredColumnNote(room,lang='en',pieces=[]){
  const columns=Array.isArray(room?.columns)?room.columns:[];
  if(!columns.length||validateRoomColumns(room,pieces).length)return '';
  const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  return ar?`الأعمدة القائمة المسجّلة في الغرفة: ${n.format(columns.length)}. عوائق موقع مستطيلة ممثّلة بارتفاع الغرفة كاملاً؛ يلزم التحقق من القياسات والإنشاء الفعلي في الموقع. ليست أثاثاً ولا يشملها تقدير الأثاث أو كميات الإنشاء.`:
    `Recorded existing room columns: ${n.format(columns.length)}. Rectangular site obstructions, modeled as full-height; verify dimensions and actual structure on site. They are not furniture and are excluded from the furniture estimate and construction quantities.`;
}
// Measured utility markers identify site reference points, not verified
// operating services, engineering routes or installation quantities.
export function measuredUtilityNote(room,lang='en',pieces=[]){
  const utilities=Array.isArray(room?.utilities)?room.utilities:[];
  if(!utilities.length||validateRoomUtilities(room,pieces).length)return '';
  const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const types=[['water','water','المياه'],['drain','drainage','الصرف'],['electrical','electrical','الكهرباء'],['ventilation','ventilation','التهوية']];
  const counts=types.map(([type,en,arabic])=>{const count=utilities.filter(u=>u.type===type).length;return count?(ar?arabic:en)+' '+n.format(count):'';}).filter(Boolean).join(ar?'، ':', ');
  return ar?`نقاط الخدمات القائمة المقاسة والمسجّلة: ${n.format(utilities.length)}؛ ${counts}. هي نقاط مرجعية للموقع فقط؛ لا تؤكد جاهزية الخدمات للتشغيل أو مسارات التمديدات. يلزم التحقق في الموقع؛ أعمال الخدمات والتركيب ليست ضمن تقدير الأثاث.`:
    `Recorded existing measured utility points: ${n.format(utilities.length)}; ${counts}. Site reference points only, not verified functioning services or installation routes. Verify on site; utility work and installation are excluded from the furniture estimate.`;
}
// Net model floor area is the measured outline, before any columns or
// furniture/access routes. It is not a structural or accessibility approval.
export function measuredFootprintNote(room,lang='en',pieces=[]){
  if(!room?.notch||![room.w,room.d].every(v=>Number.isSafeInteger(v)&&v>0)||validateRoomFootprint(room,pieces).length)return '';
  const notch=roomNotchRect(room);if(!notch)return '';
  const area=roomFloorRectangles(room).reduce((sum,r)=>sum+r.w*r.d,0);
  if(!Number.isSafeInteger(area)||area<=0)return '';
  const ar=localeFor(lang)==='ar-JO',locale=ar?'ar-JO':'en-JO',n=new Intl.NumberFormat(locale,{useGrouping:false,maximumFractionDigits:0}),a=new Intl.NumberFormat(locale,{useGrouping:false,maximumFractionDigits:6});
  const corners={'north-west':'الشمالية الغربية','north-east':'الشمالية الشرقية','south-west':'الجنوبية الغربية','south-east':'الجنوبية الشرقية'};
  return ar?`مخطط الغرفة المقاس على شكل حرف L. الزاوية المستقطعة: ${corners[room.notch.corner]}، العرض ${n.format(notch.w)} مليمتر والعمق ${n.format(notch.d)} مليمتر. مساحة الأرضية الصافية حسب المخطط، قبل خصم الأعمدة والأثاث: ${a.format(area/1e6)} متر مربع. يلزم التحقق من الموقع؛ ليس اعتماداً إنشائياً أو تأكيداً لسهولة الوصول والحركة.`:
    `Measured L-shaped room outline. Missing ${room.notch.corner} corner: width ${n.format(notch.w)} millimetres, depth ${n.format(notch.d)} millimetres. Net modeled floor area, before deducting columns and furniture: ${a.format(area/1e6)} square metres. Verify on site; this is not structural or verified accessibility approval.`;
}
// Exact integer fils comparison; no rounded dinar or binary float gaps.
// Only compare the known demonstration priced scope, never a final budget.
function exactMilli(value){
  const milli=Math.round(value*1000);
  return typeof value==='number'&&Number.isFinite(value)&&value>=0&&Number.isSafeInteger(milli)&&Math.abs(value-milli/1000)<1e-8?milli:null;
}
export function designBudgetNote(project,{lang='en',estimate,budgetJOD,incomplete=false}={}){
  if(typeof budgetJOD!=='number'||budgetJOD<=0||budgetJOD>1000000)return '';
  const target=exactMilli(budgetJOD);if(target===null)return '';
  const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const money=m=>{const d=Math.floor(m/1000),f=m%1000;return ar?n.format(d)+' دينار أردني'+(f?' و'+n.format(f)+' فلس':''):n.format(d)+' Jordanian dinars'+(f?' and '+n.format(f)+' fils':'');};
  const prefix=ar?`الميزانية المستهدفة: ${money(target)}.`:`Target budget: ${money(target)}.`;
  const subtotal=exactMilli(typeof estimate==='number'?estimate:estimate?.total);
  if(subtotal===null)return prefix+(ar?' لا تتوفر مقارنة سعرية موثوقة.':' No reliable priced comparison is available.');
  let modelScopeUnknown=true;try{const q=modelEstimate(project);modelScopeUnknown=!!q.excludedItems?.length||hasUnquotedOptions(q)||!!unquotedFurnishingNote(project,lang);}catch{}
  const unknown=incomplete||!!estimate?.excludedItems?.length||hasUnquotedOptions(estimate)||modelScopeUnknown;
  const gap=subtotal-target,comparison=gap>0?(ar?` العناصر المسعّرة تتجاوز الهدف بمقدار ${money(gap)}.`:` Priced scope exceeds the target by ${money(gap)}.`):gap<0?(ar?` العناصر المسعّرة أقل من الهدف بمقدار ${money(-gap)}.`:` Priced scope is below the target by ${money(-gap)}.`):(ar?' العناصر المسعّرة تساوي الهدف تماماً.':' Priced scope equals the target exactly.');
  return prefix+comparison+(unknown?(ar?' توجد تكاليف غير مسعّرة؛ لا يمكن تأكيد ملاءمة الميزانية الإجمالية.':' Unquoted costs remain; full budget fit cannot be confirmed.'):(ar?' هذه مقارنة إرشادية للأثاث المسعّر فقط؛ وليست عرض سعر نهائياً أو تأكيداً للتكلفة الإجمالية.':' This is an illustrative priced-furniture comparison only, not a final quotation or confirmation of total cost.'));
}
// A compact accessible description of the current authoritative model.
// Exclude project names, IDs, notes, user input and other potential personal data.
export function designSpeechSummary(project, { lang = 'en', estimate, budgetJOD } = {}) {
  const ar = localeFor(lang) === 'ar-JO', room = project?.room, pieces = project?.pieces;
  if (!room || !Array.isArray(pieces) || ![room.w, room.d, room.h].every(n => Number.isSafeInteger(n) && n > 0)) return '';
  const kind = designKindLabel(project.kind,lang);
  const n = new Intl.NumberFormat(ar ? 'ar-JO' : 'en-JO', { maximumFractionDigits: 0, useGrouping: false });
  const count = n.format(pieces.length), [w,d,h] = [room.w,room.d,room.h].map(value=>n.format(value));
  let text = ar ? `${kind}. العرض ${w} مليمتر، العمق ${d} مليمتر، الارتفاع ${h} مليمتر. عدد القطع القابلة للتعديل: ${count}.` : `${kind}. Width ${w} millimetres, depth ${d} millimetres, height ${h} millimetres. Editable pieces: ${count}.`;
  const footprintNote=measuredFootprintNote(room,lang,pieces);if(footprintNote)text += ' '+footprintNote;
  text += actualInventory(pieces,lang,n);
  const deskNote=deskDrawerViewNote(project,lang);if(deskNote)text += ' '+deskNote;
  const consoleNote=consoleDrawerViewNote(project,lang);if(consoleNote)text += ' '+consoleNote;
  const vanityNote=vanityDrawerViewNote(project,lang);if(vanityNote)text += ' '+vanityNote;
  const entryNote=entrywayClearanceNote(project,lang);if(entryNote)text += ' '+entryNote;
  const openings=measuredOpeningCounts(room,pieces);
  text += openings.door||openings.window?(ar?` الفتحات المقاسة المسجّلة: الأبواب ${n.format(openings.door)}، النوافذ ${n.format(openings.window)}.`:` Recorded measured openings: doors ${n.format(openings.door)}, windows ${n.format(openings.window)}.`):(ar?' لا توجد فتحات مقاسة مسجّلة؛ يلزم التحقق من الموقع.':' No measured openings recorded; site verification is required.');
  const returnOpeningNote=measuredReturnOpeningNote(room,lang,pieces);if(returnOpeningNote)text += ' '+returnOpeningNote;
  const columnNote=measuredColumnNote(room,lang,pieces);if(columnNote)text += ' '+columnNote;
  const utilityNote=measuredUtilityNote(room,lang,pieces);if(utilityNote)text += ' '+utilityNote;
  const slidingNote=unquotedSlidingFrontNote(project,lang),lightingNote=unquotedLightingNote(project,lang),furnishingNote=unquotedFurnishingNote(project,lang),tableNote=unquotedTableProfileNote(project,lang),sectionalNote=unquotedSectionalHandNote(project,lang),upholsteryNote=unquotedUpholsteryProfileNote(project,lang),glazingNote=unquotedGlazingProfileNote(project,lang),shelfPositionNote=unquotedShelfPositionNote(project,lang),laundryNote=laundryApplianceNote(project,lang),doorHingeNote=unquotedDoorHingeNote(project,lang),handleSystemNote=unquotedHandleSystemNote(project,lang),railPositionNote=unquotedRailPositionNote(project,lang),shelfThicknessNote=unquotedShelfThicknessNote(project,lang),drawerOpeningNote=unquotedDrawerOpeningNote(project,lang),partitionNote=unquotedPartitionNote(project,lang),backNote=unquotedBackThicknessNote(project,lang),plinthNote=unquotedPlinthNote(project,lang),claddingNote=unquotedCladdingNote(project,lang),floatingMediaNote=unquotedFloatingMediaNote(project,lang),dressingIslandNote=unquotedDressingIslandNote(project,lang),shoeStorageNote=unquotedShoeStorageNote(project,lang),blindCornerNote=unquotedBlindCornerNote(project,lang),roomDividerNote=unquotedRoomDividerNote(project,lang),platformBedNote=unquotedPlatformBedNote(project,lang),incomplete=!!(slidingNote||lightingNote||furnishingNote||tableNote||sectionalNote||upholsteryNote||glazingNote||shelfPositionNote||laundryNote||doorHingeNote||handleSystemNote||railPositionNote||shelfThicknessNote||drawerOpeningNote||partitionNote||backNote||plinthNote||claddingNote||floatingMediaNote||dressingIslandNote||shoeStorageNote||blindCornerNote||roomDividerNote||platformBedNote||estimate?.excludedItems?.length||hasUnquotedOptions(estimate)||pieces.some(p=>CATALOG.some(c=>c.type===p?.type&&c.priceStatus)));
  const total = typeof estimate === 'number' ? estimate : estimate?.total;
  const milli = Math.round(total * 1000);
  if (Number.isFinite(total) && total >= 0 && Number.isSafeInteger(milli) && Math.abs(total-milli/1000)<1e-8) {
    const dinar = Math.floor(milli / 1000), fils = milli % 1000;
    if (ar) text += ` ${incomplete?'المجموع الجزئي الإرشادي للعناصر المسعّرة':'التقدير الإرشادي'}: ${n.format(dinar)} دينار أردني${fils ? ' و' + n.format(fils) + ' فلس' : ''}. ليس عرض سعر نهائياً.`;
    else text += ` ${incomplete?'Illustrative priced subtotal':'Illustrative estimate'}: ${n.format(dinar)} Jordanian dinars${fils ? ' and ' + n.format(fils) + ' fils' : ''}. Not a final quotation.`;
  } else text += ar ? ' لا يوجد تقدير إرشادي متاح.' : ' No illustrative estimate is available.';
  const budgetNote=designBudgetNote(project,{lang,estimate,budgetJOD,incomplete});if(budgetNote)text += ' '+budgetNote;
  if(slidingNote)text += ' '+slidingNote;
  if(lightingNote)text += ' '+lightingNote;
  if(furnishingNote)text += ' '+furnishingNote;
  if(tableNote)text += ' '+tableNote;
  if(sectionalNote)text += ' '+sectionalNote;
  if(upholsteryNote)text += ' '+upholsteryNote;
  if(glazingNote)text += ' '+glazingNote;
  if(shelfPositionNote)text += ' '+shelfPositionNote;
  if(doorHingeNote)text += ' '+doorHingeNote;
  if(handleSystemNote)text += ' '+handleSystemNote;
  if(railPositionNote)text += ' '+railPositionNote;
  if(shelfThicknessNote)text += ' '+shelfThicknessNote;
  if(drawerOpeningNote)text += ' '+drawerOpeningNote;
  if(partitionNote)text += ' '+partitionNote;
  if(backNote)text += ' '+backNote;
  if(plinthNote)text += ' '+plinthNote;
  if(claddingNote)text += ' '+claddingNote;
  if(floatingMediaNote)text += ' '+floatingMediaNote;
  if(dressingIslandNote)text += ' '+dressingIslandNote;
  if(shoeStorageNote)text += ' '+shoeStorageNote;
  if(blindCornerNote)text += ' '+blindCornerNote;
  if(roomDividerNote){text += ' '+roomDividerNote;const clearance=roomDividerClearanceNote(project,lang);if(clearance)text+=' '+clearance;}
  if(platformBedNote){text += ' '+platformBedNote;const clearance=platformBedClearanceNote(project,lang);if(clearance)text+=' '+clearance;}
  if(laundryNote)text += ' '+laundryNote;
  const exclusions=Array.isArray(estimate?.excludedItems)?estimate.excludedItems:[];
  if(exclusions.length){
    const fridge=exclusions.filter(x=>x?.type==='fridge'&&x.reason==='APPLIANCE_SUPPLY_EXCLUDED').length,oven=exclusions.filter(x=>x?.type==='oven-tower'&&x.reason==='OVEN_SUPPLY_EXCLUDED').length,hob=exclusions.filter(x=>x?.type==='hob-base'&&x.reason==='COOKTOP_SUPPLY_EXCLUDED').length,dishwasher=exclusions.filter(x=>x?.type==='dishwasher'&&x.reason==='DISHWASHER_SUPPLY_EXCLUDED').length,laundry=exclusions.filter(x=>(x?.type==='washer-space'&&x.reason==='WASHER_SUPPLY_EXCLUDED')||(x?.type==='dryer-space'&&x.reason==='DRYER_SUPPLY_EXCLUDED')).length,cladding=exclusions.filter(x=>x?.type==='wall-cladding'&&x.reason==='FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED').length,floatingMedia=exclusions.filter(x=>x?.type==='floating-media'&&x.reason==='FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED').length,dressingIsland=exclusions.filter(x=>x?.type==='dressing-island'&&x.reason==='DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED').length,shoeStorage=exclusions.filter(x=>x?.type==='shoe-storage'&&x.reason==='SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED').length,blindCorner=exclusions.filter(x=>x?.type==='blind-corner-base'&&x.reason==='BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED').length,roomDivider=exclusions.filter(x=>x?.type==='room-divider'&&x.reason==='ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED').length,platformBed=exclusions.filter(x=>x?.type==='platform-bed'&&x.reason==='PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED').length,other=exclusions.length-fridge-oven-hob-dishwasher-(laundryNote?laundry:0)-(claddingNote?cladding:0)-(floatingMediaNote?floatingMedia:0)-(dressingIslandNote?dressingIsland:0)-(shoeStorageNote?shoeStorage:0)-(blindCornerNote?blindCorner:0)-(roomDividerNote?roomDivider:0)-(platformBedNote?platformBed:0);
    const notes=[];
    if(fridge)notes.push(ar?`توريد الثلاجات غير مشمول: ${n.format(fridge)}`:`Refrigerator supply excluded: ${n.format(fridge)}`);
    if(oven)notes.push(ar?`توريد الأفران غير مشمول (الخزائن فقط): ${n.format(oven)}`:`Oven appliance supply excluded (cabinet only): ${n.format(oven)}`);
    if(hob)notes.push(ar?`توريد أسطح الطبخ غير مشمول (الخزائن فقط): ${n.format(hob)}`:`Cooktop appliance supply excluded (cabinet only): ${n.format(hob)}`);
    if(dishwasher)notes.push(ar?`توريد غسالات الصحون غير مشمول (سطح العمل فقط): ${n.format(dishwasher)}`:`Dishwasher appliance supply excluded (worktop only): ${n.format(dishwasher)}`);
    if(other)notes.push(ar?`عناصر أخرى مستثناة: ${n.format(other)}`:`Other excluded items: ${n.format(other)}`);
    if(notes.length||!roomDividerNote&&!platformBedNote)text += ' '+notes.join(ar?'، ':'. ')+'.';
  }
  return text;
}


// Focused selected model readout. Recompute the actual line quote, never
// read external text, project names or component IDs. No activation on select.
export function selectedFurnitureSpeechSummary(project,{selectedId,lang='en'}={}){
  const p=Array.isArray(project?.pieces)?project.pieces.find(x=>x.id===selectedId):null;
  if(!p)return '';
  let q;try{q=modelEstimate(project);}catch{return '';}
  const item=q.items.find(x=>x.id===p.id);if(!item)return '';
  const ar=localeFor(lang)==='ar-JO',n=new Intl.NumberFormat(ar?'ar-JO':'en-JO',{useGrouping:false,maximumFractionDigits:0});
  const finish={walnut:['Warm walnut','جوز دافئ'],oak:['Natural oak','سنديان طبيعي'],white:['Ivory','عاجي'],sage:['Sage','أخضر هادئ'],charcoal:['Charcoal','فحمي'],sand:['Sand','رملي']}[String(p.finish).replace(/^m-/,'')];
  const [w,d,h]=[p.w,p.d,p.h].map(v=>n.format(v));
  const label=pieceDisplayLabel(p,lang),localRotation=n.format(p.rotation||0);
  let text=ar?`القطعة المحددة: ${label}. العرض ${w} مليمتر، العمق ${d} مليمتر، الارتفاع ${h} مليمتر. دوران النموذج ${localRotation} درجة.`:`Selected furniture: ${label}. Width ${w} millimetres, depth ${d} millimetres, height ${h} millimetres. Model rotation ${localRotation} degrees.`;
  if(p.type==='wall'){const y=n.format(p.y??1450);text+=' '+(ar?`ارتفاع الحافة السفلية عن أرض الغرفة ${y} مليمتر؛ يلزم التحقق من التثبيت الفعلي.`:`Bottom elevation above room floor ${y} millimetres; actual mounting requires verification.`);}
  if(finish)text+=' '+(ar?`تشطيب النموذج: ${finish[1]}.`:`Model finish: ${finish[0]}.`);
  const i=interiorFor(p);
  if(i&&p.type!=='room-divider'){const fronts={hinged:['hinged','مفصلية'],open:['open','مفتوحة'],glass:['glass','زجاجية'],sliding:['sliding','سحّابة'],'sliding-mirror':['mirrored sliding','سحّابة مرايا']},hanging={none:['none','بدون تعليق'],short:['short','قصير'],long:['long','طويل']};text+=' '+(ar?`الواجهة: ${fronts[i.front][1]}؛ الرفوف ${n.format(i.shelves)}، الأدراج ${n.format(i.drawers)}، التعليق ${hanging[i.hanging][1]}.`:`Front: ${fronts[i.front][0]}; shelves ${n.format(i.shelves)}, drawers ${n.format(i.drawers)}, hanging ${hanging[i.hanging][0]}.`);}
  const ops=cabinetOperationPlan(p);
  if(ops.supported)text+=' '+(ar?`أجزاء المعاينة الفردية في النموذج: الأبواب ${n.format(ops.doors.length)}، الأدراج ${n.format(ops.drawers.length)}. المعاينة تصورية؛ يلزم التحقق من الخلوص والإكسسوارات الفعلية.`:`Individually inspectable model parts: doors ${n.format(ops.doors.length)}, drawers ${n.format(ops.drawers.length)}. Conceptual inspection only; actual clearance and hardware require verification.`);
  const one={kind:project.kind,room:project.room,pieces:[p]},notes=[unquotedSlidingFrontNote,unquotedLightingNote,unquotedTableProfileNote,unquotedSectionalHandNote,unquotedUpholsteryProfileNote,unquotedGlazingProfileNote,unquotedShelfPositionNote,unquotedDoorHingeNote,unquotedHandleSystemNote,unquotedRailPositionNote,unquotedShelfThicknessNote,unquotedDrawerOpeningNote,unquotedPartitionNote,unquotedBackThicknessNote,unquotedPlinthNote,unquotedCladdingNote,unquotedFloatingMediaNote,unquotedDressingIslandNote,unquotedShoeStorageNote,unquotedBlindCornerNote,unquotedRoomDividerNote,unquotedPlatformBedNote,unquotedFurnishingNote,laundryApplianceNote].map(fn=>fn(one,lang)).filter(Boolean);
  const incomplete=notes.length||item.priceStatus||Object.keys(item).some(k=>k.endsWith('PriceStatus')&&String(item[k]).startsWith('unquoted'));
  if(item.priceStatus==='excluded'&&p.type==='wall-cladding')text+=' '+(ar?'توريد الكسوة وتركيبها غير مسعّر.':'Cladding supply and installation are unquoted.');
  else if(item.priceStatus==='excluded'&&p.type==='floating-media')text+=' '+(ar?'توريد الخزانة المعلقة وتركيبها غير مسعّر.':'Floating cabinet supply and installation are unquoted.');
  else if(item.priceStatus==='excluded'&&p.type==='dressing-island')text+=' '+(ar?'توريد جزيرة غرفة الملابس وتركيبها غير مسعّر.':'Dressing island supply and installation are unquoted.');
  else if(item.priceStatus==='excluded'&&p.type==='shoe-storage')text+=' '+(ar?'توريد خزانة الأحذية وتركيبها غير مسعّر.':'Shoe cabinet supply and installation are unquoted.');
  else if(item.priceStatus==='excluded'&&p.type==='blind-corner-base')text+=' '+(ar?'توريد خزانة الزاوية العمياء وتركيبها غير مسعّر.':'Blind corner cabinet supply and installation are unquoted.');
  else if(item.priceStatus==='excluded'&&p.type==='room-divider')text+=' '+(ar?'توريد فاصل الغرفة وتركيبه غير مسعّر.':'Room divider supply and installation are unquoted.');
  else if(item.priceStatus==='excluded'&&p.type==='platform-bed')text+=' '+(ar?'توريد سرير المنصة وتركيبه غير مسعّر.':'Platform bed supply and installation are unquoted.');
  else if(item.priceStatus==='excluded')text+=' '+(ar?'حيز مخصص غير مسعّر؛ توريد الجهاز غير مشمول.':'Unpriced space allowance; appliance supply is excluded.');
  else{const m=exactMilli(item.amount);if(m!==null){const d=Math.floor(m/1000),f=m%1000;const money=ar?n.format(d)+' دينار أردني'+(f?' و'+n.format(f)+' فلس':''):n.format(d)+' Jordanian dinars'+(f?' and '+n.format(f)+' fils':'');text+=' '+(ar?`${incomplete?'مرجع سعري جزئي للقطعة':'تقدير إرشادي للقطعة'}: ${money}. ليس عرض سعر نهائياً.`:`${incomplete?'Partial priced reference for this piece':'Illustrative estimate for this piece'}: ${money}. Not a final quotation.`);}}
  if(item.priceStatus==='cabinet-only')text+=' '+(ar?'السعر للخزانة فقط؛ الجهاز غير مشمول.':'Cabinet only; appliance supply is excluded.');
  if(item.priceStatus==='worktop-only')text+=' '+(ar?'السعر لسطح العمل فقط؛ الجهاز غير مشمول.':'Worktop only; appliance supply is excluded.');
  if(notes.length)text+=' '+notes.join(' ');
  if(p.type==='room-divider'){const clearance=roomDividerClearanceNote(project,lang,p.id);if(clearance)text+=' '+clearance;}
  if(p.type==='platform-bed'){const clearance=platformBedClearanceNote(project,lang,p.id);if(clearance)text+=' '+clearance;}
  return text;
}


export function createVoice({ onTranscript = () => {}, onStatus = () => {}, requestConsent } = {}) {
  const w = globalThis.window;
  const doc = w?.document || globalThis.document;
  const Recognition = w?.SpeechRecognition || w?.webkitSpeechRecognition;
  const synthesis = w?.speechSynthesis;
  const Utterance = w?.SpeechSynthesisUtterance;
  const supported = typeof Recognition === 'function';
  let disposed = false, recognition = null, utterance = null;
  let recognitionEpoch = 0, speechEpoch = 0, consentPending = false, speechPaused = false, speechWatch = null;

  const status = (state, detail) => { if (!disposed) onStatus(state, detail); };
  function cancelRecognition() {
    recognitionEpoch++;
    const old = recognition;
    recognition = null;
    if (old) {
      old.onstart = old.onresult = old.onerror = old.onend = null;
      try { old.abort(); } catch { /* Already ended. */ }
    }
  }
  function clearSpeechWatch() {
    if(speechWatch!==null){clearTimeout(speechWatch);speechWatch=null;}
  }
  function cancelSpeech() {
    clearSpeechWatch();speechEpoch++;
    const old = utterance, wasPaused=speechPaused||synthesis?.paused===true;
    utterance = null; speechPaused=false;
    if (old) {
      old.onstart = old.onend = old.onerror = null;
      try {
        synthesis.cancel();
        // Some engines retain the paused queue flag after cancel. Clear that
        // flag only after cancellation succeeded and the queue is empty;
        // never resume a possibly still queued utterance.
        if(wasPaused&&synthesis.paused===true&&synthesis.pending===false&&synthesis.speaking===false)synthesis.resume();
      } catch { /* Already ended or unavailable. */ }
    }
  }
  function stop() {
    if (disposed) return false;
    cancelRecognition(); cancelSpeech();
    status('idle');
    return true;
  }
  function confirmMicrophone(lang) {
    const ar = lang === 'ar-JO';
    const message = ar
      ? 'قد يرسل متصفحك تسجيل صوتك إلى خدمة التعرّف على الكلام التابعة له. لن يرسل تطبيق إلكا الصوت إلى مزوّد الذكاء الاصطناعي، ولن يرسل النص تلقائياً. هل عمرك 18 سنة أو أكثر وتوافق على استخدام الميكروفون لهذا التسجيل فقط؟ لا تُملي بيانات شخصية أو حساسة.'
      : 'Your browser may send your audio to its speech recognition service. ELKA itself does not send the audio to an AI provider or submit the transcript automatically. Are you 18 or older and do you agree to microphone use for this recording only? Do not dictate personal or sensitive information.';
    try {
      const approve = requestConsent || (typeof w?.confirm === 'function' ? w.confirm.bind(w) : null);
      return typeof approve === 'function' && approve(message, lang) === true;
    } catch { return false; }
  }
  function start(lang = 'en') {
    if (disposed) return false;
    if (!supported) { status('unsupported'); return false; }
    if (doc?.hidden) { status('idle'); return false; }
    if (recognition || consentPending) return false;
    const locale = localeFor(lang), consentEpoch=recognitionEpoch;
    consentPending=true;
    let approved=false;
    try { approved=confirmMicrophone(locale); } finally { consentPending=false; }
    // Stop/navigation/speech during the consent prompt cancels this exact
    // attempt. An affirmative return must never resurrect the old recording.
    if (disposed || doc?.hidden || recognition || recognitionEpoch!==consentEpoch) return false;
    if (!approved) { status('consent-required'); return false; }
    cancelSpeech();
    const epoch = ++recognitionEpoch;
    let r;
    try {
      r = new Recognition();
      recognition = r;
      r.lang = locale;
      r.continuous = false;
      r.interimResults = false;
      r.maxAlternatives = 1;
      let delivered = false;
      const current = () => !disposed && recognition === r && recognitionEpoch === epoch;
      r.onstart = () => { if (current()) status('listening', locale); };
      r.onresult = event => {
        if (!current() || delivered) return;
        const final = Array.from(event.results || [])
          .filter(result => result.isFinal)
          .map(result => String(result[0]?.transcript || '').trim())
          .filter(Boolean).join(' ');
        if (!final) return;
        delivered = true;
        // Terminate this mic session before calling user code; no auto-restart.
        cancelRecognition();
        const endedEpoch=recognitionEpoch;
        status('idle');
        if (!disposed && !doc?.hidden && recognitionEpoch===endedEpoch && !recognition) onTranscript(final, { lang: locale, final: true });
      };
      r.onerror = event => {
        if (!current()) return;
        cancelRecognition();
        status('error', event?.error || 'recognition-error');
      };
      r.onend = () => {
        if (!current()) return;
        cancelRecognition();
        status('idle');
      };
      status('starting', locale);
      if (!current()) return false;
      r.start();
      return true;
    } catch {
      cancelRecognition();
      status('error', 'recognition-start');
      return false;
    }
  }
  function speak(text, lang = 'en') {
    if (disposed || doc?.hidden) return false;
    const content = String(text || '').trim();
    if (!content) return false;
    if (!synthesis || typeof Utterance !== 'function') { status('speech-unavailable'); return false; }
    const locale = localeFor(lang), voice = localVoiceFor(synthesis, locale);
    if (!voice) { status('speech-unavailable'); return false; }
    if(synthesis.paused===true&&!utterance){status('error','speech-paused');return false;}
    // Half-duplex: reject all late STT events before speech begins.
    cancelRecognition(); cancelSpeech();
    if(synthesis.paused===true){status('error','speech-paused');return false;}
    const epoch = ++speechEpoch;
    try {
      const u = new Utterance(content);
      utterance = u;
      u.lang = voice.lang; u.voice = voice;
      const current = () => !disposed && utterance === u && speechEpoch === epoch;
      let started=false,waitTicks=0,idleTicks=0;
      u.onstart = () => { if(current())started=true; };
      u.onend = () => { if (current()) { clearSpeechWatch();if(speechPaused)cancelSpeech();else utterance=null; status('idle'); } };
      u.onerror = event => { if (current()) { clearSpeechWatch();if(speechPaused)cancelSpeech();else utterance=null; status('error', event?.error || 'speech-error'); } };
      // Some native engines silently refuse autoplay or omit terminal events.
      // Only inspect the device queue when both native flags are supported.
      // Never retry playback, resubmit text, resume a paused reply, or use
      // a remote voice. Leave the transcript usable if the device refuses.
      const checkSpeech=()=>{
        if(!current())return;
        if(!speechPaused&&synthesis.paused!==true){
          if(synthesis.speaking===true){started=true;idleTicks=0;}
          else if(started&&synthesis.speaking===false&&synthesis.pending===false){
            if(++idleTicks>=3){cancelSpeech();status('idle');return;}
          }else idleTicks=0;
          if(!started&&++waitTicks>=12){cancelSpeech();status('error','speech-start-timeout');return;}
        }
        watchSpeech();
      };
      const watchSpeech=()=>{
        speechWatch=setTimeout(checkSpeech,1000);speechWatch?.unref?.();
      };
      status('speaking', locale);
      if (!current()) return false;
      synthesis.speak(u);
      if(current()&&typeof synthesis.speaking==='boolean'&&typeof synthesis.pending==='boolean')watchSpeech();
      return true;
    } catch {
      cancelSpeech(); status('error', 'speech-start'); return false;
    }
  }
  const supportsPause=()=>!disposed&&typeof synthesis?.pause==='function'&&typeof synthesis?.resume==='function'&&typeof synthesis?.paused==='boolean';
  function changePause(next){
    if(!supportsPause()||doc?.hidden||!utterance||speechPaused===next)return false;
    const current=utterance,epoch=speechEpoch;
    try{
      if(next)synthesis.pause();else synthesis.resume();
      if(disposed||utterance!==current||speechEpoch!==epoch)return false;
      // Only expose a paused/resumed state when the native engine confirms
      // its queue flag; never emulate resume by submitting text again.
      if(synthesis.paused!==next){cancelSpeech();status('error','speech-pause-state');return false;}
      speechPaused=next;status(next?'paused':'speaking',current.lang);return true;
    }catch{
      if(!disposed&&utterance===current&&speechEpoch===epoch){cancelSpeech();status('error','speech-pause');}
      return false;
    }
  }
  const hide = () => { if (doc?.hidden) stop(); };
  const leave = () => stop();
  doc?.addEventListener?.('visibilitychange', hide);
  w?.addEventListener?.('pagehide', leave);
  function dispose() {
    if (disposed) return;
    cancelRecognition(); cancelSpeech(); disposed = true;
    doc?.removeEventListener?.('visibilitychange', hide);
    w?.removeEventListener?.('pagehide', leave);
  }
  return { supported, supportsLocalSpeech:lang=>!disposed&&typeof Utterance==='function'&&!!localVoiceFor(synthesis,lang), start, stop, speak, supportsPause, pause:()=>changePause(true), resume:()=>changePause(false), dispose };
}

// Public UI for accessibility: there is no microphone method in this object.
// Explicit button clicks only; do not auto-read on render or project changes.
export function createLocalReader({onStatus=()=>{},onAvailability=()=>{}}={}) {
  const speech=createVoice({onStatus,requestConsent:()=>false});
  const synthesis=globalThis.window?.speechSynthesis;
  let disposed=false;
  const available=lang=>!disposed&&speech.supportsLocalSpeech(lang);
  const changed=()=>{if(!disposed)onAvailability({en:available('en'),ar:available('ar')});};
  synthesis?.addEventListener?.('voiceschanged',changed);
  return {
    available,
    supportsPause:()=>!disposed&&speech.supportsPause(),
    pause:()=>!disposed&&speech.pause(),
    resume:()=>!disposed&&speech.resume(),
    readDesign(project,options={}){
      if(disposed)return false;
      const summary=designSpeechSummary(project,options);
      if(!summary){onStatus('summary-unavailable');return false;}
      return speech.speak(summary,options.lang);
    },
    readSelected(project,options={}){
      if(disposed)return false;const summary=selectedFurnitureSpeechSummary(project,options);if(!summary){onStatus('summary-unavailable');return false;}return speech.speak(summary,options.lang);
    },
    stop:()=>speech.stop(),
    dispose(){if(disposed)return;disposed=true;synthesis?.removeEventListener?.('voiceschanged',changed);speech.dispose();}
  };
}
