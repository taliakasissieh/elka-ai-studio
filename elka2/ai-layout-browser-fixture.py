"""Actual browser test-only macro proposal: canonical measured whole-room replacement."""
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
      const m=await import('/model.mjs'),a=await import('/ai.mjs'),c=await import('/ai-contract.mjs'),p=await import('/planner.mjs'),
        {mountDesignerPanel}=await import('/designer-panel.mjs'),{mountPresentation}=await import('/presentation.mjs'),{renderDesignPreview}=await import('/preview.mjs');
      const features=[{id:'qa-window',type:'window',wall:'north',offsetMm:1500,widthMm:1600,sillMm:950,heightMm:1200},{id:'qa-door',type:'door',wall:'south',offsetMm:2000,widthMm:900,sillMm:0,heightMm:2100}];
      const options=p.planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm',features});
      const initial=options.at(-1).project;
      const f=window.__macro={project:initial,initial:structuredClone(initial),lang:'en',requests:0,applies:0,status:{source:'fixture',model:'qa-layout-only',enabled:true,adultAuthenticated:false,consented:false,remaining:3}};
      for(const href of ['/designer-panel.css','/presentation.css','/presentation-v05.css']){const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);}
      const presentation=mountPresentation({renderPreview:renderDesignPreview,getLanguage:()=>f.lang,onEdit:()=>{}});
      f.panel=mountDesignerPanel({testOnly:true,getProject:()=>f.project,getLanguage:()=>f.lang,service:{
        status:async()=>({...f.status}),proposal:async payload=>{
          f.requests++;f.last=structuredClone(payload);f.status.remaining--;
          const contract=c.proposalContract(payload.project,payload.scope);
          try{
           const result=contract.read({role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:'layout-1',edits:[],explanation:'A coordinated layout improves preparation and usable storage.'}}}]},payload.project);
           f.envelope=result.envelope;f.review=result.review;
           return {source:'fixture',model:'qa-layout-only',proposal:result.envelope,review:result.review,remaining:f.status.remaining};
          }catch(e){throw Object.assign(Error(),{code:'invalid_response',remaining:f.status.remaining});}
        }},
        onPrepare:proposal=>a.validateProposal(f.project,proposal),
        onPreview:(candidate,title,details)=>presentation.show(candidate,title,details),
        onApply:(proposal,review)=>{f.project=a.approveProposal(f.project,proposal,review).project;f.applies++;return true;}
      });document.body.append(f.panel);
      f.revision=()=>a.projectRevision(f.project);f.manual=()=>{f.project=m.applyEdit(f.project,{op:'update',id:f.project.pieces[0].id,patch:{finish:f.project.pieces[0].finish==='oak'?'walnut':'oak'}});f.panel.refresh();};
    }""")
    panel=page.locator('.designer-panel');send=panel.get_by_role('button',name='Request design proposal',exact=True);refresh=panel.get_by_role('button',name='Check server access',exact=True)
    assert send.is_disabled();click(page,refresh);assert send.is_disabled()
    page.evaluate('__macro.status.adultAuthenticated=true');click(page,refresh);assert send.is_disabled()
    page.evaluate('__macro.status.consented=true');click(page,refresh);assert send.is_enabled()
    # No replacement consent: synthetic tool selection is rejected before preview.
    panel.locator('textarea').fill('Create a fuller measured kitchen layout.')
    click(page,send);page.wait_for_function("document.querySelector('.designer-status').textContent.includes('valid editable proposal')")
    assert panel.locator('.designer-review').is_hidden() and page.evaluate('JSON.stringify(__macro.project)===JSON.stringify(__macro.initial)')
    # Explicit scope checkbox permits deterministic replacement to be PROPOSED, not applied.
    click(page,refresh);assert send.is_enabled()
    panel.locator('input[name=allowRemove]').check()
    panel.locator('textarea').fill('Propose a fuller measured kitchen, preserving openings.')
    click(page,send);review=panel.locator('.designer-review');review.wait_for(state='visible')
    assert 'test-selected measured layout' in review.inner_text().lower()
    assert page.evaluate('JSON.stringify(__macro.project)===JSON.stringify(__macro.initial)')
    assert page.evaluate("__macro.envelope.layout.prefixCount>12 && __macro.envelope.edits.length===__macro.envelope.layout.prefixCount")
    assert page.evaluate("JSON.stringify(__macro.review.project.room)===JSON.stringify(__macro.initial.room) && __macro.review.project.pieces.some(x=>x.type==='hob-base')")
    apply=review.get_by_role('button',name='Apply reviewed changes',exact=True);assert apply.is_disabled()
    click(page,review.get_by_role('button',name='Preview proposed design',exact=True))
    dialog=page.locator('dialog.elka-image-presentation[open]')
    img=dialog.locator('.elka-image-presentation-render');img.wait_for(state='visible',timeout=60000)
    assert img.get_attribute('src').startswith('data:image/png;base64,') and 'Test-selected layout' in dialog.inner_text()
    expected=page.evaluate("""async()=>{const {renderDesignPreview}=await import('/preview.mjs');return (await renderDesignPreview(__macro.review.project,{width:1400,height:900,view:'room',az:.58,el:.24,perspective:true,styled:true})).dataURL}""")
    assert img.get_attribute('src')==expected
    assert page.evaluate('JSON.stringify(__macro.project)===JSON.stringify(__macro.initial)')
    click(page,dialog.get_by_role('button',name='Close preview',exact=True));assert apply.is_enabled()
    click(page,apply);assert review.is_hidden()
    assert page.evaluate('__macro.applies===1 && __macro.requests===2 && JSON.stringify(__macro.project)===JSON.stringify(__macro.review.project)')
    assert page.evaluate('JSON.stringify(__macro.project.room)===JSON.stringify(__macro.initial.room)')
    # Manual revision invalidates a later reviewed proposal.
    panel.locator('input[name=allowRemove]').check();panel.locator('textarea').fill('Propose another measured layout.')
    click(page,send);review.wait_for(state='visible')
    page.evaluate('__macro.manual()')
    assert review.is_hidden() and page.evaluate('__macro.applies===1')
    assert send.is_disabled()  # remaining fixture allowance exhausted
    print('PASS actual test-only macro browser: adult auth+consent, replacement scope required, >12 canonical prefix expanded, exact real measured PNG and openings, explicit apply, stale manual revision rejected, quota exhausted')
 finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    run(b,origin);b.close()
