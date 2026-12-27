# Owner checklist: release 1.11.0 (Spectate and compare, with Bring your own AI)

Written in Phase 207 (gate). **Nothing here was run by Claude on a phone, on iOS Safari or against a real server.**
Use two phones, Premium layout: **Phone A** (shares) and **Phone B** (watches), one iPhone and one Android if you can.
Stop at the first failure and send me the item number.

**Spectate is hidden in this release** (server not deployed). Run section A only; skip 0.1, 0.2 and B to D. No tag: use
Actions -> Deploy -> Run workflow.

## 0. Before publishing
- [ ] 0.1 Phase 197 (server, Admin zip) is built and deployed. **Do not publish 1.11.0 before this.**
- [ ] 0.2 Approve the Phase 196 mockups and what is visible to a watcher.
- [ ] 0.3 Push, tag `v1.11.0`, green "Deploy" run (see `GITHUB_UPDATE_PUSH.md`). No build was run in the sandbox.
- [ ] 0.4 Open the app twice on both phones. Settings -> About shows 1.11.0. Your data is still there.

## A. Build with AI (not released before)
- [ ] A1. Build a prompt, use it in a chatbot, paste the code back, preview, add the routine.
- [ ] A2. Change that routine with a second code, then undo.
- [ ] A3. Read a code by QR. Try the gym photo code and the weekly coach.

## B. Invite
- [ ] B1. Phone A: invite someone. Phone B: scan the invite. Both lists show the link.
- [ ] B2. Scan the same invite again: it is refused.

## C. Live and view
- [ ] C1. Phone A: start a workout and log a set. Phone B: Today shows it, Watch shows the live set.
- [ ] C2. Phone B: in their view, look through Today, Train, History, Progress, Body, Library and Me. Nothing can be changed. No notes or progress photos of theirs appear.
- [ ] C3. Switch to Mine: your own data is unchanged.
- [ ] C4. Phone A offline, log a set, go online: Phone B gets it.
- [ ] C5. Make a backup file on Phone B: it holds none of Phone A's data.

## D. Compare and end
- [ ] D1. Phone B: Compare. Numbers look right in your units.
- [ ] D2. Phone B: Stop watching. Their copy is gone.
- [ ] D3. Join again, then Phone A removes Phone B. Phone B loses the copy at its next contact.
- [ ] D4. Phone A: Stop all.

## Known not checked
- No symmetry report was run at this gate (skipped on the owner's word).
- Real server, real phones, iPhone Safari, camera scanning. The full test suite was not run.
