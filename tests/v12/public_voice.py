"""Static Pages build, synthetic microphone and mocked remote AI / device voices."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=[
        '--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
    t=b.new_page(viewport={'width':393,'height':852},is_mobile=True,has_touch=True)
    t.set_default_timeout(9000)
    errors=[]
    t.on('pageerror',lambda e: errors.append(str(e)))
    t.on('dialog',lambda d:d.accept())
    t.add_init_script("""
    window.webkitSpeechRecognition=window.SpeechRecognition=undefined;
    window.said=[];
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>['en-GB','ar-JO'].map(lang=>({lang,localService:true,name:lang})),
      speak(u){ window.said.push([u.lang,u.text]);u.onstart?.();window.endSpeech=()=>u.onend?.(); },
      cancel(){window.endSpeech=null}
    }});
    window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}};
    """)
    root=Path(__file__).resolve().parents[2]
    url='https://elka-conversation.example.workers.dev'
    t.route('**/js/ai-config.js', lambda r:r.fulfill(content_type='application/javascript',
        body="window.ELKA.AI_CONFIG={relay:'',provider:'gemini'};"))
    t.route('**/js/env.js',lambda r:r.fulfill(content_type='application/javascript',
        body=(root/'js/env.js').read_text().replace("elkaWorker = ''",f"elkaWorker = '{url}'")))
    recordings=[]
    turns=[]
    def api(r):
        req=r.request
        headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type'}
        if req.method=='OPTIONS':
            r.fulfill(status=204,headers=headers)
            return
        if '/health' in req.url:
            body={'provider':'cloudflare','ollama':{'ok':True,'model':'ELKA · Qwen 3'}}
        elif '/voice/stt' in req.url:
            wav=req.post_data_buffer
            recordings.append(len(wav))
            assert wav.startswith(b'RIFF') and len(wav)>1000 and any(wav[44:])
            body={'text':'Create a wardrobe'}
        else:
            messages=req.post_data_json['messages']
            turns.append(messages)
            ar=any('خزانة' in m['content'] for m in messages if m['role']=='user')
            msg={'content':'عدّلت عرض الخزانة' if ar else 'Your wardrobe is ready.'}
            if messages[-1]['role']=='user':
                fn={'name':'wardrobe_edit','arguments':{'ops':'[{"op":"setSize","W":2600}]'}} if ar else {'name':'configure_furniture','arguments':{'category':'wardrobe'}}
                msg={'content':'','tool_calls':[{'function':fn}]}
            body={'message':msg}
        r.fulfill(json=body,headers=headers)
    t.route(url+'/**',api)
    t.goto('http://127.0.0.1:8765/#studio',wait_until='domcontentloaded')
    t.wait_for_function("window.ELKA?.AI9?.pick()==='local'")
    t.click('.ws [data-act=vmode][data-v=voice]')
    t.locator('#vo [data-act=tkhf]').check()
    t.click('#vo [data-act=tkmic]')
    t.wait_for_function("ELKA.Voice.state==='listening'")
    t.wait_for_timeout(900)
    t.click('#vo [data-act=tkmic]')
    t.wait_for_function("ELKA.Voice.state==='speaking'")
    assert t.evaluate("said.at(-1)[0]==='en-GB' && !!ELKA.S.project.furniture[0].w12")
    t.evaluate("endSpeech()")
    t.wait_for_function("ELKA.Voice.state==='listening'")
    t.locator('#vo [data-act=tkhf]').uncheck()
    t.click('#vo [data-act=tkstop]')
    t.evaluate("ELKA.Voice.setMode('live')")
    t.wait_for_timeout(180)
    t.evaluate("ELKA.Agent.send('غيّر عرض الخزانة إلى ٢٦٠ سم')")
    t.wait_for_function("ELKA.Voice.state==='speaking'")
    assert t.evaluate("said.at(-1)[0]==='ar-JO' && ELKA.S.project.furniture[0].w12.W===2600")
    t.click('#vdock [data-act=vmute]')
    assert t.evaluate("ELKA.S.vx.muted && !window.endSpeech")
    t.evaluate("ELKA.Voice.setMode('text')")
    for tab in ['details','design','chat']:
        t.click('#wst-'+tab)
    assert 'خزانة' in t.inner_text('#chatlog')
    assert len(recordings)==1 and len(turns)==4 and any(m['content']=='Create a wardrobe' for m in turns[-1])
    assert not errors,errors
    print('PASS synthetic capture, mocked transcript and playback, hands-free restart, English and Arabic, model edits, mute, history')
