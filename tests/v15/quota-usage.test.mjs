import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {PublicQuota,takePublicQuota,getPublicUsage} from '../../relay/gemini-worker/public-session.js';
function fixture(env){
  const db=new DatabaseSync(':memory:');
  const storage={sql:{exec(q,...params){const s=db.prepare(q);return q.startsWith('SELECT')?{toArray:()=>s.all(...params)}:s.run(...params)}},transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}};
  const instance=new PublicQuota({storage},env);
  env.PUBLIC_QUOTA={idFromName:x=>x,get:()=>({fetch:(...a)=>instance.fetch(new Request(...a))})};
  const take=(visitor='v',session='s',provider='workers-ai')=>takePublicQuota(env,provider,visitor,session);
  const read=(visitor='v',session='s')=>getPublicUsage(env,visitor,session,['workers-ai']);
  const rows=()=>db.prepare('select bucket,expires,count from limits order by bucket').all();
  return {db,take,read,rows};
}
test('legacy cap and codes persist; V2 lifts cap without clearing reservations',async()=>{
  const env={PUBLIC_REQUESTS_PER_DAY:'16',PUBLIC_REQUESTS_PER_VISITOR:'16',PUBLIC_WORKERS_AI_PER_DAY:'16'};const f=fixture(env);
  try{for(let i=0;i<3;i++)assert.equal((await f.take()).allowed,true);assert.equal((await f.take()).code,'provider_quota');env.REVIEW_QUOTA_V2='true';const q=await f.read();assert.equal(q.global.used,3);assert.equal(q.providers['workers-ai'].used,3);assert.equal(q.global.cap,16);assert.equal(q.providers['workers-ai'].remaining,13);const before=f.rows();await f.read();assert.deepEqual(f.rows(),before);for(let i=0;i<13;i++)assert.equal((await f.take('v','s'+i)).allowed,true);const denied=await f.take('v','new');assert.equal(denied.code,'local_global_quota');assert.equal(denied.cap,16);assert.equal(denied.remaining,0);assert.equal(denied.resetAt,q.resetAt);assert.ok(denied.retryAfter>0&&denied.retryAfter<=86400);assert.equal((await f.read()).global.remaining,0);}finally{f.db.close()}
});
test('V2 provider, visitor and session denial codes and caps are independent',async()=>{
  const provider=fixture({REVIEW_QUOTA_V2:'true',PUBLIC_REQUESTS_PER_DAY:'16',PUBLIC_REQUESTS_PER_VISITOR:'16',PUBLIC_WORKERS_AI_PER_DAY:'2'});const visitor=fixture({REVIEW_QUOTA_V2:'true',PUBLIC_REQUESTS_PER_DAY:'16',PUBLIC_REQUESTS_PER_VISITOR:'2',PUBLIC_WORKERS_AI_PER_DAY:'16'});const session=fixture({REVIEW_QUOTA_V2:'true',PUBLIC_REQUESTS_PER_DAY:'999',PUBLIC_REQUESTS_PER_VISITOR:'999',PUBLIC_WORKERS_AI_PER_DAY:'999'});
  try{for(let i=0;i<2;i++){await provider.take();await visitor.take()}assert.equal((await provider.take()).code,'local_provider_quota');assert.equal((await visitor.take()).code,'local_visitor_quota');assert.equal((await provider.read()).providers['workers-ai'].remaining,0);assert.equal((await visitor.read()).visitor.remaining,0);for(let i=0;i<6;i++)await session.take();const x=await session.take();assert.equal(x.code,'local_session_rate');assert.ok(x.retryAfter<=60);const q=await session.read();assert.equal(q.session.remaining,0);assert.equal(q.global.cap,16);assert.equal(q.visitor.cap,16);assert.equal(q.providers['workers-ai'].cap,16);}finally{provider.db.close();visitor.db.close();session.db.close()}
});
test('usage does not count attempts or reset prior counters; UTC rollover is truthful',async()=>{
  const original=Date.now,day=Date.UTC(2026,11,23);let now=day+86399000;Date.now=()=>now;const f=fixture({REVIEW_QUOTA_V2:'true',PUBLIC_REQUESTS_PER_DAY:'3',PUBLIC_REQUESTS_PER_VISITOR:'3',PUBLIC_WORKERS_AI_PER_DAY:'3'});
  try{await f.take();let q=await f.read();assert.equal(q.resetAt,day+86400000);assert.equal(q.global.used,1);const before=f.rows();now+=2000;q=await f.read();assert.equal(q.global.used,0);assert.equal(q.global.remaining,3);assert.deepEqual(f.rows(),before);assert.equal(q.resetAt,day+172800000);await f.take();assert.equal((await f.read()).global.used,1);}finally{Date.now=original;f.db.close()}
});
