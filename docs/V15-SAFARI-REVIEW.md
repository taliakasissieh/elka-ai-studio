# V15 private Safari review (separate test Worker, not production)

The test website and AI API will use the same dedicated HTTPS origin:
`https://elka-gemini-v15.talia-kasissieh.workers.dev`.
This avoids cross-site cookies and retains the signed session and adult-consent requirements.
No credentials are stored in Git or the frontend. Workers AI is the only enabled
provider in this review, with a hard three-generation cap per UTC day.

**Do not deploy these assets until Cloudflare Access protects this single test Worker.**
A CORS allowlist is not user authentication. The adult ELKA administrator must
confirm the Free plan and configure Access on this Worker only:

1. Cloudflare dashboard > Workers & Pages > **elka-gemini-v15** > Access.
   Choose **Protect this Worker behind Access** > **All traffic**. Selecting
   "All traffic" applies to this one test Worker, not all account Workers.
   Choose the Cloudflare account members policy only if membership is
   restricted to approved reviewers, or an exact adult administrator email
   allowlist in Zero Trust. Never choose everyone, email-domain wildcard, or
   an account-wide policy. Stop if there is any paid plan or required payment.
2. Apply Access, then confirm the test Worker's root and API URLs redirect to
   sign-in or forbid access in a signed-out window before deployment.
3. Keep automatic builds disabled until the reviewed staging commit is ready.
   On the **isolated V15 only** > Settings > Builds, set build command to
   `node build-v15-review.mjs`. Leave root `relay/gemini-worker`, branch
   `elka-v15-test-worker` and deploy command `npx wrangler deploy --config wrangler.toml`.
   The staging manifest must first be replaced by the explicitly reviewed
   `wrangler.review.toml` and the staging diagnostic/AI backend retained.
4. Once the reviewed staging commit is ready, Dad authorizes the single
   isolated deployment. Verify that signed-out access is still denied,
   existing encrypted session secret and bindings are preserved, and disable
   automatic builds again.
5. Dad signs in through Safari, opens the AI studio, reads the 18+ notice and
   accepts it himself if he agrees. Use fictional furniture information only.
   A model response with an actual provider/model and a validated editable
   change is required. A health status or scripted response is not proof.
   Stop on quota exhaustion or an unexpected error; no paid model or retry.

## Local review preparation

From the repo root:

```sh
node relay/gemini-worker/build-v15-review.mjs
node tests/v15/safari-review.test.mjs
(cd relay/gemini-worker && npx wrangler deploy --config wrangler.review.toml --dry-run)
```

The build includes only website HTML/JS/CSS/material imagery, no source
configuration, relay code, archives, tests or local data. The review endpoint
is exactly pinned to the staging Worker, and does not inherit V13. The
unmodified ordinary frontend keeps credential omission and inactive relay
defaults. The Cloudflare Access edge policy protects static assets and APIs
before requests reach them; static asset routing does not expose
`ctx.access` to the user Worker, so protection is verified on the actual
host, not inferred from a header.

References: [Single Worker Access](https://developers.cloudflare.com/workers/configuration/cloudflare-access/),
[static assets](https://developers.cloudflare.com/workers/static-assets/binding/),
[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).
