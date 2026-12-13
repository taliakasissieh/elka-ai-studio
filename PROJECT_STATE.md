# Project state — 2026-12-11

**Live:** V11 (`main` @ `44610cc`). The live site is unchanged.

**In development:** branch `v12-unified`, built on that commit and backed up by tag `v11-live-backup`. It holds:
1. V11 unified with the unpublished V10-dev (requirements engine, ELKA Design File, CV Bridge).
2. V11 regressions fixed: honest AI labels; the island is kept at a smaller size instead of being locked at its width.
3. New interactive editor: a wardrobe editor and per-cabinet kitchen 3D interaction.
4. New source-referenced knowledge base and deterministic validation.
5. Permanent feature inventory and its check.

See `docs/V12-RELEASE-NOTES.md` and `docs/FEATURE_INVENTORY.md`.

**Blocked:** pushing the branch and opening the pull request. The Claude GitHub App needs Contents and Pull-request write access to this repository.

**Done in the second round:** kitchen intelligence, all furniture categories, homepage free text, presentation and Blender from the same geometry, material recheck, full test run. See `docs/V12-RELEASE-NOTES.md` §6.

**Next:**
1. Push, open the pull request, owner review on a real iPad, merge, then verify GitHub Pages.
2. Test genuine AI (Claude in the app; Ollama on the showroom PC), voice and Blender on the real devices.
3. Re-verify Quartzforms Forest.
4. Kitchen seating clearance and appliance-model door sizes.
