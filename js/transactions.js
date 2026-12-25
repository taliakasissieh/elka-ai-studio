// Only deterministic ELKA operations can touch the draft. The live model stays
// accessible while the provider is thinking. A manual revision wins any race.
// V13: a refused or malformed tool call is rolled back on its own and its reason goes back to the model,
// so the AI can explain the problem; nothing reaches the live design until commit() passes every check.
// Destructive changes and large price increases wait for the customer's confirmation inside the app.
(function(E){
  'use strict';
  const S=E.S, W=E.W12;
  const check=(ok,why)=>{if(!ok) throw Object.assign(Error(why||'Invalid proposal'),{code:'invalid_proposal'})};
  const fields={
    moveItem:'id dy',setItemY:'id y',setGap:'id gap dir',spaceShelves:'sec gap',
    addItem:'sec k n? use? y?',removeItem:'id',duplicateItem:'id',setRailUse:'id use',
    makeLong:'sec? id? use?',addDrawers:'sec? id? n',setDrawers:'id n? h?',
    moveSection:'sec dir',setSectionW:'sec w',addSection:'kind?',removeSection:'sec',
    duplicateSection:'sec',presetSection:'sec kind',setSize:'W? H? D?',set:'doors? handle? light? mirror?'
  };
  const enums={
    use:'shirts jackets trousers shortDresses coats longDresses abayas child',
    k:'shelf rail drawers shoe trouser bag',kind:'long double short shelves shoes bags',
    doors:'hinged sliding glass open'
  };
  function validateOps(ops,w){
    check(w && Array.isArray(ops) && ops.length && ops.length<=24,'ops must be a non-empty JSON array (at most 24)');
    for(const a of ops){
      check(a && typeof a.op==='string' && Object.hasOwn(fields,a.op),'unknown operation '+String(a&&a.op).slice(0,30));
      const keys=fields[a.op].split(' ');
      for(const key of keys) check(key.endsWith('?')||Object.hasOwn(a,key),a.op+' needs '+key);
      for(const [k,v] of Object.entries(a)){
        if(k==='op') continue;
        check(keys.includes(k)||keys.includes(k+'?'),a.op+' does not take '+k);
        if(k==='sec'||k==='id'){
          const f=typeof v==='string' && W.find(w,v);
          check(f && (k==='sec' ? f.sec.id===v : f.item?.id===v),'unknown component id '+String(v).slice(0,40));
        }else if(Object.hasOwn(enums,k)) check(enums[k].split(' ').includes(v),'invalid '+k);
        else if(k==='handle') check(typeof v==='string'&&E.HANDLES.some(h=>h.id===v),'invalid handle');
        else if(k==='dir') check((a.op==='moveSection'?[-1,1]:['above','below']).includes(v),'invalid dir');
        else if(['light','mirror'].includes(k)) check(typeof v==='boolean','invalid '+k);
        else check(Number.isInteger(v)&&Math.abs(v)<=12000&&(k==='dy'||v>=0)&&(k!=='n'||v>=1&&v<=8),'invalid '+k);
      }
      if(['makeLong','addDrawers'].includes(a.op)) check(!!a.id !== !!a.sec,a.op+' needs either id or sec');
      if(a.op==='setDrawers') check(a.n||a.h,'setDrawers needs n or h');
      if(a.op==='setSize') check(a.W||a.H||a.D,'setSize needs W, H or D');
    }
  }
  function validateProfiles(p){
    check(Array.isArray(p)&&p.length&&p.length<=8,'profiles must be a JSON array');
    for(const x of p){
      check(x && ['adult','child'].includes(x.who) && x.items && x.items.constructor===Object,'each profile needs who and items');
      for(const [k,n] of Object.entries(x)) if(!['who','items'].includes(k))
        check('folded shoes bags accessories jewellery seasonal luggage'.split(' ').includes(k)&&Number.isInteger(n)&&n>=0&&n<=500,'invalid '+k);
      for(const [k,n] of Object.entries(x.items)) check(enums.use.split(' ').includes(k)&&Number.isInteger(n)&&n>=0&&n<=500,'invalid item '+k);
    }
  }
  E.validateWardrobeOps=validateOps; E.validateWardrobeProfiles=validateProfiles;
  const keys=['project','fur','furEdit','w12s','undo','redo','sel','k3'];
  const state=()=>Object.fromEntries(keys.map(k=>[k,S[k]]));
  E.aiState=()=>structuredClone(state());
  const version=()=>JSON.stringify([S.aiContextEpoch||0,S.session,S.project,S.fur,S.furEdit]);
  E.aiVersion=version;
  const ids=w=>w?.sections.flatMap(s=>[s.id,...s.items.map(i=>i.id)])||[];
  const total=p=>{try{const q=E.quoteOf(p);return q.empty?0:q.total}catch(e){return 0}};
  const kErr=p=>{try{return [...E.validate(p,0),...(E.Kit12?E.Kit12.analyse(p).issues:[])].filter(v=>v.sev==='err')}catch(e){return []}};
  E.beginProposal=(text)=>{
    const base=version(),draft=structuredClone(state());
    let risky=false,view=null,inspection=null,save=false,undid=null,reviewReasons=[],reviewBudget=null,reviewRequestedFit=false;
    const rejected=[],applied=[];
    const parsed=text?E.Req.absorb(draft.project,text):null;
    if(text){E.Req.lastText=text; E.Req.lastParse=parsed; E.Req.lastTotal=E.total(S.project);}
    const starting=structuredClone(S.project);
    if(parsed?.target&&!starting.budget&&!parsed.budget){
      parsed.budget=parsed.target;draft.project.budget=parsed.target;draft.project.answered.budget=true;
      E.Req.ensure(draft.project).budget={value:parsed.target,source:'customer',at:Date.now()};
    }
    const reviewFields=new Set();
    const prop={
      rejected,applied,
      run(calls,tools){
        check(version()===base,'The design changed while the assistant was working');
        check(Array.isArray(calls)&&calls.length<=12,'Too many tool calls');
        const live=state();
        S.previewingAI=true;
        try{
          Object.assign(S,draft);
          const results=calls.map(c=>{
            const name=c&&c.function&&typeof c.function.name==='string'?c.function.name:'';
            const before=structuredClone(state());
            const refuse=(why,extra)=>{Object.assign(S,before);rejected.push({tool:name.slice(0,40)||'?',why:String(why).slice(0,160)});
              return {role:'tool',tool_name:name||'unknown',content:JSON.stringify(Object.assign({ok:false,rejected:true,error:String(why).slice(0,300),designUnchanged:true},extra||{}))};};
            try{
              const f=c.function,tool=tools.find(t=>t.name===name);
              if(!tool) return refuse('Unknown tool '+name.slice(0,40));
              let a;
              try{a=typeof f.arguments==='string'?JSON.parse(f.arguments||'{}'):f.arguments;}catch(e){return refuse('Arguments were not valid JSON');}
              if(!a||typeof a!=='object'||Array.isArray(a)||!E.AI9.matches(a,tool.inputSchema)) return refuse('Arguments do not match the tool schema');
              if(f.name==='wardrobe_edit') validateOps(JSON.parse(a.ops),S.fur?.w12);
              if(f.name==='wardrobe_plan') validateProfiles(JSON.parse(a.profiles));
              if(['wardrobe_plan','apply_design_option','fit_to_budget','alternative_layout','open_saved_design'].includes(f.name)) risky=true;
              if(f.name==='configure_furniture') {
                const range=E.FCATS[a.category].rng;
                ['widthCm','heightCm','depthCm'].forEach((k,i)=>{if(k in a)check(a[k]>=range[2*i]&&a[k]<=range[2*i+1],k+' is outside the '+a.category+' range '+range[2*i]+'–'+range[2*i+1]+' cm')});
              }
              if(f.name==='set_view'){ view=a.view; applied.push(f.name); return {role:'tool',tool_name:f.name,content:JSON.stringify({pending:view})}; }
              if(f.name==='save_design'){ save=true; applied.push(f.name); return {role:'tool',tool_name:f.name,content:JSON.stringify({ok:true,willSave:'after the change is applied'})}; }
              if(f.name==='inspect_storage'){
                const picks=E.K3D.scene()?.picks||[];
                check(picks.some(b=>b.g && (a.kind==='all'||b.kind===a.kind||a.kind==='door'&&b.kind==='slide')),'Nothing of that kind to open in the 3D view');
                inspection=a;
              }
              if(f.name==='update_requirements'){
                for(const k of ['roomLengthCm','roomWidthCm','ceilingHeightCm']) if(k in a) check(a[k]>=150&&a[k]<=3000,k+' must be between 150 and 3000 cm');
              }
              if(f.name==='kitchen_fix'||f.name==='kitchen_edit') risky ||= f.name==='kitchen_fix';
              const geo=()=>JSON.stringify([S.project.id,S.project.room,S.project.modules]),g0=geo(),e0=kErr(S.project);
              const result=tool.execute(a);
              // a kitchen change that adds a design error is refused on its own, with the reason for the model
              if(result&&!result.error&&result.ok!==false&&geo()!==g0&&S.project.id===JSON.parse(g0)[0]){const e1=kErr(S.project); if(e1.length>e0.length) return refuse('This breaks a design rule: '+e1.slice(0,3).map(v=>{try{return E.vmsg(v)}catch(x){return v.k}}).join('; '));}
              if(!result||result.error||result.ok===false||result.rolledBack||result.refused) return refuse((result&&(result.error||result.refused||(result.problems||[]).join('; ')))||'The change was refused by the design rules',result&&typeof result==='object'?{details:result}:null);
              if(f.name==='undo_last_ai_change') undid=result.undone;
              if(f.name==='fit_to_budget')reviewRequestedFit=true;
              if(['configure_furniture','set_piece_finish','wardrobe_edit'].includes(f.name)&&Object.hasOwn(a,'material'))reviewFields.add('cabMat');
              if(['update_requirements','plan_kitchen_design'].includes(f.name)){
                const map={cabinetMaterial:'cabMat',cabinetColour:'colour',countertopMaterial:'counterMat',handle:'handle',lighting:'lighting'};
                for(const k of Object.keys(map)) if(Object.hasOwn(a,k)) reviewFields.add(map[k]);
              }
              if(f.name==='configure_furniture'){
                S.furEdit=S.fur.id; S.w12s=null;
                if(!S.project.modules.length) S.project.type=S.fur.cat;
                E.W12UI.model();
              }
              if(S.fur?.w12 && /^(wardrobe_edit|wardrobe_plan|configure_furniture|set_piece_finish)$/.test(f.name)){
                const errs=W.errors(S.fur.w12,{ceiling:S.project.room.H*10});
                if(errs.length) return refuse('The furniture would break engineering rules: '+errs.map(v=>v.code).join(', '));
                const i=S.project.furniture.findIndex(x=>x.id===S.furEdit);
                if(i>=0) S.project.furniture[i]=structuredClone(S.fur);
                result.model=S.fur.w12;
              }
              applied.push(f.name);
              return {role:'tool',tool_name:f.name,content:JSON.stringify(result)};
            }catch(e){ return refuse(e&&e.message||'The change could not be applied'); }
          });
          if(rejected.length>8) check(false,'Too many rejected changes');
          Object.assign(draft,state()); return results;
        }finally{Object.assign(S,live);S.previewingAI=false}
      },
      // Evaluate the price of the complete candidate BEFORE it can reach the live model.
      // The optimizer may only touch unlocked choices and never geometry. A proposed
      // substitution or unavoidable budget excess always waits for the reviewer's choice.
      prepareReview(options={}){
        check(version()===base,'The design changed while the assistant was working');
        let p=draft.project;
        const isKitchen=['kitchen','full'].includes(p.type)&&p.modules.length>0;
        const quote=E.quoteOf(p);
        if(quote.empty)return {engine:null,budget:null};
        if(isKitchen){
          const violations=E.Req.check(p,starting,parsed);
          if(violations.length) return {refused:true,problems:violations.map(x=>x.k+' differs from the customer’s stated requirement')};
        }else if(p.budget!==starting.budget&&parsed?.budget!==p.budget){
          return {refused:true,problems:['The customer did not change their budget']};
        }
        const standalone=!p.modules.length&&p.furniture?.length===1;
        if(standalone&&p.req?.materials?.cabMat?.locked&&p.furniture[0].mat!==p.req.materials.cabMat.id)return {refused:true,problems:['Furniture finish differs from the customer’s stated requirement']};
        const target=Number(p.budget)||null,before=total(starting),proposed=quote.total;
        const targetFromRequest=Number(parsed?.target)||null;
        const lowerCost=(parsed?.wantsPriceReduction||parsed?.wantsFit&&!target)&&!parsed?.budget&&!targetFromRequest&&before>1;
        const costTarget=Math.min(target||Infinity,targetFromRequest||Infinity,lowerCost?before-1:Infinity);
        const isCostGoal=lowerCost&&costTarget===before-1&&(!target||costTarget<target);
        let evaluated=null,changes=[];
        if((isKitchen||standalone)&&Number.isFinite(costTarget)&&costTarget>0&&E.Opt?.reviewBudget&&proposed>costTarget&&(prop.changed()||reviewRequestedFit)){
          const explicitFields=[];
          if(/handle|grip|مقبض|مسكة|مقابض/i.test(text||'')&&reviewFields.has('handle'))explicitFields.push('handle');
          if(/light|led|pendant|إضاءة|اضاءة|إنارة|انارة/i.test(text||'')&&reviewFields.has('lighting'))explicitFields.push('lighting');
          if(/colou?r|paint|لون|دهان/i.test(text||'')&&reviewFields.has('colour'))explicitFields.push('colour');
          // A named selection from this turn remains an explicit preference.
          if(parsed?.cab?.locked)explicitFields.push('cabMat');
          if(parsed?.top?.locked)explicitFields.push('counterMat');
          if(standalone){if(reviewFields.has('cabMat'))explicitFields.push('cabMat');if(/handle|grip|مقبض|مسكة|مقابض/i.test(text||''))explicitFields.push('handle');if(/colou?r|paint|لون|دهان/i.test(text||''))explicitFields.push('colour');}
          evaluated=E.Opt.reviewBudget(p,{targetJOD:costTarget,explicitFields});
          if(isKitchen&&evaluated?.candidate&&evaluated.changed&&evaluated.afterJOD<proposed &&
            (parsed?.wantsFit||parsed?.budget||!starting.modules.length)){
            const candidate=evaluated.candidate;
            const geometry=x=>JSON.stringify([x.room,x.modules,x.furniture,x.appliances,x.layout,x.islandOn]);
            if(geometry(candidate)===geometry(p)&&kErr(candidate).length<=kErr(p).length&&
               total(candidate)===evaluated.afterJOD){
              draft.project=candidate;p=candidate;changes=evaluated.changes||[];
              reviewReasons.push('alternative');
            }
          }
        }
        const estimate=total(p),gap=Number.isFinite(costTarget)&&costTarget>0?Math.max(0,estimate-costTarget):0;
        if(Number.isFinite(costTarget)&&costTarget>0 && (prop.changed() || reviewRequestedFit || options.forceApproval) && gap>0 &&
           (!before||estimate>before||parsed?.wantsFit||parsed?.budget)) reviewReasons.push('budget');
        if(options.forceApproval)reviewReasons.push('incomplete_reply');
        const optionsSafe=(evaluated?.alternatives||[]).filter(x=>x.estimateJOD<estimate).map(x=>({estimateJOD:x.estimateJOD,savingsJOD:estimate-x.estimateJOD,changes:x.changes}));
        const relaxed=gap>0&&isKitchen&&E.Opt?.budgetTradeoffs?E.Opt.budgetTradeoffs(p,costTarget):[];
        const alternatives=[...optionsSafe,...relaxed].slice(0,3);
        const locked= evaluated?.locked || Object.keys(p.locks||{}).filter(k=>p.locks[k]);
        reviewBudget=Number.isFinite(costTarget)&&costTarget>0?{targetJOD:costTarget,costGoal:!!isCostGoal,customerBudgetJOD:target,estimateJOD:estimate,gapJOD:gap,beforeJOD:before,proposedJOD:proposed,
          alternatives,minimumJOD:Number.isFinite(evaluated?.afterJOD)&&(evaluated.changed||evaluated.fits||evaluated.conflicts?.[0]?.startsWith('No lower-cost'))?evaluated.afterJOD:null,
          locked,changes,requiresApproval:reviewReasons.length>0}:null;
        const c=draft.fur?.w12&&draft.furEdit===draft.fur.id&&p.furniture.some(f=>f.id===draft.fur.id)?draft.fur:null;
        if(c&&applied.some(name=>['configure_furniture','wardrobe_edit','set_piece_finish'].includes(name))&&parsed?.cab?.locked&&parsed.cab.id!==c.mat)
          return {refused:true,problems:['The furniture finish differs from the customer’s stated requirement']};
        const piece=c?{category:c.cat,sizeCm:[c.w12.W/10,c.w12.H/10,c.w12.D/10],sizeMm:[c.w12.W,c.w12.H,c.w12.D],material:c.mat,
          drawers:c.drawers,pieceGoodsJOD:E.furnitureLines(c).reduce((a,l)=>a+l.amount,0)}:null;
        return {engine:{estimateJOD:estimate,budgetJOD:target,checks:E.validate(p,estimate).filter(v=>v.sev!=='ok').map(v=>E.vmsg(v)).slice(0,12),
          modules:p.modules.length,furniture:piece,quality:E.designQuality?.(p)||null},budget:reviewBudget};
      },
      // What the customer should confirm before this proposal changes the live design.
      reasons(){
        const out=[],p=draft.project,live=S.project;
        if(p.id!==live.id)out.push('layout');
        const roomOrModules=JSON.stringify(p.room)!==JSON.stringify(live.room)||JSON.stringify(p.modules)!==JSON.stringify(live.modules);
        // fewer units of any kind (a regenerated layout gets new ids, so count by type)
        const count=ms=>ms.filter(m=>m.type!=='filler').reduce((o,m)=>(o[m.type]=(o[m.type]||0)+1,o),{});
        if(roomOrModules){const a=count(live.modules),b=count(p.modules); if(Object.keys(a).some(k=>(b[k]||0)<a[k])) out.push('removes');}
        if(p.id===S.project.id&&['kitchen','full'].includes(p.type)&&['kitchen','full'].includes(S.project.type)&&E.kitchenHistorySnapshot(p,true)!==E.kitchenHistorySnapshot(S.project,true)){draft.undo=[...S.undo.slice(-39),E.kitchenHistorySnapshot(S.project,true)];draft.redo=[];}
        const original=S.fur?.w12;
        if(original && draft.fur?.w12){
          const drawers=w=>w.sections.flatMap(s=>s.items).filter(i=>i.k==='drawers').reduce((n,i)=>n+(i.n||1),0);
          if(drawers(draft.fur.w12)<drawers(original)) out.push('drawers');
        }
        const next=ids(draft.fur?.w12),removed=ids(S.fur?.w12).filter(id=>!next.includes(id));
        if(removed.length && S.fur?.id===draft.fur?.id) out.push('storage');
        // A finish the customer required earlier changes only when this request is about finishes.
        const aboutFinish=/(walnut|oak|ash|lacquer|matt|gloss|colou?r|dark|light|wood|finish|front|cabinet|material|خشب|لون|جوز|سنديان|غامق|أغمق|اغمق|فاتح|أفتح|افتح|واجه|خام)/i.test(text||'');
        if(live.cabMat!==p.cabMat&&live.modules.length&&live.locks&&live.locks.cabMat&&!aboutFinish) out.push('finishes');
        // Replacing an existing layout or interior needs a yes; creating a first design does not.
        const furReplaced=S.fur?.w12&&draft.fur?.id===S.fur.id&&JSON.stringify(draft.fur.w12)!==JSON.stringify(S.fur.w12);
        if(risky&&!out.length&&((live.modules.length&&roomOrModules)||furReplaced)) out.push('layout');
        const a=total(live),b=total(p);
        if(a&&b>a&&(b-a>Math.max(250,a*0.1)||(p.budget&&b>p.budget&&a<=p.budget))) out.push('price');
        return {list:[...new Set([...out,...reviewReasons])],before:a,after:b};
      },
      changed(){ return JSON.stringify([draft.project,draft.fur,draft.furEdit])!==JSON.stringify([S.project,S.fur,S.furEdit]); },
      commit(opts){
        const confirmed=!!(opts&&opts.confirmed);
        if(version()!==base) return {stale:true};
        const p=draft.project;
        if(JSON.stringify(p.room)!==JSON.stringify(S.project.room)||JSON.stringify(p.modules)!==JSON.stringify(S.project.modules)){
          // safety net: never more design errors than the live design has (a reopened saved design keeps its own state)
          const bad=kErr(p);
          if(bad.length&&p.id===S.project.id&&bad.length>kErr(S.project).length) return {refused:true,problems:bad.slice(0,3).map(v=>{try{return E.vmsg(v)}catch(e){return v.k}})};

        }
        const original=S.fur?.w12;
        if(original && draft.fur?.w12 && text){
          const drawers=w=>w.sections.flatMap(s=>s.items).filter(i=>i.k==='drawers').reduce((n,i)=>n+(i.n||1),0);
          if(drawers(draft.fur.w12)<drawers(original) && /(keep|preserve|retain|don't remove|do not remove|خلي|احتفظ|حافظ|خلّي)/i.test(text)) return {refused:true,problems:['drawers you asked to keep']};
        }
        if(!prop.changed() && !view && !inspection && !save) return {applied:false,unchanged:true};
        const r=prop.reasons();
        if(r.list.length && !confirmed) return {needsConfirm:true,reasons:r.list,before:r.before,after:r.after};
        const before=E.aiState();
        const did=prop.changed(), switching=S.project.id!==draft.project.id;
        if(did&&!switching)E.furnitureHistoryCommit?.(S,draft);
        Object.assign(S,draft);
        if(switching)E.resetAIProjectContext();
        let undoId=null;
        if(did && !switching && E.AIUndo){ if(undid) E.AIUndo.drop(undid); undoId=E.AIUndo.push(text||'',before); }
        if(E.W12UI.active()) E.W12UI.paint(true);
        if(view) E.AI9.view(view);
        if(inspection) requestAnimationFrame(()=>{
          const {kind,open}=inspection;
          for(const b of E.K3D.scene()?.picks||[]) if(b.g&&(kind==='all'||b.kind===kind||kind==='door'&&b.kind==='slide')) E.K3D.setGroup(b.g,open);
        });
        if(save&&E.saveDesign) try{E.saveDesign()}catch(e){}
        return {applied:did,undoId};
      }
    };
    return prop;
  };
  E.moveModule=({id,x,y,rotation})=>{
    const m=S.project.modules.find(o=>o.id===id);
    if(!m) return {ok:false,error:'Unknown component id '+String(id).slice(0,40)};
    check(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0,'x and y must be positive centimetres');
    Object.assign(m,{x:Math.round(x),y:Math.round(y),rot:rotation??m.rot});
    S.project.manual=true;
    return {ok:true,module:m};
  };
})(window.ELKA);
