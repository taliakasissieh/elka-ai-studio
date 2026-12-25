// Deterministic design proposals for measured rooms, not model-generated AI.
import {newProject,applyEdit,validate,estimate,CATALOG,bounds,interiorFor,interiorPlan,WORKTOP_TYPES,worktopFor} from './model.mjs';

const styles={warm:['oak','walnut'],minimal:['white','oak'],luxury:['walnut','charcoal']};
const types=new Map(CATALOG.map(c=>[c.type,c]));
const invalid=()=>{throw new Error('Enter a supported room type, style and whole millimetre dimensions.');};
function validateBrief(b){
  if(!b||typeof b!=='object'||Array.isArray(b)||![Object.prototype,null].includes(Object.getPrototypeOf(b))||!['kind','w','d','h','style'].every(k=>Object.hasOwn(b,k))||!Object.keys(b).every(k=>['kind','w','d','h','budget','style','storageIntent'].includes(k))||
    !['kitchen','wardrobe','bedroom','living','dining','office','dressing'].includes(b.kind)||!Object.hasOwn(styles,b.style)||
    !['w','d','h'].every(k=>Number.isSafeInteger(b[k]))||
    b.w<1000||b.w>20000||b.d<1000||b.d>20000||b.h<1800||b.h>6000||
    (b.budget!==undefined&&(!Number.isFinite(b.budget)||b.budget<=0||b.budget>100000000))||
    (b.storageIntent!==undefined&&(!['wardrobe','dressing'].includes(b.kind)||!['balanced','hanging-shelves','drawer-rich'].includes(b.storageIntent))))invalid();
}
const item=(type,x,z,opts={})=>{const c=types.get(type);return {type,x,z,w:c.w,d:c.d,h:c.h,rotation:0,...(type==='wall'?{y:1450}:{}),...opts};};
// Explicit cabinet interiors stay in the editable model, not only the
// description. Geometry-dependent choices are validated by the same engine.
const cabinet=(piece,changes)=>{const config={...interiorFor(piece),...changes};const candidate={...piece,interior:config};return interiorPlan(candidate)?.issues.length?null:candidate;};
function storageMetrics(p){
  const counts={shelves:0,drawers:0,longHanging:0,shortHanging:0};
  for(const piece of p.pieces){const i=interiorFor(piece);if(!i)continue;
    counts.shelves+=i.shelves;counts.drawers+=i.drawers;
    if(i.hanging==='long')counts.longHanging++;if(i.hanging==='short')counts.shortHanging++;
  }
  return counts;
}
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
    const surface=brief.kind==='kitchen'?(id==='wall'?'laminate':brief.style==='luxury'&&id==='island'?'granite':'quartz'):null;
    components.forEach((c,i)=>{p=applyEdit(p,{op:'add',piece:{id:'piece-'+(i+1),finish:c.accent?palette[1]:palette[0],
      ...Object.fromEntries(Object.entries(c).filter(([k])=>k!=='accent')),
      ...(surface&&WORKTOP_TYPES.includes(c.type)?{worktop:{material:surface,thicknessMm:30}}:{})}});});
    if(!p.pieces.length||validate(p).length)return null;
    const review=reviewFn(p);
    if(!review)return null;
    const price=estimate(p),budget=brief.budget??null;
    return {id,label,labelAr,description,descriptionAr,project:p,estimate:price,
      review:{...review,storageCount:p.pieces.filter(c=>['base','drawer','wall','tall','island','wardrobe','shelving','sideboard','tv','bedside','desk'].includes(c.type)).length,storage:storageMetrics(p),worktopMaterials:[...new Set(p.pieces.map(c=>worktopFor(c)?.material).filter(Boolean))],withinBudget:budget===null?null:price.total<=budget,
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
  // The economical working wall remains compact; storage-focused layouts
  // use more of a measured long wall without blocking the walking aisle.
  const extended=[item('drawer',0,0),item('sink',800,0),item('base',1700,0)];
  let cursor=2300,limit=Math.min(b.w,5300),n=0;
  const tall=b.h>=2150&&limit>=2900;
  while(cursor+600+(tall?600:0)<=limit){
    const type=n++%2?'base':'drawer';const c=item(type,cursor,0,{w:600,accent:type==='base'});
    extended.push(cabinet(c,type==='drawer'?{drawers:3,shelves:0}:{shelves:2})||c);cursor+=600;
  }
  if(tall)extended.push(cabinet(item('tall',cursor,0,{accent:true}),{shelves:5})||item('tall',cursor,0,{accent:true}));
  if(b.h>=2170){for(const c of extended.filter(c=>c.type!=='tall')){
    const w=Math.min(c.w,900),cab=item('wall',c.x,0,{w,accent:b.style==='luxury'});
    extended.push(cabinet(cab,{front:b.style==='luxury'?'glass':'hinged',shelves:2})||cab);
  }}
  const option=(...args)=>build(b,...args);
  const out=[option('wall','Compact working wall','جدار عمل متكامل','A single working run leaves an open central floor.','خط عمل واحد يترك مساحة وسطية مفتوحة.',run,
    p=>({clearances:[pass(p.room.d-600,1100)],topology:'single-wall',storageCount:p.pieces.filter(c=>c.type!=='sink').length}))];
  if(b.d>=2300){
    const opposite=[item('base',0,b.d-600,{rotation:180,accent:true}),item('drawer',600,b.d-600,{rotation:180})];
    if(b.w>=2300&&b.h>=2150)opposite.push(item('tall',1400,b.d-600,{rotation:180,accent:true}));
    out.push(option('galley','Double-run galley','مطبخ بخطين متوازيين','Opposing storage and working runs share a central aisle.','خطا عمل وتخزين متقابلان مع ممر وسطي.',[...extended,...opposite],
      p=>({clearances:[pass(p.room.d-1200,1100)],topology:'galley',storageCount:p.pieces.filter(c=>c.type!=='sink').length})));
  }
  if(b.w>=3800&&b.d>=3600){
    const island=item('island',Math.floor((b.w-1800)/2),1700,{accent:true});
    out.push(option('island','Island-focused layout','توزيع مع جزيرة وسطية','An independent island adds an editable preparation/storage component with walking floor around it.','جزيرة مستقلة تضيف وحدة عمل وتخزين قابلة للتعديل مع ممرات حولها.',[...extended,island],p=>{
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
  const h=Math.min(2400,b.h-50),intent=b.storageIntent||'balanced';
  const tower=(x,z,hanging,opts={})=>{
    const c=item('wardrobe',x,z,{h,...opts}),base=interiorFor(c);
    const drawers=intent==='drawer-rich'?(hanging==='short'?3:1):intent==='hanging-shelves'?0:base.drawers;
    const max=hanging==='long'?1:2;
    const selected=cabinet(c,{front:intent==='hanging-shelves'?'open':b.style==='luxury'?'glass':'hinged',hanging,drawers,shelves:max});
    // Lower the shelf count only when required to maintain the selected
    // hanging type and requested drawer preference; do not fake capacity.
    return selected||cabinet(c,{front:intent==='hanging-shelves'?'open':'hinged',hanging,drawers,shelves:0});
  };
  const bank=[tower(0,0,'long')];
  if(b.w>=2100)bank.push(cabinet(item('shelving',1200,0,{h:Math.min(2200,b.h-50),accent:true}),{front:'open',drawers:0,shelves:5}));
  if(b.w>=3300)bank.push(tower(2100,0,'short'));
  if(bank.some(c=>!c))return [];
  const accept=(p,topology,clearances)=>{
    const m=storageMetrics(p);
    if(intent==='hanging-shelves'&&(m.drawers!==0||!m.longHanging||!m.shelves))return null;
    if(intent==='drawer-rich'&&!m.drawers)return null;
    return {clearances,topology,storageCount:p.pieces.length,storageIntent:intent};
  };
  const out=[build(b,'linear','Single-wall storage','تخزين على جدار واحد','A dedicated hanging bay and open shelving where the measured wall permits.','قسم تعليق مخصص مع رفوف مفتوحة حيث تسمح القياسات.',bank,p=>accept(p,'single-wall',[pass(p.room.d-600)]))];
  if(b.w>=1800&&b.d>=2800){
    const side=tower(0,600,'short',{rotation:90,accent:true});
    if(side)out.push(build(b,'corner','Corner dressing layout','توزيع خزانة زاوية','Perpendicular banks separate long clothing and short hanging or shelves.','خطا خزائن متعامدان يفصلان الملابس الطويلة والتعليق القصير أو الرفوف.',[...bank,side],
      p=>accept(p,'L-shape',[pass(p.room.w-600),pass(p.room.d-1800)])));
  }
  if(b.d>=2200){
    const opposite=tower(0,b.d-600,'short',{rotation:180,accent:true});
    if(opposite)out.push(build(b,'double','Opposing wardrobe banks','خزائن متقابلة','Opposing banks distinguish long and short hanging across a measured passage.','صفا خزائن للتعليق الطويل والقصير مع ممر محسوب.',[...bank,opposite],
      p=>accept(p,'opposing-banks',[pass(p.room.d-1200)])));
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
      out.push(build(b,'storage','Bedroom with wardrobe wall','غرفة نوم مع جدار خزائن','The bed faces a separate wardrobe bank with walking space between.','السرير يقابل خزانة مستقلة مع ممر بينهما.',[...basic,wardrobe,...(b.w>=4200?[item('shelving',0,b.d-350,{rotation:180,h:Math.min(2200,b.h-50),accent:true})]:[])],
        p=>({clearances:[pass(p.room.d-2700,900)],topology:'bed-and-opposing-storage',storageCount:3})));
    }
  }
  if(b.w>=3950&&b.d>=3100){
    const z=Math.floor((b.d-1900)/2),bed=item('bed',b.w-2100,z,{rotation:90,accent:true});
    const table=item('bedside',b.w-400,z-550,{rotation:90});
    const desk=item('desk',0,Math.floor((b.d-1600)/2),{rotation:90});
    // Side table bounds are rotated; the 400 mm head-side footprint fits east wall.
    out.push(build(b,'suite','Side-oriented bedroom studio','غرفة نوم مع مكتب','A rotated bed and separate editable desk divide rest and work zones.','سرير باتجاه جانبي ومكتب مستقل لمنطقتي النوم والعمل.',[bed,table,desk,item('chair',700,z+700,{rotation:90})],
      p=>({clearances:[pass(p.room.w-3350,600)],topology:'rotated-bed-work-zone',storageCount:2})));
  }
  return out.filter(Boolean);
}
function living(b){
  if(b.w<3400||b.d<3300)return [];
  const center=(w)=>Math.floor((b.w-w)/2);
  const sofa=item('sofa',center(2200),0,{accent:true});
  const coffee=item('coffee-table',center(1200),1400);
  const out=[build(b,'media','Media lounge','جلسة مع تلفاز','A sofa faces an editable media unit with a central coffee table.','كنبة تقابل وحدة تلفاز مع طاولة وسط.',[sofa,coffee,item('tv',center(1800),b.d-450,{rotation:180}),...(b.w>=5000?[cabinet(item('sideboard',0,b.d-480,{w:900,rotation:180,accent:true}),{front:b.style==='luxury'?'glass':'hinged',shelves:2})||item('sideboard',0,b.d-480,{w:900,rotation:180})]:[])],
    p=>({topology:'media-lounge',storageCount:1,clearances:[pass(p.room.d-2470,800),pass(Math.floor((p.room.w-2200)/2),600)]}))];
  if(b.d>=3500){
    const chairs=[item('lounge-chair',center(1900),b.d-860,{rotation:180,accent:true}),
      item('lounge-chair',center(1900)+1040,b.d-860,{rotation:180,accent:true})];
    out.push(build(b,'conversation','Conversation lounge','جلسة حوار','Opposing sofa and lounge chairs create a conversation group around the table.','كنبة وكراسي استرخاء متقابلة حول طاولة الوسط.',[sofa,coffee,...chairs],
      p=>({topology:'conversation-group',storageCount:0,clearances:[pass(p.room.d-2880,600),pass(Math.floor((p.room.w-2200)/2),600)]})));
  }
  if(b.w>=4200&&b.d>=3800){
    const chair=item('lounge-chair',0,1800,{rotation:90,accent:true});
    out.push(build(b,'corner','Side lounge and display','جلسة جانبية مع تخزين','A perpendicular lounge chair, central table and separate display storage create distinct zones.','كرسي استرخاء جانبي وطاولة وسط وتخزين مستقل.',[sofa,coffee,chair,item('sideboard',center(1800),b.d-480,{rotation:180})],
      p=>({topology:'corner-lounge',storageCount:1,clearances:[pass(center(1200)-860,600),pass(p.room.d-2500,800)]})));
  }
  return out.filter(Boolean);
}
function dining(b){
  if(b.w<3200||b.d<3300)return [];
  const x=Math.floor((b.w-2000)/2),z=Math.floor((b.d-1000)/2);
  const table=item('dining-table',x,z,{accent:true});
  const chairs=[item('chair',x+250,z-550),item('chair',x+1250,z-550),
    item('chair',x+250,z+1000,{rotation:180}),item('chair',x+1250,z+1000,{rotation:180})];
  const minSide=Math.min(z-550,b.d-z-1550);
  const out=[build(b,'four','Daily dining','سفرة يومية','A real table with four separately editable chairs and walking space.','طاولة حقيقية مع أربعة كراسي قابلة للتعديل ومساحة حركة.',[table,...chairs],
    p=>({topology:'four-seat-table',storageCount:0,clearances:[pass(minSide,600),pass(Math.min(x,b.w-x-2000),600)]}))];
  const head=[item('chair',x-550,z+250,{rotation:90}),item('chair',x+2000,z+250,{rotation:270})];
  if(b.w>=4300){
    out.push(build(b,'six','Extended dining','سفرة بستة مقاعد','Six independent chairs around the same editable table, including the ends.','ستة كراسي مستقلة حول الطاولة القابلة للتعديل، بما فيها الطرفان.',[table,...chairs,...head],
      p=>({topology:'six-seat-table',storageCount:0,clearances:[pass(minSide,600),pass(Math.min(x-550,b.w-x-2550),600)]})));
  }
  if(b.d>=4300){
    const c=item('sideboard',Math.floor((b.w-1800)/2),0,{accent:true});
    const side=cabinet(c,{front:b.style==='luxury'?'glass':'hinged',shelves:2,drawers:1})||c;
    out.push(build(b,'service','Dining with service storage','سفرة مع بوفيه','Four or six real seats paired with a separate sideboard for table settings.','أربعة أو ستة مقاعد حقيقية مع بوفيه مستقل لأدوات السفرة.',[table,...chairs,...(b.w>=4300?head:[]),side],
      p=>({topology:'table-and-sideboard',storageCount:1,clearances:[pass(Math.min(z-1030,b.d-z-1550),600),pass(Math.min(x,b.w-x-2000)-(b.w>=4300?550:0),600)]})));
  }
  return out.filter(Boolean);
}
function office(b){
  if(b.w<2200||b.d<1850)return [];
  const center=(w)=>Math.floor((b.w-w)/2),x=center(1600);
  const work=[item('desk',x,0,{accent:true}),item('chair',x+550,700)];
  if(b.w>=4000){const shelf=item('shelving',0,0,{h:Math.min(2200,b.h-50)});work.push(cabinet(shelf,{front:'open',shelves:5})||shelf);}
  const out=[build(b,'focus','Focused workstation','محطة عمل فردية','An editable desk and chair with measured floor space behind the seat.','مكتب وكرسي قابلان للتعديل مع مساحة حركة خلف المقعد.',work,
    p=>({topology:'single-workstation',storageCount:1,clearances:[pass(p.room.d-1250,600)]}))];
  if(b.w>=2400&&b.d>=2300){
    const workCorner=[item('desk',0,0,{accent:true}),item('chair',550,700),
      item('shelving',0,1350,{rotation:90,h:Math.min(2200,b.h-50)})];
    out.push(build(b,'corner-office','Work and storage corner','ركن عمل وتخزين','A desk and separate perpendicular shelving bank for editable office storage.','مكتب مع رفوف مستقلة متعامدة للتخزين القابل للتعديل.',workCorner,
      p=>({topology:'desk-and-side-shelf',storageCount:2,clearances:[pass(p.room.d-1250,600),pass(p.room.w-350,600)]})));
  }
  if(b.d>=3100){
    const dual=[...work,item('desk',x,b.d-700,{rotation:180,accent:true}),item('chair',x+550,b.d-1250,{rotation:180})];
    out.push(build(b,'shared','Shared home office','مكتب منزلي مشترك','Opposing independent workstations with a measured central passage.','محطتا عمل مستقلتان متقابلتان مع ممر وسطي محسوب.',dual,
      p=>({topology:'opposing-workstations',storageCount:2,clearances:[pass(p.room.d-2500,600)]})));
  }
  return out.filter(Boolean);
}
export function planOptions(brief){
  validateBrief(brief);
  const planners={kitchen,wardrobe,dressing:wardrobe,bedroom,living,dining,office};
  const candidates=planners[brief.kind](brief);
  return candidates.filter(o=>o.review.clearances.every(c=>c.meetsPlanningMinimum)).slice(0,3);
}
