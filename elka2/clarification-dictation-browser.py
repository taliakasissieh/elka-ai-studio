"""Actual designer-panel and dictation UI, synthetic recognition/provider only."""
from pathlib import Path
import os, sys, functools, http.server, threading
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
FIXTURE="""<!doctype html><meta charset=utf-8><div id=fixture></div><script type=module>
import {mountDesignerPanel} from '/designer-panel.mjs';import {newProject,applyEdit} from '/model.mjs';
window.q={calls:[],starts:0,checks:0,aborts:0,last:null,lang:'en',p:newProject('wardrobe')};
class Mock{static async available(o){q.checks++;q.options=o;return 'available';}start(){if(!this.processLocally)throw Error('nonlocal');q.starts++;q.last=this;this.onstart?.();}abort(){q.aborts++;}}
Mock.prototype.processLocally=false;Object.defineProperty(window,'SpeechRecognition',{value:Mock,configurable:true});
const service={status:async()=>({enabled:true,adultAuthenticated:true,consented:true,model:'fixture-test',source:'fixture',remaining:3}),proposal:async r=>{q.calls.push(r);return {source:'fixture',model:'fixture-test',remaining:3-q.calls.length,clarification:{question:q.lang==='ar'?'هل تحتاج إلى تعليق طويل؟':'Do you need long hanging space?'}};}};
window.panel=mountDesignerPanel({getProject:()=>q.p,getLanguage:()=>q.lang,service,testOnly:true,dictationOptions:{isVisible:()=>true,beforeStart:()=>true}});
document.getElementById('fixture').append(panel);window.change=()=>{q.p=applyEdit(q.p,{op:'update',id:q.p.pieces[0].id,patch:{finish:'white'}});panel.refresh();};window.ready=true;
</script>"""
with sync_playwright() as pw:
 b=pw.webkit.launch() if os.getenv('ELKA_BROWSER')=='webkit' else pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--disable-gpu','--no-sandbox'])
 for lang in ['en','ar']:
  page=b.new_page(viewport={'width':820,'height':1180});errors=[];external=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.url==URL+'fixture.html':return r.fulfill(content_type='text/html',body=FIXTURE)
   if r.request.url.startswith(URL) and r.request.method=='GET' and '/api/' not in r.request.url:return r.continue_()
   external.append(r.request.url);return r.abort()
  page.route('**/*',route);page.goto(URL+'fixture.html');page.wait_for_function('window.ready===true')
  page.evaluate('(lang)=>{q.lang=lang;panel.setLanguage()}',lang)
  page.locator('.designer-refresh').click()
  page.locator('.designer-prompt').fill('Wardrobe storage question')
  page.locator('.designer-request').click()
  page.wait_for_function('q.calls.length===1');page.wait_for_function("document.querySelector('.designer-question')!==null")
  card=page.locator('#local-dictation');card.locator('summary').click()
  page.wait_for_function("!document.querySelector('#dictation-check').disabled");assert page.evaluate('q.starts')==0
  page.locator('#dictation-check').click();page.wait_for_function("document.querySelector('#local-dictation').dataset.dictationState==='ready'")
  assert page.evaluate('q.options')=={'langs':['ar-JO' if lang=='ar' else 'en-US'],'processLocally':True}
  page.locator('#dictation-start').click()
  page.evaluate("""()=>{const r=[{transcript:q.lang==='ar'?'تعليق طويل':'Long hanging'}];r.isFinal=true;q.last.onresult({results:[r]})}""")
  answer='تعليق طويل للفساتين' if lang=='ar' else 'Long hanging for dresses'
  page.locator('#dictation-transcript').fill(answer);page.locator('#dictation-use').click()
  assert page.locator('.designer-prompt').input_value()==answer
  assert page.evaluate('q.calls.length')==1
  assert 'nothing has been sent' in page.locator('.designer-status').inner_text().lower() if lang=='en' else 'لم يُرسل شيء' in page.locator('.designer-status').inner_text()
  page.locator('.designer-request').click();page.wait_for_function('q.calls.length===2');page.wait_for_function("document.querySelectorAll('.designer-question').length===2")
  assert page.evaluate('q.calls[1].prompt')==answer
  assert page.evaluate('q.calls[1].clarificationContext.request')=='Wardrobe storage question'
  assert page.evaluate('q.calls[1].clarificationContext.question')==('هل تحتاج إلى تعليق طويل؟' if lang=='ar' else 'Do you need long hanging space?')
  page.locator('#dictation-check').click();page.wait_for_function("document.querySelector('#local-dictation').dataset.dictationState==='ready'")
  page.locator('#dictation-start').click();page.evaluate('window.old=q.last.onresult;change()')
  assert page.evaluate('q.last.onresult===null')
  page.evaluate("()=>{const r=[{transcript:'Late stale answer'}];r.isFinal=true;old({results:[r]})}")
  assert page.locator('#dictation-transcript').input_value()==''
  assert page.evaluate('q.calls.length')==2
  assert not errors and not external,(errors,external)
  print('PASS',lang,'authorized fixture clarification, local mock checked dictation, edited explicit answer transfer and send with exact context; stale edit abort; no external API/mic')
  page.close()
 b.close()
