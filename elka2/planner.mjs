// Deterministic design proposals for measured rooms, not model-generated AI.
import {newProject,applyEdit,validate,estimate,CATALOG,bounds} from './model.mjs';

const styles={warm:['oak','walnut'],minimal:['white','oak'],luxury:['walnut','charcoal']};
const types=new Map(CATALOG.map(c=>[c.type,c]));
const invalid=()=>{throw new Error('Enter a supported room type, style and whole millimetre dimensions.');};
function validateBrief(b){
  if(!b||typeof b!=='object'||Array.isArray(b)||!Object.keys(b).every(k=>['kind','w','d','h','budget','style'].includes(k))||
    !['kitchen','wardrobe','bedroom'].includes(b.kind)||!Object.hasOwn(styles,b.style)||
    !['w','d','h'].every(k=>Number.isSafeInteger(b[k]))||
    b.w<1000||b.w>20000||b.d<1000||b.d>20000||b.h<1800||b.h>6000||
    (b.budget!==undefined&&(!Number.isFinite(b.budget)||b.budget<=0||b.budget>100000000)))invalid();
}
const item=(type,x,z,opts={})=>{const c=types.get(type);return {type,x,z,w:c.w,d:c.d,h:c.h,rotation:0,...(type==='wall'?{y:1450}:{}),...opts};};
const floor=p=>p.pieces.filter(c=>(c.y??0)===0&&c.type!=='wall');
function clearances(p,component,min=1000){
  const r=p.room,b=bounds(component),others=floor(p).filter(c=>c.id!==component.id).map(bounds);
  const g={north:b.z,south:r.d-b.z-b.d,west:b.x,east:r.w-b.x-b.w};
  for(const o of others){
    if(o.x<b.x+b.w&&b.x<o.x+o.w){
      if(o.z+o.d<=b.z)g.north=Math.min(g.north,b.z-o.z-o.d);
      if(o.z>=b.z+b.d)g.south=Math.min(g.south,o.z-b.z-b.d);
    }
    if(o.z<b.z+b.d&&b.z<o.z+o.d){
      if(o.x+o.w<=b.x)g.west=Math.min(g.west,b.x-o.x-o.w);
      if(o.x>=b.x+b.w)g.east=Math.min(g.east,o.x-b.x-b.w);
    }
  }
  return Object.entries(g).map(([side,gapMm])=>({component:component.id,side,gapMm,planningMinimumMm:min,meetsPlanningMinimum:gapMm>=min}));
}
function build(brief,id,label,labelAr,description,descriptionAr,components,reviewFn){
  try{
    let p=newProject(brief.kind);
    for(const c of [...p.pieces])p=applyEdit(p,{op:'remove',id:c.id});
    p=applyEdit(p,{op:'room',patch:{w:brief.w,d:brief.d,h:brief.h}});
    p.name=label;
    const palette=styles[brief.style];
    components.forEach((c,i)=>{p=applyEdit(p,{op:'add',piece:{id:'piece-'+(i+1),finish:c.accent?palette[1]:palette[0],...Object.fromEntries(Object.entries(c).filter(([k])=>k!=='accent'))}});});
    if(!p.pieces.length||validate(p).length)return null;
    const review=reviewFn(p);
    if(!review)return null;
    const price=estimate(p),budget=brief.budget??null;
    return {id,label,labelAr,description,descriptionAr,project:p,estimate:price,
      review:{...review,withinBudget:budget===null?null:price.total<=budget,
        budgetJOD:budget,aboveBudgetJOD:budget===null?null:Math.max(0,Math.round((price.total-budget)*100)/100),
        factoryApproved:false,provisional:true,notice:'Planning clearances are concept checks only. Door/window openings, services, installation, appliance access and actual manufacturing require designer review.',
        noticeAr:'المسافات التخطيطية مبدئية فقط. يجب على المصمم التحقق من الفتحات والخدمات والتركيب والأجهزة والتصنيع.'}};
  }catch(error){if(error instanceof TypeError)throw error;return null;}
}
const pass=(gapMm,min=1000)=>({side:'working-passage',gapMm,planningMinimumMm:min,meetsPlanningMinimum:gapMm>=min});
function kitchen(b){
  if(b.w<2300||b.d<1700)return [];
  const run=[item('drawer',0,0),item('sink',800,0),item('base',1700,0)];
  if(b.w>=2900&&b.h>=2150)run.push(item('tall',2300,0,{accent:true}));
  if(b.h>=2170){run.push(item('wall',0,0));run.push(item('wall',800,0));}
  const option=(...args)=>build(b,...args);
  const out=[option('wall','Compact working wall','جدار عمل متكامل','A single working run leaves an open central floor.','خط عمل واحد يترك مساحة وسطية مفتوحة.',run,
    p=>({clearances:[pass(p.room.d-600,1100)],topology:'single-wall',storageCount:p.pieces.filter(c=>c.type!=='sink').length}))];
  if(b.d>=2300){
    const opposite=[item('base',0,b.d-600,{rotation:180,accent:true}),item('drawer',600,b.d-600,{rotation:180})];
    if(b.w>=2300&&b.h>=2150)opposite.push(item('tall',1400,b.d-600,{rotation:180,accent:true}));
    out.push(option('galley','Double-run galley','مطبخ بخطين متوازيين','Opposing storage and working runs share a central aisle.','خطا عمل وتخزين متقابلان مع ممر وسطي.',[...run,...opposite],
      p=>({clearances:[pass(p.room.d-1200,1100)],topology:'galley',storageCount:p.pieces.filter(c=>c.type!=='sink').length})));
  }
  if(b.w>=3800&&b.d>=3600){
    const island=item('island',Math.floor((b.w-1800)/2),1700,{accent:true});
    out.push(option('island','Island-focused layout','توزيع مع جزيرة وسطية','An independent island adds an editable preparation/storage component with walking floor around it.','جزيرة مستقلة تضيف وحدة عمل وتخزين قابلة للتعديل مع ممرات حولها.',[...run,island],p=>{
      const i=p.pieces.find(c=>c.type==='island'),aisles=clearances(p,i,1000);
      if(aisles.some(c=>!c.meetsPlanningMinimum)||aisles.find(c=>c.side==='north').gapMm<1100)return null;
      // North side fronts the 600 mm work run.
      const north=aisles.find(c=>c.side==='north');north.planningMinimumMm=1100;
      return {clearances:aisles,topology:'island',storageCount:p.pieces.filter(c=>c.type!=='sink').length};
    }));
  }
  return out.filter(Boolean);
}
function wardrobe(b){
  if(b.w<1200||b.d<1600||b.h<1900)return [];
  const h=Math.min(2400,b.h-50),w=item('wardrobe',0,0,{h});
  const bank=[w];if(b.w>=2100)bank.push(item('shelving',1200,0,{h:Math.min(2200,b.h-50),accent:true}));
  if(b.w>=3300)bank.push(item('wardrobe',2100,0,{h}));
  const out=[build(b,'linear','Single-wall storage','تخزين على جدار واحد','Closed wardrobe with open shelves where the measured wall allows.','خزانة مغلقة مع رفوف مفتوحة حيث تسمح القياسات.',bank,p=>({clearances:[pass(p.room.d-600)],topology:'single-wall',storageCount:p.pieces.length}))];
  if(b.w>=1800&&b.d>=2800){
    const side=item('wardrobe',0,600,{rotation:90,h,accent:true});
    out.push(build(b,'corner','Corner dressing layout','توزيع خزانة زاوية','Two perpendicular cabinet runs form an editable dressing area.','خطا خزائن متعامدان يشكلان منطقة ملابس قابلة للتعديل.',[...bank,side],
      p=>({clearances:[pass(p.room.w-600),pass(p.room.d-1800)],topology:'L-shape',storageCount:p.pieces.length})));
  }
  if(b.d>=2200){
    const opposite=item('wardrobe',0,b.d-600,{rotation:180,h,accent:true});
    out.push(build(b,'double','Opposing wardrobe banks','خزائن متقابلة','Cabinet banks face each other across a measured central passage.','صفا خزائن متقابلان مع ممر وسطي محسوب.',[...bank,opposite],
      p=>({clearances:[pass(p.room.d-1200)],topology:'opposing-banks',storageCount:p.pieces.length})));
  }
  return out.filter(Boolean);
}
function bedroom(b){
  const out=[];
  // Actual editable bed platform catalogue footprint: 1900 × 2100.
  if(b.w>=3100&&b.d>=2700){
    const x=Math.floor((b.w-1900)/2),bed=item('bed',x,0,{accent:true});
    const bedsides=[item('bedside',x-550,0),item('bedside',x+1900,0)];
    const basic=[bed,...bedsides];
    out.push(build(b,'rest','Balanced bedroom','غرفة نوم متوازنة','A centred editable bed with two compact bedside cabinets.','سرير في الوسط مع وحدتي كومدينة.',basic,p=>({clearances:[pass(p.room.d-2100,600)],topology:'centred-bed',storageCount:2})));
    if(b.d>=3600){
      const wardrobe=item('wardrobe',Math.floor((b.w-1200)/2),b.d-600,{rotation:180,h:Math.min(2400,b.h-50)});
      out.push(build(b,'storage','Bedroom with wardrobe wall','غرفة نوم مع جدار خزائن','The bed faces a separate wardrobe bank with walking space between.','السرير يقابل خزانة مستقلة مع ممر بينهما.',[...basic,wardrobe],
        p=>({clearances:[pass(p.room.d-2700,900)],topology:'bed-and-opposing-storage',storageCount:3})));
    }
  }
  if(b.w>=3700&&b.d>=3100){
    const z=Math.floor((b.d-1900)/2),bed=item('bed',b.w-2100,z,{rotation:90,accent:true});
    const table=item('bedside',b.w-400,z-550,{rotation:90});
    const desk=item('desk',0,Math.floor((b.d-1600)/2),{rotation:90});
    // Side table bounds are rotated; the 400 mm head-side footprint fits east wall.
    out.push(build(b,'suite','Side-oriented bedroom studio','غرفة نوم مع مكتب','A rotated bed and separate editable desk divide rest and work zones.','سرير باتجاه جانبي ومكتب مستقل لمنطقتي النوم والعمل.',[bed,table,desk],
      p=>({clearances:[pass(p.room.w-2800,900)],topology:'rotated-bed-work-zone',storageCount:2})));
  }
  return out.filter(Boolean);
}
export function planOptions(brief){
  validateBrief(brief);
  const candidates=brief.kind==='kitchen'?kitchen(brief):brief.kind==='wardrobe'?wardrobe(brief):bedroom(brief);
  return candidates.filter(o=>o.review.clearances.every(c=>c.meetsPlanningMinimum)).slice(0,3);
}
