# ELKA Gemini relay (Cloudflare Worker, Free plan)

This small server lets the static site on GitHub Pages talk to Google Gemini without exposing the key. It speaks the same `/api/health` and `/api/agent/chat` contract as the showroom PC relay (`showroom/server.py`, `windows/server/elka_server.py`), so the page needs no special code for it.

Owner setup steps are in [`docs/GEMINI-ACTIVATION.md`](../../docs/GEMINI-ACTIVATION.md).

## What it does

| Area | Behaviour |
|---|---|
| Secret | `GEMINI_API_KEY` is read from a Cloudflare secret. It is sent only to Google, in the `x-goog-api-key` header. It never appears in responses or logs. |
| Health | `GET /api/health` checks the key and model with `models.get`, which uses no generate quota. The result is cached for 5 minutes. `verified:true` means Google accepted the key. |
| Chat | `POST /api/agent/chat` converts Ollama/OpenAI-style messages and tools to `generateContent`: system instruction, function declarations, function calls with their thought signatures and ids, and function responses. The reply comes back in the ELKA contract. |
| Model | `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`, with `GEMINI_FALLBACK_MODELS` (default `gemini-3.1-flash-lite`). The fallback is used only for quota (429), unavailable model (404) or server errors (5xx). |
| Validation | The relay checks body size (256 KB), message roles and sizes, and tool names. A reply is rejected (`invalid_response`) if it calls a tool that was not offered, has non-object arguments, has more than 12 calls, or is empty or too long. The page validates everything again before anything changes. |
| Access | `ALLOWED_ORIGINS` sets CORS; POST requests without a browser origin are refused. The optional `ACCESS_CODE` secret requires the `X-ELKA-Access` header. Requests from the EEA, Switzerland or the UK get `451`, because Google allows only paid use there. |
| Abuse | A per-device limit (default 10 a minute and 150 a day) is keyed by a hash of the address, which is not stored. It is per Worker instance, so it is best effort. Google's own free quota is the hard limit, and because no billing is enabled there is nothing to charge. The optional `RATE_LIMITER` binding gives a shared limit. |
| Privacy | E-mail addresses and phone-like numbers (9 or more digits) are replaced before anything reaches Google. Nothing is stored. Logs hold only `{ev, ok, model, calls, ms}` or an error code. |
| Errors | `quota` 429, `rate` 429, `timeout` 504, `invalid_response` 502, `blocked` 422, `key_rejected`/`model_unavailable`/`provider_unavailable`/`not_configured` 503, `origin` 403, `access` 401, `region` 451. The provider's error text is never passed on. |

## Tests

```
node --test relay/gemini-worker/worker.test.mjs
```

There are 16 tests. Google is never called; `fetch` is mocked.
