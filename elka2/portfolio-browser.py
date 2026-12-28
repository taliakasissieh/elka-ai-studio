"""Actual packaged comparison interface, with scripted test-only model output.
No provider requests; all proposals, geometry, prices and renders are local.
"""
from pathlib import Path
import base64,functools,http.server,threading,os,sys,re
from playwright.sync_api import sync_playwright
ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent/'elka2-review-dist'
PROOF=Path(os.environ.get('ELKA_PORTFOLIO_PROOF','/tmp/elka-portfolio-proof'));PROOF.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
URL=f'http://127.0.0.1:{server.server_port}/'
STYLES=''.join(re.findall(r'<link rel="stylesheet"[^>]+>',(ROOT/'index.html').read_text()))
FIXTURE='<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">'+STYLES+'</head><body></body></html>'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox'])
 for width,height,lang in [(1200,940,'en'),(393,852,'ar')]:
  p=b.new_page(viewport={'width':width,'height':height},has_touch=width<1000)
  errors=[];external=[]
  p.on('pageerror',lambda e:errors.append(e.stack or str(e)))
  def route(r):
   if r.request.url==URL:r.fulfill(status=200,content_type='text/html',body=FIXTURE)
   elif r.request.url.startswith(URL) and '/api/' not in r.request.url and r.request.method in ('GET','HEAD'):r.continue_()
   else:external.append(r.request.url);r.abort()
  p.route('**/*',route);p.goto(URL,wait_until='domcontentloaded')
  p.evaluate("""async(lang)=>{
    const {planOptions}=await import('/planner.mjs'),{proposalContract}=await import('/ai-contract.mjs'),a=await import('/ai.mjs'),{mountDesignerPanel}=await import('/designer-panel.mjs');
    let project=planOptions({kind:'kitchen',w:5000,d:4000,h:2700,style:'warm'})[0].project;
    const f=window.__portfolio={project,initial:a.projectRevision(project),calls:0,choices:[],previews:[],applies:0};
    const status={source:'fixture',model:'test-only',enabled:true,adultAuthenticated:true,consented:true,remaining:3};
    f.panel=mountDesignerPanel({testOnly:true,getProject:()=>f.project,getLanguage:()=>lang,
     service:{status:async()=>({...status}),proposal:async request=>{
       f.calls++;const c=proposalContract(f.project,request.scope),options=[];
       const wanted=['warm-luxury','minimal','luxury'],topology=['island','U-shape','galley'],text=lang==='ar'?['جزيرة محورية لتبادل الحديث مع مناطق عمل مرتبة.','توزيع بثلاثة جدران لتخزين عملي وتناسق هادئ.','ممر عمل متوازٍ بخامات متوازنة ووضوح وظيفي.']:['A social island anchors the room with coordinated working zones.','A continuous pantry composition gives practical storage a calm rhythm.','A parallel culinary studio emphasizes focused preparation with rich accents.'];
       for(let i=0;i<3;i++){const v=c.context.layoutCandidates.find(x=>x.style===wanted[i]&&x.topology===topology[i]);if(!v)throw Error('No distinct option');const single=proposalContract(f.project,{allowRemove:true}).read({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{layoutCandidate:v.id,edits:[],explanation:text[i]}}}]}});const target=single.review.project.pieces[0];const finish=target.finish==='white'?'oak':'white';options.push({layoutCandidate:v.id,edits:[{op:'update',id:'selected-piece-1',patch:{finish}}],explanation:text[i]});}
       const r=c.read({message:{role:'assistant',tool_calls:[{type:'function',function:{name:'propose_design',arguments:{edits:[],explanation:'',options}}}]}});
       f.choices=r.alternatives;status.remaining--;return {source:'fixture',model:'test-only',remaining:status.remaining,alternatives:r.alternatives.map(x=>({proposal:x.envelope,review:x.review}))};
     }},onPrepare:proposal=>a.validateProposal(f.project,proposal),onPreview:async candidate=>{f.previews.push(a.projectRevision(candidate));return true;},onApply:(proposal,review)=>{f.applies++;f.project=a.approveProposal(f.project,proposal,review).project;return true;}});
    document.body.replaceChildren(f.panel);document.body.style.display='block';f.panel.style.margin='12px';document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  }""",lang)
  p.locator('.designer-refresh').click();p.wait_for_function("!document.querySelector('.designer-request').disabled")
  assert p.locator('input[name=compareLayouts]').is_disabled()
  p.locator('input[name=allowRemove]').check();assert p.locator('input[name=compareLayouts]').is_enabled()
  p.locator('input[name=compareLayouts]').check();p.locator('.designer-prompt').fill('Compare three distinct fictional kitchen designs' if lang=='en' else 'قارن ثلاثة تصاميم مختلفة لمطبخ تجريبي')
  p.locator('.designer-request').click()
  p.locator('.designer-option').first.wait_for();assert p.locator('.designer-option').count()==3
  assert p.evaluate('__portfolio.calls===1&&__portfolio.applies===0')
  assert p.locator('.designer-option').first.get_attribute('aria-pressed')=='true'
  assert p.locator('.designer-apply').is_disabled()
  p.locator('.designer-options').screenshot(path=str(PROOF/f'comparison-ui-{lang}.png'))
  p.locator('.designer-preview').click();assert p.locator('.designer-apply').is_enabled()
  p.locator('.designer-option').nth(1).click();assert p.locator('.designer-option').nth(1).get_attribute('aria-pressed')=='true'
  assert p.locator('.designer-apply').is_disabled()
  p.locator('.designer-preview').click();assert p.locator('.designer-apply').is_enabled()
  if lang=='en':
   # Render the exact validated candidates, not generated photography.
   results=p.evaluate("""async()=>{const {renderPhotographicPreview}=await import('/pbr.mjs');return __portfolio.choices.map(x=>({data:renderPhotographicPreview(x.review.project,{width:720,height:480,view:'room'}),estimate:x.review.estimate.total,pieces:x.review.project.pieces.length,explanation:x.review.explanation}))}""")
   for i,r in enumerate(results):
    assert r['data'].startswith('data:image/png;base64,')
    (PROOF/f'option-{i+1}.png').write_bytes(base64.b64decode(r['data'].split(',')[1]))
   import json
   (PROOF/'measured-results.json').write_text(json.dumps([{k:v for k,v in r.items() if k!='data'} for r in results],indent=2))
  p.locator('.designer-apply').click();assert p.evaluate('__portfolio.calls===1&&__portfolio.applies===1')
  assert p.locator('.designer-options').is_hidden()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not external and not errors,(external,errors)
  print('PASS',lang,'three distinct measured alternatives, one scripted request, preview reset on selection, explicit apply',flush=True)
  p.close()
 b.close()
server.shutdown()
