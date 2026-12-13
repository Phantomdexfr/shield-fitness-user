# Owner checklist: release 1.6.0 (Fit and finish II)

Written in Phase 148 (gate). **Nothing here was run by Claude on a phone or on iOS Safari.** Tick every item on a real **iPhone** AND a real **Android** phone. Stop at the first failure and send me the item number.

## READ FIRST
1. Screens were seen only in headless Chromium (dev server, 360 px, mostly). No build was run in the sandbox, so a red "Deploy" on GitHub is still possible (send me the error lines).
2. All visual changes are **Premium** only. Classic is untouched.
3. Older checklists (1.1.0 to 1.5.0) still count where you have not ticked them.

## A. Ship
- [ ] A1. Push, tag `v1.6.0`, green "Deploy" run (see `GITHUB_UPDATE_PUSH.md`).
- [ ] A2. Open the app twice. Settings -> About shows 1.6.0. Routines and history are still there.

## B. Workout logger
- [ ] B1. Dumbbell exercise: both wheel labels are on one line and both wheels start at the same height.
- [ ] B2. A wheel spins the moment you touch it (no first tap). Page still scrolls from the side gutters and the labels.
- [ ] B3. A short flick on a wheel never scrolls the page by accident.
- [ ] B4. Settings -> Workout: "Tap a wheel to unlock it" is OFF by default. Turn it ON: wheels wait for a tap again.
- [ ] B5. **Add exercise** sits under the set list, above Logger options, as a bordered button. An empty session shows it as the main button at the top.
- [ ] B6. The walkthrough still finds the Add exercise button.

## C. Body stats and food
- [ ] C1. Me lists **Body stats** and **Protein and water**. Progress no longer does. Both rows open their pages.

## D. AI review
- [ ] D1. Do exercise 4 first, then exercise 1, finish, open the AI review: exercises are listed in the order you did them.

## E. Cards and numbers
- [ ] E1. Progress and Body stats: tiles in a row are the same size; no number or label breaks across lines.
- [ ] E2. Progress week card: ring and Streak line up, no card inside a card. Weekly target: "From my routine" full width, then 1 to 7 in a grid, no sideways scroll.
- [ ] E3. A very large total shows in the short Indian form (lakh or crore). Tell me if you dislike it.

## F. Alignment walk
- [ ] F1. Walk Today, Train, Me, Body, Library, Settings, a Routine and its day, Progress, an Exercise page, Badges, Goals: rows and cards line up, buttons in a row are the same size, nothing is cut off.
- [ ] F2. Badges: muscle names do not break mid-word. Routine day: Move up, Move down and Remove are readable.
- [ ] F3. Switch to **Classic** (Settings -> Appearance): it looks like before.

## Known not checked (tell me what you see)
Real phone, iPhone Safari, vibration, lb mode, gym mode, 320 px, 390 px and sheets in the symmetry checker, a thumb dragging a live wheel.
