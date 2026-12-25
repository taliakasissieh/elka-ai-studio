# ELKA V15 free AI review setup (adult ELKA account administrator)

This creates **only** a separate test Worker called `elka-gemini-v15`. It does not deploy the ELKA website, change the existing V13 relay, merge a branch, or publish the development website. Do not use a paid account or enable billing; stop if the console requires a paid plan/payment method. The default repository configuration stays off until a verified review origin and provider are set.

1. Open [Cloudflare Dashboard](https://dash.cloudflare.com/) and sign in as an authorized adult ELKA administrator. Confirm the selected account's Workers plan is **Free**, review [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [model requirements](https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/). The free allocation is 10,000 neurons per day across the account. Do not enable paid features, API Gateway billing or paid models. Use fictional, non-sensitive prompts only during review.
2. On the administrator's computer with Git and Node.js installed, open Terminal/PowerShell and clone the development branch (if already cloned, fetch and switch to this branch). Confirm `wrangler.v15.toml` exists before continuing:

   ```sh
   git clone --branch elka-dot-v15-development https://github.com/taliakasissieh/elka-ai-studio.git elka-v15-review
   cd elka-v15-review/relay/gemini-worker
   npx wrangler login
   npx wrangler whoami
   ```

3. Confirm Wrangler identifies the intended Free account. If a Worker named `elka-gemini-v15` already exists, **stop and verify it is the dedicated review Worker**, not an existing production workload. Confirm the `name` in `wrangler.v15.toml` is exactly `elka-gemini-v15` and deploy the inactive configuration first:

   ```sh
   npx wrangler deploy --config wrangler.v15.toml
   ```

4. Generate a fresh random session secret and supply it **directly** to Wrangler without showing it to the assistant, copying it into a website, committing a file, or sharing it in chat:

   ```sh
   node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" | npx wrangler secret put PUBLIC_SESSION_SECRET --config wrangler.v15.toml
   ```

   No Gemini API key, Groq key, staff code, credit card, or extra subscription is needed for a Workers-AI-only review. If the named Worker cannot be deployed on Free, stop.
5. For the existing **private cloud review** on `http://127.0.0.1:4173`, enable only the free Workers AI candidate and allow only that exact origin. If the review origin has changed, ask ELKA AI Developer to confirm the exact new origin before running this command. Keep the provider switches disabled on the permanent website and do not add its origin. The review Worker quotas remain enabled; they are not a substitute for Cloudflare's Free plan.

   ```sh
   npx wrangler deploy --config wrangler.v15.toml --var WORKERS_AI_FREE_ENABLED:true --var ALLOWED_ORIGINS:http://127.0.0.1:4173
   ```

   This command updates the **isolated test Worker only**. Check the printed endpoint and the dashboard, including the `AI` binding, `PUBLIC_QUOTA` Durable Object, secret name (not value), provider flags and limits. Leave `GROQ_FREE_ENABLED=false`, do not add `GEMINI_API_KEY` or `GROQ_API_KEY`. Origins are a browser restriction, not a full access-control mechanism; a protected, rate-limited session is still required. Keep the test quota small and do not use the endpoint as public production infrastructure.
6. Send ELKA AI Developer **only** the public Worker URL (it should have the form `https://elka-gemini-v15.<account-subdomain>.workers.dev`) and confirmation the plan is Free. Do not send the session secret, staff code, account password, API tokens, or payment details. The developer can then configure and test the private preview with synthetic prompts and verify the actual customer flow. Never merge or deploy production without separate approval.

For official command references: [Wrangler commands](https://developers.cloudflare.com/workers/wrangler/commands/workers/), [secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [Workers AI bindings](https://developers.cloudflare.com/workers-ai/get-started/workers-wrangler/). The currently configured low experimental request ceiling may make multi-step design turns exhaust the daily test budget; stop rather than increase spending. Browser fixture tests and playground model tests are not proof that the deployed ELKA integration works.
