# MILESTONE 18: Straight and clear (User app Phases 170-184)

**Status: PLANNED 2026-12-25, docs only. Nothing built.** Release **1.9.0** at Phase 184 (stays 1.8.0 until then).
Source: the owner's real-phone screenshots of 1.8.0 and chat of 2026-12-25. Findings were reproduced from the 1.8.0 code in headless
Chrome (360 px, seeded data). Nothing was tested on a real phone.
Member app only. No server work, no new dependency, `contract/` untouched, no new feature key.

## 1. Owner rules (binding)
1. **Premium only.** Classic is never removed or restyled. (Plain logic bugs, such as F4b, and 3D model data may reach both.)
2. **Declutter and symmetry everywhere possible**, on every page and sheet. No duplicate buttons, no broken words, matching header buttons.
3. **Similar days: suggest, then the person confirms.** Never merge by itself. Every link can be undone.
4. **The opening animation plays whatever the battery level or power mode.**
5. `docs/design/UI_RULES.md` binds. No truncation, 44 px tap targets, strings in `src/i18n/en.ts`, dark and gold tokens only.
6. Phone first (320-430 px). Offline, on the device, zero cost.

## 2. Findings (evidence: `docs/design/M18_FINDINGS.jpg`)

### F1 Today card (fixable, small)
- `pages/today/TodayPage.tsx`, `notice`: three buttons in one `.sf-rt__row`; equal-width rule in `premium/tidy.css` plus
  `.sf-btn__label { overflow-wrap: anywhere }` breaks "Train any/way" and "Swa/p". Measured 81 x 90 px at 360 px.
- "Swap day" and "Rest" are repeated by the buttons under "Start workout".

### F2 Header buttons (fixable, small)
- The "i" (`ui/components/PageTip.tsx`, fixed by `premium/shell.css`) is 32 px with centre y 28; back and Customise are 44 px with centre y 38.
- `premium/shell.css` `.sf-hs-page .sf-subheader__right { margin-inline-end: 40px }` applies even with tips off: Customise sits 56 px from
  the right edge, back sits 12 px from the left. `.sf-subheader--tidy` also always reserves 40 px padding.
- Right actions exist on History, routine week, Tracker, Tracker day.

### F3 3D muscles look torn (fixable, medium to hard)
- `atlas.json` marks four units `fitted` (made-up shapes, meshes in `fit2.bin`): internal_oblique, rectus_abdominis,
  transversus_abdominis, multifidus.
- Internal oblique pokes through external oblique: ragged grey patches at both sides of the waist (a tap on a patch selects Internal oblique).
- Rectus abdominis lights as two flat ridged slabs.
- Small gold specks below the chest (a tap there selects Pectoralis major) and a dark slit down the front midline (a tap there selects
  Latissimus dorsi, seen through the gap).
- `docs/handoff/zanatomy_meshes.json` holds external oblique, serratus and others, but **no rectus abdominis and no internal oblique**.
  Those need a new extraction from Z-Anatomy (source and CC BY-SA 4.0 notes in `docs/handoff/HANDOFF_M16.md`). Not tried; may be blocked.

### F4a Replay shading in 3D is gold on gold (fixable)
- `atlas/scene.ts` solid look: current muscle (`uHi`) and load shading (`uHeat`, `solidHeat()` in `atlas/logic.ts`) both mix toward gold,
  so on a "Front Delts" step the triceps look just as lit as the delts.
- Lower chest and Upper chest light the identical whole pectoral (one unit). Splitting it is harder and optional.

### F4b Replay 2D figure has a real bug (fixable, small)
- `pages/atlas/RecapPlayerPage.tsx` `bands()`: `s.share || s.sets`. A muscle with share 0 and 3 sets counts as "3", which is bigger than
  every share (fractions of 1). Seen: abs (share 0) at full brightness while lower chest (31%) was the dimmest band.
  `recapSequence.ts` `heatFor()` already does it right (`anyKg`).

### F5 Tracker (fixable, biggest job)
- `shared/tracker.ts` `trackDay` matches only `routineId` + `dayId`. A new or copied routine starts empty; free workouts are ignored.
- Tracker pages have no charts and no map. History has no link to the tracker (only the routine week page does).
- Chart parts already exist: `ui/charts` (LineChart, BarChart, AreaChart, HeatGrid, Sparkline, StackedBar).

### F6 Symmetry checker (baseline: `docs/design/M18_SYMMETRY_BASELINE.md`)
- 95 open findings (84 tap-size, mostly 42 px calendar days; 9 sibling-size; 2 broken-token), 173 allow-listed.
- It missed F1 (never seeds a recovery warning) and F2 (no header alignment rule).

### F7 Opening animation (fixable, small)
- No code reads the battery for it. `ui/splash/player.ts` shows a still logo when `motionAllowed()` is false, which includes the phone's
  `prefers-reduced-motion`; many Android battery savers turn that on. **Likely cause, not confirmed on the owner's phone.**
- `ui/styles/base.css` also forces every animation to 0.01 ms under `prefers-reduced-motion`, so `#splash` must be exempted there.
- `tests/app/splash149.test.ts` expects the still logo for the phone setting; update that case.

## 3. Features and rules

### 3.1 Headers (172)
One header layout: back on the left, up to two 44 px actions on the right, same size, same centre line, same edge gap. The "i" is one of
those actions. With the "i" off or absent, the other action moves to the edge. No space is reserved for something not shown.

### 3.2 Today card (173)
The recovery note becomes one short line with "Train anyway" only; Swap day and Rest today below do the rest (and also mark the hint done).

### 3.3 Sweep (174, 175)
Every route and sheet at 360 and 390 px, tips on and off, and larger text: no broken words, no duplicate actions, equal buttons in a row,
44 px targets, aligned edges. Fix in shared CSS or components first, page by page second. Each intentional exception gets a written reason.

### 3.4 Opening animation (176)
Plays regardless of battery, power mode and the phone's reduced-motion setting.
**[A]** The app's own Settings > Appearance > Motion = Reduced still shows the still logo, since that is the person's explicit choice.
Classic keeps no animation.

### 3.5 Replay colours (177)
Current muscle = full gold. Trained earlier = one clearly different quiet bronze/grey family (tokens only). Untrained = grey. Add a small
legend. Never rely on brightness of the same gold. Fix F4b with the `anyKg` rule.

### 3.6 3D muscles (178, 179)
178: no poke-through, no specks, no midline slit; a fitted unit is drawn only when lit, or pushed inside (pick by screenshot).
179: replace rectus abdominis and internal oblique with real meshes; credits updated. If the source cannot be fetched, record BLOCKED,
keep 178's result and move on.

### 3.7 Similar days (180, 181)
- **The owner's intent:** past training carries over. Days with the same or similar exercises, from any earlier routine (current, old,
  edited or deleted) or free workout, are tracked together as one history, after the person confirms.
- A "day" = a routine day, or a free workout.
- Match on the **exercises actually logged in past sessions**, not only the routine's current list (routines get edited and deleted).
- An exact match is suggested too; it is never merged by itself.
- Each shared exercise shows its whole history across the combined days, so a new routine starts with the earlier numbers.
- Match on the set of exercises. **[A]** Suggest when shared / all exercises is at least 0.6 with at least 3 shared. Day names never
  decide alone. 170 freezes the numbers with fixtures.
- Suggestion shows both days and the shared exercises: Combine / Not the same. A "no" is remembered. Combined days can be separated.
- Combining changes only how the tracker reads history. Sessions and routines are never edited.
- Compare only exercises both sides did; list the others separately. Never compare total volume across different exercise sets without saying so.
- Links are stored on the device and travel in backup. Where they are stored is frozen in 170.
- Deload/Cut labels stay.

### 3.8 Charts, map, History access (182, 183)
- Tracker day: volume trend, top-set trend per exercise, muscle map of what the day trains, week heat grid.
- History gets one entry point to the tracker, and a session from a tracked day links to that day. One main action per screen.

## 4. Fixtures (180)
Renamed day; copied routine; new routine with 4 of 5 same exercises; same name but different exercises (no suggestion); free workout that
matches; deleted routine; edited routine (old sessions keep their own exercises); exact same day in two routines; one-exercise day; variations/grips stay separate; "no" remembered; separate after combine; kg and lb.

## 5. How to reproduce in the sandbox
Read `docs/BROWSER_CHECK.md`. Also: set `navigator.hardwareConcurrency` and `deviceMemory` to 8 in the init script (else the 3D page runs
in low power); launch Chromium with `--use-gl=swiftshader --enable-unsafe-swiftshader`; seed a session about 0.7 days old on the same
muscles to get the recovery warning; in the replay press "Load 3D view".

## 6. Phase map
| Phase | Type | Scope | Key files | Verify |
|---|---|---|---|---|
| 170 | D | Freeze layouts, colours, match rule, storage; mockups | this file, new `docs/design/M18_MOCKUPS.md` | owner approves |
| 171 | E | Checker: header rule, warning state, tips on/off, large text | `scripts/symmetry-check.mjs`, `shared/symmetry.ts` | new tests; it reports F1 and F2 |
| 172 | E | Headers | `SubPageHeader.tsx`, `PageTip.tsx`, `app/Shell.tsx`, `premium/shell.css`, `tidy.css` | measured boxes, tips on/off, Classic same |
| 173 | E | Today card | `TodayPage.tsx`, `premium/today.css` | 320/360 px, large text |
| 174 | E | Sweep A: Today, Train, routines, session, history | from 171 report | report for these routes |
| 175 | E | Sweep B: Body, Library, exercise, progress, Me, settings, sheets | from 171 report | report near zero; reasons for the rest |
| 176 | E | Opening animation always plays | `splash/player.ts`, `splash.css`, `base.css`, `splash149` | reduced-motion emulation animates |
| 177 | E | Replay colours and 2D bug | `atlas/scene.ts`, `logic.ts`, `RecapPlayerPage.tsx`, tokens | test for F4b; 3D screenshots |
| 178 | E | 3D repair | `atlas/scene.ts`, `logic.ts` | front/back/side screenshots |
| 179 | E | Real abs and internal oblique (may BLOCK) | `public/atlas/*`, `content/credits.json`, `atlas.json` | screenshots, credit, size |
| 180 | E | Day matching, pure | new `shared/dayMatch.ts`, `shared/tracker.ts` | section 4 |
| 181 | E | Suggest, confirm, combined tracker | `pages/routines/Tracker*`, `useTracker.ts`, repo | combine, refuse, separate, backup |
| 182 | E | Charts, map, heat grid | `TrackerDayPage.tsx`, `ui/charts` | empty, one week, many weeks |
| 183 | E | History access | `pages/history/*` | reachable in two taps |
| 184 | G | Release 1.9.0 | version, `docs/OWNER_CHECKLIST_1.9.0.md` | owner's phone |

172 to 179 and 180 to 183 are independent tracks: either may go first after 171.

## 8. Frozen in Phase 170 (2026-12-25; overrides the sections above where they differ)
Screens: `docs/design/M18_MOCKUPS.md` (PROPOSED). Data shapes: `API_CONTRACTS.md` "Milestone 18".

### 8.1 Headers (171 checks, 172 builds)
Header buttons are 44 x 44 px, centres within 1 px vertically, back's left gap = last action's right gap within 1 px (12 px), 8 px between actions. Order from the right: "i", then the page action. Nothing reserved for an absent button.
171 states: tips on and off; a recovery warning on Today; widths 360 and 390; larger text = root font size 125%.

### 8.2 Replay (177)
Step table in mockup R1. New token `--atlas-done: #8C6650` (contrast 2.4:1 to `--atlas-hot`, 1.8:1 to `--atlas-muscle`), used by 3D and the flat figure. Load shading by brightness is dropped in Premium. Classic keeps its colours and bands, with the F4b `anyKg` fix.

### 8.3 What a "day" is (180)
- `r:<routineId>:<dayId>` = all finished workouts of one routine day. `f:<sessionId>` = one workout without a routine day. Rest-day cardio workouts (`cardioOnly`) are never days.
- An exercise is `refId` plus `|variation` when set (as the tracker's top sets). Grips and variations stay separate.
- It counts in a workout only with at least one working set. Cardio is left out (finisher `cardioMin`, or sets with distance, calories or incline; in a planned list, cardio exercises).
- A day's exercise set: from its last 8 workouts that have any counted exercise, those present in at least half of them (rounded up). A current routine day with no such workout uses its planned list. Candidates must have logged workouts.

### 8.4 Match rule (180)
`shared` = exercises in both; `all` = exercises in either. **Suggest when shared >= 3 AND shared * 5 >= all * 3** (ratio 0.6, integers). Day and routine names never count.
- The viewed side is a current routine day. A combined candidate matches when any of its days matches that day; Combine joins the whole group. Matches do not chain further.
- A candidate is skipped if it is already in the group, or a "no" exists between it and any day of the group.
- Order: higher ratio, then more shared, then latest workout. Matching free workouts form one card; the answer applies to each of them.

| Fixture | shared / all | Result |
|---|---|---|
| Renamed day (same ids) | one day already | no card |
| Copied routine, same 5 | 5 / 5 | suggest |
| New routine, 4 of 5 kept, 1 swapped | 4 / 6 | suggest |
| 3 of 5 kept, 2 swapped | 3 / 7 | no |
| Boundary: {a,b,c,d} and {a,b,c,e} | 3 / 5 | suggest |
| Same name, different exercises | 0 / 10 | no |
| Free workout, 4 of 5 | 4 / 5 | suggest |
| Deleted routine, same 5 | 5 / 5 | suggest, named from the saved day name |
| Edited: x in 3 of the last 8, y in 5 | x out, y in | old workouts keep x in history |
| Same 6 in two routines | 6 / 6 | suggest, never by itself |
| One-exercise day | 1 / 1 | no |
| {a\|wide,b,c} and {a\|close,b,c} | 2 / 4 | no |
| "Not the same", then reopen | - | no card |
| Combine, then Separate | - | card returns |
| Unit shown kg or lb | - | same result (stored in kg) |

### 8.5 Combined history (181)
- Weeks are calendar weeks by the week-start setting. Missed weeks count only from the first week the viewed day itself was done.
- Latest and compare workouts may come from any day in the group. Volume, reps, sets and "best" compare only exercises both workouts did, labelled "Same N exercises" when the sets differ.
- Each top set compares with the last earlier time that exercise was done in the group.
- Deload / Cut: a workout's own `phase` labels it, beside the viewed routine's marked weeks.

### 8.6 Link storage (181)
In the `prefs` store, one row per group and one per "no". The `.shield` file backup carries them (merged row by row, newer wins). **The gym cloud backup does not** (prefs are never in it; changing that needs `contract/`). Never uploaded by sync.

### 8.7 Charts and History access (182, 183)
Mockups K1, E1, E2. Volume line: best workout per week; missed week = gap. Map: latest workout, main muscles band 5, helping band 3, plus words. New switches are stored as `hide`, so an older saved `show` list does not hide the new charts.
