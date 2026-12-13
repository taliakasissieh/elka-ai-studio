# Project state — 2026-12-13

**Live:** V12 demonstration (`main` @ `748875e`, published by ChatGPT). The live site is unchanged.

**In development:** branch `v13-gemini-voice`, built on `748875e`. It holds:
1. Google Gemini as the primary genuine AI, through a free Cloudflare Worker relay (`relay/gemini-worker`). The key is kept only in the secret `GEMINI_API_KEY`. The Windows showroom server can relay too.
2. Safe AI editing: per-call rollback, in-app confirmation, AI undo and redo, and new kitchen and saved-design tools.
3. A two-way voice conversation state machine (`js/voice13.js`).
4. A compact, honest conversation status.
5. A live 20-scenario self-test (`#aisetup`).

See `docs/V13-REPORT.md`, `docs/GEMINI-ACTIVATION.md` and `docs/FEATURE_INVENTORY.md`.

**Blocked:**
- Pushing the branch: the Claude GitHub App is not installed for this repository (HTTP 403).
- Real Gemini inference: waiting for the owner's key and relay.

**Next:**
1. The owner installs the GitHub App.
2. Claude pushes the branch and opens the pull request.
3. The owner activates Gemini and sends the relay address only.
4. Claude puts the address in `js/ai-config.js`.
5. The owner runs the self-test and tests voice on an iPad.
6. After approval: tag a backup of `main`, merge, and verify Pages.
