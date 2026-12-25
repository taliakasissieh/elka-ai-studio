# Separate ELKA2 genuine AI adult review — setup guide (not deployed)
 
This is a preparation guide for the eligible adult Cloudflare account owner **after he personally authorizes the separate test**. It is not instructions for Talia to use someone else's account. Keep the current public site, the V15 review Worker, and the owner-private ELKA2 manual preview unchanged. Do not share passwords, account tokens, API keys, or session secrets in chat or in GitHub.
 
## 1. Confirm Free and the isolated target
- In the adult owner's own Cloudflare account, open [Workers & Pages](https://dash.cloudflare.com/). Verify the account remains **Workers Free** and the existing Workers AI free allocation is available. Do not add billing, upgrade, or use a paid-only model. The account-wide AI allowance is shared with V15; the new Worker also has a separate local hard cap of three attempts per UTC day.
- Before changing a resource, confirm the target is a new isolated Worker **elka2-ai-review**, not elka-gemini-v15, not a production Worker, and not a custom domain. Planned origin: https://elka2-ai-review.talia-kasissieh.workers.dev (not live yet). If the actual account subdomain differs, stop and adjust the exact server origin and frontend adapter together before use.
- Create the new Worker only after account-owner approval. If the first linking wizard cannot select the exact branch/root, do not deploy blindly; use the existing new Worker's Settings → Builds configuration, or stop and send a screenshot of the **non-secret** settings.
 
## 2. Connect the exact branch and build, with activation disabled
- Repository: taliakasissieh/elka-ai-studio. Branch: elka-2-clean-rebuild. Root directory: elka2. Confirm all three in Settings → Builds. Do not select main or any V15 branch. Disable preview builds/automatic active deployment while preparing.
- Build command: `node build-ai-review.mjs && cp wrangler.elka2-review.toml.example wrangler.elka2-review.local.toml`.
- For a staged upload (not active deployment), the current official Workers Builds documentation supports `npx wrangler@4.177.0 versions upload --config wrangler.elka2-review.local.toml`. Use only after the adult owner confirms the isolated project. The local example intentionally keeps all three activation flags false. If the first SQLite class migration requires an active deployment rather than an inactive upload, stop and review the isolated Worker with the adult account owner before proceeding. Never merge the draft PR or deploy the production site.
- The two required runtime secrets must exist on the new Worker before a real upload. Set them via the adult dashboard, Settings → Variables and Secrets → Secret, not Build Variables, code, messages, or logs: ELKA2_REVIEW_PASSWORD and ELKA2_SESSION_SECRET. Both independently generated high-entropy strings, each ≥32 characters. The account owner alone keeps the review password. No payment method or provider API key is required for the Workers AI binding. If a payment requirement appears, stop.
- Review bindings exactly: ELKA2_AI Workers AI; ELKA2_QUOTA SQLite Durable Object class ELKA2Quota; ELKA2_PLANNER internal stateless SQLite Durable Object class ELKA2Planner; ELKA2_RATE_LIMITER native rate limiter; ELKA2_ASSETS static assets. The tested Wrangler example declares these. Check that the bundle version contains the exact new origin and defaults false. The owner-only ChatGPT Site stays disconnected.
 
## 3. Only after reviewing the staged build and explicit adult approval
- On the isolated new Worker only, confirm the free model and runtime values for this specific release: ELKA2_ADULT_APPROVED, ELKA2_FREE_PROVIDER_ENABLED, ELKA2_FREE_PLAN_CONFIRMED all true only after required confirmations; ELKA2_MODEL one of the approved free-eligible models. Never set the flags on another Worker. Wrangler's example sets false deliberately; future code uploads may reset runtime variables, so review the staged version/settings again instead of assuming they persist. Keep old permissions and auto-deploy rules off.
- The adult owner personally opens the exact new reviewer URL, signs in privately, reads the bilingual cloud consent and personally selects approval (or continue manually). Only synthetic demonstration designs, no personal information, customer records or secret information.
- Verify a single true provider response on the blank-room full-design flow; display the actual model, estimate and explicit Apply/Reject. Test a follow-up within quota. No model result may be counted as success before the actual response creates or edits validated editable geometry. Do not retry around quota limits. Report errors and stop on billing/eligibility ambiguity.
- This release is locally tested and dry-run only. The current Workers Free CPU limit is 10 ms per request; actual Worker CPU, provider availability, latency, Safari hardware, factory/Cabinet Vision performance remain unverified.
 
Official references: 
- Workers Builds repository, branch, build and inactive-version commands: https://developers.cloudflare.com/workers/ci-cd/builds/
- Build settings/runtime variables: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
- Runtime secret management: https://developers.cloudflare.com/workers/configuration/secrets/
- Free CPU/request and other limits: https://developers.cloudflare.com/workers/platform/limits/
- Workers AI free plan/allocation: https://developers.cloudflare.com/workers-ai/platform/pricing/
