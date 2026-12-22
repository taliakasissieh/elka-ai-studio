# V15 isolated Cloudflare AI setup from an iPad (Safari only)

No software, terminal, API key, or credit card is required. Only an authorized adult ELKA administrator should sign in and authorize the account. Do not authorize a paid plan, AI Gateway unified billing, or production changes.

1. Open [dash.cloudflare.com](https://dash.cloudflare.com/) in Safari, sign in, and choose the correct ELKA account. Verify Workers is on the **Free** plan and that Workers AI's free allocation is available. See [pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [model details](https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/), and [data-use terms](https://developers.cloudflare.com/workers-ai/platform/data-usage/). If asked to pay, stop.
2. Go to **Workers & Pages → Create application → GitHub**. Authorize the Cloudflare GitHub integration **only for the ELKA repository** if an account authorization screen appears. Do not give access to unrelated repositories.
3. Choose `taliakasissieh/elka-ai-studio`. **Before deploying**, set the following explicitly:
   - Worker name: `elka-gemini-v15` (separate test Worker, never the older `elka-gemini-relay`)
   - Git branch: `elka-v15-test-worker` (**not main, not the active development branch**)
   - Root directory: `relay/gemini-worker`
   - Build command: leave blank
   - Deploy command: `npx wrangler deploy --config wrangler.toml` (this runs in Cloudflare's build service, not on the iPad)
   - Disable preview builds and all other branch triggers. If the interface won't let you set the correct branch before saving, stop and send a screenshot. If a Worker with the name already exists, stop and verify it is the intended isolated test Worker.

   The frozen test branch has the V15 manifest as the default `wrangler.toml`. It starts inactive: both optional cloud providers off and the reserved `https://elka-review.invalid` allowed origin. It uses a new SQLite Durable Object for public sessions. The current GitHub Pages website and V13 Worker are unaffected. A frozen branch prevents automatic deployments from normal six-hour development commits. After the first build, disconnect the Git integration or disable its automatic build triggers if offered; do not approve automatic future deployments. See [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) and [branch controls](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/).

4. After the initial isolated Worker builds, open its **Settings → Variables and Secrets → Add**. Add the following runtime secret only:
   - Type: **Secret**
   - Name: `PUBLIC_SESSION_SECRET`
   - Value: generate a new random, unique password at least 32 characters using your own password manager (or Safari's strong-password generator if offered). Store it privately; do not use a person's name, an existing password, or send it in chat. Do not use an untrusted online password generator.
   - Save/Deploy **only this separate test Worker**. Never share the secret.

5. In the same isolated Worker's settings, edit these **runtime** plain-text variables (not build secrets):
   - `WORKERS_AI_FREE_ENABLED` = `true`
   - `ALLOWED_ORIGINS` = `http://127.0.0.1:4173` **only if ELKA AI Developer confirms the private review still uses this exact origin**; otherwise keep the placeholder until given the correct origin.
   - Ensure `GROQ_FREE_ENABLED=false`, `PUBLIC_SESSIONS=true`, `MULTI_PROVIDER_ENABLED=true` and `PUBLIC_WORKERS_AI_PER_DAY=3` stay unchanged.
   - Verify the existing `AI` Workers AI binding and `PUBLIC_QUOTA` Durable Object binding. No Gemini or Groq API keys are necessary for the Cloudflare-only test. Do not enable billing. Choose Deploy only when the target is the isolated Worker and the account is Free.

6. Copy the `workers.dev` URL from the test Worker's overview. Tell ELKA AI Developer **only** the URL and confirmation that Free plan is active. Do not send passwords, tokens, secret values or payment details.

The developer will configure the private review from this exact verified origin, verify anonymous session issuance, and run real synthetic English/Arabic design turns. A playground or health check alone is not genuine ELKA integration verification. The low review quota can be exhausted by multi-step tool turns; stop when quota is reached instead of paying. The demo is not a production launch.

If any screen labels or settings differ, stop before a deployment and send a redacted screenshot of the relevant page. Official guidance: [Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/), [build settings](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [runtime secrets](https://developers.cloudflare.com/workers/configuration/secrets/).
