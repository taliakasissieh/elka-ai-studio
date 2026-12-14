# Turning on Google Gemini (owner steps, about 15 minutes on an iPad)

The website on GitHub Pages cannot keep a secret. So the Gemini key is stored in a small free relay
(a Cloudflare Worker), and the site only knows the relay's public address. **Never paste the key into
the app, GitHub, Claude, ChatGPT or any chat.** It belongs only in the relay's secret settings.

Cost: $0. Do not add a payment method to Google or Cloudflare for this.

## Before you start

| Check | Why |
|---|---|
| Use a Google account that belongs to the business and to an adult (18 or over). | Google's terms for the Gemini API require users to be 18+. Do not use a younger family member's account. |
| You are in Jordan. | Jordan is on Google's list of available regions. In the EEA, Switzerland and the UK, Google requires paid billing, so the relay refuses requests from those countries. |
| Use it for demonstration and design questions only. | On the free tier Google may use conversations to improve its products, and people at Google may read them. The app removes phone numbers and e-mail addresses and tells customers not to share personal details. Do not type customer names, phone numbers or addresses into the AI. |

## Step 1 — create the free Gemini key (Google AI Studio)

1. On the iPad, open **https://aistudio.google.com/apikey** in Safari and sign in.
2. Accept the terms. AI Studio creates a default project and a key for new users. If you see **Create API key**, press it.
3. Press **Copy** next to the key. Keep this tab open. Do not send the key to anyone.

If **Create API key** is greyed out, the Google account does not have permission in that project. Use a personal business account instead of a managed school or company account.

## Step 2 — create the relay (Cloudflare Workers, Free plan)

1. Open **https://dash.cloudflare.com/sign-up** and create a free account. Verify the e-mail address. Do not add a card.
2. Go to **Workers & Pages** → **Create application** → **Import a repository** (Connect GitHub).
3. Allow Cloudflare to read **taliakasissieh/elka-ai-studio**.
4. On the setup screen:
   - Project name: `elka-gemini`
   - Branch for acceptance testing: `v13-gemini-voice`
   - **Root directory: `relay/gemini-worker`**
   - Leave the build command empty. The deploy command stays `npx wrangler deploy`.
5. Press **Deploy** and wait until it says the deployment succeeded.
6. Open the Worker → **Settings** → **Variables and Secrets** → **Add**:
   - Type **Secret**
   - Name `GEMINI_API_KEY`
   - Value: paste the key from step 1
   - Press **Deploy**.

   Cloudflare hides the value from then on. Nobody, including you, can read it back.
7. Add a second **Secret** named `ACCESS_CODE` with a long random value. Share it only with authorized showroom testers.
8. Optional, recommended: **Settings → Build → Build watch paths** → include `relay/gemini-worker/*`. Site-only changes then do not redeploy the relay.
9. Copy the Worker's address from its overview page. It looks like `https://elka-gemini.<your-name>.workers.dev`.

## Step 3 — check the relay

Use `#aisetup` on the V13 test build. Enter the Worker URL and showroom access code, then select **Save and check**. A direct Safari visit to the health endpoint lacks the access header.

- `"ok":true,"verified":true` means Google accepted the key. This check does not use any of your daily allowance.
- `"reason":"key_rejected"` means the secret is wrong: paste it again in step 2.6.
- `"reason":"not_configured"` means the secret is missing.

## Step 4 — connect the site

Either option works.

**A. Share the public relay address only.** The development team puts it in `js/ai-config.js`, opens a pull request, and publishes after your approval. Every device then uses Gemini.

**B. Test on one device first.**
1. On the site, open **Management**, sign in, then go to `#aisetup` (also reachable from the status chip → **Connection & self-test**).
2. Paste the relay address and press **Save and check**.
3. Press **Send a real test message**. A reply from Gemini with the model name means the connection is real.
4. Press **Run the 20-scenario self-test**. It makes multiple requests per scenario. Check the available project quota first. Press **Copy results** and share the non-sensitive test results with the development team.

The status at the top of the conversation reads **Gemini connected** only after the relay has verified the key with Google.

## What happens when the free allowance runs out

- The status changes to **Free usage limit reached**.
- The guided assistant (scripted, not AI) answers, and every reply says so.
- Google resets daily allowances at midnight Pacific time: 11:00 in Amman in winter, 10:00 in summer.
- The relay also tries a second free model (`gemini-3.1-flash-lite`), which has its own allowance.
- Each device is limited to 10 requests a minute and 150 a day by the relay. Change `RATE_PER_MINUTE` and `RATE_PER_DAY` in `relay/gemini-worker/wrangler.toml`.

## Access and quotas

Google lists standard free input/output pricing for [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite). Check the project's actual quotas in [AI Studio](https://aistudio.google.com/rate-limit). Relay controls are best effort, with a Cloudflare per-location limit, an in-memory daily limit, and Google's own project limits. Keep the demonstration restricted to authorized adult testers with fictional, non-confidential design information. The access code is separate from the provider key and can be rotated.

## The showroom PC instead of Cloudflare

The Windows showroom server can also relay to Gemini:

1. Set the environment variables `ELKA_AI_PROVIDER=gemini` and `GEMINI_API_KEY=<key>` in Windows (System → Advanced → Environment Variables).
2. Restart `start-elka.bat`.

The key stays on that PC, and the page on that PC uses it through `/api`.

## Connect the provisioned showroom Worker

The V13 build is preconfigured for `https://elka-gemini-relay.talia-kasissieh.workers.dev`. Open **Gemini setup** from the home page or go to `#aisetup`. Enter the showroom access code and select **Connect Gemini**. This field takes the access code, while the Google API key stays in Cloudflare. The code is sent directly to the configured Worker on HTTPS and kept in the tab’s session storage. **Disconnect** clears it.

A connection check confirms the relay can read model availability. Select **Send a real test message** to verify actual inference. For an authenticated temporary review build, add its exact origin to the Worker’s `ALLOWED_ORIGINS` alongside the permanent GitHub Pages origin. Remove the temporary origin after testing.
