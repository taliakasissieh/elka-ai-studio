// ELKA 2.0: no credentials, network calls, model emulation or hidden fallback.
// This validates a future authenticated, server-wrapped model proposal against
// the current editable project. The deterministic model is the only price and
// geometry authority.
import {cooktopWindowAdjacency} from './kitchen-placement.mjs';
import {planOptions} from './planner.mjs';
import {roomNotchRect} from './room-footprint.mjs';
import {wallMountingDimensions} from './wall-mounting.mjs';
import {reviewProject,REVIEW_THRESHOLDS} from './review.mjs';
import {cabinetOperationPlan,cabinetOperationClearance} from './cabinet-operation.mjs';
import { applyEdit, validate, estimate, INTERIOR_TYPES, SLIDING_FRONTS, interiorFor, WORKTOP_TYPES, WORKTOP_MATERIALS, worktopFor, bounds, doorHingeFor, handleSystemFor, railHeightFor, shelfThicknessFor, partitionPlan, backThicknessFor, plinthHeightFor, claddingWallContact, rearWallContact } from './model.mjs';

export const AI_STATUS = Object.freeze({
  online:false, mode:'manual',
  en:'Online AI is not connected in this preview. Use the editable design tools. No prompts are sent to a model.',
  ar:'الذكاء الاصطناعي غير متصل في هذه النسخة التجريبية. يمكنك استخدام أدوات التصميم اليدوية دون إرسال أي طلب إلى نموذج.'
});
const fail = msg => {throw new Error('Invalid design proposal: '+msg);};
const own=(o,k)=>Object.hasOwn(o,k);
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&
  (Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(v);
function shape(o, required, optional=[]){
  if(!record(o))fail('expected an object');
  const ks=Reflect.ownKeys(o);
  if(ks.some(k=>typeof k!=='string'||!required.includes(k)&&!optional.includes(k)||
      !Object.getOwnPropertyDescriptor(o,k)?.enumerable||!('value' in Object.getOwnPropertyDescriptor(o,k))))fail('unexpected or unsafe field');
  if(required.some(k=>!own(o,k)))fail('missing required field');
}
const mm=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const DIM=['w','d','h'], POS=['x','z','y'];
const PIECE_FIELDS=[...DIM,...POS,'rotation','finish','interior','worktop'];
// A configurator edit must carry a complete, bounded interior record. The
// model still enforces its category and dimension/rail/shelf constraints.
export {INTERIOR_TYPES};
const sliding=front=>SLIDING_FRONTS.includes(front);
export function validateInteriorProposal(interior){
  shape(interior,['front','shelves','drawers','hanging','panelMm']);
  if(!['hinged','open','glass',...SLIDING_FRONTS].includes(interior.front)||
    !mm(interior.shelves,0,12)||!mm(interior.drawers,0,6)||
    !['none','short','long'].includes(interior.hanging)||interior.panelMm!==18||sliding(interior.front)&&interior.drawers!==0)
    fail('invalid exact interior configuration');
}

function validateFields(o){
  for(const k of DIM)if(own(o,k)&&!mm(o[k],1,30000))fail('invalid millimetre dimension');
  for(const k of POS)if(own(o,k)&&!mm(o[k],-30000,30000))fail('invalid millimetre position');
  if(own(o,'rotation')&&![0,90,180,270].includes(o.rotation))fail('invalid rotation');
  if(own(o,'finish')&&!id(o.finish))fail('invalid finish identifier');
  if(own(o,'interior'))validateInteriorProposal(o.interior);
  if(own(o,'worktop')){shape(o.worktop,['material','thicknessMm']);if(!Object.hasOwn(WORKTOP_MATERIALS,o.worktop.material)||![20,30,40].includes(o.worktop.thicknessMm))fail('invalid exact worktop configuration');}
}
function checkInteriorType(type,interior){
  if(!INTERIOR_TYPES.includes(type)||type!=='wardrobe'&&(interior.hanging!=='none'||sliding(interior.front)))fail('interior configuration is not supported for this component');
}
// Quote completeness is an invariant, not a model assertion. Sliding fronts
// are unquoted surcharge/hardware scopes; priced totals must not imply these
// are included. This lightweight check can also run in the public Worker.
export function validateSlidingQuote(project,quote){
  const expected=project.pieces.filter(p=>sliding(p.interior?.front));
  const unquoted=quote.unquotedFronts??[];
  if(!Array.isArray(unquoted)||unquoted.length!==expected.length||!Array.isArray(quote.items))fail('invalid sliding-front quote scope');
  if(!expected.length){if(quote.items.some(x=>x?.frontPriceStatus==='unquoted-sliding-front'))fail('invalid sliding-front quote scope');return;}
  const records=new Map(unquoted.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==unquoted.length||lines.size!==quote.items.length)fail('duplicate sliding-front quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted sliding front');
    shape(detail,['id','type','front','reason']);
    if(detail.type!==p.type||detail.front!==p.interior.front||detail.reason!=='SLIDING_FRONT_HARDWARE_AND_FINISH_UNQUOTED'||
      line.type!==p.type||line.front!==p.interior.front||line.frontPriceStatus!=='unquoted-sliding-front')fail('invalid sliding-front quote scope');
  }
  if(quote.items.some(x=>x?.frontPriceStatus==='unquoted-sliding-front'&&!ids.has(x.id)))fail('invalid sliding-front quote scope');
}
// Manual lighting is locked for this AI release. A provider cannot remove
// its component, replace the entire measured layout, or forge quote scope.
const lit=p=>p.lighting==='vertical-led';
export function validateLightingQuote(project,quote){
  const expected=project.pieces.filter(lit),details=quote.unquotedLighting??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid lighting quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate lighting quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted lighting');
    shape(detail,['id','type','lighting','reason']);
    if(detail.type!==p.type||detail.lighting!==p.lighting||detail.reason!=='LED_AND_INSTALLATION_UNQUOTED'||line.type!==p.type||
       line.lighting!==p.lighting||line.lightingPriceStatus!=='unquoted-integrated-lighting')fail('invalid lighting quote scope');
  }
  if(quote.items.some(x=>(own(x,'lightingPriceStatus')||own(x,'lighting'))&&!ids.has(x.id)))fail('invalid lighting quote scope');
}
export function validateManualLightingPreservation(original,result){
  const before=original.pieces.filter(lit);
  if(before.some(p=>result.pieces.find(x=>x.id===p.id)?.lighting!==p.lighting)||
     result.pieces.filter(lit).some(p=>!before.some(x=>p.id===x.id)))fail('manual lighting must be preserved; remove it manually first');
}
// The manual rounded profile is a concept surface change. It is not a
// provider tool field or approved machining price.
const roundedTable=p=>p.tableProfile==='rounded';
export function validateTableProfileQuote(project,quote){
  const expected=project.pieces.filter(roundedTable),details=quote.unquotedTableProfiles??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid table profile quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate table profile quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted table profile');
    shape(detail,['id','type','tableProfile','reason']);
    if(detail.type!==p.type||detail.tableProfile!==p.tableProfile||detail.reason!=='ROUNDED_TABLE_MACHINING_UNQUOTED'||line.type!==p.type||
       line.tableProfile!==p.tableProfile||line.tableProfilePriceStatus!=='unquoted-rounded-table-profile')fail('invalid table profile quote scope');
  }
  if(quote.items.some(x=>(own(x,'tableProfilePriceStatus')||own(x,'tableProfile'))&&!ids.has(x.id)))fail('invalid table profile quote scope');
}
export function validateManualTableProfilePreservation(original,result){
  const prior=new Map(original.pieces.map(p=>[p.id,p])),after=new Map(result.pieces.map(p=>[p.id,p]));
  if(original.pieces.some(p=>roundedTable(p)&&after.get(p.id)?.tableProfile!==p.tableProfile)||
     result.pieces.some(p=>{const before=prior.get(p.id);return before?own(before,'tableProfile')!==own(p,'tableProfile')||before.tableProfile!==p.tableProfile:own(p,'tableProfile');}))
    fail('manual table profile must be preserved; reset rounded profile manually first');
}
// The manual right-hand sectional is a concept configuration. It is not a
// provider tool field or approved supplier configuration price.
const rightSectional=p=>p.sectionalHand==='right';
export function validateSectionalHandQuote(project,quote){
  const expected=project.pieces.filter(rightSectional),details=quote.unquotedSectionalHands??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid sectional hand quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate sectional hand quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted sectional hand');
    shape(detail,['id','type','sectionalHand','reason']);
    if(detail.type!==p.type||detail.sectionalHand!==p.sectionalHand||detail.reason!=='SECTIONAL_HAND_CONFIGURATION_UNQUOTED'||line.type!==p.type||
       line.sectionalHand!==p.sectionalHand||line.sectionalHandPriceStatus!=='unquoted-sectional-hand')fail('invalid sectional hand quote scope');
  }
  if(quote.items.some(x=>(own(x,'sectionalHandPriceStatus')||own(x,'sectionalHand'))&&!ids.has(x.id)))fail('invalid sectional hand quote scope');
}
export function validateManualSectionalHandPreservation(original,result){
  const prior=new Map(original.pieces.map(p=>[p.id,p])),after=new Map(result.pieces.map(p=>[p.id,p]));
  if(original.pieces.some(p=>rightSectional(p)&&after.get(p.id)?.sectionalHand!==p.sectionalHand)||
     result.pieces.some(p=>{const before=prior.get(p.id);return before?own(before,'sectionalHand')!==own(p,'sectionalHand')||before.sectionalHand!==p.sectionalHand:own(p,'sectionalHand');}))
    fail('manual sectional hand must be preserved; reset right-hand configuration manually first');
}
// Non-standard manual upholstery is a concept material configuration, not
// a provider tool field or supplier-approved price.
const manualUpholstery=p=>typeof p.upholsteryProfile==='string'&&p.upholsteryProfile!=='standard';
export function validateUpholsteryProfileQuote(project,quote){
  const expected=project.pieces.filter(manualUpholstery),details=quote.unquotedUpholsteryProfiles??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid upholstery profile quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate upholstery profile quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted upholstery profile');
    shape(detail,['id','type','upholsteryProfile','reason']);
    if(detail.type!==p.type||detail.upholsteryProfile!==p.upholsteryProfile||detail.reason!=='UPHOLSTERY_PROFILE_CONFIGURATION_UNQUOTED'||line.type!==p.type||
       line.upholsteryProfile!==p.upholsteryProfile||line.upholsteryProfilePriceStatus!=='unquoted-upholstery-profile')fail('invalid upholstery profile quote scope');
  }
  if(quote.items.some(x=>(own(x,'upholsteryProfilePriceStatus')||own(x,'upholsteryProfile'))&&!ids.has(x.id)))fail('invalid upholstery profile quote scope');
}
export function validateManualUpholsteryProfilePreservation(original,result){
  const prior=new Map(original.pieces.map(p=>[p.id,p])),after=new Map(result.pieces.map(p=>[p.id,p]));
  if(original.pieces.some(p=>manualUpholstery(p)&&after.get(p.id)?.upholsteryProfile!==p.upholsteryProfile)||
     result.pieces.some(p=>{const before=prior.get(p.id);return before?own(before,'upholsteryProfile')!==own(p,'upholsteryProfile')||before.upholsteryProfile!==p.upholsteryProfile:own(p,'upholsteryProfile');}))
    fail('manual upholstery profile must be preserved; reset non-standard upholstery manually first');
}
// Non-standard manual glazing is a concept glass configuration, not a
// provider tool field or supplier-approved price.
const manualGlazing=p=>typeof p.glazingProfile==='string'&&p.glazingProfile!=='standard';
export function validateGlazingProfileQuote(project,quote){
  const expected=project.pieces.filter(manualGlazing),details=quote.unquotedGlazingProfiles??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid glazing profile quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate glazing profile quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted glazing profile');
    shape(detail,['id','type','glazingProfile','reason']);
    if(interiorFor(p)?.front!=='glass'||detail.type!==p.type||detail.glazingProfile!==p.glazingProfile||detail.reason!=='GLAZING_PROFILE_CONFIGURATION_UNQUOTED'||line.type!==p.type||
       line.glazingProfile!==p.glazingProfile||line.glazingProfilePriceStatus!=='unquoted-glazing-profile')fail('invalid glazing profile quote scope');
  }
  if(quote.items.some(x=>(own(x,'glazingProfilePriceStatus')||own(x,'glazingProfile'))&&!ids.has(x.id)))fail('invalid glazing profile quote scope');
}
export function validateManualGlazingProfilePreservation(original,result){
  const prior=new Map(original.pieces.map(p=>[p.id,p])),after=new Map(result.pieces.map(p=>[p.id,p]));
  if(original.pieces.some(p=>manualGlazing(p)&&after.get(p.id)?.glazingProfile!==p.glazingProfile)||
     result.pieces.some(p=>{const before=prior.get(p.id);return own(p,'glazingProfile')&&interiorFor(p)?.front!=='glass'||(before?own(before,'glazingProfile')!==own(p,'glazingProfile')||before.glazingProfile!==p.glazingProfile:own(p,'glazingProfile'));}))
    fail('manual glazing profile must be preserved; reset non-standard glazing manually first');
}
// Explicit custom shelf elevations are manually measured design intent.
const manualShelfHeights=p=>Array.isArray(p.shelfHeightsMm)&&p.shelfHeightsMm.length>0;
export function validateShelfPositionQuote(project,quote){
  const expected=project.pieces.filter(manualShelfHeights),details=quote.unquotedShelfPositions??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid shelf position quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate shelf position quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted shelf positions');
    shape(detail,['id','type','shelfHeightsMm','reason']);
    if(detail.type!==p.type||canonical(detail.shelfHeightsMm)!==canonical(p.shelfHeightsMm)||detail.reason!=='CUSTOM_SHELF_POSITION_MACHINING_UNQUOTED'||line.type!==p.type||
       canonical(line.shelfHeightsMm)!==canonical(p.shelfHeightsMm)||line.shelfPositionPriceStatus!=='unquoted-shelf-position-machining')fail('invalid shelf position quote scope');
  }
  if(quote.items.some(x=>(own(x,'shelfPositionPriceStatus')||own(x,'shelfHeightsMm'))&&!ids.has(x.id)))fail('invalid shelf position quote scope');
}
export function validateManualShelfHeightsPreservation(original,result){
  const prior=new Map(original.pieces.map(p=>[p.id,p])),after=new Map(result.pieces.map(p=>[p.id,p]));
  if(original.pieces.some(p=>manualShelfHeights(p)&&canonical(after.get(p.id)?.shelfHeightsMm??[])!==canonical(p.shelfHeightsMm))||
     result.pieces.some(p=>{const before=prior.get(p.id);return before?own(before,'shelfHeightsMm')!==own(p,'shelfHeightsMm')||canonical(before.shelfHeightsMm??[])!==canonical(p.shelfHeightsMm??[]):own(p,'shelfHeightsMm');}))
    fail('manual shelf elevations must be preserved; reset elevations manually first');
}
const manualDrawerOpenings=p=>Array.isArray(p.drawerOpeningHeightsMm)&&p.drawerOpeningHeightsMm.length>0;
export function validateDrawerOpeningQuote(project,quote){
  const expected=project.pieces.filter(manualDrawerOpenings),details=quote.unquotedDrawerOpeningHeights??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid drawer opening quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate drawer opening quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted drawer openings');
    shape(detail,['id','type','drawerOpeningHeightsMm','reason']);
    if(detail.type!==p.type||canonical(detail.drawerOpeningHeightsMm)!==canonical(p.drawerOpeningHeightsMm)||detail.reason!=='CUSTOM_DRAWER_OPENING_CONFIGURATION_UNQUOTED'||line.type!==p.type||
       canonical(line.drawerOpeningHeightsMm)!==canonical(p.drawerOpeningHeightsMm)||line.drawerOpeningPriceStatus!=='unquoted-custom-drawer-openings')fail('invalid drawer opening quote scope');
  }
  if(quote.items.some(x=>(own(x,'drawerOpeningPriceStatus')||own(x,'drawerOpeningHeightsMm'))&&!ids.has(x.id)))fail('invalid drawer opening quote scope');
}
export function validateManualDrawerOpeningPreservation(original,result){
  const prior=new Map(original.pieces.map(p=>[p.id,p])),after=new Map(result.pieces.map(p=>[p.id,p]));
  if(original.pieces.some(p=>manualDrawerOpenings(p)&&canonical(after.get(p.id)?.drawerOpeningHeightsMm??[])!==canonical(p.drawerOpeningHeightsMm))||
     result.pieces.some(p=>{const before=prior.get(p.id);return before?own(before,'drawerOpeningHeightsMm')!==own(p,'drawerOpeningHeightsMm')||canonical(before.drawerOpeningHeightsMm??[])!==canonical(p.drawerOpeningHeightsMm??[]):own(p,'drawerOpeningHeightsMm');}))
    fail('manual drawer openings must be preserved; reset drawer openings manually first');
}
// Appliance envelopes are never priced appliances. The internal planner
// review must retain the exact zero-priced supply exclusions.
export function validateLaundryQuote(project,quote){
  const types=['washer-space','dryer-space'],expected=project.pieces.filter(p=>types.includes(p.type));
  if(!expected.length)return;
  if(!Array.isArray(quote.excludedItems)||!Array.isArray(quote.items))fail('missing laundry appliance supply exclusions');
  const lines=new Map(quote.items.map(x=>[x.id,x]));
  for(const p of expected){
    const matches=quote.excludedItems.filter(x=>x.id===p.id),line=lines.get(p.id);
    if(matches.length!==1||matches[0].type!==p.type||matches[0].reason!==(p.type==='washer-space'?'WASHER_SUPPLY_EXCLUDED':'DRYER_SUPPLY_EXCLUDED')||
       !line||line.type!==p.type||line.amount!==0||line.priceStatus!=='excluded')fail('invalid laundry appliance supply exclusions');
  }
}
// A custom single-leaf hinge is manual-only; never reinterpret it by
// converting to multiple leaves or to an incompatible front configuration.
const customDoorHinge=p=>p.doorHinge==='right';
const manualDoorHinge=p=>own(p,'doorHinge');
export function validateDoorHingeQuote(project,quote){
  const expected=project.pieces.filter(customDoorHinge),details=quote.unquotedDoorHinges??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid door hinge quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate door hinge quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted door hinge hardware');
    shape(detail,['id','type','doorHinge','reason']);
    if(doorHingeFor(p)!=='right'||detail.type!==p.type||detail.doorHinge!==p.doorHinge||detail.reason!=='CUSTOM_DOOR_HARDWARE_CONFIGURATION_UNQUOTED'||line.type!==p.type||
       line.doorHinge!==p.doorHinge||line.doorHingePriceStatus!=='unquoted-door-hardware-configuration')fail('invalid door hinge quote scope');
  }
  if(quote.items.some(x=>(own(x,'doorHingePriceStatus')||own(x,'doorHinge'))&&!ids.has(x.id)))fail('invalid door hinge quote scope');
}
export function validateManualDoorHingePreservation(original,result){
  const prior=new Map(original.pieces.map(p=>[p.id,p])),after=new Map(result.pieces.map(p=>[p.id,p]));
  if(original.pieces.some(p=>manualDoorHinge(p)&&after.get(p.id)?.doorHinge!==p.doorHinge)||
     result.pieces.some(p=>{const before=prior.get(p.id);return own(p,'doorHinge')&&doorHingeFor(p)!==p.doorHinge||(before?own(before,'doorHinge')!==own(p,'doorHinge')||before.doorHinge!==p.doorHinge:own(p,'doorHinge'));}))
    fail('manual door hinge side must be preserved; reset hinge manually first');
}
function validateHingeOperation(original,candidate){
  if(!candidate.pieces.some(manualDoorHinge))return;
  const geometry=p=>canonical({room:p.room,pieces:p.pieces.map(({finish,...piece})=>piece)});
  if(geometry(original)===geometry(candidate))return;
  const issues=p=>new Set(p.pieces.filter(manualDoorHinge).flatMap(x=>cabinetOperationClearance(p,x.id,{door:1,drawer:0}).warnings.map(w=>canonical([x.id,w.code,w.part,w.targetId??null]))));
  const baseline=issues(original);
  for(const issue of issues(candidate))if(!baseline.has(issue))fail('manual door hinge operation would gain a new measured obstruction; preserve actual swing clearance');
}
// Handleless push-to-open appearance is a manual visual intent, never a
// supplier mechanism specification or a model-settable hardware option.
const customHandleSystem=p=>p.handleSystem==='push-to-open';
const manualHandleSystem=p=>own(p,'handleSystem');
export function validateHandleSystemQuote(project,quote){
  const expected=project.pieces.filter(customHandleSystem),details=quote.unquotedHandleSystems??[];
  if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid handle system quote scope');
  const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
  if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate handle system quote records');
  for(const p of expected){
    const detail=records.get(p.id),line=lines.get(p.id);
    if(!detail||!line)fail('missing unquoted handle system hardware');
    shape(detail,['id','type','handleSystem','reason']);
    if(handleSystemFor(p)!=='push-to-open'||detail.type!==p.type||detail.handleSystem!==p.handleSystem||detail.reason!=='PUSH_TO_OPEN_HARDWARE_CONFIGURATION_UNQUOTED'||line.type!==p.type||
       line.handleSystem!==p.handleSystem||line.handleSystemPriceStatus!=='unquoted-push-to-open-hardware')fail('invalid handle system quote scope');
  }
  if(quote.items.some(x=>(own(x,'handleSystemPriceStatus')||own(x,'handleSystem'))&&!ids.has(x.id)))fail('invalid handle system quote scope');
}
export function validateManualHandleSystemPreservation(original,result){
  const prior=new Map(original.pieces.map(p=>[p.id,p])),after=new Map(result.pieces.map(p=>[p.id,p]));
  if(original.pieces.some(p=>manualHandleSystem(p)&&after.get(p.id)?.handleSystem!==p.handleSystem)||
     result.pieces.some(p=>{const before=prior.get(p.id);return own(p,'handleSystem')&&handleSystemFor(p)!==p.handleSystem||(before?own(before,'handleSystem')!==own(p,'handleSystem')||before.handleSystem!==p.handleSystem:own(p,'handleSystem'));}))
    fail('manual handle system must be preserved; reset hardware appearance manually first');
}
const manualRailPosition=p=>own(p,'railHeightMm');
export function validateRailPositionQuote(project,quote){
 const expected=project.pieces.filter(manualRailPosition),details=quote.unquotedRailPositions??[];
 if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid rail position quote scope');
 const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
 if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate rail position quote records');
 for(const p of expected){const d=records.get(p.id),l=lines.get(p.id);if(!d||!l)fail('missing unquoted rail positions');shape(d,['id','type','railHeightMm','reason']);if(railHeightFor(p)!==p.railHeightMm||d.type!==p.type||d.railHeightMm!==p.railHeightMm||d.reason!=='CUSTOM_RAIL_POSITION_SUPPORT_UNQUOTED'||l.type!==p.type||l.railHeightMm!==p.railHeightMm||l.railPositionPriceStatus!=='unquoted-rail-position-hardware')fail('invalid rail position quote scope');}
 if(quote.items.some(x=>(own(x,'railHeightMm')||own(x,'railPositionPriceStatus'))&&!ids.has(x.id)))fail('invalid rail position quote scope');
}
export function validateManualRailPositionPreservation(original,result){
 const prior=new Map(original.pieces.map(x=>[x.id,x])),after=new Map(result.pieces.map(x=>[x.id,x]));
 if(original.pieces.some(p=>manualRailPosition(p)&&after.get(p.id)?.railHeightMm!==p.railHeightMm)||result.pieces.some(p=>{const b=prior.get(p.id);return own(p,'railHeightMm')&&railHeightFor(p)!==p.railHeightMm||(b?own(b,'railHeightMm')!==own(p,'railHeightMm')||b.railHeightMm!==p.railHeightMm:own(p,'railHeightMm'));}))fail('manual rail position must be preserved; reset rail height manually first');
}
const manualShelfThickness=p=>own(p,'shelfThicknessMm');
export function validateShelfThicknessQuote(project,quote){
 const expected=project.pieces.filter(p=>[25,36].includes(p.shelfThicknessMm)),details=quote.unquotedShelfThicknesses??[];
 if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid shelf thickness quote scope');
 const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
 if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate shelf thickness quote records');
 for(const p of expected){const d=records.get(p.id),l=lines.get(p.id);if(!d||!l)fail('missing unquoted shelf thickness');shape(d,['id','type','shelfThicknessMm','reason']);if(shelfThicknessFor(p)!==p.shelfThicknessMm||d.type!==p.type||d.shelfThicknessMm!==p.shelfThicknessMm||d.reason!=='CUSTOM_SHELF_THICKNESS_CONFIGURATION_UNQUOTED'||l.type!==p.type||l.shelfThicknessMm!==p.shelfThicknessMm||l.shelfThicknessPriceStatus!=='unquoted-shelf-thickness')fail('invalid shelf thickness quote scope');}
 if(quote.items.some(x=>(own(x,'shelfThicknessMm')||own(x,'shelfThicknessPriceStatus'))&&!ids.has(x.id)))fail('invalid shelf thickness quote scope');
}
export function validateManualShelfThicknessPreservation(original,result){
 const prior=new Map(original.pieces.map(x=>[x.id,x])),after=new Map(result.pieces.map(x=>[x.id,x]));
 if(original.pieces.some(p=>manualShelfThickness(p)&&after.get(p.id)?.shelfThicknessMm!==p.shelfThicknessMm)||result.pieces.some(p=>{const b=prior.get(p.id);return own(p,'shelfThicknessMm')&&shelfThicknessFor(p)!==p.shelfThicknessMm||(b?own(b,'shelfThicknessMm')!==own(p,'shelfThicknessMm')||b.shelfThicknessMm!==p.shelfThicknessMm:own(p,'shelfThicknessMm'));}))fail('manual shelf thickness must be preserved; reset shelf thickness manually first');
}
const manualPartition=p=>own(p,'partitionCenterMm');
export function validatePartitionQuote(project,quote){
 const expected=project.pieces.filter(manualPartition),details=quote.unquotedPartitions??[];
 if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid partition position quote scope');
 const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
 if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate partition position quote records');
 for(const p of expected){const d=records.get(p.id),l=lines.get(p.id);if(!d||!l)fail('missing unquoted partition position');shape(d,['id','type','partitionCenterMm','reason']);if(partitionPlan(p)?.centerMm!==p.partitionCenterMm||d.type!==p.type||d.partitionCenterMm!==p.partitionCenterMm||d.reason!=='CUSTOM_VERTICAL_PARTITION_CONFIGURATION_UNQUOTED'||l.type!==p.type||l.partitionCenterMm!==p.partitionCenterMm||l.partitionPriceStatus!=='unquoted-custom-partition')fail('invalid partition position quote scope');}
 if(quote.items.some(x=>(own(x,'partitionCenterMm')||own(x,'partitionPriceStatus'))&&!ids.has(x.id)))fail('invalid partition position quote scope');
}
export function validateManualPartitionPreservation(original,result){
 const prior=new Map(original.pieces.map(x=>[x.id,x])),after=new Map(result.pieces.map(x=>[x.id,x]));
 if(original.pieces.some(p=>manualPartition(p)&&after.get(p.id)?.partitionCenterMm!==p.partitionCenterMm)||result.pieces.some(p=>{const b=prior.get(p.id);return own(p,'partitionCenterMm')&&partitionPlan(p)?.centerMm!==p.partitionCenterMm||(b?own(b,'partitionCenterMm')!==own(p,'partitionCenterMm')||b.partitionCenterMm!==p.partitionCenterMm:own(p,'partitionCenterMm'));}))fail('manual partition position must be preserved; reset partition position manually first');
}
const manualBackThickness=p=>own(p,'backThicknessMm');
export function validateBackThicknessQuote(project,quote){
 const expected=project.pieces.filter(p=>p.backThicknessMm===18),details=quote.unquotedBackThicknesses??[];
 if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid back board thickness quote scope');
 const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
 if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate back board thickness quote records');
 for(const p of expected){const d=records.get(p.id),l=lines.get(p.id);if(!d||!l)fail('missing unquoted back board thickness');shape(d,['id','type','backThicknessMm','reason']);if(backThicknessFor(p)!==p.backThicknessMm||d.type!==p.type||d.backThicknessMm!==p.backThicknessMm||d.reason!=='CUSTOM_BACK_BOARD_CONFIGURATION_UNQUOTED'||l.type!==p.type||l.backThicknessMm!==p.backThicknessMm||l.backThicknessPriceStatus!=='unquoted-custom-back-board')fail('invalid back board thickness quote scope');}
 if(quote.items.some(x=>(own(x,'backThicknessMm')||own(x,'backThicknessPriceStatus'))&&!ids.has(x.id)))fail('invalid back board thickness quote scope');
}
export function validateManualBackThicknessPreservation(original,result){
 const prior=new Map(original.pieces.map(x=>[x.id,x])),after=new Map(result.pieces.map(x=>[x.id,x]));
 if(original.pieces.some(p=>manualBackThickness(p)&&after.get(p.id)?.backThicknessMm!==p.backThicknessMm)||result.pieces.some(p=>{const b=prior.get(p.id);return own(p,'backThicknessMm')&&backThicknessFor(p)!==p.backThicknessMm||(b?own(b,'backThicknessMm')!==own(p,'backThicknessMm')||b.backThicknessMm!==p.backThicknessMm:own(p,'backThicknessMm'));}))fail('manual back board thickness must be preserved; reset back board thickness manually first');
}
const manualPlinth=p=>own(p,'plinthHeightMm');
export function validatePlinthQuote(project,quote){
 const expected=project.pieces.filter(p=>p.plinthHeightMm>0),details=quote.unquotedPlinths??[];
 if(!Array.isArray(details)||details.length!==expected.length||!Array.isArray(quote.items))fail('invalid plinth height quote scope');
 const records=new Map(details.map(x=>[x?.id,x])),lines=new Map(quote.items.map(x=>[x?.id,x])),ids=new Set(expected.map(p=>p.id));
 if(records.size!==details.length||lines.size!==quote.items.length)fail('duplicate plinth height quote records');
 for(const p of expected){const d=records.get(p.id),l=lines.get(p.id);if(!d||!l)fail('missing unquoted plinth height');shape(d,['id','type','plinthHeightMm','reason']);if(plinthHeightFor(p)!==p.plinthHeightMm||d.type!==p.type||d.plinthHeightMm!==p.plinthHeightMm||d.reason!=='CUSTOM_RECESSED_PLINTH_CONFIGURATION_UNQUOTED'||l.type!==p.type||l.plinthHeightMm!==p.plinthHeightMm||l.plinthPriceStatus!=='unquoted-custom-plinth')fail('invalid plinth height quote scope');}
 if(quote.items.some(x=>(own(x,'plinthHeightMm')||own(x,'plinthPriceStatus'))&&!ids.has(x.id)))fail('invalid plinth height quote scope');
}
export function validateManualPlinthPreservation(original,result){
 const prior=new Map(original.pieces.map(x=>[x.id,x])),after=new Map(result.pieces.map(x=>[x.id,x]));
 if(original.pieces.some(p=>manualPlinth(p)&&after.get(p.id)?.plinthHeightMm!==p.plinthHeightMm)||result.pieces.some(p=>{const b=prior.get(p.id);return own(p,'plinthHeightMm')&&plinthHeightFor(p)!==p.plinthHeightMm||(b?own(b,'plinthHeightMm')!==own(p,'plinthHeightMm')||b.plinthHeightMm!==p.plinthHeightMm:own(p,'plinthHeightMm'));}))fail('manual plinth height must be preserved; reset plinth height manually first');
}
const manualCladding=p=>p.type==='wall-cladding';
export function validateCladdingQuote(project,quote){
 const expected=project.pieces.filter(manualCladding),details=quote.excludedItems??[];
 if(!Array.isArray(details)||!Array.isArray(quote.items))fail('invalid wall cladding quote scope');
 const scoped=details.filter(x=>x.type==='wall-cladding'||x.reason==='FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED');
 const lines=quote.items.filter(x=>x.type==='wall-cladding');
 if(scoped.length!==expected.length||lines.length!==expected.length)fail('invalid wall cladding quote scope');
 for(const p of expected){const matches=scoped.filter(x=>x.id===p.id),line=lines.filter(x=>x.id===p.id);
  if(matches.length!==1||matches[0].type!==p.type||matches[0].reason!=='FLUTED_CLADDING_SUPPLY_AND_INSTALLATION_UNQUOTED'||line.length!==1||line[0].priceStatus!=='excluded'||line[0].amount!==0)fail('invalid wall cladding quote scope');
 }
}
export function validateManualCladdingPreservation(original,result){
 const before=original.pieces.filter(manualCladding),after=result.pieces.filter(manualCladding),map=new Map(after.map(p=>[p.id,p]));
 if(before.length!==after.length||before.some(p=>{const q=map.get(p.id);return !q||canonical(p)!==canonical(q)||canonical(claddingWallContact(original.room,p))!==canonical(claddingWallContact(result.room,q));}))fail('manual wall cladding and measured wall run must be preserved; edit cladding manually');
}
const manualFloatingMedia=p=>p.type==='floating-media';
export function validateFloatingMediaQuote(project,quote){
 const expected=project.pieces.filter(manualFloatingMedia),details=quote.excludedItems??[];
 if(!Array.isArray(details)||!Array.isArray(quote.items))fail('invalid floating-media quote scope');
 const scoped=details.filter(x=>x.type==='floating-media'||x.reason==='FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED');
 const lines=quote.items.filter(x=>x.type==='floating-media');
 if(scoped.length!==expected.length||lines.length!==expected.length)fail('invalid floating-media quote scope');
 for(const p of expected){const matches=scoped.filter(x=>x.id===p.id),line=lines.filter(x=>x.id===p.id);if(matches.length!==1||matches[0].type!==p.type||matches[0].reason!=='FLOATING_MEDIA_SUPPLY_AND_INSTALLATION_UNQUOTED'||line.length!==1||line[0].priceStatus!=='excluded'||line[0].amount!==0)fail('invalid floating-media quote scope');}
}
export function validateManualFloatingMediaPreservation(original,result){
 const before=original.pieces.filter(manualFloatingMedia),after=result.pieces.filter(manualFloatingMedia),map=new Map(after.map(p=>[p.id,p]));
 if(before.length!==after.length||before.some(p=>{const q=map.get(p.id);return !q||canonical(p)!==canonical(q)||canonical(rearWallContact(original.room,p))!==canonical(rearWallContact(result.room,q));}))fail('manual floating-media and measured wall run must be preserved; edit mounted cabinet manually');
 // Ordinary cabinet swing warnings are approximate, not a travel metric.
 // Reject a new affected part/target; do not claim improving an old warning.
 const warnings=project=>new Set(project.pieces.filter(manualFloatingMedia).flatMap(p=>cabinetOperationClearance(project,p.id,{door:1,drawer:1}).warnings.map(w=>canonical([p.id,w.part,w.code,w.targetId??null]))));
 const existing=warnings(original);
 for(const w of warnings(result))if(!existing.has(w))fail('manual floating-media would gain a new modeled operation obstruction');
 if(!before.length)return;
 const access=project=>new Map(reviewProject(project).clearances.filter(c=>c.code==='STORAGE_FRONT_ACCESS'&&project.pieces.some(p=>p.id===c.pieceId&&manualFloatingMedia(p))).map(c=>[c.pieceId,c.mm]));
 const old=access(original),next=access(result);
 for(const [id,gap] of next)if(gap<800&&gap<(old.get(id)??800))fail('manual floating-media would lose measured front access');

}
const manualDressingIsland=p=>p.type==='dressing-island';
export function validateDressingIslandQuote(project,quote){
 const expected=project.pieces.filter(manualDressingIsland),details=quote.excludedItems??[];
 if(!Array.isArray(details)||!Array.isArray(quote.items))fail('invalid dressing island quote scope');
 const scoped=details.filter(x=>x.type==='dressing-island'||x.reason==='DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED'),lines=quote.items.filter(x=>x.type==='dressing-island');
 if(scoped.length!==expected.length||lines.length!==expected.length)fail('invalid dressing island quote scope');
 for(const p of expected){const matches=scoped.filter(x=>x.id===p.id),line=lines.filter(x=>x.id===p.id);if(matches.length!==1||matches[0].type!==p.type||matches[0].reason!=='DRESSING_ISLAND_SUPPLY_AND_INSTALLATION_UNQUOTED'||line.length!==1||line[0].priceStatus!=='excluded'||line[0].amount!==0)fail('invalid dressing island quote scope');}
}
export function dressingIslandGaps(project,p){
 const r=project.room,b=bounds(p),notch=roomNotchRect(r),g={north:b.z,south:r.d-b.z-b.d,west:b.x,east:r.w-b.x-b.w};
 const others=project.pieces.filter(x=>x.id!==p.id&&(x.y??(x.type==='wall'?1450:0))<p.h).map(bounds).concat(r.columns??[],notch?[notch]:[]);
 for(const o of others){
  if(o.x<b.x+b.w&&b.x<o.x+o.w){if(o.z+o.d<=b.z)g.north=Math.min(g.north,b.z-o.z-o.d);if(o.z>=b.z+b.d)g.south=Math.min(g.south,o.z-b.z-b.d);}
  if(o.z<b.z+b.d&&b.z<o.z+o.d){if(o.x+o.w<=b.x)g.west=Math.min(g.west,b.x-o.x-o.w);if(o.x>=b.x+b.w)g.east=Math.min(g.east,o.x-b.x-b.w);}
 }
 return g;
}
export function validateManualDressingIslandPreservation(original,result){
 const before=original.pieces.filter(manualDressingIsland),after=result.pieces.filter(manualDressingIsland),map=new Map(after.map(p=>[p.id,p]));
 if(before.length!==after.length||before.some(p=>{const q=map.get(p.id);return !q||canonical(p)!==canonical(q);}))fail('manual dressing island must be preserved; edit island manually');
 for(const p of before){const old=dressingIslandGaps(original,p),next=dressingIslandGaps(result,map.get(p.id));if(Object.keys(old).some(k=>next[k]<Math.min(old[k],900)))fail('dressing island would gain or worsen a directional concept access shortfall');}
 const warnings=project=>new Set(project.pieces.filter(manualDressingIsland).flatMap(p=>cabinetOperationClearance(project,p.id,{door:1,drawer:1}).warnings.map(w=>canonical([p.id,w.part,w.code,w.targetId??null]))));
 const existing=warnings(original);for(const w of warnings(result))if(!existing.has(w))fail('dressing island would gain a new modeled operation obstruction');
}
const manualShoeStorage=p=>p.type==='shoe-storage';
export function validateShoeStorageQuote(project,quote){
 const expected=project.pieces.filter(manualShoeStorage),details=quote.excludedItems??[];
 if(!Array.isArray(details)||!Array.isArray(quote.items))fail('invalid shoe storage quote scope');
 const scoped=details.filter(x=>x.type==='shoe-storage'||x.reason==='SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED'),lines=quote.items.filter(x=>x.type==='shoe-storage');
 if(scoped.length!==expected.length||lines.length!==expected.length)fail('invalid shoe storage quote scope');
 for(const p of expected){const matches=scoped.filter(x=>x.id===p.id),line=lines.filter(x=>x.id===p.id);if(matches.length!==1||matches[0].type!==p.type||matches[0].reason!=='SHOE_STORAGE_SUPPLY_AND_INSTALLATION_UNQUOTED'||line.length!==1||line[0].priceStatus!=='excluded'||line[0].amount!==0)fail('invalid shoe storage quote scope');}
}
export function validateManualShoeStoragePreservation(original,result){
 const before=original.pieces.filter(manualShoeStorage),after=result.pieces.filter(manualShoeStorage),map=new Map(after.map(p=>[p.id,p]));
 if(before.length!==after.length||before.some(p=>{const q=map.get(p.id);return !q||canonical(p)!==canonical(q);}))fail('manual shoe storage must be preserved; edit cabinet manually');
 if(!before.length)return;
 const access=project=>new Map(reviewProject(project).clearances.filter(c=>c.code==='SHOE_STORAGE_FRONT_ACCESS').map(c=>[c.pieceId,c.mm]));
 const old=access(original),next=access(result);for(const p of before){if(!old.has(p.id)||!next.has(p.id)||next.get(p.id)<Math.min(old.get(p.id),800))fail('shoe storage would gain or worsen a directional concept access shortfall');}
 const warnings=project=>new Set(project.pieces.filter(manualShoeStorage).flatMap(p=>cabinetOperationClearance(project,p.id,{door:1,drawer:1}).warnings.map(w=>canonical([p.id,w.part,w.code,w.targetId??null]))));
 const existing=warnings(original);for(const w of warnings(result))if(!existing.has(w))fail('shoe storage would gain a new modeled operation obstruction');
}
export function validateCooktopWindowPreservation(original,result){
 const existing=new Map(cooktopWindowAdjacency(original.pieces,original.room).map(x=>[canonical([x.hobId,x.windowId]),x.overlapMm]));
 for(const x of cooktopWindowAdjacency(result.pieces,result.room)){
  const prior=existing.get(canonical([x.hobId,x.windowId]));
  if(prior===undefined||x.overlapMm>prior)fail('cooktop would gain or worsen measured window adjacency; choose separate placement for qualified heat/operation review');
 }
}
const manualBlindCorner=p=>p.type==='blind-corner-base';
export function validateBlindCornerQuote(project,quote){
 const expected=project.pieces.filter(manualBlindCorner),details=quote.excludedItems??[];
 if(!Array.isArray(details)||!Array.isArray(quote.items))fail('invalid blind corner quote scope');
 const scoped=details.filter(x=>x.type==='blind-corner-base'||x.reason==='BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED'),lines=quote.items.filter(x=>x.type==='blind-corner-base');
 if(scoped.length!==expected.length||lines.length!==expected.length)fail('invalid blind corner quote scope');
 for(const p of expected){const matches=scoped.filter(x=>x.id===p.id),line=lines.filter(x=>x.id===p.id);if(matches.length!==1||matches[0].type!==p.type||matches[0].reason!=='BLIND_CORNER_BASE_SUPPLY_AND_INSTALLATION_UNQUOTED'||line.length!==1||line[0].priceStatus!=='excluded'||line[0].amount!==0)fail('invalid blind corner quote scope');}
}
export function validateManualBlindCornerPreservation(original,result){
 const before=original.pieces.filter(manualBlindCorner),after=result.pieces.filter(manualBlindCorner),map=new Map(after.map(p=>[p.id,p]));
 if(before.length!==after.length||before.some(p=>{const q=map.get(p.id);return !q||canonical(p)!==canonical(q);}))fail('manual blind corner must be preserved; edit cabinet manually');
 if(!before.length)return;
 const access=project=>new Map(reviewProject(project).clearances.filter(c=>c.code==='BLIND_CORNER_FRONT_ACCESS').map(c=>[c.pieceId,c.mm]));
 const old=access(original),next=access(result);for(const p of before){if(!old.has(p.id)||!next.has(p.id)||next.get(p.id)<Math.min(old.get(p.id),900))fail('blind corner would gain or worsen an actual access-bay shortfall');}
 const warnings=project=>new Set(project.pieces.filter(manualBlindCorner).flatMap(p=>cabinetOperationClearance(project,p.id,{door:1,drawer:1}).warnings.map(w=>canonical([p.id,w.part,w.code,w.targetId??null]))));
 const existing=warnings(original);for(const w of warnings(result))if(!existing.has(w))fail('blind corner would gain a new modeled operation obstruction');
}
const manualRoomDivider=p=>p.type==='room-divider';
export function validateRoomDividerQuote(project,quote){
 const expected=project.pieces.filter(manualRoomDivider),details=quote.excludedItems??[];
 if(!Array.isArray(details)||!Array.isArray(quote.items))fail('invalid room divider quote scope');
 const scoped=details.filter(x=>x.type==='room-divider'||x.reason==='ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED'),lines=quote.items.filter(x=>x.type==='room-divider');
 if(scoped.length!==expected.length||lines.length!==expected.length)fail('invalid room divider quote scope');
 for(const p of expected){const matches=scoped.filter(x=>x.id===p.id),line=lines.filter(x=>x.id===p.id);if(matches.length!==1||matches[0].type!==p.type||matches[0].reason!=='ROOM_DIVIDER_SUPPLY_AND_INSTALLATION_UNQUOTED'||line.length!==1||line[0].priceStatus!=='excluded'||line[0].amount!==0)fail('invalid room divider quote scope');}
}
export function validateManualRoomDividerPreservation(original,result){
 const before=original.pieces.filter(manualRoomDivider),after=result.pieces.filter(manualRoomDivider),map=new Map(after.map(p=>[p.id,p]));
 if(before.length!==after.length||before.some(p=>!map.has(p.id)||canonical(p)!==canonical(map.get(p.id))))fail('manual room divider must be preserved; edit divider manually');
 if(!before.length)return;
 const access=project=>new Map(reviewProject(project).clearances.filter(c=>['ROOM_DIVIDER_FRONT_ACCESS','ROOM_DIVIDER_REAR_ACCESS'].includes(c.code)).map(c=>[canonical([c.pieceId,c.code]),c.mm]));
 const old=access(original),next=access(result);
 for(const p of before)for(const code of ['ROOM_DIVIDER_FRONT_ACCESS','ROOM_DIVIDER_REAR_ACCESS']){const key=canonical([p.id,code]);if(!old.has(key)||!next.has(key)||next.get(key)<Math.min(old.get(key),900))fail('room divider would gain or worsen an actual face-access shortfall');}
 const ids=new Set(before.map(p=>p.id));
 const warnings=project=>new Set(project.pieces.flatMap(p=>cabinetOperationClearance(project,p.id,{door:1,drawer:1}).warnings.filter(w=>ids.has(w.targetId)).map(w=>canonical([p.id,w.part,w.code,w.targetId]))));
 const existing=warnings(original);for(const w of warnings(result))if(!existing.has(w))fail('room divider would gain a new modeled neighboring operation obstruction');

}
const manualPlatformBed=p=>p.type==='platform-bed';
export function validatePlatformBedQuote(project,quote){
 const expected=project.pieces.filter(manualPlatformBed),details=quote.excludedItems??[];
 if(!Array.isArray(details)||!Array.isArray(quote.items))fail('invalid platform bed quote scope');
 const scoped=details.filter(x=>x.type==='platform-bed'||x.reason==='PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED'),lines=quote.items.filter(x=>x.type==='platform-bed');
 if(scoped.length!==expected.length||lines.length!==expected.length)fail('invalid platform bed quote scope');
 for(const p of expected){const matches=scoped.filter(x=>x.id===p.id),line=lines.filter(x=>x.id===p.id);if(matches.length!==1||matches[0].type!==p.type||matches[0].reason!=='PLATFORM_BED_SUPPLY_AND_INSTALLATION_UNQUOTED'||line.length!==1||line[0].priceStatus!=='excluded'||line[0].amount!==0)fail('invalid platform bed quote scope');}
}
export function validateManualPlatformBedPreservation(original,result){
 const before=original.pieces.filter(manualPlatformBed),after=result.pieces.filter(manualPlatformBed),map=new Map(after.map(p=>[p.id,p]));
 if(before.length!==after.length||before.some(p=>!map.has(p.id)||canonical(p)!==canonical(map.get(p.id))))fail('manual platform bed must be preserved; edit bed manually');
 if(!before.length)return;
 const access=project=>new Map(reviewProject(project).clearances.filter(c=>['BED_SIDE_ACCESS','BED_FOOT_ACCESS'].includes(c.code)&&project.pieces.some(p=>p.id===c.pieceId&&manualPlatformBed(p))).map(c=>[canonical([c.pieceId,c.code,c.direction]),c.mm]));
 const old=access(original),next=access(result);
 for(const p of before){const keys=[...old.keys()].filter(k=>JSON.parse(k)[0]===p.id);if(keys.length!==3||keys.some(k=>!next.has(k)||next.get(k)<Math.min(old.get(k),600)))fail('platform bed would gain or worsen actual side/foot access shortfall');}
 const ids=new Set(before.map(p=>p.id));const warnings=project=>new Set(project.pieces.flatMap(p=>cabinetOperationClearance(project,p.id,{door:1,drawer:1}).warnings.filter(w=>ids.has(w.targetId)).map(w=>canonical([p.id,w.part,w.code,w.targetId]))));
 const existing=warnings(original);for(const w of warnings(result))if(!existing.has(w))fail('platform bed would gain a new modeled neighboring operation obstruction');
}
function validateEdit(e){
  if(!record(e)||!own(e,'op')||!('value' in Object.getOwnPropertyDescriptor(e,'op')))fail('expected an edit');
  switch(e.op){
    case 'add':
      shape(e,['op','piece']);
      shape(e.piece,['id','type','x','z','w','d','h','rotation','finish'],['y','interior','worktop']);
      if(!id(e.piece.id)||!id(e.piece.type))fail('invalid component identifier');
      if(e.piece.type==='wall-cladding')fail('wall cladding is manual only');
      if(e.piece.type==='floating-media')fail('floating-media is manual only');
      if(e.piece.type==='dressing-island')fail('dressing island is manual only');
      if(e.piece.type==='shoe-storage')fail('shoe storage is manual only');
      if(e.piece.type==='platform-bed')fail('platform bed is manual only');
      if(e.piece.type==='room-divider')fail('room divider is manual only');
      if(e.piece.type==='blind-corner-base')fail('blind corner is manual only');
      validateFields(e.piece);
      if(own(e.piece,'interior'))checkInteriorType(e.piece.type,e.piece.interior);
      if(own(e.piece,'worktop')&&!WORKTOP_TYPES.includes(e.piece.type))fail('worktop unsupported for this component');break;
    case 'update':
      shape(e,['op','id','patch']);
      if(!id(e.id))fail('invalid component identifier');
      shape(e.patch,[],PIECE_FIELDS);
      if(!Object.keys(e.patch).length)fail('empty component patch');
      validateFields(e.patch);break;
    case 'remove':
      shape(e,['op','id']);
      if(!id(e.id))fail('invalid component identifier');break;
    case 'room':
      shape(e,['op','patch']);shape(e.patch,[],DIM);
      if(!Object.keys(e.patch).length)fail('empty room patch');
      validateFields(e.patch);break;
    default:fail('unsupported operation');
  }
}
function canonical(v, depth=0){
  if(depth>24)fail('project structure too deep');
  if(v===null||typeof v==='string'||typeof v==='boolean')return JSON.stringify(v);
  if(typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(x=>canonical(x,depth+1)).join(',')+']';
  if(!record(v))fail('non-JSON project value');
  return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k],depth+1)).join(',')+'}';
}
// Exact, collision-free local snapshot binding, not an auth credential. The
// trusted server wrapper attaches it; the model never needs to echo a snapshot.
export function projectRevision(project){
  const revision=canonical(project);
  if(revision.length>64000)fail('project too large for an AI proposal');
  return revision;
}
function checkProject(project){
  const errors=validate(project);
  if(!Array.isArray(errors)||errors.length)fail('project does not pass design validation');
}
// The single wording rule for a visible AI explanation, shared read-only with
// the provider adapter so both always agree.
export function explanationAllowed(value){
  return !(typeof value!=='string'||value.length>500||value.trim().length<8||
    /[\p{N}\p{Sc}\x00-\x1f\x7f]/u.test(value)||
    /\b(?:jod|usd|eur|dinar[s]?|dollar[s]?|euro[s]?|guarantee[d]?|approved|successfully|manufacturing-ready|installed|applied)\b|دينار|دنانير|دولار|يورو|معتمد|تم التنفيذ|جاهز للتصنيع/iu.test(value));
}
function checkExplanation(value){
  if(!explanationAllowed(value))
    fail('explanation must describe design intent only, without prices, measurements or completed/approved claims');
  return value.trim();
}
// Deterministic, measured candidate expansion. IDs are opaque to the model
// and generated independently from the existing project IDs. The browser
// reconstructs the exact same prefix; accepting a marker never relaxes the
// per-edit validation or the original room/revision binding.
export function layoutCandidates(project){
  checkProject(project);
  if(!['kitchen','wardrobe','bedroom','living','dining','office','dressing','entryway','laundry'].includes(project.kind)||project.pieces.length>68||project.pieces.some(lit)||project.pieces.some(roundedTable)||project.pieces.some(rightSectional)||project.pieces.some(manualUpholstery)||project.pieces.some(manualGlazing)||project.pieces.some(manualShelfHeights)||project.pieces.some(manualDrawerOpenings)||project.pieces.some(manualDoorHinge)||project.pieces.some(manualHandleSystem)||project.pieces.some(manualRailPosition)||project.pieces.some(manualShelfThickness)||project.pieces.some(manualPartition)||project.pieces.some(manualBackThickness)||project.pieces.some(manualPlinth)||project.pieces.some(manualCladding)||project.pieces.some(manualFloatingMedia)||project.pieces.some(manualDressingIsland)||project.pieces.some(manualShoeStorage)||project.pieces.some(manualPlatformBed)||project.pieces.some(manualRoomDivider)||project.pieces.some(manualBlindCorner)||(project.room.columns??[]).length>0||(project.room.utilities??[]).length>0||own(project.room,'notch'))return [];
  const result=[];
  // Compute spatial alternatives once; palettes are exact model-supported
  // recolorings of the same measured footprints, not extra layout searches.
  const brief={kind:project.kind,w:project.room.w,d:project.room.d,h:project.room.h,style:'warm',
    ...(own(project.room,'features')?{features:structuredClone(project.room.features)}:{})};
  const options=planOptions(brief).map(option=>({option,storageIntent:['wardrobe','dressing'].includes(project.kind)?'balanced':null}));
  // A room programme is more than a finish palette: for storage-focused
  // requests offer genuinely different, validated fitting configurations.
  // Keep the model context bounded: at most one additional measured layout
  // per storage intent, chosen by the actual number of fitting zones (not an
  // aesthetic score or a hidden model decision).
  if(['wardrobe','dressing'].includes(project.kind)){
    for(const storageIntent of ['hanging-shelves','drawer-rich']){
      const alternatives=planOptions({...brief,storageIntent});
      const ranked=alternatives.map((option,index)=>({option,index,storage:option.review.storage??{}}))
        .sort((a,b)=>{
          const score=x=>storageIntent==='hanging-shelves'?
            (x.storage.longHanging??0)+(x.storage.shortHanging??0)+(x.storage.shelves??0):
            (x.storage.drawers??0);
          return score(b)-score(a)||a.index-b.index;
        });
      if(ranked.length)options.push({option:ranked[0].option,storageIntent});
    }
    // Explicit front programmes have real measured track geometry, not a
    // palette or marketing label. Offer one validated spatial alternative
    // per front preference; model may select it only for a requested front.
    for(const frontPreference of SLIDING_FRONTS){
      const storageIntent='hanging-shelves';
      const alternatives=planOptions({...brief,storageIntent,frontPreference});
      const ranked=alternatives.map((option,index)=>({option,index,storage:option.review.storage??{}}))
        .sort((a,b)=>{
          const score=x=>(x.storage.longHanging??0)+(x.storage.shortHanging??0)+(x.storage.shelves??0);
          return score(b)-score(a)||a.index-b.index;
        });
      if(ranked.length)options.push({option:ranked[0].option,storageIntent,frontPreference});
    }
  }
  const roomRevision=canonical(project.room);
  const palettes={warm:{oak:'oak',walnut:'walnut'},minimal:{oak:'white',walnut:'oak'},luxury:{oak:'walnut',walnut:'charcoal'},'warm-luxury':{oak:'walnut',walnut:'sand'}};
  // Normalize shared geometry only once. Palette variants reference this
  // same immutable internal component array; no per-variant expansion.
  const geometryFor=({option,storageIntent,frontPreference},index)=>{
    if(cooktopWindowAdjacency(option.project.pieces,option.project.room).length)return [];
    if(option.project.pieces.some(manualCladding)||option.project.pieces.some(manualFloatingMedia)||option.project.pieces.some(manualDressingIsland)||option.project.pieces.some(manualShoeStorage)||option.project.pieces.some(manualPlatformBed)||option.project.pieces.some(manualRoomDivider)||option.project.pieces.some(manualBlindCorner)||project.pieces.some(manualPlatformBed)||project.pieces.some(manualRoomDivider)||project.pieces.some(manualBlindCorner)||project.pieces.some(manualShoeStorage)||project.pieces.some(manualPlatformBed)||project.pieces.some(manualRoomDivider)||project.pieces.some(manualBlindCorner)||project.pieces.length+option.project.pieces.length>68||canonical(option.project.room)!==roomRevision)return [];
    try{validateWallMounting(project,option.project,true);}catch{return [];}
    const componentAliases=option.project.pieces.map((piece,i)=>{
      const copy={...piece};
      if(INTERIOR_TYPES.includes(copy.type))copy.interior=interiorFor(copy);
      if(WORKTOP_TYPES.includes(copy.type)){const config=worktopFor(copy);if(config)copy.worktop=config;}
      return {alias:'selected-piece-'+(i+1),piece:copy};
    });
    return [{geometryKey:'geometry-'+(index+1),topology:option.review.topology,label:option.label,storageIntent,frontPreference,
      baseEstimate:option.estimate,clearances:option.review.clearances,componentAliases,...(option.review.measuredWindowAdaptation?{windowAdaptation:{omittedUpperCount:option.review.measuredWindowAdaptation.omittedUpperCount,windowHeatOperationVerified:false}}:{}),
      ...(project.kind==='living'&&option.review.clearances.some(c=>c.component&&c.planningMinimumMm===500)?{premiumLiving:true}:{}),
      ...(project.kind==='office'&&option.review.clearances.some(c=>c.planningMinimumMm===800&&option.project.pieces.some(p=>p.id===c.component&&p.type==='chair'))?{premiumOffice:true}:{}),
      ...(project.kind==='entryway'&&option.review.clearances.some(c=>option.project.pieces.some(p=>p.id===c.component&&(p.type==='bench'&&c.planningMinimumMm===600||p.type==='console'&&c.planningMinimumMm===800)))?{premiumEntryway:true}:{})}];
  };
  const geometries=options.flatMap(geometryFor);
  // An additional genuine light-accent palette evokes the earlier ELKA warm
  // luxury look without inventing materials or another layout. Restrict to
  // the three primary full-room types to bound provider context.
  const paletteStyles=['warm','minimal','luxury',...(['kitchen','living','bedroom'].includes(project.kind)?['warm-luxury']:[])];
  for(const style of paletteStyles)for(const geometry of geometries)
    result.push({id:'layout-'+(result.length+1),style,palette:palettes[style],...geometry});
  // Premium dressing/dining/bedroom/living/office/entryway templates can alter actual spatial/fitting
  // geometry, not just their finish palette. Include at most one canonical
  // luxury option distinct from every warm geometry, without new recolour
  // variants or changing the previous opaque IDs.
  if(['dressing','dining','bedroom','living','office','entryway'].includes(project.kind)){
    const geometrySignature=g=>canonical(g.componentAliases.map(({piece:{id,finish,...piece}})=>canonical(piece)).sort());
    const signatures=new Set(geometries.map(geometrySignature));
    const luxuryOptions=planOptions({...brief,style:'luxury'},{allowBlindCorner:false,allowArchitecturalMedia:false,allowRoomDivider:false,allowPlatformBed:false});
    if(project.kind==='dining'){
      // The formal service/display programme adds purposeful editable
      // storage and seating; prefer it over a second small table variant.
      const programme=o=>Number(o.project.pieces.some(p=>p.type==='sideboard'))+
        Number(o.project.pieces.some(p=>p.type==='display'))+
        Number(o.project.pieces.filter(p=>p.type==='chair').length>=6);
      luxuryOptions.sort((a,b)=>programme(b)-programme(a));
    }else if(project.kind==='bedroom'){
      // A generous master bedroom should offer a coordinated sleep,
      // clothing and grooming programme rather than an isolated bed.
      // All indicators are measured editable components, not a rating.
      const programme=o=>{
        const pieces=o.project.pieces,has=type=>pieces.some(p=>p.type===type);
        return Number(pieces.filter(p=>p.type==='bedside').length>=2)+
          Number(has('wardrobe'))+Number(has('dresser'))+
          Number(has('vanity')&&has('chair'))+Number(has('bench'));
      };
      luxuryOptions.sort((a,b)=>programme(b)-programme(a));
    }else if(project.kind==='living'){
      // Prefer a genuinely coordinated lounge programme, not a count of
      // arbitrary pieces. Alternatives still use exact measured geometry.
      const programme=o=>{
        const pieces=o.project.pieces,has=type=>pieces.some(p=>p.type===type);
        return Number(has('media-wall')||has('tv'))+
          Number(has('sofa')||has('sectional'))+Number(has('lounge-chair'))+
          Number(has('coffee-table'))+Number(pieces.filter(p=>p.type==='display').length>=2)+
          Number(pieces.filter(p=>p.type==='side-table').length>=2);
      };
      luxuryOptions.sort((a,b)=>programme(b)-programme(a));
    }else if(project.kind==='office'){
      // Prefer a focused executive work programme with real adjacent work
      // support, storage and optional visitor seating, not furniture count.
      const programme=o=>{
        const pieces=o.project.pieces,has=t=>pieces.some(p=>p.type===t);
        return Number(has('desk')&&has('chair'))+
          Number(has('shelving'))+Number(has('display'))+
          Number(has('sideboard')||has('console'))+Number(has('lounge-chair'));
      };
      luxuryOptions.sort((a,b)=>programme(b)-programme(a));
    }else if(project.kind==='entryway'){
      // Prefer real arrival, seating and useful storage zones over simply
      // filling a foyer with furniture. Preserve compact simpler options.
      const programme=o=>{
        const pieces=o.project.pieces,has=t=>pieces.some(p=>p.type===t);
        return Number(has('console'))+Number(has('bench'))+
          Number(has('display'))+Number(has('dresser')||has('sideboard'))+
          Number(has('wardrobe')||has('shelving')||has('tall'));
      };
      luxuryOptions.sort((a,b)=>programme(b)-programme(a));
    }
    for(const option of luxuryOptions){
      if(['bedroom','living','office','entryway'].includes(project.kind)&&option.review.simplerMeasuredAlternative)continue;
      const [geometry]=geometryFor({option,storageIntent:project.kind==='dressing'?'balanced':null},options.length);
      if(!geometry||project.kind==='living'&&!geometry.premiumLiving||project.kind==='office'&&!geometry.premiumOffice||project.kind==='entryway'&&!geometry.premiumEntryway)continue;
      const sharedGeometry=signatures.has(geometrySignature(geometry));
      // Roomy warm office now uses the same proven spatial programme. Keep
      // the exact luxury component finishes and engine price as one explicit
      // palette variant, not an additional spatial design.
      if(sharedGeometry&&project.kind!=='office')continue;
      result.push({id:'layout-'+(result.length+1),style:'luxury',palette:{},canonicalLuxury:true,...geometry,...(sharedGeometry?{sameSpatialProgramme:true}:{})});
      break;
    }
  }
  return result;
}
// Only the selected candidate is expanded. Every new component gets a
// collision-free ID reserved against the entire original project.
function expandLayout(project,selected){
  if(!selected)return null;
  const used=new Set([...project.pieces.map(p=>p.id),...(project.room.features??[]).map(f=>f.id),...(project.room.columns??[]).map(c=>c.id),...(project.room.utilities??[]).map(u=>u.id)]);let n=1;
  const componentAliases=selected.componentAliases.map(({alias,piece})=>{
    while(used.has('proposal-piece-'+n))n++;
    const id='proposal-piece-'+n++;used.add(id);
    return {alias,id,piece:{...structuredClone(piece),id,finish:selected.palette[piece.finish]??piece.finish}};
  });
  const edits=[...project.pieces.map(p=>({op:'remove',id:p.id})),...componentAliases.map(a=>({op:'add',piece:a.piece}))];
  return {id:selected.id,storageIntent:selected.storageIntent,frontPreference:selected.frontPreference,canonicalLuxury:selected.canonicalLuxury===true,premiumLiving:selected.premiumLiving===true,premiumOffice:selected.premiumOffice===true,premiumEntryway:selected.premiumEntryway===true,
    pairedChairCount:selected.premiumOffice?new Set(selected.clearances.filter(c=>c.planningMinimumMm===800&&selected.componentAliases.some(a=>a.piece.id===c.component&&a.piece.type==='chair')).map(c=>c.component)).size:0,edits,componentAliases};
}
// Compare actual access and illustrative door/drawer operation, never camera
// or rendering state. Concept thresholds are advisory, not certification.
// Existing manual shortfalls can be preserved or improved, never worsened.
// A fresh measured macro must retain a clean footprint after refinements.
function roomAccessIssues(project,wardrobeMinimum=REVIEW_THRESHOLDS.wardrobeAccessMm,premium=false,seatingMinimum=REVIEW_THRESHOLDS.seatingAccessMm,officeChairMinimum=REVIEW_THRESHOLDS.officeChairRearMm,precomputed,entryPremium=false){
  const r=precomputed??reviewProject(project),issues=new Map();
  const add=(key,amount)=>issues.set(key,Math.max(issues.get(key)??0,amount));
  for(const c of r.clearances){
    const threshold=c.code==='WARDROBE_FRONT_ACCESS'?wardrobeMinimum:
      c.code==='BED_SIDE_ACCESS'?REVIEW_THRESHOLDS.bedSideMm:
      c.code==='BED_FOOT_ACCESS'?REVIEW_THRESHOLDS.bedFootMm:
      c.code==='SEATING_FRONT_ACCESS'?seatingMinimum:
      c.code==='ENTRY_STORAGE_FRONT_ACCESS'?REVIEW_THRESHOLDS.entryStorageAccessMm:
      c.code==='ENTRY_CONSOLE_FRONT_ACCESS'?(entryPremium?800:REVIEW_THRESHOLDS.entryConsoleAccessMm):
      c.code==='ENTRY_BENCH_FRONT_ACCESS'?(entryPremium?600:REVIEW_THRESHOLDS.entryBenchAccessMm):
      c.code==='OFFICE_DESK_FRONT_ACCESS'?REVIEW_THRESHOLDS.officeDeskAccessMm:
      c.code==='OFFICE_CHAIR_REAR_ACCESS'?officeChairMinimum:
      c.code==='OFFICE_STORAGE_FRONT_ACCESS'?(project.pieces.find(p=>p.id===c.pieceId)?.type==='console'?REVIEW_THRESHOLDS.officeConsoleAccessMm:REVIEW_THRESHOLDS.officeStorageAccessMm):
      c.code==='STORAGE_FRONT_ACCESS'?(project.pieces.find(p=>p.id===c.pieceId)?.type==='console'?REVIEW_THRESHOLDS.livingConsoleAccessMm:REVIEW_THRESHOLDS.livingStorageAccessMm):0;
    if(c.mm<threshold)add([c.code,c.pieceId,c.direction].join('|'),threshold-c.mm);
  }
  for(const c of r.checks){
    if(c.severity==='error')fail('room access review failed');
    if(c.severity!=='warning')continue;
    if(c.code==='CEILING_GAP')add([c.code,c.pieceId].join('|'),Math.max(1,c.thresholdMm-c.valueMm));
    if(['OFFICE_DESK_ERGONOMICS','OFFICE_CHAIR_ERGONOMICS'].includes(c.code))
      add([c.code,c.pieceId,c.direction].join('|'),Math.abs(c.thresholdMm-c.valueMm));
    if(['POSSIBLE_ROOM_SWEEP','POSSIBLE_NEIGHBOR_SWEEP','POSSIBLE_OPENING_SWEEP'].includes(c.code)){
      // Treat every implicated leaf/runner separately, not merely count
      // grouped obstructions; do not silently transfer risks to another leaf.
      for(const part of c.parts??['unknown'])add([c.code,c.pieceId,c.nearestId??'wall',part].join('|'),1);
    }
  }
  // Premium bedrooms also advertise a measured 600 mm gap in front of
  // bedside/dresser/bench units and behind the vanity chair. Recompute the
  // same floor-envelope distances after refinements, with actual rotations.
  if(premium&&project.kind==='bedroom'){
    const floors=project.pieces.filter(p=>(p.y??0)===0&&p.type!=='wall');
    const front={0:'south',90:'east',180:'north',270:'west'},back={0:'north',90:'west',180:'south',270:'east'};
    for(const p of floors.filter(p=>['bedside','dresser','bench','chair'].includes(p.type))){
      const b=bounds(p),room=project.room,dir=(p.type==='chair'?back:front)[p.rotation];
      let mm={north:b.z,south:room.d-b.z-b.d,west:b.x,east:room.w-b.x-b.w}[dir];
      for(const o of floors.filter(x=>x.id!==p.id).map(bounds)){
        if(o.x<b.x+b.w&&b.x<o.x+o.w){
          if(dir==='north'&&o.z+o.d<=b.z)mm=Math.min(mm,b.z-o.z-o.d);
          if(dir==='south'&&o.z>=b.z+b.d)mm=Math.min(mm,o.z-b.z-b.d);
        }
        if(o.z<b.z+b.d&&b.z<o.z+o.d){
          if(dir==='west'&&o.x+o.w<=b.x)mm=Math.min(mm,b.x-o.x-o.w);
          if(dir==='east'&&o.x>=b.x+b.w)mm=Math.min(mm,o.x-b.x-b.w);
        }
      }
      if(mm<600)add(['PREMIUM_FURNITURE_ACCESS',p.id,dir].join('|'),600-mm);
    }
  }
  return issues;
}
function validateBedroomAccess(original,candidate,selected){
  if(candidate.kind!=='bedroom')return;
  // No extra geometry review for finish-only changes anywhere, including
  // old manual imperfections. Lighting and material settings unrelated to
  // access remain covered by the model and existing quote safeguards.
  const accessRevision=p=>canonical({room:p.room,pieces:p.pieces.map(({finish,...piece})=>piece)});
  if(!selected&&accessRevision(original)===accessRevision(candidate))return;
  // A later turn has no persisted premium marker, so preserve the higher
  // 900 mm concept target by comparing measured shortfalls on both original
  // and candidate. An ordinary legacy 800–899 mm access state remains valid
  // if unchanged or improved; its ordinary initial-layout threshold is 800.
  const minimum=!selected||selected.canonicalLuxury?900:REVIEW_THRESHOLDS.wardrobeAccessMm;
  const baseline=selected?new Map():roomAccessIssues(original,minimum);
  for(const [key,amount] of roomAccessIssues(candidate,minimum,selected?.canonicalLuxury===true))
    if(amount>(baseline.get(key)??0))fail('bedroom concept access would be obstructed or worsened; preserve measured clearances and operation');
}
function validateLivingAccess(original,candidate,selected){
  if(candidate.kind!=='living')return;
  const geometry=p=>canonical({room:p.room,pieces:p.pieces.map(({finish,...piece})=>piece)});
  if(!selected&&geometry(original)===geometry(candidate))return;
  // Premium living previews use a stricter 500 mm seating target.
  // Preserve this target comparatively on subsequent edits, even when
  // the original was a compact manually authored project.
  const premium=!selected||selected.premiumLiving;
  const minimum=premium?500:REVIEW_THRESHOLDS.seatingAccessMm;
  const baseline=selected?new Map():roomAccessIssues(original,REVIEW_THRESHOLDS.wardrobeAccessMm,premium,minimum);
  for(const [key,amount] of roomAccessIssues(candidate,REVIEW_THRESHOLDS.wardrobeAccessMm,premium,minimum))
    if(amount>(baseline.get(key)??0))fail('living room concept access would be obstructed or worsened; preserve measured clearances and operation');
}
function validateOfficeAccess(original,candidate,selected){
  if(candidate.kind!=='office')return;
  const geometry=p=>canonical({room:p.room,pieces:p.pieces.map(({finish,...piece})=>piece)});
  if(!selected&&geometry(original)===geometry(candidate))return;
  // Fresh compact programmes use 600 mm rear access; premium programmes
  // advertise 800. Later revisions compare both actual projects against
  // 800, allowing unchanged or improving legacy shortfalls.
  const chairMinimum=!selected||selected.premiumOffice?800:REVIEW_THRESHOLDS.officeChairRearMm;
  const baseline=selected?new Map():roomAccessIssues(original,REVIEW_THRESHOLDS.wardrobeAccessMm,false,REVIEW_THRESHOLDS.seatingAccessMm,chairMinimum);
  const actual=reviewProject(candidate);
  for(const [key,amount] of roomAccessIssues(candidate,REVIEW_THRESHOLDS.wardrobeAccessMm,false,REVIEW_THRESHOLDS.seatingAccessMm,chairMinimum,actual))
    if(amount>(baseline.get(key)??0))fail('office concept access would be obstructed or worsened; preserve measured workstations, clearances and operation');
  if(selected?.premiumOffice&&actual.clearances.filter(c=>c.code==='OFFICE_CHAIR_REAR_ACCESS').length<selected.pairedChairCount)
    fail('office premium workstation must preserve paired desk-facing chairs');
}
function validateEntrywayAccess(original,candidate,selected){
  if(candidate.kind!=='entryway')return;
  const geometry=p=>canonical({room:p.room,pieces:p.pieces.map(({finish,...piece})=>piece)});
  if(!selected&&geometry(original)===geometry(candidate))return;
  // Compact fresh programmes use 400/600 bench/console thresholds. The
  // premium proposal advertises 600/800; future geometric changes compare
  // both prior and new actual results against those higher concept targets.
  const entryPremium=!selected||selected.premiumEntryway;
  const access=p=>roomAccessIssues(p,REVIEW_THRESHOLDS.wardrobeAccessMm,false,REVIEW_THRESHOLDS.seatingAccessMm,REVIEW_THRESHOLDS.officeChairRearMm,undefined,entryPremium);
  const baseline=selected?new Map():access(original);
  for(const [key,amount] of access(candidate))
    if(amount>(baseline.get(key)??0))fail('entryway concept access would be obstructed or worsened; preserve measured arrival, storage and operation');
}
// Compare actual laundry concept access independently of the supplier
// envelope caveat. Existing shortfalls may remain or improve on ordinary edits.
function validateLaundryAccess(original,candidate,selected){
  if(candidate.kind!=='laundry')return;
  const geometry=p=>canonical({room:p.room,pieces:p.pieces.map(({finish,...piece})=>piece)});
  if(!selected&&geometry(original)===geometry(candidate))return;
  const issues=p=>new Map(reviewProject(p).clearances.filter(c=>c.code==='LAUNDRY_FRONT_ACCESS'&&c.mm<900).map(c=>[canonical([c.pieceId,c.direction]),900-c.mm]));
  const baseline=selected?new Map():issues(original);
  for(const [key,amount] of issues(candidate))if(amount>(baseline.get(key)??0))fail('laundry concept front access would be obstructed or worsened; preserve measured working clearance');
}
// Every project kind can contain an editable desk, console or vanity. Review the exact
// canonical concept drawer translation against walls, measured openings
// and actual other furniture, independently of the room-specific AI guard.
function conceptDrawerOperationIssues(project,type){
  const result=new Map();
  for(const piece of project.pieces.filter(p=>p.type===type)){
    const plan=cabinetOperationClearance(project,piece.id,{door:0,drawer:1});
    for(const warning of plan.warnings??[]){
      const key=canonical([piece.id,warning.code,warning.part,warning.targetId??null]);
      const amount=Number.isFinite(warning.obstructedTravelMm)?warning.obstructedTravelMm:1;
      result.set(key,Math.max(result.get(key)??0,amount));
    }
  }
  return result;
}
// Exact measured rear-edge alignment and workspace gap on any elevated
// wall cabinet. A geometric check is never structural/installation approval.
function validateWallMounting(original,candidate,selected){
 if(!candidate.pieces.some(p=>p.type==='wall'))return;
 const rows=p=>new Map(p.pieces.filter(x=>x.type==='wall').map(x=>{const r=wallMountingDimensions(p.room,x,p.pieces);return [x.id,{rear:r.rearWidthMm-r.contactMm,gap:r.nearestRearRun?.gapMm??Infinity,upper:r.nearestBelow?Math.max(0,REVIEW_THRESHOLDS.upperGapMm-r.nearestBelow.gapMm):0}];}));
 const before=selected?new Map():rows(original);
 for(const [id,after] of rows(candidate)){
  const old=before.get(id)??{rear:0,gap:0,upper:0};
  if(after.rear>old.rear||after.rear>0&&after.rear===old.rear&&after.gap>old.gap)fail('wall cabinet rear alignment would be unsupported or worsened; preserve measured wall contact');
  if(after.upper>old.upper)fail('wall cabinet upper workspace gap would be obstructed or worsened');
 }
}
function validateConceptDrawerOperation(original,candidate,selected){
  const types=['desk','console','vanity'].filter(type=>candidate.pieces.some(p=>p.type===type));
  if(!types.length)return;
  const geometry=p=>canonical({room:p.room,pieces:p.pieces.map(({finish,...piece})=>piece)});
  if(!selected&&geometry(original)===geometry(candidate))return;
  // A retained console or vanity must not lose its actual fixed drawer assembly as
  // an AI workaround for an obstruction. An intentionally smaller manual
  // piece remains supported by the domain model and can be edited there.
  for(const before of original.pieces.filter(p=>['console','vanity'].includes(p.type))){
    const after=candidate.pieces.find(p=>p.id===before.id&&p.type===before.type);
    if(after&&cabinetOperationPlan(before).drawers.length>cabinetOperationPlan(after).drawers.length)
      fail(before.type+' drawer concept geometry must be preserved; choose an intentionally smaller '+before.type+' manually first');
  }
  for(const type of types){
    const baseline=selected?new Map():conceptDrawerOperationIssues(original,type);
    for(const [key,amount] of conceptDrawerOperationIssues(candidate,type))
      if(amount>(baseline.get(key)??0)+1e-6)fail(type+' drawer concept travel would be obstructed or worsened; preserve measured operation clearance');
  }
}
/**
 * Accept exactly {version:1,projectId,baseRevision,edits,explanation}.
 * All edits are verified and executed on a detached clone. The original cannot
 * change and no edit is committed if later validation fails. Review is always
 * mandatory, including additions, removals and decreasing prices.
 */
// A coordinated room palette may affect more than twelve cabinets. The
// exception is purely finish-only: unique existing targets and no geometry,
// room, hardware, storage, add/remove or full-layout operations. The ordinary
// validator still resolves every target, validates every finish, preserves
// protected components, recalculates estimates and requires explicit approval.
export const MAX_FINISH_ONLY_EDITS=32;
export function allowsExtendedFinishOnly(edits){
  if(!Array.isArray(edits)||edits.length<=12||edits.length>MAX_FINISH_ONLY_EDITS)return false;
  const seen=new Set();
  try{
    for(const edit of edits){
      shape(edit,['op','id','patch']);shape(edit.patch,['finish']);
      if(edit.op!=='update'||!id(edit.id)||seen.has(edit.id)||typeof edit.patch.finish!=='string')return false;
      seen.add(edit.id);
    }
    return true;
  }catch{return false;}
}
function validateProposalInternal(project, proposal, preparedCandidates){
  checkProject(project);
  shape(proposal,['version','projectId','baseRevision','edits','explanation'],['layout']);
  if(proposal.version!==1||!id(proposal.projectId)||proposal.projectId!==project.id)fail('wrong project or protocol version');
  const baseRevision=projectRevision(project);
  if(typeof proposal.baseRevision!=='string'||proposal.baseRevision!==baseRevision)fail('stale project');
  if(!Array.isArray(proposal.edits)||proposal.edits.length<1||(own(proposal,'layout')?proposal.edits.length>80:proposal.edits.length>12&&!allowsExtendedFinishOnly(proposal.edits))||
    Reflect.ownKeys(proposal.edits).length!==proposal.edits.length+1||
    Array.from({length:proposal.edits.length},(_,i)=>i).some(i=>!own(proposal.edits,i)||!('value' in Object.getOwnPropertyDescriptor(proposal.edits,i))))fail('invalid edit count');
  let selected=null;
  if(own(proposal,'layout')){
    shape(proposal.layout,['candidate','prefixCount']);
    selected=expandLayout(project,(preparedCandidates??layoutCandidates(project)).find(c=>c.id===proposal.layout.candidate));
    if(!selected||proposal.layout.prefixCount!==selected.edits.length||proposal.edits.length<selected.edits.length||
      proposal.edits.length-selected.edits.length>12||canonical(proposal.edits.slice(0,selected.edits.length))!==canonical(selected.edits)||
      proposal.edits.slice(selected.edits.length).some(e=>!['add','update'].includes(e?.op)))fail('invalid measured layout expansion');
  }
  const explanation=checkExplanation(proposal.explanation);
  if(project.pieces.some(customHandleSystem)&&/\b(?:verified|certified|functional|working|factory[- ]ready|supplier[- ]approved) (?:push[- ]to[- ]open|mechanism|hardware)|\b(?:push[- ]to[- ]open|mechanism|hardware) (?:works|verified|tested|certified|approved)\b|آلية مؤكدة|آلية معتمدة|آلية تعمل|إكسسوارات معتمدة/iu.test(explanation))fail('handleless appearance only; no verified mechanical hardware claim');
  if(project.room.notch&&/\b(?:verified (?:route|pathway|circulation)|certified (?:access|accessible|pathway)|code[- ]compliant|guaranteed clearance|fully accessible)\b|مسار معتمد|مسار مؤكد|مطابق للكود|خلوص مضمون/iu.test(explanation))fail('measured corner footprint is a concept envelope, not a certified path');
  if(project.room.utilities?.length&&/\b(?:connected|verified|certified|service[- ]ready|installation[- ]ready|active supply|adequate capacity|available supply|routing completed|safe connection[s]?)\b|تم توصيل|متصل بالخدمة|تم التحقق|معتمد|جاهز للتركيب|توريد متاح|سعة كافية/iu.test(explanation))
    fail('measured utilities are wall markers only; no verified service, connection or routing claims');
  // Validate *all* edit shapes before invoking the domain engine even once.
  proposal.edits.forEach(validateEdit);
  let candidate=structuredClone(project);
  let start=0;
  if(selected){
    // A layout prefix consists only of all old removals then exact,
    // server-generated additions. Since no retained object can collide and
    // every subset of the final validated layout is valid, reconstruct the
    // exact full candidate once. Never batch arbitrary model refinements.
    candidate.pieces=selected.edits.filter(e=>e.op==='add').map(e=>structuredClone(e.piece));
    checkProject(candidate);
    start=selected.edits.length;
  }
  // A front conversion must not silently discard existing drawer fittings.
  // Record earlier drawer-bearing snapshots too, so splitting removal and
  // sliding conversion into two edits in one proposal cannot bypass review.
  const protectedDrawers=new Map(candidate.pieces.map(p=>[p.id,interiorFor(p)?.drawers??0]));
  for(const edit of proposal.edits.slice(start)){
    if(['remove','update'].includes(edit.op)&&candidate.pieces.some(p=>p.id===edit.id&&manualPlatformBed(p)))fail('platform bed is manual only');
    if(['remove','update'].includes(edit.op)&&candidate.pieces.some(p=>p.id===edit.id&&manualRoomDivider(p)))fail('room divider is manual only');
    if(['remove','update'].includes(edit.op)&&candidate.pieces.some(p=>p.id===edit.id&&manualBlindCorner(p)))fail('blind corner is manual only');
    if(['remove','update'].includes(edit.op)&&candidate.pieces.some(p=>p.id===edit.id&&manualShoeStorage(p)))fail('shoe storage is manual only');
    if(['remove','update'].includes(edit.op)&&candidate.pieces.some(p=>p.id===edit.id&&manualDressingIsland(p)))fail('dressing island is manual only');
    if(['remove','update'].includes(edit.op)&&candidate.pieces.some(p=>p.id===edit.id&&manualFloatingMedia(p)))fail('floating-media is manual only');
    if(['remove','update'].includes(edit.op)&&candidate.pieces.some(p=>p.id===edit.id&&manualCladding(p)))fail('wall cladding is manual only');
    if(edit.op==='update'&&own(edit.patch,'interior')){
      checkInteriorType(candidate.pieces.find(p=>p.id===edit.id)?.type,edit.patch.interior);
      if(sliding(edit.patch.interior.front)&&(protectedDrawers.get(edit.id)??0)>0)
        fail('sliding front cannot discard existing drawers in this proposal; review a separate drawer change first');
    }
    if(edit.op==='update'&&own(edit.patch,'worktop')&&!WORKTOP_TYPES.includes(candidate.pieces.find(p=>p.id===edit.id)?.type))fail('worktop unsupported for this component');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&lit(p)))fail('manual lighting must be preserved; remove it manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&roundedTable(p)))fail('manual table profile must be preserved; reset rounded profile manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&rightSectional(p)))fail('manual sectional hand must be preserved; reset right-hand configuration manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualUpholstery(p)))fail('manual upholstery profile must be preserved; reset non-standard upholstery manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualPlinth(p)))fail('manual plinth height must be preserved; reset plinth manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualBackThickness(p)))fail('manual back board thickness must be preserved; reset back board manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualPartition(p)))fail('manual partition position must be preserved; reset partition manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualShelfThickness(p)))fail('manual shelf thickness must be preserved; reset shelf thickness manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualRailPosition(p)))fail('manual rail position must be preserved; reset rail height manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualHandleSystem(p)))fail('manual handle system must be preserved; reset hardware appearance manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualDoorHinge(p)))fail('manual door hinge side must be preserved; reset hinge manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualDrawerOpenings(p)))fail('manual drawer openings must be preserved; reset drawer openings manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualShelfHeights(p)))fail('manual shelf elevations must be preserved; reset elevations manually first');
    if(edit.op==='remove'&&candidate.pieces.some(p=>p.id===edit.id&&manualGlazing(p)))fail('manual glazing profile must be preserved; reset non-standard glazing manually first');
    if(edit.op==='update'&&own(edit.patch,'interior')&&candidate.pieces.some(p=>p.id===edit.id&&own(p,'glazingProfile'))&&edit.patch.interior.front!=='glass')fail('manual glazing profile requires a glass front; reset the profile manually first');
    candidate=applyEdit(candidate,structuredClone(edit));
    checkProject(candidate);
    if(edit.op==='add'||edit.op==='update'){
      const targetId=edit.op==='add'?edit.piece.id:edit.id;
      const drawers=interiorFor(candidate.pieces.find(p=>p.id===targetId))?.drawers??0;
      protectedDrawers.set(targetId,Math.max(protectedDrawers.get(targetId)??0,drawers));
    }
    if(candidate.id!==project.id)fail('project identity changed');
    const interior=edit.op==='add'?edit.piece.interior:edit.op==='update'?edit.patch.interior:undefined;
    if(interior!==undefined&&canonical(interiorFor(candidate.pieces.find(p=>p.id===(edit.op==='add'?edit.piece.id:edit.id))))!==canonical(interior))
      fail('the resulting interior differs from the exact proposal');
    const worktop=edit.op==='add'?edit.piece.worktop:edit.op==='update'?edit.patch.worktop:undefined;
    if(worktop!==undefined&&canonical(worktopFor(candidate.pieces.find(p=>p.id===(edit.op==='add'?edit.piece.id:edit.id))))!==canonical(worktop))
      fail('the resulting worktop differs from the exact proposal');
    if(canonical(candidate.room.features??[])!==canonical(project.room.features??[]))fail('measured room openings changed');
    if(own(candidate.room,'columns')!==own(project.room,'columns')||canonical(candidate.room.columns??[])!==canonical(project.room.columns??[]))fail('measured room columns changed');
  if(own(candidate.room,'utilities')!==own(project.room,'utilities')||canonical(candidate.room.utilities??[])!==canonical(project.room.utilities??[]))fail('measured room utilities changed');
  if(own(candidate.room,'notch')!==own(project.room,'notch')||canonical(candidate.room.notch??null)!==canonical(project.room.notch??null))fail('measured room notch changed');
  }
  // A selected fitting-specific macro is a real design choice, not merely
  // a marketing label. Refinements cannot silently violate its advertised
  // hanging/shelf/no-drawer programme or remove every drawer from drawer-rich.
  if(selected?.storageIntent==='hanging-shelves'||selected?.storageIntent==='drawer-rich'){
    const interiors=candidate.pieces.map(interiorFor).filter(Boolean);
    const drawers=interiors.reduce((n,i)=>n+i.drawers,0);
    if(selected.storageIntent==='hanging-shelves'&&(drawers!==0||!interiors.some(i=>i.hanging==='long')||!interiors.some(i=>i.shelves>0)))
      fail('refinement violates selected hanging-shelves programme');
    if(selected.storageIntent==='drawer-rich'&&!drawers)fail('refinement violates selected drawer-rich programme');
  }
  if(selected?.frontPreference){
    const wardrobes=candidate.pieces.filter(p=>p.type==='wardrobe');
    if(!wardrobes.length||wardrobes.some(p=>interiorFor(p)?.front!==selected.frontPreference))
      fail('refinement violates selected sliding-front programme');
  }
  if(own(candidate.room,'columns')!==own(project.room,'columns')||canonical(candidate.room.columns??[])!==canonical(project.room.columns??[]))fail('measured room columns changed');
  if(own(candidate.room,'utilities')!==own(project.room,'utilities')||canonical(candidate.room.utilities??[])!==canonical(project.room.utilities??[]))fail('measured room utilities changed');
  if(own(candidate.room,'notch')!==own(project.room,'notch')||canonical(candidate.room.notch??null)!==canonical(project.room.notch??null))fail('measured room notch changed');
  validateManualLightingPreservation(project,candidate);
  validateManualTableProfilePreservation(project,candidate);
  validateManualSectionalHandPreservation(project,candidate);
  validateManualUpholsteryProfilePreservation(project,candidate);
  validateManualGlazingProfilePreservation(project,candidate);
  validateManualShelfHeightsPreservation(project,candidate);
  validateManualDrawerOpeningPreservation(project,candidate);
  validateManualDoorHingePreservation(project,candidate);
  validateManualHandleSystemPreservation(project,candidate);
  validateManualRailPositionPreservation(project,candidate);
  validateManualShelfThicknessPreservation(project,candidate);
  validateManualPartitionPreservation(project,candidate);
  validateManualBackThicknessPreservation(project,candidate);
  validateManualPlinthPreservation(project,candidate);
  validateManualCladdingPreservation(project,candidate);
  validateManualFloatingMediaPreservation(project,candidate);
  validateManualDressingIslandPreservation(project,candidate);
  validateManualShoeStoragePreservation(project,candidate);
  validateManualPlatformBedPreservation(project,candidate);
  validateManualRoomDividerPreservation(project,candidate);
  validateManualBlindCornerPreservation(project,candidate);
  validateCooktopWindowPreservation(project,candidate);
  validateHingeOperation(project,candidate);
  validateWallMounting(project,candidate,selected);
  validateConceptDrawerOperation(project,candidate,selected);
  validateBedroomAccess(project,candidate,selected);
  validateLivingAccess(project,candidate,selected);
  validateOfficeAccess(project,candidate,selected);
  validateEntrywayAccess(project,candidate,selected);
  validateLaundryAccess(project,candidate,selected);
  if(projectRevision(candidate)===baseRevision)fail('proposal contains no design change');
  const calculated=estimate(candidate);
  if(!calculated||!Number.isFinite(calculated.total)||calculated.provisional!==true)fail('invalid provisional estimate');
  validateSlidingQuote(candidate,calculated);
  validateLightingQuote(candidate,calculated);
  validateTableProfileQuote(candidate,calculated);
  validateSectionalHandQuote(candidate,calculated);
  validateUpholsteryProfileQuote(candidate,calculated);
  validateGlazingProfileQuote(candidate,calculated);
  validateShelfPositionQuote(candidate,calculated);
  validateDrawerOpeningQuote(candidate,calculated);
  validateDoorHingeQuote(candidate,calculated);
  validateHandleSystemQuote(candidate,calculated);
  validateRailPositionQuote(candidate,calculated);
  validateShelfThicknessQuote(candidate,calculated);
  validatePartitionQuote(candidate,calculated);
  validateBackThicknessQuote(candidate,calculated);
  validatePlinthQuote(candidate,calculated);
  validateCladdingQuote(candidate,calculated);
  validateFloatingMediaQuote(candidate,calculated);
  validateDressingIslandQuote(candidate,calculated);
  validateShoeStorageQuote(candidate,calculated);
  validatePlatformBedQuote(candidate,calculated);
  validateRoomDividerQuote(candidate,calculated);
  validateBlindCornerQuote(candidate,calculated);
  validateLaundryQuote(candidate,calculated);
  // Design-only copy cannot assert price or savings where optional lighting,
  // sliding hardware, illustrative bedding or screen supply are outside
  // the provisional furniture subtotal.
  if((calculated.unquotedFronts?.length||calculated.unquotedLighting?.length||calculated.unquotedTableProfiles?.length||calculated.unquotedSectionalHands?.length||calculated.unquotedUpholsteryProfiles?.length||calculated.unquotedGlazingProfiles?.length||calculated.unquotedShelfPositions?.length||calculated.unquotedDoorHinges?.length||calculated.unquotedHandleSystems?.length||calculated.unquotedRailPositions?.length||calculated.unquotedShelfThicknesses?.length||calculated.unquotedDrawerOpeningHeights?.length||calculated.unquotedPartitions?.length||calculated.unquotedBackThicknesses?.length||calculated.unquotedPlinths?.length||candidate.pieces.some(manualCladding)||candidate.pieces.some(manualFloatingMedia)||candidate.pieces.some(manualDressingIsland)||candidate.pieces.some(manualShoeStorage)||candidate.pieces.some(manualPlatformBed)||candidate.pieces.some(manualRoomDivider)||candidate.pieces.some(manualBlindCorner)||candidate.pieces.some(p=>['bed','tv','media-wall','washer-space','dryer-space'].includes(p.type)))&&/\b(?:budget|price[s]?|cost[s]?|affordable|saving[s]?|economical|cheaper|discount[s]?|quotation|quote[s]?)\b|\b(?:fits?|meets?|within) (?:your|the) target\b|\b(?:all included|fully quoted|complete total|full scope is covered|no additional charge|no extra charge)\b|ميزاني|تكلف|سعر|أسعار|توفير|اقتصادي|أوفر|أرخص|ضمن الهدف|السعر شامل|كل شيء مشمول|دون رسوم إضافية/iu.test(explanation))
    fail(candidate.pieces.some(manualPlatformBed)?'unquoted platform bed supply and installation require design-only explanation without price or budget claims':candidate.pieces.some(manualRoomDivider)?'unquoted room divider supply and installation require design-only explanation without price or budget claims':candidate.pieces.some(manualBlindCorner)?'unquoted blind corner supply and installation require design-only explanation without price or budget claims':candidate.pieces.some(manualShoeStorage)?'unquoted shoe storage supply and installation require design-only explanation without price or budget claims':candidate.pieces.some(manualDressingIsland)?'unquoted dressing island supply and installation require design-only explanation without price or budget claims':candidate.pieces.some(manualFloatingMedia)?'unquoted floating-media supply and installation require design-only explanation without price or budget claims':candidate.pieces.some(manualCladding)?'unquoted cladding supply and installation require design-only explanation without price or budget claims':calculated.unquotedPlinths?.length?'unquoted recessed plinth requires design-only explanation without price or budget claims':calculated.unquotedBackThicknesses?.length?'unquoted back board requires design-only explanation without price or budget claims':calculated.unquotedPartitions?.length?'unquoted partition requires design-only explanation without price or budget claims':calculated.unquotedDrawerOpeningHeights?.length?'unquoted drawer openings require design-only explanation without price or budget claims':calculated.unquotedFronts?.length?'unquoted sliding fronts require design-only explanation without price or budget claims':calculated.unquotedLighting?.length?'unquoted lighting requires design-only explanation without price or budget claims':calculated.unquotedTableProfiles?.length?'unquoted table profile requires design-only explanation without price or budget claims':calculated.unquotedSectionalHands?.length?'unquoted sectional hand requires design-only explanation without price or budget claims':calculated.unquotedUpholsteryProfiles?.length?'unquoted upholstery profile requires design-only explanation without price or budget claims':calculated.unquotedGlazingProfiles?.length?'unquoted glazing profile requires design-only explanation without price or budget claims':calculated.unquotedShelfPositions?.length?'unquoted shelf positions require design-only explanation without price or budget claims':calculated.unquotedShelfThicknesses?.length?'unquoted shelf thickness requires design-only explanation without price or budget claims':calculated.unquotedRailPositions?.length?'unquoted rail support requires design-only explanation without price or budget claims':calculated.unquotedHandleSystems?.length?'unquoted push-to-open hardware requires design-only explanation without price or budget claims':calculated.unquotedDoorHinges?.length?'unquoted door hinge hardware requires design-only explanation without price or budget claims':candidate.pieces.some(p=>['washer-space','dryer-space'].includes(p.type))?'unquoted laundry appliance supplies and services require design-only explanation without price or budget claims':'illustrative bedding or excluded screens require design-only explanation without price or budget claims');
  return {project:candidate,projectId:project.id,baseRevision,explanation,
    editCount:proposal.edits.length,requiresApproval:true,estimate:calculated,...(own(proposal,'layout')?{layout:structuredClone(proposal.layout)}:{})};
}
export function validateProposal(project,proposal){return validateProposalInternal(project,proposal);}

// Trusted server contract factory, not an arbitrary caller-supplied cache.
// Capture candidates privately for the exact revision; only detached context
// records leave this closure. The ordinary browser validator recomputes them.
export function prepareLayoutValidation(project){
  const revision=projectRevision(project),candidates=layoutCandidates(project);
  return {candidates:structuredClone(candidates),select(id){return expandLayout(project,candidates.find(c=>c.id===id));},review(current,proposal){
    if(projectRevision(current)!==revision)fail('stale project');
    return validateProposalInternal(current,proposal,candidates);
  }};
}

// Approval must revalidate the exact reviewed effects against the current
// revision immediately before the UI commits. The reviewed result is not a
// substitute for the authoritative model.
export function approveProposal(project, proposal, reviewed){
  if(reviewed?.requiresApproval!==true||reviewed.baseRevision!==projectRevision(project))fail('review is missing or stale');
  const next=validateProposal(project,proposal);
  if(canonical(next.layout??null)!==canonical(reviewed.layout??null)||next.explanation!==reviewed.explanation||projectRevision(next.project)!==projectRevision(reviewed.project)||canonical(next.estimate)!==canonical(reviewed.estimate))fail('proposal changed after review');
  return next;
}
