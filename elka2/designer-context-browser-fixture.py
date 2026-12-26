"""Actual DOM synthetic context/clarification flow; never live provider or credentials."""
import importlib.util,os,pathlib,sys
from playwright.sync_api import sync_playwright
APP=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else pathlib.Path(__file__).parent).resolve()
spec=importlib.util.spec_from_file_location('pbr',APP/'pbr-smoke.py')
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r);r.base.APP=APP
def click(page,loc):
 (loc.tap() if page.evaluate("navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches") else loc.click())
def run(browser,origin):
 ctx,page,external,errors,console=r.context_page(browser,origin,False,True,True)
 try:
    page.evaluate("""async()=>{
      const m=await import('/model.mjs'),a=await import('/ai.mjs'),c=await import('/ai-contract.mjs'),{mountDesignerPanel}=await import('/designer-panel.mjs'),{mountPresentation}=await import('/presentation.mjs'),{renderDesignPreview}=await import('/preview.mjs');
      const project=m.newProject('wardrobe'),f=window.__c={project,initial:structuredClone(project),selectedId:project.pieces[1].id,budgetJOD:2200,lang:'en',requests:[],applies:0,contextSeen:[],server:{source:'fixture',model:'context-test-only',enabled:true,adultAuthenticated:false,consented:false,remaining:3}};
      for(const href of ['/designer-panel.css','/presentation.css','/presentation-v05.css']){const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);}
      const presentation=mountPresentation({renderPreview:renderDesignPreview,getLanguage:()=>f.lang,onEdit:()=>{}});
      f.panel=mountDesignerPanel({testOnly:true,getProject:()=>f.project,getLanguage:()=>f.lang,getDesignContext:()=>({selectedId:f.selectedId,budgetJOD:f.budgetJOD}),
       service:{status:async()=>({...f.server}),proposal:async payload=>{
         f.requests.push(structuredClone(payload));f.server.remaining--;
         const contract=c.proposalContract(payload.project,payload.scope,payload.designContext);
         f.contextSeen.push(structuredClone(contract.context.designContext));
         let args;
         if(f.requests.length===1)args={edits:[],explanation:'',clarification:'Do you prefer hanging space or drawers?'};
         else if(f.requests.length===2)args={edits:[{op:'update',id:'component-2',patch:{interior:{front:'open',shelves:2,drawers:0,hanging:'long',panelMm:18}}}],explanation:'Long hanging space and shelves support the requested storage.'};
         else args={edits:[{op:'update',id:'component-1',patch:{finish:'oak'}}],explanation:'A lighter timber finish balances the storage composition.'};
         const result=contract.read({role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:args}}]},payload.project);
         if(result.clarification)return {source:'fixture',model:'context-test-only',clarification:result.clarification,remaining:f.server.remaining};
         f.envelope=result.envelope;f.review=result.review;
         return {source:'fixture',model:'context-test-only',proposal:result.envelope,review:result.review,remaining:f.server.remaining};
       }},
       onPrepare:proposal=>a.validateProposal(f.project,proposal),
       onPreview:(candidate,title,details)=>presentation.show(candidate,title,details),
       onApply:(proposal,review)=>{f.project=a.approveProposal(f.project,proposal,review).project;f.applies++;return true;}
      });document.body.append(f.panel);
    }""")
    panel=page.locator('.designer-panel');prompt=panel.locator('textarea');send=panel.locator('.designer-request');refresh=panel.get_by_role('button',name='Check server access',exact=True)
    assert prompt.is_disabled();click(page,refresh);assert prompt.is_disabled()
    page.evaluate('__c.server.adultAuthenticated=true');click(page,refresh);assert prompt.is_disabled()
    page.evaluate('__c.server.consented=true');click(page,refresh);assert prompt.is_enabled()
    note=panel.locator('.designer-form .designer-context')
    assert 'Selected furniture' in note.inner_text() and '2,200' in note.inner_text()
    prompt.fill('Improve my selected wardrobe storage.')
    click(page,send);page.wait_for_function("document.querySelector('.designer-request').textContent.includes('Send answer')")
    assert panel.locator('.designer-review').is_hidden()
    assert 'Do you prefer hanging space or drawers?' in panel.inner_text()
    assert page.evaluate('JSON.stringify(__c.project)===JSON.stringify(__c.initial) && __c.applies===0')
    assert page.evaluate("__c.requests[0].designContext.budgetJOD===2200 && __c.requests[0].designContext.selectedComponentIndex===1 && __c.contextSeen[0].selectedComponent==='component-2'")
    assert page.evaluate("__c.contextSeen[0].targetBudgetJOD===2200 && !JSON.stringify(__c.contextSeen[0]).includes(__c.selectedId)")
    prompt.fill('Long hanging and shelves, no drawers.')
    click(page,send);review=panel.locator('.designer-review');review.wait_for(state='visible')
    assert page.evaluate("__c.requests[1].clarificationContext.request==='Improve my selected wardrobe storage.' && __c.requests[1].clarificationContext.question==='Do you prefer hanging space or drawers?' && __c.requests[1].priorRequests.length===0")
    assert page.evaluate("__c.review.project.pieces[1].interior.drawers===0 && __c.review.project.pieces[1].interior.hanging==='long'")
    assert '2,200' in review.locator('.designer-context').inner_text()
    assert 'target' in review.locator('.designer-budget-note').inner_text().lower()
    apply=review.get_by_role('button',name='Apply reviewed changes',exact=True);assert apply.is_disabled()
    # Changing only target budget or selected piece invalidates the unapproved review.
    page.evaluate("__c.budgetJOD=1800;__c.selectedId=__c.project.pieces[0].id;__c.panel.refresh()")
    assert review.is_hidden() and 'selected furniture or target budget changed' in panel.locator('.designer-status').inner_text().lower()
    assert page.evaluate('JSON.stringify(__c.project)===JSON.stringify(__c.initial) && __c.applies===0')
    assert '1,800' in note.inner_text()
    prompt.fill('Change cabinet finish to oak.')
    click(page,send);review.wait_for(state='visible')
    assert page.evaluate("__c.requests[2].designContext.budgetJOD===1800 && __c.requests[2].designContext.selectedComponentIndex===0 && !__c.requests[2].clarificationContext")
    assert page.evaluate("__c.contextSeen[2].selectedComponent==='component-1'")
    click(page,review.get_by_role('button',name='Preview proposed design',exact=True))
    dialog=page.locator('dialog.elka-image-presentation[open]');img=dialog.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=60000)
    assert img.get_attribute('src').startswith('data:image/png;base64,') and 'Test proposal' in dialog.inner_text()
    assert page.evaluate('JSON.stringify(__c.project)===JSON.stringify(__c.initial)')
    click(page,dialog.get_by_role('button',name='Close preview',exact=True));assert apply.is_enabled()
    click(page,apply);assert review.is_hidden() and page.evaluate("__c.applies===1 && __c.requests.length===3 && __c.project.pieces[0].finish==='oak'")
    assert send.is_disabled()
    page.evaluate("__c.lang='ar';__c.panel.setLanguage()")
    assert 'القطعة المحددة' in note.inner_text() and 'الميزانية المستهدفة' in note.inner_text()
    print('PASS real browser test-only selected+budget context, essential question consumes one attempt/no edits, explicit answer, stale context rollback, exact preview then apply, AR and quota exhausted')
 finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    run(b,origin);b.close()
