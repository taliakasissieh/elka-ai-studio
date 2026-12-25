/* V15 professional studio library: parametric kitchen units, not quote-only products.
   Placement uses the same editable module model, pricing and manufacturing schedule. */
(function(E){
  'use strict';
  const S=E.S, ACT=E.ACT, esc=E.esc, t=E.t, ar=()=>S.lang==='ar';
  const L=(en,arabic)=>ar()?arabic:en;
  const widths={base:[40,60,80,100],drawer:[40,60,80,90],sink:[60,80,90],dw:[60],hob:[60,80,90],corner:[60,90],filler:[30,40],tall:[40,60,80],fridge:[60,90],oven:[60],wall:[40,60,80,100],glass:[40,60,80],island:[120,180,240],coffee:[60,90]};
  const items=Object.freeze(Object.entries(widths).flatMap(([type,ws])=>ws.map(w=>Object.freeze({type,w,id:E.MOD[type].code+'-'+w,d:E.MOD[type].d,level:E.MOD[type].level}))));
  const unit=(p,x)=>({id:'preview',type:x.type,w:x.w,d:x.d,x:0,y:0,rot:0,run:'N'});
  const price=(p,x)=>E.kitchenLines({...p,modules:[unit(p,x)],supplyAppliances:false}).reduce((n,l)=>n+l.amount,0);
  const issues=p=>[...E.validate(p,0),...(E.Kit12?.analyse(p).issues||[])].filter(v=>v.sev==='err');
  const key=v=>v.k+':'+(v.ids||[]).slice().sort().join(',');
  const round=n=>Math.round(n/5)*5;
  function propose(p,id,x,y){
    const item=items.find(v=>v.id===id);
    if(!item||!Number.isFinite(x)||!Number.isFinite(y)||!['kitchen','full'].includes(p.type))return {ok:false,reason:'invalid'};
    if(x<0||y<0||x>p.room.L||y>p.room.W)return {ok:false,reason:'outside'};
    const {L:RL,W:RW}=p.room,m=unit(p,item);
    // Non-island components are wall mounted/placed. Choose the nearest wall.
    if(item.type==='island'){m.run='I';m.rot=180;m.x=round(x-m.w/2);m.y=round(y-m.d/2);}
    else {
      const wall=[['N',y],['S',RW-y],['W',x],['E',RL-x]].sort((a,b)=>a[1]-b[1])[0][0];
      if(Math.min(y,RW-y,x,RL-x)>Math.max(75,m.d))return {ok:false,reason:'wall'};
      m.run=wall;m.rot={N:0,S:180,W:90,E:270}[wall];
      if(wall==='N'||wall==='S'){m.x=round(x-m.w/2);m.y=wall==='N'?0:RW-m.d;}
      else {m.y=round(y-m.w/2);m.x=wall==='W'?0:RL-m.d;}
    }
    m.id='library-candidate';while(p.modules.some(v=>v.id===m.id))m.id+='x';
    const before=new Set(issues(p).map(key)), candidate={...p,modules:[...p.modules,m]};
    const error=issues(candidate).find(v=>!before.has(key(v)));
    if(error)return {ok:false,error};
    return {ok:true,module:m};
  }
  function place(id,x,y){
    if(E.Agent?.busy?.())return false;
    const p=S.project,r=propose(p,id,x,y);
    if(!r.ok){E.toast(r.error?E.vmsg(r.error):L('Choose a clear location near a wall; islands need open floor space.','اختر مكاناً خالياً قرب الجدار؛ تحتاج الجزيرة مساحة مفتوحة.'));return false;}
    E.pushUndo();r.module.id=E.uid('m');p.modules.push(r.module);p.manual=true;S.sel=r.module.id;S.libPlacement=null;
    if(S.aiPending){const m=S.chat.find(v=>v.id===S.aiPending.msgId);if(m?.confirm)m.confirm.done='superseded';S.aiPending=null;E.Agent?.paint?.();}
    E.Studio.refresh(true);return true;
  }
  const selected=()=>S.libPlacement?.pid===S.project.id?S.libPlacement.id:null;
  const choose=id=>{if(!items.some(v=>v.id===id)||E.Agent?.busy?.())return;S.libPlacement={id,pid:S.project.id};S.k3=false;S.wsTab='design';E.render();};
  const thumb=v=>{const height=v.level==='tall'?48:v.level==='wall'?29:34;const top=56-height;const doors=v.type==='drawer'?'<path d="M8 31h48M8 42h48"/>':v.w>=80?'<path d="M32 '+top+'v'+height+'"/>':'';return '<svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="8" y="'+top+'" width="48" height="'+height+'" rx="1"/>'+doors+'<path d="M14 '+(top+7)+'h5M45 '+(top+7)+'h5"/></svg>';};
  function cards(p){return items.map(v=>`<button type="button" class="elka-lib-card" draggable="true" data-act="libchoose" data-v="${v.id}" data-level="${v.level}" data-query="${esc((t('mod.'+v.type)+' '+v.id+' '+v.type).toLowerCase())}">${thumb(v)}<span><b>${esc(t('mod.'+v.type))}</b><small>${v.id} · ${v.w} × ${v.d} cm</small><small>${esc(E.m(price(p,v)))} · ${L('unit estimate','تقدير الوحدة')}</small></span></button>`).join('');}
  const html=p=>`<details class="ctl" id="elkaComponentLibrary"><summary>${L('Editable cabinet library','مكتبة الخزائن القابلة للتعديل')}</summary><p class="help">${L('Choose a unit, then tap the plan. On desktop you can also drag a unit onto the plan. Displayed estimates exclude project charges.','اختر وحدة ثم المس المخطط. على الكمبيوتر يمكن سحب الوحدة إلى المخطط. التقديرات لا تشمل تكاليف المشروع العامة.')}</p><input type="search" data-lib-search aria-label="${L('Search components','بحث الوحدات')}" placeholder="${L('Search by type or code','بحث حسب النوع أو الرمز')}"><select data-lib-level aria-label="${L('Cabinet category','فئة الخزانة')}"><option value="">${L('All types','جميع الأنواع')}</option><option value="base">${L('Base / islands','سفلية وجزر')}</option><option value="wall">${L('Wall cabinets','علوية')}</option><option value="tall">${L('Tall cabinets','طويلة')}</option></select><div class="elka-lib-grid">${cards(p)}</div></details>`;
  const hint=()=>selected()?`<button type="button" class="chip sm on" data-act="libcancel">${L('Placing','وضع')} ${esc(selected())} · ${L('Cancel','إلغاء')}</button>`:'';
  ACT.libchoose=el=>choose(el.dataset.v);
  ACT.libcancel=()=>{S.libPlacement=null;E.Studio.refresh(false);};
  ACT.libopen=()=>{S.wsPane.right=true;S.wsTab='details';if(S.k3)S.k3=false;E.render();const d=document.querySelector('#elkaComponentLibrary');if(d){d.open=true;d.scrollIntoView({block:'nearest'});}};
  // Desktop plan drop. Dragging the actual module card never adds a quote-only extra.
  document.addEventListener('dragstart',ev=>{const b=ev.target.closest?.('.elka-lib-card');if(!b)return;ev.dataTransfer.setData('application/x-elka-module',b.dataset.v);ev.dataTransfer.effectAllowed='copy';});
  document.addEventListener('dragover',ev=>{if(ev.target.closest?.('#plan2d')&&ev.dataTransfer.types.includes('application/x-elka-module')){ev.preventDefault();ev.dataTransfer.dropEffect='copy';}});
  document.addEventListener('drop',ev=>{const pl=ev.target.closest?.('#plan2d');if(!pl)return;const id=ev.dataTransfer.getData('application/x-elka-module');if(!id)return;ev.preventDefault();const pt=point(pl.querySelector('svg'),ev);if(pt)place(id,pt.x,pt.y);});
  document.addEventListener('input',ev=>{if(!ev.target.matches('[data-lib-search],[data-lib-level]'))return;const parent=ev.target.closest('details'),q=parent.querySelector('[data-lib-search]').value.trim().toLowerCase(),level=parent.querySelector('[data-lib-level]').value;parent.querySelectorAll('.elka-lib-card').forEach(b=>b.hidden=!!((q&&!b.dataset.query.includes(q))||(level&&b.dataset.level!==level)));});
  function point(svg,ev){if(!svg)return null;const c=svg.getScreenCTM();if(!c)return null;const pt=svg.createSVGPoint();pt.x=ev.clientX;pt.y=ev.clientY;return pt.matrixTransform(c.inverse());}
  E.KLibrary={items,price,propose,place,selected,html,hint,point};
})(window.ELKA);
