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

export async function takePublicQuota(env, operation, visitor, session = '') {
  if (!env.PUBLIC_QUOTA) throw new Error('Missing public quota binding');
  const quota = env.PUBLIC_QUOTA.get(env.PUBLIC_QUOTA.idFromName('public-gemini'));
  const response = await quota.fetch('https://quota.internal/take', {
    method: 'POST',
    body: JSON.stringify({ operation, visitor, session }),
  });
  if (!response.ok) throw new Error('Public quota unavailable');
  return response.json();
}

export class PublicQuota {
  constructor(state, env) {
    this.storage = state.storage;
    this.env = env;
    this.sql = state.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS limits (bucket TEXT PRIMARY KEY, expires INTEGER NOT NULL, count INTEGER NOT NULL)');
  }

  async fetch(request) {
    const { operation, visitor, session } = await request.json();
    const now = Date.now();
    const minute = Math.floor(now / 60000);
    const day = Math.floor(now / 86400000);
    const nextMinute = (minute + 1) * 60000;
    const nextDay = (day + 1) * 86400000;
    const limits = operation === 'review_login' ? [
      [`review-login:visitor:${visitor}:${minute}`, nextMinute, 6, 'rate'],
      [`review-login:shared:${minute}`, nextMinute, 30, 'rate'],
    ] : operation === 'session' ? [
      [`issue:${visitor}:${minute}`, nextMinute, 6, 'rate'],
      [`issue:${day}`, nextDay, 300, 'quota'],
    ] : [
      [`google:${day}`, nextDay, boundedLimit(this.env.PUBLIC_REQUESTS_PER_DAY, 40, 300), 'quota'],
      [`visitor:${visitor}:${day}`, nextDay, boundedLimit(this.env.PUBLIC_REQUESTS_PER_VISITOR, 12, 60), 'rate'],
      [`session:${session}:${minute}`, nextMinute, 6, 'rate'],
    ];
    if (['gemini', 'groq', 'workers-ai'].includes(operation)) {
      const defaults = { gemini: 24, groq: 12, 'workers-ai': 3 };
      const override = this.env['PUBLIC_' + operation.toUpperCase().replace('-', '_') + '_PER_DAY'];
      limits.push([`provider:${operation}:${day}`, nextDay, boundedLimit(override, defaults[operation], defaults[operation]), 'provider_quota']);
    }
    const result = this.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM limits WHERE expires <= ?', now);
      for (const [bucket, expires, limit, code] of limits) {
        const current = this.sql.exec('SELECT count FROM limits WHERE bucket = ?', bucket).toArray()[0];
        if ((current?.count || 0) >= limit) return { allowed: false, code, retryAfter: Math.ceil((expires - now) / 1000) };
      }
      for (const [bucket, expires] of limits) {
        this.sql.exec('INSERT INTO limits VALUES (?, ?, 1) ON CONFLICT(bucket) DO UPDATE SET count = count + 1', bucket, expires);
      }
      return { allowed: true };
    });
    return Response.json(result);
  }
}
