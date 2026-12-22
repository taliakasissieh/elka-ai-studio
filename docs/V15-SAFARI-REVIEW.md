# V15 private Safari review on Workers Free (no Zero Trust billing)

This private reviewer website and its genuine AI API share the exact dedicated
test origin `https://elka-gemini-v15.talia-kasissieh.workers.dev`.
It does not change the production website. It is an **adult-only test**, not a
public customer release or an age-verification service. Only the authorized
adult ELKA administrator should know the review password and use live AI.
The normal customer demo requires no staff password.

## What Dad needs to configure once

Do not sign up for Cloudflare Zero Trust or authorize a payment method. The
review gate runs on the existing confirmed Workers Free account. If Cloudflare
requests billing, stop rather than upgrade.

1. Open the isolated **elka-gemini-v15** Worker in Cloudflare > Settings >
   Variables and Secrets > Add. Select **Secret**, name it
   `V15_REVIEW_PASSWORD` and generate a new unique, high-entropy password
   of at least 32 random characters (prefer 48+) using your password manager.
   It must be different from `PUBLIC_SESSION_SECRET`, any account password,
   and the existing staff code. Store it privately. Do not enter it in a
   message, GitHub, build variable, screenshot, or website URL. Save only for
   the isolated test Worker; leave production configuration and the existing
   `PUBLIC_SESSION_SECRET` unchanged.
2. In Settings > Builds for this isolated Worker, keep "Disable builds" on.
   Set Build command to `node build-v15-review.mjs` if not already saved.
   Keep branch `elka-v15-test-worker`, root `relay/gemini-worker`, and
   deploy command `npx wrangler deploy --config wrangler.toml`.
   Tell the developer only when the settings are saved, not the password.
3. After the reviewed code is ready, authorize one isolated staging deploy.
   The development branch's `wrangler.review.toml` is copied into the
   staging branch's `wrangler.toml`, along with the reviewed changes and
   existing safe readiness diagnostics. Never deploy this manifest from main.
4. Verify signed-out root, HTML, assets and raw API cannot be accessed. This is
   an application-level gate, not just CORS. Re-disable builds after the
   staging deployment.
5. Dad opens the private link in Safari (prefer a private tab), enters his
   password himself, then reviews and accepts the separate 18+ online AI
   consent if he agrees. Use fictional furniture information only. The site
   must show an actual provider/model response and a validated editable
   change. Health status or scripted fallback is not evidence of genuine AI.
   Sign out and close the private tab after testing. Do not share access with
   underage users. If a password or browser session is ever exposed, rotate
   the review password; old signed review cookies will be invalidated.

## Security and budget

- Every asset and API request invokes the Worker authentication gate first;
  no public static asset path or preview URL is intended.
- The login secret stays on the server; no password appears in code or URLs.
  HTTPS-only, HttpOnly, host-scoped signed cookies expire after 30 minutes.
  Sign-out clears the browser cookie. Because the cookie is stateless, a
  copied cookie could remain usable until expiry; rotating the review password
  invalidates all previously issued review cookies. Login attempts are limited
  per network and globally by persistent minute-window counters, independent
  of AI and customer-session counters.
- Existing signed public AI sessions, explicit adult consent, provider limits
  and atomic maximum of three generation attempts per UTC day still apply.
  Never enable Gemini, Groq, a paid AI provider, or paid Workers.
- Worker requests (including protected assets) count toward Workers Free
  limits. Exhaustion returns an error rather than authorizing payment.
- This is a limited private-review password gate; it is not an enterprise
  identity provider or proof of a visitor's age. Keep access with Dad only.

## Local review preparation and dry run

From the repository root:

```sh
node relay/gemini-worker/build-v15-review.mjs
node --test tests/v15/review-gate.test.mjs tests/v15/safari-review.test.mjs relay/gemini-worker/worker.test.mjs
(cd relay/gemini-worker && npx wrangler deploy --config wrangler.review.toml --dry-run)
```

The asset build copies only the HTML, JS, CSS and image assets needed by the
showroom, not relay source, configuration, tests, archives or local data.
Ordinary dev/production builds still omit credentials and retain their inactive
relay defaults. Do not publish until signed-out and authorized test flows
have passed in a controlled test.

References: [Worker-first asset routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/),
[encrypted Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/),
[Free-plan limits](https://developers.cloudflare.com/workers/platform/limits/),
[static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).
