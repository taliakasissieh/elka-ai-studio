# ELKA AI Studio V13 — Gemini, safe AI edits and two-way voice

**Date:** 13 December 2026 · **Branch:** `v13-gemini-voice`, based on `main` @ `748875e` (ChatGPT's published V12) · **Live site:** unchanged.

This is the archived report shipped with the patch. For the current recovery, security settings and acceptance status, see [V13 recovery and activation review](V13-RECOVERY.md).

**Status labels:**
- **Completed** — done and checked.
- **Implemented, awaiting activation** — needs the owner's Gemini key and relay.
- **Tested** — tests pass with simulated engines.
- **Partial** — part of the request is done.
- **Blocked** — cannot continue without the owner.
- **Unverified** — not checked.

## 1. Recovery

| Item | Status |
|---|---|
| The newest work was on GitHub `main` @ `748875e`: ChatGPT's transactions, Groq/Ollama relay, editorial imagery, session recovery and legacy tests on top of my V12. `v12-unified` no longer exists on the remote. V13 starts from `main`. | Completed |
| ChatGPT's 115 KB diff was reviewed, and the 34 new concept images were inspected. Nothing was reverted. | Completed |
| No missing or broken files: 20 routes × 3 sizes (`tests/v13/assets_check.py`). | Tested |
| Fixed a live bug: customers' own chat messages were drawn cream on cream and could not be read. | Completed |

## 2. Gemini

| Item | Status |
|---|---|
| **Model.** Default `gemini-3.5-flash-lite` (free tier, function calling supported), fallback `gemini-3.1-flash-lite`. Both can be changed in the relay settings. Paid-only models (Pro, `gemini-4-argon/carbon/neon`) are not used. | Completed |
| **Free-tier limits.** Google states only that limits are per project and reset at midnight Pacific. Published third-party readings of AI Studio give Flash-Lite about 15 requests a minute and 500 a day. Check the exact limits in AI Studio after activation. | Unverified |
| **Data terms.** On the free tier Google may use content to improve its products and people may review it. Personal data must not be sent. V13 therefore: asks for consent before the first message; removes phone numbers and e-mail addresses in the page and again in the relay; never sends contact details; blocks the EEA, Switzerland and the UK. Use it for demonstration and design questions only. | Completed |
| **Relay.** A Cloudflare Worker on the Free plan (`relay/gemini-worker`):<br>• key held only in the secret `GEMINI_API_KEY`<br>• health check verified with `models.get`, which uses no quota<br>• thought signatures kept<br>• strict request and reply validation<br>• origin allowlist, optional access code, per-device limits, timeouts<br>• model fallback when the quota runs out; provider errors never passed on<br>16 unit tests. | Tested |
| **Showroom PC.** The same adapter is in the Windows server and `showroom/server.py` (`ELKA_AI_PROVIDER=gemini`). Windows tests: 39 pass. Provider tests: 7 pass. | Tested |
| **Ollama.** Still available as a local alternative. | Completed |
| **Activation.** Owner steps for the iPad are in `docs/GEMINI-ACTIVATION.md`. The key is never pasted anywhere except the relay secret. | Implemented, awaiting activation |
| **Real inference.** No key exists yet, and this sandbox cannot reach Google, so no real Gemini reply has been obtained. A staff self-test runs the 20 scenarios against real Gemini on the owner's iPad. Settings → `#aisetup` → Run the 20-scenario self-test → Copy results. | Blocked (owner) |

## 3. Safe AI editing

| Item | Status |
|---|---|
| Every tool call is checked against its schema and applied to a draft. A refused or malformed call is rolled back on its own, and the reason goes back to Gemini so it can explain it and offer alternatives. Unknown ids, impossible sizes and code tools are refused. | Tested |
| Removing units, replacing a layout or interior, or a large price increase waits for the customer: **Apply / Keep current design** buttons, or a spoken "yes" or "no". The native `confirm()` dialog is gone. | Tested |
| One-tap **Undo / Redo** of the last AI change. A warning appears if the customer edited the design afterwards. | Tested |
| New tools: `kitchen_edit` (resize, remove, move, swap, add, change type, island seating side), `list_saved_designs`, `open_saved_design`, `save_design`, `undo_last_ai_change`. Luggage is now part of wardrobe planning. | Tested |
| A locked finish can change when the customer asks for it (for example "make the cabinets darker"). It stays locked otherwise. | Tested |
| Consultant brief: varied wording with no repeated "Noted"; understands indirect requests and corrections; replies in the customer's language, including Jordanian Arabic; voice-length answers. | Implemented, awaiting activation |
| 20 scenarios with simulated Gemini replies (`tests/v13/gemini_mock.py`): 42 of 42 checks pass. Every successful action changed the real model; every rejected one left it unchanged. | Tested |

## 4. Voice

| Item | Status |
|---|---|
| **Approach.** Gemini handles the reasoning. The browser's own speech recognition (Safari: Apple dictation service) and speech voices handle listening and speaking. No paid audio. | Completed |
| **State machine.** A single machine drives every indicator: Idle → Listening → Processing → Thinking → Speaking, plus Interrupted, Muted and Error. Unexpected transitions are counted; there were 0 in tests. | Tested |
| **Conversation behaviour:**<br>• hands-free: after each reply the microphone opens once more; silence ends the turn without looping<br>• tap to interrupt; Stop (a late reply is shown but not spoken); microphone mute; sound off<br>• replay, transcript, typing inside voice, EN/AR switch, live-design bar<br>• everything stops on leaving the page, switching app or locking the screen | Tested (simulated) |
| **Guards against earlier bugs:** echo (ELKA hearing itself), duplicate requests, a single microphone session, Stop really stops, no speech after leaving, half duplex (the microphone is never open while ELKA speaks). | Tested (simulated) |
| **Waveform.** Driven only by real signals: the live microphone level where the browser can share it alongside recognition (Chrome desktop). On iPhone and iPad it follows recognised speech and spoken word boundaries, and the screen says so. | Completed |
| **Live API.** Gemini's native-audio Live API was evaluated and not adopted:<br>• preview models only<br>• it would send customers' raw voice to the free tier<br>• it needs a separate tool-calling and token path | Evaluated |
| **Voice barge-in.** Interrupting by voice while ELKA speaks would cause echo on iPad speakers, so interrupting is by tap. | Partial |
| **iPhone and iPad.** Whether Safari allows the automatic second listen without a tap has not been checked on a device. If it does not, the app falls back to tap-to-talk. | Unverified (needs device) |
| Test results: `tests/v13/voice_mock.py` 31 of 31; legacy `v5_voice` passes. These use simulated speech engines; no physical device was used. | Tested (simulated) |

## 5. Conversation screen

| Item | Status |
|---|---|
| One compact status row replaces the mode switch, the large notice and the banner. It shows "Gemini connected" (only after verification), "Connecting to Gemini…", "Free usage limit reached" or "Offline guided mode", and the Text / Voice / Live design switch. Tap it for details, choosing the mode, and retry. | Tested |
| Customer messages are readable again. The status title stays readable on phones. Confirmation and rejection cards are clear. | Tested |
| Screenshots in `docs/v13/`: chat, status sheet, voice idle and voice listening, each at phone, iPad and desktop sizes. Taken in Chromium with a simulated relay. The waveform is flat because headless Chrome has no microphone. | Completed |

## 6. Kitchens, wardrobes, manufacturing

| Item | Status |
|---|---|
| Already in place and kept:<br>• straight, L, U, galley, island and peninsula layouts<br>• concealed fridge and hood, coffee station, plinth and in-cabinet lighting, tall pantry units<br>• seating clearance checks (NKBA)<br>• all wardrobe and custom editor functions<br>• the same geometry feeding 3D, price, Blender, the Design File and the Cabinet Vision Bridge (ORD/ORDx still disabled) | Completed |
| Kitchen rendering was not changed in this round. | Partial |
| Luggage shares the seasonal top storage; there is no dedicated luggage compartment yet. | Partial |

## 7. Regression

| Item | Status |
|---|---|
| All 21 legacy and V12 suites pass:<br>• v9_eng 49/49, v9_ai 30/30, v10_design 20/20<br>• v12_editor 38/38, v12_more 28/28<br>• 144 projects re-priced with 0 differences<br>• EN/AR strings complete (2,918 keys) | Tested |
| Feature inventory: 306 actions, 25 routes and 41 APIs. Nothing removed; 18 actions, 1 route and 9 APIs added. | Completed |
| Credential scan: no keys, tokens or private keys in the repository. | Completed |

## 8. Deployment

| Item | Status |
|---|---|
| Pushing the branch is refused (HTTP 403): the Claude GitHub App is not installed for this repository. The live site has not changed. | Blocked (owner) |
| A private clickable preview of V13 is in Claude (title "ELKA AI — V13 test preview"). It runs in guided mode (or Claude inside the Claude app) because no relay is configured there. | Completed |

## 9. Owner actions

1. **Give Claude push access.** Install the Claude GitHub App for `taliakasissieh/elka-ai-studio` at https://github.com/apps/claude/installations/select_target (Contents and Pull requests: read and write), or reconnect GitHub in claude.ai settings. Claude then pushes `v13-gemini-voice` and opens the pull request.
2. **Activate Gemini.** Follow `docs/GEMINI-ACTIVATION.md`: create a free key in Google AI Studio, then create a Cloudflare Worker from this repository with root directory `relay/gemini-worker` and the secret `GEMINI_API_KEY`. Send Claude **only the Worker address**.
3. **Approve** the merge to `main`. Claude first makes a backup tag of the current `main`, then publishes and checks the live site.
4. **Test and report.** Run the self-test and the voice conversation on a real iPad and iPhone, and send the copied results.

## 10. Spend

$0. No billing, credits, subscriptions or paid voice services. Google and Cloudflare free plans only.
