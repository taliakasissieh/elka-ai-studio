"""Actual DOM bilingual local Undo/Redo when model quota is exhausted; synthetic auth only."""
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
      const m=await import('/model.mjs'),{mountDesignerPanel}=await import('/designer-panel.mjs');
      const old=m.newProject('bedroom'),next=m.applyEdit(old,{op:'update',id:old.pieces[0].id,patch:{finish:'sage'}});
      const f=window.__h={old,next,project:next,history:[old],future:[],calls:0,commands:[],lang:'en',status:{enabled:true,adultAuthenticated:false,consented:false,remaining:0,source:'fixture',model:'test-only'}};
      f.panel=mountDesignerPanel({testOnly:true,getProject:()=>f.project,getLanguage:()=>f.lang,service:{status:async()=>({...f.status}),proposal:async()=>{f.calls++;throw Error('No quota');}},
       onHistory:command=>{f.commands.push(command);const [from,to]=command==='undo'?[f.history,f.future]:[f.future,f.history];if(!from.length)return false;to.push(f.project);f.project=from.pop();return true;}});
      document.body.append(f.panel);
    }""")
    panel=page.locator('.designer-panel');prompt=panel.locator('textarea');send=panel.locator('.designer-request');refresh=panel.get_by_role('button',name='Check server access',exact=True)
    assert prompt.is_disabled() and send.is_disabled()
    click(page,refresh);assert prompt.is_disabled()
    page.evaluate('__h.status.adultAuthenticated=true');click(page,refresh);assert prompt.is_disabled()
    page.evaluate('__h.status.consented=true');click(page,refresh);assert prompt.is_enabled() and send.is_disabled()
    prompt.fill('Undo last edit');assert send.inner_text()=='Undo locally' and send.is_enabled();click(page,send)
    assert page.evaluate('JSON.stringify(__h.project)===JSON.stringify(__h.old) && __h.calls===0')
    prompt.fill('Undo');click(page,send);assert 'No matching design revision' in panel.locator('.designer-status').inner_text()
    prompt.fill('إعادة آخر تعديل');assert send.inner_text()=='Redo locally';click(page,send)
    assert page.evaluate('JSON.stringify(__h.project)===JSON.stringify(__h.next) && __h.calls===0')
    prompt.fill('Redo the kitchen in green');assert send.is_disabled() and page.evaluate('__h.calls===0')
    prompt.fill('تراجع ثم غيّر اللون');assert send.is_disabled()
    page.evaluate("__h.lang='ar';__h.panel.setLanguage()")
    prompt.fill('تراجع');assert send.is_enabled() and 'محلياً' in send.inner_text();click(page,send)
    assert page.evaluate('JSON.stringify(__h.project)===JSON.stringify(__h.old) && __h.calls===0')
    assert page.evaluate("__h.commands.join(',')")=='undo,undo,redo,undo'
    print('PASS actual test-only local history: strict adult/consent, quota-zero exact EN/AR undo/redo, empty history honest, compound requests not interpreted, no provider')
 finally:
    ctx.close();assert not external,external;assert not errors,errors
if __name__=='__main__':
 with r.base.server() as origin,sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-dev-shm-usage'])
    run(b,origin);b.close()
