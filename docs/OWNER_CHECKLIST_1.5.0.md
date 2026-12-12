# Owner checklist: release 1.5.0 (Fit and finish)

Written in Phase 141 (gate). **Nothing here was run by Claude on a phone or on iOS Safari.** Tick every item on a real **iPhone** AND a real **Android** phone. Stop at the first failure and send me the screen name, the phone, and what you saw.

## READ FIRST
1. Screens were seen only in headless Chromium (dev server). No build was run in the sandbox, so a red "Deploy" on GitHub is still possible (send me the error lines).
2. The new look is **Premium** only. Classic is still there (Settings -> Appearance -> Interface style).
3. Older checklists (1.1.0 to 1.4.0) still count where you have not ticked them.
4. The full automated test suite was not run at this gate. Only typecheck and the guard tests were.

## A. Ship
- [ ] A1. Push, tag `v1.5.0`, green "Deploy" run (see `GITHUB_UPDATE_PUSH.md`).
- [ ] A2. Open the app twice (the first open installs the update). Settings -> About shows 1.5.0. Your routines and history are all still there.

## B. Long press
- [ ] B1. Long press on exercise cue text, a muscle name and a photo: nothing selects, no Copy menu, no Google sheet.
- [ ] B2. A text box still lets you select and paste.
- [ ] B3. The plan-share code and a generated backup password can still be selected and copied.

## C. Done in every sheet
- [ ] C1. Today -> Just start -> Add exercise, type "press": **Done** is on screen without scrolling.
- [ ] C2. Same for Library filters, a number picker, the calendar, Edit set and Goals -> New: the buttons stay at the bottom.
- [ ] C3. With the keyboard open in a sheet, the buttons can still be reached (especially on the iPhone).

## D. Workout page (Premium)
- [ ] D1. Add 3 exercises, one with a long name, and swipe through them: the **header never jumps** and the wheels stay put.
- [ ] D2. Change weight and reps: **Log set** never changes size.
- [ ] D3. "Other days" and "Try" sit side by side in one row.
- [ ] D4. **Logger options** is at the very bottom, and nothing hides behind the pinned bar.
- [ ] D5. An assisted exercise: tell me if the page jumps (the body-weight row adds height; not checked).

## E. Body
- [ ] E1. Find exercises: tap a **muscle**. A half-height list opens at once.
- [ ] E2. Muscles worked: the same.
- [ ] E3. "Open muscle page" stays at the bottom of the list. Close it and tap another muscle.

## F. Library
- [ ] F1. Tap a muscle in the strip: it opens **its own page**. Back (button, edge swipe, Android back) returns to the top of Library.
- [ ] F2. Muscle names never split mid-word; the search box text is not cut.

## G. Me and symmetry
- [ ] G1. Me: the name starts with a capital, the rank lines up with it, **Recent workouts** are equal boxes, rows are the same height.
- [ ] G2. Look through Train, Library, Body, New routine and Atlas: nothing uneven, cut off or ending in "...".

## H. Tab bar (Settings -> Appearance -> Tab bar motion)
- [ ] H1. **Liquid**: two gold lumps join and settle into the new tab. Smooth?
- [ ] H2. **Light**: a gold pill stretches as it moves. Smooth?
- [ ] H3. **Off**: a plain indicator; all tabs still work.
- [ ] H4. **Auto**: which look did it pick on each phone? Does that look right?
- [ ] H5. Swipe between tabs: the marker follows your finger.
- [ ] H6. Phone "reduce motion" on: no spring or liquid.

## I. Classic
- [ ] I1. Switch to **Classic**: it looks as before. Long press guard and pinned Done still work. Switch back.

## J. Not covered anywhere yet
lb units, gym (connected) mode, and vibration. Tell me if you use any of them.
