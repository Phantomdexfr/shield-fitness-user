# Owner checklist: release 1.7.0 (Solid muscles and daily friction)

Written in Phase 159 (gate). **Nothing here was run by Claude on a phone or on iOS Safari.** Run every item on a real **iPhone** AND a real **Android** phone. Stop at the first failure and send me the item number.

## Before you push
- [ ] 0. **Licence:** the new 3D lats are Z-Anatomy, CC BY-SA 4.0 (credit, and share-alike on the lat files). Your "155A" was taken as a yes. If you did not mean that, do not push; tell me.

## A. Ship
- [ ] A1. Push, tag `v1.7.0`, green "Deploy" run (see `GITHUB_UPDATE_PUSH.md`). No build was run in the sandbox.
- [ ] A2. Open the app twice. Settings -> About shows 1.7.0. Routines and history are still there.

## B. Workout and replay
- [ ] B1. Finish exercise 1: the next one shows 2/x.
- [ ] B2. With 3D off, a back-day replay turns the 2D figure to the back by itself.

## C. 2D body, sheets, badges
- [ ] C1. Neck on male and female, front and back: looks right and can be tapped.
- [ ] C2. Sheets drag from the handle, the title, or the content when scrolled to the top. A long list scrolls first. Wheels inside a sheet still turn.
- [ ] C3. Open the muscle badge sheet that looked broken: nothing overflows, "Train this muscle" stays at the bottom.

## D. 3D
- [ ] D1. Tap Lats: the shape looks right from back and side, and Credits names Z-Anatomy.
- [ ] D2. Settings -> Appearance -> "3D muscle look": Smooth is the default. Choose Striated, open the 3D page and a replay, tap a muscle to zoom: fibres show. At whole-body size it looks like Smooth.
- [ ] D3. Replay: the current muscle is brightest, other worked muscles are tinted gold.
- [ ] D4. Turn the body in both looks. Tell me if it is slow, flickers, or takes long to open.
- [ ] D5. An app already installed before this release shows the new lats after two opens.

## E. Classic
- [ ] E1. Settings -> Appearance -> Classic: 3D is the gold hologram and sheets behave as before. (The neck, counter and replay turn change in Classic too.)

## Known not checked or not fixed
Real phone, iPhone Safari, frame rate, lb mode, gym mode. Classic badge sheet still overflows with long lift names (the fix is Premium only). Some Classic buttons are 40-42 px, under the 44 px target. A worked muscle hidden under another shows no tint in the replay unless it is the current step.
