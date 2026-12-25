# Owner checklist: release 1.9.0 (Straight and clear)

Written in Phase 184 (gate). **Nothing here was run by Claude on a phone or on iOS Safari.** Run it on a real **iPhone** AND a real **Android** phone, Premium layout. Stop at the first failure and send me the item number.

## A. Ship
- [ ] A1. Push, tag `v1.9.0`, green "Deploy" run (see `GITHUB_UPDATE_PUSH.md`). No build was run in the sandbox.
- [ ] A2. Open the app twice. Settings -> About shows 1.9.0. Routines and history are still there.

## B. Layout
- [ ] B1. On History, a routine week and Tracker the header buttons line up with Back, with page tips on and off.
- [ ] B2. Today's recovery note is one short line with "Train anyway".
- [ ] B3. Look through Today, Train, Body, Library, Me and Settings: nothing cut off or lopsided.

## C. Opening animation
- [ ] C1. Turn battery saver (iPhone: Low Power Mode) on, close the app fully, open it: the opening animation plays.

## D. 3D
- [ ] D1. Play a workout replay: now is gold, earlier is bronze, the rest grey, with a legend.
- [ ] D2. Body -> 3D atlas: turn the body round. No torn patches, specks or front slit. Light Abs, then Internal oblique.

## E. Tracker
- [ ] E1. History -> Routine tracker -> a day (two taps). Open a workout -> Compare this day.
- [ ] E2. Set "Compare with" to Week: a calendar opens. Tap an earlier week. Do the same from Customise.
- [ ] E3. A day marked "Similar day found": Combine, then Combined days -> Separate.
- [ ] E4. Volume line, muscle map and days grid show (Advanced mode for the grid); the Customise switches hide them.
- [ ] E5. Export a backup file after combining, restore it: the days are still combined. The gym cloud backup does not carry this.

## F. Classic
- [ ] F1. Settings -> Appearance -> Classic: History, Tracker (including Week) and a replay still work.

## Known not built or not checked
- "1 exercises" wording; on Progress a very large (8-digit) volume spills past its tile.
- Lit abs and internal oblique still look flat and smooth in places.
- Phone, iPhone Safari, lb mode, gym mode. The full test suite was not run at this gate.
