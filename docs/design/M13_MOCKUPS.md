# Milestone 13 mockups and verdict sheet (Phase 122, 2026-12-12)

**Status: APPROVED 2026-12-12 (owner answered all ten verdicts; table in `docs/UI_PREMIUM_PLAN.md` section 7). Three additions: (a) Settings switch for focus view vs full list; (b) tap the machine thumb to see the image large; (c) a lower-body-focused small figure everywhere the small figure is used.** Docs only; no code was written.
Applies to the **Premium** style only (`ux.*` switches). **Classic is not changed** (owner, 2026-12-12). Frame = 360 px wide phone, ASCII wireframes (layout and hierarchy, not colour). Gold `[G]` is used only for the one primary action and for achievement. Tokens only, no new hex.

Rules behind every screen (from `docs/MILESTONE_13_PLAN.md` 4.7): one focal point and one primary action per screen; at most ONE level of card (no box inside a box); fewer borders; a fixed type scale and spacing rhythm (existing `DESIGN_TOKENS.md` steps); the timer bar from Phase 119 stays clear at the top; the "i" tip button lives in the header, never floating.

---
## 1. Workout (the exercise being logged)
Today: boxes inside boxes, wheels ~220 px tall push "Log set" off screen, machine photo is a floating white tile, "i" covers Log set.

```
+--------------------------------------+
| [timer bar 44px, only while resting] |  <- Phase 119, unchanged
| <  Bench press        3/6   [i] [..] |  header: back, name, position, tip, menu
| ------------------------------------ |
| [photo 56px] Chest . Triceps         |  photo is a thumb INSIDE the header row
|              Last: 80 kg x 8, 8, 7   |  (day-aware, Phase 121) + "from Chest day"
|              Try 82.5 kg x 8  (chip) |
| ------------------------------------ |
|  Set 1   80 kg x 8            done v |  compact rows: one line each, 40 px
|  Set 2   80 kg x 8            done v |  swipe = same actions as today
|  Set 3   --                   next   |
| ------------------------------------ |
|     KG              REPS             |
|    ( 80 )          (  8  )           |  wheels ~120 px (5 visible rows -> 3)
|    [-2.5 +2.5]     [- +]             |
|                                      |
+--------------------------------------+
| [ All exercises ]     [G Log set 80x8]|  PINNED bar: list button left, Log set right
+--------------------------------------+
```
- **Focus view:** one exercise fills the screen. Previous / next exercise by the header arrows and by tapping a row in the list; **the order is never forced** (jump anywhere, skip, come back).
- **"All exercises" button** opens the full list as a sheet (the existing list, unchanged content, with done / todo / skipped state). Nothing is removed, only moved off the logging screen.
- **Set rows:** logged sets are 40 px one-liners; the draft is the wheel pair below; no card around each row, hairline dividers only.
- **Wheels:** shorter (3 rows visible, current one gold line pair). "Use steppers instead" stays.
- **Pinned bar** sits above the tab bar and above the keyboard; Log set is always in reach. The rest bar from 119 sits above everything.
- Kept: warm-up ramp, plate sheet, RPE, tags, superset, notes (all behind the existing "..." menu and chips).

## 2. Body (heatmap / pick a muscle)
Today: the figure is almost invisible (dark on dark), three control rows sit above it, the chip row is cut at the right edge.

```
+--------------------------------------+
| Body                       [i] [view]|
|                                      |
|        .--.        .--.             |
|       /    \      /    \            |  LARGE figure, ~60% of the screen,
|      | lit  |    | lit  |           |  lit with a rim light + a lighter body
|       \____/      \____/            |  base so it reads on dark; heat in gold
|   [ Front | Back ]  (segmented)     |  ramp only where trained
|                                      |
| ------------------------------------ |
| [Heatmap v]  [7 days v]   [Filters]  |  ONE control row; the rest in a sheet
| Chest  3 sessions . Rank Gold        |  tapped muscle: one summary line
+--------------------------------------+
```
- Figure first; **one** control row (what to show, period, Filters). Everything else (units, labels, 3D link) moves into the Filters sheet.
- Chips wrap or scroll with a visible fade; nothing is cut off. Tapping a muscle shows its line; "Open" goes to the muscle page.
- The figure's base tone is raised (token change in Premium only) so an untrained muscle is visible, not black.

## 3. Today
Phase 110 layout is kept (date line + sync pill, hero card with ring and liquid-gold Start, Next up, Quick tiles). Changes only:
```
+--------------------------------------+
| Sat 12 Dec                 [i] [sync]|  "i" in the header
| [ hero: ring . Chest day . Start G ] |  the ONE gold action
| Next up: Shoulder day (Mon)          |
| Quick: [Quick workout] [Library]     |  quiet tiles, no gold
+--------------------------------------+
```
- Gold only on Start (and on a fresh achievement chip). Quick tiles become neutral. Friendly dates everywhere ("Yesterday", "Mon 8 Dec"), never `2026-12-11`.

## 4. Short notes (no wireframe; verdict still wanted)
- **Library:** 634 rows become groups by muscle: a row of muscle thumbnails (the existing body-figure renderer drawn small with that muscle lit; no new images) at the top, then the list under a sticky group header. Search and filters unchanged. Machine photos stay on rows.
- **Train:** remove the History and Progress blocks (they have their own tabs/pages and are on Me); show dates as "Yesterday / Mon 8 Dec"; move the logger setting to Settings > Workout; keep routines, today's pick and Start.
- **Me:** profile header (name, rank badge, training streak, last 3 sessions as chips), then the existing links grouped (Progress, History, Badges, Settings). No new stats.
- **"i" tip button:** moves into the page header (right side, 32 px). It no longer floats. Tip content and the Phase 117b test stay.

## 5. What does NOT change
Classic look; stored data; the logger, timer and badge logic; routes and feature keys; the Phase 116 tour (its `data-tour` anchors are kept or re-pointed in the same phase).

## 6. Risks to watch while building
Pinned bar vs on-screen keyboard (iOS); wheel height vs thumb accuracy (needs a real phone: a standing gap); a focus view hides the list, so "All exercises" must be one tap and obvious.

## 7. Seeded-data screenshots (rule for 123-125)
Every UI phase screenshots seeded data at 360 and 390 px (outside the project folder) before it says done.

## 8. Scope map
123 = section 1. 124 = sections 3 and 4 (Train, Me, tip button). 125 = section 2 and the Library note.

## 9. Verdict questions for the owner (answer each: KEEP / CHANGE (say how) / DROP)
1. Workout: one-exercise focus view with an "All exercises" button.
2. Workout: compact one-line set rows.
3. Workout: shorter wheels (3 visible rows).
4. Workout: "Log set" pinned at the bottom; machine photo as a small thumb in the header row.
5. Body: large lit figure first, one control row, the rest in Filters.
6. Today: gold only on Start; Quick tiles neutral; friendly dates.
7. Library: muscle thumbnails + groups.
8. Train: remove History/Progress duplicates, friendly dates, logger setting to Settings.
9. Me: profile header with rank and recent training.
10. The "i" button in the header.
