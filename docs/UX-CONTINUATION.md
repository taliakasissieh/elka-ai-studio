# UX continuation — V12

Baseline: 0e67377, plus 9e37455 (optional Groq relay). Keep the original five commits and existing feature inventory.

## State and navigation
Welcome → category intake or natural-language request → kitchen studio / furniture editor → validated edits → save/export → staff review. Materials and collections are browse routes, not new-project actions. The authoritative kitchen project is E.S.project; furniture draft is E.S.fur.w12. View-only door/drawer animation must not alter manufacturing geometry. Explicit new-project actions should ask before replacing unsaved work (still to implement). AI tool requests must use existing validated operations; unavailable provider must be labelled and manual controls remain available.

## Implemented in this increment
- Blank homepage submission no longer navigates away; native required validation plus whitespace guard.
- Island seating-side warning uses the same orientation as the 3D renderer. 112 cm is a provisional planning allowance, not an ELKA-approved requirement. No automatic geometry or price changes from this advisory.
- Added bilingual warning and four-orientation regression test.

## Open
Full UX audit in a browser, genuine inference, secure Windows relay integration, premium imagery, kitchen rendering, seating knee-space and hardware checks, Quartzforms verification, complete regression suite and GitHub synchronization. Do not merge until review. No real API keys in the repository.
