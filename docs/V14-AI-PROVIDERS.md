# V14 online design providers

V14 uses the same anonymous session and transactional ELKA design tools for Gemini, Groq and Cloudflare Workers AI. The relay tries these services in that order. A quota response, unavailable model, timeout or service failure can advance to the next service on a new turn. A provider's safety rejection or an invalid request ends the attempt. Once a model emits tool calls, the browser sends the same provider and model on every continuation. The relay rejects an alternate-provider route for a signed Gemini call. If an unfinished round fails, the browser discards its draft edits. The next request can select a new provider and includes the recent conversation and current design without replaying a previous tool sequence.

Each upstream attempt reserves quota atomically in the existing SQLite Durable Object. Default ceilings for V14 are 24 Gemini requests, 12 Groq requests and 3 Workers AI requests per UTC day, subject to the existing deployment, network and session limits. They cover retries and tool rounds. These are application ceilings and may be lower or higher than the account's current upstream allowance. A turn can require several upstream calls. Workers AI also rejects payloads above 48,000 encoded bytes. The Worker returns quota or availability errors when it cannot advance. No provider response body, prompt or API key is written to relay logs.

## Candidate models and conditions

| Provider | Candidate and free capacity | Conditions |
| --- | --- | --- |
| Gemini | `gemini-3.5-flash-lite` documents free input and output and is intended for translation and agentic work. The quota depends on the Google project. | Google requires adults, professional or business use, supported regions and paid services for end users in the EEA, Switzerland or the UK. Jordan is on the supported list. Google may use free-tier content to improve products and restricts personal, confidential or sensitive uploads. |
| Groq | `openai/gpt-oss-120b` lists function calling and JSON mode. The published free-plan row lists 10 requests/minute, 100 requests/day, 8,000 tokens/minute and 200,000 tokens/day. Confirm the actual account dashboard before activation. | Groq's services agreement allows customer-application integration and end-user access under its terms and requires users to be 18 or older. Inference inputs and outputs are generally not retained, with documented reliability and abuse exceptions. Groq offers zero data retention settings. |
| Cloudflare Workers AI | `@cf/qwen/qwen3.8-27b` documents function calling and supports multilingual work. The model card includes Arabic evaluations. Cloudflare lists 10,000 neurons per day on Workers Free, shared at the deployment account level and subject to Cloudflare's limits. | The model card lists Apache 2.0. Cloudflare's service and model terms apply. Its data-use page documents zero-retention behavior where supported and safety, legal and operational exceptions. The individual model page marks this model as zero data retention. |

Candidates were selected for documented tool support, free-tier availability and multilingual suitability. Their comparative English and Arabic quality has not been measured against live ELKA requests. Tool adapters normalize provider function calls into the same server- and browser-validated actions. Speech recognition and synthesis continue to use the browser or existing showroom voice system, so switching the text model does not change the microphone or device voice.

Official references

- Google [pricing](https://ai.google.dev/gemini-api/docs/pricing), [Gemini terms](https://ai.google.dev/gemini-api/terms) and [available regions](https://ai.google.dev/gemini-api/docs/available-regions).
- Groq [rate limits](https://console.groq.com/docs/rate-limits), [tool support](https://console.groq.com/docs/tool-use/overview), [services agreement](https://console.groq.com/docs/legal/services-agreement) and [data controls](https://console.groq.com/docs/your-data). [GPT OSS 120B model card](https://huggingface.co/openai/gpt-oss-120b).
- Cloudflare [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Qwen model documentation](https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/), [data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/) and [service-specific terms](https://www.cloudflare.com/service-specific-terms-developer-platform/). [Qwen model card](https://huggingface.co/Qwen/Qwen3.8-27B).

## Deployment and verification

Use the isolated `wrangler.v14.toml` deployment on a confirmed Workers Free account and a Gemini project without billing. V14's separate browser consent asks for adult confirmation and discloses the three possible processors. The release still needs business approval of the audience, regional restrictions and provider privacy terms before enabling public use. Keep all use to non-sensitive design concepts. Redaction is a backstop for obvious contact patterns and does not make arbitrary user text safe for free services.

Keep both optional provider flags disabled until the provider account is verified free and approved for use. Groq requires the Worker secret `GROQ_API_KEY`. Workers AI uses the named `AI` binding without exposing a token to the browser. Gemini uses the existing secret name `GEMINI_API_KEY`. The isolated Worker still needs the dedicated `PUBLIC_SESSION_SECRET` and must use the existing private staff access mechanism if staff access is enabled. Use only the Cloudflare dashboard or authorized secret tooling to configure secrets. Do not turn on billing, AI Gateway unified billing, or automatic plan upgrades for this deployment.

The development branch still points at the live V13 relay until the isolated V14 Worker is provisioned. The current V13 Worker and Pages deployment stay in service during review. Next verify live authenticated free-account configuration, a code-free session, English and Arabic tool flows with representative real designs, provider failure recovery, and physical device audio. A local or browser fixture does not validate a hosted account or live provider.

Test commands

- `node relay/gemini-worker/worker.test.mjs`
- `CHROMIUM_PATH=/usr/bin/chromium python3 tests/v14/platform_browser.py`
- `ELKA_PUBLIC_TEST=1 ELKA_TEST_WEBGL=0 CHROMIUM_PATH=/usr/bin/chromium python3 tests/v13/gemini_mock.py`
- `ELKA_PLATFORM_TEST=1 CHROMIUM_PATH=/usr/bin/chromium python3 tests/v13/voice_mock.py`

Browser suites use the same local HTTP fixture server on port 8765. Worker tests use provider fixtures and in-memory SQLite.

Results for this update. The Worker suite passed 23 tests, including Groq and Workers AI tool responses, budget exhaustion and a real protocol-shaped signed timeout with no alternate provider contacted. The simulated legacy Gemini browser suite passed 45 checks, and the provider-switch browser scenario passed anonymous consent, design and price changes, context continuity, Arabic and rollback. The simulated multi-provider voice suite passed 33 checks. Seven Python unit tests also passed.
