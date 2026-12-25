// Unit tests for the Gemini relay. Google is never called: fetch is replaced by a recorder.
// Run: node --test relay/gemini-worker/worker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { redact, schema, toGemini, fromGemini, resetBuckets, resetHealth } from './worker.js';

const KEY = 'test-key-never-leaves-the-relay';
const ORIGIN = 'https://taliakasissieh.github.io';
const env = (extra = {}) => ({ GEMINI_API_KEY: KEY, ...extra });
let calls = [];
function mockFetch(responder) {
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init, body: init.body ? JSON.parse(init.body) : null });
    return responder(String(url), init, calls.length);
  };
}
const ok = data => new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } });
const status = (code, data = { error: { message: 'provider detail ' + KEY } }) => new Response(JSON.stringify(data), { status: code });
const reply = parts => ok({ candidates: [{ content: { role: 'model', parts } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } });
const tools = [
  { type: 'function', function: { name: 'get_project_summary', description: 'summary', parameters: { type: 'object', properties: {} } } },
  { type: 'function', function: { name: 'adjust_price_level', description: 'step', parameters: { type: 'object', properties: { direction: { type: 'number', enum: [-1, 1] } }, required: ['direction'] } } },
  { type: 'function', function: { name: 'update_requirements', description: 'req', parameters: { type: 'object', properties: { layout: { type: 'string', enum: ['L', 'U'] }, appliances: { type: 'object', properties: { hob: { type: 'boolean' } } } } } } },
];
function post(body, { origin = ORIGIN, ip = '203.0.113.7', country = 'JO', headers = {} } = {}) {
  const r = new Request('https://elka-gemini.example.workers.dev/api/agent/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}), 'CF-Connecting-IP': ip, ...headers }, body: JSON.stringify(body) });
  Object.defineProperty(r, 'cf', { value: { country } });
  return r;
}
const health = (origin = ORIGIN) => { const r = new Request('https://elka-gemini.example.workers.dev/api/health', { headers: origin ? { Origin: origin } : {} }); Object.defineProperty(r, 'cf', { value: { country: 'JO' } }); return r; };
const convo = [
  { role: 'system', content: 'You are the ELKA designer.' },
  { role: 'assistant', content: 'Welcome to ELKA.' },
  { role: 'user', content: 'An L-shaped kitchen please, call me on +962 79 123 4567 or sara@example.com' },
];
test.beforeEach(() => { resetBuckets(); resetHealth(); });

test('health reports not configured without a key and never calls Google', async () => {
  mockFetch(() => { throw new Error('must not call'); });
  const r = await worker.fetch(health(), {});
  const j = await r.json();
  assert.equal(j.ok, false); assert.equal(j.reason, 'not_configured'); assert.equal(calls.length, 0);
});

test('health verifies the key with models.get (no generate quota) and hides the key', async () => {
  mockFetch(() => ok({ name: 'models/gemini-3.5-flash-lite' }));
  const r = await worker.fetch(health(), env());
  const text = await r.text(), j = JSON.parse(text);
  assert.equal(j.ok, true); assert.equal(j.verified, true); assert.equal(j.provider, 'gemini'); assert.equal(j.model, 'gemini-3.5-flash-lite');
  assert.match(calls[0].url, /models\/gemini-3\.5-flash-lite$/); assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[0].init.headers['x-goog-api-key'], KEY); assert.ok(!calls[0].url.includes(KEY));
  assert.ok(!text.includes(KEY)); assert.equal(r.headers.get('Access-Control-Allow-Origin'), ORIGIN);
});

test('health reports a rejected key honestly', async () => {
  mockFetch(() => status(403));
  const j = await (await worker.fetch(health(), env())).json();
  assert.equal(j.ok, false); assert.equal(j.verified, false); assert.equal(j.reason, 'key_rejected');
});

test('other origins, missing origins, paid-only regions and missing access codes are refused', async () => {
  mockFetch(() => reply([{ text: 'hi' }]));
  assert.equal((await worker.fetch(post({ messages: convo, tools }, { origin: 'https://evil.example' }), env())).status, 403);
  assert.equal((await worker.fetch(post({ messages: convo, tools }, { origin: null }), env())).status, 403);
  assert.equal((await worker.fetch(post({ messages: convo, tools }, { country: 'DE' }), env())).status, 451);
  assert.equal((await worker.fetch(post({ messages: convo, tools }), env({ ACCESS_CODE: 'atelier' }))).status, 401);
  assert.equal((await worker.fetch(post({ messages: convo, tools }, { headers: { 'X-ELKA-Access': 'atelier' } }), env({ ACCESS_CODE: 'atelier' }))).status, 200);
  assert.equal(calls.length, 1);
});

test('preflight answers only the allowed origin', async () => {
  const pre = o => worker.fetch(new Request('https://x.workers.dev/api/agent/chat', { method: 'OPTIONS', headers: { Origin: o } }), env());
  assert.equal((await pre(ORIGIN)).status, 204);
  assert.equal((await pre('https://evil.example')).status, 403);
});

test('malformed requests are refused before Google is called', async () => {
  mockFetch(() => reply([{ text: 'x' }]));
  for (const bad of [{}, { messages: [], tools }, { messages: [{ role: 'hacker', content: 'x' }], tools }, { messages: convo, tools: [{ function: { name: 'bad name!' } }] }, { messages: [{ role: 'user', content: 5 }], tools }]) {
    const r = await worker.fetch(post(bad), env());
    assert.equal(r.status, 400, JSON.stringify(bad));
  }
  assert.equal(calls.length, 0);
});

test('conversation, tools, signatures and tool results are converted for generateContent', async () => {
  mockFetch(() => reply([{ text: 'Done: L-shaped.' }]));
  const messages = [...convo,
    { role: 'assistant', content: '', tool_calls: [{ id: 'fc_1', function: { name: 'update_requirements', arguments: { layout: 'L' } }, thought_signature: 'SIG123' }, { id: 'fc_2', function: { name: 'get_project_summary', arguments: '{}' } }] },
    { role: 'tool', tool_name: 'update_requirements', content: '{"ok":true,"at":1797175990885,"note":"email sara@example.com"}' },
    { role: 'tool', tool_name: 'get_project_summary', content: 'plain text result' }];
  const r = await worker.fetch(post({ messages, tools }), env());
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.message.content, 'Done: L-shaped.'); assert.deepEqual(j.message.tool_calls, []);
  const body = calls[0].body;
  assert.match(calls[0].url, /gemini-3\.5-flash-lite:generateContent$/);
  assert.match(body.systemInstruction.parts[0].text, /ELKA designer/);
  assert.match(body.systemInstruction.parts[0].text, /Welcome to ELKA/);
  assert.equal(body.contents[0].role, 'user');
  assert.ok(!JSON.stringify(body).includes('sara@example.com'), 'e-mail removed');
  assert.ok(!JSON.stringify(body).includes('123 4567'), 'phone removed');
  const model = body.contents[1];
  assert.equal(model.role, 'model'); assert.equal(model.parts[0].thoughtSignature, 'SIG123'); assert.equal(model.parts[0].functionCall.id, 'fc_1');
  assert.deepEqual(model.parts[1].functionCall.args, {});
  const results = body.contents[2];
  assert.equal(results.role, 'user'); assert.equal(results.parts.length, 2);
  assert.equal(results.parts[0].functionResponse.id, 'fc_1'); assert.equal(results.parts[0].functionResponse.response.ok, true);
  assert.equal(results.parts[0].functionResponse.response.at, 1797175990885, 'numbers inside JSON survive');
  assert.deepEqual(results.parts[1].functionResponse.response, { result: 'plain text result' });
  const decl = body.tools[0].functionDeclarations;
  assert.equal(decl[0].parameters, undefined, 'no empty object schema');
  assert.equal(decl[1].parameters.properties.direction.enum, undefined); assert.match(decl[1].parameters.properties.direction.description, /-1, 1/);
  assert.deepEqual(decl[2].parameters.properties.layout.enum, ['L', 'U']);
  assert.equal(body.toolConfig.functionCallingConfig.mode, 'AUTO');
});

test('Gemini rejects incomplete, interleaved or mismatched continuations before calling the provider', async () => {
  mockFetch(() => reply([{ text: 'Unexpected provider call' }]));
  const assistant = { role: 'assistant', content: '', tool_calls: [
    { id: 'fc_1', function: { name: 'update_requirements', arguments: { layout: 'L' } }, thought_signature: 'SIG123' },
    { id: 'elka_1', function: { name: 'get_project_summary', arguments: {} } },
  ] };
  const first = { role: 'tool', tool_name: 'update_requirements', tool_call_id: 'fc_1', content: '{"ok":true}' };
  const second = { role: 'tool', tool_name: 'get_project_summary', tool_call_id: 'elka_1', content: '{"ok":true}' };
  const malformed = [
    [...convo, assistant],
    [...convo, assistant, first],
    [...convo, assistant, { role: 'user', content: 'Skip the tool results' }, first, second],
    [...convo, assistant, { role: 'assistant', content: 'Pretend done' }, first, second],
    [...convo, assistant, { ...first, tool_call_id: 'wrong_id' }, second],
    [...convo, assistant, first, { ...second, tool_call_id: 'wrong_id' }],
    [assistant, first, second, { role: 'user', content: 'Start' }],
  ];
  for (const messages of malformed) {
    const r = await worker.fetch(post({ messages, tools }), env({ RATE_PER_MINUTE: '20' }));
    assert.equal(r.status, 400, JSON.stringify(messages));
    assert.equal((await r.json()).code, 'invalid_request');
  }
  assert.equal(calls.length, 0);
  const accepted = await worker.fetch(post({ messages: [...convo, assistant, first, second], tools }), env({ RATE_PER_MINUTE: '20' }));
  assert.equal(accepted.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.contents[1].parts[0].thoughtSignature, 'SIG123');
  assert.equal(calls[0].body.contents[2].parts[0].functionResponse.id, 'fc_1');
  assert.equal(calls[0].body.contents[2].parts[1].functionResponse.id, undefined, 'synthetic IDs stay local');
});

test('function calls come back in the ELKA contract with their signature', async () => {
  mockFetch(() => reply([{ functionCall: { id: 'c9', name: 'adjust_price_level', args: { direction: -1 } }, thoughtSignature: 'S2' }, { text: 'Trimming finishes.' }]));
  const j = await (await worker.fetch(post({ messages: convo, tools }), env())).json();
  assert.equal(j.message.tool_calls.length, 1);
  assert.deepEqual(j.message.tool_calls[0], { id: 'c9', type: 'function', function: { name: 'adjust_price_level', arguments: { direction: -1 } }, thought_signature: 'S2' });
  assert.equal(j.model, 'gemini-3.5-flash-lite');
});

test('unknown tools and malformed replies are rejected, never relayed', async () => {
  for (const parts of [[{ functionCall: { name: 'run_javascript', args: { code: 'alert(1)' } } }], [{ functionCall: { name: 'adjust_price_level', args: 'oops' } }], [], [{ text: '   ' }]]) {
    mockFetch(() => reply(parts));
    const r = await worker.fetch(post({ messages: convo, tools }), env());
    const j = await r.json();
    assert.equal(r.status, 502, JSON.stringify(parts)); assert.equal(j.code, 'invalid_response');
  }
  mockFetch(() => ok({ promptFeedback: { blockReason: 'SAFETY' } }));
  assert.equal((await (await worker.fetch(post({ messages: convo, tools }), env())).json()).code, 'blocked');
});

test('quota on the first model falls back to the next free model', async () => {
  mockFetch((url, init, n) => n === 1 ? status(429) : reply([{ text: 'From the fallback model.' }]));
  const j = await (await worker.fetch(post({ messages: convo, tools }), env())).json();
  assert.equal(j.model, 'gemini-3.1-flash-lite'); assert.equal(calls.length, 2);
});

test('quota on every model is reported as quota, without the provider body or the key', async () => {
  mockFetch(() => status(429));
  const r = await worker.fetch(post({ messages: convo, tools }), env({ GEMINI_FALLBACK_MODELS: 'gemini-3.1-flash-lite,gemini-3.6-flash' }));
  const text = await r.text();
  assert.equal(r.status, 429); assert.equal(JSON.parse(text).code, 'quota'); assert.equal(calls.length, 2);
  assert.ok(!text.includes(KEY)); assert.ok(!text.includes('provider detail'));
});

test('a rejected request is not retried on other models', async () => {
  mockFetch(() => status(400));
  const r = await worker.fetch(post({ messages: convo, tools }), env());
  assert.equal(r.status, 502); assert.equal((await r.json()).code, 'provider_rejected'); assert.equal(calls.length, 1);
});

test('timeouts and network failures are reported as such', async () => {
  mockFetch(() => { const e = new Error('t'); e.name = 'TimeoutError'; throw e; });
  const r = await worker.fetch(post({ messages: convo, tools }), env({ GEMINI_FALLBACK_MODELS: 'none-model' }));
  assert.equal(r.status, 504); assert.equal((await r.json()).code, 'timeout');
});

test('a device that sends too many requests is slowed down', async () => {
  mockFetch(() => reply([{ text: 'ok' }]));
  const e = env({ RATE_PER_MINUTE: '3' });
  for (let i = 0; i < 3; i++) assert.equal((await worker.fetch(post({ messages: convo, tools }), e)).status, 200);
  const r = await worker.fetch(post({ messages: convo, tools }), e);
  assert.equal(r.status, 429); assert.equal((await r.json()).code, 'rate');
  assert.equal((await worker.fetch(post({ messages: convo, tools }, { ip: '198.51.100.2' }), e)).status, 200, 'another device is not affected');
});

test('missing key on chat is reported, not hidden', async () => {
  mockFetch(() => { throw new Error('must not call'); });
  const r = await worker.fetch(post({ messages: convo, tools }), {});
  assert.equal(r.status, 503); assert.equal((await r.json()).code, 'not_configured');
});

test('helpers: redaction keeps measurements and prices, schema drops empty objects', () => {
  assert.equal(redact('Room 5600 x 2420 mm, budget 6,973 JOD, 2026-12-13'), 'Room 5600 x 2420 mm, budget 6,973 JOD, 2026-12-13');
  assert.equal(redact('call 0791234567'), 'call [number removed]');
  assert.equal(schema({ type: 'object', properties: {} }), null);
  assert.throws(() => toGemini([{ role: 'assistant', content: 'hello' }]));
  assert.throws(() => toGemini([{ role: 'user', content: 'x' }, { role: 'tool', tool_name: 'a', content: '{}' }]));
  assert.throws(() => fromGemini({ candidates: [{ content: { parts: [{ functionCall: { name: 'nope', args: {} } }] } }] }, new Set(['yes'])));
});

test('configured restricted deployment stays closed until the access secret exists', async () => {
  mockFetch(() => { throw new Error('must not call Gemini'); });
  const config = env({ REQUIRE_ACCESS_CODE: 'true' });
  const result = await worker.fetch(health(), config);
  assert.equal(result.status, 503);
  assert.equal((await result.json()).code, 'not_configured');
  assert.equal(calls.length, 0);
});

test('body size is bounded even without a Content-Length header', async () => {
  mockFetch(() => { throw new Error('must not call Gemini'); });
  const result = await worker.fetch(post({ messages: convo, tools, padding: 'é'.repeat(140_000) }), env());
  assert.equal(result.status, 413);
  assert.equal(calls.length, 0);
});

async function quotaFixture(config) {
  const { DatabaseSync } = await import('node:sqlite');
  const { PublicQuota } = await import('./public-session.js');
  const db = new DatabaseSync(':memory:');
  const storage = {
    sql: { exec(query, ...params) {
      const statement = db.prepare(query);
      if (query.startsWith('SELECT')) return { toArray: () => statement.all(...params) };
      statement.run(...params);
    } },
    transactionSync(fn) {
      db.exec('BEGIN');
      try {
        const result = fn();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const quota = new PublicQuota({ storage }, config);
  config.PUBLIC_QUOTA = { idFromName: name => name, get: () => ({ fetch: (...args) => quota.fetch(new Request(...args)) }) };
  const issue = ip => worker.fetch(new Request('https://relay.example/api/session', { method: 'POST', headers: { Origin: ORIGIN, 'CF-Connecting-IP': ip } }), config);
  return { db, issue };
}

test('review login counters are separate and enforce persistent minute limits', async () => {
  const { takePublicQuota } = await import('./public-session.js');
  const config = env({ PUBLIC_REQUESTS_PER_DAY: '1' });
  const { db } = await quotaFixture(config);
  try {
    for (let i=0;i<6;i++) assert.equal((await takePublicQuota(config,'review_login','reviewer')).allowed,true);
    assert.equal((await takePublicQuota(config,'review_login','reviewer')).allowed,false);
    for (let i=0;i<24;i++) assert.equal((await takePublicQuota(config,'review_login','visitor-'+i)).allowed,true);
    assert.equal((await takePublicQuota(config,'review_login','extra')).allowed,false);
    assert.equal((await takePublicQuota(config,'workers-ai','reviewer','session')).allowed,true);
    assert.equal((await takePublicQuota(config,'workers-ai','reviewer','session')).allowed,false);
  } finally { db.close(); }
});

test('public sessions need no showroom code, bind to the browser origin and consume quota before inference', async () => {
  mockFetch(() => reply([{ text: 'مرحباً، كيف أساعدك؟' }]));
  const config = env({ PUBLIC_SESSIONS: 'true', ACCESS_CODE: 'fixture-staff-only', PUBLIC_SESSION_SECRET: 'test-only-signing-key-at-least-32-chars', PUBLIC_REQUESTS_PER_DAY: '1' });
  const { db, issue } = await quotaFixture(config);
  const visitor = await issue('203.0.113.7');
  assert.equal(visitor.status, 200);
  const { token } = await visitor.json();
  const request = (value, ip) => post({ messages: convo, tools }, { ip, headers: { 'X-ELKA-Session': value } });
  assert.equal((await worker.fetch(request(token + 'a'), config)).status, 401);
  assert.equal((await worker.fetch(request(token, '203.0.113.8'), config)).status, 401);
  assert.equal((await worker.fetch(request(token), config)).status, 200);
  const second = await (await issue('203.0.113.8')).json();
  const denied = await worker.fetch(request(second.token, '203.0.113.8'), config);
  assert.equal(denied.status, 429);
  assert.equal((await denied.json()).code, 'quota');
  assert.ok(Number(denied.headers.get('Retry-After')) > 0);
  assert.equal(calls.length, 1);
  assert.equal((await worker.fetch(post({ messages: convo, tools }, { headers: { 'X-ELKA-Access': 'fixture-staff-only' } }), config)).status, 200);
  db.close();
});

test('invalid tool rounds do not consume the free public multi-provider quota', async () => {
  mockFetch(() => reply([{ text: 'Ready' }]));
  const config = env({
    PUBLIC_SESSIONS: 'true', MULTI_PROVIDER_ENABLED: 'true',
    PUBLIC_SESSION_SECRET: 'public-round-test-signing-key-at-least-32-chars',
    PUBLIC_REQUESTS_PER_DAY: '1',
  });
  const { db, issue } = await quotaFixture(config);
  try {
    const { token } = await (await issue('203.0.113.7')).json();
    const send = (messages, extra = {}) => worker.fetch(post({ messages, tools, cloudConsent: 'v14-multi-v1', ...extra }, {
      headers: { 'X-ELKA-Session': token },
    }), config);
    const incomplete = [...convo, { role: 'assistant', content: '', tool_calls: [
      { id: 'unfinished', function: { name: 'get_project_summary', arguments: {} } },
    ] }];
    const denied = await send(incomplete, { providerRoute: 'gemini:gemini-3.5-flash-lite' });
    assert.equal(denied.status, 400);
    assert.equal((await denied.json()).code, 'invalid_request');
    assert.equal(calls.length, 0);
    assert.equal((await send(convo)).status, 200, 'valid turn retains its generation allowance');
    assert.equal(calls.length, 1);
    const exhausted = await send(convo);
    assert.equal(exhausted.status, 429);
    assert.equal((await exhausted.json()).code, 'quota');
    assert.equal(calls.length, 1);
  } finally { db.close(); }
});

test('platform switches providers between turns and pins unsigned and signed continuations', async () => {
  let cfCalls = 0;
  const model = 'openai/gpt-oss-120b';
  const config = env({
    PUBLIC_SESSIONS: 'true',
    MULTI_PROVIDER_ENABLED: 'true',
    PUBLIC_SESSION_SECRET: 'platform-test-signing-key-at-least-32-chars',
    GROQ_FREE_ENABLED: 'true', GROQ_API_KEY: 'test-groq-key', WORKERS_AI_FREE_ENABLED: 'true',
    AI: { async run(name, body) {
      cfCalls++;
      assert.equal(name, '@cf/qwen/qwen3.8-27b');
      assert.equal(body.messages.find(message => message.role === 'user').content, 'An L-shaped kitchen please, call me on [number removed] or [email removed]');
      return { choices: [{ message: { content: 'المطبخ جاهز' } }] };
    } },
  });
  const { db, issue } = await quotaFixture(config);
  const { token } = await (await issue('203.0.113.7')).json();
  const send = (messages, extra = {}) => worker.fetch(post({ messages, tools, cloudConsent: 'v14-multi-v1', ...extra }, {
    headers: { 'X-ELKA-Session': token },
  }), config);

  // No prompt can reach any upstream before the separate cloud consent.
  mockFetch(() => status(429));
  assert.equal((await send(convo, { cloudConsent: undefined })).status, 403);
  assert.equal(calls.length, 0);
  config.GROQ_FREE_ENABLED = 'false';
  const cloud = await send(convo);
  config.GROQ_FREE_ENABLED = 'true';
  assert.equal(cloud.status, 200);
  assert.equal((await cloud.json()).provider, 'workers-ai');
  assert.equal(cfCalls, 1);

  mockFetch(url => url.includes('googleapis') ? status(429) : ok({ choices: [{ message: { content: null, tool_calls: [{
    id: 'call-1', type: 'function', function: { name: 'adjust_price_level', arguments: '{"direction":-1}' },
  }] } }] }));
  const result = await (await send(convo)).json();
  assert.equal(result.provider, 'groq');
  assert.equal(result.model, model);
  const continuation = [...convo, result.message, { role: 'tool', tool_name: 'adjust_price_level', content: '{"ok":true}' }];

  // Even though Gemini is now available, the unfinished Groq round remains on Groq.
  mockFetch((url) => url.includes('googleapis') ? reply([{ text: 'wrong provider' }]) : ok({ choices: [{ message: { content: 'Reduced the estimate.' } }] }));
  const continued = await (await send(continuation, { providerRoute: result.providerRoute })).json();
  assert.equal(continued.provider, 'groq');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.messages.at(-1).tool_call_id, 'call-1');
  assert.equal(calls[0].body.messages.at(-2).tool_calls[0].function.arguments, '{"direction":-1}');
  assert.match(calls[0].body.messages.find(m => m.role === 'user').content, /email removed/);
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-groq-key');

  // A fresh turn can return to Gemini with the same conversation and no provider-specific state.
  const fresh = [...convo, { role: 'assistant', content: 'Reduced the estimate.' }, { role: 'user', content: 'خلينا نكمل' }];
  assert.equal((await (await send(fresh)).json()).provider, 'gemini');
  assert.equal(calls.at(-1).body.contents.at(-1).parts[0].text, 'خلينا نكمل');

  // A signed Gemini continuation is never accepted by another provider.
  continuation[3].tool_calls[0].thought_signature = 'fixture-signed';
  const before = calls.length;
  assert.equal((await send(continuation, { providerRoute: result.providerRoute })).status, 400);
  assert.equal(calls.length, before);
  db.close();
});

test('exhausting per-provider allowances advances once, then stops without another upstream request', async () => {
  let cfCalls = 0;
  const config = env({
    PUBLIC_SESSIONS: 'true', MULTI_PROVIDER_ENABLED: 'true',
    PUBLIC_SESSION_SECRET: 'quota-test-signing-key-at-least-32-chars',
    GROQ_FREE_ENABLED: 'true', GROQ_API_KEY: 'test-only',
    WORKERS_AI_FREE_ENABLED: 'true', AI: { async run() { cfCalls++; return { response: 'Ready' }; } },
    PUBLIC_GEMINI_PER_DAY: '1', PUBLIC_GROQ_PER_DAY: '1', PUBLIC_WORKERS_AI_PER_DAY: '1',
  });
  const { db, issue } = await quotaFixture(config);
  const first = await (await issue('203.0.113.7')).json();
  const send = () => worker.fetch(post({ messages: convo, tools, cloudConsent: 'v14-multi-v1' }, { headers: { 'X-ELKA-Session': first.token } }), config);
  mockFetch(url => url.includes('googleapis') ? reply([{ text: 'Ready' }]) : ok({ choices: [{ message: { content: 'Ready' } }] }));
  const seen = [];
  for (let n = 0; n < 3; n++) seen.push((await (await send()).json()).provider);
  assert.deepEqual(seen, ['gemini', 'groq', 'workers-ai']);
  const denied = await send();
  assert.equal(denied.status, 429);
  assert.equal((await denied.json()).code, 'quota');
  assert.equal(calls.length, 2);
  assert.equal(cfCalls, 1);
  db.close();
});

test('origin-restricted readiness diagnoses configuration without quota or inference', async () => {
  let quotaCalls = 0, aiCalls = 0;
  const secret = 'private-readiness-test-signing-key-do-not-return';
  const config = env({
    PUBLIC_SESSIONS: 'true', MULTI_PROVIDER_ENABLED: 'true',
    PUBLIC_SESSION_SECRET: secret,
    GEMINI_FREE_ENABLED: 'false', GROQ_FREE_ENABLED: 'false',
    WORKERS_AI_FREE_ENABLED: 'true',
    AI: { run() { aiCalls++; throw new Error('No inference allowed'); } },
    PUBLIC_QUOTA: {
      idFromName() { quotaCalls++; throw new Error('No quota allowed'); },
      get() { quotaCalls++; throw new Error('No quota allowed'); },
    },
  });
  mockFetch(() => { throw new Error('No external fetch allowed'); });
  const request = (path = '/api/readiness', method = 'GET', origin = ORIGIN) =>
    new Request('https://relay.example' + path, { method, headers: origin ? { Origin: origin } : {} });
  const failures = [
    [{ PUBLIC_SESSIONS: 'false' }, 'public_sessions_disabled'],
    [{ PUBLIC_SESSION_SECRET: undefined }, 'session_secret_missing'],
    [{ PUBLIC_SESSION_SECRET: 'short' }, 'session_secret_invalid'],
    [{ PUBLIC_SESSION_SECRET: {} }, 'session_secret_invalid'],
    [{ PUBLIC_QUOTA: undefined }, 'quota_binding_missing'],
    [{ PUBLIC_QUOTA: {} }, 'quota_binding_missing'],
    [{ MULTI_PROVIDER_ENABLED: 'false' }, 'multi_provider_disabled'],
    [{ WORKERS_AI_FREE_ENABLED: 'false' }, 'workers_ai_disabled'],
    [{ WORKERS_AI_FREE_ENABLED: true }, 'workers_ai_disabled'],
    [{ AI: undefined }, 'workers_ai_binding_missing'],
    [{ AI: { run: true } }, 'workers_ai_binding_missing'],
    [{ WORKERS_AI_FREE_ENABLED: 'false', GROQ_FREE_ENABLED: 'true' }, 'groq_key_missing'],
    [{ WORKERS_AI_FREE_ENABLED: 'false', GEMINI_FREE_ENABLED: 'true', GEMINI_API_KEY: undefined }, 'gemini_key_missing'],
  ];
  for (const [override, reason] of failures) {
    const invalid = { ...config, ...override };
    const response = await worker.fetch(request(), invalid);
    assert.equal(response.status, 503);
    const body = await response.text();
    assert.deepEqual(JSON.parse(body), { ready: false, code: 'not_configured', reason });
    assert.ok(!body.includes(secret) && !body.includes('short') && !body.includes(KEY));
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    if (reason !== 'public_sessions_disabled') {
      const session = await worker.fetch(request('/api/session', 'POST'), invalid);
      assert.equal(session.status, 503);
      assert.equal((await session.json()).reason, reason);
      const health = await worker.fetch(request('/api/health'), invalid);
      assert.equal(health.status, 503);
      assert.equal((await health.json()).reason, reason);
    }
  }
  const ready = await worker.fetch(request(), config);
  assert.equal(ready.status, 200);
  assert.deepEqual(await ready.json(), { ready: true, code: 'configured' });
  for (const origin of ['', 'https://unrelated.example']) {
    const denied = await worker.fetch(request('/api/readiness', 'GET', origin), config);
    assert.equal(denied.status, 403);
    assert.equal((await denied.json()).code, 'origin');
  }
  assert.equal(quotaCalls, 0);
  assert.equal(aiCalls, 0);
  assert.equal(calls.length, 0);
});

test('Cloudflare-only review ignores accidental provider keys and caps all generations at three per day', async () => {
  let cfCalls = 0;
  const config = env({
    PUBLIC_SESSIONS: 'true', MULTI_PROVIDER_ENABLED: 'true',
    PUBLIC_SESSION_SECRET: 'review-test-signing-key-at-least-32-chars',
    GEMINI_FREE_ENABLED: 'false',
    GROQ_FREE_ENABLED: 'false', GROQ_API_KEY: 'accidental-fixture-key',
    WORKERS_AI_FREE_ENABLED: 'true', WORKERS_AI_MODEL: '@cf/qwen/qwen3.8-27b',
    AI: { async run(model) {
      assert.equal(model, '@cf/qwen/qwen3.8-27b');
      cfCalls++;
      return { response: 'Ready' };
    } },
    PUBLIC_REQUESTS_PER_DAY: '3', PUBLIC_REQUESTS_PER_VISITOR: '3',
    PUBLIC_WORKERS_AI_PER_DAY: '3',
  });
  const { db, issue } = await quotaFixture(config);
  try {
    const { token } = await (await issue('203.0.113.7')).json();
    // env() supplies a fixture Gemini key; neither external provider may be called.
    mockFetch(() => { throw new Error('Unexpected external provider fetch'); });
    const h = health();
    h.headers.set('CF-Connecting-IP', '203.0.113.7');
    h.headers.set('X-ELKA-Session', token);
    const status = await worker.fetch(h, config);
    assert.equal(status.status, 200);
    const report = await status.json();
    assert.deepEqual(report.providers, ['workers-ai']);
    assert.equal(report.verified, false);
    assert.equal(cfCalls, 0, 'health is not an inference');
    const send = () => worker.fetch(post({ messages: convo, tools, cloudConsent: 'v14-multi-v1' }, { headers: { 'X-ELKA-Session': token } }), config);
    for (let n = 0; n < 3; n++) {
      const result = await send();
      assert.equal(result.status, 200);
      assert.equal((await result.json()).provider, 'workers-ai');
    }
    const denied = await send();
    assert.equal(denied.status, 429);
    assert.equal((await denied.json()).code, 'quota');
    assert.equal(cfCalls, 3);
    assert.equal(calls.length, 0, 'neither Gemini health/inference nor Groq was called');

    // An accidental key cannot bypass the explicit disable switch in legacy mode either.
    const legacy = env({ GEMINI_FREE_ENABLED: 'false' });
    assert.equal((await (await worker.fetch(health(), legacy)).json()).ok, false);
    assert.equal((await worker.fetch(post({ messages: convo, tools }), legacy)).status, 503);
    assert.equal(calls.length, 0);
  } finally { db.close(); }
});

test('oversized Workers AI request fails before reserving limited generations', async () => {
  let called = 0;
  const config = env({ PUBLIC_SESSIONS:'true', MULTI_PROVIDER_ENABLED:'true',
    GEMINI_FREE_ENABLED:'false', GROQ_FREE_ENABLED:'false', WORKERS_AI_FREE_ENABLED:'true',
    PUBLIC_SESSION_SECRET:'test-secret-long-enough-for-oversize-fixture', PUBLIC_REQUESTS_PER_DAY:'1', RATE_PER_DAY:'3', REVIEW_FINAL_ONLY:'true',
    AI:{async run(){called++;return {response:'Ready'};}} });
  const {db,issue}=await quotaFixture(config);
  try {
    const {token}=await (await issue('203.0.113.7')).json();
    const send = messages => worker.fetch(post({messages,tools,cloudConsent:'v14-multi-v1'},{headers:{'X-ELKA-Session':token}}),config);
    for(let i=0;i<3;i++){
      const oversized = await send([{role:'system',content:'a'.repeat(20000)},{role:'user',content:'b'.repeat(20000)},{role:'user',content:'c'.repeat(10000)}]);
      assert.equal(oversized.status,413);
      assert.equal((await oversized.json()).code,'request_too_large');
      assert.match(oversized.headers.get('X-ELKA-Request-ID'),/^[a-f0-9-]{36}$/);
    }
    assert.equal(called,0);
    const normal=await send(convo);assert.equal(normal.status,200);assert.equal(called,1);
    const exhausted=await send(convo);assert.equal(exhausted.status,429);assert.equal((await exhausted.json()).code,'quota');assert.equal(called,1);assert.match(exhausted.headers.get('X-ELKA-Request-ID'),/^[a-f0-9-]{36}$/);
  } finally { db.close(); }
});
test('Cloudflare binding errors are safely categorized without exposing details',async()=>{
  const {classifyWorkersError,alternateChat}=await import('./alternatives.js');
  for(const [raw,code] of [
    [{code:3036,status:429},'provider_quota'],[{code:'3040',status:429},'provider_busy'],
    [{status:429},'provider_busy'],[{code:5035,status:403},'model_paid_only'],
    [{code:3007},'timeout'],[{status:408},'timeout'],[{code:3006},'request_too_large'],
    [{code:5028},'model_unavailable'],[{status:400},'provider_rejected'],
    [{message:'PRIVATE PROMPT / KEY'},'provider_unavailable']
  ]){
    assert.equal(classifyWorkersError(raw),code);
    const route={provider:'workers-ai',model:'@cf/qwen/qwen3.8-27b'};
    await assert.rejects(alternateChat({AI:{async run(){throw raw;}}},route,{messages:convo,tools},{redact,deepRedact:v=>v},100),
      e=>e.code===code && !e.message.includes('PRIVATE'));
  }
});

test('GLM staging trial batches tool calls and final-only continuation rejects extra calls',async()=>{
  const {alternateChat}=await import('./alternatives.js');
  const route={provider:'workers-ai',model:'@cf/zai-org/glm-4.7-flash'};
  const sent=[];
  const config=env({PUBLIC_SESSIONS:'true',MULTI_PROVIDER_ENABLED:'true',GEMINI_FREE_ENABLED:'false',
    GROQ_FREE_ENABLED:'false',WORKERS_AI_FREE_ENABLED:'true',WORKERS_AI_MODEL:route.model,REVIEW_FINAL_ONLY:'true',
    PUBLIC_SESSION_SECRET:'fixture-only-long-enough-review-secret',PUBLIC_REQUESTS_PER_DAY:'3',
    AI:{async run(model,payload){assert.equal(model,route.model);sent.push(payload);
      if(sent.length===1) return {choices:[{message:{tool_calls:[
        {id:'a',function:{name:'adjust_price_level',arguments:'{"direction":-1}'}},
        {id:'b',function:{name:'adjust_price_level',arguments:'{"direction":1}'}}
      ]}}]};
      if(sent.length===2) return {choices:[{message:{content:'Finished'}}]};
      return {choices:[{message:{tool_calls:[{id:'c',function:{name:'adjust_price_level',arguments:'{"direction":1}'}}]}}]};
    }}});
  const {db,issue}=await quotaFixture(config);
  try {
    const {token}=await (await issue('203.0.113.7')).json();
    const send=(messages,extra={})=>worker.fetch(post({messages,tools,cloudConsent:'v14-multi-v1',...extra},{headers:{'X-ELKA-Session':token}}),config);
    assert.equal((await send(convo,{finalOnly:true})).status,400);
    assert.equal((await send(convo,{finalOnly:'yes'})).status,400);
    assert.equal(sent.length,0);
    const first=await (await send(convo)).json();
    assert.equal(first.providerRoute,'workers-ai:'+route.model);
    assert.equal(first.message.tool_calls.length,2);
    assert.equal(sent[0].parallel_tool_calls,true);
    assert.equal(sent[0].max_completion_tokens,1200);
    assert.equal(sent[0].reasoning_effort,undefined);
    const continuation=[...convo,first.message,{role:'tool',tool_name:'adjust_price_level',content:'{"ok":true}'},{role:'tool',tool_name:'adjust_price_level',content:'{"ok":true}'}];
    const final=await send(continuation,{finalOnly:true,providerRoute:first.providerRoute});
    assert.equal(final.status,200);
    assert.equal((await final.json()).message.content,'Finished');
    assert.equal(sent[1].tool_choice,'none');
    assert.equal(sent[1].tools,undefined);
    assert.equal(sent[1].messages.at(-1).tool_call_id,'b');
    const extra=await send(continuation,{finalOnly:true,providerRoute:first.providerRoute});
    assert.equal(extra.status,502);
    assert.equal((await extra.json()).code,'invalid_response');
  } finally {db.close();}
});

test('Workers AI tool calls and matching results use the shared ELKA contract', async () => {
  const { alternateChat } = await import('./alternatives.js');
  const route = { provider: 'workers-ai', model: '@cf/qwen/qwen3.8-27b' };
  const sent = [];
  const config = { AI: { async run(model, payload) {
    assert.equal(model, route.model);
    sent.push(payload);
    if (sent.length > 1) return { choices: [{ message: { content: 'تم تعديل السعر.' } }] };
    return { choices: [{ message: { tool_calls: [{ id: 'cf-1', function: { name: 'adjust_price_level', arguments: '{"direction":-1}' } }] } }] };
  } } };
  const privacy = { redact, deepRedact: value => value };
  const first = await alternateChat(config, route, { messages: convo, tools }, privacy, 500);
  assert.equal(first.message.tool_calls[0].function.arguments.direction, -1);
  assert.deepEqual(sent[0].tools, tools);
  assert.equal(sent[0].reasoning_effort, 'low');
  assert.equal(sent[0].max_completion_tokens, 1200);
  assert.equal(sent[0].max_tokens, undefined);
  const messages = [...convo, first.message, { role: 'tool', tool_name: 'adjust_price_level', content: '{"ok":true}' }];
  const second = await alternateChat(config, route, { messages, tools }, privacy, 500);
  assert.equal(second.message.content, 'تم تعديل السعر.');
  assert.equal(sent[1].messages.at(-1).tool_call_id, 'cf-1');
  await assert.rejects(alternateChat(config, route, { messages: [...messages.slice(0,-1), { role: 'tool', tool_name: 'wrong', content: '{}' }], tools }, privacy, 500), { code: 'invalid_request' });
  assert.equal(sent.length, 2);
});

test('Workers AI timeout makes a single bounded request and rejects late output', async () => {
  const { alternateChat } = await import('./alternatives.js');
  let requests = 0, finish;
  const config = { AI: { run() { requests++; return new Promise(resolve => { finish = resolve; }); } } };
  const route = { provider: 'workers-ai', model: '@cf/qwen/qwen3.8-27b' };
  await assert.rejects(alternateChat(config, route, { messages: convo, tools },
    { redact, deepRedact: value => value }, 5), { code: 'timeout' });
  assert.equal(requests, 1);
  finish({ response: 'Late reply must not be applied' });
});

test('a signed Gemini continuation that times out stays on Gemini and preserves its signature', async () => {
  const config = env({
    PUBLIC_SESSIONS: 'true', MULTI_PROVIDER_ENABLED: 'true',
    PUBLIC_SESSION_SECRET: 'signed-fixture-key-at-least-32-chars',
    GROQ_FREE_ENABLED: 'true', GROQ_API_KEY: 'test-only',
  });
  const { db, issue } = await quotaFixture(config);
  const { token } = await (await issue('203.0.113.7')).json();
  const headers = { 'X-ELKA-Session': token };
  const send = (messages, extra = {}) => worker.fetch(post({ messages, tools, cloudConsent: 'v14-multi-v1', ...extra }, { headers }), config);
  mockFetch(() => reply([{ functionCall: { name: 'adjust_price_level', args: { direction: -1 } }, thoughtSignature: 'signed-fixture' }]));
  const first = await (await send(convo)).json();
  assert.equal(first.provider, 'gemini');
  mockFetch(() => { throw new DOMException('timeout fixture', 'TimeoutError'); });
  const result = await send([...convo, first.message, { role: 'tool', tool_name: 'adjust_price_level', content: '{"ok":true}' }], { providerRoute: first.providerRoute });
  assert.equal(result.status, 504);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /googleapis/);
  assert.equal(calls[0].body.contents.flatMap(item => item.parts).find(part => part.functionCall).thoughtSignature, 'signed-fixture');
  db.close();
});

test('V15 quota usage is read-only, same-account fallback counts both calls, and account exhaustion is distinct', async () => {
  const attempts=[];
  let behavior='busy';
  const config=env({PUBLIC_SESSIONS:'true',MULTI_PROVIDER_ENABLED:'true', REVIEW_QUOTA_V2:'true', REVIEW_FINAL_ONLY:'true',
    GEMINI_FREE_ENABLED:'false', GROQ_FREE_ENABLED:'false', WORKERS_AI_FREE_ENABLED:'true',
    WORKERS_AI_MODEL:'@cf/zai-org/glm-4.7-flash', WORKERS_AI_FALLBACK_MODEL:'@cf/google/gemma-4-26b-a4b-it',
    PUBLIC_SESSION_SECRET:'test-secret-32-plus-chars-review-quota-v2',
    PUBLIC_REQUESTS_PER_DAY:'16', PUBLIC_REQUESTS_PER_VISITOR:'16', PUBLIC_WORKERS_AI_PER_DAY:'16',
    AI:{async run(model){attempts.push(model);if(behavior==='account')throw {code:3036,status:429};
      if(behavior==='busy' && model.includes('glm'))throw {code:3040,status:429};
      return {response:'Ready'};}}});
  const {db,issue}=await quotaFixture(config);
  try {
    const {token}=await (await issue('203.0.113.7')).json();
    const usage=()=>worker.fetch(new Request('https://relay.example/api/usage',{headers:{Origin:ORIGIN,'X-ELKA-Session':token,'CF-Connecting-IP':'203.0.113.7'}}),config);
    assert.equal((await worker.fetch(new Request('https://relay.example/api/usage',{headers:{Origin:ORIGIN}}),config)).status,401);
    const initial=await (await usage()).json();assert.equal(initial.remaining,16);assert.equal(initial.providerUsage,'unknown');
    assert.equal(initial.resetAt,(Math.floor(Date.now()/86400000)+1)*86400000);
    assert.equal((await (await usage()).json()).remaining,16);assert.equal(attempts.length,0);
    const send=(messages=convo,extra={})=>worker.fetch(post({messages,tools,cloudConsent:'v14-multi-v1',...extra},{headers:{'X-ELKA-Session':token}}),config);
    const ok=await send();assert.equal(ok.status,200);const answer=await ok.json();
    assert.equal(answer.providerRoute,'workers-ai:@cf/google/gemma-4-26b-a4b-it');
    assert.equal(attempts.length,2);assert.equal((await (await usage()).json()).remaining,14);
    behavior='account';const denied=await send();const err=await denied.json();
    assert.equal(denied.status,429);assert.equal(err.code,'provider_quota');assert.equal(err.provider,'workers-ai');assert.equal(err.resetAt,initial.resetAt);
    assert.equal(attempts.length,3,'must not try second model when shared account quota exhausted');
    assert.equal((await (await usage()).json()).remaining,13,'existing reservation is retained');
    // Changing the local cap does not replace/reset the same UTC day rows.
    config.PUBLIC_REQUESTS_PER_DAY='3';
    const blocked=await send();const b=await blocked.json();
    assert.equal(blocked.status,429);assert.equal(b.code,'local_global_quota');assert.equal(b.resetAt,initial.resetAt);
    assert.equal(attempts.length,3);assert.equal((await (await usage()).json()).remaining,0);
  }finally{db.close();}
});

test('V15 review rejects malformed recursive schemas before generation reservation', async () => {
  let attempted=0;
  mockFetch(()=>{throw new Error('No external provider permitted');});
  const config=env({PUBLIC_SESSIONS:'true',MULTI_PROVIDER_ENABLED:'true',REVIEW_QUOTA_V2:'true',REVIEW_FINAL_ONLY:'true',
    GEMINI_FREE_ENABLED:'false',GROQ_FREE_ENABLED:'false',WORKERS_AI_FREE_ENABLED:'true',
    WORKERS_AI_MODEL:'@cf/zai-org/glm-4.7-flash', PUBLIC_SESSION_SECRET:'fixture-secret-for-schema-checks-only',
    PUBLIC_REQUESTS_PER_DAY:'3',PUBLIC_REQUESTS_PER_VISITOR:'3',PUBLIC_WORKERS_AI_PER_DAY:'3',RATE_PER_MINUTE:'30',
    AI:{async run(){attempted++;return {response:'Ready'};}}});
  const {db,issue}=await quotaFixture(config);
  try {
    const {token}=await (await issue('203.0.113.7')).json();
    const send=(definitions)=>worker.fetch(post({messages:convo,tools:definitions,cloudConsent:'v14-multi-v1'},{headers:{'X-ELKA-Session':token}}),config);
    const usage=()=>worker.fetch(new Request('https://relay.example/api/usage',{headers:{Origin:ORIGIN,'X-ELKA-Session':token,'CF-Connecting-IP':'203.0.113.7'}}),config);
    const schemas=[
      {type:'string',enum:{modern:'Modern',classic:'Classic'}},
      {type:'string',enum:'modern'},
      {type:'string',enum:[]},
      {type:'string',enum:['modern',1]},
      {type:'number',enum:[1,'-1']},
      {type:'object',properties:{a:{type:'string'}},required:'a'},
      {type:'object',properties:{a:{type:'string'}},required:['b']},
      {type:'object',properties:{a:{type:'string'}},required:['a','a']},
      {type:'object',properties:[]},
      {type:'object',properties:{nested:{type:'string',enum:{a:1}}}},
      {type:'array',items:{type:'string',enum:null}}
    ];
    for(const property of schemas){
      const defs=[{type:'function',function:{name:'fixture',parameters:{type:'object',properties:{spec:property}}}}];
      const r=await send(defs);assert.equal(r.status,400,JSON.stringify(property));
      assert.equal((await r.json()).code,'invalid_request');
    }
    assert.equal(attempted,0);assert.equal(calls.length,0);
    assert.equal((await (await usage()).json()).remaining,3);
    const valid=await send(tools);assert.equal(valid.status,200);assert.equal(attempted,1);
    assert.equal((await (await usage()).json()).remaining,2);
  }finally{db.close();}
});

test('V15 GLM/Gemma normalize only known structured operation/profile arrays to the legacy string contract', async()=>{
  const {alternateChat}=await import('./alternatives.js');
  const operations=[{op:'remove',id:'c1'}], profiles=[{who:'adult',items:{shirts:10}}];
  const definitions=[
    ...tools,
    ...['kitchen_edit','wardrobe_edit','wardrobe_plan'].map(name=>{
      const field=name==='wardrobe_plan'?'profiles':'ops';
      return {type:'function',function:{name,parameters:{type:'object',properties:{[field]:{type:'string'}},required:[field]}}};
    })
  ];
  const fixtures=[
    {model:'@cf/zai-org/glm-4.7-flash',raw:{choices:[{message:{content:null,tool_calls:[{id:'glm-1',function:{name:'kitchen_edit',arguments:JSON.stringify({ops:operations})}}]}}]},field:'ops',expect:operations},
    {model:'@cf/google/gemma-4-26b-a4b-it',raw:{response:'',tool_calls:[{name:'wardrobe_plan',arguments:{profiles}}]},field:'profiles',expect:profiles},
    {model:'@cf/google/gemma-4-26b-a4b-it',raw:{choices:[{message:{tool_calls:[{id:'gemma-1',function:{name:'wardrobe_edit',arguments:{ops:JSON.stringify(operations)}}}]}}]},field:'ops',expect:operations}
  ];
  const privacy={redact,deepRedact:v=>v};
  for(const {model,raw,field,expect} of fixtures){
    const config={REVIEW_QUOTA_V2:'true',AI:{async run(){return raw;}}};
    const out=await alternateChat(config,{provider:'workers-ai',model},{messages:convo,tools:definitions},privacy,100);
    const parsed=out.message.tool_calls[0].function.arguments;
    assert.equal(typeof parsed[field],'string');assert.deepEqual(JSON.parse(parsed[field]),expect);
  }
  // Do not silently coerce unrelated, invalid enum/numeric arguments.
  const wrong={REVIEW_QUOTA_V2:'true',AI:{async run(){return {tool_calls:[{name:'adjust_price_level',arguments:{direction:['-1']}}]};}}};
  await assert.rejects(alternateChat(wrong,{provider:'workers-ai',model:fixtures[0].model},{messages:convo,tools:definitions},privacy,100),
    {code:'invalid_response',responseReason:'argument_schema'});
});

test('V15 provider response recovery reserves each attempt, rejects invalid arguments, never replays a continuation',async()=>{
  const sent=[];
  let behavior='recover';
  const config=env({PUBLIC_SESSIONS:'true',MULTI_PROVIDER_ENABLED:'true',REVIEW_QUOTA_V2:'true',REVIEW_FINAL_ONLY:'true',
    GEMINI_FREE_ENABLED:'false',GROQ_FREE_ENABLED:'false',WORKERS_AI_FREE_ENABLED:'true',
    WORKERS_AI_MODEL:'@cf/zai-org/glm-4.7-flash',WORKERS_AI_FALLBACK_MODEL:'@cf/google/gemma-4-26b-a4b-it',
    PUBLIC_SESSION_SECRET:'fixture-secret-schema-recovery-only',PUBLIC_REQUESTS_PER_DAY:'8',
    PUBLIC_REQUESTS_PER_VISITOR:'8',PUBLIC_WORKERS_AI_PER_DAY:'8',RATE_PER_MINUTE:'30',
    AI:{async run(model,payload){
      sent.push({model,payload});
      if(behavior==='recover'&&sent.length===2) return {choices:[{message:{content:null,tool_calls:[{function:{name:'adjust_price_level',arguments:'{"direction":-1}'}}]}}]};
      if(behavior==='refusal')return {choices:[{finish_reason:'content_filter',message:{refusal:'private prompt'}}]};
      return {choices:[{message:{content:null,tool_calls:[{function:{name:'adjust_price_level',arguments:'{"direction":"private prompt"}'}}]}}]};
    }}});
  const {db,issue}=await quotaFixture(config);
  try {
    let {token}=await (await issue('203.0.113.7')).json();
    const send=(messages=convo,extra={})=>worker.fetch(post({messages,tools,cloudConsent:'v14-multi-v1',...extra},{headers:{'X-ELKA-Session':token}}),config);
    const usage=()=>worker.fetch(new Request('https://relay.example/api/usage',{headers:{Origin:ORIGIN,'X-ELKA-Session':token,'CF-Connecting-IP':'203.0.113.7'}}),config);
    const first=await send();assert.equal(first.status,200);const out=await first.json();
    assert.equal(sent.length,2);assert.equal(sent[0].model,sent[1].model);
    assert.deepEqual(sent[1].payload.chat_template_kwargs,{enable_thinking:false});
    assert.equal((await (await usage()).json()).remaining,6);
    assert.equal(out.message.tool_calls[0].function.arguments.direction,-1);
    const messages=[...convo,out.message,{role:'tool',tool_name:'adjust_price_level',tool_call_id:out.message.tool_calls[0].id,content:'{"ok":true}'}];
    const failed=await send(messages,{providerRoute:out.providerRoute});
    assert.equal(failed.status,502);const detail=await failed.text();assert.equal(JSON.parse(detail).reason,'argument_schema');
    assert.ok(!detail.includes('private prompt'));assert.equal(sent.length,3);
    assert.equal((await (await usage()).json()).remaining,5);
    behavior='bad';
    const exhaustedRetry=await send();assert.equal(exhaustedRetry.status,502);
    assert.equal(sent.length,5,'only one retry; no second model after malformed output');
    assert.equal((await (await usage()).json()).remaining,3);
    behavior='refusal';const refused=await send();assert.equal(refused.status,422);
    assert.equal((await refused.json()).reason,'refusal');assert.equal(sent.length,6);
    assert.equal((await (await usage()).json()).remaining,2);
    // A retry must not run when the first attempt exhausted the shared budget.
    behavior='bad';config.PUBLIC_REQUESTS_PER_DAY='7';
    ({token}=await (await issue('203.0.113.7')).json());
    const budget=await send();assert.equal(budget.status,429);
    assert.equal((await budget.json()).code,'local_global_quota');assert.equal(sent.length,7);
  } finally{db.close();}
});

test('V15 detects distinct response shape failures and makes fresh IDs for flat tool calls',async()=>{
  const {alternateChat}=await import('./alternatives.js');
  const route={provider:'workers-ai',model:'@cf/google/gemma-4-26b-a4b-it'};
  const privacy={redact,deepRedact:v=>v};
  const call={name:'adjust_price_level',arguments:{direction:-1}};
  const fixtures=[
    [null,'missing_message'],[{choices:[]},'missing_message'],
    [{response:{text:'bad'}},'invalid_content'],[{response:''},'empty_reply'],
    [{tool_calls:{}},'invalid_calls'],[{tool_calls:[{name:'unknown',arguments:{}}]},'unknown_tool'],
    [{tool_calls:[{...call,id:''}]},'invalid_tool_id'],[{tool_calls:[{...call,id:'repeat'},{...call,id:'repeat'}]},'duplicate_tool_id'],
    [{tool_calls:[{...call,arguments:'{"direction":'}]},'invalid_arguments'],
    [{choices:[{finish_reason:'length',message:{content:'partial final'}}]},'truncated']
  ];
  for(const [raw,reason] of fixtures){
    await assert.rejects(alternateChat({REVIEW_QUOTA_V2:'true',AI:{async run(){return raw;}}},route,{messages:convo,tools},privacy,100),
      {code:'invalid_response',responseReason:reason});
  }
  const config={REVIEW_QUOTA_V2:'true',AI:{async run(){return {tool_calls:[call]};}}};
  const first=await alternateChat(config,route,{messages:convo,tools},privacy,100);
  const continuation=[...convo,first.message,{role:'tool',tool_name:call.name,content:'{}'}];
  const second=await alternateChat(config,route,{messages:continuation,tools},privacy,100);
  assert.notEqual(first.message.tool_calls[0].id,second.message.tool_calls[0].id);
  const textParts=await alternateChat({REVIEW_QUOTA_V2:'true',AI:{async run(){return {choices:[{message:{content:[{type:'text',text:'Complete'}]}}]};}}},route,{messages:convo,tools},privacy,100);
  assert.equal(textParts.message.content,'Complete');
});

test('V15 reused provider IDs are safely namespaced across rounds, never within a batch',async()=>{
  const {alternateChat}=await import('./alternatives.js');
  const route={provider:'workers-ai',model:'@cf/zai-org/glm-4.7-flash'};
  const sent=[];
  const call={id:'call_0',function:{name:'adjust_price_level',arguments:'{"direction":-1}'}};
  let duplicate=false;
  const config={REVIEW_QUOTA_V2:'true',AI:{async run(model,payload){
    sent.push(payload);
    return sent.length===3?{choices:[{message:{content:'Final estimate'}}]}:
      {choices:[{message:{content:null,tool_calls:duplicate?[call,call]:[call]}}]};
  }}};
  const privacy={redact,deepRedact:v=>v};
  const result=id=>({role:'tool',tool_name:'adjust_price_level',tool_call_id:id,content:'{"ok":true}'});
  const first=await alternateChat(config,route,{messages:convo,tools},privacy,100);
  const id1=first.message.tool_calls[0].id;
  const continued=[...convo,first.message,result(id1)];
  const second=await alternateChat(config,route,{messages:continued,tools},privacy,100);
  const id2=second.message.tool_calls[0].id;
  assert.equal(id1,'call_0');assert.notEqual(id1,id2);
  assert.equal(second.message.tool_calls[0].function.arguments.direction,-1);
  const finalMessages=[...continued,second.message,result(id2)];
  const final=await alternateChat(config,route,{messages:finalMessages,tools,finalOnly:true},privacy,100);
  assert.equal(final.message.content,'Final estimate');
  assert.deepEqual(sent[2].messages.filter(m=>m.role==='tool').map(m=>m.tool_call_id),[id1,id2]);
  assert.deepEqual(sent[2].messages.filter(m=>m.tool_calls?.length).flatMap(m=>m.tool_calls.map(c=>c.id)),[id1,id2]);
  duplicate=true;
  await assert.rejects(alternateChat(config,route,{messages:continued,tools},privacy,100),
    {code:'invalid_response',responseReason:'duplicate_tool_id'});
});

test('V15 rejects duplicate incoming continuation IDs before reserving any inference',async()=>{
  const {validateRequest}=await import('./worker.js');
  const a={role:'assistant',content:'',tool_calls:[{id:'a',function:{name:'adjust_price_level',arguments:{direction:-1}}}]};
  const r={role:'tool',tool_name:'adjust_price_level',tool_call_id:'a',content:'{"ok":true}'};
  assert.doesNotThrow(()=>validateRequest({messages:[...convo,a,r],tools},true));
  assert.throws(()=>validateRequest({messages:[...convo,a,r,a,r],tools},true),/tool_call_id/);
  let attempts=0;
  const config=env({PUBLIC_SESSIONS:'true',MULTI_PROVIDER_ENABLED:'true',REVIEW_QUOTA_V2:'true',REVIEW_FINAL_ONLY:'true',
    GEMINI_FREE_ENABLED:'false',GROQ_FREE_ENABLED:'false',WORKERS_AI_FREE_ENABLED:'true',
    WORKERS_AI_MODEL:'@cf/zai-org/glm-4.7-flash', PUBLIC_SESSION_SECRET:'fixture-secret-reused-id-check-only',
    PUBLIC_REQUESTS_PER_DAY:'3',PUBLIC_REQUESTS_PER_VISITOR:'3',PUBLIC_WORKERS_AI_PER_DAY:'3',
    AI:{async run(){attempts++;return {response:'Ready'};}}});
  const {db,issue}=await quotaFixture(config);
  try{
    const {token}=await (await issue('203.0.113.7')).json();
    const response=await worker.fetch(post({messages:[...convo,a,r,a,r],tools,cloudConsent:'v14-multi-v1',providerRoute:'workers-ai:@cf/zai-org/glm-4.7-flash'},{headers:{'X-ELKA-Session':token}}),config);
    assert.equal(response.status,400);assert.equal((await response.json()).code,'invalid_request');assert.equal(attempts,0);
    const usage=await worker.fetch(new Request('https://relay.example/api/usage',{headers:{Origin:ORIGIN,'X-ELKA-Session':token,'CF-Connecting-IP':'203.0.113.7'}}),config);
    assert.equal((await usage.json()).remaining,3);
  }finally{db.close();}
});
