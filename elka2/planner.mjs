import {kitchenPlacementSummary,cooktopWindowAdjacency} from './kitchen-placement.mjs';
import {reviewProject} from './review.mjs';
// Deterministic design proposals for measured rooms, not model-generated AI.
import {estimate,CATALOG,bounds,interiorFor,interiorPlan,WORKTOP_TYPES,worktopFor,hasUnquotedOptions,blindCornerPlan} from './model.mjs';
import {validateRoomFeatures,validateRoomColumns,featureZone} from './room-features.mjs';

const styles={warm:['oak','walnut'],minimal:['white','oak'],luxury:['walnut','charcoal']};
const types=new Map(CATALOG.map(c=>[c.type,c]));
const invalid=()=>{throw new Error('Enter a supported room type, style and whole millimetre dimensions.');};
function validateBrief(b){
  if(!b||typeof b!=='object'||Array.isArray(b)||![Object.prototype,null].includes(Object.getPrototypeOf(b))||!['kind','w','d','h','style'].every(k=>Object.hasOwn(b,k))||!Object.keys(b).every(k=>['kind','w','d','h','budget','style','storageIntent','features','frontPreference','columns'].includes(k))||
    !['kitchen','wardrobe','bedroom','living','dining','office','dressing','entryway','laundry'].includes(b.kind)||!Object.hasOwn(styles,b.style)||
    !['w','d','h'].every(k=>Number.isSafeInteger(b[k]))||
    b.w<1000||b.w>20000||b.d<1000||b.d>20000||b.h<1800||b.h>6000||
    (b.budget!==undefined&&(!Number.isFinite(b.budget)||b.budget<=0||b.budget>100000000))||
    (b.storageIntent!==undefined&&(!['wardrobe','dressing'].includes(b.kind)||!['balanced','hanging-shelves','drawer-rich'].includes(b.storageIntent))))invalid();
  if(b.frontPreference!==undefined&&(!['wardrobe','dressing'].includes(b.kind)||!['sliding','sliding-mirror'].includes(b.frontPreference)||b.storageIntent==='drawer-rich'))throw new Error('Sliding wardrobe fronts require the hanging/shelves or balanced storage programme, without exposed drawers.');
  if(b.features!==undefined){const issues=validateRoomFeatures({w:b.w,d:b.d,h:b.h,features:b.features},[]);if(issues.length)throw new Error('Measured room openings: '+issues.join('; '));}
  if(Object.hasOwn(b,'columns')){const issues=validateRoomColumns({w:b.w,d:b.d,h:b.h,...(b.features!==undefined?{features:b.features}:{}),columns:b.columns},[]);if(issues.length)throw new Error('Measured room columns: '+issues.join('; '));}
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
  const r=p.room,b=bounds(component),others=floor(p).filter(c=>c.id!==component.id).map(bounds).concat(r.columns??[]);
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
const clearancesForFront=(p,c,side,min)=>clearances(p,c,min).find(g=>g.side===side);
const quoteBudgetFit=(q,budget)=>budget===null?null:q.total>budget?false:hasUnquotedOptions(q)||q.excludedItems?.some(x=>x.type==='blind-corner-base')?null:true;
function build(brief,id,label,labelAr,description,descriptionAr,components,reviewFn){
  try{
    const palette=styles[brief.style];
    const surface=brief.kind==='kitchen'?(id==='wall'?'laminate':'quartz'):null;
    // Detached candidate: all template components come from item(), with
    // canonical dimensions and explicit edits. Match applyEdit's defaults;
    // don't validate or clone every intermediate prefix of a full layout.
    const pieces=components.map((c,i)=>{
      const {accent,...fields}=structuredClone(c);
      let finish=accent?palette[1]:palette[0];
      // V15-inspired role-based palette: coherent cabinetry and warm tactile
      // upholstery. No visual-only accessories or unpriced material IDs.
      if(brief.style==='luxury'){
       if(brief.kind==='kitchen')finish=c.type==='island'?'charcoal':c.type==='wall'?(c.interior?.front==='glass'?'walnut':'white'):'walnut';
       else if(brief.kind==='dining'&&brief.w>=4500&&brief.d>=4400)finish=c.type==='chair'?'sand':c.type==='display'?'charcoal':c.type==='dining-table'&&!accent?'oak':'walnut';
       else if(brief.kind==='entryway'&&brief.w>=3500&&brief.d>=2400&&brief.h>=2100)finish=c.type==='bench'?'sand':c.type==='console'?'oak':c.type==='dresser'?'charcoal':'walnut';
       else if(brief.kind==='office'&&brief.w>=3800&&brief.d>=3200&&brief.h>=2100)finish=['chair','lounge-chair'].includes(c.type)?'sand':c.type==='shelving'?'charcoal':c.type==='side-table'?'oak':'walnut';
       else if(brief.kind==='dressing'&&brief.w>=3300&&brief.h>=2200)finish=['chair','bench'].includes(c.type)?'sand':c.type==='vanity'?'oak':c.type==='shelving'?'charcoal':'walnut';
       else if(['living','bedroom'].includes(brief.kind))finish=['sofa','sectional','chair','lounge-chair','bench','bed'].includes(c.type)?'sand':['media-wall','tv'].includes(c.type)?'charcoal':['coffee-table','side-table','bedside','vanity'].includes(c.type)?'oak':'walnut';
      }
      const material=surface&&brief.style==='luxury'&&c.type==='island'?'granite':surface;
      return {id:'piece-'+(i+1),finish,...fields,
        ...(WORKTOP_TYPES.includes(c.type)?{worktop:material?{material,thicknessMm:30}:(fields.worktop??{material:'quartz',thicknessMm:30})}:{})};
    });
    const p={id:globalThis.crypto?.randomUUID?.()||'project-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),name:label,kind:brief.kind,room:{w:brief.w,d:brief.d,h:brief.h},pieces};
    if(!p.pieces.length)return null;
    // estimate() calls canonical checked(project)/validate before arithmetic.
    // An invalid full candidate throws and cannot reach review or the result.
    const price=estimate(p),budget=brief.budget??null;
    const review=reviewFn(p);
    if(!review)return null;
    if(brief.style==='luxury'&&brief.kind==='kitchen'){
      const glazing=p.pieces.some(c=>c.type==='wall'&&c.interior?.front==='glass');
      description+=' Coordinated walnut storage'+(glazing?', selective glazed display fronts':'')+' and light '+surface+' perimeter worktops'+(p.pieces.some(c=>c.type==='island')?', with a charcoal/granite island.':'.');
      descriptionAr+=' تخزين متناسق بلون الجوز'+(glazing?' ودرف عرض زجاجية مختارة':'')+' وأسطح '+(surface==='laminate'?'لامينيت':'كوارتز')+' فاتحة'+(p.pieces.some(c=>c.type==='island')?' مع جزيرة فحمية وسطح جرانيت.':'.');
    }else if(brief.style==='luxury'&&['living','bedroom'].includes(brief.kind)){
      description+=' Sand-toned upholstery and coordinated oak/walnut furniture.';
      descriptionAr+=' تنجيد بلون رملي وأثاث متناسق من البلوط والجوز.';
    }
    return {id,label,labelAr,description,descriptionAr,project:p,estimate:price,
      review:{...review,storageCount:p.pieces.filter(c=>['base','drawer','wall','tall','island','wardrobe','shelving','sideboard','tv','bedside','desk','dresser','display','media-wall','console','vanity','oven-tower'].includes(c.type)).length,storage:storageMetrics(p),excludedItems:price.excludedItems||[],budgetScope:hasUnquotedOptions(price)?'incomplete-baseline-reference':price.excludedItems?.length?'priced-components-only':'priced-components',...(price.unquotedFronts?.length?{unquotedFronts:price.unquotedFronts}:{}),...(price.unquotedLighting?.length?{unquotedLighting:price.unquotedLighting}:{}),...(price.unquotedTableProfiles?.length?{unquotedTableProfiles:price.unquotedTableProfiles}:{}),...(price.unquotedSectionalHands?.length?{unquotedSectionalHands:price.unquotedSectionalHands}:{}),...(price.unquotedUpholsteryProfiles?.length?{unquotedUpholsteryProfiles:price.unquotedUpholsteryProfiles}:{}),...(price.unquotedGlazingProfiles?.length?{unquotedGlazingProfiles:price.unquotedGlazingProfiles}:{}),worktopMaterials:[...new Set(p.pieces.map(c=>worktopFor(c)?.material).filter(Boolean))],withinBudget:quoteBudgetFit(price,budget),
        budgetJOD:budget,aboveBudgetJOD:budget===null?null:Math.max(0,Math.round((price.total-budget)*100)/100),
        factoryApproved:false,provisional:true,notice:'Planning clearances are concept checks only. Door/window openings, services, installation, appliance access and actual manufacturing require designer review.',
        noticeAr:'المسافات التخطيطية مبدئية فقط. يجب على المصمم التحقق من الفتحات والخدمات والتركيب والأجهزة والتصنيع.'}};
  }catch(error){if(error instanceof TypeError)throw error;return null;}
}
const pass=(gapMm,min=1000)=>({side:'working-passage',gapMm,planningMinimumMm:min,meetsPlanningMinimum:gapMm>=min});
const blindCornerEligible=b=>b.kind==='kitchen'&&b.style==='luxury'&&b.w>=5500&&b.d>=4300&&b.h>=2400;
function kitchen(b,all=false,allowBlindCorner=true){
  if(b.w<2300||b.d<1700)return [];
  const option=(...args)=>build(b,...args);
  const usableH=b.h>=2170, applianceH=b.h>=2150;
  // Place actual floor components and matched upper cabinets on a measured
  // straight run. Returns reserve the corner approach before starting.
  const run=(start,end,wall='north',appliances=false,upper=true,pantry=true,cooking=false,extraOven=false)=>{
    const list=[];let cursor=start;
    const place=(type,w,accent=false)=>{
      const c=types.get(type), opts={w,accent};
      const alignedTop=b.style==='luxury'&&b.h>=2400?Math.min(2500,b.h-100):null;
      if(alignedTop&&['tall','oven-tower'].includes(type))opts.h=alignedTop;
      const loc=wall==='north'?[cursor,0,0]:wall==='south'?[cursor,b.d-c.d,180]:wall==='west'?[0,cursor,90]:[b.w-c.d,cursor,270];
      const piece=item(type,loc[0],loc[1],{rotation:loc[2],...opts});
      list.push(piece);
      if(upper&&usableH&&(['base','drawer','sink'].includes(type)||(b.style==='luxury'&&type==='dishwasher'))){
        const up=item('wall',wall==='east'?b.w-350:loc[0],wall==='south'?b.d-350:loc[1],{w,rotation:loc[2],accent:b.style==='luxury',...(alignedTop?{h:alignedTop-1450}:{})});
        const display=b.style==='luxury'&&list.filter(c=>c.type==='wall').length%3===0;
        list.push(cabinet(up,{front:display?'glass':'hinged',shelves:alignedTop&&up.h>=900?3:2})||up);
      }
      cursor+=w;
    };
    const length=end-start;
    const fridge=appliances&&types.has('fridge')&&b.h>=1900&&length>=3250;
    const oven=types.has('oven-tower')&&applianceH&&((appliances&&length>=3850)||(!appliances&&extraOven&&length>=1800));
    const tall=pantry&&applianceH&&length>=(appliances?2900:2600)+(fridge?1000:0)+(oven?600:0);
    const reserve=(fridge?1000:0)+(oven?600:0)+(tall?600:0);
    // Sink and drawer prep on primary wall; the other runs add distinct
    // storage/counter space, not duplicate washing fixtures/appliances.
    const prep=end-reserve;
    if(appliances){
      if(prep-start<2300)return [];
      place('drawer',800);place('sink',900);
      if(types.has('dishwasher')&&prep-cursor>=1000)place('dishwasher',600);
      place('base',Math.min(600,prep-cursor));
    }
    // Actual cooking envelope with a 600 mm landing surface on each side;
    // omit it rather than invent a hob if the measured straight run is short.
    if(cooking&&types.has('hob-base')&&prep-cursor>=2000){
      place('base',600);place('hob-base',800);place('base',600);
    }
    let n=0;
    while(prep-cursor>=450){
      const remain=prep-cursor, w=remain<=1000?remain:600;
      place(n++%2?'base':'drawer',w,n%2===0);
    }
    if(tall)place('tall',600,true);
    if(oven)place('oven-tower',600,true);
    if(fridge){cursor+=50;place('fridge',900);cursor+=50;}
    return list;
  };
  const north=(west=false,east=false,pantry=true)=>run(west?650:0,Math.min(b.w-(east?650:0),(west?650:0)+6500),'north',true,true,pantry);
  const side=(wall,end=b.d,cooking=true,extraOven=false)=>run(1200,Math.min(end,7200),wall,false,true,true,cooking,extraOven);
  const floorDepth=list=>Math.max(600,...list.filter(c=>c.type!=='wall').map(c=>c.d));
  const layout=(id,label,ar,desc,descAr,list,check)=>option(id,label,ar,desc,descAr,list,p=>{
    const clearances=check(p);
    if(!clearances||clearances.some(c=>!c.meetsPlanningMinimum))return null;
    return {topology:id==='wall'?'single-wall':id==='corner'?'L-shape':id==='u-shape'?'U-shape':id,clearances};
  });
  // In larger rooms recommend a complete composition first: a usable
  // 1800–2400 mm island with real storage plus a perpendicular return.
  const candidates=[];
  if(b.w>=3800&&b.d>=3600){
    const canReturn=b.w>=4400&&b.d>=3700;
    const bank=north(canReturn), returns=canReturn?side('west',b.d-200):[];
    const ixMin=canReturn?1700:1000,iw=Math.min(2400,b.w-ixMin-1000);
    if(iw>=1800){
      const ix=Math.floor((ixMin+b.w-1000-iw)/2), iz=floorDepth(bank)+1100;
      const island=item('island',ix,iz,{w:iw,accent:true});
      candidates.push(layout('island',canReturn?'Signature L-kitchen with island':'Signature island kitchen','مطبخ بتوزيع فاخر وجزيرة',
        'An extended working wall, coordinated storage and a substantial independent island; appliance and service specifications remain subject to site review.',
        'جدار عمل ممتد وتخزين متناسق وجزيرة مستقلة واسعة؛ مواصفات الأجهزة والخدمات تحتاج مراجعة الموقع.',
        [...bank,...returns,island],p=>{
          const i=p.pieces.find(c=>c.type==='island'),aisles=clearances(p,i,1000);
          const work=aisles.find(c=>c.side==='north');work.planningMinimumMm=1100;work.meetsPlanningMinimum=work.gapMm>=1100;
          return aisles;
        }));
    }
  }
  if(b.w>=4600&&b.d>=3000){
    const bank=north(true,true),west=side('west'),east=side('east',b.d,false,!bank.some(c=>c.type==='oven-tower'));
    // Full U: keep both inside corners open, rather than interpenetrating
    // placeholder corner modules. North bank includes appliances only where
    // they actually fit; if the oven cannot fit a complete U, prefer L/galley.
    if(bank.some(c=>c.type==='sink')&&([...bank,...east].some(c=>c.type==='oven-tower')||!applianceH)){
      candidates.push(layout('u-shape','Three-wall culinary studio','مطبخ متكامل على ثلاثة جدران',
        'Three working and storage walls retain a wide central floor; open corner approaches remain accessible.','ثلاثة جدران للعمل والتخزين مع مساحة وسطية واسعة وزوايا مفتوحة.',
        [...bank,...west,...east],()=>[pass(b.w-1200,1100),pass(b.d-floorDepth(bank),1100)]));
    }
  }
  const extended=north();
  if(b.d>=floorDepth(extended)+1700){
    const opposite=run(0,Math.min(b.w,6500),'south',false,true,true,true);
    candidates.push(layout('galley','Full double-run kitchen','مطبخ متكامل بخطين',
      'Two substantial opposing cabinet runs offer separate preparation and storage zones with a broad central passage.','خطان متقابلان من الخزائن يوفران منطقتين للتحضير والتخزين مع ممر واسع.',
      [...extended,...opposite],()=>[pass(b.d-floorDepth(extended)-600,1100)]));
  }
  if(b.w>=3100&&b.d>=2600){
    const bank=north(true),west=side('west');
    if(bank.some(c=>c.type==='sink'))candidates.push(layout('corner','Extended L-kitchen','مطبخ زاوية ممتد',
      'Two perpendicular working/storage runs leave the centre open for circulation.','خطا عمل وتخزين متعامدان يتركان الوسط مفتوحاً للحركة.',
      [...bank,...west],()=>[pass(b.w-600,1100),pass(b.d-floorDepth(bank),1100)]));
  }
  // Optional actual right-access corner cabinet: never insert into the
  // old west-facing reserve (door would face the short obstructed approach).
  // A separate north-facing layout preserves a full core working programme.
  if(allowBlindCorner&&blindCornerEligible(b)&&types.has('blind-corner-base')){
    const corner=item('blind-corner-base',0,0,{w:1100,d:600,h:820}),bank=run(1150,Math.min(b.w,7650),'north',true,true,true);
    const west=run(1550,Math.min(b.d,7200),'west',false,true,true,true);
    const optionParts=[corner,...bank,...west];
    const candidate=option('blind-corner','Optional L-kitchen with blind-corner storage','مطبخ زاوية اختياري مع خزانة زاوية',
      'A right-access blind-corner cabinet has one actual hinged operating door and a fixed blind panel; the separate working wall and return retain the complete modeled zones. Corner cabinet supply, hardware and installation are unquoted. Reach into the blind zone and installation are not verified.',
      'خزانة زاوية بواجهة ثابتة وباب مفصلي فعلي واحد من جهة اليمين، مع جدار عمل وامتداد يحافظان على مناطق العمل في النموذج. توريد خزانة الزاوية والإكسسوارات والتركيب غير مسعّرة. الوصول إلى الجزء المخفي والتركيب غير مؤكّدين.',
      optionParts,p=>{
        const r=reviewProject(p),rows=r.clearances.filter(c=>c.code==='BLIND_CORNER_FRONT_ACCESS').map(c=>({component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:900,meetsPlanningMinimum:c.mm>=900}));
        const front={0:'south',90:'east',180:'north',270:'west'};
        const actual=p.pieces.filter(c=>!['wall','blind-corner-base'].includes(c.type)).map(c=>clearancesForFront(p,c,front[c.rotation],900));
        if(!rows.length||!rows.every(x=>x.meetsPlanningMinimum)||!actual.every(x=>x.meetsPlanningMinimum)||r.counts.errors||r.checks.some(c=>c.severity==='warning'&&!['UNQUOTED_BLIND_CORNER','UNQUOTED_BLIND_CORNER_BASE','EXCLUDED_APPLIANCES'].includes(c.code)))return null;
        const metrics=kitchenCompleteness(p);if(!metrics.completeCore)return null;
        const plan=blindCornerPlan(p.pieces.find(c=>c.type==='blind-corner-base'));if(!plan)return null;
        return {topology:'blind-corner-L-shape',clearances:[...rows,...actual],optionalBlindCorner:true,blindCornerSupplyExcluded:true,fullBudgetFitKnown:false,kitchenCompleteness:metrics,blindCornerConcept:{accessBayWidthMm:plan.accessBayWidthMm,accessDoorWidthMm:plan.accessDoorWidthMm,blindReachVerified:false}};
      });
    if(candidate&&(b.budget===undefined||candidate.estimate.total<=b.budget&&candidates.some(o=>o&&o.estimate.total<=b.budget&&kitchenCompleteness(o.project).completeCore))){candidate.review.pricedSubtotalWithinTarget=b.budget===undefined?null:candidate.estimate.total<=b.budget;candidate.review.budgetScope='incomplete-baseline-reference';candidates.push(candidate);}
  }
  const compact=run(0,Math.min(b.w,6500),'north',true,true,false,true);
  const economical=layout('wall','Single working wall','جدار عمل واحد','A continuous working and storage wall for narrower plans or restricted budgets.','جدار عمل وتخزين متصل للمساحات الضيقة أو الميزانيات المحدودة.',
    compact,()=>[pass(b.d-floorDepth(compact),1100)]);
  const valid=candidates.filter(Boolean);
  const optional=valid.find(o=>o.review.optionalBlindCorner);
  if(!all&&optional){const ordinary=valid.filter(o=>!o.review.optionalBlindCorner);if(ordinary.length>=2)return [...ordinary.slice(0,2),optional];}
  if(all){if(economical){if(b.budget&&economical.estimate.total<=b.budget&&!valid.some(o=>o.estimate.total<=b.budget))valid.unshift(economical);else valid.push(economical);}return valid;}
  // Only promote the economical fallback if it actually fits a stated
  // component budget and our complete candidates do not. Quotes remain
  // provisional and appliance supply remains excluded.
  if(economical&&b.budget&&economical.estimate.total<=b.budget&&!valid.some(o=>o.estimate.total<=b.budget))return [economical,...valid].slice(0,3);
  if(economical&&b.budget&&valid.length>=3&&!valid.some(o=>o.estimate.total<=b.budget)&&economical.estimate.total<Math.min(...valid.map(o=>o.estimate.total)))return [...valid.slice(0,2),economical];
  if(valid.length<3&&economical)valid.push(economical);
  return valid.slice(0,3);
}
const luxuryGalleryEligible=b=>b.kind==='dressing'&&b.style==='luxury'&&b.w>=5000&&b.d>=4000&&b.h>=2500;
const roomyDressingEligible=b=>b.kind==='dressing'&&b.style!=='luxury'&&b.w>=4500&&b.d>=3800&&b.h>=2300;
const roomyWardrobeEligible=b=>b.kind==='wardrobe'&&b.style!=='luxury'&&b.w>=4000&&b.d>=3000&&b.h>=2300||roomyDressingEligible(b)||luxuryGalleryEligible(b);
function wardrobeRows(p){
 const front={0:'south',90:'east',180:'north',270:'west'},back={0:'north',90:'west',180:'south',270:'east'};
 const actual=p.pieces.filter(c=>!['vanity','dressing-island'].includes(c.type)).map(c=>clearancesForFront(p,c,c.type==='chair'?back[c.rotation]:front[c.rotation],c.type==='wardrobe'?900:['chair','bench'].includes(c.type)?600:800));
 for(const island of p.pieces.filter(c=>c.type==='dressing-island'))actual.push(...clearances(p,island,900));
 const r=reviewProject(p);
 return actual.every(x=>x?.meetsPlanningMinimum)&&!r.counts.errors&&!r.checks.some(c=>c.severity==='warning'&&!['UNQUOTED_SLIDING_FRONTS','EXCLUDED_APPLIANCES','UNQUOTED_DRESSING_ISLAND','DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED'].includes(c.code))?actual:null;
}
function roomyWardrobe(b){
 const intent=b.storageIntent||'balanced',h=Math.min(2600,b.h-80),front=b.frontPreference??(intent==='hanging-shelves'?'open':'hinged');
 const tower=(x,z,w,hanging,rotation=0,accent=false)=>cabinet(item('wardrobe',x,z,{w,h,rotation,accent}),{
  front,hanging,shelves:hanging==='long'?1:2,drawers:b.frontPreference||intent==='hanging-shelves'?0:intent==='drawer-rich'?(hanging==='long'?1:3):interiorFor(item('wardrobe',x,z)).drawers
 });
 const n=Math.max(2,Math.min(4,Math.floor((b.w-100-900)/1200))),shelfW=900;
 const bayW=Math.min(1700,Math.floor((b.w-100-shelfW)/n/50)*50),start=Math.floor((b.w-(n*bayW+shelfW))/2);
 let x=start;const bank=[];
 for(let i=0;i<n;i++){
  bank.push(tower(x,0,bayW,i%2?'short':'long',0,i%2===1));x+=bayW;
  if(i===0){bank.push(cabinet(item('shelving',x,0,{w:shelfW,d:450,h,accent:true}),{front:'open',drawers:0,shelves:6}));x+=shelfW;}
 }
 const side=tower(0,1550,Math.min(1700,Math.floor((b.d-1650)/50)*50),'short',90,true);
 const dressing=roomyDressingEligible(b)&&intent!=='hanging-shelves';
 // The vanity chair faces the real dressing surface, not the open aisle.
 // Match the established seated vanity offset, then check actual drawer sweeps.
 const dressingZone=dressing?[item('vanity',b.w-500,1500,{rotation:270,accent:true}),item('chair',b.w-1050,1860,{rotation:90})]:[];
 const bench=dressing?[item('bench',Math.floor((b.w-1200)/2),b.d-450,{rotation:180,accent:true})]:[];
 const centreBench=dressing?[item('bench',Math.floor((b.w-1200)/2),Math.floor((b.d-450)/2),{accent:true})]:[];
 // Leave the east dressing zone free from the opposing hanging banks.
 const opposite=dressing?[tower(0,b.d-600,1200,'short',180,true),tower(1200,b.d-600,1200,'long',180)]:[tower(start,b.d-600,bayW,'short',180,true),tower(start+bayW+shelfW,b.d-600,bayW,'long',180)];
 const make=(id,label,ar,desc,descAr,pieces,topology)=>pieces.some(c=>!c)?null:build(b,id,label,ar,desc,descAr,pieces,p=>{
  const rows=wardrobeRows(p),m=storageMetrics(p);
  if(!rows||!m.longHanging||!m.shortHanging||!m.shelves||(intent==='hanging-shelves'&&m.drawers)||(intent==='drawer-rich'&&!m.drawers))return null;
  return {topology,clearances:rows,storageIntent:intent,roomyWardrobe:true,...(b.frontPreference?{frontPreference:b.frontPreference}:{})};
 });
 const out=[
  make('linear','Full-width wardrobe gallery','جدار خزائن ممتد','Aligned measured long and short hanging bays frame dedicated open folded-storage shelves.','وحدات تعليق طويلة وقصيرة متراصة بعروض مقاسة تحيط برفوف مفتوحة للملابس المطوية.',[...bank,...dressingZone,...bench],'single-wall'),
  make('corner','L-shaped wardrobe gallery','خزائن ملابس على شكل L','The full storage wall gains a perpendicular short-hanging bank, with measured clearances in front of each cabinet.','جدار تخزين ممتد مع وحدة تعليق قصيرة متعامدة ومسافات وصول مقاسة أمام كل خزانة.',[...bank,side,...dressingZone,...bench],'L-shape'),
  make('double','Double-sided wardrobe gallery','خزائن ملابس على جدارين','Separate opposing long and short hanging banks add real storage while retaining clear directional working space.','صفا تعليق طويل وقصير متقابلان يضيفان تخزيناً فعلياً مع مسافات عمل اتجاهية واضحة.',[...bank,...opposite,...dressingZone,...centreBench],'opposing-banks')
 ].filter(Boolean);
 // Standard-ceiling projects retain the established opposing composition,
 // including its actual centered bench and existing aisle contract.
 if(dressing&&b.h<=2700){
  const standard=legacyWardrobe(b).find(o=>o.id==='double');
  if(standard&&wardrobeRows(standard.project)){
   const i=out.findIndex(o=>o.id==='double');if(i<0)out.push(standard);else out[i]=standard;
  }
 }
 if(dressing&&b.budget!==undefined&&out.length&&!out.some(o=>o.estimate.total<=b.budget)){
  const economical=make('simpler-linear','Compact dressing wall','جدار ملابس وتجهيز مدمج','A smaller measured bank retains both hanging programmes and folded shelves, with an independent dressing station and bench.','وحدات أصغر مقاسة تحافظ على التعليق الطويل والقصير والرفوف مع تسريحة ومقعد مستقلين.',[
   tower(0,0,1200,'long'),cabinet(item('shelving',1200,0,{w:900,d:450,h,accent:true}),{front:'open',drawers:0,shelves:6}),tower(2100,0,1200,'short',0,true),...dressingZone,...bench
  ],'single-wall');
  if(economical&&economical.estimate.total<Math.min(...out.map(o=>o.estimate.total))){
   economical.review.simplerPricedAlternative=true;
   const other=out.filter(o=>o.review.topology!=='single-wall');
   out.splice(0,out.length,...(economical.estimate.total<=b.budget?[economical,...other]:[...other,economical]));
  }
 }
 if(dressing)for(const o of out.filter(o=>o.review.roomyWardrobe)){o.description+=' A separate seated dressing station faces its editable vanity'+(o.project.pieces.some(c=>c.type==='bench')?', with an independent bench.':'.');o.descriptionAr+=' منطقة تجهيز مستقلة مع كرسي وتسريحة قابلة للتعديل'+(o.project.pieces.some(c=>c.type==='bench')?' ومقعد منفصل.':'.');}
 if(b.frontPreference)for(const o of out.filter(o=>o.review.roomyWardrobe)){
  const mirror=b.frontPreference==='sliding-mirror';o.label+=mirror?' · Mirrored sliding fronts':' · Sliding timber fronts';o.labelAr+=mirror?' · درف سحّابة مرايا':' · درف خشبية سحّابة';o.project.name=o.label.slice(0,100);
  o.description+=' Sliding track, mechanism and front finish surcharge are unquoted; priced subtotal is not the full price.';o.descriptionAr+=' تكلفة المسار والآلية وتشطيب الدرف غير مسعّرة؛ السعر المرجعي ليس الإجمالي.';
 }
 return out;
}
function luxuryGallery(b){
 const intent=b.storageIntent||'balanced',h=Math.min(2600,b.h-80),front=b.frontPreference??(intent==='hanging-shelves'?'open':'glass'),dressing=intent!=='hanging-shelves';
 const tower=(x,z,w,hanging,rotation=0,accent=false)=>cabinet(item('wardrobe',x,z,{w,h,rotation,accent}),{
  front,hanging,shelves:hanging==='long'?1:2,drawers:b.frontPreference||!dressing?0:intent==='drawer-rich'?(hanging==='long'?1:3):0
 });
 const n=Math.min(4,Math.floor((b.w-100-900)/1200)),bw=Math.min(1700,Math.floor((b.w-100-900)/n/50)*50),start=Math.floor((b.w-n*bw-900)/2);
 const bank=[];let x=start;
 for(let j=0;j<n;j++){bank.push(tower(x,0,bw,j%2?'short':'long',0,j%2===1));x+=bw;if(j===0){bank.push(cabinet(item('shelving',x,0,{w:900,d:450,h,accent:true}),{front:'open',shelves:6,drawers:0}));x+=900;}}
 const vanity=dressing?[item('vanity',b.w-500,1500,{rotation:270,accent:true}),item('chair',b.w-1050,1860,{rotation:90})]:[];
 const bench=dressing?[item('bench',Math.floor((b.w-1400)/2),b.d-450,{w:1400,rotation:180,accent:true})]:[];
 const returnBay=tower(0,1550,Math.min(1700,Math.floor((b.d-1650)/50)*50),'short',90,true);
 const opposite=[tower(0,b.d-600,1200,'short',180,true),tower(1200,b.d-600,1200,'long',180)];
 const make=(id,label,ar,desc,descAr,pieces,topology)=>pieces.some(c=>!c)?null:build(b,id,label,ar,desc,descAr,pieces,p=>{
  const rows=wardrobeRows(p),m=storageMetrics(p);if(!rows||!m.longHanging||!m.shortHanging||!m.shelves||(!dressing&&m.drawers)||(intent==='drawer-rich'&&!m.drawers))return null;
  return {topology,clearances:rows,storageIntent:intent,luxuryGallery:true,...(b.frontPreference?{frontPreference:b.frontPreference}:{})};
 });
 const linear=make('linear','Luxury dressing gallery','غرفة ملابس فاخرة','Aligned long and short hanging bays frame an open folded-storage tower, with an independent seated dressing station, folded-storage dresser and bench where requested.','وحدات تعليق طويلة وقصيرة متراصة تحيط برفوف مفتوحة للملابس المطوية مع تسريحة وكرسي ووحدة أدراج ومقعد عند الطلب.',[...bank,...vanity,...bench,...(dressing&&!b.frontPreference?[item('dresser',0,1800,{w:1400,rotation:90,accent:true})]:[])],'single-wall');
 const corner=make('corner','L-shaped dressing gallery','غرفة ملابس فاخرة على شكل L','A perpendicular hanging return extends the full tall storage wall, with an independent seated dressing zone where requested.','وحدة تعليق متعامدة تمتد من جدار الخزائن الطويلة مع منطقة تجهيز مستقلة عند الطلب.',[...bank,returnBay,...vanity,...bench],'L-shape');
 const doubleParts=[...bank,...opposite,...vanity];
 const benchCentre=dressing?[item('bench',Math.floor((b.w-1200)/2),Math.floor((b.d-450)/2),{accent:true})]:[];
 let double=make('double','Double-bank dressing salon','غرفة ملابس بخطين','Opposing long and short hanging banks flank measured working space with seating where requested.','صفا خزائن تعليق طويل وقصير متقابلان مع مسافات عمل مقاسة ومقعد عند الطلب.',[...doubleParts,...benchCentre],'opposing-banks');
 if(types.has('dressing-island')&&dressing&&!b.frontPreference){
  const island=item('dressing-island',Math.floor((b.w-1200)/2)-100,Math.floor((b.d-700)/2),{accent:true});
  const candidate=make('double','Dressing salon with central island','غرفة ملابس مع جزيرة وسطية','Opposing tall hanging and shelving banks, a separate seated vanity and an editable central drawer island with checked four-way concept space. Island supply and installation are unquoted.','صفا خزائن تعليق ورفوف طويلة، وتسريحة مستقلة مع كرسي وجزيرة أدراج وسطية قابلة للتعديل مع فحص الخلوص الاتجاهي. توريد وتركيب الجزيرة غير مسعّرين.',[...doubleParts,island],'opposing-banks');
  if(candidate&&(b.budget===undefined||candidate.estimate.total<=b.budget)){candidate.review.unquotedDressingIsland=true;double=candidate;}
 }
 const rich=[linear,corner,double].filter(Boolean),simple=legacyWardrobe(b);
 const result=['linear','corner','double'].flatMap(id=>{const a=rich.find(o=>o.id===id),c=simple.find(o=>o.id===id),rows=c?wardrobeRows(c.project):null;
  if(a&&(b.budget===undefined||a.estimate.total<=b.budget||!rows||a.estimate.total<=c.estimate.total))return [a];
  if(!rows)return a?[a]:[];
  c.review.clearances=rows;c.review.simplerPricedAlternative=true;c.label+=' · simpler priced alternative';c.labelAr+=' · بديل مسعّر أبسط';c.project.name=c.label.slice(0,100);return [c];
 });
 if(b.frontPreference)for(const o of result.filter(o=>o.review.luxuryGallery)){if(o.id==='linear'){o.description=o.description.replace('folded-storage dresser and ','');o.descriptionAr=o.descriptionAr.replace('ووحدة أدراج','');}const mirrored=b.frontPreference==='sliding-mirror';o.label+=mirrored?' · Mirrored sliding fronts':' · Sliding timber fronts';o.labelAr+=mirrored?' · درف سحّابة مرايا':' · درف خشبية سحّابة';o.project.name=o.label.slice(0,100);o.description+=' Front/track hardware is unquoted; the baseline is not the full price.';o.descriptionAr+=' تكلفة الدرف ومسار السحب غير مسعّرة؛ السعر المرجعي ليس الإجمالي.';}
 return result;
}
function wardrobe(b,_all=false,forceLegacy=false){
 if(!roomyWardrobeEligible(b)||forceLegacy)return legacyWardrobe(b);
 if(luxuryGalleryEligible(b))return luxuryGallery(b);
 const rich=roomyWardrobe(b);
 if(!rich.length||b.budget!==undefined&&!rich.some(o=>o.estimate.total<=b.budget)){
  const simple=legacyWardrobe(b).filter(o=>wardrobeRows(o.project)).sort((a,b)=>a.estimate.total-b.estimate.total)[0];
  if(simple&&(!rich.length||simple.estimate.total<Math.min(...rich.map(o=>o.estimate.total)))){
   simple.id='simpler-'+simple.id;simple.label+=' · simpler priced alternative';simple.labelAr+=' · بديل أقل تكلفة';simple.project.name=simple.label.slice(0,100);
   simple.review.clearances=wardrobeRows(simple.project);simple.review.simplerPricedAlternative=true;
   const different=rich.filter(o=>o.review.topology!==simple.review.topology).slice(0,2);
   return simple.estimate.total<=(b.budget??Infinity)?[simple,...different]:[...different,simple];
  }
 }
 return rich;
}
function legacyWardrobe(b){
  if(b.w<1200||b.d<1600||b.h<1900)return [];
  const premium=b.kind==='dressing'&&b.style==='luxury'&&b.w>=3300&&b.h>=2200;
  const h=premium?Math.min(2600,b.h-80):Math.min(2400,b.h-50),intent=b.storageIntent||'balanced';
  const tower=(x,z,hanging,opts={})=>{
    const c=item('wardrobe',x,z,{h,...opts}),base=interiorFor(c);
    const drawers=b.frontPreference?0:intent==='drawer-rich'?(hanging==='short'?3:1):intent==='hanging-shelves'?0:base.drawers;
    const max=hanging==='long'?1:2;
    const selected=cabinet(c,{front:b.frontPreference??(intent==='hanging-shelves'?'open':b.style==='luxury'?'glass':'hinged'),hanging,drawers,shelves:max});
    // Lower the shelf count only when required to maintain the selected
    // hanging type and requested drawer preference; do not fake capacity.
    return selected||cabinet(c,{front:b.frontPreference??(intent==='hanging-shelves'?'open':'hinged'),hanging,drawers,shelves:0});
  };
  let bank;
  if(premium){
    const towers=b.w>=4500?3:2,shelfW=b.w<3400||(towers===3&&b.w<4600)?800:900;
    const bayW=Math.max(1200,Math.min(1700,Math.floor((b.w-100-shelfW)/towers/50)*50));
    const x=Math.floor((b.w-(towers*bayW+shelfW))/2);
    bank=[tower(x,0,'long',{w:bayW}),cabinet(item('shelving',x+bayW,0,{w:shelfW,d:450,h,accent:true}),{front:'open',drawers:0,shelves:6}),tower(x+bayW+shelfW,0,'short',{w:bayW})];
    if(towers===3)bank.push(tower(x+2*bayW+shelfW,0,'long',{w:bayW,accent:true}));
  }else{
    bank=[tower(0,0,'long')];
    if(b.w>=2100)bank.push(cabinet(item('shelving',1200,0,{h:Math.min(2200,b.h-50),accent:true}),{front:'open',drawers:0,shelves:5}));
    if(b.w>=3300)bank.push(tower(2100,0,'short'));
    if(b.w>=4500)bank.push(tower(3300,0,'long',{accent:true}));
  }
  if(bank.some(c=>!c))return [];
  const accept=(p,topology,clearances)=>{
    const m=storageMetrics(p);
    if(intent==='hanging-shelves'&&(m.drawers!==0||!m.longHanging||!m.shelves))return null;
    if(intent==='drawer-rich'&&!m.drawers)return null;
    if(b.frontPreference&&p.pieces.some(c=>c.type==='wardrobe'&&interiorFor(c)?.front!==b.frontPreference))return null;
    if(premium){
      const frontSide={0:'south',90:'east',180:'north',270:'west'};
      const access=p.pieces.filter(c=>['wardrobe','shelving'].includes(c.type)).map(c=>clearancesForFront(p,c,frontSide[c.rotation],c.type==='wardrobe'?900:800));
      if(access.some(c=>!c?.meetsPlanningMinimum))return null;
      clearances=[...clearances,...access];
    }
    return {clearances,topology,storageCount:p.pieces.length,storageIntent:intent,...(b.frontPreference?{frontPreference:b.frontPreference}:{})};
  };
  const dressing=b.kind==='dressing'&&intent!=='hanging-shelves'&&types.has('vanity')&&b.w>=3400&&b.d>=2800;
  const vanityZ=premium?Math.min(1700,b.d-1200):900;
  const vanity=dressing?item('vanity',b.w-500,vanityZ,{rotation:270,accent:true}):null;
  const vanityChair=vanity?item('chair',b.w-1050,vanityZ+360,{rotation:90}):null;
  const linearBench=dressing&&b.w>=3400&&b.d>=3000?item('bench',Math.floor((b.w-1200)/2),b.d-450,{rotation:180,accent:true}):null;
  const centralBench=dressing&&b.w>=4000&&b.d>=3450?item('bench',Math.floor((b.w-1200)/2),Math.floor((b.d-450)/2),{accent:true}):null;
  const oppositeVanity=dressing&&b.w>=3000?item('vanity',b.w-1200,b.d-500,{rotation:180,accent:true}):null;
  const oppositeChair=oppositeVanity?item('chair',b.w-860,b.d-1050):null;
  const out=[build(b,'linear','Single-wall storage','تخزين على جدار واحد','A dedicated hanging bay and open shelving, with a separate seated dressing station and bench where space permits.','قسم تعليق مخصص ورفوف مفتوحة مع تسريحة ومقعد منفصلين حيث تسمح المساحة.',[...bank,...(vanity?[vanity,vanityChair]:[]),...(linearBench?[linearBench]:[])],p=>accept(p,'single-wall',[pass(p.room.d-(linearBench?1050:600)),...(vanity?[pass(p.room.w-1050)]:[])]))];
  if(b.w>=1800&&b.d>=2800){
    const side=tower(0,premium?1500:600,'short',{rotation:90,accent:true});
    if(side)out.push(build(b,'corner','Corner dressing layout','توزيع خزانة زاوية','Perpendicular banks separate long clothing and short hanging or shelves.','خطا خزائن متعامدان يفصلان الملابس الطويلة والتعليق القصير أو الرفوف.',[...bank,side,...(vanity&&b.w>=3600?[vanity,vanityChair]:[]),...(linearBench&&b.d>=3300?[linearBench]:[])],
      p=>accept(p,'L-shape',[pass(p.room.w-(vanity&&b.w>=3600?1650:600)),...(premium?[]:[pass(p.room.d-1800-(linearBench&&b.d>=3300?450:0))])])));
  }
  if(b.d>=2200){
    const opposite=tower(0,b.d-600,'short',{rotation:180,accent:true});
    if(opposite)out.push(build(b,'double','Opposing wardrobe banks','خزائن متقابلة','Opposing banks distinguish long and short hanging across a measured passage.','صفا خزائن للتعليق الطويل والقصير مع ممر محسوب.',[...bank,opposite,...(oppositeVanity?[oppositeVanity,oppositeChair]:[]),...(centralBench?[centralBench]:[])],
      p=>accept(p,'opposing-banks',centralBench?[pass(Math.floor((p.room.d-1650)/2),900),pass(p.room.d-1650-Math.floor((p.room.d-1650)/2),900)]:[pass(p.room.d-(oppositeChair?1650:1200),900)])));
  }
  const options=out.filter(Boolean);
  if(premium)for(const o of options){o.description+=' Aligned tall storage, measured wardrobe widths and recessed display shelving use actual editable cabinetry'+(o.project.pieces.some(c=>c.type==='vanity')?', with a coordinated dressing station.':'.');o.descriptionAr+=' خزائن متراصة بارتفاع موحد وعروض مقاسة ورفوف عرض غائرة قابلة للتعديل'+(o.project.pieces.some(c=>c.type==='vanity')?' مع تسريحة متناسقة.':'.');}
  if(b.frontPreference){for(const o of options){const mirror=b.frontPreference==='sliding-mirror';o.label+=mirror?' · Mirrored sliding fronts':' · Sliding timber fronts';o.labelAr+=mirror?' · درف سحّابة مرايا':' · درف خشبية سحّابة';o.project.name=o.label.slice(0,100);o.description+=' Two overlapping tracks with no exposed wardrobe drawers. Track, mechanism and front finish surcharge are unquoted; the baseline is not the full price.';o.descriptionAr+=' مساران متداخلان دون أدراج خارجية بالخزانة. تكلفة المسار والآلية وتشطيب الدرف غير مسعّرة؛ السعر المرجعي ليس الإجمالي.';}}
  return options;
}
function luxuryBedroom(b){
  const bw=Math.min(2100,b.w-3000),bh=Math.min(2600,b.h-80),bx=Math.floor((b.w-bw)/2);
  const bed=item('bed',bx,0,{w:bw,accent:true}),bedsides=[item('bedside',bx-600,0,{w:600}),item('bedside',bx+bw,0,{w:600})];
  const base=[bed,...bedsides],ward=(x,z,w,rotation,hanging='long')=>{const c=item('wardrobe',x,z,{w,h:bh,rotation});return cabinet(c,{front:'hinged',hanging,shelves:hanging==='long'?1:2,drawers:0})||c;};
  const review=(p,topology)=>{
    const access=reviewProject(p).clearances.map(c=>({component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:c.code==='WARDROBE_FRONT_ACCESS'?900:600,meetsPlanningMinimum:c.mm>=(c.code==='WARDROBE_FRONT_ACCESS'?900:600)}));
    const front={0:'south',90:'east',180:'north',270:'west'},back={0:'north',90:'west',180:'south',270:'east'};
    const more=p.pieces.filter(c=>['bedside','dresser','bench','chair'].includes(c.type)).map(c=>clearancesForFront(p,c,c.type==='chair'?back[c.rotation]:front[c.rotation],600));
    const all=[...access,...more];return all.every(c=>c?.meetsPlanningMinimum)?{topology,clearances:all}:null;
  };
  const rest=[...base,item('bench',0,900,{w:1400,rotation:90,accent:true}),item('dresser',Math.floor((b.w-1600)/2),b.d-500,{w:1600,rotation:180}),item('vanity',0,b.d-1550,{rotation:90,accent:true}),item('chair',500,b.d-1210,{rotation:270}),ward(b.w-600,1750,1600,270)];
  const bankW=Math.min(1500,Math.floor((b.w-2200)/2/100)*100),bankX=Math.floor((b.w-2*bankW)/2);
  const storage=[...base,ward(bankX,b.d-600,bankW,180,'long'),ward(bankX+bankW,b.d-600,bankW,180,'short'),item('vanity',0,b.d-1650,{rotation:90,accent:true}),item('chair',500,b.d-1310,{rotation:270}),item('dresser',b.w-500,b.d-1600,{rotation:270})];
  if(b.d>=4650)storage.push(item('bench',Math.floor((b.w-1200)/2),2700,{accent:true}));
  const z=Math.floor((b.d-bw)/2),sideBed=item('bed',b.w-2100,z,{w:bw,rotation:270,accent:true});
  const suite=[sideBed,item('bedside',b.w-400,z-600,{w:600,rotation:270}),item('bedside',b.w-400,z+bw,{w:600,rotation:270}),item('bench',1650,0,{accent:true}),item('vanity',0,0,{rotation:90,accent:true}),item('chair',500,340,{rotation:270}),ward(0,1800,1800,90,'short'),item('dresser',1500,b.d-500,{rotation:180})];
  return [
   build(b,'rest','Symmetrical bedroom retreat','جناح نوم متناظر','A wide bed with matching oak bedside storage, separate upholstered side bench, dresser, seated vanity and a tall wardrobe.','سرير رحب مع وحدتي تخزين جانبيتين متناسقتين من البلوط، ومقعد جانبي مبطن وتسريحة وكرسي وخزانة ملابس طويلة.',rest,p=>review(p,'centred-bed')),
   build(b,'storage','Bedroom with paired wardrobe wall','غرفة نوم مع جدار خزانتي ملابس','A wide bed facing two tall wardrobes for long and short hanging, with a separate seated dressing area and dresser.','سرير رحب يقابل خزانتي ملابس طويلتين للتعليق الطويل والقصير، مع تسريحة وكرسي ووحدة أدراج منفصلة.',storage,p=>review(p,'bed-and-opposing-storage')),
   build(b,'suite','Side-oriented dressing suite','جناح نوم جانبي مع تسريحة','A rotated wide bed with matching bedside storage, separate dressing station, wardrobe, upholstered bench and dresser.','سرير رحب باتجاه جانبي مع وحدتي تخزين جانبيتين متناسقتين وتسريحة منفصلة وخزانة ملابس ومقعد مبطن ووحدة أدراج.',suite,p=>review(p,'rotated-bedroom-suite'))
  ].filter(Boolean);
}
const roomyBedroomEligible=b=>b.kind==='bedroom'&&b.style!=='luxury'&&b.w>=5500&&b.d>=4500&&b.h>=2300;
function roomyBedroomRows(p){
 const r=reviewProject(p);if(r.counts.errors||r.checks.some(c=>c.severity==='warning'))return null;
 const front={0:'south',90:'east',180:'north',270:'west'},back={0:'north',90:'west',180:'south',270:'east'};
 const access=r.clearances.map(c=>({component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:c.code==='WARDROBE_FRONT_ACCESS'?900:600,meetsPlanningMinimum:c.mm>=(c.code==='WARDROBE_FRONT_ACCESS'?900:600)}));
 const extra=p.pieces.filter(c=>['bedside','dresser','bench','chair'].includes(c.type)).map(c=>clearancesForFront(p,c,c.type==='chair'?back[c.rotation]:front[c.rotation],600));
 const all=[...access,...extra];return all.every(c=>c?.meetsPlanningMinimum)?all:null;
}
function roomyBedroom(b){
 const bw=2100,h=Math.min(2600,b.h-80),x=Math.floor((b.w-bw)/2),bed=item('bed',x,0,{w:bw,accent:true});
 const pair=[bed,item('bedside',x-600,0,{w:600}),item('bedside',x+bw,0,{w:600})];
 const ward=(x,z,w,rotation,hanging='long')=>cabinet(item('wardrobe',x,z,{w,h,rotation}),{front:'hinged',hanging,shelves:hanging==='long'?1:2,drawers:0});
 const vanity=[item('vanity',0,b.d-1550,{rotation:90,accent:true}),item('chair',500,b.d-1210,{rotation:270})];
 const rest=[...pair,...vanity,item('bench',0,900,{w:1400,rotation:90,accent:true}),ward(b.w-600,1800,1800,270),item('dresser',Math.floor((b.w-1800)/2),b.d-500,{w:1800,rotation:180})];
 const storageW=Math.min(1800,Math.floor((b.w-2400)/200)*100),bankX=Math.floor((b.w-2*storageW)/2);
 const storage=[...pair,ward(bankX,b.d-600,storageW,180),ward(bankX+storageW,b.d-600,storageW,180,'short'),...vanity,item('dresser',b.w-500,b.d-1800,{w:1600,rotation:270})];
 if(b.d>=4700)storage.push(item('bench',Math.floor((b.w-1200)/2),2700,{accent:true}));
 const z=Math.floor((b.d-bw)/2),deskW=1800;
 const suite=[item('bed',b.w-2100,z,{w:bw,rotation:270,accent:true}),item('bedside',b.w-400,z-600,{w:600,rotation:270}),item('bedside',b.w-400,z+bw,{w:600,rotation:270}),item('desk',0,0,{w:deskW,rotation:90}),item('chair',800,Math.floor((deskW-500)/2),{rotation:270}),ward(0,b.d-1700,1600,90,'short'),item('dresser',1800,b.d-500,{w:1600,rotation:180}),item('bench',1800,0,{w:1400,accent:true})];
 const make=(id,label,ar,desc,descAr,pieces,topology)=>pieces.some(c=>!c)?null:build(b,id,label,ar,desc,descAr,pieces,p=>{const rows=roomyBedroomRows(p);return rows?{topology,clearances:rows,roomyBedroom:true}:null;});
 return [
  make('rest','Wide bedroom retreat','غرفة نوم رحبة','A wide bed and paired bedsides, separate seated vanity, dresser, side bench and long-hanging wardrobe.','سرير عريض ووحدتا جانب وتسريحة مع كرسي ووحدة أدراج ومقعد وخزانة تعليق طويلة.',rest,'centred-bed'),
  make('storage','Paired clothing wall bedroom','غرفة نوم بجدار خزائن مزدوج','A wide bed faces separate long- and short-hanging tall wardrobes; a seated vanity and dresser form independent grooming and folded storage.','سرير عريض يقابل خزانتي تعليق طويل وقصير مع تسريحة وكرسي ووحدة أدراج مستقلة.',storage,'bed-and-opposing-storage'),
  make('suite','Bedroom and independent work suite','غرفة نوم مع جناح عمل مستقل','A rotated wide bed, separate seated desk, wardrobe, dresser and bench form distinct rest, work and clothing zones.','سرير عريض باتجاه جانبي ومكتب مستقل مع كرسي وخزانة ووحدة أدراج ومقعد لمناطق نوم وعمل وتخزين منفصلة.',suite,'rotated-bed-work-zone')
 ].filter(Boolean);
}
const premiumBedroomEligible=b=>b.kind==='bedroom'&&b.style==='luxury'&&b.w>=5000&&b.d>=4000&&b.h>=2300||roomyBedroomEligible(b);
function bedroom(b,_all=false,forceLegacy=false){
  if(!forceLegacy&&roomyBedroomEligible(b)){
    const rich=roomyBedroom(b);if(b.budget===undefined&&rich.length===3)return rich;
    const basic=bedroom(b,_all,true);
    return ['rest','storage','suite'].flatMap(id=>{const a=rich.find(o=>o.id===id),c=basic.find(o=>o.id===id),rows=c?roomyBedroomRows(c.project):null;
     if(a&&(b.budget===undefined||a.estimate.total<=b.budget||!rows||a.estimate.total<=c.estimate.total))return [a];
     if(!rows)return a?[a]:[];
     c.review.clearances=rows;c.review.simplerPricedAlternative=true;c.label+=' · simpler priced alternative';c.labelAr+=' · بديل مسعّر أبسط';c.project.name=c.label.slice(0,100);return [c];
    });
  }
  if(!forceLegacy&&premiumBedroomEligible(b))return luxuryBedroom(b);
  const out=[];
  // Actual editable bed platform catalogue footprint: 1900 × 2100.
  if(b.w>=3100&&b.d>=2700){
    const x=Math.floor((b.w-1900)/2),bed=item('bed',x,0,{accent:true});
    const bedsides=[item('bedside',x-550,0),item('bedside',x+1900,0)];
    const basic=[bed,...bedsides];
    const restful=[...basic];
    const hasDresser=types.has('dresser')&&b.d>=4000;
    // Preserve 600 mm between bed and bench AND beyond the bench; use a lateral bench only if the sleeping side stays clear.
    const footBench=!forceLegacy&&types.has('bench')&&b.d>=3750&&(!hasDresser||b.d>=4250);
    const sideBench=!forceLegacy&&types.has('bench')&&!footBench&&b.d>=3350&&x-450>=600;
    if(footBench)restful.push(item('bench',Math.floor((b.w-1200)/2),2700,{accent:true}));
    else if(sideBench)restful.push(item('bench',0,900,{rotation:90,accent:true}));
    if(hasDresser)restful.push(item('dresser',Math.floor((b.w-1200)/2),b.d-500,{rotation:180}));
    const restVanity=b.w>=4800&&b.d>=4000&&b.h>=1800;
    if(restVanity)restful.push(item('vanity',0,2700,{rotation:90,accent:true}),item('chair',500,3040,{rotation:270}));
    const restWardrobe=restVanity&&b.h>=1900;
    if(restWardrobe)restful.push(item('wardrobe',b.w-600,1800,{rotation:270,h:Math.min(2400,b.h-50)}));
    const restDescription='A coordinated bed and bedside pair.'+(footBench?' A separate foot bench has clear floor on both sides.':sideBench?' A lateral bench leaves the bed-foot route open.':'')+(hasDresser?' A dresser provides folded storage.':'')+(restVanity?' A seated vanity forms a dressing area.':'')+(restWardrobe?' A side wardrobe provides hanging storage.':'');
    const restDescriptionAr='سرير ووحدتا تخزين جانبيتان متناسقتان.'+(footBench?' مقعد منفصل أمام السرير مع مساحة حركة واضحة على جانبيه.':sideBench?' مقعد جانبي يترك ممر قدم السرير مفتوحاً.':'')+(hasDresser?' وحدة أدراج للملابس المطوية.':'')+(restVanity?' تسريحة وكرسي لمنطقة تجهيز مستقلة.':'')+(restWardrobe?' خزانة ملابس جانبية للتعليق.':'');
    out.push(build(b,'rest','Balanced bedroom','غرفة نوم متوازنة',restDescription,restDescriptionAr,restful,p=>{
      const access=reviewProject(p).clearances.map(c=>({component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:c.code==='WARDROBE_FRONT_ACCESS'?800:600,meetsPlanningMinimum:c.mm>=(c.code==='WARDROBE_FRONT_ACCESS'?800:600)}));
      const front={0:'south',90:'east',180:'north',270:'west'},back={0:'north',90:'west',180:'south',270:'east'};
      const extra=p.pieces.filter(c=>['bench','dresser','chair'].includes(c.type)).map(c=>clearancesForFront(p,c,c.type==='chair'?back[c.rotation]:front[c.rotation],600));
      const all=[...access,...extra];return all.every(c=>c?.meetsPlanningMinimum)?{clearances:all,topology:'centred-bed',storageCount:2}:null;
    }));
    if(b.d>=3600){
      const two=b.w>=4600,wardrobe=item('wardrobe',Math.floor((b.w-(two?2400:1200))/2),b.d-600,{rotation:180,h:Math.min(2400,b.h-50)});
      const wardrobes=two?[wardrobe,item('wardrobe',wardrobe.x+1200,b.d-600,{rotation:180,h:Math.min(2400,b.h-50),accent:true})]:[wardrobe];
      const seated=b.w>=4300&&b.d>=4000&&b.h>=1800;
      const vanityZone=seated?[item('vanity',0,2100,{rotation:90,accent:true}),item('chair',500,2440,{rotation:270})]:b.w>=4300&&b.h>=1800?[item('vanity',0,1700,{rotation:90,accent:true})]:[];
      out.push(build(b,'storage','Bedroom with wardrobe wall','غرفة نوم مع جدار خزائن','The bed faces a separate wardrobe bank with walking space between.','السرير يقابل خزانة مستقلة مع ممر بينهما.',[...basic,...wardrobes,...vanityZone,...(b.w>=4200?[item('shelving',0,b.d-350,{rotation:180,h:Math.min(2200,b.h-50),accent:true})]:[])],
        p=>({clearances:[pass(p.room.d-2700,900)],topology:'bed-and-opposing-storage',storageCount:3})));
    }
  }
  if(b.w>=3950&&b.d>=3100){
    const z=Math.floor((b.d-1900)/2),bed=item('bed',b.w-2100,z,{rotation:270,accent:true});
    const table=item('bedside',b.w-400,z-550,{rotation:270});
    const table2=z+1900+550<=b.d?item('bedside',b.w-400,z+1900,{rotation:270}):null;
    const desk=item('desk',0,Math.floor((b.d-1600)/2),{rotation:90});
    // Side table bounds are rotated; the 400 mm head-side footprint fits east wall.
    out.push(build(b,'suite','Side-oriented bedroom studio','غرفة نوم مع مكتب','A rotated bed and separate editable desk divide rest and work zones.','سرير باتجاه جانبي ومكتب مستقل لمنطقتي النوم والعمل.',[bed,table,...(table2?[table2]:[]),desk,item('chair',700,z+700,{rotation:270}),...(b.d>=3600&&types.has('dresser')?[item('dresser',0,0,{accent:true})]:[])],
      p=>({clearances:[pass(p.room.w-3350,600)],topology:'rotated-bed-work-zone',storageCount:2})));
  }
  return out.filter(Boolean);
}
const roomyLivingEligible=b=>b.kind==='living'&&b.style!=='luxury'&&b.w>=5600&&b.d>=4800&&b.h>=2400;
function roomyLiving(b){
 const center=w=>Math.floor((b.w-w)/2),sw=Math.min(3000,Math.floor((b.w-2800)/100)*100),mw=Math.min(3200,Math.floor((b.w-2400)/100)*100),mh=Math.min(2500,b.h-80),cw=1600;
 const sofa=item('sofa',center(sw),0,{w:sw,accent:true}),tables=[item('side-table',center(sw)-500,100),item('side-table',center(sw)+sw,100)];
 const display=(x,z,rotation=180)=>cabinet(item('display',x,z,{w:1000,h:mh,rotation,accent:true}),{front:'glass',shelves:4,drawers:0});
 const framed=[item('media-wall',center(mw),b.d-420,{w:mw,h:mh,rotation:180}),display(center(mw)-1100,b.d-420),display(center(mw)+mw+100,b.d-420)];
 const media=[sofa,...tables,item('coffee-table',center(cw),1500,{w:cw,d:700}),item('lounge-chair',0,1900,{rotation:90,accent:true}),item('lounge-chair',b.w-860,1900,{rotation:270,accent:true}),...framed];
 const southern=item('sofa',center(sw),b.d-950,{w:sw,rotation:180,accent:true}),talk=[sofa,southern,...tables,item('side-table',center(sw)-500,b.d-600),item('side-table',center(sw)+sw,b.d-600),item('coffee-table',center(cw),Math.floor((b.d-700)/2),{w:cw,d:700}),cabinet(item('sideboard',0,1600,{w:1800,rotation:90}),{front:'hinged',shelves:1,drawers:1}),display(b.w-420,1800,270)];
 const sectionW=Math.min(3500,Math.floor((b.w-1800)/100)*100),corner=[item('sectional',center(sectionW),0,{w:sectionW,accent:true}),item('coffee-table',center(cw),2300,{w:cw,d:700}),...framed,item('lounge-chair',0,2300,{rotation:90,accent:true}),item('side-table',0,1750),item('side-table',b.w-500,2300)];
 const make=(id,label,ar,desc,descAr,pieces,topology)=>pieces.some(c=>!c)?null:build(b,id,label,ar,desc,descAr,pieces,p=>{const rows=livingReviewRows(p,500);return rows?{topology,clearances:rows,roomyLiving:true}:null;});
 return [
  make('media','Framed entertaining lounge','جلسة ضيافة مع جدار تلفاز','A wide sofa and two perpendicular lounge chairs form a conversation group around a broad coffee table, facing aligned media cabinetry and two glazed displays; screen supply excluded.','كنبة رحبة وكرسيا استرخاء متعامدان حول طاولة وسط واسعة مقابل خزائن تلفاز وخزانتي عرض زجاجيتين متناسقتين؛ الشاشة غير مشمولة.',media,'media-lounge'),
  make('conversation','Opposing sofa salon','صالون بكنبتين متقابلتين','Two wide opposing sofas face a central coffee table, with side tables, a closed serving sideboard and a separate glazed display. No television is included.','كنبتان رحبتان متقابلتان حول طاولة وسط، مع طاولات جانبية وكونسول تخزين مغلق وخزانة عرض زجاجية مستقلة. لا يشمل تلفازاً.',talk,'conversation-group'),
  make('corner','Sectional and reading lounge','جلسة زاوية وركن قراءة','A broad sectional faces coordinated media and display storage, with a separate reading chair and adjacent side table; screen supply excluded.','كنبة زاوية رحبة تقابل خزائن تلفاز وعرض متناسقة مع كرسي قراءة مستقل وطاولة جانبية؛ الشاشة غير مشمولة.',corner,'sectional-feature-wall')
 ].filter(Boolean);
}
const premiumLivingEligible=b=>b.kind==='living'&&b.style==='luxury'&&b.w>=5000&&b.d>=4200&&b.h>=2300||roomyLivingEligible(b);
function luxuryLiving(b){
  const center=w=>Math.floor((b.w-w)/2),sofaW=Math.min(2600,Math.floor((b.w-2600)/100)*100),sectionW=Math.min(3300,Math.floor((b.w-1800)/100)*100);
  const mediaW=Math.min(3000,Math.floor((b.w-2200)/100)*100),mediaH=Math.min(2500,b.h-80);
  const coffeeW=Math.min(1500,Math.floor((b.w-3600)/100)*100);
  const sofa=item('sofa',center(sofaW),0,{w:sofaW,accent:true}),coffee=item('coffee-table',center(coffeeW),1450,{w:coffeeW,d:650});
  const tables=[item('side-table',center(sofaW)-500,100),item('side-table',center(sofaW)+sofaW,100)];
  const mediaWall=()=>{const x=center(mediaW),z=b.d-420;const unit=item('media-wall',x,z,{w:mediaW,h:mediaH,rotation:180});
    const display=dx=>{const c=item('display',dx,z,{w:900,h:mediaH,rotation:180});return cabinet(c,{front:'glass',shelves:4,drawers:0})||c;};
    return [unit,display(x-1000),display(x+mediaW+100)];
  };
  const review=(p,topology,sideGap)=>{
    const current=reviewProject(p),seat=current.clearances.filter(c=>c.code==='SEATING_FRONT_ACCESS').map(c=>({component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:500,meetsPlanningMinimum:c.mm>=500}));
    const dirs={0:'south',90:'east',180:'north',270:'west'};
    const storage=p.pieces.filter(c=>['media-wall','tv','display','sideboard','console'].includes(c.type)).map(c=>clearancesForFront(p,c,dirs[c.rotation],c.type==='console'?600:800));
    const checks=[...seat,...storage,pass(sideGap,600)];
    if(current.counts.errors||current.checks.some(c=>c.severity==='warning')||!checks.every(c=>c?.meetsPlanningMinimum))return null;
    return {topology,clearances:checks};
  };
  const media=[sofa,coffee,...tables,item('lounge-chair',0,1700,{rotation:90,accent:true}),item('console',b.w-350,1700,{rotation:270}),...mediaWall()];
  const talk=[sofa,coffee,...tables,item('lounge-chair',center(1900),2700,{rotation:180,accent:true}),item('lounge-chair',center(1900)+1040,2700,{rotation:180,accent:true}),item('console',0,1700,{rotation:90,accent:true})];
  const sideboard=item('sideboard',b.w-480,1700,{rotation:270});talk.push(cabinet(sideboard,{front:'hinged',shelves:1,drawers:1})||sideboard);
  const corner=[item('sectional',center(sectionW),0,{w:sectionW,accent:true}),item('coffee-table',center(coffeeW),2250,{w:coffeeW,d:650}),...mediaWall(),item('lounge-chair',0,2100,{rotation:90,accent:true}),item('side-table',b.w-500,2100)];
  return [
    build(b,'media','Framed media lounge','جلسة مع جدار تلفاز متناسق','A generous sofa, oak tables and side lounge chair face a coordinated media wall with two aligned glazed display cabinets. The television screen is excluded.','كنبة رحبة وطاولات بلوط وكرسي استرخاء جانبي تقابل جدار تلفاز متناسق مع خزانتي عرض زجاجيتين بمحاذاة واحدة. الشاشة غير مشمولة.',media,p=>review(p,'media-lounge',center(sofaW)-500)),
    build(b,'conversation','Formal conversation salon','صالون حوار رسمي','A wide sofa and two facing lounge chairs form an intimate conversation group, with an independent console and closed serving storage.','كنبة رحبة وكرسيا استرخاء متقابلان يشكلان جلسة حوار متقاربة، مع كونسول وتخزين مغلق مستقل.',talk,p=>review(p,'conversation-group',center(sofaW)-500)),
    build(b,'corner','Grand sectional and feature wall','كنبة زاوية رحبة وجدار مميز','A wide L-shaped sectional and separate lounge chair face coordinated media cabinetry and paired glazed display storage. The television screen is excluded.','كنبة زاوية رحبة وكرسي استرخاء مستقل يقابلان خزائن تلفاز متناسقة وخزانتي عرض زجاجيتين. الشاشة غير مشمولة.',corner,p=>review(p,'sectional-feature-wall',center(sectionW)))
  ].filter(Boolean);
}
function livingReviewRows(p,seatMin=400){
 const review=reviewProject(p);if(review.counts.errors||review.checks.some(c=>c.severity==='warning'))return null;
 const rows=review.clearances.filter(c=>['SEATING_FRONT_ACCESS','STORAGE_FRONT_ACCESS'].includes(c.code)).map(c=>{const piece=p.pieces.find(v=>v.id===c.pieceId),minimum=c.code==='SEATING_FRONT_ACCESS'?seatMin:piece?.type==='console'?600:800;return {component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:minimum,meetsPlanningMinimum:c.mm>=minimum};});
 return rows.every(c=>c.meetsPlanningMinimum)?rows:null;
}
function legacyLivingReview(p,topology,flank){const actual=livingReviewRows(p);return actual?{topology,clearances:[...actual,pass(flank,600)]}:null;}
function living(b,_all=false,forceLegacy=false){
  if(!forceLegacy&&roomyLivingEligible(b)){
   const rich=roomyLiving(b);if(b.budget===undefined&&rich.length===3)return rich;
   const basic=living(b,_all,true);
   return ['media','conversation','corner'].flatMap(id=>{const a=rich.find(o=>o.id===id),c=basic.find(o=>o.id===id),rows=c?livingReviewRows(c.project,400):null;
    if(a&&(b.budget===undefined||a.estimate.total<=b.budget||!rows||a.estimate.total<=c.estimate.total))return [a];
    if(!rows)return a?[a]:[];
    c.review.clearances=rows;c.review.simplerPricedAlternative=true;c.label+=' · simpler priced alternative';c.labelAr+=' · بديل مسعّر أبسط';c.project.name=c.label.slice(0,100);return [c];
   });
  }
  if(!forceLegacy&&premiumLivingEligible(b))return luxuryLiving(b);
  if(b.w<3400||b.d<3300)return [];
  const center=(w)=>Math.floor((b.w-w)/2);
  const sofa=item('sofa',center(2200),0,{accent:true});
  const coffee=item('coffee-table',center(1200),1400);
  const mediaType=types.has('media-wall')&&b.w>=3400&&b.h>=2300?'media-wall':'tv',media=types.get(mediaType);
  const sideTables=types.has('side-table')&&b.w>=4400?[item('side-table',center(2200)-500,100),item('side-table',center(2200)+2200,100)]:[];
  const mediaExtras=b.w>=5000&&b.d>=4000?[item('lounge-chair',0,1700,{rotation:90,accent:true}),item('console',b.w-350,b.h>=2100?Math.min(1700,b.d-420-800-1200):1700,{rotation:270})]:[];
  const pairedDisplay=b.style==='luxury'&&b.w>=5000&&b.h>=2100&&types.has('display');
  const out=[build(b,'media','Media lounge','جلسة مع تلفاز','A sofa faces an editable media unit with a central coffee table, side seating and a separate console where space permits.','كنبة تقابل وحدة تلفاز مع طاولة وسط ومقعد جانبي وكونسول حيث تسمح المساحة.',[sofa,coffee,...sideTables,...mediaExtras,item(mediaType,center(media.w),b.d-media.d,{rotation:180}),...(b.w>=5000&&types.has('display')&&b.h>=2100?[item('display',0,b.d-420,{rotation:180,accent:true,...(pairedDisplay?{h:Math.min(Math.max(2100,media.h),b.h-50)}:{})})]:[]),...(pairedDisplay?[item('display',b.w-1000,b.d-420,{rotation:180,accent:true,h:Math.min(Math.max(2100,media.h),b.h-50)})]:[])],
    p=>legacyLivingReview(p,'media-lounge',center(2200)-(sideTables.length?500:0)))];
  if(b.d>=3500){
    const chairs=[item('lounge-chair',center(1900),b.d-860,{rotation:180,accent:true}),
      item('lounge-chair',center(1900)+1040,b.d-860,{rotation:180,accent:true})];
    out.push(build(b,'conversation','Conversation lounge','جلسة حوار','Opposing sofa and lounge chairs create a conversation group around the table.','كنبة وكراسي استرخاء متقابلة حول طاولة الوسط.',[sofa,coffee,...sideTables,...chairs,...(b.w>=5000&&types.has('console')?[item('console',0,1700,{rotation:90,accent:true})]:[])],
      p=>legacyLivingReview(p,'conversation-group',center(2200)-(sideTables.length?500:0))));
  }
  if(b.w>=4200&&b.d>=3900&&types.has('sectional')){
    const coffeeZ=b.d-media.d-800-2200>=500?2200:2150,coffeeDepth=Math.min(620,b.d-media.d-800-coffeeZ);
    const sectional=item('sectional',center(2900),0,{accent:true}),group=[sectional,item('coffee-table',center(1200),coffeeZ,{d:coffeeDepth}),
      item(mediaType,center(media.w),b.d-media.d,{rotation:180})];
    if(b.w>=5000&&types.has('display')&&b.h>=2100)group.push(item('display',0,b.d-420,{rotation:180}));
    const layered=b.w>=5000&&b.d>=4000;
    if(layered){
      group.push(item('lounge-chair',0,b.h>=2100?Math.min(2000,b.d-420-800-860):2000,{rotation:90,accent:true}),item('side-table',b.w-500,2100));
      if(b.h>=2100)group.push(item('display',b.w-1000,b.d-420,{rotation:180,accent:true}));
    }
    out.push(build(b,'corner','Sectional and feature wall','كنبة زاوية وجدار مميز','A real sectional, coffee table and coordinated media wall, with independent side seating and display cabinets where space permits.','كنبة زاوية وطاولة وسط وجدار تلفاز متناسق مع مقعد جانبي وخزائن عرض حيث تسمح المساحة.',group,
      p=>legacyLivingReview(p,'sectional-feature-wall',center(2900))));
  } else if(b.w>=4200&&b.d>=3800){
    const chair=item('lounge-chair',0,1800,{rotation:90,accent:true});
    out.push(build(b,'corner','Side lounge and display','جلسة جانبية مع تخزين','A perpendicular lounge chair, central table and separate display storage create distinct zones.','كرسي استرخاء جانبي وطاولة وسط وتخزين مستقل.',[sofa,coffee,chair,item('sideboard',center(1800),b.d-480,{rotation:180})],p=>legacyLivingReview(p,'corner-lounge',center(2200))));
  }
  return out.filter(Boolean);
}
function luxuryDining(b){
  const W=Math.min(2600,Math.floor((b.w-2300)/100)*100),D=1100;
  const ensemble=(w,d,seats,withStorage=false)=> {
    const x=Math.floor((b.w-w)/2), z=Math.max(Math.floor((b.d-d)/2),withStorage?1630:0);
    const table=item('dining-table',x,z,{w,d,accent:seats===6});
    const offsets=[Math.floor(w/4)-250,Math.floor(w*3/4)-250];
    const chairs=[...offsets.map(dx=>item('chair',x+dx,z-550)),...offsets.map(dx=>item('chair',x+dx,z+d,{rotation:180}))];
    if(seats===6)chairs.push(item('chair',x-550,z+Math.floor((d-500)/2),{rotation:90}),item('chair',x+w,z+Math.floor((d-500)/2),{rotation:270}));
    return [table,...chairs];
  };
  const storage=(formal=false)=>{
    const w=formal?Math.min(2200,Math.floor((b.w-2100)/100)*100):1800;
    const c=item('sideboard',Math.floor((b.w-w)/2),0,{w});
    return cabinet(c,{front:'hinged',shelves:1,drawers:1})||c;
  };
  const displays=side=>{
    if(b.h<2100||!types.has('display'))return [];
    const h=Math.min(2250,b.h-80);
    return [side.x-1100,side.x+side.w+100].map(x=>{const c=item('display',x,0,{h});return cabinet(c,{front:'glass',shelves:4,drawers:0})||c;});
  };
  const review=(p,topology)=>{
    const back={0:'north',90:'west',180:'south',270:'east'},front={0:'south',90:'east',180:'north',270:'west'};
    const checks=p.pieces.filter(c=>['chair','sideboard','display'].includes(c.type)).map(c=>clearancesForFront(p,c,c.type==='chair'?back[c.rotation]:front[c.rotation],600));
    const t=p.pieces.find(c=>c.type==='dining-table');
    if(!t||checks.some(c=>!c?.meetsPlanningMinimum))return null;
    return {topology,clearances:[...checks,pass(Math.min(t.x,p.room.w-t.x-t.w),600)]};
  };
  const formalStorage=storage(true);
  return [
    build(b,'four','Intimate oak dining','سفرة بلوط هادئة','A generous four-place oak table, sand-toned chairs and closed serving storage.','طاولة بلوط رحبة بأربعة مقاعد رملية وتخزين مغلق لأدوات السفرة.',[...ensemble(2000,1000,4,true),storage()],p=>review(p,'four-seat-table')),
    build(b,'six','Grand six-seat dining','سفرة فاخرة بستة مقاعد','A measured longer walnut table with six individual sand-toned chairs and access behind every seat.','طاولة جوز أطول وفق القياسات وستة كراسي رملية مستقلة مع مسافة حركة خلف كل مقعد.',ensemble(W,D,6),p=>review(p,'six-seat-table')),
    build(b,'service','Formal dining salon','صالون سفرة رسمي','A longer six-seat walnut table with a coordinated serving wall, closed storage and symmetrical glazed display cabinets where ceiling height permits.','طاولة جوز رحبة بستة مقاعد مع جدار تقديم متناسق وتخزين مغلق وخزائن عرض زجاجية متناظرة حيث يسمح ارتفاع السقف.',[...ensemble(W,D,6,true),formalStorage,...displays(formalStorage)],p=>review(p,'table-and-sideboard'))
  ].filter(Boolean);
}
function dining(b){
  if(b.style==='luxury'&&b.w>=4500&&b.d>=4400)return luxuryDining(b);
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
    out.push(build(b,'service','Dining with service storage','سفرة مع بوفيه','Four or six real seats paired with a separate sideboard for table settings.','أربعة أو ستة مقاعد حقيقية مع بوفيه مستقل لأدوات السفرة.',[table,...chairs,...(b.w>=4300?head:[]),side,...(b.d>=4500&&b.w>=4500&&types.has('display')&&b.h>=2100?[item('display',0,b.d-420,{rotation:180,accent:true})]:[])],
      p=>({topology:'table-and-sideboard',storageCount:1,clearances:[pass(Math.min(z-1030,b.d-z-1550),600),pass(Math.min(x,b.w-x-2000)-(b.w>=4300?550:0),600)]})));
  }
  return out.filter(Boolean);
}
const roomyOfficeEligible=b=>b.kind==='office'&&b.style!=='luxury'&&b.w>=4000&&b.d>=3500&&b.h>=2100;
const premiumOfficeEligible=b=>b.kind==='office'&&b.h>=2100&&(b.style==='luxury'&&b.w>=3800&&b.d>=3200||roomyOfficeEligible(b));
function officeReviewRows(p,seatMin=600){
 const checked=reviewProject(p);if(checked.counts.errors||checked.checks.some(c=>c.severity==='warning'))return null;
 const front={0:'south',90:'east',180:'north',270:'west'},back={0:'north',90:'west',180:'south',270:'east'};
 const seats=p.pieces.filter(c=>c.type==='chair').map(c=>clearancesForFront(p,c,back[c.rotation],seatMin));
 const storage=p.pieces.filter(c=>['shelving','display','wardrobe','sideboard','tall','dresser','console'].includes(c.type)).map(c=>clearancesForFront(p,c,front[c.rotation],c.type==='console'?600:800));
 const lounge=checked.clearances.filter(c=>c.code==='SEATING_FRONT_ACCESS').map(c=>({component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:400,meetsPlanningMinimum:c.mm>=400}));
 const rows=[...seats,...storage,...lounge];return rows.every(c=>c?.meetsPlanningMinimum)?rows:null;
}
function officeReview(p,topology,seatMin=600){const clearances=officeReviewRows(p,seatMin);return clearances?{topology,clearances}:null;}
function luxuryOffice(b){
 const w=Math.min(2200,Math.floor((b.w-2000)/100)*100),x=Math.floor((b.w-w)/2),h=Math.min(2400,b.h-80);
 const shelf=(x,z,rotation=0)=>{const c=item('shelving',x,z,{h,rotation});return cabinet(c,{front:'open',shelves:6,drawers:0})||c;};
 const display=(x,z)=>{const c=item('display',x,z,{w:900,h});return cabinet(c,{front:'glass',shelves:4,drawers:0})||c;};
 const closed=(x,z,w,rotation=0)=>{const c=item('sideboard',x,z,{w,rotation});return cabinet(c,{front:'hinged',shelves:1,drawers:1})||c;};
 const focus=[item('desk',x,0,{w}),item('chair',x+Math.floor((w-500)/2),800,{rotation:180}),shelf(x-1000,0),display(x+w+100,0),item('lounge-chair',0,1900,{rotation:90,accent:true}),item('side-table',0,1300),item('console',b.w-350,1900,{rotation:270})];
 const cw=Math.min(2200,Math.floor((b.d-1400)/100)*100),cz=700;
 const corner=[item('desk',0,cz,{w:cw,rotation:90}),item('chair',800,cz+Math.floor((cw-500)/2),{rotation:270}),shelf(1000,0),closed(2000,0,1600),item('lounge-chair',b.w-860,b.d-860,{rotation:180,accent:true}),item('side-table',b.w-1360,b.d-500)];
 const dw=Math.min(1800,Math.floor((b.w-2000)/100)*100),depth=Math.min(700,Math.floor((b.d-2000)/2/50)*50),dx=Math.floor((b.w-dw)/2),cx=dx+Math.floor((dw-500)/2);
 const shared=[item('desk',dx,0,{w:dw,d:depth}),item('chair',cx,depth+50,{rotation:180}),item('desk',dx,b.d-depth,{w:dw,d:depth,rotation:180}),item('chair',cx,b.d-depth-600,{rotation:0}),shelf(0,1150,90),closed(b.w-480,1000,1200,270)];
 return [
  build(b,'focus','Executive work and reading room','مكتب تنفيذي وركن قراءة',b.style==='luxury'?'A wide walnut desk and seated workspace framed by open and glazed storage, with an independent lounge chair, side table and console.':'A wide desk framed by coordinated open and glazed storage, with a separate reading chair, side table and console.',b.style==='luxury'?'مكتب جوز رحب ومساحة جلوس بين رفوف مفتوحة وخزانة عرض زجاجية مع كرسي استرخاء وطاولة جانبية وكونسول مستقل.':'مكتب رحب بين رفوف مفتوحة وخزانة عرض زجاجية مع كرسي قراءة وطاولة جانبية وكونسول مستقل.',focus,p=>officeReview(p,'single-workstation',800)),
  build(b,'corner-office','Library and visitor study','مكتب دراسة ومكتبة',b.style==='luxury'?'A perpendicular walnut desk and seated work zone, open shelving, closed storage and a separate visitor chair with side table.':'A perpendicular desk with coordinated open and closed storage and a separate visitor chair with side table.',b.style==='luxury'?'مكتب جوز متعامد ومساحة عمل بكرسي، ورفوف مفتوحة وتخزين مغلق مع كرسي زائر وطاولة جانبية مستقلة.':'مكتب متعامد مع رفوف مفتوحة وتخزين مغلق وكرسي زائر وطاولة جانبية مستقلة.',corner,p=>officeReview(p,'desk-and-side-shelf',800)),
  build(b,'shared','Two-person atelier','استوديو عمل لشخصين','Opposing desks and individually aligned chairs form two independent workstations with a measured central passage, open shelving and closed storage. Desk depth adapts to available room size.','مكتبان متقابلان وكرسيان بمحاذاة صحيحة لمحطتي عمل مستقلتين وممر وسطي محسوب ورفوف مفتوحة وتخزين مغلق. يتكيف عمق المكتب مع قياسات الغرفة.',shared,p=>officeReview(p,'opposing-workstations',800))
 ].filter(Boolean);
}
function office(b,_all=false,forceLegacy=false){
  if(!forceLegacy&&premiumOfficeEligible(b)){
    const rich=luxuryOffice(b);
    if(!roomyOfficeEligible(b))return rich;
    // Retain an actual cheaper programme when a measured budget cannot
    // accommodate its richer corresponding layout; no fictitious discount.
    if(b.budget===undefined)return rich;
    const simpler=office(b,_all,true);
    return ['focus','corner-office','shared'].flatMap(id=>{
      const premium=rich.find(o=>o.id===id),basic=simpler.find(o=>o.id===id);
      if(premium&&premium.estimate.total<=b.budget)return [premium];
      if(!basic)return premium?[premium]:[];
      if(premium&&premium.estimate.total<=basic.estimate.total)return [premium];
      basic.label+=' · simpler priced alternative';basic.labelAr+=' · بديل مسعّر أبسط';
      basic.project.name=basic.label.slice(0,100);basic.description+=' This simpler arrangement reduces the demonstration subtotal; accessories and installation remain unquoted.';basic.descriptionAr+=' يقلّل هذا التوزيع الأبسط المجموع التجريبي؛ لا تشمل الأسعار الإكسسوارات والتركيب.';basic.review.simplerPricedAlternative=true;
      return [basic];
    });
  }
  if(b.w<2200||b.d<1850)return [];
  const center=(w)=>Math.floor((b.w-w)/2),x=center(1600);
  const work=[item('desk',x,0,{accent:true}),item('chair',x+550,700,{rotation:180})];
  if(b.w>=4000){const shelf=item('shelving',0,0,{h:Math.min(2200,b.h-50)});work.push(cabinet(shelf,{front:'open',shelves:5})||shelf);}
  if(b.w>=3600&&b.d>=3000&&types.has('console'))work.push(item('console',b.w-1200,b.d-350,{rotation:180}));
  const out=[build(b,'focus','Focused workstation','محطة عمل فردية','An editable desk and chair with measured floor space behind the seat.','مكتب وكرسي قابلان للتعديل مع مساحة حركة خلف المقعد.',work,
    p=>officeReview(p,'single-workstation'))];
  if(b.w>=2400&&b.d>=2300){
    const workCorner=[item('desk',0,0,{accent:true}),item('chair',550,700,{rotation:180}),
      item('shelving',0,1350,{rotation:90,h:Math.min(2200,b.h-50)})];
    out.push(build(b,'corner-office','Work and storage corner','ركن عمل وتخزين','A desk and separate perpendicular shelving bank for editable office storage.','مكتب مع رفوف مستقلة متعامدة للتخزين القابل للتعديل.',workCorner,
      p=>officeReview(p,'desk-and-side-shelf')));
  }
  if(b.d>=3100){
    const dual=[...work.filter(c=>c.type!=='console'),item('desk',x,b.d-700,{rotation:180,accent:true}),item('chair',x+550,b.d-1250,{rotation:0})];
    out.push(build(b,'shared','Shared home office','مكتب منزلي مشترك','Opposing independent workstations with a measured central passage.','محطتا عمل مستقلتان متقابلتان مع ممر وسطي محسوب.',dual,
      p=>officeReview(p,'opposing-workstations')));
  }
  return out.filter(Boolean);
}
const roomyEntrywayEligible=b=>b.kind==='entryway'&&b.style==='luxury'&&b.w>=4500&&b.d>=3500&&b.h>=2300;
const premiumEntrywayEligible=b=>b.kind==='entryway'&&b.style==='luxury'&&b.w>=3500&&b.d>=2400&&b.h>=2100;
function entryReviewRows(p,premium=false){
 const r=reviewProject(p);if(r.counts.errors||r.checks.some(c=>c.severity==='warning'&&!['UNQUOTED_SHOE_STORAGE','EXCLUDED_APPLIANCES'].includes(c.code)))return null;
 const rows=r.clearances.filter(c=>['ENTRY_STORAGE_FRONT_ACCESS','ENTRY_CONSOLE_FRONT_ACCESS','ENTRY_BENCH_FRONT_ACCESS','WARDROBE_FRONT_ACCESS','SHOE_STORAGE_FRONT_ACCESS'].includes(c.code)).map(c=>{const min=c.code==='ENTRY_CONSOLE_FRONT_ACCESS'?(premium?800:600):c.code==='ENTRY_BENCH_FRONT_ACCESS'?(premium?600:400):800;return {component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:min,meetsPlanningMinimum:c.mm>=min};});
 return rows.every(c=>c.meetsPlanningMinimum)?rows:null;
}
// Real full drawer movement can intersect a measured doorway reserve even
// when the closed console fits. Try only parallel translation of the existing
// console to the nearest reserve edge; never change size, finish, rotation,
// door position or other furniture. Recheck the entire authoritative model.
function adjustEntryConsole(candidate,premium){
 const p=candidate.project,r=reviewProject(p),warnings=r.checks.filter(c=>c.severity==='warning'&&!['UNQUOTED_SHOE_STORAGE','EXCLUDED_APPLIANCES'].includes(c.code)),console=p.pieces.find(c=>c.type==='console'),doors=p.room.features?.filter(f=>f.type==='door')??[];
 if(r.counts.errors||!console||p.pieces.filter(c=>c.type==='console').length!==1||!warnings.length||!warnings.every(w=>w.code==='POSSIBLE_OPENING_SWEEP'&&w.pieceId===console.id&&w.targetType==='door'))return null;
 const b=bounds(console),alongX=console.rotation%180===0,axis=alongX?'x':'z',size=alongX?b.w:b.d,dim=alongX?p.room.w:p.room.d,backAtWall=console.rotation===0?b.z===0:console.rotation===180?b.z+b.d===p.room.d:console.rotation===90?b.x===0:b.x+b.w===p.room.w;
 if(!backAtWall)return null;
 const positions=new Set();
 for(const f of doors.filter(f=>warnings.some(w=>w.nearestId===f.id))){
  const zone=featureZone(p.room,f,Math.min(f.widthMm,900)),start=zone[axis],span=alongX?zone.w:zone.d;
  positions.add(start-size);positions.add(start+span);
 }
 for(const pos of [...positions].filter(n=>Number.isInteger(n)&&n>=0&&n+size<=dim&&n!==console[axis]).sort((a,b)=>Math.abs(a-console[axis])-Math.abs(b-console[axis])||a-b)){
  const next=structuredClone(p);next.pieces.find(c=>c.id===console.id)[axis]=pos;
  const clearances=entryReviewRows(next,premium);if(!clearances)continue;
  const price=estimate(next);if(price.total!==candidate.estimate.total)continue;
  const label=candidate.label+' · drawer clearance placement',labelAr=candidate.labelAr+' · توزيع لخلوص الأدراج';next.name=label.slice(0,100);
  return {...candidate,id:'adjusted-'+candidate.id,label,labelAr,project:next,estimate:price,description:candidate.description+' Console repositioned along the same wall to keep modeled drawer travel clear of the measured doorway reserve.',descriptionAr:candidate.descriptionAr+' تم تحريك الكونسول بمحاذاة الجدار نفسه لإبعاد حركة الأدراج التصورية عن مساحة المدخل المقاسة.',review:{...candidate.review,clearances,consoleClearanceAdjusted:true}};
 }
 return null;
}
function entryReview(p,topology,premium=false){const clearances=entryReviewRows(p,premium);return clearances?{topology,clearances}:null;}
function luxuryEntryway(b){
 const center=w=>Math.floor((b.w-w)/2),h=Math.min(2500,b.h-80),dh=Math.min(2300,b.h-80),bench=item('bench',center(1400),b.d-450,{w:1400,rotation:180,accent:true});
 const drawer=(x,z,w,rotation=0)=>{const c=item('dresser',x,z,{w,rotation});return cabinet(c,{front:'hinged',shelves:0,drawers:3})||c;};
 const coat=(x,z)=>{const c=item('wardrobe',x,z,{w:1200,h});return cabinet(c,{front:'hinged',hanging:'short',shelves:2,drawers:0})||c;};
 const display=(x,z)=>{const c=item('display',x,z,{w:900,h:dh});return cabinet(c,{front:'glass',shelves:4,drawers:0})||c;};
 const x=center(3400);
 const welcome=[item('console',center(1600),0,{w:1600}),bench,drawer(0,Math.min(850,b.d-1650),1200,90)];
 const storage=[coat(x,0),drawer(x+1300,0,1000),item('console',x+2400,0,{w:1000}),bench];
 const gallery=[display(x,0),item('console',x+1000,0,{w:1400}),display(x+2500,0),bench];
 return [
  build(b,'welcome','Reception console and seat','كونسول استقبال ومقعد','A generous oak arrival console faces an upholstered bench, with separate perpendicular drawer storage for daily essentials.','كونسول بلوط رحب يقابل مقعداً مبطناً مع وحدة أدراج جانبية مستقلة للاحتياجات اليومية.',welcome,p=>entryReview(p,'console-and-bench',true)),
  build(b,'storage','Coat and arrival storage','تخزين المعاطف والمدخل','A tall coat wardrobe, dedicated drawer storage and console create a coordinated arrival wall with a separate upholstered seat.','خزانة معاطف طويلة ووحدة أدراج مخصصة وكونسول يشكلون جدار مدخل متناسقاً مع مقعد مبطن مستقل.',storage,p=>entryReview(p,'storage-wall-and-bench',true)),
  build(b,'gallery','Framed entrance gallery','مدخل عرض متناظر','An oak console framed by two glazed walnut display towers and an independent upholstered bench creates a symmetrical reception arrangement.','كونسول بلوط تحيط به خزانتا عرض زجاجيتان من الجوز ومقعد مبطن مستقل لتوزيع استقبال متناظر.',gallery,p=>entryReview(p,'framed-display-and-bench',true))
 ].filter(Boolean);
}
function roomyEntryway(b){
 const centre=w=>Math.floor((b.w-w)/2),h=Math.min(2500,b.h-80),dh=Math.min(2400,b.h-80),bench=item('bench',centre(1600),b.d-450,{w:1600,rotation:180,accent:true});
 const drawer=(x,z,w,rotation=0)=>cabinet(item('dresser',x,z,{w,rotation}),{front:'hinged',drawers:3,shelves:0});
 const coat=(x,z)=>cabinet(item('wardrobe',x,z,{w:1200,h}),{front:'hinged',hanging:'short',drawers:0,shelves:2});
 const display=(x,z,rotation=0)=>cabinet(item('display',x,z,{w:1000,h:dh,rotation,accent:true}),{front:'glass',drawers:0,shelves:4});
 const shoe=(x,z,rotation=0,front='open')=>types.has('shoe-storage')?cabinet(item('shoe-storage',x,z,{w:1000,h:1200,d:350,rotation}),{front,shelves:4,drawers:0,hanging:'none'}):null;
 const welcome=[item('console',centre(1800),0,{w:1800}),bench,shoe(0,1400,90),drawer(b.w-500,1400,1200,270)];
 const x=centre(4400),storage=[coat(x,0),shoe(x+1200,0,0,'hinged'),item('console',x+2200,0,{w:1200}),drawer(x+3400,0,1000),bench];
 const galleryX=centre(4000),gallery=[display(galleryX,0),item('console',galleryX+1100,0,{w:1800}),display(galleryX+3000,0),bench,drawer(0,1600,1200,90)];
 const make=(id,label,ar,desc,descAr,parts,topology)=>parts.some(x=>!x)?null:build(b,id,label,ar,desc,descAr,parts,p=>{const rows=entryReviewRows(p,true);return rows?{topology,clearances:rows,roomyEntryway:true}:null;});
 const rich=[
  make('welcome','Arrival and shoe-care reception','مدخل استقبال مع تخزين أحذية','A wide arrival console faces a separate bench, with perpendicular level-shelf shoe storage and a drawer unit for daily articles. Shoe cabinet supply and installation unquoted.','كونسول استقبال رحب يقابل مقعداً مستقلاً مع خزانة أحذية جانبية برفوف مستوية ووحدة أدراج للأغراض اليومية. توريد وتركيب خزانة الأحذية غير مسعّرين.',welcome,'console-and-bench'),
  make('storage','Coat and shoe arrival wall','جدار تخزين المعاطف والأحذية','Aligned hanging coat wardrobe, hinged shoe cabinet, console and separate drawer storage; an opposing seat keeps the arrival zone usable. Shoe cabinet supply and installation unquoted.','خزانة تعليق معاطف وخزانة أحذية بدرف مفصلية وكونسول ووحدة أدراج متراصة مع مقعد مقابل. توريد وتركيب خزانة الأحذية غير مسعّرين.',storage,'storage-wall-and-bench'),
  make('gallery','Framed display reception gallery','مدخل عرض واستقبال متناظر','A broad console is framed by aligned glazed display towers, with an independent bench and side drawer storage. No shoe cabinet is included in this alternative.','كونسول رحب تحيط به خزائن عرض زجاجية متراصة مع مقعد مستقل ووحدة أدراج جانبية. لا يتضمن هذا البديل خزانة أحذية.',gallery,'framed-display-and-bench')
 ].filter(Boolean);
 const simple=luxuryEntryway(b);
 return ['welcome','storage','gallery'].flatMap(id=>{const a=rich.find(o=>o.id===id),c=simple.find(o=>o.id===id),rows=c?entryReviewRows(c.project,true):null;
  if(a&&(b.budget===undefined||a.estimate.total<=b.budget||!rows||a.estimate.total<=c.estimate.total))return [a];
  if(!rows)return a?[a]:[];
  c.review.clearances=rows;c.review.simplerPricedAlternative=true;c.label+=' · simpler priced alternative';c.labelAr+=' · بديل مسعّر أبسط';c.project.name=c.label.slice(0,100);return [c];
 }).map(o=>{if(o.project.pieces.some(p=>p.type==='shoe-storage'))o.review.withinBudget=b.budget===undefined?null:o.estimate.total>b.budget?false:null;return o;});
}
function entryway(b,_all=false,forceLegacy=false){
  if(!forceLegacy&&roomyEntrywayEligible(b))return roomyEntryway(b);
  if(!forceLegacy&&premiumEntrywayEligible(b))return luxuryEntryway(b);
  if(!types.has('console')||!types.has('bench')||b.w<1800||b.d<1500)return [];
  const console=item('console',0,0,{accent:true}),bench=item('bench',b.w-1200,b.d-450,{rotation:180});
  const out=[build(b,'welcome','Welcome console','مدخل ترحيبي','A real console and seating bench define an entry landing zone.','كونسول ومقعد حقيقيان يشكلان منطقة مدخل.',[console,bench],p=>entryReview(p,'console-and-bench'))];
  if(b.w>=2600&&b.d>=2000&&types.has('dresser')){
    const drawers=item('dresser',1200,0),c=item('bench',b.w-1200,b.d-450,{accent:true,rotation:180});
    out.push(build(b,'storage','Organized entryway','مدخل منظم','A console, drawer cabinet and separate bench combine arrival and storage.','كونسول وخزانة أدراج ومقعد منفصل لتنظيم المدخل.',[console,drawers,c],p=>entryReview(p,'storage-wall-and-bench')));
  }
  if(b.w>=3000&&b.d>=2300&&b.h>=2100&&types.has('display')){
    out.push(build(b,'gallery','Display gallery entry','مدخل مع عرض','A display tower and perpendicular bench give the entrance a composed focal wall.','خزانة عرض ومقعد جانبي يشكلان جداراً مميزاً للمدخل.',[console,item('display',1200,0,{accent:true}),item('bench',0,1000,{rotation:90})],p=>entryReview(p,'display-and-side-bench')));
  }
  return out.filter(Boolean);
}
// Rigid orientations preserve the template's internal relationships, aisle widths and
// component dimensions. The room is measured in the original user's coordinate system;
// candidate construction never places invented openings into its temporary room.
const directional={0:{north:'north',south:'south',west:'west',east:'east'},90:{north:'west',south:'east',west:'south',east:'north'},180:{north:'south',south:'north',west:'east',east:'west'},270:{north:'east',south:'west',west:'north',east:'south'}};
function orientCandidate(o,brief,angle,windowRescue=false){
 const p=structuredClone(o.project),src=p.room;
 p.pieces=p.pieces.map(c=>{
  const b=bounds(c);let x=b.x,z=b.z;
  if(angle===90){x=b.z;z=src.w-b.x-b.w;}
  else if(angle===180){x=src.w-b.x-b.w;z=src.d-b.z-b.d;}
  else if(angle===270){x=src.d-b.z-b.d;z=b.x;}
  return {...c,x,z,rotation:(c.rotation+angle)%360};
 });
 p.room={w:brief.w,d:brief.d,h:brief.h,...(brief.features!==undefined?{features:structuredClone(brief.features)}:{}),...(brief.columns?.length?{columns:structuredClone(brief.columns)}:{})};
 const renamed=new Map();
 if(brief.columns?.length){
  const reserved=new Set(brief.columns.map(c=>c.id)),used=new Set([...reserved,...p.pieces.map(c=>c.id),...(brief.features??[]).map(f=>f.id)]);
  for(const c of p.pieces)if(reserved.has(c.id)){let id='layout-'+c.id,n=1;while(used.has(id))id='layout-'+c.id+'-'+n++;renamed.set(c.id,id);used.add(id);c.id=id;}
 }

 // A measured-window rescue omits only an actual elevated kitchen cabinet
 // intersecting that window's vertical reserve. Doors, columns, tall units,
 // appliances and all floor modules remain immutable within this template.
 const omitted=[];
 if(windowRescue){
  if(brief.kind!=='kitchen')return null;
  const windows=(p.room.features??[]).filter(f=>f.type==='window');
  if(!windows.length)return null;
  for(const piece of p.pieces.filter(c=>c.type==='wall')){
   const clashes=windows.filter(f=>validateRoomFeatures({...p.room,features:[f]},[piece]).length);
   if(!clashes.length)continue;
   // Do not use a window repair as a workaround for another site constraint.
   if(validateRoomFeatures({...p.room,features:(p.room.features??[]).filter(f=>f.type!=='window')},[piece]).length||validateRoomColumns(p.room,[piece]).length)return null;
   omitted.push({id:piece.id,w:piece.w,h:piece.h,d:piece.d,x:piece.x,z:piece.z,rotation:piece.rotation,windowCount:clashes.length});
  }
  if(!omitted.length)return null;
  const removed=new Set(omitted.map(x=>x.id));p.pieces=p.pieces.filter(x=>!removed.has(x.id));
 }
 // Cheap measured-opening rejection before estimating the full candidate.
 if(validateRoomFeatures(p.room,p.pieces).length||validateRoomColumns(p.room,p.pieces).length)return null;
 const label=(angle?o.label+' · '+angle+'° placement':o.label)+(windowRescue?' · window-aware upper storage':'');
 const labelAr=(angle?o.labelAr+' · توزيع '+angle+'°':o.labelAr)+(windowRescue?' · خزائن علوية تراعي النوافذ':'');
 p.name=label;
 let estimateNow;try{estimateNow=estimate(p);}catch(error){if(error instanceof TypeError)throw error;return null;}
 const budget=brief.budget??null;
 return {...o,id:(windowRescue?'window-adapted-':'')+(angle?o.id+'-r'+angle:o.id),label,labelAr,project:p,estimate:estimateNow,
  ...(windowRescue?{description:o.description+' '+omitted.length+' elevated wall cabinet(s) omitted solely to keep measured windows clear; lower working zones retained. Actual window operation and installation require site review.',descriptionAr:o.descriptionAr+' تم استبعاد '+omitted.length+' خزانة علوية فقط لإبقاء النوافذ المقاسة مفتوحة؛ مناطق العمل السفلية محفوظة. يلزم التحقق ميدانياً من حركة النوافذ والتركيب.'}:{}),
  review:{...o.review,orientationDegrees:angle,measuredFeatures:brief.features?.length??0,...(windowRescue?{measuredWindowAdaptation:{omittedUpperCount:omitted.length,omittedUpperCabinets:omitted,lowerComponentsPreserved:true,windowOperationVerified:false}}:{}),
   clearances:o.review.clearances.map(c=>({...c,...(renamed.has(c.component)?{component:renamed.get(c.component)}:{}),side:directional[angle][c.side]??c.side})),
   excludedItems:estimateNow.excludedItems||[],withinBudget:p.pieces.some(c=>c.type==='shoe-storage')&&budget!==null&&estimateNow.total<=budget?null:quoteBudgetFit(estimateNow,budget),...(estimateNow.unquotedFronts?.length?{unquotedFronts:estimateNow.unquotedFronts}:{}),...(estimateNow.unquotedLighting?.length?{unquotedLighting:estimateNow.unquotedLighting}:{}),...(estimateNow.unquotedTableProfiles?.length?{unquotedTableProfiles:estimateNow.unquotedTableProfiles}:{}),...(estimateNow.unquotedSectionalHands?.length?{unquotedSectionalHands:estimateNow.unquotedSectionalHands}:{}),...(estimateNow.unquotedUpholsteryProfiles?.length?{unquotedUpholsteryProfiles:estimateNow.unquotedUpholsteryProfiles}:{}),...(estimateNow.unquotedGlazingProfiles?.length?{unquotedGlazingProfiles:estimateNow.unquotedGlazingProfiles}:{}),
   aboveBudgetJOD:budget===null?null:Math.max(0,Math.round((estimateNow.total-budget)*100)/100),
   notice:'Measured openings and doorway reserve checked against editable furniture. Concept aisle checks only; actual opening operation, services, installation, appliance access and factory approval require designer review.',
   noticeAr:'تم فحص الفتحات المقاسة ومساحة المدخل مقابل الأثاث القابل للتعديل. فحوصات الممرات مبدئية؛ يجب مراجعة حركة الأبواب والخدمات والتركيب والأجهزة والتصنيع مع المصمم.'}};
}
// Rank measured-layout candidates by actual furniture, not by attractive template
// names. Run length merges only touching aligned same-level slabs; it is a gross
// worktop span including appliance/sink cuts, not uninterrupted prep area.
function kitchenCompleteness(project){
 const pieces=project.pieces,has=type=>pieces.some(p=>p.type===type);
 const groups=new Map(),prepGroups=new Map();
 const add=(map,key,start,end)=>{if(!map.has(key))map.set(key,[]);map.get(key).push([start,end]);};
 for(const p of pieces){
  const top=worktopFor(p);if(!top)continue;
  const b=bounds(p),turned=p.rotation===90||p.rotation===270;
  // Same direction, opposing-coordinate bounds, top elevation, depth/material/thickness.
  const key=JSON.stringify([p.rotation,turned?b.x:b.z,turned?b.w:b.d,p.h,top.material,top.thicknessMm]);
  const start=turned?b.z:b.x,end=start+(turned?b.d:b.w);
  add(groups,key,start,end);
  if(['base','drawer','island'].includes(p.type))add(prepGroups,key,start,end);
 }
 const longest=map=>{
  let best=0;for(const intervals of map.values()){
   intervals.sort((a,b)=>a[0]-b[0]);let current=null;
   for(const [start,end] of intervals){if(!current||start>current[1])current=[start,end];else current[1]=Math.max(current[1],end);best=Math.max(best,current[1]-current[0]);}
  }return best;
 };
 const longestWorktopRunMm=longest(groups),longestPrepRunMm=longest(prepGroups);
 const zones={washing:has('sink'),cooking:has('hob-base'),coldStorageAllowance:has('fridge'),preparation:longestPrepRunMm>=600};
 const storage=pieces.filter(p=>['base','drawer','wall','tall','island','blind-corner-base'].includes(p.type));
 return {zones,missingCoreZones:Object.keys(zones).filter(key=>!zones[key]),completeCore:Object.values(zones).every(Boolean),coreZoneCount:Object.values(zones).filter(Boolean).length,ovenAllowance:has('oven-tower'),dishwasherAllowance:has('dishwasher'),additionalApplianceCount:Number(has('oven-tower'))+Number(has('dishwasher')),storageModules:storage.length,storageWidthMm:storage.reduce((sum,p)=>sum+p.w,0),longestWorktopRunMm,longestPrepRunMm};
}
// A price cap never turns a missing hob/sink/fridge/preparation zone into a
// complete recommendation. Clearly separate a cheaper partial concept from
// the least expensive fully modeled option.
function annotateKitchen(candidate,brief,metrics=kitchenCompleteness(candidate.project)){
 candidate.review.kitchenCompleteness=metrics;
 if(!metrics.completeCore){
  candidate.label+=metrics.zones.cooking?' · Partial layout':' · Partial (cooking unresolved)';
  candidate.labelAr+=metrics.zones.cooking?' · توزيع جزئي':' · توزيع جزئي (منطقة الطبخ غير محلولة)';
  candidate.project.name=candidate.label.slice(0,100);
  const names={washing:'washing zone',cooking:'cooking zone',coldStorageAllowance:'refrigerator allowance',preparation:'preparation surface'};
  const namesAr={washing:'منطقة الغسيل',cooking:'منطقة الطبخ',coldStorageAllowance:'حيز الثلاجة',preparation:'سطح التحضير'};
  candidate.description+=' Partial layout: unresolved '+metrics.missingCoreZones.map(k=>names[k]).join(', ')+'.';
  candidate.descriptionAr+=' توزيع جزئي: لم يتم حل '+metrics.missingCoreZones.map(k=>namesAr[k]).join('، ')+'.';
 }
 return candidate;
}
function budgetKitchenOrder(all,brief){
 if(!all.length)return all;
 if(all.some(o=>o.review.optionalBlindCorner)){const ordinary=all.filter(o=>!o.review.optionalBlindCorner&&(o.review.kitchenCompleteness??kitchenCompleteness(o.project)).completeCore);if(new Set(ordinary.map(o=>o.review.topology)).size<2||brief.budget!==undefined&&!ordinary.some(o=>o.review.withinBudget===true))all=all.filter(o=>!o.review.optionalBlindCorner);}
 if(brief.budget===undefined){
  if(all.every(o=>o.review.kitchenCompleteness?.completeCore===false))for(const o of all){
   o.review.completeOptionAvailable=false;o.review.recommendationStatus='partial-compromise';
   o.description+=' No complete validated layout was found among these templates.';
   o.descriptionAr+=' لم يتم العثور على توزيع متكامل صالح ضمن هذه النماذج.';
  }
  return all;
 }
 const full=all.filter(o=>o.review.kitchenCompleteness.completeCore),fit=full.filter(o=>o.review.withinBudget),partial=all.filter(o=>!o.review.kitchenCompleteness.completeCore&&o.review.withinBudget);
 let ordered=all;
 if(fit.length){const winner=fit[0];ordered=[winner,...all.filter(o=>o!==winner)];}
 else if(full.length){
  const priced=full.filter(o=>!o.review.optionalBlindCorner);const winner=(priced.length?priced:full).reduce((a,b)=>a.estimate.total<=b.estimate.total?a:b);
  const lowerPartial=partial.length?partial:all.filter(o=>!o.review.kitchenCompleteness.completeCore&&o.estimate.total<winner.estimate.total);
  const compromise=lowerPartial.reduce((a,b)=>!a||b.estimate.total<a.estimate.total?b:a,null);
  ordered=[winner,...(compromise?[compromise]:[]),...all.filter(o=>o!==winner&&o!==compromise)];
 }else if(partial.length){ordered=[partial[0],...all.filter(o=>o!==partial[0])];}
 for(const o of ordered){
  const complete=o.review.kitchenCompleteness.completeCore,within=o.review.withinBudget;
  o.review.completeOptionAvailable=full.length>0;
  o.review.completeWithinBudgetAvailable=fit.length>0;
  o.review.recommendationStatus=complete?(within?'complete-within-budget':o.review.optionalBlindCorner&&within===null?'complete-priced-scope-unknown':'complete-over-budget'):'partial-compromise';
  if(complete&&!within&&!(o.review.optionalBlindCorner&&within===null)){o.description+=' The modeled components exceed the budget by '+o.review.aboveBudgetJOD+' JOD; appliance supply remains excluded.';o.descriptionAr+=' المكونات المقدرة تتجاوز الميزانية بمقدار '+o.review.aboveBudgetJOD+' دينار؛ الأجهزة غير مشمولة.';}
  if(!complete&&within){o.description+=' Affordable compromise only; it does not satisfy all core kitchen functions.';o.descriptionAr+=' حل جزئي ضمن الميزانية فقط؛ لا يحقق كل وظائف المطبخ الأساسية.';}
  if(!full.length){o.description+=' No complete validated layout was found among these templates.';o.descriptionAr+=' لم يتم العثور على توزيع متكامل صالح ضمن هذه النماذج.';}
 }
 const opt=ordered.find(o=>o.review.optionalBlindCorner),base=ordered.filter(o=>!o.review.optionalBlindCorner);
 if(opt&&!brief.features?.length&&!brief.columns?.length&&base.filter(o=>o.review.kitchenCompleteness.completeCore).length>=2&&opt.estimate.total<=brief.budget)return [...base.slice(0,2),opt,...base.slice(2)];
 return ordered;
}
const rankKitchen=(a,b)=>{
 const x=a.review.kitchenCompleteness,y=b.review.kitchenCompleteness;
 const primary=y.coreZoneCount-x.coreZoneCount||Number(!!a.review.optionalBlindCorner)-Number(!!b.review.optionalBlindCorner)||y.additionalApplianceCount-x.additionalApplianceCount||y.longestWorktopRunMm-x.longestWorktopRunMm||y.storageWidthMm-x.storageWidthMm||y.longestPrepRunMm-x.longestPrepRunMm||y.storageModules-x.storageModules;if(primary)return primary;
 const score=o=>{const s=kitchenPlacementSummary(o.project.pieces,o.project.room);return (s.sink?.zonesWithBothTargetEnds??0)+(s.hob?.zonesWithBothTargetEnds??0);};return score(b)-score(a);
};
// One bounded additional measured option only: a complete validated galley
// can gain an independent island when the actual center can preserve every
// 1000 mm directional concept clearance and the measured doorway reserve.
function measuredGalleyIsland(galley,brief){
 const room=galley.project.room,rotation=galley.review.orientationDegrees,turned=rotation===90||rotation===270;
 const w=1800,d=900,fw=turned?d:w,fd=turned?w:d;
 if(room.w<fw+2000||room.d<fd+2000)return null;
 const counters=galley.project.pieces.filter(p=>WORKTOP_TYPES.includes(p.type));
 const top=worktopFor(counters[0]);if(!top)return null;
 const island=item('island',Math.floor((room.w-fw)/2),Math.floor((room.d-fd)/2),{w,d,rotation,finish:styles[brief.style][1],worktop:{...top,...(brief.style==='luxury'?{material:'granite'}:{})}});
 island.id='piece-'+(galley.project.pieces.length+1);if(room.columns?.length){const used=new Set([...galley.project.pieces.map(p=>p.id),...room.columns.map(c=>c.id),...(room.features??[]).map(f=>f.id)]);let n=1,base=island.id;while(used.has(island.id))island.id='layout-'+base+'-'+n++;}
 const label='Complete double-run kitchen with island · '+rotation+'° placement',labelAr='مطبخ متكامل بخطين وجزيرة · توزيع '+rotation+'°';
 const p={...structuredClone(galley.project),id:globalThis.crypto?.randomUUID?.()||'project-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),name:label};
 p.pieces.push(island);
 const aisles=clearances(p,island,1000);
 if(aisles.some(a=>!a.meetsPlanningMinimum)||validateRoomFeatures(p.room,p.pieces).length)return null;
 let price;try{price=estimate(p);}catch(error){if(error instanceof TypeError)throw error;return null;}
 const budget=brief.budget??null;
 return {...galley,id:'galley-island-r'+rotation,label,labelAr,
  description:'Complete working walls retain the modeled washing, cooking and appliance allowances, plus an independent 1800 × 900 mm preparation island and four measured concept aisles.',
  descriptionAr:'خطان متكاملان يضمان مناطق الغسيل والطبخ وحيز الأجهزة، مع جزيرة تحضير مستقلة ١٨٠٠ × ٩٠٠ مم وأربعة ممرات تخطيطية محسوبة.',
  project:p,estimate:price,
  review:{...galley.review,topology:'galley-with-island',clearances:aisles,storageCount:galley.review.storageCount+1,storage:storageMetrics(p),kitchenCompleteness:kitchenCompleteness(p),
   excludedItems:price.excludedItems||[],worktopMaterials:[...new Set(p.pieces.map(c=>worktopFor(c)?.material).filter(Boolean))],
   withinBudget:quoteBudgetFit(price,budget),aboveBudgetJOD:budget===null?null:Math.max(0,Math.round((price.total-budget)*100)/100)}};
}
// Column-sensitive options use the same complete template configurations and
// rigid orientations, but replace generic template passage figures with actual
// cardinal access distances to all model furniture and measured columns.
function columnReviewRows(candidate,brief,premium=false){
 const p=candidate.project,r=reviewProject(p);
 const permitted=new Set(['EXCLUDED_APPLIANCES','UNQUOTED_SLIDING_FRONTS','UNQUOTED_CABINET_LIGHTING','UNQUOTED_TABLE_PROFILE','UNQUOTED_SECTIONAL_HAND','UNQUOTED_UPHOLSTERY_PROFILE','UNQUOTED_GLAZING_PROFILE','UNQUOTED_DRESSING_ISLAND','UNQUOTED_SHOE_STORAGE','UNQUOTED_BLIND_CORNER','UNQUOTED_BLIND_CORNER_BASE']);
 if(r.counts.errors||r.checks.some(c=>c.severity==='warning'&&!permitted.has(c.code)))return null;
 const front={0:'south',90:'east',180:'north',270:'west'},back={0:'north',90:'west',180:'south',270:'east'},rows=[],keys=new Map(),templateMin=new Map();
 for(const v of candidate.review.clearances)if(v.component&&['north','south','west','east'].includes(v.side))templateMin.set(v.component+'|'+v.side,Math.max(templateMin.get(v.component+'|'+v.side)??0,v.planningMinimumMm));
 const add=(row)=>{if(!row)return;const k=row.component+'|'+row.side,min=Math.max(row.planningMinimumMm,templateMin.get(k)??0),prior=keys.get(k);if(prior){prior.planningMinimumMm=Math.max(prior.planningMinimumMm,min);prior.gapMm=Math.min(prior.gapMm,row.gapMm);prior.meetsPlanningMinimum=prior.gapMm>=prior.planningMinimumMm;return;}const next={...row,planningMinimumMm:min,meetsPlanningMinimum:row.gapMm>=min};keys.set(k,next);rows.push(next);};
 const actual=(c,side,min)=>add(clearancesForFront(p,c,side,min));
 const storage=new Set(['wardrobe','shelving','display','tall','dresser','sideboard','console','bedside','tv','media-wall','shoe-storage']);
 // Recompute checked directional rows with their actual geometry. Bed side
 // review deliberately uses sleeping-zone footprint, not bedside head overlap.
 for(const row of r.clearances){const c=p.pieces.find(x=>x.id===row.pieceId);if(!c)continue;const min=row.code==='BLIND_CORNER_FRONT_ACCESS'?900:row.code==='ISLAND_CLEARANCE'||c.type==='island'?1000:row.code==='WARDROBE_FRONT_ACCESS'?(brief.kind==='wardrobe'||brief.kind==='dressing'||premium?900:800):row.code==='SEATING_FRONT_ACCESS'?(premium&&brief.kind==='living'?500:400):row.code==='OFFICE_CHAIR_REAR_ACCESS'?(premium?800:600):row.code==='ENTRY_BENCH_FRONT_ACCESS'?(premium?600:400):row.code==='ENTRY_CONSOLE_FRONT_ACCESS'?(premium?800:600):row.code==='STORAGE_FRONT_ACCESS'||row.code==='OFFICE_STORAGE_FRONT_ACCESS'||row.code==='ENTRY_STORAGE_FRONT_ACCESS'?(c.type==='console'?600:800):row.code==='OFFICE_DESK_FRONT_ACCESS'?800:600;
 add({component:c.id,side:row.direction,gapMm:row.mm,planningMinimumMm:min,meetsPlanningMinimum:row.mm>=min});
 }
 for(const c of p.pieces){
  if(brief.kind==='kitchen'&&['base','drawer','sink','tall','fridge','oven-tower','hob-base','dishwasher'].includes(c.type))actual(c,front[c.rotation],900);
  else if(storage.has(c.type)&&c.type!=='bedside'&&brief.kind!=='kitchen')actual(c,front[c.rotation],c.type==='wardrobe'&&['wardrobe','dressing'].includes(brief.kind)?900:c.type==='console'?600:800);
  if(c.type==='chair'&&['dining','dressing','bedroom','office'].includes(brief.kind))actual(c,back[c.rotation],brief.kind==='office'&&premium?800:600);
  if(c.type==='bench'&&['dressing','bedroom'].includes(brief.kind))actual(c,front[c.rotation],600);
  if(c.type==='island'||c.type==='dressing-island')for(const row of clearances(p,c,c.type==='dressing-island'?900:1000))add(row);
 }
 // Recompute any remaining original component+direction measurements
 // rather than dropping a stricter template-specific access constraint.
 for(const [k,min] of templateMin)if(!keys.has(k)){const [id,side]=k.split('|'),c=p.pieces.find(p=>p.id===id);if(c)actual(c,side,min);}
 return rows.length&&rows.every(c=>c.meetsPlanningMinimum)?rows:null;
}
function measuredWindowRescue(brief){
 if(brief.kind!=='kitchen'||!brief.features?.some(f=>f.type==='window'))return [];
 const {features,columns,...sourceBrief}=brief,all=[];
 for(const angle of [0,90,180,270]){
  const source={...sourceBrief,...(angle%180?{w:brief.d,d:brief.w}:{})};
  for(const option of kitchen(source,true)){
   if(option.review.optionalBlindCorner)continue;
   const c=orientCandidate(option,brief,angle,true);if(!c)continue;
   const metrics=kitchenCompleteness(c.project);if(!metrics.completeCore)continue;
   const rows=columnReviewRows(c,brief);if(!rows)continue;
   c.review.clearances=rows;c.review.notice='Measured window opening reserves, retained working zones, directional concept access and modeled cabinet operations checked. Actual window swing, services, site and installation need review.';
   c.review.noticeAr='تم فحص مساحات النوافذ المقاسة ومناطق العمل المحفوظة والخلوص الاتجاهي التصوري وحركة الخزائن. يلزم التحقق ميدانياً من حركة النوافذ والخدمات والتركيب.';
   if(brief.columns?.length){c.review.measuredColumns=brief.columns.length;c.review.notice+=' This is not a connected circulation guarantee.';c.review.noticeAr+=' لا يضمن ذلك مسار حركة متصلاً.';}
   // Window/heat/operation compatibility is not established by a closed
   // envelope. Flag any measured window directly behind the hob footprint.
   const nearby=cooktopWindowAdjacency(c.project.pieces,c.project.room).length;
   // Conservative design policy: an operable window/heat separation
   // cannot be verified from the measured envelope. Never offer a rescued
   // layout with a cooktop immediately behind a window.
   if(nearby)continue;
   c.review.measuredWindowAdaptation.cooktopAdjacentWindowCount=0;
   annotateKitchen(c,brief,metrics);all.push(c);
  }
 }
 return all;
}
function planColumnOptions(brief,planners,finish){
 const all=[],sourceBrief={...brief};delete sourceBrief.features;delete sourceBrief.columns;
 const premium=({bedroom:premiumBedroomEligible,living:premiumLivingEligible,office:premiumOfficeEligible,entryway:premiumEntrywayEligible,wardrobe:roomyWardrobeEligible,dressing:b=>roomyDressingEligible(b)||luxuryGalleryEligible(b)})[brief.kind],wantsPremium=!!premium?.(brief);
 const run=(fallback=false)=>{
  for(const angle of [0,90,180,270]){
   const source={...sourceBrief,...(angle%180?{w:brief.d,d:brief.w}:{})};
   if(wantsPremium&&!fallback&&!premium(source))continue;
   const options=planners[brief.kind](source,true,fallback);
   for(const o of options){
    if(!o.review.clearances.every(c=>c.meetsPlanningMinimum))continue;
    const c=orientCandidate(o,brief,angle);if(!c)continue;
    const rows=c.review.roomyBedroom?roomyBedroomRows(c.project):columnReviewRows(c,brief,wantsPremium&&!fallback&&!c.review.simplerPricedAlternative);if(!rows)continue;
    if(fallback||roomyEntrywayEligible(brief)&&!c.review.roomyEntryway&&!c.review.simplerPricedAlternative){c.id='simpler-'+c.id;c.label+=' · simpler measured alternative';c.labelAr+=' · بديل مقاس أبسط';c.project.name=c.label.slice(0,100);c.description+=' A separate simpler template respects the measured site obstructions.';c.descriptionAr+=' توزيع بديل أبسط يحترم عوائق الموقع المقاسة.';c.review.simplerMeasuredAlternative=true;}
    c.review.clearances=rows;c.review.measuredColumns=brief.columns.length;
    c.review.notice='Measured columns, openings, closed furniture and actual directional concept access checked; not a connected circulation or building-code guarantee. Door operation, services, installation and factory approval require site review.';
    c.review.noticeAr='تم فحص الأعمدة والفتحات المقاسة والأثاث ومسافات الوصول الاتجاهية التصورية؛ لا يضمن ذلك مسار حركة متصلاً أو مطابقة كود البناء. يلزم التحقق ميدانياً من الحركة والخدمات والتركيب واعتماد المصنع.';
    if(brief.kind==='kitchen'){if(c.review.optionalBlindCorner&&cooktopWindowAdjacency(c.project.pieces,c.project.room).length)continue;annotateKitchen(c,brief);}
    all.push(c);
   }
  }
 };
 run();if(brief.kind==='kitchen'&&!all.some(o=>o.review.kitchenCompleteness?.completeCore))all.push(...measuredWindowRescue(brief));if(wantsPremium&&(all.length<3||['wardrobe','dressing'].includes(brief.kind)&&new Set(all.map(o=>o.review.topology)).size<3))run(true);
 const order=(a,b)=>(brief.budget?Number(b.review.withinBudget)-Number(a.review.withinBudget):0)||(brief.kind==='kitchen'?rankKitchen(a,b):brief.budget&&!a.review.withinBudget&&!b.review.withinBudget?a.estimate.total-b.estimate.total:0);
 all.sort(order);
 if(brief.kind==='kitchen'){const galley=all.find(o=>o.review.topology==='galley'&&o.review.kitchenCompleteness.completeCore);if(galley&&!galley.review.measuredWindowAdaptation&&(brief.budget===undefined||galley.review.withinBudget)){const plus=measuredGalleyIsland(galley,brief);if(plus&&(brief.budget===undefined||plus.review.withinBudget)){const rows=columnReviewRows(plus,brief);if(rows){plus.review.clearances=rows;all.push(plus);all.sort(order);}}}const ranked=budgetKitchenOrder(all,brief);all.splice(0,all.length,...ranked);}
 const chosen=[],used=new Set(),signatures=new Set(),sig=o=>JSON.stringify(o.project.pieces.map(({id,...c})=>c).sort((a,b)=>a.x-b.x||a.z-b.z||a.type.localeCompare(b.type)));
 for(const o of all){const key=o.review.topology,k=sig(o);if(used.has(key)||signatures.has(k))continue;used.add(key);signatures.add(k);chosen.push(o);if(chosen.length===3)break;}
 if(chosen.length<3)for(const o of all){const k=sig(o);if(signatures.has(k))continue;signatures.add(k);chosen.push(o);if(chosen.length===3)break;}
 if(brief.kind==='kitchen'){const opt=all.find(o=>o.review.optionalBlindCorner),base=chosen.filter(o=>!o.review.optionalBlindCorner&&o.review.kitchenCompleteness.completeCore);if(opt&&base.length>=2&&!chosen.slice(2).some(o=>['island','galley-with-island'].includes(o.review.topology)))return finish([...base.slice(0,2),opt]);}
 return finish(chosen);
}
const roomyLaundryEligible=b=>b.kind==='laundry'&&b.w>=4700&&b.d>=3300&&b.h>=2300;
function roomyLaundry(b,makeReview){
 const tallH=Math.min(2400,b.h-80),upperH=Math.min(850,b.h-1530),appliances=[item('washer-space',0,0),item('dryer-space',600,0),item('sink',1200,0)];
 const top=(x,z,w,rotation=0)=>item('wall',x,z,{w,h:upperH,rotation,accent:true});
 const tall=(x,z,rotation=0)=>item('tall',x,z,{h:tallH,rotation,accent:true});
 // Separate full-width prep/folding modules stay on a common-height slab.
 const foldW=Math.min(2400,Math.floor((b.w-2700)/100)*100),lastW=foldW-1400;
 const northFold=[item('base',2100,0),item('drawer',2700,0),item('base',3500,0,{w:lastW})];
 const linear=[...appliances,...northFold,tall(2100+foldW,0),top(1200,0,900),top(2100,0,600),top(2700,0,800),top(3500,0,lastW)];
 const south=b.d-600,opposite=[item('base',0,south,{w:800,rotation:180}),item('drawer',800,south,{w:800,rotation:180}),item('base',1600,south,{w:800,rotation:180}),tall(2400,south,180),top(0,b.d-350,800,180),top(800,b.d-350,800,180),top(1600,b.d-350,800,180)];
 const parallel=[...appliances,item('base',2100,0),tall(2700,0),top(1200,0,900),top(2100,0,600),...opposite];
 const east=b.w-600,eastFold=Math.min(2400,Math.floor((b.d-1300)/100)*100),eastLast=eastFold-1400;
 const corner=[...appliances,tall(2100,0),top(1200,0,900),item('base',east,1200,{rotation:270}),item('drawer',east,1800,{rotation:270}),item('base',east,2600,{w:eastLast,rotation:270}),top(b.w-350,1200,600,270),top(b.w-350,1800,800,270),top(b.w-350,2600,eastLast,270)];
 const make=(id,label,ar,desc,descAr,parts,topology,foldingMm)=>build(b,id,label,ar,desc,descAr,parts,p=>{const r=makeReview(topology)(p);return r?{...r,roomyLaundry:true,foldingRunMm:foldingMm}:null;});
 return [
  make('laundry-linear','Full-wall laundry and folding atelier','غرفة غسيل وطي ممتدة','Separate washer and dryer allowances, sink, continuous folding counter with drawer storage and an aligned tall/upper cabinet bank on one wall.','حيزا غسالة ونشافة منفصلان مع حوض وسطح طي متصل وأدراج وخزائن علوية وطويلة بمحاذاة جدار واحد.',linear,'linear',foldW),
  make('laundry-parallel','Double-bank utility workshop','غرفة خدمات بخطين','The appliance and sink wall faces a separate continuous folding and sorting bank with tall and upper storage.','جدار الأجهزة والحوض يقابل صفاً مستقلاً متصلاً للطي والفرز مع خزائن طويلة وعلوية.',parallel,'parallel',2400),
  make('laundry-corner','Laundry and perpendicular folding studio','غرفة غسيل وطي متعامدة','Washing and drying allowances, sink and tall storage on one wall, with a perpendicular continuous folding counter and coordinated upper cabinets.','حيزا الغسالة والنشافة والحوض والتخزين الطويل على جدار، وسطح طي متصل متعامد مع خزائن علوية متناسقة.',corner,'corner',eastFold)
 ].filter(Boolean);
}
function laundryOptions(brief){
 const min=900,dirs={0:'south',90:'east',180:'north',270:'west'};
 const rows=p=>floor(p).map(c=>clearancesForFront(p,c,dirs[c.rotation],min));
 const makeReview=topology=>p=>{const r=rows(p);return r.every(x=>x.meetsPlanningMinimum)?{topology,clearances:r}:null;};
 const all=[],wantsRoomy=roomyLaundryEligible(brief);
 for(const angle of [0,90,180,270]){
  const b={...brief,w:angle%180?brief.d:brief.w,d:angle%180?brief.w:brief.d};
  const candidates=wantsRoomy&&roomyLaundryEligible(b)?roomyLaundry(b,makeReview):[];
  if(b.w>=3300&&b.d>=1550&&b.h>=2200)candidates.push(build(b,'laundry-linear','Linear laundry workshop','غرفة غسيل خطية','Two unpriced appliance allowances, sink worktop and tall/lower/upper utility storage.','حيزا جهازين غير مسعّرين، حوض وسطح عمل وتخزين خدمي.',[
   item('washer-space',0,0),item('dryer-space',600,0),item('sink',1200,0),item('base',2100,0),item('tall',2700,0),item('wall',1200,0),item('wall',1800,0)
  ],makeReview('linear')));
  if(b.w>=2100&&b.d>=2150&&b.h>=2200)candidates.push(build(b,'laundry-parallel','Parallel laundry workshop','غرفة غسيل متوازية','Washing and drying allowances beside the sink, with a separate folding/worktop and tall utility storage opposite.','حيزا الغسالة والنشافة بجانب الحوض، وسطح عمل وطي وتخزين طويل مقابل.',[
   item('washer-space',0,0),item('dryer-space',600,0),item('sink',1200,0),item('wall',1200,0),
   item('base',0,b.d-600,{rotation:180}),item('drawer',600,b.d-600,{rotation:180}),item('tall',1400,b.d-600,{rotation:180})
  ],makeReview('parallel')));
  // Actual third topology, not a rotation: preserve a contiguous perpendicular
  // folding bank while the utility appliances remain floor-standing allowances.
  if(b.w>=3300&&b.d>=2500&&b.h>=2200)candidates.push(build(b,'laundry-corner','L-shaped utility and folding room','غرفة غسيل وطي على شكل L','Separate washing and drying allowances beside the sink, tall utility storage and a perpendicular folding surface with drawers.','حيزا الغسالة والنشافة بجانب الحوض، وتخزين طويل وسطح طي متعامد مع أدراج.',[
   item('washer-space',0,0),item('dryer-space',600,0),item('sink',1200,0),item('tall',2100,0),item('wall',1200,0),
   item('base',b.w-600,900,{rotation:270,accent:true}),item('drawer',b.w-600,1500,{rotation:270,accent:true})
  ],makeReview('corner')));
  for(const o of candidates.filter(Boolean)){
   const c=orientCandidate(o,brief,angle);if(!c)continue;
   if(wantsRoomy&&!o.review.roomyLaundry){c.id='simpler-'+c.id;c.label+=' · simpler priced alternative';c.labelAr+=' · بديل مسعّر أبسط';c.project.name=c.label.slice(0,100);c.review.simplerPricedAlternative=true;}
   const r=rows(c.project);if(!r.every(x=>x.meetsPlanningMinimum))continue;
   const check=reviewProject(c.project);if(check.counts.errors||check.checks.some(x=>x.severity==='warning'&&!['LAUNDRY_APPLIANCE_SERVICES_UNVERIFIED','EXCLUDED_APPLIANCES'].includes(x.code)))continue;
   c.review.clearances=r;c.review.withinBudget=brief.budget===undefined?null:c.estimate.total>brief.budget?false:null;
   c.review.budgetScope='priced-components-only';if(wantsRoomy){c.review.pricedSubtotalWithinTarget=brief.budget===undefined?null:c.estimate.total<=brief.budget;c.review.fullBudgetFitKnown=false;}c.review.notice='Concept access only; washer/dryer supply, plumbing, electrical, drainage, ventilation and installation are excluded and require supplier/site review.';
   c.review.noticeAr='خلوص مبدئي فقط؛ توريد الغسالة والنشافة والسباكة والكهرباء والصرف والتهوية والتركيب مستثناة وتحتاج مراجعة المورد والموقع.';
   all.push(c);
  }
 }
 const chosen=[],used=new Set(),sig=new Set();
 if(brief.budget!==undefined)all.sort((a,b)=>Number(a.estimate.total>brief.budget)-Number(b.estimate.total>brief.budget)||(wantsRoomy&&a.estimate.total<=brief.budget&&b.estimate.total<=brief.budget?Number(!!b.review.roomyLaundry)-Number(!!a.review.roomyLaundry):0)||a.estimate.total-b.estimate.total);
 else if(wantsRoomy)all.sort((a,b)=>Number(!!b.review.roomyLaundry)-Number(!!a.review.roomyLaundry));
 const signature=o=>JSON.stringify(o.project.pieces.map(({id,...c})=>c).sort((a,b)=>a.x-b.x||a.z-b.z||a.type.localeCompare(b.type)));
 for(const o of all){const s=signature(o);if(used.has(o.review.topology)||sig.has(s))continue;chosen.push(o);used.add(o.review.topology);sig.add(s);if(chosen.length===3)break;}
 if(chosen.length<3)for(const o of all){const s=signature(o);if(sig.has(s))continue;chosen.push(o);sig.add(s);if(chosen.length===3)break;}
 return chosen.map((o,i)=>({...o,review:{...o.review,recommended:i===0}}));
}
function ordinaryPlanOptions(brief,{allowBlindCorner=true}={}){
  validateBrief(brief);
  if(brief.kind==='laundry')return laundryOptions(brief);
  const planners={kitchen:(b,all)=>kitchen(b,all,allowBlindCorner),wardrobe,dressing:wardrobe,bedroom,living,dining,office,entryway};
  const finish=candidates=>candidates.filter(o=>o.review.clearances.every(c=>c.meetsPlanningMinimum)).slice(0,3).map((o,i)=>({...o,review:{...o.review,...(roomyEntrywayEligible(brief)?{pricedSubtotalWithinTarget:brief.budget===undefined?null:o.estimate.total<=brief.budget,withinBudget:brief.budget===undefined?null:o.estimate.total>brief.budget?false:o.project.pieces.some(c=>c.type==='shoe-storage')?null:true,budgetScope:o.project.pieces.some(c=>c.type==='shoe-storage')?'incomplete-baseline-reference':'priced-components-only',fullBudgetFitKnown:false}:roomyLivingEligible(brief)?{pricedSubtotalWithinTarget:brief.budget===undefined?null:o.estimate.total<=brief.budget,withinBudget:brief.budget===undefined?null:o.estimate.total<=brief.budget,budgetScope:'priced-components-only',fullBudgetFitKnown:false}:roomyBedroomEligible(brief)?{pricedSubtotalWithinTarget:brief.budget===undefined?null:o.estimate.total<=brief.budget,withinBudget:brief.budget===undefined?null:o.estimate.total<=brief.budget,budgetScope:'priced-components-only',fullBudgetFitKnown:false}:roomyOfficeEligible(brief)?{pricedSubtotalWithinTarget:brief.budget===undefined?null:o.estimate.total<=brief.budget,withinBudget:brief.budget===undefined?null:o.estimate.total>brief.budget?false:hasUnquotedOptions(o.estimate)?null:true,budgetScope:'priced-components-only',fullBudgetFitKnown:false}:roomyWardrobeEligible(brief)?{pricedSubtotalWithinTarget:brief.budget===undefined?null:o.estimate.total<=brief.budget,withinBudget:brief.budget===undefined?null:o.estimate.total>brief.budget?false:hasUnquotedOptions(o.estimate)||o.project.pieces.some(c=>c.type==='dressing-island')?null:true,budgetScope:hasUnquotedOptions(o.estimate)||o.project.pieces.some(c=>c.type==='dressing-island')?'incomplete-baseline-reference':'priced-components-only',fullBudgetFitKnown:false}:{}),recommended:i===0}}));
  if(brief.columns?.length)return planColumnOptions(brief,planners,finish);
  if(brief.features===undefined||!brief.features.length){
   const hasFeatures=brief.features!==undefined,ranked=brief.kind==='kitchen'&&brief.budget!==undefined;
   let candidates=planners[brief.kind](brief,ranked);
   if(hasFeatures)candidates=candidates.map(o=>orientCandidate(o,brief,0)).filter(Boolean);
   if(brief.kind==='kitchen'){
    for(const candidate of candidates){const metrics=kitchenCompleteness(candidate.project);if(ranked||!metrics.completeCore)annotateKitchen(candidate,brief,metrics);}
    candidates=budgetKitchenOrder(candidates,brief);
   }
   if(['office','entryway'].includes(brief.kind)&&brief.budget!==undefined)candidates.sort((a,b)=>Number(b.review.withinBudget)-Number(a.review.withinBudget)||(!a.review.withinBudget&&!b.review.withinBudget?a.estimate.total-b.estimate.total:0));
   return finish(candidates);
  }
  let all=[];
  const premiumBedroomMeasured=premiumBedroomEligible(brief),premiumLivingMeasured=premiumLivingEligible(brief),premiumOfficeMeasured=premiumOfficeEligible(brief),premiumEntryMeasured=premiumEntrywayEligible(brief),roomyWardrobeMeasured=roomyWardrobeEligible(brief),premiumMeasured=premiumBedroomMeasured||premiumLivingMeasured||premiumOfficeMeasured||premiumEntryMeasured||roomyWardrobeMeasured;
  // Recheck actual clearances and advisory cabinet operation in the measured
  // orientation, not merely the unrotated template. Never silently present
  // a blocked large luxury bedroom as a clean option.
  const cleanBedroom=candidate=>{
    const measured=reviewProject(candidate.project);
    if(measured.counts.errors||measured.counts.warnings)return null;
    return measured.clearances.every(c=>c.mm>=(c.code==='WARDROBE_FRONT_ACCESS'?900:600))?measured:null;
  };
  const oriented=(fallback=false)=>{
   for(const angle of [0,90,180,270]){
    const {features,...source}=brief;
    if(angle===90||angle===270){source.w=brief.d;source.d=brief.w;}
    if(premiumMeasured&&!fallback&&!(premiumBedroomMeasured?premiumBedroomEligible(source):premiumLivingMeasured?premiumLivingEligible(source):premiumOfficeMeasured?premiumOfficeEligible(source):roomyWardrobeMeasured?roomyWardrobeEligible(source):premiumEntrywayEligible(source)))continue;
    for(const o of fallback?(premiumBedroomMeasured?bedroom(source,true,true):premiumLivingMeasured?living(source,true,true):premiumOfficeMeasured?office(source,true,true):roomyWardrobeMeasured?wardrobe(source,true,true):entryway(source,true,true)):planners[brief.kind](source,true)){
     if(!o.review.clearances.every(c=>c.meetsPlanningMinimum))continue;
     let c=orientCandidate(o,brief,angle);
     if(!c)continue;
     if(roomyWardrobeMeasured||c.review.roomyWardrobe||['wardrobe','dressing'].includes(brief.kind)&&c.review.simplerPricedAlternative){const rows=wardrobeRows(c.project);if(!rows)continue;c.review.clearances=rows;}
     const checked=premiumBedroomMeasured?cleanBedroom(c):null;
     const livingRows=brief.kind==='living'?livingReviewRows(c.project,premiumLivingMeasured&&!fallback&&!c.review.simplerPricedAlternative?500:400):null;
     const officeRows=brief.kind==='office'?officeReviewRows(c.project,premiumOfficeMeasured&&!fallback&&!c.review.simplerPricedAlternative?800:600):null;
     let entryRows=brief.kind==='entryway'?entryReviewRows(c.project,premiumEntryMeasured&&!fallback):null;
     if(brief.kind==='entryway'&&!entryRows){const adjusted=adjustEntryConsole(c,premiumEntryMeasured&&!fallback);if(adjusted){c=adjusted;entryRows=c.review.clearances;}}
     if(premiumBedroomMeasured&&!checked)continue;
     if(c.review.roomyBedroom){const actual=roomyBedroomRows(c.project);if(!actual)continue;c.review.clearances=actual;}
     if(brief.kind==='living'&&!livingRows)continue;
     if(brief.kind==='office'&&!officeRows)continue;
     if(brief.kind==='entryway'&&!entryRows)continue;
     if(fallback||roomyEntrywayEligible(brief)&&!c.review.roomyEntryway&&!c.review.simplerPricedAlternative){
      c.id='simpler-'+c.id;c.label+=' · simpler measured alternative';c.labelAr+=' · بديل مقاس أبسط';c.project.name=c.label.slice(0,100);
      c.description+=' A simpler validated furniture arrangement keeps access clear; premium storage/seating elements may be omitted to respect the measured openings.';
      c.descriptionAr+=' توزيع أثاث أبسط تم التحقق منه ليبقى الوصول مفتوحاً؛ قد تُستبعد بعض وحدات التخزين أو الجلوس المميزة احتراماً للفتحات المقاسة.';
      c.review.clearances=premiumBedroomMeasured?checked.clearances.map(v=>({component:v.pieceId,side:v.direction,gapMm:v.mm,planningMinimumMm:v.code==='WARDROBE_FRONT_ACCESS'?900:600,meetsPlanningMinimum:true})):premiumLivingMeasured?livingRows:premiumOfficeMeasured?officeRows:roomyWardrobeMeasured?c.review.clearances:entryRows;
      c.review.simplerMeasuredAlternative=true;
     }
     if(brief.kind==='entryway')c.review.clearances=entryRows;
     if(brief.kind==='kitchen'){if(c.review.optionalBlindCorner){const rows=columnReviewRows(c,brief);if(!rows||cooktopWindowAdjacency(c.project.pieces,c.project.room).length)continue;c.review.clearances=rows;}annotateKitchen(c,brief);}
     all.push(c);
    }
   }
  };
  oriented();
  if(brief.kind==='kitchen'&&!all.some(o=>o.review.kitchenCompleteness?.completeCore))all.push(...measuredWindowRescue(brief));
  if(premiumMeasured&&(all.length<3||roomyWardrobeMeasured&&new Set(all.map(o=>o.review.topology)).size<3))oriented(true);
  const order=(a,b)=>(brief.budget?Number(b.review.withinBudget)-Number(a.review.withinBudget):0)||(brief.kind==='kitchen'?rankKitchen(a,b):['office','entryway'].includes(brief.kind)&&brief.budget!==undefined&&!a.review.withinBudget&&!b.review.withinBudget?a.estimate.total-b.estimate.total:0);
  all.sort(order);
  if(brief.kind==='kitchen'){
   const galley=all.find(o=>o.review.topology==='galley'&&o.review.kitchenCompleteness.completeCore);
   if(galley&&!galley.review.measuredWindowAdaptation&&(brief.budget===undefined||galley.review.withinBudget)){const plus=measuredGalleyIsland(galley,brief);if(plus&&(brief.budget===undefined||plus.review.withinBudget)){all.push(plus);all.sort(order);}}
  }
  if(brief.kind==='kitchen')all=budgetKitchenOrder(all,brief);
  // Prefer distinct topologies first, but offer safe alternate orientations
  // if there are not three distinct topologies in the measured room.
  const chosen=[],used=new Set(),signatures=new Set();
  const signature=o=>JSON.stringify(o.project.pieces.map(({id,...c})=>c).sort((a,b)=>a.x-b.x||a.z-b.z||a.type.localeCompare(b.type)));
  for(const o of all){const key=o.review.topology;if(used.has(key))continue;const sig=signature(o);if(signatures.has(sig))continue;used.add(key);signatures.add(sig);chosen.push(o);if(chosen.length===3)break;}
  if(chosen.length<3)for(const o of all){const sig=signature(o);if(signatures.has(sig))continue;signatures.add(sig);chosen.push(o);if(chosen.length===3)break;}
  if(brief.kind==='kitchen'){const opt=all.find(o=>o.review.optionalBlindCorner),base=chosen.filter(o=>!o.review.optionalBlindCorner&&o.review.kitchenCompleteness.completeCore);if(opt&&base.length>=2&&!chosen.slice(2).some(o=>['island','galley-with-island'].includes(o.review.topology)))return finish([...base.slice(0,2),opt]);}
  return finish(chosen);
}

// A measured, optional mounted composition. It is intentionally not a model
// macro: the two unquoted mounted families require explicit manual selection.
const architecturalMediaEligible=b=>b.kind==='living'&&b.style==='luxury'&&b.w>=6000&&b.d>=4800&&b.h>=2500;
const architecturalMediaWarnings=new Set(['UNQUOTED_FLUTED_CLADDING','UNQUOTED_FLOATING_MEDIA_MOUNTING']);
function architecturalMediaRows(project){
 const report=reviewProject(project);
 if(report.counts.errors||report.checks.some(c=>c.severity==='warning'&&!architecturalMediaWarnings.has(c.code)))return null;
 const rows=report.clearances.filter(c=>['SEATING_FRONT_ACCESS','STORAGE_FRONT_ACCESS','FLOATING_MEDIA_FRONT_ACCESS'].includes(c.code)).map(c=>({component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:c.code==='SEATING_FRONT_ACCESS'?500:800,meetsPlanningMinimum:c.mm>=(c.code==='SEATING_FRONT_ACCESS'?500:800)}));
 // Require a separate explicit front clearance for the suspended cabinet;
 // only physical floor envelopes/columns are considered, not a route approval.
 for(const c of project.pieces.filter(c=>c.type==='floating-media')){
  const row=clearancesForFront(project,c,{0:'south',90:'east',180:'north',270:'west'}[c.rotation],800);
  if(!row?.meetsPlanningMinimum)return null;
  if(!rows.some(r=>r.component===c.id))rows.push(row);
 }
 return rows.length&&rows.every(c=>c.meetsPlanningMinimum)?rows:null;
}
function architecturalMedia(b){
 const center=w=>Math.floor((b.w-w)/2),sw=2600,fw=1800,fx=center(fw),z=b.d;
 const display=x=>cabinet(item('display',x,z-420,{w:900,h:Math.min(2500,b.h-80),rotation:180}),{front:'glass',shelves:4,drawers:0});
 const parts=[item('sofa',center(sw),0,{w:sw}),item('side-table',center(sw)-500,100),item('side-table',center(sw)+sw,100),
  item('coffee-table',center(1500),1500,{w:1500,d:700}),item('lounge-chair',0,1800,{rotation:90}),item('lounge-chair',b.w-860,1800,{rotation:270}),
  item('floating-media',fx,z-450,{w:fw,h:400,d:450,y:250,rotation:180,finish:'charcoal'}),
  item('wall-cladding',fx-750,z-40,{w:700,h:2400,rotation:180}),item('wall-cladding',fx+fw+50,z-40,{w:700,h:2400,rotation:180}),
  display(fx-1750),display(fx+fw+850)];
 if(parts.some(c=>!c))return null;
 return build(b,'architectural-media','Fluted and floating media salon','صالون بجدار مخدد ووحدة معلقة',
  'Two tall fluted panels flank an independent suspended cabinet, with paired glazed displays and a sofa-and-chair conversation group. Cabinet and cladding supply, fixing and installation are unquoted; the screen is not supplied. Measured rear contact does not approve mounting or load.',
  'لوحان مخددان يحيطان بوحدة معلقة مستقلة مع خزانتَي عرض زجاجيتين وجلسة كنبة وكرسيين. توريد الوحدة والكسوة والتثبيت والتركيب غير مسعّر؛ الشاشة غير مشمولة. تطابق الظهر المقاس لا يعتمد التثبيت أو الأحمال.',
  parts,p=>{const rows=architecturalMediaRows(p);return rows?{topology:'architectural-media-lounge',clearances:rows,optionalArchitecturalMedia:true,claddingSupplyExcluded:true,floatingMediaSupplyExcluded:true,fullBudgetFitKnown:false,architecturalMediaConcept:{claddingPanels:2,floatingCabinets:1,displayCabinets:2,screenSupplied:false,structuralApproval:false}}:null;});
}
function planOptionsWithMedia(brief,{allowBlindCorner=true,allowArchitecturalMedia=true}={}){
 const ordinary=ordinaryPlanOptions(brief,{allowBlindCorner});
 if(!allowArchitecturalMedia||!architecturalMediaEligible(brief)||ordinary.length!==3)return ordinary;
 const mediaIndex=ordinary.findIndex(o=>o.review.topology==='media-lounge');
 if(new Set(ordinary.map(o=>o.review.topology)).size!==3||mediaIndex<0||brief.budget!==undefined&&ordinary[mediaIndex].estimate.total>brief.budget)return ordinary;
 const measured=brief.features!==undefined||brief.columns?.length;
 const {features,columns,...source}=brief;
 for(const angle of measured?[0,90,180,270]:[0]){
  const local={...source,...(angle%180?{w:brief.d,d:brief.w}:{})};
  if(!architecturalMediaEligible(local))continue;
  let c=architecturalMedia(local);if(!c)continue;
  if(measured){c=orientCandidate(c,brief,angle);if(!c)continue;}
  const rows=architecturalMediaRows(c.project);if(!rows)continue;
  if(brief.budget!==undefined&&c.estimate.total>brief.budget)continue;
  Object.assign(c.review,{...(brief.columns?.length?{measuredColumns:brief.columns.length,notice:c.review.notice+' This is not a connected circulation guarantee.',noticeAr:c.review.noticeAr+' لا يضمن ذلك مسار حركة متصلاً.'}:{}),clearances:rows,withinBudget:null,pricedSubtotalWithinTarget:brief.budget===undefined?null:c.estimate.total<=brief.budget,fullBudgetFitKnown:false,budgetScope:'incomplete-baseline-reference',storageCount:c.project.pieces.filter(p=>['floating-media','display'].includes(p.type)).length,recommended:mediaIndex===0});
  // Preserve the two independent ordinary alternatives. Never claim that
  // the lower accounting subtotal is a cheaper total room cost.
  return ordinary.map((o,i)=>i===mediaIndex?c:o);
 }
 return ordinary;
}

// Optional luxury two-zone office, separate from the ordinary priced plans.
// No user-requested site data is synthesized, and a divider is never treated
// as a priced cupboard or evidence of connected circulation.
const dividedOfficeEligible=b=>b.kind==='office'&&b.style==='luxury'&&b.w>=6200&&b.d>=5600&&b.h>=2500;
function dividedOfficeRows(p){
 const r=reviewProject(p);
 if(r.counts.errors||r.checks.some(c=>c.severity==='warning'&&c.code!=='UNQUOTED_ROOM_DIVIDER'))return null;
 const rows=r.clearances.map(c=>{const min=['ROOM_DIVIDER_FRONT_ACCESS','ROOM_DIVIDER_REAR_ACCESS'].includes(c.code)?900:c.code==='OFFICE_CHAIR_REAR_ACCESS'?800:c.code==='OFFICE_STORAGE_FRONT_ACCESS'?(p.pieces.find(p=>p.id===c.pieceId)?.type==='console'?600:800):c.code==='SEATING_FRONT_ACCESS'?400:c.code==='OFFICE_DESK_FRONT_ACCESS'?800:600;return {component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:min,meetsPlanningMinimum:c.mm>=min};});
 if(!r.clearances.some(c=>c.code==='OFFICE_CHAIR_REAR_ACCESS')||!r.clearances.some(c=>c.code==='ROOM_DIVIDER_FRONT_ACCESS')||!r.clearances.some(c=>c.code==='ROOM_DIVIDER_REAR_ACCESS'))return null;
 return rows.every(c=>c.meetsPlanningMinimum)?rows:null;
}
function dividedOffice(b){
 if(!types.has('room-divider'))return null;
 const H=Math.min(2400,b.h-80),desk=item('desk',900,0,{w:2200}),chair=item('chair',1750,800,{rotation:180});
 const shelf=cabinet(item('shelving',0,0,{w:800,h:H}),{front:'open',shelves:6,drawers:0});
 const display=cabinet(item('display',3200,0,{w:1000,h:H}),{front:'glass',shelves:4,drawers:0});
 const divider=item('room-divider',1100,2300,{w:1800,h:1800,d:400});
 const sofa=item('sofa',800,b.d-950,{w:2400,rotation:180,finish:'sand'});
 const coffee=item('coffee-table',1300,b.d-2000,{w:1400,d:600,finish:'oak'});
 const lounge=item('lounge-chair',3700,b.d-2150,{rotation:270}),side=item('side-table',3500,b.d-700),closed=cabinet(item('sideboard',b.w-480,1100,{w:1600,rotation:270}),{front:'hinged',shelves:1,drawers:1});
 const parts=[desk,chair,shelf,display,divider,sofa,coffee,lounge,side,closed];
 if(parts.some(c=>!c))return null;
 return build(b,'partitioned-office','Executive library and consultation salon','مكتب تنفيذي وصالون استشارات',
  'A wide desk with aligned chair, open library and glazed storage forms a dedicated work zone. A two-sided open divider separates it from a sofa, lounge chair and coffee table for consultation. Divider supply and installation are unquoted; both face gaps are concept checks, not verified circulation or structural stability.',
  'مكتب رحب بكرسي بمحاذاة صحيحة ومكتبة مفتوحة وتخزين زجاجي يشكل منطقة عمل مستقلة. فاصل مفتوح بوجهين يفصلها عن كنبة وكرسي استرخاء وطاولة وسط للاستشارات. توريد الفاصل وتركيبه غير مسعّرين؛ الخلوص على الوجهين تصوري ولا يثبت مسار الحركة أو الثبات الإنشائي.',
  parts,p=>{const rows=dividedOfficeRows(p);return rows?{topology:'partitioned-work-and-consultation',clearances:rows,optionalRoomDivider:true,roomDividerSupplyExcluded:true,fullBudgetFitKnown:false,roomDividerConcept:{dividerCount:1,workstations:1,consultationSeatingUnits:2,structuralApproval:false,verifiedConnectedRoute:false}}:null;});
}
function planOptionsWithDivider(brief,{allowBlindCorner=true,allowArchitecturalMedia=true,allowRoomDivider=true}={}){
 const ordinary=planOptionsWithMedia(brief,{allowBlindCorner,allowArchitecturalMedia});
 if(!allowRoomDivider||!dividedOfficeEligible(brief)||ordinary.length!==3||new Set(ordinary.map(o=>o.review.topology)).size!==3)return ordinary;
 const index=ordinary.findIndex(o=>o.review.topology==='single-workstation');
 if(index<0||brief.budget!==undefined&&ordinary[index].estimate.total>brief.budget)return ordinary;
 const measured=brief.features!==undefined||brief.columns?.length,{features,columns,...source}=brief;
 for(const angle of measured?[0,90,180,270]:[0]){
  const local={...source,...(angle%180?{w:brief.d,d:brief.w}:{})};
  if(!dividedOfficeEligible(local))continue;
  let c=dividedOffice(local);if(!c)continue;
  if(measured){c=orientCandidate(c,brief,angle);if(!c)continue;}
  const rows=dividedOfficeRows(c.project);if(!rows||brief.budget!==undefined&&c.estimate.total>brief.budget)continue;
  Object.assign(c.review,{...(brief.columns?.length?{measuredColumns:brief.columns.length,notice:c.review.notice+' This is not a connected circulation guarantee.',noticeAr:c.review.noticeAr+' لا يضمن ذلك مسار حركة متصلاً.'}:{}),clearances:rows,withinBudget:null,pricedSubtotalWithinTarget:brief.budget===undefined?null:c.estimate.total<=brief.budget,fullBudgetFitKnown:false,budgetScope:'incomplete-baseline-reference',recommended:index===0});
  return ordinary.map((o,i)=>i===index?c:o);
 }
 return ordinary;
}

// Optional headboard-free bedroom. The separate wall cladding and low bed
// remain real editable components, with verified non-overlapping envelopes.
const platformRetreatEligible=b=>b.kind==='bedroom'&&b.style==='luxury'&&b.w>=6000&&b.d>=5000&&b.h>=2500;
function platformRetreatRows(p){
 const r=reviewProject(p);
 if(r.counts.errors||r.checks.some(c=>c.severity==='warning'&&!['UNQUOTED_PLATFORM_BED','UNQUOTED_FLUTED_CLADDING'].includes(c.code)))return null;
 const bed=p.pieces.find(c=>c.type==='platform-bed'),cladding=p.pieces.find(c=>c.type==='wall-cladding');
 if(!bed||!cladding)return null;
 const bb=bounds(bed),cb=bounds(cladding),back={0:'north',90:'west',180:'south',270:'east'},front={0:'south',90:'east',180:'north',270:'west'};
 const separation=back[bed.rotation]==='north'?bb.z-cb.z-cb.d:back[bed.rotation]==='south'?cb.z-bb.z-bb.d:back[bed.rotation]==='west'?bb.x-cb.x-cb.w:cb.x-bb.x-bb.w;
 if(separation<20)return null;
 const access=r.clearances.map(c=>{const min=c.code==='WARDROBE_FRONT_ACCESS'?900:600;return {component:c.pieceId,side:c.direction,gapMm:c.mm,planningMinimumMm:min,meetsPlanningMinimum:c.mm>=min};});
 if(r.clearances.filter(c=>c.pieceId===bed.id&&c.code==='BED_SIDE_ACCESS').length!==2||!r.clearances.some(c=>c.pieceId===bed.id&&c.code==='BED_FOOT_ACCESS'))return null;
 const extra=p.pieces.filter(c=>['bedside','dresser','bench','chair'].includes(c.type)).map(c=>clearancesForFront(p,c,c.type==='chair'?back[c.rotation]:front[c.rotation],600));
 const rows=[...access,...extra];return rows.every(c=>c?.meetsPlanningMinimum)?rows:null;
}
function platformRetreat(b){
 if(!types.has('platform-bed'))return null;
 const bw=2100,bx=Math.floor((b.w-bw)/2),h=Math.min(2600,b.h-80);
 const wardrobe=cabinet(item('wardrobe',b.w-600,1750,{w:1800,h,rotation:270}),{front:'hinged',hanging:'long',shelves:1,drawers:0});
 const parts=[item('platform-bed',bx,60,{w:bw,h:520,d:2100,finish:'sand'}),item('bedside',bx-600,60,{w:600}),item('bedside',bx+bw,60,{w:600}),item('wall-cladding',bx-600,0,{w:3300,h:2400,d:40}),
  item('bench',0,900,{w:1400,rotation:90}),wardrobe,item('dresser',Math.floor((b.w-1600)/2),b.d-500,{w:1600,rotation:180}),
  item('vanity',0,b.d-1550,{rotation:90}),item('chair',500,b.d-1210,{rotation:270})];
 if(parts.some(c=>!c))return null;
 return build(b,'platform-retreat','Headboard-free fluted bedroom retreat','جناح نوم منخفض بجدار مخدد',
  'A low headboard-free platform bed with matching bedside storage stands independently in front of a tall fluted wall panel, with a separate upholstered side bench, wardrobe, dresser and seated vanity. The platform bed and cladding supply and installation, bedding and hardware are unquoted. The measured gap is not a construction or load approval.',
  'سرير منصة منخفض بلا رأسية مع وحدتي تخزين جانبيتين متناسقتين أمام لوح جداري مخدد مستقل، مع مقعد جانبي مبطن وخزانة ملابس ووحدة أدراج وتسريحة وكرسي. توريد السرير والكسوة والتركيب والأغطية والإكسسوارات غير مسعّرة. الخلوص المقاس ليس اعتماداً للتصنيع أو الأحمال.',
  parts,p=>{const rows=platformRetreatRows(p);return rows?{topology:'platform-bed-and-fluted-wall',clearances:rows,optionalPlatformBed:true,platformBedSupplyExcluded:true,claddingSupplyExcluded:true,fullBudgetFitKnown:false,platformBedConcept:{headboard:false,independentCladding:true,gapMm:20,structuralApproval:false}}:null;});
}
export function planOptions(brief,{allowBlindCorner=true,allowArchitecturalMedia=true,allowRoomDivider=true,allowPlatformBed=true}={}){
 const ordinary=planOptionsWithDivider(brief,{allowBlindCorner,allowArchitecturalMedia,allowRoomDivider});
 if(!allowPlatformBed||!platformRetreatEligible(brief)||ordinary.length!==3||new Set(ordinary.map(o=>o.review.topology)).size!==3)return ordinary;
 const index=ordinary.findIndex(o=>o.review.topology==='centred-bed');
 if(index<0||brief.budget!==undefined&&ordinary[index].estimate.total>brief.budget)return ordinary;
 const measured=brief.features!==undefined||brief.columns?.length,{features,columns,...source}=brief;
 for(const angle of measured?[0,90,180,270]:[0]){
  const local={...source,...(angle%180?{w:brief.d,d:brief.w}:{})};if(!platformRetreatEligible(local))continue;
  let c=platformRetreat(local);if(!c)continue;
  if(measured){c=orientCandidate(c,brief,angle);if(!c)continue;}
  const rows=platformRetreatRows(c.project);if(!rows||brief.budget!==undefined&&c.estimate.total>brief.budget)continue;
  Object.assign(c.review,{...(brief.columns?.length?{measuredColumns:brief.columns.length,notice:c.review.notice+' This is not a connected circulation guarantee.',noticeAr:c.review.noticeAr+' لا يضمن ذلك مسار حركة متصلاً.'}:{}),clearances:rows,withinBudget:null,pricedSubtotalWithinTarget:brief.budget===undefined?null:c.estimate.total<=brief.budget,fullBudgetFitKnown:false,budgetScope:'incomplete-baseline-reference',recommended:index===0});
  return ordinary.map((o,i)=>i===index?c:o);
 }
 return ordinary;
}
