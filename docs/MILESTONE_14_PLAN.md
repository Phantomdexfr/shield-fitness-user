# MILESTONE 14 — Fit and finish (User app Phases 133-141)

**Phase 135 DONE 2026-12-12: mockups APPROVED (all KEEP, Log button A1) in `docs/design/M14_MOCKUPS.md`; verdicts in `docs/UI_PREMIUM_PLAN.md` section 8; 136-140 unblocked.** **Status: PLANNED 2026-12-12, docs only. Nothing built. This is the frozen spec; no separate spec phase is needed, but Phase 135 [D] gets the owner's approval of the mockups before any screen is rebuilt.**
Source: the owner's report after trying the 1.4.0 app on a real Android phone (9 screenshots, about 360 x 800 CSS px) plus a review of `shield-fitness-user_phase132_1.zip` (app 1.4.0, last logged phase 132 follow-up). The review only read code; nothing was run and no project file was changed.
Version: **1.5.0 at Phase 141** (stays 1.4.0 until then). Member app only; `contract/` untouched; reuse existing feature keys (none new).
Standard the owner asks for: **premium, never cheap or rushed; nothing truncated with "..."; symmetric; native feel.** He writes casually; reply in plain, short English.
**Rules (same as Milestone 13, binding):** one phase per session (split NN-a / NN-b if long); `src/shared/*` pure; dark + gold tokens only, no hex outside tokens, no purple/violet/magenta/pink/cyan; strings in `src/i18n/en.ts`; no truncation (no `text-overflow: ellipsis`, no line-clamp); weights via `roundKg()`; days in Asia/Kolkata; **Classic is never removed and its look is not changed; UI and visual changes are Premium only** (behaviour fixes that are not visual, such as the selection guard, work in both styles); new routes get a page tip; keep `data-tour` anchors alive; every UI phase screenshots SEEDED data at 360 and 390 px (outside the project folder); never rewrite a file in full. Baseline: the vitest failure set is the same as before each phase (19 in the sandbox at Phase 132 follow-up); do not count those against a phase.

---

## 1. What the owner asked for (verbatim meaning)

1. **Train/workout page is cluttered and uneven.** "Other days" and "Try 47.5 kg x 8" are bulky, asymmetric and stacked. The Log set button changes size with the weight and reps. The exercise header changes height with the exercise name when moving with the arrows. Nothing has a fixed height. No `...` truncation anywhere. "Logger options" must sit at the very bottom of the page. The same unevenness exists across the app and must be fixed everywhere.
2. **Body page:** tapping a muscle appears to do nothing. The compact list of exercises and machines that used to appear (in both Find exercises and Muscles worked) is not visible.
3. **Library:** picking a muscle auto-scrolls down the list, and there is no way back up without scrolling. **Answered: one sub-page per muscle.**
4. **Native feel:** long press selects text and shows Copy / Select all / Web search and a Google suggestion sheet. Add a guard so this cannot happen.
5. **Me page** is not symmetric. Find and fix the same kind of asymmetry everywhere else.
6. **Liquid gold tab switcher** for the bottom bar, like the YouTube home tabs (a liquid blob that moves between tabs). **Answered: build BOTH looks and choose automatically by Android device ability.**
7. **Add / remove exercise search:** the user has to scroll down to find Done. Fix everywhere (every sheet).

Rule from the owner: do not invent unrelated features.

## 2. Findings (Reproduced = in the owner's screenshots; Code = read in source; Suspected = to verify at the start of the phase)

### 2.1 Workout page (item 1)
- **Reproduced (screens 1-3):** header row [prev] [name + 1/9] [next] [menu] is one line for "Lat Pulldown" and two lines for "Seated Cable Row (Neutral Grip)", so the page jumps when swiping through exercises. "Other days" chip and "Try 47.5 kg x 8" chip are two separate rows, different widths, left-aligned, each as tall as a button. "Last: ..." and "from Back and biceps" + "Go up" tag are separate uneven lines. The muscles line wraps to two lines at a different length per exercise. The pinned Log button reads "Log set - 52.5 / kg x 8" on two lines and its width and height follow the numbers. "Logger options" is a full-width bar at the TOP between Finish and Add exercise. The pinned bar covers the lower part of the wheels when scrolled (screen 3).
- **Code:** premium layout lives in `src/pages/session/SessionPage.tsx`, `SetLogger.tsx`, `FocusParts.tsx`, `PinnedBar.tsx`, `src/ui/styles/premium/logger.css`; "Logger options" is a `Collapsible id="options"` in `SessionPage.tsx` (~line 495).
### 2.2 Body page (item 2)
- **Reproduced (screens 4, 7):** the figure fills the screen, and nothing visible happens on tap. "Muscles worked" shows four control rows (Find/Worked, Exercise/Machine, Search, Switch figure + Front/Back) before the faint figure.
- **Code:** `src/pages/body/MuscleLab.tsx`: the selected muscle's list opens INLINE under the figure ([A] noted in the file), and in a half-height sheet in another branch. **Suspected:** the inline list is below the fold, so the tap looks dead. Verify at 360 px at the start of the phase.
### 2.3 Library (item 3)
- **Reproduced (screen 5):** the muscle strip scrolls away with the page; "Hamstrin / gs" breaks mid-word; the search placeholder is clipped ("Search exercise" cut); a tap scrolls to the group ("Chest 49") and there is no way up except scrolling.
- **Code:** `src/pages/library/LibraryPage.tsx`, `libraryState.ts`. A `/muscle/:id` page exists (`MusclePage.tsx`, tab body) but is the Body tab's.
### 2.4 Native feel (item 4)
- **Reproduced (screen 6):** a long press on cue text selected "bench" and showed Android's Copy / Select all / Web search and the Google sheet.
- **Code:** `src/ui/styles/base.css` (~line 86): only `button`, `.sf-tabbar`, `.sf-press` get `user-select: none` and `-webkit-touch-callout: none`. Reading text stays selectable on purpose (Phase 82).
### 2.5 Me page (item 5)
- **Reproduced (screen 8):** "Recent workouts" chips are uneven (two on row 1, one on row 2, three different widths); the rank badge and "Silver" are not aligned with the name block; the name shows as typed (lowercase "shukla").
- **Code:** `src/pages/me/MePage.tsx` and the Premium profile header (Phase 124).
### 2.6 Sheets (item 7)
- **Owner report, not in the screenshots:** in the add / remove exercise sheet the Done button is at the bottom of a long list, so the user scrolls to finish. **Suspected:** all `Sheet` users have the action inside the scrolling body. Verify in `src/ui/components/Overlay.tsx` and `src/ui/styles/premium/sheets.css`.
### 2.7 Tab bar (item 6)
- **Code:** the Premium tab bar has a translucent blur and a sliding gold indicator under the active tab (Phase 99, `premium/shell.css`, `Shell.tsx`). The tab swipe (Phase 127) already drives page motion.
- The reference look is YouTube's tab pill: a blob that stretches toward the next tab and settles (a "gooey" effect).

## 3. Frozen design

### 3.1 Fixed-size kit (the fix for "nothing has a fixed height")
One small set of size tokens in `src/ui/styles/tokens.css` (or a premium token file) used by EVERY screen, replacing one-off heights:
- Control heights: chip 36 px, button 48 px, primary/pinned button 56 px, icon button 44 px, list row 56 px (two-line row 64 px), tab bar as today.
- **Reserved slots:** a block that holds variable text has a FIXED height, sized for its worst case, and the text fits INSIDE it. Example: the exercise name slot is two lines tall always; a one-line name is centred vertically in it. Text that is too long shrinks its font in steps (down to a floor of 14 px), then wraps to the slot's second line; it is never cut and never gets `...`. The slot never changes height.
- **Fit-to-width helper** (small shared utility, pure sizing logic in `src/shared/` and a thin UI hook): picks the font step for a given text and width; no truncation anywhere.
- **Numbers never change a control's size:** buttons whose labels carry numbers (Log set) use a fixed width and `tabular-nums`; the numbers go on a separate fixed line or are dropped from the button label (decide in the mockups).
- **Equal pairs:** two chips or buttons in one row get equal width (`1fr 1fr`) and the same height.
- **Grids over wrapped chips:** lists of small items (recent workouts, quick tiles) use equal-width grid cells, not flex-wrap with content-sized chips.
- No mid-word breaks: set `overflow-wrap: normal; hyphens: manual`; let a grid cell be wide enough or let the label shrink one step.
### 3.2 Workout page layout (Premium only)
- Compact info block under the exercise header: row 1 = muscles (one fixed line, fit-to-width), row 2 = "Last" + source label + the Go up / Go down tag, row 3 = ONE row with two equal chips: "Other days" and "Try 47.5 kg x 8". Fixed heights, so the wheels do not move between exercises.
- Exercise header: prev / name slot (fixed 2 lines) / next / menu; same height for every exercise.
- Pinned bar: "All exercises" (icon + short label) and "Log set" at fixed width and height, same on every exercise; the page bottom padding equals the bar height so nothing hides behind it.
- **"Logger options" moves to the very bottom of the page**, below the set list, as a compact row. The top of the page keeps only the title, Finish and Add exercise.
- Mockup first (Phase 135), then build (Phase 136).
### 3.3 Body page
- Tapping a muscle ALWAYS gives visible feedback: the figure highlights it and a **half-height sheet slides up** with the compact list (exercises, or machines when the Machine toggle is on), in both Find exercises and Muscles worked. The sheet has its pinned footer (3.6) with "Open muscle page". The page behind stays usable.
- Fewer control rows above the figure (merge Exercise / Machine into the Filters sheet or one row); the figure is lit and large (already a Phase 125 goal; keep).
### 3.4 Library: one sub-page per muscle (owner answer)
- New route `/library/muscle/:id` (tab library, feature null, page tip, back button, edge swipe-back works). The Library page keeps the muscle strip; a tap OPENS the muscle's page (title, count, search within it, the grouped list, a muscle figure thumbnail). No auto-scroll to a group any more.
- The strip labels never break mid-word (3.1).
- Search placeholder shortened or fit so it is never clipped.
- Existing deep links and the Body tab's `/muscle/:id` stay as they are.
### 3.5 Native-feel guard (behaviour, both styles)
- Global: `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none` on the app shell and all content; **allowed back only** in `input`, `textarea`, `[contenteditable]` and an explicit `.sf-selectable` class (for example the About page, plan share code). Block `contextmenu` events outside those, `draggable=false` on images, `-webkit-tap-highlight-color: transparent`.
- Honest limit: Android OEM skins may show their own system popup in rare cases; the owner checklist tests it on his phone.
- Do not block zoom accessibility settings; do not touch text inputs.
### 3.6 Sheets with a pinned footer
- `Sheet` gets an optional `footer` slot, always visible at the bottom (above the safe area), holding Done (primary) and Cancel; the list scrolls above it. Applied to every sheet that has a Done / Save / Apply / Add action: add / remove exercise, filters, pickers, edits. The header also shows a Done/close affordance for one-hand reach. Works in both styles as a behaviour fix with minimal Classic styling.
### 3.7 Me page and the symmetry audit
- Me: profile header with name (title-cased display, stored value untouched), rank badge aligned on one row, streak; "Recent workouts" as an equal 3-column grid (or a horizontal strip of equal cells), each cell same size, date and name each in a fixed slot; the list groups below keep equal row heights.
- Audit pass (Phase 139-b): every Premium screen at 360 and 390 px for: uneven chip or button widths in a row, heights that change with content, mid-word breaks, clipped placeholders, `...`, uneven paddings. Fix using the kit in 3.1. The Phase 132 overflow audit method is reused.
### 3.8 Liquid tab bar: adaptive (owner answer: both, chosen by device)
Three looks, one setting. Settings -> Appearance -> "Tab bar motion": **Auto (default) / Liquid / Light / Off**.
| Tier | Look | When (Auto) |
|---|---|---|
| Liquid | A gold blob under the active tab that stretches toward the next tab and settles with a spring, drawn with an SVG goo filter (blur + contrast matrix) so it merges and separates like the YouTube pill | capable device: passes the frame probe below |
| Light | The same gold pill, moved by transform only, with a squash-and-stretch spring and NO filter | weaker device, battery saver, or the probe fails |
| Off | The Phase 99 sliding indicator, no spring | reduced motion, Motion setting off, or `ux.motion` classic |
- **Detection (pure, testable, in `src/shared/`):** inputs are `deviceMemory` (if present), `hardwareConcurrency`, battery-saver / low-power flag (already read in `src/atlas/env.ts`), reduced motion, and a **frame probe**: measure about 30 animation frames once after first paint (`requestAnimationFrame` timestamps); if the average frame time is above about 20 ms, downgrade to Light. The result is cached per device (prefs, device-only) and re-checked after a long gap. iPhone Safari has no `deviceMemory`, so it relies on the probe. The decision is a pure function of those inputs.
- **Safety:** if frame time drops while the Liquid tier runs (two slow transitions in a row) the app silently falls back to Light and remembers it. The manual setting overrides Auto.
- Tabs stay fully usable with the effect off; every tab is still a real button; the page swipe (Phase 127) keeps driving the blob position while the finger moves.
- Premium only (`ux.tabbar` / `ux.motion`); Classic tab bar unchanged. Colours stay gold from tokens, no cyan or violet.
### 3.9 Allowed extras (only these, all tied to the asks)
"Tab bar motion" setting; the fit-to-width helper; the pinned sheet footer; the frame probe; "Open muscle page" in the Body sheet.

## 4. Order and reason
Small, safe, high-value behaviour fixes first (133 selection guard, 134 pinned sheet footer), then the design approval (135), then the screens that depend on the fixed-size kit (136 Train, 137 Body, 138 Library, 139 Me + audit), then the tab bar (140, it needs the final layouts), then the gate (141).

## 5. Owner answers (2026-12-12)
1. Library: **one sub-page per muscle.**
2. Liquid tab bar: **both looks, chosen automatically by Android device ability** (3.8). Assumption [A]: also adaptive on iPhone via the probe; manual override in Settings.
3. UI is Premium only; retire nothing (carried from Milestone 13).

## 6. Not verified
Everything above about causes marked "Suspected"; how the guard behaves on every Android skin; real-phone speed of the goo filter and where the probe threshold should sit (20 ms is a first guess, tune on the owner's phone); iPhone Safari; lb mode; gym mode.

## 7. Phases (see `PHASES.md` Milestone 14 for the full entries)
| # | Type | Title | Key files | Verify |
|---|---|---|---|---|
| 133 | E | Native feel guard | `base.css`, `index.html`, `main.tsx` | guard test; long press selects nothing outside inputs |
| 134 | E | Pinned sheet footer | `ui/components/Overlay.tsx`, `premium/sheets.css`, sheet users | Done visible without scrolling in every sheet |
| 135 | D | Fit-and-finish mockups | docs only | owner says yes |
| 136 | E | Fixed-size kit + workout page | `ui/styles/*`, `pages/session/*` | exercise header height equal for every exercise; screenshots |
| 137 | E | Body: list sheet | `pages/body/MuscleLab.tsx` | tap muscle shows the list in both modes |
| 138 | E | Library: sub-page per muscle | `pages/library/*`, `routes.ts`, tips | open, back, swipe-back, deep link |
| 139 | E | Me page + symmetry audit | `pages/me/*`, all Premium screens | audit table with zero open items |
| 140 | E | Liquid tab bar, adaptive | `app/Shell.tsx`, `premium/shell.css`, new shared detection | tier tests; both looks seen |
| 141 | G | Gate, release 1.5.0 | docs, version | checklist |
Likely too big for one session, so pre-split if needed: 136, 139, 140.
