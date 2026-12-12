# Milestone 14 mockups, size table and verdict sheet (Phase 135, 2026-12-12)

**Status: APPROVED 2026-12-12 (owner answered all seven: KEEP, Log button = A1 "Log set" only).** Phases 136-140 are unblocked. Docs only: no code was written or run.
Premium style only; **Classic is not changed**. Frame = 360 px wide phone, ASCII wireframes (layout and hierarchy, not colour). `[G]` = gold primary. Spec behind this file: `docs/MILESTONE_14_PLAN.md` 3.1-3.4, 3.7, 3.8. All text in the wireframes shows the FINAL rule: never `...`, never cut, never mid-word.

---
## 1. Size table (the fixed-size kit, spec 3.1)
One set of tokens used by every Premium screen. Nothing may set its own height.

| Part | Height | Width rule | Content rule |
|---|---|---|---|
| Chip | 36 px | content, or `1fr` in a pair | one line, fit-to-width, floor 14 px |
| Button | 48 px | full or `1fr` | one line |
| Primary / pinned button | 56 px | fixed per bar (see section 2) | one line, `tabular-nums` |
| Icon button | 44 px | 44 px | icon only |
| List row | 56 px (two-line row 64 px) | full | title slot + sub slot, each fixed |
| Exercise name slot | 2 lines tall, always | full between arrows | 1-line name centred in the slot; long name shrinks 1 step at a time to 14 px, then uses line 2 |
| Muscles line | 1 line, fixed | full | fit-to-width, shrinks to 14 px, never wraps |
| Tab bar | as today | 5 equal cells | unchanged |

Rules in plain words: a block that holds changing text has a fixed height for its worst case; numbers never change a control's size; two controls in a row are equal; small items sit in equal grid cells; words never break in the middle.

---
## 2. Workout page (spec 3.2, built in 136)
Today: header jumps between one and two lines, two uneven chip rows, Log button changes size with the numbers, Logger options is a bar at the top.

```
+--------------------------------------+
| <  Workout title        [Finish] [+] |  title, Finish, Add exercise only
| ------------------------------------ |
| [<]  Seated Cable Row    [>]   [..]  |  name slot = 2 lines, ALWAYS (48 px)
|      (Neutral Grip)   3/9            |  1-line names sit centred in it
| ------------------------------------ |
| Back . Biceps . Rear delts           |  row 1: muscles, 1 fixed line
| Last 50 kg x 8 . Back day  [Go up]   |  row 2: Last + source + tag, 1 line
| [  Other days  ] [ Try 52.5 x 8   ]  |  row 3: TWO EQUAL chips (1fr 1fr, 36 px)
| ------------------------------------ |
|  Set 1   50 kg x 8             done  |
|  Set 2   50 kg x 8             done  |
|     KG              REPS             |
|    ( 52.5 )        (  8  )           |  wheels, nothing moves between exercises
| ------------------------------------ |
| Logger options                    >  |  compact row at the VERY BOTTOM
|                                      |  bottom padding = pinned bar height
+--------------------------------------+
| [ [grid] All exercises ] [G Log set ]|  PINNED: two fixed-size buttons
+--------------------------------------+
```
**Log button, two options (verdict A):**
- **A1 "Log set" only.** Fixed width, never changes. The numbers are already on the wheels just above it. Simplest and calmest.
- **A2 "Log set" plus the numbers on a second fixed line** inside the same 56 px button, small `tabular-nums` text ("52.5 kg x 8"). Same size always, but busier.
Recommended: **A1**.

Kept and moved: Logger options goes to the bottom (was a top bar). The pinned bar no longer covers the wheels because the page bottom padding equals the bar height.

---
## 3. Body: muscle list sheet (spec 3.3, built in 137)
Today: tap a muscle and nothing visible happens (the list opens under the figure, below the fold). Four control rows sit above the figure.

```
+--------------------------------------+
| Body                       [Filters] |
| [ Find exercises | Muscles worked ]   |  ONE segmented row
| [ Front | Back ]      [Switch figure] |  ONE row (Exercise / Machine moves
|                                      |  into Filters)
|          ,-.                         |
|         /   \   <- Chest lit gold    |  the figure stays large and visible
|        |     |                       |
+--------------------------------------+
|  ---                                 |  HALF-HEIGHT sheet slides up on tap
|  Chest                    49 moves   |
|  Bench press                      >  |  compact list (exercises, or machines
|  Incline dumbbell press           >  |  when the Machine toggle is on)
|  Cable fly                        >  |
| [ Close ]        [G Open muscle page]|  pinned footer (Phase 134 slot)
+--------------------------------------+
```
Same sheet in BOTH Find exercises and Muscles worked. The page behind stays usable: tap another muscle and the sheet updates.

---
## 4. Library: a sub-page per muscle (spec 3.4, built in 138)
```
LIBRARY (list)                           MUSCLE PAGE  /library/muscle/chest
+--------------------------------------+ +--------------------------------------+
| Library                              | | <  Chest                  49         |
| [ Search exercises            ]      | | [ Search in Chest           ]  [fig] |
| [Chest][Back][Hamstrings][Quads] ... | | ------------------------------------ |
|  (labels never break mid-word;       | | Barbell                              |
|   strip scrolls sideways)            | |   Bench press                      > |
| ------------------------------------ | |   Incline bench press              > |
| All exercises, grouped ...           | | Dumbbell                             |
+--------------------------------------+ |   Dumbbell fly                     > |
 tap a muscle = OPENS its page,           +--------------------------------------+
 no auto-scroll                            back arrow or edge swipe = top of Library
```
Search placeholder is short enough to show fully ("Search" on the Library page, "Search in Chest" on the muscle page, fit-to-width as a fallback). The Body tab's `/muscle/:id` stays as it is.

---
## 5. Me page (spec 3.7, built in 139-a)
```
+--------------------------------------+
| [avatar]  Shukla                     |  name shown Title Case (stored value
|           [Silver badge]  12 day streak |  untouched); badge + streak on ONE row,
|                                      |  aligned with the name block
| Recent workouts                      |
| [ Mon 12  ] [ Sat 10  ] [ Thu 8   ]  |  equal 3-column grid, equal cells,
| [ Push day] [ Legs    ] [ Pull day]  |  date slot + name slot, fixed heights
| ------------------------------------ |
| Equal 56 px rows ...                 |
+--------------------------------------+
```

---
## 6. Tab-bar tiers (spec 3.8, built in 140)
```
LIQUID (capable phone)        LIGHT (weaker phone)        OFF
 [Today][Train][Body]..        [Today][Train][Body]..       [Today][Train][Body]..
   (====)  ->  stretches        (====) moves by transform     ----  sliding line
   gold blob, goo filter,       only, small squash-and-       (the Phase 99 look)
   merges between tabs          stretch, no filter
```
Setting: Settings -> Appearance -> "Tab bar motion": **Auto (default) / Liquid / Light / Off**. Auto picks by device ability (spec 3.8) and falls back to Light by itself if it runs slow. Real-phone speed is NOT known yet; the 20 ms probe limit is a first guess.

---
## 7. What each build phase will do once approved
| Phase | Exact scope (only approved parts) |
|---|---|
| 136-a | Size tokens (section 1), `src/shared/fitText.ts` + thin hook, equal-pair and grid utilities; exercise header slot (2 fixed lines) and info block rows 1-2 |
| 136-b | Equal chips row, fixed pinned bar (All exercises + Log set, per verdict A), bottom padding = bar height, Logger options moved to the bottom |
| 137 | Half-height muscle sheet in both tabs with "Open muscle page" footer; Exercise/Machine moved into Filters; one fewer control row |
| 138 | Route `/library/muscle/:id`, muscle page, strip opens it, no auto-scroll, no mid-word breaks, placeholder fits |
| 139-a / 139-b | Me page per section 5; then the audit table over every Premium screen |
| 140-a / 140-b | Tier decision + probe + Light look + setting; then Liquid look, auto fallback, swipe coupling |

---
## 8. Verdict questions (the only thing blocking 136-140)
Answer KEEP / CHANGE (say what) / DROP for each:
1. Workout page layout (section 2): header slot, 3-row info block, equal chips row, Logger options at the bottom.
2. Log button: **A1 "Log set" only**, or **A2 "Log set" + numbers on a second line**?
3. Body muscle sheet (section 3), including moving Exercise / Machine into Filters.
4. Library muscle sub-page (section 4).
5. Me page (section 5), including Title Case display of the name.
6. Tab-bar tiers and the "Tab bar motion" setting (section 6).
7. Size table (section 1): any height you want different (for example a bigger primary button)?

## 9. Verdicts
| # | Part | Verdict |
|---|---|---|
| 1 | Workout page | KEEP |
| 2 | Log button (A1 / A2) | A1 "Log set" only |
| 3 | Body sheet | KEEP |
| 4 | Library sub-page | KEEP |
| 5 | Me page | KEEP |
| 6 | Tab-bar tiers | KEEP |
| 7 | Size table | KEEP |
