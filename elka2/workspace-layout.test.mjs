import test from 'node:test';import assert from 'node:assert/strict';
import {WORKSPACE_LAYOUTS,paneVisible,revealWorkspacePane} from './workspace-layout.mjs';
test('V1 desktop layouts retain the design and expose exactly the intended side panes',()=>{
 const expected={studio:['chat','design','details'],consultation:['chat','design'],details:['design','details'],focus:['design']};
 for(const layout of WORKSPACE_LAYOUTS){
  assert.deepEqual(['chat','design','details'].filter(p=>paneVisible(layout,p)),expected[layout]);
  for(const pane of ['chat','design','details'])assert(paneVisible(revealWorkspacePane(layout,pane),pane));
 }
 assert.equal(revealWorkspacePane('focus','chat'),'consultation');assert.equal(revealWorkspacePane('focus','details'),'details');assert.equal(revealWorkspacePane('studio','details'),'studio');assert.equal(revealWorkspacePane('focus','design'),'focus');
});
test('compact panes remain actual tabs, focus does not hide access to chat or details',()=>{
 for(const layout of WORKSPACE_LAYOUTS)for(const tab of ['chat','design','details']){
  assert.deepEqual(['chat','design','details'].filter(p=>paneVisible(layout,p,{compact:true,tab})),[tab]);
  assert.equal(revealWorkspacePane(layout,tab,true),layout==='focus'&&tab==='design'?'focus':'studio');
 }
 assert.equal(paneVisible('invalid','design'),false);
});
