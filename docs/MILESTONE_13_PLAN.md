# MILESTONE 13 — Trust and polish (User app Phases 118-132)

**Status: PLANNED 2026-12-12, docs only. Nothing built. This file is the frozen spec: no separate spec phase is needed.**
Source: a review of `shield-fitness-user_phase117.zip` (sha256 `8942a8ff31d0eeeb2da12e8d74a0e481d291ba755d60e775dd0c3f5995f10555`, app 1.3.0, last logged phase 117b). Checks ran on a throwaway copy; no project file was changed by the review.
Version: **1.4.0 at Phase 132** (stays 1.3.0 until then). Member app only; `contract/` untouched unless a phase says so (none planned).
Standard the owner asks for: **premium, never cheap or rushed.** He writes casually; reply in plain, short English.
**All five owner questions are answered (section 8).**
**Rule for every UI phase in this milestone:** screenshot with SEEDED data at 360 and 390 px before calling it done; save the screenshots OUTSIDE the project folder.
**Standing gaps every phase records (never claimed):** real phone, iPhone Safari, vibration, Holo Lab 3D speed on a low-end phone, lb mode, connected/gym mode.

---

## 1. What the owner asked for

1. Every exercise must be recognised by muscle badges (example: seated calf raise is not).
2. Workout page: fix the stuck exercise name / timer card overlap; make the timer compact, on top, and running across pages.
3. UI still feels cheap, rushed and AI-made: review it and bring it to a real premium standard.
4. "Last time / beat this" must respect the day (same exercise on chest day and shoulder day is a different effort).
5. On session/day completion, the Holo Lab auto-plays: focuses each muscle, shows what was done on it (kg/lb), covers cardio and all other types, and says what to avoid next day.
6. Real badge designs; separate the other badge view from the strength badge page (he wrote "exceprice badge"; read as **Experience**, confirm if unsure).
7. Swipe to change pages.
8. Proper animations on every swipe action.
9. **Added later:** assisted pull-up suggestions go the opposite way to everything already fixed.
10. **Added later:** play the day or week review from History.

Rule from the owner: suggest extras **only** where they serve these items. Do not invent unrelated features.

---

## 2. Project rules that shape the plan

- One phase per free-plan session; each phase must be small. Split as NN-a / NN-b if needed.
- `contract/` is read-only and shared with the Admin app. Fix behaviour in app code (as `src/shared/badges/calibration.ts` does). `contract/features.catalogue.json` holds feature keys and the registry test requires every key to be there: **reuse existing keys** (`holo_atlas`, `muscle_badges`, `overload_suggestions`, `flexible_session`); a new key means a contract phase and a copy to the Admin zip.
- `src/shared/*` stays pure (no DOM, no clock).
- Dark + gold tokens only, no hex outside tokens, no purple/violet/magenta/pink/cyan, no truncation, strings in `src/i18n/en.ts`, weights via `roundKg()`, days in Asia/Kolkata.
- **Classic (1.2.0 look) must never be removed** unless the owner says so.
- New routes need a page tip (Phase 117b covers every route). Keep `data-tour` anchors alive or update the Phase 116 tour.

**DECIDED (owner, 2026-12-12): retire nothing.** Classic stays. **UI changes are Premium only (owner, 2026-12-12): Classic's look and layout are not touched.** Real bug fixes (assisted direction, timer, badge counting, day-aware last time) and behaviour features work in both styles, with no Classic visual redesign. Where a new element has no Premium-only slot (for example the timer bar), it appears in both with minimal styling, and Classic otherwise stays as it is.

---

## 3. Findings

"Reproduced" = seen running. "Code" = read in source.

### 3.1 Badges (item 1)
- **Reproduced:** seated calf raise 3×15 at 60 kg, 75 kg male: `calves` and `soleus` unranked (bench 3×8 ranked chest).
- **Cause (code):** `src/shared/badges/core.ts` `DEFAULT_MAX_REPS = 12`; `benchmarkE1RM` (`thresholds.ts`) returns null above it. Only core ladders allow 30. The exercise itself is correctly mapped to `seated_calf_raise`.
- `contract/dataset/strength_ladder_map.csv`: 357 of 634 rows are `none` (cardio 79, bands/suspension/balls 74, carries/holds 40, explosive 33, mobility 12, assisted 5, neck 3, 111 with no rule). `CORE_MAP` in `core.ts` adds some core ones back.
- **All 634 exercises have muscle rows** in the compiled `muscle_map`. No data is missing for "count it somewhere".
- No ladder ranks `serratus_anterior`, `tibialis_anterior`, `neck`, `cardio`, `full_body`.
- Without sex and bodyweight nothing is shown (`needs_input`).
- Strength uses strict rules (`calibration.ts`): repeat in 2 sessions from Gold, estimate cap Diamond, at most 3 tiers above experience. Keep these.

### 3.2 Workout page (item 2)
- **Reproduced:** start rest, go to Today, come back: timer gone.
- **Cause (code):** rest state is `useState` inside `src/pages/session/SetLogger.tsx`, mounted only while the exercise is open (`SessionPage.tsx` ~line 385). `HoldTimer.tsx` is the same.
- **Code:** `.sf-lg__rest` has `z-index: 6`, the sticky name header `z-index: 5` (`src/ui/styles/premium/logger.css`), so the card paints over the name.
- **Reproduced (390 px):** the sticky name sits at `safe-top + 52px` and content scrolls through the empty strip above it.
- The rest card is about 160 px tall (three buttons wrap to two rows).

### 3.3 UI (item 3), from screenshots at 390×780 with seeded data
- The floating "i" tip button (z 30) covers "Log set" and list rows.
- Body: the figure is almost invisible (dark on dark); three rows of controls sit above it; the chip row is cut at the right edge.
- Same dark rounded box everywhere and gold on too many things: no hierarchy.
- Workout: boxes inside boxes; wheels about 220 px tall push "Log set" down; machine photo is a floating white tile.
- Library: 634 near-identical text rows.
- Train: repeats History and Progress (also on Me), carries a logger setting, shows `2026-12-11`.
- Me: a plain settings-style list, no identity or stats.
- Badge page: one flat shield shape.
- Past phase notes show many screens were never looked at with real data. **New rule for M13 UI phases: screenshot with seeded data at 360 and 390 px before calling done.**

### 3.4 "Last time" (item 4)
- **Code:** `resultsFor()` in `src/shared/logger.ts` filters by exercise id only. It ignores day, focus, variation, setup and position. `overload()` and `restHistory()` inherit this.
- `Session` already stores `routineId`, `dayId`, `dayName`, so the fix works on existing history with no migration.

### 3.5 Assisted exercises (item 9)
- **Reproduced:** 3×12 at 30 kg **assist** (range 8–12, step 5): suggests **35** (`add_weight`, easier). After five sessions of 3×6: suggests **25** (`deload`, harder). Both inverted.
- **Cause (code):** `overload()` treats the logged number as load. Only `src/shared/history.ts` (`isAssistedRef`, `liftedSets`, used for volume) and the AI review flip it (bodyweight − assist, 70 kg fallback).
- Slugs: `assisted-pull-up`, `assisted-chin-up`, `assisted-dip` (detection is the `assisted-` prefix).
- **Also check, same raw number (code-level suspicion, verify):** `pr.ts` records and toasts ("heaviest set" = most help), `lastTime` trend arrow, warm-up ramp (lighter = less help = harder), rest timer e1RM fraction, exercise progress charts, goals.

### 3.6 Holo Lab (item 5)
- Exists: `src/atlas/scene.ts` (`select(unitId, fly)` with camera tween, `view()`), `src/pages/atlas/AtlasPage.tsx`, `atlas.json` (39 units), mapping files in `docs/atlas/`, 2D fallback, low-power mode, ask-before-download on data saver.
- Missing: per-muscle shading, auto-play sequence, captions, player controls.
- Model is male only; 5 muscles are approximate shapes; about 2.6 MB, not precached.
- Recovery states exist: `src/shared/recovery.ts` (fatigued / recovering / ready / fresh).

### 3.7 History (item 10)
- `src/pages/history/HistoryPage.tsx`: month calendar, Monday-first, tap a day to filter. No week action. `/history/:id` is the single session view.

### 3.8 Swipes (items 7, 8)
- Existing: edge swipe-back (`src/app/pageMotion.ts`, `ui/components/motion.ts`), set-row swipe with follow (`SetLogger`), body figure front/back (`BodyPicker`), superset partner (`PartnerSheet`, acts only on release), recap cards, form cue card (scroll-snap), sheet drag, wheels.
- No swipe between tabs.

---

## 4. Frozen design

### 4.1 One load model (assisted)
- One pure module answers: effective load, direction of "harder", display label. Every consumer in 3.5 uses it.
- `effective = max(0, bodyweight_on_that_date − assist)`.
- Do not edit the contract-mirrored `overload()` rules; adapt around it: feed effective load, take the number of steps decided, apply to assist: `newAssist = lastAssist − steps × step` (deload: more assist). Never below 0.
- Wording: "Assist 30 kg", "Try 25 kg assist × 8". At 0 assist suggest moving to the unassisted lift.
- No bodyweight logged: ask; progression by assist still works without it. Records = least assist / highest effective load.
- Stored sets are unchanged.

### 4.2 Badge coverage
Invariant, covered by a test over all 634 plus custom exercises: **logging a valid set always changes something visible on every muscle it trains.**
- Count reps up to 30 on all ladders using the existing taper (above 12 counts a third).
- Add bodyweight ladders (push-up variants, lunges, squats, glute bridge, rows) as app-code additions like `CORE_LADDERS`, marked `estimate`.
- Muscle states: Ranked (tier) / Trained (worked, no strength test) / Not trained. Never blank for trained muscles.
- Cardio, mobility, holds, bands: Experience credit (sets or minutes); never invent a kg strength value for them.
- Assisted pull-up, chin-up, dip rank on the parent ladder using effective load.
- Missing sex/bodyweight: show Trained/Experience and a prompt, not an empty page.
- Each unranked muscle says what to log to rank it (partly exists: `suggest`).

### 4.3 Timer
- One app-level store holding rest and hold timers as **end/start timestamps**, persisted, restored after reload.
- Slim bar (about 44 px) under the status bar, above the exercise name, on every page: time, progress line, next set target, +15, skip. Tap = back to the exercise; −15 in a sheet.
- Sticky exercise name sits directly under whatever is above it, with no see-through gap; nothing paints over it.
- Survives collapse, "Mark done", page changes. New set replaces it; finish or delete workout clears it.
- **Honest limit:** correct time on return, but a PWA cannot reliably alert while locked without a push server, and iOS web apps cannot vibrate. Keep the existing wake lock.

### 4.4 Day-aware "Last time"
Pick the reference in this order:
1. Same routine day (`routineId` + `dayId`), else same `dayName`.
2. Same muscle focus, derived from the session's muscles (covers free and quick workouts).
3. Prefer same variation/setup, then similar position (first vs after other work for that muscle).
4. No match: show "From Shoulder day · 40 kg × 10" as information only, no "beat this", no suggestion to add weight.
Applies to last-time, overload (including deload streaks), auto-fill and rest history. Records and badges stay global. Always label the source; let the user tap to see other days.

### 4.5 Recap player (Holo Lab)
- One player, fed by a list of sessions: **just finished**, **a day**, **a week** (a plan week: ends when the last planned day is logged; Mon-Sun IST when there is no plan; see section 8, answer 5).
- Entry: auto-starts after Finish (skippable, can be switched off); "Play day" for a picked day in History; "Play week" on each calendar week; "Play" on a session view.
- Flow: whole body shaded by load → fly to each muscle (caption: sets, load share, exercises, records) → untouched muscles → summary. Controls: play/pause, previous/next, scrub, skip, close.
- Top 6–8 muscles get their own stop; the rest are grouped, so it stays about 60–90 s.
- Week adds: day strip, per-day contribution, muscles missed, change from the previous week.
- **Load share, not "tension":** Σ(effective load × reps × muscle weight), in the user's unit. The app cannot measure tension; say "estimated".
- Next-day advice per muscle: Rest / Light / Ready from `recovery.ts`, as guidance, never medical. **Only for the latest training; hide it on old replays.** End card: what the next routine day can safely push.

Edge cases that must have a defined result:
| Case | Behaviour |
|---|---|
| Bodyweight | bodyweight fraction + added weight; if unknown, show reps |
| Assisted | effective load (4.1) |
| Dumbbells | decide per hand vs total once; state it; same as badges' `load_mode` |
| Holds, carries | time; carries also show weight |
| Cardio | minutes, distance, incline; never added to kg |
| Bands, mobility | sets/time, no kg |
| Warm-ups, skipped | excluded |
| Cardio-only or one-set session | short valid recap |
| Empty day/week | no Play button |
| Plan week not finished yet | not a finished week: no "Play week" until the last planned day is logged or the 7-day cap closes it |
| Skipped plan day | week still closes at the 7-day cap; skipped day listed as missed |
| Several sessions a day | merged |
| Custom or later-deleted exercise | use stored picks, else "not mapped" line |
| Edited or deleted history | computed fresh each time |
| Female figure | 3D is male only: offer the 2D female figure |
| No WebGL, low power, model not downloaded, offline | 2D player with the same captions |
| Data saver | ask before download |
| Reduced motion | no fly-throughs; step-through cards |
| App backgrounded | pause |

### 4.6 Badge art and pages
- Nine distinct emblems (Wood, Beginner, Bronze, Silver, Gold, Platinum, Diamond, Master, Olympian): silhouette and detail grow with tier, not just colour. Inline SVG, tier tokens, readable at 24 px, tier name always written. Diamond must not read as violet.
- **Strength** = shields, kg based. **Experience** = medallions, work based. Two pages (or two clearly separate routes) with their own explanation and progress.
- Unranked and Trained states have their own art. Unlock animation appears in the recap finale and respects reduced motion.
- Show the owner the art before wiring it in.

### 4.7 UI direction
- One focal point and one primary action per screen; gold only for action and achievement.
- A set type scale and spacing rhythm; fewer borders; at most one level of card.
- Workout: one-exercise focus view, compact set rows, shorter wheels, "Log set" pinned at the bottom; the full list stays reachable (the app never forces an order).
- Body: large, clearly lit figure first. Library: muscle thumbnails, grouped. Me: profile header with rank and recent training. Train: no duplicates, friendly dates, setting moved to Settings.
- Move the "i" button into the header.
- **Mockups of Workout, Body and Today need the owner's approval before UI code.**

### 4.8 Swipes
- One shared gesture behaviour: follows the finger, rubber-band at limits, spring back, flick by velocity, action label revealed behind, Android haptic, reduced motion off.
- Tabs: swipe between Today, Body, Train, Library, Me only. Sub-pages keep edge swipe-back.
- Tab swipe never starts on: body figure, chip rows, set rows, wheels, charts, sheets, 3D canvas, sliders, inputs, or the screen edges (system gestures).
- A vertical scroll must never turn into a swipe. Every swipe action also has a button.

### 4.9 Allowed extras (only these, all tied to the asks)
"Log this to rank it" hint; badge unlock in the recap; next-routine-day card at recap end; next set target in the timer bar; tap "Last time" to see other days.

---

## 5. Order and reason
Harmful or broken behaviour first (assisted, timer, badges, last-time), then the design approval, then UI, swipes on the new layouts, badge art, recap (needs the load model and badges).

## 6. Regression baseline
The Phase 114 log records three tests already failing: `tests/app/routes.test.ts`, the Sheet test in `primitives.test.tsx`, the NumberRow test in `buttonKit.test.tsx`. Not re-run in this review. No full suite or build was run.

---

## 7. Phases to add (MILESTONE 13 — Trust and polish)

| # | Type | Title | In scope | Key files | Verify |
|---|---|---|---|---|---|
| 118 | E | Assisted load direction | 4.1 across suggestions, records, trend, warm-ups, rest, charts, labels | `shared/history.ts`, `shared/logger.ts`, `shared/pr.ts`, `SetLogger.tsx` | the two reproduced cases now give less / more assist |
| 119 | E | Persistent timer and sticky fix | 4.3 | `SetLogger.tsx`, `HoldTimer.tsx`, `SessionPage.tsx`, `app/Shell.tsx`, `premium/logger.css` | timer survives navigation and reload; scroll screenshots |
| 120 | E | Every exercise counts | 4.2 engine | `shared/badges/*`, `data/repos/badges.ts` | coverage test over 634; calf 60×15 is not blank |
| 121 | E | Day-aware last time | 4.4 | `shared/logger.ts`, `data/repos/logger.ts` | same lift on two days gives two references |
| 122 | D | UI direction and mockups | 4.7, owner approval, update `docs/design/*` | docs only | owner says yes |
| 123 | E | UI I: workout screen | approved focus layout | `pages/session/*` | seeded screenshots 360/390 |
| 124 | E | UI II: Today, Train, Me, tip button | 4.7 | `pages/today`, `session/TrainPage.tsx`, `MePage.tsx` | same |
| 125 | E | UI III: Body and Library | 4.7 | `pages/body`, `pages/library`, `ui/body` | same |
| 126 | E | Shared swipe behaviour | 4.8 core, apply to rows, figure, partner, recap | `ui/components/motion.ts`, `app/pageMotion.ts` | pure gesture tests |
| 127 | E | Swipe between tabs | 4.8 tabs and exclusions | `app/Shell.tsx`, `app/pageMotion.ts` | conflict list checked |
| 128 | E | Badge art and split pages | 4.6 | `pages/badges/*`, tokens | owner approves art |
| 129 | E | Recap data engine | pure summary for session/day/week, load share, edge cases | new `shared/recapPlayer.ts` | test per table row in 4.5 |
| 130 | E | Player: 3D shading and controls, 2D fallback | 4.5 | `atlas/scene.ts`, `atlas/logic.ts`, new player page | 3D and fallback both play |
| 131 | E | Entry points | auto after Finish with off switch; History day and week; session view | `SessionPage.tsx`, `pages/history/*`, `routes.ts`, page tips | all entries work |
| 132 | G | Gate, release 1.4.0 | checks, `docs/OWNER_CHECKLIST_1.4.0.md` (iPhone + Android) | docs, version | checklist |

Likely too big for one session, so pre-split if needed: 118, 120, 123, 130.

## 8. Owner answers (2026-12-12; all five answered)
1. Retire Classic? **ANSWERED: no, retire nothing.** Classic stays; UI changes are Premium only; Classic keeps its look. Fixes and behaviour work in both styles.
2. Dumbbell weight per hand or total? **ANSWERED: default, per hand** (the logger label says so).
3. Recap auto-plays after every workout? **ANSWERED: yes, skippable, with an off switch.**
4. "Exceprice badge" = Experience? **ANSWERED: both Strength and Experience badges** (two separate pages, as in 4.6).
5. Week definition? **ANSWERED: the week ends when the last session of the plan is logged** (not a fixed calendar week). [A] rule, see 4.5: with a routine, a recap week = from the first session logged after the previous week closed, until the last planned day of the routine is logged; if 7 days pass without that, the week closes anyway so it never stays open; with no routine (free workouts) it falls back to Monday-Sunday IST. The History calendar stays Monday-first.

## 9. Not verified
Real phones and iOS Safari; Holo Lab 3D performance; lb mode; connected/gym mode; custom exercises in badges; the suspected assisted effects listed at the end of 3.5.
