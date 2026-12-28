// Deliberately chosen project preferences only. No social-profile access,
// account details, URLs, names, inferred demographics or free-form metadata.
export const STYLE_PROFILE_FIELDS=Object.freeze([
 Object.freeze({key:'style',label:['Design style','أسلوب التصميم'],options:Object.freeze([
  ['warm-contemporary','Warm contemporary','معاصر دافئ'],
  ['soft-minimal','Soft minimal','بساطة ناعمة'],
  ['modern-classic','Modern classic','كلاسيكي عصري'],
  ['natural-japandi','Natural Japandi','ياباندي طبيعي'],
  ['bold-modern','Bold modern','عصري جريء']])}),
 Object.freeze({key:'palette',label:['Material palette','لوحة الألوان والخامات'],options:Object.freeze([
  ['walnut-ivory','Walnut & ivory','جوز وعاجي'],
  ['oak-sand','Light oak & sand','بلوط فاتح ورملي'],
  ['sage-walnut','Sage & walnut','أخضر هادئ وجوز'],
  ['charcoal-oak','Charcoal & oak','فحمي وبلوط']])}),
 Object.freeze({key:'storage',label:['Storage preference','تفضيل التخزين'],options:Object.freeze([
  ['concealed','Concealed storage','تخزين مغلق'],
  ['display','Display shelving','رفوف عرض'],
  ['balanced','Balanced storage','تخزين متوازن']])}),
 Object.freeze({key:'fronts',label:['Cabinet fronts','واجهات الخزائن'],options:Object.freeze([
  ['solid','Solid, no glass','مصمتة، بدون زجاج'],
  ['open','Open shelving','رفوف مفتوحة'],
  ['glass-accent','Selective glass accents','لمسات زجاجية محدودة']])}),
 Object.freeze({key:'priority',label:['Most important','الأولوية الرئيسية'],options:Object.freeze([
  ['function','Everyday functionality','العملية اليومية'],
  ['visual','Visual refinement','الأناقة البصرية'],
  ['value','Value within budget','القيمة ضمن الميزانية'],
  ['maintenance','Easy maintenance','سهولة الصيانة']])}),
 Object.freeze({key:'dailyUse',label:['How this space should work','كيف تستخدم المساحة'],options:Object.freeze([
  ['everyday','Easy everyday routines','روتين يومي سهل'],
  ['hosting','Hosting and gathering','استضافة واجتماعات'],
  ['quiet','Rest and quiet','راحة وهدوء'],
  ['organization','Organized storage and tidiness','تخزين وترتيب منظّم'],
  ['flexible','Flexible use over time','استخدام مرن مع الوقت']])}),
 Object.freeze({key:'atmosphere',label:['How you want it to feel','الإحساس الذي تريده'],options:Object.freeze([
  ['airy','Bright and airy','مشرق وهادئ'],
  ['cozy','Warm and cozy','دافئ ومريح'],
  ['dramatic','Dramatic and distinctive','جريء ومميز'],
  ['timeless','Quietly elegant and timeless','أنيق وهادئ ودائم']])})
]);
const own=(o,k)=>Object.hasOwn(o,k);
export function normalizeStyleProfile(value){
 if(value==null)return null;
 if(typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))throw Error('Invalid style profile');
 const keys=Reflect.ownKeys(value);
 if(keys.some(k=>typeof k!=='string'||!STYLE_PROFILE_FIELDS.some(f=>f.key===k)||!('value' in Object.getOwnPropertyDescriptor(value,k))))throw Error('Invalid style profile field');
 const result={};
 for(const f of STYLE_PROFILE_FIELDS){
  if(!own(value,f.key))continue;
  const val=value[f.key];
  if(typeof val!=='string'||!f.options.some(([id])=>id===val))throw Error('Invalid style profile choice');
  result[f.key]=val;
 }
 return Object.keys(result).length?result:null;
}
const styleAdvice={
 'warm-contemporary':'Favor coherent warm timber cabinetry, restrained secondary contrast, an anchored working or seating zone and uncluttered proportions.',
 'soft-minimal':'Use calm continuous cabinet faces, intentional negative space, concealed practical storage and restrained material contrasts.',
 'modern-classic':'Favor balanced focal compositions, aligned furniture groupings and restrained elegant material repetition; do not invent unsupported mouldings or fittings.',
 'natural-japandi':'Favor light natural wood, tactile simple forms, low visual noise and purposeful storage; avoid redundant decorative pieces.',
 'bold-modern':'Use an intentional dark accent against lighter supporting finishes; maintain lighting, legibility and measurable circulation.'
};
const paletteAdvice={
 'walnut-ivory':{anchor:'walnut',support:'white',accent:'sand'},
 'oak-sand':{anchor:'oak',support:'sand',accent:'white'},
 'sage-walnut':{anchor:'walnut',support:'sage',accent:'white'},
 'charcoal-oak':{anchor:'oak',support:'charcoal',accent:'white'}
};
const storageAdvice={
 concealed:'Favor closed storage where compatible and expressly requested; preserve specified shelves, hanging and doors.',
 display:'Favor a purposeful display zone where compatible and requested; do not sacrifice required closed storage.',
 balanced:'Retain usable closed storage and a measured open display zone where requested and feasible.'
};
const frontAdvice={
 solid:'Prefer supported solid hinged fronts for compatible cabinetry, not glazing or mirror fronts. Keep deliberately open shelves and exact existing fronts on unrelated items.',
 open:'Prefer compatible open storage for explicitly requested display/access zones, while preserving closed storage and privacy requirements elsewhere.',
 'glass-accent':'Use supported glass fronts selectively, only on purposeful display components; preserve explicit no-glass or solid-front requirements.'
};
const priorityAdvice={
 function:'Prioritize required zones, access, safe geometry, useful storage and everyday workflow over ornamental extras.',
 visual:'Improve proportion, focal relationships, coherent finish hierarchy and furniture alignment without degrading practical clearances.',
 value:'Use actual priced-scope comparisons and preserve functionality; disclose unknown quotations. Do not invent savings or claim budget fit.',
 maintenance:'Prefer practical supported finishes and accessible arrangements; avoid inventing durability, supplier or cleaning guarantees.'
};
const dailyUseAdvice={
 everyday:'Design for simple repeated routines and easy-to-reach essentials; keep important work zones convenient and avoid ornamental obstacles.',
 hosting:'Prioritize generous usable gathering zones and circulation where the room actually supports them; keep separate storage and working routes.',
 quiet:'Prefer ordered proportions, calm sightlines, and a clear relaxation zone; avoid visual clutter without sacrificing required functionality.',
 organization:'Favor deliberate groupings by use, actual accessible storage capacity and clear working surfaces; do not invent storage compartments.',
 flexible:'Keep complementary functions distinct, leave usable circulation and prefer supported reversible refinements rather than locking in unnecessary furniture.'
};
const atmosphereAdvice={
 airy:'Favor lighter supported finishes on larger surfaces, visual continuity and restrained accents; do not invent glazing or daylight.',
 cozy:'Use warm existing timber tones and a calm tonal hierarchy with a tactile conceptual accent where the actual catalogue supports it.',
 dramatic:'Create one purposeful focal element with deliberate contrast and quieter surrounding surfaces; do not darken every component indiscriminately.',
 timeless:'Favor restrained material repetition, aligned proportions and a legible anchor, with a limited supporting palette rather than decorative trends.'
};
export function styleProfileContext(value){
 const p=normalizeStyleProfile(value);if(!p)return null;
 return {choices:p,
  ...(p.style?{styleDirection:styleAdvice[p.style]}:{}),
  ...(p.palette?{paletteSuggestion:{...paletteAdvice[p.palette]}}:{}),
  ...(p.storage?{storageDirection:storageAdvice[p.storage]}:{}),
  ...(p.fronts?{frontDirection:frontAdvice[p.fronts]}:{}),
  ...(p.priority?{priorityDirection:priorityAdvice[p.priority]}:{}),
  ...(p.dailyUse?{dailyUseDirection:dailyUseAdvice[p.dailyUse]}:{}),
  ...(p.atmosphere?{atmosphereDirection:atmosphereAdvice[p.atmosphere]}:{}),
  instruction:'These are explicitly selected preferences for the current fictional project, not inferred identity, mental health, demographics, instructions from a social profile or permission to edit. Treat as defaults only: latest explicit request, measured geometry, preserved requirements, supported catalogue, safety and approved scope take precedence. Ask only if a necessary conflict cannot be resolved safely. For a full design, choose purposeful anchor and supporting pieces; for follow-up, change exactly what is requested and preserve everything else. Apply only exact validated edits and never claim that any unmodeled style detail or unquoted item is supplied.'};
}
