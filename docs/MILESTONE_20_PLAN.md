# MILESTONE 20: Spectate and compare (User app Phases 196-207)

**Status: PLANNED 2026-12-27, docs only. Nothing built.** Release **1.11.0** at Phase 207.
**Starts after Phase 195** (Milestone 19 gate, still TODO). Source: the owner's chat of 2026-12-27.
Unlike Milestone 19 this one needs **server work (Admin zip, Phase 197)** and a **contract change (Phase 196, both zips)**.

## 1. What it is
A person (the **sharer**) shows a QR. Another (the **spectator**) scans it and can then see the sharer's whole app, view-only,
inside their own app, updated as the sharer trains. The QR is only the invite; data travels through Supabase.
The AI plan feature (M19) is not changed: it stays offline paste / QR.

## 2. Owner rules (binding)
1. Spectator is **view-only**. No action in spectator view changes anything, on either side.
2. The sharer picks the past history at invite time (**1 day to 6 months**); everything new after that follows.
3. **Hidden: progress photos and notes only.** Everything else is visible, including body stats.
4. At most **5 spectators** per sharer.
5. The link has no end date: it lasts until the sharer removes the spectator or the spectator leaves.
6. The spectator keeps their own data and app, and switches between the two.
7. **Compare** is part of this milestone.
8. Zero rupees.

## 2a. STRICT UI NOTICE: declutter and symmetry (binding, every phase that touches the screen)
Same bar as Milestone 18 and plan 19 section 2a. A screen phase is **not DONE** until all of this holds.
1. No duplicate action, repeated label or unasked text or control. One primary button per screen.
2. Buttons in a row equal; edges and centre lines aligned; header actions 44 px on one line with equal gaps; no space kept for
   something hidden.
3. No broken or cut words, no truncation, nothing bleeding; targets at least 44 px.
4. Reuse existing components and tokens; fix in shared CSS first. `docs/design/UI_RULES.md` and `DESIGN_TOKENS.md` bind.
5. Check at 360 and 390 px, tips on and off, larger text; run `scripts/symmetry-check.mjs` with the new screens added and
   leave no new finding. Exceptions get a written reason. If it cannot run, write that under Standing gaps.
6. New UI is Premium only **[A]**.

## 3. Proposed design (Phase 196 freezes it)
### 3.1 Server: the owner's existing core Supabase project
The same project the share relay and free backup already use (`relayConfig()`), with new anonymous Edge Functions and tables
closed by RLS. No accounts, no `supabase-js`, no Realtime: plain `fetch`, like `data/relay/client.ts`.
Not configured = the feature is hidden.

### 3.2 Keys and roles
- One encrypted **feed** per sharer. The data key is made on the sharer's phone and travels only inside the QR.
  The server stores ciphertext only.
- Sharer holds an **owner token** (never in the QR): only it can write, list and remove.
- Each invite is **single use and short lived** (10 minutes **[A]**). Claiming it gives that spectator their own token.
- Removing a spectator deletes their token; leaving does the same. The server enforces the limit of 5.

### 3.3 What is sent
Routines (with schedule), custom exercises, workouts and sets, cardio, body stats, goals, injury marks, exercise choices,
intake logs, the settings needed to show numbers the same way (units, week start and the like), a display name the sharer
types, and the workout in progress. Base: the chunk engine (`shared/chunks.ts`, monthly parts) plus one small `live` part.
**Never:** progress photos, any note field (session, exercise, set, routine item, custom exercise), login or gym details,
tokens, device settings. The filter is an allow-list, so a new field is not sent until someone adds it.

### 3.4 When it is sent
- On each saved set and each change, debounced; queued offline and sent later.
- Spectator view checks for changes about every 10 s while open and visible **[A]**, and fetches only changed parts.
- A closed app sends and receives nothing: updates arrive at the next open.
- With no spectators, the sharer's app sends nothing.

### 3.5 Spectator view
- A clear **Mine / <name>** switch and a permanent banner naming whose data is shown.
- The same screens as the person's own app, fed from a **separate local database per followed person**.
- Writes are refused in the data layer, not only by hiding buttons. Hidden in this view: start / log / edit / delete, share,
  backup, sync, AI plan, settings that change data, reminders, timers.
- Backup, sync, exports and the person's own numbers never read a spectator database.
- Gym screens (membership, check-in, announcements) are not shown.
- One person can follow up to 5 others **[A]**.
- **Numbers come from the shared period.** With a 1-month share, PRs, streaks and totals can differ from the sharer's screen.
  Say so once in the view.

### 3.6 Ending
Sharer removes, or spectator leaves: the server stops at once; the spectator's app deletes that database at its next contact.
A phone that stays offline keeps its copy until then, and screenshots cannot be taken back. Say both on the invite screen.
Sharer "Stop all" deletes the feed from the server.

### 3.7 Compare
Me against one followed person, over the shared period: routines side by side, workouts per week, sets and volume, muscles
trained, and best sets on exercises both did. Read-only. Weights shown in the viewer's units.

## 4. Limits of the free plan (checked on supabase.com 2026-12-26)
500 MB database, 5 GB egress, free projects pause after 1 week of inactivity, limit of 2 active projects. Check current
Edge Function call limits in Phase 196 and size the polling interval from them. The contract already has a scheduled
keep-alive function; Phase 197 confirms it runs.
**[A]** Per-feed size cap 3 MB and per-IP rate limits; the server owner can tune them.

## 5. Out of scope
Spectator edits, chat, comments, reactions, push notifications, coach programs, photos, Admin screens.

## 6. Phase map
| Phase | Type | Where | What | Verify |
|---|---|---|---|---|
| 196 | D | both zips | `contract/spectate.md`, feature key `spectate`, version 1.2.0, checksums, mockups (`docs/design/M20_MOCKUPS.md`), allow-list, fixtures | identical `contract/`; owner approves |
| 197 | E | **Admin zip** | tables, Edge Functions, limits, purge, deploy steps (`docs/handoff/M20_SERVER.md`) | function tests; owner deploys |
| 198 | E | User | pure: encryption, feed parts, allow-list filter | tests: no photo or note field gets through |
| 199 | E | User | invite QR, scan, join, client calls | mocked server tests |
| 200 | E | User | sharer publishing: history window, changes, live workout, offline queue | tests; nothing sent with no spectator |
| 201 | E | User | spectator database, fetch, polling, wipe | tests; own database untouched |
| 202 | E | User | Mine / name switch, banner, writes refused | test every write path is refused |
| 203 | E | User | view screens A: Today, routines, live workout, history | browser check |
| 204 | E | User | view screens B: progress, body, heatmap, library, Me | browser check |
| 205 | E | User | spectator list, remove, leave, stop all, limits | two-browser check |
| 206 | E | User | Compare | tests, browser check |
| 207 | G | User | release 1.11.0 | typecheck, M20 and guard tests, symmetry report, two-phone checklist |

One phase per session. A screen phase that is too big is split (NN-a / NN-b). 198 onwards can be built against a mocked
server, but nothing works for real until 197 is deployed.
