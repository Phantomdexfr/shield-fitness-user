# Owner checklist: release 1.8.0 (History, tracker, Deload/Cut, time budget, cardio)

Written in Phase 169 (gate). **Nothing here was run by Claude on a phone or on iOS Safari.** Run every item on a real **iPhone** AND a real **Android** phone. Stop at the first failure and send me the item number.

## A. Ship
- [ ] A1. Push, tag `v1.8.0`, green "Deploy" run (see `GITHUB_UPDATE_PUSH.md`). No build was run in the sandbox.
- [ ] A2. Open the app twice. Settings -> About shows 1.8.0. Routines and history are still there.

## B. History
- [ ] B1. The calendar shades trained days; month, week and day pages open; Back keeps the place.
- [ ] B2. All workouts: search, filter by routine and day, Newer / Older.
- [ ] B3. Replay (week and day) and AI review are still reachable.

## C. Tracker
- [ ] C1. Routine -> Tracker -> a day: the numbers match what you did. Change what it compares with.

## D. Deload and Cut
- [ ] D1. Start a Cut, start a day: fewer sets, routine unchanged. Stop it.
- [ ] D2. Start a Deload: fewer sets and lighter weight. The next normal week is not pre-filled light.

## E. Time budget and cardio
- [ ] E1. Fit to time: 30 and 45 min, Undo all, edit one exercise, Start.
- [ ] E2. Daily cardio on: one training day (finisher) and one rest day (card on Today).

## F. Sheets
- [ ] F1. Open every Customise sheet (History, Tracker, Deload/Cut, Today's session, Daily cardio): headings, steppers and buttons line up, nothing is cut off, dragging still closes them.
- [ ] F2. Deload/Cut -> Customise: the Deload / Cut switch shows one kind at a time and saves both.

## G. Classic
- [ ] G1. Settings -> Appearance -> Classic: repeat B1, D1 and E1.

## Known not built or not checked
- The History calendar has no D / C mark, and the tracker labels only marked deload weeks, not Deload runs or Cuts (plan 3.1, 3.2).
- The full test suite was not run at this gate, so it is not compared with the 2026-12-24 baseline.
- Real phone, iPhone Safari, lb mode, gym mode.
