# ELKA conversation activation

The customer site stays at [ELKA](https://taliakasissieh.github.io/elka-ai-studio/#welcome). Only the inference API runs on Cloudflare. No customer account, app install or browser key is needed.

## Owner setup

1. Have the showroom account owner sign in to [Cloudflare](https://dash.cloudflare.com/) on **Workers Free**. Do not enable paid usage, prepaid credits or automatic upgrades. If a payment prompt appears, stop.
2. In Workers & Pages create a Worker by importing the existing GitHub repository **taliakasissieh/elka-ai-studio**. Limit GitHub access to that repository. Choose **v12-unified** for the reviewed development code. Set the root directory to **worker**, Worker name to **elka-conversation**, leave the build command empty and use **npx wrangler deploy** for deployment. The configuration includes AI and rate-limit bindings. This is only an API. Do not create a Pages site.
3. Copy the public Worker origin, like `https://elka-conversation.YOUR-SUBDOMAIN.workers.dev`. Share only this URL with the developer. No tokens or passwords. Visiting the API directly returns 403 by design.
4. The developer sets `elkaWorker` in `js/env.js` on the same development branch to that origin without a slash. Run the live checks below before authorizing a release to main. Until activation the site clearly labels its scripted assistant. Roll back by clearing the URL and redeploying the static build. Disable the Worker to stop requests immediately.

If Git import is unavailable, an authorized developer can deploy the API from a checkout of the same branch with `cd worker`, `npx wrangler login` and `npx wrangler deploy` on a trusted computer. Never put login data into a repository or an issue.

## Privacy and cost

The API sends recent text turns, project details and tool results to Workers AI after consent. Avoid customer identifiers. The Worker has no database and does not log prompts or recordings. Platform processing and operational metadata remain subject to provider policies. Browser recognition may use Apple or Google. Whisper needs separate consent and receives one WAV clip at a time. Keyboard dictation and text remain alternatives. The browser uses device voices by default. Where available, online voices require opt-in and may send reply text to the voice provider. Arabic recognition requests ar-JO on the browser. Device language packs, dialect quality and permissions vary.

Workers Free has a shared 10,000-neuron daily allowance. Budget for multiple model calls per edit. No fixed customer capacity is promised. The API caps request sizes, allows only the Pages origin in browsers and limits requests by IP. Origin filtering is not authentication. Other clients can spoof it and exhaust the free allowance. Monitor usage before opening to the public. A failed model round cannot commit the proposed changes. Choose guided mode if capacity runs out.

## Verification before release

On a developer machine, serve the development checkout with `python -m http.server 8765`. Run `node tests/v12/worker.mjs` on Node 24 and `python tests/v12/public_voice.py` plus `python tests/v12/relay_browser.py` with Playwright Chromium. These use synthetic transport. They do not certify real speech or inference.

For real inference before merging, use a fresh Playwright context with the official Pages URL, intercept only the static HTML, JS and CSS with the development files, and leave the Worker network requests untouched. Verify both language replies and actual tool results. A health response checks bindings only. After approval, repeat on the permanent URL on iPhone Safari, iPad Safari and desktop with a real microphone and speakers.

- Start a wardrobe, choose Voice, enable Hands-free, and say “Make it 260 centimetres wide.” Check the saved width and confirm the mic reopens after speech.
- Switch to Arabic and say “بدي مساحة أطول للفساتين ودرج بالقسم الثاني”. Verify clearance, the rail and the drawer. Reject any unsafe edit.
- Interrupt with the microphone, mute playback, open the transcript and type a follow-up. Confirm the same design remains in Conversation, Design and Details.
- Check a kitchen cabinet move, an impossible overlap, a finish change and a budget reduction. Verify quote, undo, reopen, engineering checks and export.
- Deny audio consent, hide the page, disconnect the network and test unavailable voices. Confirm recording stops and text remains accessible.
