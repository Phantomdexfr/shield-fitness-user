# Milestone 19 mockups and sample codes (Phase 185) — PROPOSED, awaiting the owner

360 px, Premium only. Grammar, wording and rules: `docs/MILESTONE_19_PLAN.md` section 8. One primary button per screen [P];
buttons in a row are equal; existing headers, sheets and switches are reused.

## A. Entry points
Routines page: secondary `Build with AI`. A routine's week page: secondary `Change with AI` (hidden for gym programs).

## B. Build with AI `/routines/ai`
```
| < Build with AI                      |
| Machines              41 of 55 on  > |
| Exercises                            |
|  (o) Mine + bodyweight               |
|  ( ) Only my machines                |
|  ( ) Hybrid                          |
|  ( ) Anything                        |
| Prompt                               |
|  full text, wraps, page scrolls      |
| Your chatbot's privacy rules apply.  |
|--------------------------------------|
| [ Paste plan ]   [P: Copy prompt ]   |  pinned
```
## C. Machines `/routines/ai/machines` (186; photo button 194)
```
| < Machines                           |
| These switches change only the AI    |
| prompt.                              |
| [   All on   ]     [   All off   ]   |
| Olympic Flat Bench             [ on] |
| ...                                  |
| Other machines: [ name ] [  Add  ]   |
| [        Use gym photos            ] |
```
Saved as you tap. `Use gym photos` opens a sheet: `Copy photo prompt`, a paste box, [P] `Check switches`. It then shows the
switches set from the code, with [P] `Save`.

## D. Change with AI `/routine/:id/ai`
As B, plus a switch `Include my last 7 days` above the prompt.

## E. Paste `.../paste`
```
| < Paste plan                         |
| [ text box                        ]  |
| [ Scan or pick a QR ]                |  193
| [P: Check plan                     ] |
```
Refused:
```
| The code could not be read           |
|  Line 4: check sets, reps or rest.   |
| [P: Copy fix-it text               ] |
```
## F. Preview (same page, after a good check)
```
| Push Pull Legs            3 days     |
| [ muscle map, whole week ]           |  191
| Push · Mon                           |
|  Barbell Bench Press    4 × 6-10     |
|  Landmine Press   New   3 × 8-12     |
|  benchpres   Not found               |
|   [ Choose ]          [ Drop ]       |
|--------------------------------------|
| [P: Add as new                     ] |  pinned, off until all lines are settled
```
Change mode: each line is tagged `Added`, `Removed` or `Changed` (unchanged lines untagged); buttons `[ Add as new ] [P: Apply changes ]`.
After Apply, the routine's week page shows secondary `Undo AI change`.

## Sample codes (Phase 189 tests each one)
### Good
G1, plain:
```
SFAI1
NAME|Upper Lower
DAY|D1|Upper|mon,thu
EX|barbell-bench-press|4|6-10|150|pause on chest
EX|lat-pulldown|3|8-12|90|
DAY|D2|Lower|tue,fri
EX|barbell-back-squat|4|5-8|180|
EX|plank|3|30-45|60|
END|4
```
G2, custom exercise, no fixed days:
```
SFAI1
NAME|Home push
DAY|D1|Push|-
EX|my:landmine-press|3|8-12|90|
CX|landmine-press|Landmine Press|strength|-|front_delts|triceps,upper_chest|abs
END|1
```
G3, messy but accepted (chat text, fence, smart quote, `\_`, en dash, spaces):
````
Here is your plan!
```
sfai1
NAME | Ravi’s plan

DAY|D1|Legs|SAT
EX | leg-press | 3 | 10–12 | 90 | slow | controlled
CX|step-drill|Step Drill|bodyweight|-|front\_delts|-|-
EX|my:step-drill|2|10|60
END|2
```
Good luck!
````
Expected: 1 day, 2 lines, note `slow | controlled`, muscle `front_delts`.

### Broken
Each is G1 with one change, unless written out.

| Id | Change | Expected |
|---|---|---|
| B1 | remove `END|4` | `cut_off` |
| B2 | `END|6` | `cut_off` |
| B3 | bench sets `0` | `bad_number` |
| B4 | reps `10-6` | `bad_number` |
| B5 | second day tag `D1` | `dup_day` |
| B6 | weekday `monday` | `bad_weekday` |
| B7 | add line `Rest 2 minutes` in the block | `bad_line` |
| B8 | move the first `EX` above the first `DAY` | `no_day` |
| B9 | G2 with `front_delt` | `bad_muscle` |
| B10 | G2 with main muscles `-` | `no_primary` |
| B11 | G2 with kind `weights` | `bad_kind` |
| B12 | G2 with the `CX` line twice | `dup_custom` |
| B13 | `NAME|` | `bad_text` |
| B14 | only `SFAI1`, `NAME|x`, `END|0` | `empty_plan` |
| B15 | `hello` | `no_plan` |
| B16 | 8 days | `too_many` |
| B17 | `barbell-bench-pres` | `unknown_exercise`, close match `barbell-bench-press` |
| B18 | G2 with `my:landmine` | `unknown_exercise` |
| B19 | G1, "Only my machines", `olympic-flat-bench` off | bench line `not_allowed` |

`SFGYM1|olympic-flat-bench,cable-crossover,rocket` = two on, `rocket` ignored and listed.

## Questions for the owner (the default is built unless you say otherwise)
1. Is the prompt wording (plan 8.4-8.6) right? Default: as written.
2. Are these screens right? Default: yes.
3. Premium only? Default: yes.
4. Paste is the main way in; QR picture or scan is extra (plan 3.6). Default: yes.
5. Undo disappears once you edit the routine by hand. Default: yes.
