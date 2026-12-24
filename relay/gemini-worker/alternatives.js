/* Optional cloud providers, enabled only on a verified free deployment. */
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const providerError = code => Object.assign(new Error(code), { code });

export function alternateProviders(env) {
  const providers = [];
  if (env.GROQ_FREE_ENABLED === 'true' && env.GROQ_API_KEY)
    providers.push({ provider: 'groq', model: env.GROQ_MODEL || 'openai/gpt-oss-120b' });
  if (env.WORKERS_AI_FREE_ENABLED === 'true' && typeof env.AI?.run === 'function') {
    const model = env.WORKERS_AI_MODEL || '@cf/qwen/qwen3.8-27b';
    if (env.REVIEW_QUOTA_V2 !== 'true' || ['@cf/zai-org/glm-4.7-flash','@cf/google/gemma-4-26b-a4b-it'].includes(model))
      providers.push({ provider: 'workers-ai', model });
    // Same free account and same durable budget. This is capacity/model failover,
    // not a second quota. Only explicitly verified free models are allowed.
    if (env.REVIEW_QUOTA_V2 === 'true' && env.WORKERS_AI_FALLBACK_MODEL === '@cf/google/gemma-4-26b-a4b-it' &&
        !providers.some(route=>route.provider==='workers-ai' && route.model===env.WORKERS_AI_FALLBACK_MODEL))
      providers.push({provider:'workers-ai', model:env.WORKERS_AI_FALLBACK_MODEL});
  }
  return providers;
}

function args(value) {
  const parsed = typeof value === 'string' ? JSON.parse(value) : value;
  if (!object(parsed)) throw new Error('Tool arguments must be an object');
  return parsed;
}

function messagesFor(messages, redact, deepRedact) {
  const pending = [];
  const out = messages.map(message => {
    const content = redact(message.content);
    if (message.role === 'assistant' && message.tool_calls?.length) {
      if (pending.length) throw providerError('invalid_request');
      const tool_calls = message.tool_calls.map(call => {
        if (call.thought_signature || !call.id) throw providerError('invalid_request');
        pending.push(call);
        return { id: call.id, type: 'function', function: {
          name: call.function.name, arguments: JSON.stringify(deepRedact(args(call.function.arguments))),
        } };
      });
      return { role: 'assistant', content: content || null, tool_calls };
    }
    if (message.role === 'tool') {
      const call = pending.shift();
      if (!call || (message.tool_name && message.tool_name !== call.function.name) ||
          (message.tool_call_id && message.tool_call_id !== call.id)) throw providerError('invalid_request');
      try { return { role: 'tool', content: JSON.stringify(deepRedact(JSON.parse(message.content))), tool_call_id: call.id }; }
      catch { return { role: 'tool', content, tool_call_id: call.id }; }
    }
    if (pending.length) throw providerError('invalid_request');
    return { role: message.role, content };
  });
  if (pending.length) throw providerError('invalid_request');
  return out;
}

// Fixed reason vocabulary only: never put model text, arguments, IDs or
// provider exceptions in the diagnostic log or browser response.
const RESPONSE_REASONS = new Set(['missing_message','invalid_content','empty_reply','invalid_calls','unknown_tool','invalid_tool_id','duplicate_tool_id','invalid_arguments','argument_schema','truncated','refusal','unexpected_final_tool']);
export const safeResponseReason = reason => RESPONSE_REASONS.has(reason) ? reason : undefined;
function responseError(reason, code = 'invalid_response') {
  return Object.assign(providerError(code), {responseReason:reason});
}
export function matchesArguments(v,schema,depth=0) {
  if (depth>8 || !schema || (schema.enum && !schema.enum.includes(v))) return false;
  if (schema.type==='object') return object(v) && (schema.required||[]).every(key=>Object.hasOwn(v,key)) &&
    Object.entries(v).every(([key,value])=>Object.hasOwn(schema.properties||{},key)&&matchesArguments(value,schema.properties[key],depth+1));
  if (schema.type==='array') return Array.isArray(v) && v.length<=512 && v.every(item=>matchesArguments(item,schema.items,depth+1));
  if (schema.type==='number') return Number.isFinite(v);
  if (schema.type==='integer') return Number.isInteger(v);
  if (schema.type==='boolean') return typeof v==='boolean';
  return schema.type==='string' && typeof v==='string' && v.length<=4000;
}
function normalize(raw, schemas, review, previousIds = new Set()) {
  const choice = raw?.choices?.[0];
  if (choice?.finish_reason === 'content_filter' || choice?.message?.refusal) throw responseError('refusal','blocked');
  // A length-limited response can omit the end of an edit or explanation,
  // even if its prefix happens to look like valid JSON.
  if (review && choice?.finish_reason === 'length') throw responseError('truncated');
  if (!object(raw) || (Object.hasOwn(raw,'choices') && (!Array.isArray(raw.choices) || !object(choice?.message))))
    throw responseError('missing_message');
  const result = choice?.message || raw;
  let content = result?.content ?? result?.response ?? '';
  // Preserve only complete text parts. Never turn a reasoning/refusal/image
  // block into a customer-facing design explanation.
  if (review && Array.isArray(content) && content.every(part=>object(part)&&part.type==='text'&&typeof part.text==='string'))
    content=content.map(part=>part.text).join('');
  const calls = result?.tool_calls ?? [];
  if (typeof content !== 'string' || content.length > 16000) throw responseError('invalid_content');
  if (!Array.isArray(calls) || calls.length > 12) throw responseError('invalid_calls');
  if (!calls.length && (choice?.finish_reason === 'tool_calls' || !content.trim())) throw responseError('empty_reply');
  const ids = new Set(previousIds), suppliedIds = new Set();
  const tool_calls = calls.map((call, index) => {
    if (!object(call)) throw responseError('invalid_calls');
    const fn = call.function || call;
    if (!object(fn) || !schemas.has(fn.name)) throw responseError('unknown_tool');
    // Workers AI legacy flat tool calls omit IDs. Use a fresh unique value
    // rather than elka_tool_0 on every round of a continuation.
    let id = call.id ?? (review ? 'elka_tool_'+crypto.randomUUID() : 'elka_tool_'+index);
    if (typeof id !== 'string' || !id || id.length > 256) throw responseError('invalid_tool_id');
    // Duplicate IDs within one returned batch are ambiguous and unsafe.
    // Some providers reuse a local ID in a later batch; the completed
    // earlier calls are already resolved, so namespace only that new ID.
    if (suppliedIds.has(id)) throw responseError('duplicate_tool_id');
    suppliedIds.add(id);
    if (review && previousIds.has(id)) id = 'elka_tool_'+crypto.randomUUID();
    if (ids.has(id)) throw responseError('duplicate_tool_id');
    ids.add(id);
    let parsed;
    try { parsed = args(fn.arguments ?? {}); }
    catch { throw responseError('invalid_arguments'); }
    const fields = {kitchen_edit:'ops',wardrobe_edit:'ops',wardrobe_plan:'profiles'};
    const field = Object.hasOwn(fields,fn.name) && fields[fn.name];
    if (review && field && Object.hasOwn(parsed,field) && Array.isArray(parsed[field]) &&
        schemas.get(fn.name)?.properties?.[field]?.type === 'string') parsed[field] = JSON.stringify(parsed[field]);
    if (review && !matchesArguments(parsed,schemas.get(fn.name))) throw responseError('argument_schema');
    return { id, type: 'function', function: { name: fn.name, arguments: parsed } };
  });
  return { role: 'assistant', content, tool_calls };
}

export function prepareAlternatePayload(route, body, privacy, recovery = false) {
  let messages;
  try { messages = messagesFor(body.messages, privacy.redact, privacy.deepRedact); }
  catch { throw providerError('invalid_request'); }
  const payload = { messages, max_tokens: 1200 };
  // Qwen's default xhigh reasoning can dominate latency for routine design
  // calls. Use its documented low reasoning mode and bounded completion.
  if (route.provider === 'workers-ai' && route.model === '@cf/qwen/qwen3.8-27b') {
    delete payload.max_tokens;
    payload.max_completion_tokens = 1200;
    payload.reasoning_effort = 'low';
  }
  const supportsBatched = route.provider === 'workers-ai' &&
    ['@cf/qwen/qwen3.8-27b','@cf/zai-org/glm-4.7-flash','@cf/google/gemma-4-26b-a4b-it'].includes(route.model);
  if (route.provider === 'workers-ai' && ['@cf/zai-org/glm-4.7-flash','@cf/google/gemma-4-26b-a4b-it'].includes(route.model)) {
    delete payload.max_tokens;
    payload.max_completion_tokens = 1200;
    // Both model chat templates support disabling thinking. Only use it on
    // the bounded recovery attempt, to leave time for a complete tool reply.
    if (recovery) payload.chat_template_kwargs = {enable_thinking:false};
  }
  if (body.finalOnly === true) {
    if (!supportsBatched) throw providerError('invalid_request');
    payload.tool_choice = 'none';
  } else if (body.tools.length) {
    payload.tools = body.tools;
    payload.parallel_tool_calls = supportsBatched;
  }
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  if (route.provider === 'workers-ai' && payloadBytes > 48000)
    throw Object.assign(providerError('request_too_large'), {payloadBytes});
  return payload;
}
// Classify only known structured Cloudflare errors, never expose provider text.
export function classifyWorkersError(error) {
  if (error?.code === 'timeout' || error?.name === 'TimeoutError') return 'timeout';
  const code = String(error?.code ?? error?.internalCode ?? error?.errors?.[0]?.code ?? error?.cause?.code ?? '');
  const status = Number(error?.status ?? error?.httpStatus ?? error?.statusCode ?? 0);
  if (code === '3036') return 'provider_quota';
  if (code === '3040') return 'provider_busy';
  if (code === '3007' || code === '3008' || status === 408 || status === 504) return 'timeout';
  if (code === '3006' || status === 413) return 'request_too_large';
  if (code === '5035') return 'model_paid_only';
  if (['5007','3042','5028'].includes(code) || status === 404 || status === 410) return 'model_unavailable';
  if (status === 429) return 'provider_busy';
  if (status === 400 || status === 403) return 'provider_rejected';
  return 'provider_unavailable';
}
export async function alternateChat(env, route, body, privacy, timeout, prepared) {
  const payload = prepared || prepareAlternatePayload(route, body, privacy);
  let data;
  if (route.provider === 'groq') {
    let response;
    try {
      response = await fetch(GROQ_URL, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
        headers: { Authorization: 'Bearer ' + env.GROQ_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, model: route.model, ...(route.model.startsWith('openai/gpt-oss-') ? { reasoning_effort: 'low' } : {}) }),
      });
    } catch (error) { throw providerError(error?.name === 'TimeoutError' ? 'timeout' : 'provider_unavailable'); }
    if (!response.ok) throw providerError(response.status === 429 ? 'quota' : [401,403].includes(response.status) ? 'key_rejected' : response.status === 404 ? 'model_unavailable' : response.status >= 500 ? 'provider_unavailable' : 'provider_rejected');
    try { data = await response.json(); } catch { throw providerError('invalid_response'); }
  } else {
    let timer;
    try {
      data = await Promise.race([
        env.AI.run(route.model, payload),
        new Promise((_, reject) => { timer = setTimeout(() => reject(providerError('timeout')), timeout); }),
      ]);
    } catch (error) {
      // Do not expose provider exception text, which may include prompts.
      throw providerError(classifyWorkersError(error));
    } finally { clearTimeout(timer); }
  }
  const review = env.REVIEW_QUOTA_V2 === 'true' && route.provider === 'workers-ai';
  const previousIds = new Set(review ? body.messages.flatMap(m=>(m.tool_calls || []).map(c=>c.id)) : []);
  const message = normalize(data, new Map(body.tools.map(t => [t.function.name,t.function.parameters])), review, previousIds);
  if (body.finalOnly === true && message.tool_calls.length) throw responseError('unexpected_final_tool');
  return { message, model: route.model, provider: route.provider };
}
