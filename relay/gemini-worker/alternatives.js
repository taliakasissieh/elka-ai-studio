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

function normalize(raw, schemas, review) {
  const result = raw?.choices?.[0]?.message || raw;
  const content = result?.content ?? result?.response ?? '';
  const calls = result?.tool_calls ?? [];
  if (typeof content !== 'string' || content.length > 16000 || !Array.isArray(calls) || calls.length > 12 || (!content.trim() && !calls.length))
    throw providerError('invalid_response');
  const ids = new Set();
  try {
    const tool_calls = calls.map((call, index) => {
      const fn = call.function || call;
      const id = call.id || 'elka_tool_' + index;
      if (!schemas.has(fn.name) || typeof id !== 'string' || !id || ids.has(id)) throw providerError('invalid_response');
      ids.add(id);
      const parsed = args(fn.arguments ?? {});
      // Legacy UI tool contracts encode operation/profile arrays as strings.
      // Accept their equivalent structured array only for these exact fields;
      // the browser still validates each operation and all design constraints.
      const field = {kitchen_edit:'ops',wardrobe_edit:'ops',wardrobe_plan:'profiles'}[fn.name];
      if (review && field && Object.hasOwn(parsed,field) && Array.isArray(parsed[field]) &&
          schemas.get(fn.name)?.properties?.[field]?.type === 'string') parsed[field] = JSON.stringify(parsed[field]);
      return { id, type: 'function', function: { name: fn.name, arguments: parsed } };
    });
    return { role: 'assistant', content, tool_calls };
  } catch { throw providerError('invalid_response'); }
}

export function prepareAlternatePayload(route, body, privacy) {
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
    // Model's documented schema omits reasoning_effort; do not invent it.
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
  const message = normalize(data, new Map(body.tools.map(t => [t.function.name,t.function.parameters])), env.REVIEW_QUOTA_V2 === 'true' && route.provider === 'workers-ai');
  if (body.finalOnly === true && message.tool_calls.length) throw providerError('invalid_response');
  return { message, model: route.model, provider: route.provider };
}
