# MILESTONE 17: History, tracker, Deload/Cut, smart trimming, daily cardio (User app Phases 160-169)

**Status: PLANNED 2026-12-24, docs only. Nothing built.** Scope approved by the owner in chat on 2026-12-24.
Release: **1.8.0** at Phase 169 (stays 1.7.0 until then). Member app only. No server work, no new dependency, `contract/` untouched, no new feature key.

## 1. Owner rules for this milestone (binding)
1. **Only what is listed here.** No programs, effort/RIR button, drop-set chains, HIIT timer, stretching routines or review fixes.
2. **Fully customisable.** Every automatic choice has a default that works untouched, can be changed by the person, and can be reset.
3. **No clutter.** `docs/design/UI_RULES.md` binds. One main action per screen. Options live in one "Customise" bottom sheet per feature or a Settings sub-page, never as rows of controls on the main screen. Detail = slug page or sheet. No new accordion, `Collapsible` or "show more". About 7 elements per card at most. Simple mode shows the short version; Advanced adds the rest.
4. Phone first (320-430 px), no truncation, 44 px targets, strings in `src/i18n/en.ts`, dark and gold tokens only.
5. Offline, on the device, zero cost. Works with no gym connected.
6. Classic is never removed or restyled: no existing Classic CSS rule is edited. The new pages and features work in both styles with each style's components. The History restructure (161-162) changes page structure in both styles.
7. The person's routine is never edited by Deload, Cut, trimming or cardio. They apply to the session being started.

## 2. Code facts (read from 1.7.0; re-check in Phase 160)
- `shared/schedule.ts`: deload weeks can be marked and `setsPct` 60 / `loadPct` 90 can be edited, but `deloadSets` and `deloadLoad` have **no caller**. A deload week changes only the label and banner. Phase 165 fixes this.
- `parseMeta` (schedule.ts) rebuilds `scheduleMeta` from known fields, so a new field there is **dropped** unless added to it.
- `shared/session.ts`: `startFromDay` copies routine items into the session (`ItemPlan` = sets, reps, rest). This is the place to apply trimming. Sessions keep `routineId`, `dayId`, `dayName`, per-set `doneAt` and `restSec`, `skipReason`.
- `data/local/chunks.ts` puts unknown session fields in `extra`, so a new session field survives backup. `shared/sync.ts` (gym server rows) not checked for this.
- `shared/dayBuilder.ts` already estimates duration (`itemSeconds`, `totalSeconds`).
- `data/repos/logger.ts` `loadHistory` feeds pre-fill and overload from past sessions; it must learn about phase sessions.
- `HistoryPage.tsx` also holds: replay buttons (day and week), AI review by period, calendar. All must stay reachable.
- Cardio exercises: sub-category `cardio_machine` in the dataset.

## 3. Features

### 3.1 History (161, 162)
- `/history`: home. Calendar and the last few workouts only.
- Month -> week -> day, each its own slug page. Back keeps the place. Day page lists that day's workouts and replay.
- `/history/all`: every workout, newest first, search by name/exercise, filter by routine and routine day.
- Old links (`/history/:id`) keep working.
- Customise: opening view (calendar or list); week start follows the existing setting.

**Calendar intensity grading (161, owner request).**
- Each trained day is shaded in 4 gold levels (light, moderate, hard, very hard); untrained days stay blank. Gold tokens only, no other hue.
- Default measure: that day's total volume against the person's own trained days of the previous 8 weeks (quartiles) [A]. Sessions on one day are added together.
- No useful volume (bodyweight, timed, cardio only): grade by working sets, then by duration [A]. Fewer than 4 earlier trained days: one neutral "trained" shade.
- Never colour alone: a small legend, level name in the day's `aria-label` and on the day page. Day number stays readable on every shade.
- Deload/Cut days carry a small mark, so a light day reads as planned (once 164 exists).
- Customise: grade by volume (default), sets or duration; automatic or own limits; grading on/off; reset.
- Pure function in `shared/history.ts` with tests (one day, ties, huge outlier, lb units, midnight IST).

### 3.2 Routine tracker (163)
- For the active routine (any routine can be picked): one entry per routine day; each day has its own page comparing that day week by week.
- Numbers: top set per exercise, working sets, reps, volume, duration, skipped exercises, missed days, up/down against the comparison week. Deload/Cut weeks are labelled so a planned drop does not read as a loss.
- Uses existing history that has `routineId` + `dayId`. Free sessions are not counted; say so on the empty state.
- Customise: which numbers show; compare with previous week (default), first week, best week or a chosen week; how many weeks.

### 3.3 Deload and Cut (164, 165)
| | Deload | Cut |
|---|---|---|
| Ends | after 1 week by itself | only when turned off (optional end date) |
| Sets | 60% | 75% |
| Weight | 90% | 100% |
| Cardio | off | on (3.6) |
- Start on the active or a chosen routine. A small tag on the session and Today: "Deload" or "Cut, week 3". One tap to stop; everything returns to normal.
- Customise: sets %, weight %, length, minimum sets (default 1), keep main lifts (default on), per exercise "never trim" or "trim first", optional 1-2 week ramp back after a Cut (default off).
- Existing marked deload weeks and the existing sets/loads settings keep working.

### 3.4 Progression safety (165)
- Each session started under a phase stores a local tag. Deload sessions are ignored by pre-fill, overload and plateau counting. Cut sessions keep their weights for pre-fill but never count as a stall. Records set in either still count. Heatmap, recovery and volume count the work actually done.

### 3.5 Smart trimmer and time budget (166, 167)
- Rules, not AI. Pure functions in `src/shared`, time passed in.
- Signals, each can be switched off: working sets per muscle this week (primary full, secondary half [A]), hours since the muscle was trained, sore/avoid marks, progress trend per lift, repeated skips and their reasons, missed days.
- Time: learned from the person's own set timestamps and rests; fall back to `dayBuilder` estimates with fewer than 3 usable sessions. Ignore sessions left open or with gaps over 20 minutes [A].
- Order of cutting: trim-first marks, isolation on well-trained muscles, other accessories, main lifts last. Never below the minimum sets. An under-trained muscle is cut last.
- Preview before start: each exercise "4 -> 3" with a one-line reason, edit any number, undo all, start untrimmed.
- If the time cannot be met without breaking the minimums, say so and show the shortest possible plan. Never silently drop an exercise.

### 3.6 Daily cardio (168)
- 10 / 20 / 30 / custom minutes. Finisher after a workout, and on rest days (offered, never forced).
- Counts **inside** the time budget by default.
- Customise: which weekdays, machine or activity (from the dataset or custom), finisher and/or rest days, optional extra cardio days, inside or outside the budget, weekly ramp (default off) with step and cap. Any cardio item can be swapped or skipped.
- Works inside a Cut or by itself.
- Cardio-only rest-day sessions do not count toward the weekly training target or streak [A].

## 4. Edge cases every phase must cover
No history; new exercise; custom exercise with no muscles; bodyweight, assisted and timed exercises (no weight scaling where there is no weight); 1-set exercise; superset pair (trim both equally); routine edited, day renamed or deleted; routine switched mid-phase; followed gym program (read-only, phase is local only; decide storage in 160); two sessions in one day; session started before midnight IST; missed week; resume after app kill; lb units; phase turned on or off while a session is open (open session does not change); feature switched off or locked by a gym; import of an older backup; plan share must not carry phase or private marks.

## 5. Storage and switches
No new store and no schema bump if avoidable. History pages sit under `flexible_session`, tracker under `routine_builder`, phases/cardio under `rest_scheduler` (a new key would need a `contract/` change: do not).

## 6. Phases
| # | Type | Title | Key files | Verify |
|---|---|---|---|---|
| 160 | D | Freeze rules and layouts | this file, `API_CONTRACTS.md`, new `docs/design/M17_MOCKUPS.md` | owner approves mockups; [A]s confirmed; docs only |
| 161 | E | History home, month, week, day | `pages/history/*`, `shared/history.ts`, `app/routes.ts` | replay and AI review still reachable; 320-430 px |
| 162 | E | All workouts: search and filter | same | pure filter tests; 500+ sessions pages, no jank |
| 163 | E | Routine tracker | new `shared/tracker.ts`, `pages/routines/*` | tests: renamed/deleted day, missed week, free session |
| 164 | E | Deload/Cut switch and settings | `shared/schedule.ts`, `ScheduleSettingsPage.tsx`, routine pages | start/stop/auto-end tests; meta survives reload |
| 165 | E | Apply trimming, progression safety | `shared/session.ts`, `data/repos/logger.ts`, engines | routine unchanged; next normal week not pre-filled light |
| 166 | E | Smart trimmer | new `shared/trim.ts` | fixtures for each signal and section 4 |
| 167 | E | Time budget and preview | `shared/trim.ts`, preview sheet | impossible budget, no-history, undo |
| 168 | E | Daily cardio | new `shared/cardioPlan.ts`, session, settings | rest day, ramp cap, budget inside/outside |
| 169 | G | Gate, release 1.8.0 | version, `docs/OWNER_CHECKLIST_1.8.0.md` | checklist, overflow at 320-430, gaps listed |

Order 160 -> 169. Split as NN-a / NN-b when too big for one session (likely: 161, 163, 165, 168).

## 7. Test baseline before this milestone (full `vitest run`, 2026-12-24)
2649 pass, 26 fail, 1 skipped; `tsc` and `vite build` clean. Failing files: `app/routes`, `app/screens105`, `atlas/atlasPage`, `dataset/compile`, `guard`, `guard/premium`, `ui/buttonKit`, `ui/datePicker`, `ui/primitives`, `ui/sheets102`. Not all causes were checked. A phase must not add to this set.

## 8. Open for Phase 160 ([A] used if unanswered)
Secondary-muscle weighting (half); idle-gap limit (20 min); cardio and streaks (does not count); phase storage for followed gym programs (local prefs); whether a Cut with trimmed sets may still suggest adding weight (no).

## 9. Frozen in Phase 160 (2026-12-24). Where this differs from the text above, this wins
Shapes, routes and signatures: `API_CONTRACTS.md` "Milestone 17". Screens: `docs/design/M17_MOCKUPS.md` (proposed). [A] = taken without an owner answer; change on the owner's word.

### 9.1 Code facts re-checked
The facts in section 2 hold. `deloadSets` / `deloadLoad` still have no caller. Also found:
1. `repeatOf` copies `item.plan`: repeating a phase session would carry the trim. Use `planFull` (165).
2. `shared/sync.ts` sends unknown session and routine fields to the gym server (`scheduleMeta` already goes). New fields must be stripped (164 routines, 165 and 168 sessions).
3. Sessions start in `beginDay`, `beginRepeat`, `beginRepeatOf`, `beginPast`, `beginFree` (`data/repos/sessions.ts`).
4. Week counts and `every_n` count every finished session, so cardio-only ones must be filtered (168).
5. `HistoryPage.tsx` wraps the calendar in `Collapsible`; 161 removes it.
6. `shared/engine/overload.ts` already has a note called `deload` (an automatic 10% suggestion after a stall). It is not the owner's Deload.

### 9.2 History (161-162)
- [A] Grade: among trained days in the 56 days before (not the day itself), r = (days below + half of equal days) / count; level = ceil(r x 4) held to 1..4. All equal = Moderate. Fewer than 4 = `trained`.
- [A] A day with no volume is graded by sets against earlier days' sets; no sets, by duration. Cardio-only days grade by duration.
- [A] Own limits: three rising numbers in the chosen measure (volume in the display unit, sets, minutes); at or below the first = Light.
- [A] Shades: `--gold-700` with `--text`; `--gold-500`, `--gold-300`, `--gold-100` with `--text-on-gold` (6.4:1 or better). Neutral = `--gold-wash`.
- [A] All workouts: 50 per page with Newer / Older (no "show more"). Back keeps month, page, search and filters (held in memory).
- [A] A week page offers Play for each plan week that starts in it. AI review is on the month, week (that range) and all-workouts (by period) pages.

### 9.3 Deload and Cut (164-165)
- [A] One run per routine; starting one stops the other. Deload covers startDay to startDay + 7 x length - 1 (IST). Cut week = floor(days since start / 7) + 1.
- [A] A marked deload week or a running Deload beats a Cut on the same date; the Cut continues after it. Stop on a marked week removes that mark.
- [A] Phase is read once, at session start, by the start day. Starting or stopping never changes an open session. A session over midnight keeps its start day.
- [A] "Keep main lifts" = their set count is not cut; weight % still applies. Main lifts = the first 2 `compound` exercises in the day's order.
- [A] Marks: `never` keeps planned sets; `first` goes to the minimum. Superset pair: the same number of sets comes off both; if either is `never`, neither.
- [A] Ramp after a Cut: ramp week k of n uses sets % = cut + (100 - cut) x k / (n + 1).
- [A] Weight %: applied to the normal reference weight, snapped to the machine step (2.5 kg without one), never above the reference. Assisted: scale (bodyweight - assist), then work back to the assist. Bodyweight, timed, cardio: no weight change. Cardio items: no set change.
- [A] Start paths: routine day, repeat (from `planFull`, then today's phase) are trimmed. Past-day log: not trimmed, not tagged. Free sessions: none. Leftover and mid-session added exercises: untrimmed.
- Progression: Deload sessions are left out of pre-fill, "Last", overload and stall counting. Cut sessions stay in pre-fill; they are skipped by stall counting; while a Cut runs no `add_weight` note is shown. Records, heat, recovery and volume count the work done.
- [A] Feature off or gym-locked: nothing is trimmed or tagged; stored data stays.

### 9.4 Trimmer and time (166-167)
- [A] Phases cut by percentage per exercise (9.3). The signal trimmer only acts to meet a time budget, on top of the phase result.
- [A] "This week" = the last 7 days. Primary set = 1, secondary = 0.5. Enough = 10 sets, too few = 6 (both editable). Recent = under 48 hours. Skipped often = 2 of the last 4 times. Flat = `isPlateau`. A missed day's muscles count as too few.
- Cut order, one set at a time, re-ranked after each: (1) `first` marks, (2) isolation on muscles with enough sets, (3) other accessories, (4) accessories for a muscle with too few, (5) main lifts. `never` is not cut. Inside a tier: avoid, then sore, then skipped often, recent, flat; then most sets left; then later in the day. No exercise goes below the minimum or is removed.
- [A] Pace: per set, gap between consecutive `doneAt` minus the rest taken (`restSec`, else planned). Gaps over 20 minutes and open sessions are ignored. A usable session has 5+ sets; fewer than 3 usable = `itemSeconds` day model. Estimate = sets x (work + planned rest), plus cardio minutes when inside the budget.
- [A] The preview opens on Start only if something would change, or from "Fit to time". The chosen minutes apply to that session only; the last pick is preselected.

### 9.5 Cardio (168)
- [A] A Cut turns cardio on (switch in Phase Customise), using the cardio plan's minutes and machine even when the plan itself is off.
- [A] A cardio-only rest-day session shows in History and counts for volume and heat, but not for the weekly target, streak, plan week, `every_n` due date or "done today".
- [A] Ramp: minutes + step x whole weeks since `fromDay`, never above the cap. One plan for the whole app, not per routine.

### 9.6 Tracker (163)
- [A] Weeks come from `planWeeks`. "Best" = the week with the highest volume for that day. Weeks under a phase are labelled; two sessions of one day in a week are both listed and the later one is compared. A renamed day keeps its history (by `dayId`); a deleted day is not listed.

### 9.7 Section 8 answers ([A], owner unanswered)
Secondary = half. Idle gap = 20 min. Cardio does not count for streaks. Followed programs keep phase in local prefs (not in cloud backup). A Cut never suggests adding weight.
