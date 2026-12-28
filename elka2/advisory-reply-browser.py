"""Actual packaged DOM with explicitly test-only service and mock local speech only.
No microphone, remote model, real audio, external network or device claims.
"""
import os,sys,pathlib,importlib.util,json
from playwright.sync_api import sync_playwright
SRC=pathlib.Path(__file__).resolve().parent
DIST=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else SRC/'elka2-review-dist').resolve()
spec=importlib.util.spec_from_file_location('collections',SRC/'collections-artifact.py');c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
def run(browser,origin):
 ctx,p,errors,external,failed=c.context(browser,origin)
 try:
  p.add_init_script("""(()=>{const f=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){if(['webgl','webgl2','experimental-webgl'].includes(t))return null;return f.call(this,t,...args)};
  const a=window.__audio={spoken:[],cancels:0,mics:0,pauses:0,resumes:0,voices:[{lang:'en-US',localService:true},{lang:'ar-JO',localService:true},{lang:'en-US',localService:false}]},s={paused:false,speaking:false,pending:false,getVoices:()=>a.voices,speak(u){this.speaking=true;a.spoken.push({text:u.text,lang:u.lang,local:u.voice.localService});a.last=u;},cancel(){a.cancels++;this.speaking=false;},pause(){a.pauses++;this.paused=true;},resume(){a.resumes++;this.paused=false;},addEventListener(){},removeEventListener(){}};
  Object.defineProperty(window,'speechSynthesis',{value:s,configurable:true});window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
  window.SpeechRecognition=window.webkitSpeechRecognition=class{constructor(){a.mics++;throw Error('NO MICROPHONE');}};
  if(navigator.mediaDevices)Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:()=>{a.mics++;throw Error('NO MICROPHONE');}});})()""")
  p.reload(wait_until='domcontentloaded')
  c.tap(p,p.locator('[data-start=wardrobe]').first)
  if p.locator('#workspace-tab-chat').is_visible():c.tap(p,p.locator('#workspace-tab-chat'))
  static=p.locator('.designer-panel');assert static.locator('.designer-prompt').is_enabled() and static.locator('button[type=submit]').is_disabled()
  assert static.locator('.reply-read').count()==0
  assert static.locator('.reply-auto').get_attribute('aria-pressed')=='false' and static.locator('.reply-auto').is_disabled()
  # Isolated actual mounted panel from the exact packaged implementation; no real service.
  p.evaluate("""async()=>{const m=await import('/model.mjs'),a=await import('/ai.mjs'),{mountDesignerPanel}=await import('/designer-panel.mjs');
  const f=window.__fixture={project:m.newProject('wardrobe'),lang:'en',visible:true,before:true,requests:[],applies:0,prepares:0,server:{source:'fixture',model:'qa-test-only',enabled:true,adultAuthenticated:false,consented:false,remaining:3}};
  f.initial=JSON.stringify(f.project);f.quote=JSON.stringify(m.estimate(f.project));f.unchanged=()=>JSON.stringify(f.project)===f.initial&&JSON.stringify(m.estimate(f.project))===f.quote;
  f.panel=mountDesignerPanel({testOnly:true,getProject:()=>f.project,getLanguage:()=>f.lang,getDesignContext:()=>({budgetJOD:7000,selectedId:f.project.pieces[0].id}),
    service:{status:async()=>({...f.server}),proposal:async payload=>{f.requests.push(structuredClone(payload));f.server.remaining--;return {source:'fixture',model:'qa-test-only',remaining:f.server.remaining,advisory:{answer:f.requests.length===1?'Warm timber can soften the contrast with the room.':'يمكن للخشب الدافئ أن يخفف التباين في الغرفة.'},...(f.requests.length===3?{proposal:{edits:[]}}:{})}}},
    onPrepare:()=>{f.prepares++;throw Error('advisory must not prepare');},onApply:()=>{f.applies++;return false;},
    replyOptions:{isVisible:()=>f.visible,beforeRead:()=>f.before}});
  document.body.replaceChildren(f.panel);document.body.style.display='block';f.panel.style.margin='12px';}""")
  panel=p.locator('.designer-panel');refresh=panel.locator('.designer-refresh');send=panel.locator('.designer-submit')
  # Locate the actual submit button rather than internal callback.
  send=panel.locator('button[type=submit]')
  assert send.count()==1
  assert send.is_disabled() and 'TEST FIXTURE' in panel.inner_text()
  c.tap(p,refresh);assert send.is_disabled()
  p.evaluate('__fixture.server.adultAuthenticated=true');c.tap(p,refresh);assert send.is_disabled()
  p.evaluate('__fixture.server.consented=true');c.tap(p,refresh)
  prompt=panel.locator('.designer-prompt');auto=panel.locator('.reply-auto')
  assert auto.get_attribute('aria-pressed')=='false' and auto.is_enabled()
  prompt.fill('Which finish feels warmer?');assert send.is_enabled();c.tap(p,send)
  first=panel.locator('.designer-message.designer-advisory').first;first.wait_for(state='visible')
  assert 'Test advisory — not live AI' in first.inner_text()
  assert 'Warm timber can soften the contrast with the room.' in first.inner_text()
  assert 'No design or estimate changed' in panel.locator('.designer-status').inner_text()
  assert all(x.is_hidden() for x in panel.locator('.designer-review').all())
  assert p.evaluate('__fixture.unchanged()&&__fixture.prepares===0&&__fixture.applies===0&&__audio.spoken.length===0')
  c.tap(p,first.locator('.reply-read'));assert first.locator('.reply-stop').is_enabled()
  assert p.evaluate("__audio.spoken.length===1&&__audio.spoken[0].text==='Warm timber can soften the contrast with the room.'&&__audio.spoken[0].local===true&&__audio.spoken[0].lang==='en-US'")
  c.tap(p,first.locator('.reply-pause'));assert first.locator('.reply-pause').get_attribute('aria-pressed')=='true'
  assert first.locator('.reply-stop').is_enabled() and p.evaluate('__audio.pauses===1&&__audio.spoken.length===1')
  c.tap(p,first.locator('.reply-pause'));assert first.locator('.reply-pause').get_attribute('aria-pressed')=='false'
  assert p.evaluate('__audio.resumes===1&&__audio.spoken.length===1') # exact same native utterance
  c.tap(p,first.locator('.reply-stop'));assert first.locator('.reply-stop').is_disabled()
  c.tap(p,first.locator('.reply-read'));c.tap(p,panel.locator('.reply-mute'));assert first.locator('.reply-read').is_disabled()
  assert first.locator('.reply-stop').is_disabled() and panel.locator('.reply-mute').get_attribute('aria-pressed')=='true'
  c.tap(p,panel.locator('.reply-mute'));assert first.locator('.reply-read').is_enabled()
  assert p.evaluate('__audio.spoken.length===2')
  c.tap(p,auto);assert auto.get_attribute('aria-pressed')=='true' and p.evaluate('__audio.spoken.length===2'), 'Opt-in must never replay history'
  prompt.fill('هل يمكن استخدام الخشب؟');c.tap(p,send)
  second=panel.locator('.designer-message.designer-advisory').nth(1);second.wait_for(state='visible')
  assert p.evaluate("""__fixture.requests.length===2&&__fixture.requests[1].advisoryContext.request==='Which finish feels warmer?'&&__fixture.requests[1].advisoryContext.answer==='Warm timber can soften the contrast with the room.'&&__fixture.requests[1].priorRequests.length===0&&__fixture.requests[1].demoOnly&&!__fixture.requests[1].scope.allowRoomChange&&!__fixture.requests[1].scope.allowRemove&&__fixture.requests[1].designContext.budgetJOD===7000&&__fixture.unchanged()""")
  assert auto.get_attribute('aria-pressed')=='true' and second.locator('.reply-stop').is_enabled()
  assert p.evaluate("__audio.spoken.length===3&&__audio.spoken[2].lang==='ar-JO'&&__audio.spoken[2].text==='يمكن للخشب الدافئ أن يخفف التباين في الغرفة.'")
  c.tap(p,second.locator('.reply-stop'));assert auto.get_attribute('aria-pressed')=='false'
  c.tap(p,auto);assert auto.get_attribute('aria-pressed')=='true' and p.evaluate('__audio.spoken.length===3')
  c.tap(p,panel.locator('.reply-mute'));assert auto.get_attribute('aria-pressed')=='false' and auto.is_disabled()
  c.tap(p,panel.locator('.reply-mute'));assert auto.is_enabled() and auto.get_attribute('aria-pressed')=='false' and p.evaluate('__audio.spoken.length===3')
  p.evaluate("__fixture.lang='ar';__fixture.panel.setLanguage();document.documentElement.dir='rtl'")
  assert second.locator('.reply-stop').is_disabled() and 'الاختبار' in second.locator('.reply-read').inner_text()
  c.tap(p,second.locator('.reply-read'));p.evaluate('__fixture.visible=false;__fixture.panel.refreshDictation()');assert second.locator('.reply-stop').is_disabled() and second.locator('.reply-read').is_disabled()
  p.evaluate('__fixture.visible=true;__fixture.panel.refreshDictation()');assert second.locator('.reply-read').is_enabled()
  c.tap(p,auto);assert auto.get_attribute('aria-pressed')=='true'
  p.evaluate("__audio.savedVoices=__audio.voices;__audio.voices=[{lang:'ar-JO',localService:false}];__fixture.panel.refreshDictation()")
  assert auto.is_disabled() and auto.get_attribute('aria-pressed')=='false' and second.locator('.reply-read').is_disabled()
  p.evaluate('__audio.voices=__audio.savedVoices;__fixture.panel.refreshDictation()');assert auto.is_enabled() and auto.get_attribute('aria-pressed')=='false'
  c.tap(p,auto);assert auto.get_attribute('aria-pressed')=='true'
  prompt.fill('هل هذا مناسب؟');c.tap(p,send)
  p.wait_for_function("__fixture.requests.length===3 && document.querySelector('.designer-status').textContent.includes('لم يُطبّق')")
  assert panel.locator('.designer-message.designer-advisory').count()==2 and all(x.is_hidden() for x in panel.locator('.designer-review').all())
  assert p.evaluate('__fixture.unchanged()&&__fixture.applies===0&&__fixture.prepares===0&&__audio.spoken.length===4&&__audio.mics===0')
  assert not errors and not external and not failed,(errors,external,failed)
  print('PASS',c.ENGINE,c.WIDTH,'actual test-only advisory DOM EN/AR, auth/consent, bounded followup context, mutually exclusive fail-closed result, exact model/quote unchanged, explicit session-only new-reply auto-read opt-in, no history replay, Stop/Mute/off/local-only guard, mock local EN/AR no real audio/mic/provider',flush=True)
 finally:ctx.close()
if __name__=='__main__':
 with c.a.serve(DIST) as origin,sync_playwright() as pw:
  b=pw.webkit.launch() if c.ENGINE=='webkit' else pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--disable-dev-shm-usage','--disable-gpu','--no-sandbox'])
  try:run(b,origin)
  finally:b.close()
