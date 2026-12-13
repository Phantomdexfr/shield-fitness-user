# MILESTONE 15 — Fit and finish II (User app Phases 142-148)

**Status: PLANNED 2026-12-13, docs only. Nothing built. This is the frozen spec; no separate spec phase and no mockup phase (these are fixes to approved layouts; each UI phase shows before/after screenshots instead).**
Source: the owner's next round on the real phone (1.4.0 / 1.5.0 screenshots: Progress page, dumbbell workout page) plus a read-only review of `shield-fitness-user_phase141.zip` (app 1.5.0). The review read code only; no project file was changed and nothing was run.
Version: **1.6.0 at Phase 148** (stays 1.5.0 until then). Member app only; `contract/` untouched; no new feature key.
**Rules (same as Milestones 13-14, binding):** one phase per session (split NN-a / NN-b if long); `src/shared/*` pure; dark + gold tokens only, no hex outside tokens, no purple/violet/magenta/pink/cyan; strings in `src/i18n/en.ts`; no truncation and no mid-word or mid-number breaks; weights via `roundKg()`; days in Asia/Kolkata; **Classic is never removed and its look is not changed; UI and visual changes are Premium only** (behaviour fixes work in both styles); new routes get a page tip; keep `data-tour` anchors alive (the Phase 116 tour step `add-exercise` must still find its button after Phase 142); never rewrite a file in full; screenshots of SEEDED data at 360 and 390 px, saved outside the project; the vitest failure set must stay the same as before each phase.
**Owner decision, recorded:** NO new animations or gesture work in this milestone (the ideas list was offered and declined). Do not add any.

---

## 1. What the owner asked for
1. Dumbbell ("per hand") logger: the two wheel columns are not level (the longer label pushes the weight wheel lower than the reps wheel). Make them uniform.
2. **Add exercise** goes DOWN: below the wheels and set list, above "Logger options".
3. Cards are not defined and get big and ugly (Progress page; Body stats page). Keep symmetry everywhere.
4. Take **Body stats** and **food (Protein and water)** out of Progress; put them on Me.
5. Remove the wheel lock (added when the page was cluttered). **Also add a setting to bring the lock back** (answer to "is there a toggle?": there was none).
6. **AI review** should list exercises in the order they were performed.
7. Keep fixing uneven sizes everywhere, properly this time (the last audit missed the Progress page).

## 2. Findings (Reproduced = in the owner's screenshots; Code = read in 1.5.0 source)
### 2.1 Dumbbell logger (item 1)
- **Reproduced:** "Weight per hand (kg)" wraps to two lines, "Reps" is one line, so the weight wheel starts lower than the reps wheel; extra empty space sits above the label row.
- **Code:** string `lg.weight.hand` in `src/i18n/en.ts`; the label row in `src/pages/session/SetLogger.tsx`. Phase 136 reserved a fixed slot for the exercise header but not for these two labels.
### 2.2 Add exercise (item 2)
- **Reproduced:** a large gold "Add exercise" bar sits at the top, above the exercise header, and competes with the pinned gold "Log set".
- **Code:** `src/pages/session/SessionPage.tsx` (Phase 136-b already puts Logger options last: `{sumOn && options}` near line 560); the Phase 116 tour has a required step `add-exercise` anchored on this button.
### 2.3 Cards (item 3)
- **Reproduced (Progress):** the two hero tiles have different content heights; "Workouts, 12 weeks" wraps; the volume number breaks as "1,58,87 / 0 kg"; "Streak (weeks)" is a card inside the This-week card; the ring and the streak tile are not aligned; the Weekly target chips are a sideways-scrolling row cut off at "2 a".
- **Code:** `src/ui/charts/StatTile.tsx` (shared by `ProgressHub.tsx`, `BodyPage.tsx`, `ExerciseProgress.tsx`, `ChartPreview`), `ProgressHub.tsx` (week card, `sf-rt__chips` for targets). The Body stats page has the same tile problem because it uses the same component.
### 2.4 Links (item 4)
- **Code:** `ProgressHub.tsx` ends with rows Body stats (`/progress/body`), Goals, **Protein and water** (`/intake`), Photos, Records, History, Year in review. `src/pages/MePage.tsx` `ME_LINKS` already has Protein and water (`me.intake`) but NOT Body stats. Settings also links Body stats and Protein and water (leave those).
### 2.5 Wheel lock (item 5)
- **Code:** Phase 114 "Tidy layout": `src/ui/components/WheelPicker.tsx` ("armed" state: a wheel only spins after a tap, gold ring, lets go after `ARM_MS`) and `src/ui/styles/premium/tidy.css` (~line 136, `.sf-wheel--idle` / `--armed`). There is no setting for it alone; it only goes away by turning the whole Tidy switch off (Settings -> Appearance -> Interface style -> Custom).
- Logger setting home: `SettingsGroupPage.tsx` ~line 97 (wheels or + / -, Phase 124).
### 2.6 AI review order (item 6)
- **Code:** `src/shared/aiReview.ts`: `sessionText` (~line 295) and the range review (~line 392) sort items by `a.order - b.order`, the position in the workout list. The app never forces an order, so a lift done first but left lower in the list is reported later. Each set already stores `doneAt` (`SetLog.doneAt`, `src/shared/session.ts`), so no migration is needed.
### 2.7 Why the earlier audits missed things (item 7)
- Phases 132 and 139-b checked by eye and with overflow numbers. They never compared sibling sizes. This milestone adds an automatic checker (Phase 146).

## 3. Frozen design
### 3.1 Logger fixes (Phase 142)
- **Wheels always live** in Premium: remove the "armed" state and its CSS; a touch on a wheel spins it at once. **Setting:** Settings -> Workout, next to "wheels or + / -", a switch "Tap a wheel to unlock it", default OFF; when ON the old behaviour returns (idle until tapped, gold ring, lets go after the idle time). Device-only pref (not in the cloud backup, in the backup file like the other `ux` prefs). Works only when wheels are Premium; under Classic nothing changes.
- **Honest trade-off to state in the owner notes:** with live wheels a vertical drag that starts ON a wheel changes the number instead of scrolling the page. The page is short now (focus layout, pinned bar), and the left/right gutters, the label rows and everything outside the wheel boxes still scroll the page. Verify at 360 px that a page scroll is possible from the gutters and labels, and that a short flick on a wheel never scrolls the page by accident.
- **Label slot:** both wheel labels sit in ONE fixed one-line slot; the text uses the Phase 136 `fitText` helper (font steps, then a shorter label such as "Per hand (kg)"); both wheels start at the same y and have the same height. No empty gap above the label row.
- **Add exercise:** moves to the bottom block in this order: set list -> **Add exercise** -> **Logger options** (last). Style: SECONDARY (bordered), so "Log set" stays the only gold action. Edge case: a session with NO exercises keeps Add exercise as the primary action at the top (nothing else to do). The `data-tour="add-exercise"` anchor and the tour step keep working (scroll into view if the tour needs it). Page tip text updated if it names the position.
### 3.2 Move Body stats and food to Me (Phase 143)
- Remove the Body stats and Protein and water rows from `ProgressHub.tsx`. Add `{ to: '/progress/body', key: 'me.body', icon: ..., feature: 'body_stats' }` to `ME_LINKS` (Protein and water is already there). Place Body stats next to Goals / Protein and water in the Premium group split (`GROUP_STARTS` stays valid). Feature-off rows stay hidden. Update the Progress and Me page tips and the Me tests. The Settings links stay. The routes stay `tab: 'me'`. Nothing else on Progress changes in this phase.
### 3.3 AI review order (Phase 144)
- New pure helper (for example `performedOrder(items)` in `src/shared/session.ts` or `aiReview.ts`): items sorted by the time of their FIRST logged set (`doneAt`, warm-ups count as the first touch); ties by list `order`; items with no logged sets keep list order and go after the performed ones (they print nothing anyway when they have no working sets). **Fallback:** if any item that has sets has a set without `doneAt` (old or edited history), use list order for the whole session, so the result never mixes two rules. Supersets: ordered by their first set, which interleaves honestly. Applies to the single-session text AND the range review's per-session line; the numbering `n + 1` follows the new order. No change to stored data, no change to what is included.
- The History session view (`SessionViewPage`) is NOT changed by this phase (only the AI review was asked for).
### 3.4 Card kit (Phase 145; builds on the Phase 136 size kit and `fitText`)
- **StatTile (Premium):** fixed height per size (normal and large), the label on ONE line (fit-to-width, then a shorter string; never wraps), the number on ONE line that shrinks in steps and never breaks (digit grouping stays Indian as the app already formats), the unit beside the number. If the number still does not fit at the floor size, use a compact form (for example `1.59 lakh`); [A] choose the exact compact form in the phase and record it. Tiles in one row have equal height and equal width.
- **Progress week card:** no card inside a card. Ring on the left, a plain stat block (label + number) on the right, vertically aligned to the ring's centre; text lines under them aligned to the same left edge.
- **Weekly target:** replace the sideways chip row by an equal-width control with no horizontal scroll: "From my routine" as a full-width option, then 1-7 as an equal grid (4 + 3 or 7 in one row if each is at least 44 px), same selected style as other controls. Same stored values.
- Applies to Progress, Body stats and Exercise progress (the three StatTile users) and to any other card row the phase finds. Classic untouched: new rules sit under the Premium selectors; component markup changes are additive.
- Test numbers: 15, 1,58,870, 12,34,56,789, 0, a decimal, and the longest label in each row.
### 3.5 Symmetry checker (Phase 146)
- A repeatable Playwright script, `scripts/symmetry-check.mjs`, run against the dev server with the app's own repos seeding the data (method in `docs/BROWSER_CHECK.md`), at 360 and 390 px, Premium, over EVERY route in `src/app/routes.ts` (params filled from the seeded ids) and the sheets that can be opened by a button. Output (outside the project): a JSON and a markdown table (route, width, rule, element, expected vs found).
- **Rules it checks:** (a) siblings in one visual row (same top within 2 px) that share a role (cards, tiles, chips, buttons, rows) differ in height by more than 1 px or in width by more than 2 px; (b) a text token (word or number) broken across lines; (c) computed `text-overflow: ellipsis` or line-clamp anywhere; (d) content clipped sideways in a container that is not marked as an intended scroller (`data-scroll-row`); (e) tap targets under 44 px; (f) the SAME screen in two states changes a header's height (for example the workout header across 3 exercises with different name lengths, and the Log button across 3 weight values).
- The comparison logic is a pure function in `src/shared/symmetry.ts` (takes rectangles, returns findings) with vitest tests; the script only collects rectangles. An allow-list file `scripts/symmetry-allow.json` holds intentional exceptions, each with a reason. The checker is a dev tool: not part of the app bundle, not in `src/` beyond the pure module.
### 3.6 Symmetry fixes (Phase 147)
- Fix every finding from the 146 report with the kit (3.4 and the Phase 136 size kit), or allow-list it with a written reason. Re-run the checker until the report has zero open items. Premium only. Split by area: **147-a** Workout / Today / Train / Me / Body / Library; **147-b** everything else (Settings, Routines and days, History, Progress sub-pages, Exercise, Machine and Muscle pages, Badges, Goals, Records, sheets).
### 3.7 Allowed extras (only these, all tied to the asks)
The "Tap a wheel to unlock it" setting; the symmetry checker and its allow-list; the compact number form; the tour-anchor check.
### 3.8 Not planned (owner said skip)
Any new animation or gesture (set-logged flight, spring buttons, wheel haptics and drum, sheet scale-back, shared photo transition, drag-reorder, collapsing titles, liquid pull-to-refresh, long-press preview).

## 4. Order and reason
Quick, safe behaviour and layout fixes first (142-144), then the card kit (145), then the checker (146) so the big fix pass (147) works from a real list, then the gate (148).

## 5. Owner answers (2026-12-13)
1. Wheel lock: remove it AND add a setting to bring it back (default off).
2. AI review in performed order: yes.
3. Body stats and food move to Me.
4. No animations or gestures in this milestone.

## 6. Not verified
Everything in section 2 comes from the screenshots and from reading code; nothing was run. How a live wheel feels next to page scrolling on a real thumb; the compact number form; Android skins; iPhone Safari; lb mode; gym mode.

## 7. Phases (full entries in `PHASES.md` Milestone 15)
| # | Type | Title | Key files | Verify |
|---|---|---|---|---|
| 142 | E | Logger: live wheels, label slot, Add exercise down | `ui/components/WheelPicker.tsx`, `premium/tidy.css`, `pages/session/*`, `SettingsGroupPage.tsx` | wheels level; setting works; tour step still finds the button |
| 143 | E | Body stats and food to Me | `ProgressHub.tsx`, `pages/MePage.tsx` | Progress rows gone, Me row present |
| 144 | E | AI review in performed order | `shared/aiReview.ts` | order tests incl. fallback |
| 145 | E | Card kit, Progress and Body stats | `ui/charts/StatTile.tsx`, `ProgressHub.tsx`, `BodyPage.tsx`, premium css | tile tests, screenshots |
| 146 | E | Symmetry checker | `scripts/symmetry-check.mjs`, `shared/symmetry.ts` | report produced, pure tests |
| 147 | E | Symmetry fixes (147-a, 147-b) | screens from the report | report has zero open items |
| 148 | G | Gate, release 1.6.0 | docs, version | checklist |
Likely too big for one session, so pre-split if needed: 145, 147 (named halves).
