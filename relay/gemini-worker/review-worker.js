// Staging-only password gate. All requests enter this Worker before assets.
import worker from './worker.js';
import { takePublicQuota } from './public-session.js';
export { PublicQuota } from './worker.js';
export const REVIEW_ORIGIN = 'https://elka-gemini-v15.talia-kasissieh.workers.dev';
const COOKIE = '__Host-elka-review', TTL = 1800, MAX_LOGIN = 4096;
const enc = new TextEncoder();
// Native same-origin form POSTs need their real Origin; no cross-origin referrer is sent.
const fixedHeaders = {'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow','X-ELKA-Review-Revision':'v15-furniture-workspace-10'};
const error = (status, code) => Response.json({error:'V15 review access required',code}, {status,headers:fixedHeaders});
function privateResponse(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(fixedHeaders)) headers.set(key,value);
  headers.delete('CDN-Cache-Control'); headers.delete('Cloudflare-CDN-Cache-Control'); headers.delete('Set-Cookie');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
function loginPage(status=200, failed=false) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ELKA V15 private review</title><main><h1>ELKA V15 private review</h1><p>Authorized adult reviewer only. Enter the private review password. <span lang="ar" dir="rtl">للمراجع البالغ المصرّح له فقط. أدخل كلمة مرور المراجعة الخاصة.</span></p>${failed ? '<p role="alert">Sign-in unsuccessful. Check the password. <span lang="ar">تعذّر تسجيل الدخول. تحقق من كلمة المرور.</span></p>' : ''}<form method="post" action="/review/login"><label>Review password / كلمة المرور <input name="password" type="password" autocomplete="current-password" required maxlength="512"></label><button type="submit">Sign in / تسجيل الدخول</button></form></main></html>`,
    {status,headers:{...fixedHeaders,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
const redirect = (location,cookie) => new Response(null,{status:303,headers:{...fixedHeaders,Location:location,...(cookie?{'Set-Cookie':cookie}:{})}});
const cookie = (value,age) => COOKIE+'='+value+'; Max-Age='+age+'; Path=/; HttpOnly; Secure; SameSite=Strict';
const hmacKey = (raw,usage) => crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,usage);
const hex = bytes => Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const unhex = value => Uint8Array.from(value.match(/../g),x=>parseInt(x,16));
function validConfig(env) {
  return typeof env.V15_REVIEW_PASSWORD==='string' && env.V15_REVIEW_PASSWORD.length>=32 &&
    env.V15_REVIEW_PASSWORD.length<=512 && typeof env.PUBLIC_SESSION_SECRET==='string' &&
    env.PUBLIC_SESSION_SECRET.length>=32 && env.PUBLIC_SESSION_SECRET!==env.V15_REVIEW_PASSWORD;
}
async function key(env) {
  const root = await hmacKey(enc.encode(env.PUBLIC_SESSION_SECRET),['sign']);
  const derived = await crypto.subtle.sign('HMAC',root,enc.encode(JSON.stringify(['elka-v15-private-review',env.V15_REVIEW_PASSWORD,REVIEW_ORIGIN])));
  return hmacKey(derived,['sign','verify']);
}
async function issue(env) {
  const unsigned = crypto.randomUUID()+'.'+(Math.floor(Date.now()/1000)+TTL);
  return unsigned+'.'+hex(await crypto.subtle.sign('HMAC',await key(env),enc.encode('cookie:'+unsigned)));
}
async function authenticated(request,env) {
  const header=request.headers.get('Cookie')||'';
  if(header.length>4096) return false;
  const matches=header.split(';').map(s=>s.trim()).filter(s=>s.split('=')[0].trim()===COOKIE);
  if(matches.length!==1) return false;
  const value=matches[0].slice(COOKIE.length+1);
  if(!/^[a-f0-9-]{36}\.\d{10}\.[a-f0-9]{64}$/.test(value)) return false;
  const [id,expiry,signature]=value.split('.');
  const now=Math.floor(Date.now()/1000);
  if(Number(expiry)<=now || Number(expiry)>now+TTL) return false;
  return crypto.subtle.verify('HMAC',await key(env),unhex(signature),enc.encode('cookie:'+id+'.'+expiry));
}
async function passMatches(env,password) {
  const signing=await key(env);
  const provided=await crypto.subtle.sign('HMAC',signing,enc.encode('password:'+password));
  return crypto.subtle.verify('HMAC',signing,provided,enc.encode('password:'+env.V15_REVIEW_PASSWORD));
}
async function rateAllowed(request,env) {
  if(typeof env.RATE_LIMITER?.limit!=='function') return null;
  try {
    const visitor=request.headers.get('CF-Connecting-IP')||'unknown';
    const signing=await key(env);
    const pseudonym=hex(await crypto.subtle.sign('HMAC',signing,enc.encode('login-ip:'+visitor))).slice(0,24);
    const result=await env.RATE_LIMITER.limit({key:'review-login:ip:'+pseudonym});
    if(result?.success!==true) return result?.success===false ? false : null;
    const shared=await env.RATE_LIMITER.limit({key:'review-login:shared'});
    if(shared?.success!==true) return shared?.success===false ? false : null;
    // Persistent minute-window counters are distinct from session and generation quotas.
    const global=await takePublicQuota(env,'review_login',pseudonym);
    return global?.allowed===true ? true : global?.allowed===false ? false : null;
  } catch {return null;}
}
async function loginBody(request) {
  if((request.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/x-www-form-urlencoded') return null;
  if(Number(request.headers.get('Content-Length')||0)>MAX_LOGIN || !request.body) return null;
  const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,text='';
  try {
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
      if(size>MAX_LOGIN){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}
    text+=decoder.decode();
    const params=new URLSearchParams(text);
    const passwords=params.getAll('password');
    return passwords.length===1 && [...params.keys()].length===1 && passwords[0].length<=512 ? passwords[0] : null;
  } catch {return null;}
}
const samePost = request => request.method==='POST' && request.headers.get('Origin')===REVIEW_ORIGIN &&
  !['cross-site','same-site'].includes(request.headers.get('Sec-Fetch-Site'));
export function normalizeReviewRequest(request) {
  const url=new URL(request.url);
  if(url.origin!==REVIEW_ORIGIN || !url.pathname.startsWith('/api/')) return null;
  const origin=request.headers.get('Origin');
  if(origin && origin!==REVIEW_ORIGIN) return null;
  const site=request.headers.get('Sec-Fetch-Site');
  if(site==='cross-site'||site==='same-site') return null;
  if(!['GET','HEAD'].includes(request.method)&&!origin) return null;
  if(!origin&&site!=='same-origin') return null;
  const headers=new Headers(request.headers);
  headers.set('Origin',REVIEW_ORIGIN); headers.delete('Cookie');
  return new Request(request,{headers});
}
export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if(url.origin!==REVIEW_ORIGIN) return error(403,'origin');
    if(!validConfig(env)) return error(503,'review_not_configured');
    if(url.pathname==='/review/login') {
      if(request.method==='GET') return loginPage();
      if(!samePost(request)) return error(403,'origin');
      const allowed=await rateAllowed(request,env);
      if(allowed===null) return error(503,'review_unavailable');
      if(!allowed) return new Response('Try again later.',{status:429,headers:{...fixedHeaders,'Retry-After':'60'}});
      const password=await loginBody(request);
      if(password===null) return error(400,'invalid_request');
      if(!await passMatches(env,password)) return loginPage(401,true);
      return redirect('/',cookie(await issue(env),TTL));
    }
    let ok=false;
    try{ok=await authenticated(request,env);}catch{return error(503,'review_unavailable');}
    if(url.pathname==='/review/logout'){
      if(!samePost(request)) return error(403,'origin');
      return redirect('/review/login',cookie('',0));
    }
    if(!ok) return url.pathname==='/' && request.method==='GET' ? redirect('/review/login') : error(401,'review_required');
    if(url.pathname.startsWith('/api/')){
      const normalized=normalizeReviewRequest(request);
      if(!normalized) return error(403,'origin');
      return privateResponse(await worker.fetch(normalized,{...env,ALLOWED_ORIGINS:REVIEW_ORIGIN},ctx));
    }
    if(!['GET','HEAD'].includes(request.method)) return error(405,'method');
    if(typeof env.ASSETS?.fetch!=='function')return error(503,'review_unavailable');
    const headers=new Headers(request.headers);headers.delete('Cookie');
    return privateResponse(await env.ASSETS.fetch(new Request(request,{headers})));
  }
};
