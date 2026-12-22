// Staging-only entrypoint. Cloudflare Access must protect ALL traffic for
// this exact Worker before this config is deployed. Static assets are
// protected at the edge even though ctx.access is not propagated by its router.
import worker from './worker.js';
export { PublicQuota } from './worker.js';
export const REVIEW_ORIGIN = 'https://elka-gemini-v15.talia-kasissieh.workers.dev';
const error = (status, code) => Response.json({error:'V15 review access required',code}, {status, headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function normalizeReviewRequest(request) {
  const url = new URL(request.url);
  if (url.origin !== REVIEW_ORIGIN || !url.pathname.startsWith('/api/')) return null;
  const origin = request.headers.get('Origin');
  if (origin && origin !== REVIEW_ORIGIN) return null;
  // A same-origin browser GET may not send the Origin header. Only normalize
  // that header for our own authenticated host and same-origin fetch metadata.
  if (!origin) {
    if (request.headers.get('Sec-Fetch-Site') !== 'same-origin') return null;
    const headers = new Headers(request.headers);
    headers.set('Origin', REVIEW_ORIGIN);
    return new Request(request, {headers});
  }
  return request;
}
export default {
  async fetch(request, env, ctx) {
    // Actual authentication is enforced by Cloudflare Access before this
    // worker is invoked. Never use header presence to authenticate a person.
    const normalized = normalizeReviewRequest(request);
    if (!normalized) return error(403,'origin');
    return worker.fetch(normalized, {...env, ALLOWED_ORIGINS: REVIEW_ORIGIN}, ctx);
  }
};
