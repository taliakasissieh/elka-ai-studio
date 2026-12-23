/* Anonymous customer sessions and a deployment-wide, persistent free-tier budget. */
const encoder = new TextEncoder();
const lifetime = 30 * 60;
const tokenFormat = /^[0-9a-f-]{36}\.\d{10}\.[0-9a-f]{64}$/;
const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
const keyFor = secret => crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

function proofInput(unsigned, origin, visitor) {
  return encoder.encode(JSON.stringify([unsigned, origin, visitor]));
}

export async function issueSession(secret, origin, visitor, now = Date.now()) {
  const expires = Math.floor(now / 1000) + lifetime;
  const unsigned = crypto.randomUUID() + '.' + expires;
  const proof = await crypto.subtle.sign('HMAC', await keyFor(secret), proofInput(unsigned, origin, visitor));
  return { token: unsigned + '.' + hex(proof), expiresAt: expires * 1000 };
}

export async function verifySession(token, secret, origin, visitor, now = Date.now()) {
  if (!tokenFormat.test(token || '')) return null;
  const [id, expires, signature] = token.split('.');
  if (Number(expires) * 1000 <= now) return null;
  const bytes = Uint8Array.from(signature.match(/../g), byte => Number.parseInt(byte, 16));
  const valid = await crypto.subtle.verify('HMAC', await keyFor(secret), bytes, proofInput(id + '.' + expires, origin, visitor));
  return valid ? id : null;
}

const boundedLimit = (value, fallback, max) => {
  const limit = Number(value);
  return Number.isSafeInteger(limit) && limit >= 1 ? Math.min(limit, max) : fallback;
};
const PROVIDERS = ['gemini','groq','workers-ai'];
const defaults = {gemini:24,groq:12,'workers-ai':3};
const v2 = env => env.REVIEW_QUOTA_V2 === 'true';
const providerCap = (env, operation) => {
  const override = env['PUBLIC_' + operation.toUpperCase().replace('-', '_') + '_PER_DAY'];
  return v2(env) ? boundedLimit(override,3,16) : boundedLimit(override,defaults[operation],defaults[operation]);
};
const generationLimits = (env,visitor,session,day,minute) => {
  const nextDay=(day+1)*86400000,nextMinute=(minute+1)*60000,review=v2(env);
  return [
    [`google:${day}`,nextDay,review?boundedLimit(env.PUBLIC_REQUESTS_PER_DAY,3,16):boundedLimit(env.PUBLIC_REQUESTS_PER_DAY,40,300),review?'local_global_quota':'quota'],
    [`visitor:${visitor}:${day}`,nextDay,review?boundedLimit(env.PUBLIC_REQUESTS_PER_VISITOR,3,16):boundedLimit(env.PUBLIC_REQUESTS_PER_VISITOR,12,60),review?'local_visitor_quota':'rate'],
    [`session:${session}:${minute}`,nextMinute,6,review?'local_session_rate':'rate'],
  ];
};
const providerLimit=(env,operation,day)=>[`provider:${operation}:${day}`,(day+1)*86400000,providerCap(env,operation),v2(env)?'local_provider_quota':'provider_quota'];
async function quotaRequest(env,path,body){
  if(!env.PUBLIC_QUOTA)throw new Error('Missing public quota binding');
  const quota=env.PUBLIC_QUOTA.get(env.PUBLIC_QUOTA.idFromName('public-gemini'));
  const response=await quota.fetch('https://quota.internal/'+path,{method:'POST',body:JSON.stringify(body)});
  if(!response.ok)throw new Error('Public quota unavailable');
  return response.json();
}
export function takePublicQuota(env,operation,visitor,session=''){return quotaRequest(env,'take',{operation,visitor,session});}
export function getPublicUsage(env,visitor,session,operations=['workers-ai']){return quotaRequest(env,'usage',{visitor,session,operations});}
export class PublicQuota {
  constructor(state,env){this.storage=state.storage;this.env=env;this.sql=state.storage.sql;this.sql.exec('CREATE TABLE IF NOT EXISTS limits (bucket TEXT PRIMARY KEY, expires INTEGER NOT NULL, count INTEGER NOT NULL)');}
  async fetch(request){
    const {operation,visitor,session,operations}=await request.json();
    const now=Date.now(),minute=Math.floor(now/60000),day=Math.floor(now/86400000),nextMinute=(minute+1)*60000,nextDay=(day+1)*86400000;
    const base=generationLimits(this.env,visitor,session,day,minute),path=new URL(request.url).pathname;
    const count=bucket=>this.sql.exec('SELECT count FROM limits WHERE bucket = ?',bucket).toArray()[0]?.count||0;
    // Status never deletes or increments rows; only reads current time buckets.
    if(path==='/usage'){
      if(!Array.isArray(operations)||operations.some(p=>!PROVIDERS.includes(p))||typeof visitor!=='string'||typeof session!=='string')return Response.json({error:'Invalid usage request'},{status:400});
      const bucketInfo=([bucket,resetAt,cap])=>{const used=count(bucket);return {cap,used,remaining:Math.max(0,cap-used),resetAt};};
      const [global,visitorUsage,sessionUsage]=base.map(bucketInfo);
      const providers=Object.fromEntries([...new Set(operations)].map(p=>[p,bucketInfo(providerLimit(this.env,p,day))]));
      return Response.json({resetAt:nextDay,global,visitor:visitorUsage,session:sessionUsage,providers});
    }
    if(path!=='/take')return Response.json({error:'Unknown quota request'},{status:404});
    const limits=operation==='review_login'?[[`review-login:visitor:${visitor}:${minute}`,nextMinute,6,'rate'],[`review-login:shared:${minute}`,nextMinute,30,'rate']]:operation==='session'?[[`issue:${visitor}:${minute}`,nextMinute,6,'rate'],[`issue:${day}`,nextDay,300,'quota']]:base;
    if(PROVIDERS.includes(operation))limits.push(providerLimit(this.env,operation,day));
    const result=this.storage.transactionSync(()=>{
      this.sql.exec('DELETE FROM limits WHERE expires <= ?',now);
      for(const [bucket,expires,limit,code] of limits){if(count(bucket)>=limit)return {allowed:false,code,retryAfter:Math.ceil((expires-now)/1000),...(v2(this.env)?{resetAt:expires,remaining:0,cap:limit}:{})};}
      for(const [bucket,expires] of limits)this.sql.exec('INSERT INTO limits VALUES (?, ?, 1) ON CONFLICT(bucket) DO UPDATE SET count = count + 1',bucket,expires);
      return {allowed:true};
    });
    return Response.json(result);
  }
}
