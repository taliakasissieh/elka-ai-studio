// Only deterministic ELKA operations can touch the draft. The live model stays
// accessible while the provider is thinking. A manual revision wins any race.
(function(E){
  'use strict';
  const S=E.S, W=E.W12;
  const check=ok=>{if(!ok) throw Error('Invalid proposal')};
  const fields={
    moveItem:'id dy',setItemY:'id y',setGap:'id gap dir',spaceShelves:'sec gap',
    addItem:'sec k n? use? y?',removeItem:'id',duplicateItem:'id',setRailUse:'id use',
    makeLong:'sec? id? use?',addDrawers:'sec? id? n',setDrawers:'id n? h?',
    moveSection:'sec dir',setSectionW:'sec w',addSection:'kind?',removeSection:'sec',
    duplicateSection:'sec',presetSection:'sec kind',setSize:'W? H? D?',set:'doors? light? mirror?'
  };
  const enums={
    use:'shirts jackets trousers shortDresses coats longDresses abayas child',
    k:'shelf rail drawers shoe trouser bag',kind:'long double short shelves shoes bags',
    doors:'hinged sliding glass open'
  };
  function validateOps(ops,w){
    check(w && Array.isArray(ops) && ops.length && ops.length<=24);
    for(const a of ops){
      check(a && typeof a.op==='string' && Object.hasOwn(fields,a.op));
      const keys=fields[a.op].split(' ');
      for(const key of keys) check(key.endsWith('?')||Object.hasOwn(a,key));
      for(const [k,v] of Object.entries(a)){
        if(k==='op') continue;
        check(keys.includes(k)||keys.includes(k+'?'));
        if(k==='sec'||k==='id'){
          const f=typeof v==='string' && W.find(w,v);
          check(f && (k==='sec' ? f.sec.id===v : f.item?.id===v));
        }else if(Object.hasOwn(enums,k)) check(enums[k].split(' ').includes(v));
        else if(k==='dir') check((a.op==='moveSection'?[-1,1]:['above','below']).includes(v));
        else if(['light','mirror'].includes(k)) check(typeof v==='boolean');
        else check(Number.isInteger(v)&&Math.abs(v)<=12000&&(k==='dy'||v>=0)&&(k!=='n'||v>=1&&v<=8));
      }
      if(['makeLong','addDrawers'].includes(a.op)) check(!!a.id !== !!a.sec);
      if(a.op==='setDrawers') check(a.n||a.h);
      if(a.op==='setSize') check(a.W||a.H||a.D);
    }
  }
  function validateProfiles(p){
    check(Array.isArray(p)&&p.length&&p.length<=8);
    for(const x of p){
      check(x && ['adult','child'].includes(x.who) && x.items && x.items.constructor===Object);
      for(const [k,n] of Object.entries(x)) if(!['who','items'].includes(k))
        check('folded shoes bags accessories jewellery seasonal'.split(' ').includes(k)&&Number.isInteger(n)&&n>=0&&n<=500);
      for(const [k,n] of Object.entries(x.items)) check(enums.use.split(' ').includes(k)&&Number.isInteger(n)&&n>=0&&n<=500);
    }
  }
  const keys=['project','fur','furEdit','w12s','undo','redo','sel','k3'];
  const state=()=>Object.fromEntries(keys.map(k=>[k,S[k]]));
  const version=()=>JSON.stringify([S.session,S.project,S.fur,S.furEdit,S.route]);
  const ids=w=>w?.sections.flatMap(s=>[s.id,...s.items.map(i=>i.id)])||[];
  E.beginProposal=(text)=>{
    const base=version(),draft=structuredClone(state());
    let risky=false,view=null,inspection=null;
    if(text){E.Req.lastText=text; E.Req.lastParse=E.Req.absorb(draft.project,text); E.Req.lastTotal=E.total(S.project);}
    return {
      run(calls,tools){
        check(version()===base && Array.isArray(calls)&&calls.length<=12);
        const live=state();
        S.previewingAI=true;
        try{
          Object.assign(S,draft);
          const results=calls.map(c=>{
            const f=c.function,tool=tools.find(t=>t.name===f.name);
            const a=typeof f.arguments==='string'?JSON.parse(f.arguments):f.arguments;
            check(tool&&a&&E.AI9.matches(a,tool.inputSchema));
            if(f.name==='wardrobe_edit') validateOps(JSON.parse(a.ops),S.fur?.w12);
            if(f.name==='wardrobe_plan') validateProfiles(JSON.parse(a.profiles));
            if(['wardrobe_plan','apply_design_option','fit_to_budget','alternative_layout'].includes(f.name)) risky=true;
            if(f.name==='configure_furniture') {
              const range=E.FCATS[a.category].rng;
              ['widthCm','heightCm','depthCm'].forEach((k,i)=>{if(k in a)check(a[k]>=range[2*i]&&a[k]<=range[2*i+1])});
            }
            if(f.name==='set_view'){ view=a.view; return {role:'tool',tool_name:f.name,content:JSON.stringify({pending:view})}; }
            if(f.name==='inspect_storage'){
              const picks=E.K3D.scene()?.picks||[];
              check(picks.some(b=>b.g && (a.kind==='all'||b.kind===a.kind||a.kind==='door'&&b.kind==='slide')));
              inspection=a;
            }
            if(f.name==='update_requirements'){
              for(const k of ['roomLengthCm','roomWidthCm','roomHeightCm']) if(k in a) check(a[k]>=150&&a[k]<=3000);
            }
            if(f.name==='kitchen_fix') risky=true;
            const result=tool.execute(a);
            check(result && !result.error && result.ok!==false && !result.rolledBack && !result.refused);
            if(f.name==='configure_furniture'){
              S.furEdit=S.fur.id; S.w12s=null;
              if(!S.project.modules.length) S.project.type=S.fur.cat;
              E.W12UI.model();
            }
            if(S.fur?.w12 && /^(wardrobe_edit|wardrobe_plan|configure_furniture|set_piece_finish)$/.test(f.name)){
              check(!W.errors(S.fur.w12,{ceiling:S.project.room.H*10}).length);
              const i=S.project.furniture.findIndex(x=>x.id===S.furEdit);
              if(i>=0) S.project.furniture[i]=structuredClone(S.fur);
              result.model=S.fur.w12;
            }
            return {role:'tool',tool_name:f.name,content:JSON.stringify(result)};
          });
          Object.assign(draft,state()); return results;
        }finally{Object.assign(S,live);S.previewingAI=false}
      },
      commit(){
        check(version()===base);
        const p=draft.project;
        if(JSON.stringify(p.room)!==JSON.stringify(S.project.room)||JSON.stringify(p.modules)!==JSON.stringify(S.project.modules)){
          check(![...E.validate(p),...E.Kit12.analyse(p).issues].some(v=>v.sev==='err'));
          risky ||= S.project.modules.some(m=>!p.modules.some(x=>x.id===m.id));
          draft.undo=[...S.undo.slice(-39),JSON.stringify(S.project.modules)]; draft.redo=[];
        }
        const original=S.fur?.w12;
        if(original && draft.fur?.w12) {
          const drawers=w=>w.sections.flatMap(s=>s.items).filter(i=>i.k==='drawers').reduce((n,i)=>n+(i.n||1),0);
          if(drawers(draft.fur.w12)<drawers(original)){
            check(!/(keep|preserve|retain|don't remove|خلي|احتفظ|حافظ)/i.test(text));
            risky=true;
          }
        }
        const next=ids(draft.fur?.w12),removed=ids(S.fur?.w12).filter(id=>!next.includes(id));
        if(risky||removed.length||S.project.cabMat!==p.cabMat&&S.project.modules.length)
          check(confirm(S.lang==='ar'?'قد يتغير التوزيع أو الخامات أو التخزين. تطبيق التغييرات؟':'This may replace layout, finishes or storage. Apply the proposed changes?'));
        Object.assign(S,draft);
        if(E.W12UI.active()) E.W12UI.paint(true);
        if(view) E.AI9.view(view);
        if(inspection) requestAnimationFrame(()=>{
          const {kind,open}=inspection;
          for(const b of E.K3D.scene()?.picks||[]) if(b.g&&(kind==='all'||b.kind===kind||kind==='door'&&b.kind==='slide')) E.K3D.setGroup(b.g,open);
        });
      }
    };
  };
  E.moveModule=({id,x,y,rotation})=>{
    const m=S.project.modules.find(o=>o.id===id);
    check(m && Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0);
    Object.assign(m,{x,y,rot:rotation??m.rot});
    return {ok:true,module:m};
  };
})(window.ELKA);
