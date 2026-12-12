# Owner checklist: release 1.4.0 (Trust and polish)

Written in Phase 132 (gate). **Nothing here was run by Claude on a phone or on iOS Safari.** Tick every item on a real **iPhone** AND a real **Android** phone. Stop at the first failure and send me the screen name, the phone, and what you saw.

## READ FIRST
1. Screens were seen only in headless Chromium (dev server). No build was run in the sandbox, so a red "Deploy" on GitHub is still possible (send me the error lines).
2. The new look is **Premium** only. Classic is still there (Settings -> Appearance -> Interface style) and keeps its old look.
3. Older checklists (1.1.0 to 1.3.0) still count where you have not ticked them.
4. Three old automated tests still fail, as before this milestone (listed in `PHASE_STATUS.md`).

## A. Ship
- [ ] A1. Push, tag `v1.4.0`, green "Deploy" run (see `GITHUB_UPDATE_PUSH.md`).
- [ ] A2. Open the app twice (the first open installs the update). Settings -> About shows 1.4.0. Your routines and history are all still there.

## B. Assisted pull-up, chin-up, dip
- [ ] B1. Log an assisted pull-up with 30 kg assist and hit all your reps. Next time it suggests **less** assist (for example "Try 25 kg assist"), never more.
- [ ] B2. Miss reps badly more than once: it suggests **more** assist.
- [ ] B3. Records and the Progress chart treat less assist as better.

## C. Rest timer
- [ ] C1. Log a set, then go to Body, Library and Me. The timer bar stays at the top with the same count.
- [ ] C2. While it runs, reload or close and reopen the app. The time is still correct.
- [ ] C3. Scroll the workout page: nothing shows through between the timer bar and the exercise name.
- [ ] C4. -15, +15, Skip work; tapping the time takes you back to the workout.
- [ ] C5. Lock the phone for the whole rest. The time is right when you return. (No alert while locked is expected; iPhone never vibrates.)

## D. Badges
- [ ] D1. Log one set of a calf raise (60 kg x 15). Calves are no longer blank in Me -> Muscle badges.
- [ ] D2. Log push-ups only. Chest and triceps show something (ranked or Trained).
- [ ] D3. Strength (shields) and Experience (medallions): switch between the two with the chips at the top. Can you tell the tiers apart at a small size? Do you like the art? (I took your asking for the next step as approval; say if not.)

## E. Last time
- [ ] E1. Do the same lift on two different routine days with different weights. Each day shows its own "Last time".
- [ ] E2. Do it on a day with no match: you see "From ... day" as information only, with no suggestion to add weight. "Other days" lists the rest.

## F. Swipes
- [ ] F1. **Swipe between tabs** (Today, Body, Train, Library, Me). It follows your finger and stops at the first and last tab.
- [ ] F2. Scrolling up and down never changes the tab. Swiping on the body figure, chip rows or wheels never changes the tab.
- [ ] F3. **Swipe a set** row sideways in a workout: it follows the finger, and Undo appears.
- [ ] F4. Swipe from the left edge on a sub-page goes back. Android: the system back gesture still works.

## G. Recap (Holo Lab)
- [ ] G1. **After Finish** the replay starts by itself; Skip or Close takes you to the summary.
- [ ] G2. Settings -> Appearance -> "Replay after a workout" off: Finish goes straight to the summary.
- [ ] G3. History: pick a day -> **Play day**. A finished week -> **Play week**. Open one workout -> **Play replay**. An empty day has no button.
- [ ] G4. First 3D view downloads about 2.6 MB. Is it smooth on your weakest phone? With the internet off before downloading, the 2D player shows instead.
- [ ] G5. Female figure: you get the 2D player, with a button for the 3D (male) view.

## H. Reduced motion
- [ ] H1. Settings -> Appearance -> Motion -> **Reduced**: tab and page slides stop, and the replay is cards you step through by hand (no auto-play).
- [ ] H2. Same with the phone's own "reduce motion" setting.

## I. Screens and Classic
- [ ] I1. Premium: in a workout you see one exercise at a time, "All exercises" and "Log set" are pinned at the bottom, and they stay above the keyboard. Settings can switch back to the full list ("One exercise at a time").
- [ ] I2. Today, Train, Body, Library, Me: nothing cut off or overlapping.
- [ ] I3. Switch to **Classic**: the old look, and B to E and G still work. Switch back.

## J. Not covered anywhere yet
lb units, gym (connected) mode, and your own custom exercises in badges. Tell me if you use any of them.
