"""Mocked speech/recognition, real browser voice state machine; no external calls."""
import os
from playwright.sync_api import sync_playwright
from workers_ai_transaction_browser import ORIGIN
with sync_playwright() as p:
    b=p.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--disable-webgl'])
    ctx=b.new_context()
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(ORIGIN+'/') else r.abort())
    ctx.add_init_script("""(()=>{window.recActive=false;window.overlap=0;window.aborts=0;
    let synth={speaking:false,getVoices:()=>[{name:'Test',lang:'en-US',default:true,localService:true}],speak(u){if(recActive)overlap++;this.speaking=true;setTimeout(()=>{this.speaking=false;u.onend?.()},80)},cancel(){this.speaking=false}};
    Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t};
    window.SpeechRecognition=window.webkitSpeechRecognition=function(){window.lastRec=this;this.start=()=>{recActive=true;this.onstart?.()};this.abort=()=>{recActive=false;aborts++;this.onend?.()};this.stop=()=>{recActive=false;this.onend?.()}};})()""")
    page=ctx.new_page();page.on('pageerror',lambda e:print('PAGEERROR',e,flush=True));page.goto(ORIGIN+'/#studio');page.wait_for_function("typeof ELKA.Voice?.feedStart==='function'",timeout=5000)
    result=page.evaluate("""async()=>{const E=ELKA,V=E.Voice,S=E.S;S.lang='en';S.vx.consent=true;S.vx.activated=true;S.vx.auto=true;S.vx.loop=false;S.settings.voice={...S.settings.voice,engine:'device',browserSTT:'allow'};V.sttKind=()=> 'browser';V.engineFor=()=> 'device';
      const n=S.chat.length;V.listen();const first=lastRec;const s=V.speak('Replay this.');first.onresult({results:[Object.assign([{transcript:'late old voice'}],{isFinal:true})]});first.onend();await s;
      V.listen();const second=lastRec;const m={id:'mock-stream'};V.feedStart(m);V.feed(m,'One sentence.',false);second.onresult({results:[Object.assign([{transcript:'late stream voice'}],{isFinal:true})]});second.onend();
      await new Promise(r=>setTimeout(r,300));V.feed(m,'One sentence.',true);
      return {overlap,aborts,stream:!!V.fs,state:V.state,heard:V.heard,newChat:S.chat.length-n};
    }""")
    assert result['overlap']==0 and result['aborts']==2 and not result['stream'] and result['state']=='ready' and not result['heard'] and result['newChat']==0,result
    print('PASS replay + streamed speech abort recognition, late transcript ignored, stream settles',result);ctx.close();b.close()
