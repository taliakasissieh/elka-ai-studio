import { alternateProviders, alternateChat, prepareAlternatePayload, providerError, safeResponseReason, matchesArguments } from './alternatives.js';
import { issueSession, verifySession, takePublicQuota, getPublicUsage } from './public-session.js';
export { PublicQuota } from './public-session.js';

/*
 * ELKA AI Studio — Gemini relay (Cloudflare Workers, Free plan).
 *
 * The static site on GitHub Pages cannot keep a secret, so this small Worker holds the Google AI Studio key
 * (secret GEMINI_API_KEY) and speaks the same contract as the showroom PC relay (showroom/server.py):
 *
 *   GET  /api/health      -> { ok, provider: 'gemini', model, verified, ollama: { ok, model } }
 *   POST /api/agent/chat  -> body { messages: [...], tools: [...] } (Ollama / OpenAI style)
 *                            reply { message: { role: 'assistant', content, tool_calls: [...] }, model }
 *
 * The page validates and applies every tool call itself (js/transactions.js). This relay never edits a design.
 * It never logs prompts, replies, keys or IP addresses, and it never returns provider error bodies.
 *
 * Configuration (Cloudflare dashboard → Worker → Settings → Variables and Secrets):
 *   GEMINI_API_KEY          secret, required. Never put it in this file, in GitHub or in the browser.
 *   GEMINI_MODEL            optional, default gemini-3.5-flash-lite
 *   GEMINI_FALLBACK_MODELS  optional, comma list tried when the first model is out of quota or unavailable
 *   ALLOWED_ORIGINS         optional, comma list, default https://taliakasissieh.github.io
 *   ACCESS_CODE             optional secret. When set, browsers must send it in the X-ELKA-Access header.
 *   RATE_PER_MINUTE         optional, default 10 requests per minute per visitor (best effort, per Worker instance)
 *   RATE_PER_DAY            optional, default 150 requests per day per visitor (best effort, per Worker instance)
 *   RATE_LIMITER            optional Workers rate-limiting binding (see wrangler.toml.example)
 */

export const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_FALLBACKS = 'gemini-3.1-flash-lite';
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const MAX_BODY = 256 * 1024;
const MAX_MESSAGES = 80;
const MAX_TOOLS = 80;
const MAX_TEXT = 24000;
const MAX_REPLY = 16000;
const MAX_CALLS = 12;
const TIMEOUT_MS = 24000;
// Google's terms do not allow the unpaid Gemini API for users in the EEA, Switzerland or the United Kingdom.
const PAID_ONLY = new Set(('AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH GB').split(' '));
const NAME = /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/;

/* ---------------- small helpers ---------------- */
const list = (value, fallback) => String(value || fallback || '').split(',').map(s => s.trim()).filter(Boolean);
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);

function corsHeaders(origin, env) {
  const allowed = list(env.ALLOWED_ORIGINS, 'https://taliakasissieh.github.io');
  const h = { 'Vary': 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
  if (origin && allowed.includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type, X-ELKA-Access, X-ELKA-Session';
    h['Access-Control-Max-Age'] = '600';
  }
  return h;
}
function json(status, data, headers) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
}

/* Personal details are not needed to design furniture, and the unpaid Gemini API must not receive them. */
export function redact(text) {
  const input = String(text);
  return (input.includes('@') ? input.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email removed]') : input)
    .replace(/(?:\+|00)?\d[\d\s().-]{7,}\d/g, m => (m.replace(/\D/g, '').length >= 9 ? '[number removed]' : m));
}

/* ---------------- rate limiting (best effort; Google's own free quota is the hard limit) ---------------- */
const buckets = new Map();
export function allow(key, perMinute, perDay, now = Date.now()) {
  let b = buckets.get(key);
  if (!b || now - b.day > 86400000) b = { day: now, dayCount: 0, minute: now, minuteCount: 0 };
  if (now - b.minute > 60000) { b.minute = now; b.minuteCount = 0; }
  if (b.minuteCount >= perMinute || b.dayCount >= perDay) { buckets.set(key, b); return false; }
  b.minuteCount++; b.dayCount++; buckets.set(key, b);
  if (buckets.size > 5000) buckets.delete(buckets.keys().next().value);
  return true;
}
export function resetBuckets() { buckets.clear(); }

async function visitorKey(request, secret) {
  // Public quota records use a keyed pseudonym instead of a raw address.
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const encoder = new TextEncoder();
  const input = encoder.encode('elka:network:' + ip);
  const key = secret && await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = key ? await crypto.subtle.sign('HMAC', key, input) : await crypto.subtle.digest('SHA-256', input);
  return [...new Uint8Array(digest).slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ---------------- request validation ---------------- */
// The isolated review passes OpenAI-style JSON Schema to Workers AI. Validate
// its actual schema shapes before reserving any generation, rather than silently
// removing constraints (which could let an invalid design instruction through).
function validateReviewSchema(s, depth = 0) {
  const fail = () => { throw new Error('tool schema'); };
  if (depth > 8 || !isObject(s) || !['object','string','number','integer','boolean','array'].includes(s.type)) fail();
  if (s.description !== undefined && typeof s.description !== 'string') fail();
  if (Object.hasOwn(s, 'enum')) {
    const matches = v => s.type === 'string' ? typeof v === 'string' : s.type === 'boolean' ? typeof v === 'boolean' :
      s.type === 'number' ? Number.isFinite(v) : s.type === 'integer' && Number.isInteger(v);
    if (!Array.isArray(s.enum) || !s.enum.length || s.enum.length > 512 || !s.enum.every(matches)) fail();
  }
  if (s.type === 'object') {
    if (!isObject(s.properties) || Object.keys(s.properties).length > 100) fail();
    if (s.required !== undefined && (!Array.isArray(s.required) || new Set(s.required).size !== s.required.length ||
        !s.required.every(k => typeof k === 'string' && Object.hasOwn(s.properties,k)))) fail();
    for (const property of Object.values(s.properties)) validateReviewSchema(property, depth+1);
  } else if (s.properties !== undefined || s.required !== undefined) fail();
  if (s.type === 'array') validateReviewSchema(s.items, depth+1);
  else if (s.items !== undefined) fail();
}
export function validateRequest(body, review = false) {
  if (!isObject(body)) throw new Error('body');
  const { messages, tools } = body;
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) throw new Error('messages');
  if (!Array.isArray(tools) || tools.length > MAX_TOOLS) throw new Error('tools');
  // Validate the entire tool round before reserving quota or contacting any
  // provider. A result must belong to the preceding assistant tool call.
  let pending = [];
  const reviewIds = new Set(), reviewCalls = [], reviewSchemas = new Map();
  let seenCustomer = false;
  for (const m of messages) {
    if (!isObject(m) || !['system', 'user', 'assistant', 'tool'].includes(m.role) || typeof m.content !== 'string' || m.content.length > MAX_TEXT) throw new Error('message');
    if (pending.length && m.role !== 'tool') throw new Error('unmatched tool result');
    if (m.role === 'user' && m.content.trim()) seenCustomer = true;
    if (m.tool_calls != null) {
      if (m.role !== 'assistant' || !Array.isArray(m.tool_calls) || m.tool_calls.length > MAX_CALLS) throw new Error('tool_calls');
      for (const c of m.tool_calls) {
        if (!isObject(c) || !isObject(c.function) || !NAME.test(c.function.name || '')) throw new Error('tool_call');
        if (review) {
          if (typeof c.id !== 'string' || !c.id || c.id.length > 256 || reviewIds.has(c.id)) throw new Error('tool_call_id');
          reviewIds.add(c.id); reviewCalls.push(c);
        }
      }
      if (m.tool_calls.length && !seenCustomer) throw new Error('tool_call');
      pending = m.tool_calls.slice();
    }
    if (m.role === 'tool') {
      const call = pending.shift();
      if (review && (!call || m.tool_call_id !== call.id || m.tool_name !== call.function.name)) throw new Error('unmatched tool result');
      if (!call || (m.tool_name != null && m.tool_name !== call.function.name) ||
          (m.tool_call_id != null && m.tool_call_id !== call.id)) throw new Error('unmatched tool result');
    }
  }
  if (pending.length) throw new Error('unmatched tool result');
  for (const t of tools) {
    const f = t && t.function;
    if (!isObject(f) || !NAME.test(f.name || '') || typeof (f.description || '') !== 'string' || (f.parameters != null && !isObject(f.parameters))) throw new Error('tool');
    if (review) {
      if (t.type !== 'function' || f.parameters?.type !== 'object') throw new Error('tool schema');
      validateReviewSchema(f.parameters);
      if (reviewSchemas.has(f.name)) throw new Error('duplicate tool');
      reviewSchemas.set(f.name,f.parameters);
    }
  }
  if (review) for (const call of reviewCalls) {
    const raw=call.function.arguments;
    let parsed;
    try { parsed=typeof raw==='string'?JSON.parse(raw):raw; } catch { throw new Error('tool arguments'); }
    if (!reviewSchemas.has(call.function.name) || !matchesArguments(parsed,reviewSchemas.get(call.function.name))) throw new Error('tool arguments');
  }
}

/* ---------------- Ollama / OpenAI style -> Gemini generateContent ---------------- */
const SCHEMA_KEYS = new Set(['type', 'description', 'enum', 'properties', 'required', 'items', 'nullable', 'format', 'minimum', 'maximum']);
export function schema(s) {
  if (!isObject(s)) return { type: 'string' };
  const out = {};
  for (const [k, v] of Object.entries(s)) if (SCHEMA_KEYS.has(k)) out[k] = v;
  if (out.enum) {
    // Gemini accepts enums on strings only: keep numeric choices as a description so they are not lost.
    if (!out.enum.every(x => typeof x === 'string')) { out.description = ((out.description || '') + ' Allowed values: ' + out.enum.join(', ') + '.').trim(); delete out.enum; }
  }
  if (out.type === 'object') {
    const props = Object.create(null);
    for (const [k, v] of Object.entries(out.properties || {})) {
      const property = schema(v);
      if (property) props[k] = property;
    }
    if (!Object.keys(props).length) return null;
    out.properties = props;
    if (Array.isArray(out.required)) out.required = out.required.filter(k => Object.hasOwn(props, k));
  }
  if (out.type === 'array') out.items = schema(out.items) || { type: 'string' };
  return out;
}
export function declarations(tools) {
  return tools.map(t => {
    const f = t.function, d = { name: f.name, description: String(f.description || '').slice(0, 1500) };
    const p = schema(f.parameters);
    if (p) d.parameters = p;
    return d;
  });
}
const parseArgs = a => { if (isObject(a)) return a; try { const v = JSON.parse(a || '{}'); return isObject(v) ? v : {}; } catch { return {}; } };
const deepRedact = v => typeof v === 'string' ? redact(v) : Array.isArray(v) ? v.map(deepRedact) : isObject(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepRedact(x)])) : v;
const parseResult = text => { try { const v = deepRedact(JSON.parse(text)); return isObject(v) ? v : { result: v }; } catch { return { result: redact(String(text).slice(0, MAX_TEXT)) }; } };

export function toGemini(messages) {
  const system = [], contents = [];
  let pending = [];
  const push = (role, parts) => {
    const last = contents[contents.length - 1];
    if (last && last.role === role && !parts.some(p => p.functionResponse) && !last.parts.some(p => p.functionResponse || p.functionCall)) last.parts.push(...parts);
    else contents.push({ role, parts });
  };
  for (const m of messages) {
    if (m.role === 'system') { system.push(redact(m.content)); continue; }
    if (m.role === 'user') { if (m.content.trim()) push('user', [{ text: redact(m.content) }]); continue; }
    if (m.role === 'assistant') {
      const parts = [];
      if (m.content.trim()) parts.push({ text: redact(m.content) });
      pending = [];
      for (const c of m.tool_calls || []) {
        const part = { functionCall: { name: c.function.name, args: parseArgs(c.function.arguments) } };
        if (typeof c.id === 'string' && c.id && !c.id.startsWith('elka_')) part.functionCall.id = c.id;
        if (typeof c.thought_signature === 'string' && c.thought_signature.length < 65536) part.thoughtSignature = c.thought_signature;
        parts.push(part); pending.push(part.functionCall);
      }
      if (!parts.length) continue;
      // The conversation must begin with the customer: an opening greeting becomes context instead.
      if (!contents.length) { if (m.content.trim()) system.push('The app already said to the customer: ' + redact(m.content)); continue; }
      if (pending.length) contents.push({ role: 'model', parts }); else push('model', parts);
      continue;
    }
    if (m.role === 'tool') {
      const call = pending.shift();
      if (!call || (m.tool_name && m.tool_name !== call.name)) throw new Error('unmatched tool result');
      const fr = { name: call.name, response: parseResult(m.content) };
      if (call.id) fr.id = call.id;
      const last = contents[contents.length - 1];
      if (last && last.role === 'user' && last.parts.every(p => p.functionResponse)) last.parts.push({ functionResponse: fr });
      else contents.push({ role: 'user', parts: [{ functionResponse: fr }] });
    }
  }
  if (!contents.length || contents[0].role !== 'user') throw new Error('no customer message');
  return { system: system.join('\n\n'), contents };
}

/* ---------------- Gemini -> the ELKA contract, with strict checks ---------------- */
export function fromGemini(data, toolNames) {
  const cand = data && Array.isArray(data.candidates) ? data.candidates[0] : null;
  if (!cand || !cand.content || !Array.isArray(cand.content.parts)) {
    const err = new Error('blocked'); err.code = (data && data.promptFeedback && data.promptFeedback.blockReason) ? 'blocked' : 'invalid_response'; throw err;
  }
  let content = '';
  const calls = [];
  cand.content.parts.forEach((p, i) => {
    if (!isObject(p) || p.thought) return;
    if (typeof p.text === 'string') content += p.text;
    if (p.functionCall) {
      const fc = p.functionCall;
      if (!isObject(fc) || !toolNames.has(fc.name) || (fc.args != null && !isObject(fc.args))) { const err = new Error('unknown tool'); err.code = 'invalid_response'; throw err; }
      const call = { id: typeof fc.id === 'string' && fc.id ? fc.id : 'elka_' + i, type: 'function', function: { name: fc.name, arguments: fc.args || {} } };
      if (typeof p.thoughtSignature === 'string') call.thought_signature = p.thoughtSignature;
      calls.push(call);
    }
  });
  if (content.length > MAX_REPLY || calls.length > MAX_CALLS || (!calls.length && !content.trim())) { const err = new Error('shape'); err.code = 'invalid_response'; throw err; }
  return { role: 'assistant', content, tool_calls: calls };
}

/* ---------------- Google calls ---------------- */
async function google(env, model, path, init) {
  return fetch(API + encodeURIComponent(model) + path, {
    ...init,
    headers: { ...(init && init.headers), 'x-goog-api-key': env.GEMINI_API_KEY },
    signal: init?.signal || AbortSignal.timeout(init?.method === 'POST' ? TIMEOUT_MS : 8000),
  });
}

let health = null;
async function checkHealth(env, now = Date.now()) {
  const model = env.GEMINI_MODEL || DEFAULT_MODEL;
  if (!env.GEMINI_API_KEY) return { ok: false, verified: false, model, reason: 'not_configured' };
  if (health && health.model === model && now - health.at < 300000) return health.result;
  let result;
  try {
    // models.get checks the key and the model name without using the generate quota.
    const r = await google(env, model, '', { method: 'GET' });
    result = r.ok ? { ok: true, verified: true, model } : { ok: false, verified: false, model, reason: r.status === 400 || r.status === 403 ? 'key_rejected' : r.status === 404 ? 'model_unavailable' : r.status === 429 ? 'quota' : 'provider_unavailable' };
  } catch {
    result = { ok: false, verified: false, model, reason: 'provider_unavailable' };
  }
  health = { model, at: now, result };
  return result;
}
export function resetHealth() { health = null; }

const PROVIDER_ERROR = { 429: 'quota', 404: 'model_unavailable', 400: 'provider_rejected', 403: 'key_rejected', 401: 'key_rejected' };

async function geminiChat(env, body, reserve = null, pinnedModel, timeout) {
  const toolNames = new Set(body.tools.map(t => t.function.name));
  const { system, contents } = toGemini(body.messages);
  const payload = { contents, generationConfig: { maxOutputTokens: 1200, candidateCount: 1 } };
  if (system) payload.systemInstruction = { parts: [{ text: system }] };
  if (body.tools.length) { payload.tools = [{ functionDeclarations: declarations(body.tools) }]; payload.toolConfig = { functionCallingConfig: { mode: 'AUTO' } }; }
  const configuredModels = [env.GEMINI_MODEL || DEFAULT_MODEL, ...list(env.GEMINI_FALLBACK_MODELS, DEFAULT_FALLBACKS)].filter((m, i, a) => a.indexOf(m) === i).slice(0, 2);
  const continuation = body.messages.some(message => message.tool_calls?.length);
  const models = pinnedModel ? [pinnedModel] : continuation && configuredModels.includes(body.model) ? [body.model] : configuredModels;
  let last = 'provider_unavailable';
  for (const model of models) {
    if (reserve) await reserve('gemini');
    let r;
    try {
      r = await google(env, model, ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: timeout ? AbortSignal.timeout(timeout) : undefined });
    } catch (e) {
      last = e && e.name === 'TimeoutError' ? 'timeout' : 'provider_unavailable';
      continue;
    }
    if (r.ok) {
      const data = await r.json();
      return { message: fromGemini(data, toolNames), model, ...(pinnedModel ? { provider: 'gemini' } : {}), usage: data.usageMetadata ? { input: data.usageMetadata.promptTokenCount | 0, output: data.usageMetadata.candidatesTokenCount | 0 } : undefined };
    }
    console.log(JSON.stringify({ ev: 'gemini_http', model, status: r.status, tools: body.tools.length, messages: body.messages.length, continuation }));
    last = PROVIDER_ERROR[r.status] || 'provider_unavailable';
    // Only quota and availability problems are worth another model; a rejected request would fail again.
    if (![429, 404, 500, 502, 503, 504].includes(r.status)) break;
  }
  const err = new Error(last); err.code = last; throw err;
}

const retryable = new Set(['quota', 'provider_quota', 'local_provider_quota', 'timeout', 'provider_unavailable', 'provider_busy', 'key_rejected', 'model_unavailable']);
const geminiEnabled = env => env.GEMINI_FREE_ENABLED !== 'false' && !!env.GEMINI_API_KEY;
function platformRoutes(env, country) {
  const routes = geminiEnabled(env) && !PAID_ONLY.has(country) ? [{ provider: 'gemini', model: env.GEMINI_MODEL || DEFAULT_MODEL }] : [];
  return routes.concat(alternateProviders(env));
}
// Configuration-only check. No secret value/length, binding call, or inference
// is returned or performed. A ready result is not proof of provider availability.
function publicReadiness(env, country) {
  if (env.PUBLIC_SESSIONS !== 'true') return 'public_sessions_disabled';
  const multi = env.MULTI_PROVIDER_ENABLED === 'true';
  if (!env.PUBLIC_SESSION_SECRET) return 'session_secret_missing';
  if (typeof env.PUBLIC_SESSION_SECRET !== 'string' || env.PUBLIC_SESSION_SECRET.length < 32)
    return 'session_secret_invalid';
  if (!env.PUBLIC_QUOTA || typeof env.PUBLIC_QUOTA.get !== 'function' ||
      typeof env.PUBLIC_QUOTA.idFromName !== 'function') return 'quota_binding_missing';
  if (!multi) return geminiEnabled(env) ? '' : 'multi_provider_disabled';
  if (platformRoutes(env, country).length) return '';
  if (env.WORKERS_AI_FREE_ENABLED === 'true' && typeof env.AI?.run !== 'function')
    return 'workers_ai_binding_missing';
  if (env.GROQ_FREE_ENABLED === 'true' && !env.GROQ_API_KEY) return 'groq_key_missing';
  if (env.GEMINI_FREE_ENABLED === 'true' && !env.GEMINI_API_KEY) return 'gemini_key_missing';
  if (env.WORKERS_AI_FREE_ENABLED !== 'true') return 'workers_ai_disabled';
  return 'provider_not_configured';
}
async function platformChat(env, body, reserve, country, requestId) {
  let routes = platformRoutes(env, country);
  const continuation = body.messages.some(message => message.role === 'tool' || message.tool_calls?.length);
  if (body.finalOnly !== undefined && typeof body.finalOnly !== 'boolean') throw providerError('invalid_request');
  if (body.finalOnly === true && (env.REVIEW_FINAL_ONLY !== 'true' || !continuation ||
      !String(body.providerRoute || '').startsWith('workers-ai:'))) throw providerError('invalid_request');
  if (continuation) {
    const signed = body.messages.some(message => message.tool_calls?.some(call => call.thought_signature));
    routes = routes.filter(route => route.provider + ':' + route.model === body.providerRoute && (!signed || route.provider === 'gemini'));
    if (routes.length !== 1) throw providerError('invalid_request');
  } else if (body.providerRoute) throw providerError('invalid_request');
  let last;
  let capacityFailure = false;
  const quotaV2 = env.REVIEW_QUOTA_V2 === 'true';
  const turnStart = Date.now();
  let attempts = 0, retryRoute = null;
  for (let routeIndex=0; routeIndex<routes.length; routeIndex++) {
    const route=routes[routeIndex], recovery=route===retryRoute;
    let phase = 'prepare', payloadBytes = 0;
    const routeStart = Date.now();
    try {
      const privacy = { redact, deepRedact };
      const payload = route.provider === 'gemini' ? null : prepareAlternatePayload(route, body, privacy, recovery);
      if (payload) payloadBytes = new TextEncoder().encode(JSON.stringify(payload)).length;
      phase = 'reserve';
      if (reserve) await reserve(route.provider);
      phase = 'inference';
      attempts++;
      const timeout = route.provider === 'workers-ai'
        ? (quotaV2 ? Math.min(45000, Math.max(1000, 76000 - (Date.now() - turnStart))) : 45000) : 16000;
      const result = route.provider === 'gemini'
        ? await geminiChat(env, body, null, route.model, timeout)
        : await alternateChat(env, route, body, privacy, timeout, payload);
      return { ...result, providerRoute: route.provider + ':' + route.model };
    } catch (error) {
      console.log(JSON.stringify({ev:'platform_error',requestId,provider:route.provider,phase,
        model:route.model,code:safeCode(error.code),payloadBytes:Number.isSafeInteger(error.payloadBytes)?error.payloadBytes:payloadBytes,tools:body.tools.length,
        continuation,attempt:attempts,recovery,responseReason:safeResponseReason(error.responseReason),ms:Date.now()-routeStart}));
      if (quotaV2) {
        // Same-account daily allocation cannot be solved by changing models.
        // Never replay an in-progress tool chain on another model.
        if (error.code === 'provider_quota' && route.provider === 'workers-ai') {
          error.provider = route.provider;
          error.resetAt = (Math.floor(Date.now()/86400000)+1)*86400000;
          throw error;
        }
        // Recover only before any tool chain has started. At most two
        // inference reservations total, with no replay across model routes
        // after a tool result or after a refusal. Never bypass durable quota.
        const recoverable = ['missing_message','invalid_content','empty_reply','invalid_calls','unknown_tool','invalid_tool_id','duplicate_tool_id','invalid_arguments','argument_schema','truncated'].includes(error.responseReason);
        if (!error.quota && !continuation && attempts===1 && route.provider==='workers-ai' &&
            error.code==='invalid_response' && recoverable && Date.now()-turnStart<60000) {
          retryRoute=route; routes.splice(routeIndex+1,0,route); continue;
        }
        if (error.quota || continuation || attempts>=2 || !['provider_busy','provider_unavailable','model_unavailable','model_paid_only','key_rejected','timeout'].includes(error.code)) throw error;
        if (Date.now()-turnStart >= 74000) throw error;
      } else if (error.quota || !retryable.has(error.code)) throw error;
      if (['quota', 'local_provider_quota'].includes(error.code)) capacityFailure = true;
      last = error;
    }
  }
  if (capacityFailure && !quotaV2) throw providerError('quota');
  throw last || providerError('not_configured');
}
const safeCode = code => typeof code === 'string' && /^[a-z_]{1,32}$/.test(code) && (Object.hasOwn(STATUS,code) || ['invalid_request','provider_quota','local_provider_quota','rate','not_configured'].includes(code)) ? code : 'provider_unavailable';
const STATUS = { local_global_quota:429, local_visitor_quota:429, local_session_rate:429, local_provider_quota:429, provider_rate:429, quota: 429, provider_quota: 429, timeout: 504, invalid_response: 502, blocked: 422, provider_rejected: 502, key_rejected: 503, model_unavailable: 503, provider_unavailable: 503, provider_busy: 503, model_paid_only: 503, request_too_large: 413 };
const PLATFORM_MESSAGE = {local_global_quota:'ELKA’s shared daily AI request budget is exhausted.',local_visitor_quota:'This reviewer’s daily AI request budget is exhausted.',local_session_rate:'This session reached its minute limit.',local_provider_quota:'ELKA’s daily budget for this provider is exhausted.',provider_rate:'The external provider rate-limited this request.',quota:'The local free AI limit has been reached for this UTC day.',timeout:'The online AI provider took too long.',invalid_response:'The AI provider returned a reply the studio could not verify.',blocked:'The AI provider declined the request.',provider_rejected:'The AI provider could not process this request.',key_rejected:'The configured AI connection was not accepted.',model_unavailable:'The configured AI model is unavailable.',provider_unavailable:'The online AI provider is unavailable.'};
const MESSAGE = {
  provider_quota: 'The free online AI provider’s daily allocation is exhausted.',
  provider_busy: 'The online AI provider is temporarily at capacity.',
  model_paid_only: 'This model is unavailable on the free plan; no upgrade was made.',
  request_too_large: 'This request is too large for the free online AI relay.',

  quota: 'The free Gemini usage limit has been reached for now. Please try again later.',
  timeout: 'Gemini took too long to answer.',
  invalid_response: 'Gemini returned a reply the studio could not use.',
  blocked: 'Gemini declined this request.',
  provider_rejected: 'Gemini could not process this request.',
  key_rejected: 'The Gemini key on the relay was not accepted.',
  model_unavailable: 'The configured Gemini model is not available.',
  provider_unavailable: 'Gemini is unavailable right now.',
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const headers = corsHeaders(origin, env);
    const allowedOrigin = !!headers['Access-Control-Allow-Origin'];

    if (request.method === 'OPTIONS') return new Response(null, { status: allowedOrigin ? 204 : 403, headers });
    if (origin && !allowedOrigin) return json(403, { error: 'Origin not allowed', code: 'origin' }, headers);
    const country = request.cf && request.cf.country;
    const publicMode = env.PUBLIC_SESSIONS === 'true';
    const multi = env.MULTI_PROVIDER_ENABLED === 'true';
    if (request.method === 'GET' && url.pathname === '/api/readiness') {
      if (!origin || !allowedOrigin) return json(403, { error: 'Browser origin required', code: 'origin' }, headers);
      const reason = publicReadiness(env, country);
      return json(reason ? 503 : 200, {
        ready: !reason, code: reason ? 'not_configured' : 'configured',
        ...(reason ? { reason } : {}),
      }, headers);
    }
    if (!publicMode && env.REQUIRE_ACCESS_CODE === 'true' && !env.ACCESS_CODE)
      return json(503, { error: 'Showroom access is not configured.', code: 'not_configured' }, headers);
    if (PAID_ONLY.has(country) && (!multi || !platformRoutes(env, country).length)) return json(451, { error: 'The free Gemini service is not available in this region.', code: 'region' }, headers);
    const staff = !!env.ACCESS_CODE && request.headers.get('X-ELKA-Access') === env.ACCESS_CODE;
    let customer = null;
    const quotaReply = (quota, requestId) => json(429, {
      error: PLATFORM_MESSAGE[quota.code] || (quota.code === 'quota' ? 'Free public AI capacity is exhausted for this UTC day.' : 'Please wait before using the public AI again.'),
      code: quota.code,
      ...(Number.isFinite(quota.resetAt) ? {resetAt:quota.resetAt} : {}),
    }, { ...headers, 'Retry-After': String(quota.retryAfter), ...(requestId ? {'X-ELKA-Request-ID':requestId} : {}) });
    if (publicMode && !staff) {
      if (!origin || !allowedOrigin) return json(403, { error: 'Browser origin required', code: 'origin' }, headers);
      const reason = publicReadiness(env, country);
      if (reason)
        return json(503, { error: 'Public AI is temporarily unavailable.', code: 'not_configured', reason }, headers);
      const visitor = await visitorKey(request, env.PUBLIC_SESSION_SECRET);
      try {
        if (request.method === 'POST' && url.pathname === '/api/session') {
          const quota = await takePublicQuota(env, 'session', visitor);
          if (!quota.allowed) return quotaReply(quota);
          return json(200, await issueSession(env.PUBLIC_SESSION_SECRET, origin, visitor), headers);
        }
        const session = await verifySession(request.headers.get('X-ELKA-Session'), env.PUBLIC_SESSION_SECRET, origin, visitor);
        if (!session) return json(401, { error: 'Customer session expired.', code: 'session' }, headers);
        customer = { visitor, session };
      } catch {
        return json(503, { error: 'Public AI is temporarily unavailable.', code: 'provider_unavailable' }, headers);
      }
    } else if (env.ACCESS_CODE && !staff) {
      return json(401, { error: 'Showroom access code required', code: 'access' }, headers);
    }

    if (request.method === 'GET' && url.pathname === '/api/usage' && env.REVIEW_QUOTA_V2 === 'true') {
      if (!customer || !origin || !allowedOrigin) return json(403, {error:'Reviewer session required',code:'session'},headers);
      try {
        const providers = [...new Set(platformRoutes(env,country).map(r=>r.provider))];
        const usage = await getPublicUsage(env,customer.visitor,customer.session,providers);
        const choices = providers.map(provider=>({provider,remaining:usage.providers[provider].remaining,limit:usage.providers[provider].cap,resetAt:usage.providers[provider].resetAt}));
        return json(200,{scope:'elka',resetAt:usage.resetAt,
          remaining:Math.min(usage.global.remaining,usage.visitor.remaining,choices.reduce((n,x)=>n+x.remaining,0)),
          limit:Math.min(usage.global.cap,usage.visitor.cap,choices.reduce((n,x)=>n+x.limit,0)),
          global:usage.global,visitor:usage.visitor,session:usage.session,providers:choices,providerUsage:'unknown'},headers);
      } catch { return json(503,{error:'Usage unavailable',code:'provider_unavailable'},headers); }
    }
    if (request.method === 'GET' && url.pathname === '/api/health') {
      const h = PAID_ONLY.has(country) ? { verified: false } : env.GEMINI_FREE_ENABLED === 'false'
        ? { ok: false, verified: false, model: env.GEMINI_MODEL || DEFAULT_MODEL, reason: 'not_configured' }
        : await checkHealth(env);
      if (multi) {
        const providers = [...new Set(platformRoutes(env, country).map(route => route.provider))];
        return json(200, { ok: providers.length > 0, platform: true, providers, verified: h.verified, model: h.verified ? h.model : '', reason: providers.length ? '' : 'not_configured', provider: 'platform', ollama: { ok: providers.length > 0, model: 'ELKA AI' } }, headers);
      }
      return json(200, { ok: h.ok, provider: 'gemini', model: h.model, verified: h.verified, reason: h.reason, ollama: { ok: h.ok, model: 'Gemini · ' + h.model } }, headers);
    }
    if (request.method !== 'POST' || url.pathname !== '/api/agent/chat') return json(404, { error: 'Unknown endpoint' }, headers);
    if (!origin) return json(403, { error: 'Browser origin required', code: 'origin' }, headers);
    if (!(multi ? platformRoutes(env, country).length : geminiEnabled(env))) return json(503, { error: 'Gemini is not configured on the relay.', code: 'not_configured' }, headers);
    if ((request.headers.get('Content-Type') || '').split(';')[0].trim() !== 'application/json') return json(415, { error: 'Expected JSON' }, headers);
    const size = Number(request.headers.get('Content-Length') || 0);
    if (size > MAX_BODY) return json(413, { error: 'Request too large' }, headers);

    const key = customer?.visitor || await visitorKey(request);
    // The review's persistent UTC quota is the generation cap, not the local
    // rolling request counter (which also counts invalid bodies and renewals).
    const requestDayLimit = env.REVIEW_FINAL_ONLY==='true' && publicMode && multi ? 300 : Number(env.RATE_PER_DAY)||150;
    let limited = !allow(key, Number(env.RATE_PER_MINUTE) || 10, requestDayLimit);
    if (!limited && env.RATE_LIMITER && env.RATE_LIMITER.limit) {
      try { limited = !(await env.RATE_LIMITER.limit({ key })).success; } catch { /* binding unavailable: keep the in-memory limit */ }
    }
    if (limited) return json(429, { error: 'Too many requests from this device. Please wait a minute.', code: 'rate' }, { ...headers, 'Retry-After': '60' });

    let body;
    try {
      const reader = request.body?.getReader();
      const decoder = new TextDecoder('utf-8', { fatal: true });
      let bytes = 0, text = '';
      if (!reader) throw new Error('body');
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_BODY) {
          await reader.cancel();
          return json(413, { error: 'Request too large' }, headers);
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
      body = JSON.parse(text);
      validateRequest(body, env.REVIEW_QUOTA_V2 === 'true');
    } catch {
      return json(400, { error: 'Invalid assistant request', code: 'invalid_request' }, headers);
    }
    if (!multi && body.finalOnly !== undefined) return json(400,{error:'Invalid assistant request',code:'invalid_request'},headers);
    if (multi && body.cloudConsent !== 'v14-multi-v1') return json(403, { error: 'Online AI consent is required.', code: 'declined' }, headers);
    const started = Date.now(), requestId = crypto.randomUUID();
    try {
      const reserve = (customer || multi) ? async provider => {
        const quota = await takePublicQuota(env, multi ? provider : 'google', customer?.visitor || key, customer?.session || 'staff');
        if (!quota.allowed && quota.code === 'provider_quota' && env.REVIEW_QUOTA_V2 !== 'true') throw providerError('local_provider_quota');
        if (!quota.allowed) throw Object.assign(new Error(quota.code), { code: quota.code, quota });
      } : null;
      const out = await (multi ? platformChat(env, body, reserve, country, requestId) : geminiChat(env, body, reserve));
      console.log(JSON.stringify({ ev: 'chat', requestId, ok: true, model: out.model, calls: out.message.tool_calls.length, ms: Date.now() - started }));
      return json(200, out, {...headers,'X-ELKA-Request-ID':requestId});
    } catch (e) {
      if (e?.quota) return quotaReply(e.quota,requestId);
      const code = (e && e.code) || (e && e.message === 'unmatched tool result' || e && e.message === 'no customer message' ? 'invalid_request' : 'provider_unavailable');
      console.log(JSON.stringify({ ev: 'chat', requestId, ok: false, code:safeCode(code), ms: Date.now() - started }));
      const status = code === 'invalid_request' ? 400 : STATUS[code] || 503;
      return json(status, { error: (multi && PLATFORM_MESSAGE[code]) || MESSAGE[code] || 'Invalid assistant request', code,
        ...(Number.isFinite(e.resetAt)?{resetAt:e.resetAt}:{}), ...(e.provider?{provider:e.provider}:{}), ...(safeResponseReason(e.responseReason)?{reason:safeResponseReason(e.responseReason)}:{}) },
        { ...headers, 'X-ELKA-Request-ID':requestId,
          ...(Number.isFinite(e.resetAt)?{'Retry-After':String(Math.max(1,Math.ceil((e.resetAt-Date.now())/1000)))}:code==='quota'?{'Retry-After':'60'}:{}) });
    }
  },
};
