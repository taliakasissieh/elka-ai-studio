// View-only layout options inspired by the original ELKA studio. No project,
// camera geometry, storage or network mutation.
export const WORKSPACE_LAYOUTS=['studio','consultation','details','focus'];
export function paneVisible(layout,pane,{compact=false,tab='design'}={}){
 if(!['chat','design','details'].includes(pane)||!WORKSPACE_LAYOUTS.includes(layout))return false;
 if(compact)return pane===tab;
 return pane==='design'||layout==='studio'||(pane==='chat'&&layout==='consultation')||(pane==='details'&&layout==='details');
}
export function revealWorkspacePane(layout,pane,compact=false){
 if(!WORKSPACE_LAYOUTS.includes(layout))return 'studio';
 if(compact)return pane==='design'&&layout==='focus'?'focus':'studio';
 if(paneVisible(layout,pane))return layout;
 return pane==='chat'?'consultation':pane==='details'?'details':layout;
}
export function mountWorkspaceLayout({studio,controls,getTab,getLanguage,isCompact,onChange=()=>{}}){
 let layout='studio';
 const buttons=[...controls.querySelectorAll('[data-workspace-layout]')],hint=controls.querySelector('#workspace-layout-hint');
 const label=()=>getLanguage()==='ar';
 function refresh(){
  const compact=isCompact(),ar=label();
  if(compact&&!['studio','focus'].includes(layout))layout='studio';
  studio.dataset.workspaceLayout=layout;
  controls.setAttribute('aria-label',ar?'تخطيط مساحة العمل':'Workspace layout');
  for(const b of buttons){
   const id=b.dataset.workspaceLayout;b.hidden=compact&&!['studio','focus'].includes(id);
   b.setAttribute('aria-pressed',String(id===layout));
  }
  if(hint)hint.textContent=ar?(layout==='focus'?'لوحة تصميم مكبّرة · يمكنك فتح الاستشارة أو التفاصيل في أي وقت.':'تخطيط عرض فقط · لا يغيّر التصميم.'):layout==='focus'?'Expanded design canvas · open consultation or details at any time.':'View layout only · does not edit the design.';
 }
 function set(next,{notify=true}={}){
  if(!WORKSPACE_LAYOUTS.includes(next)||isCompact()&&!['studio','focus'].includes(next))return false;
  const changed=layout!==next;layout=next;refresh();if(changed&&notify)onChange(layout);return true;
 }
 for(const b of buttons)b.addEventListener('click',()=>set(b.dataset.workspaceLayout));
 refresh();
 return {refresh,set,reveal(pane){return set(revealWorkspacePane(layout,pane,isCompact()));},reset(){return set('studio',{notify:false});},isPaneVisible(pane){return paneVisible(layout,pane,{compact:isCompact(),tab:getTab()});},get layout(){return layout;}};
}
