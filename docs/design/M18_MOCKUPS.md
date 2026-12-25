# Milestone 18 mockups (Phase 170, 2026-12-25)

**Status: PROPOSED, waiting for the owner's verdict.** Docs only: nothing built or run.
Frame = 360 px phone, ASCII wireframes (layout and order, not colour; colours: `M18_REPLAY_COLOURS.svg`). `[G ...]` = the one gold button. `[<]` `[=]` `(i)` = back, Customise, tip: 44 px icon buttons.
Rules: `UI_RULES.md`; plan `docs/MILESTONE_18_PLAN.md` (section 8 has the frozen numbers); data `API_CONTRACTS.md` "Milestone 18". Premium only. Names and numbers are examples. Text wraps; nothing is cut.

| Id | Screen | Built in |
|---|---|---|
| H1-H2 | Headers | 172 |
| N1 | Today recovery note | 173 |
| R1 | Replay colours | 177 |
| C1-C3 | Similar day suggestion, combined day, combined days sheet | 181 |
| K1 | Tracker day with charts | 182 |
| E1-E2 | History access | 183 |

## H1. Sub-page header
```
 12px                                       12px
 |[<]  History                    [=]  (i)|    tips on
 |[<]  History                         [=]|    tips off: Customise moves to the edge
 |[<]  Settings                        (i)|    no page action
 |[<]  Settings                           |    nothing to show: nothing reserved
```
All buttons are one 44 x 44 box style (the "i" is no longer a smaller circle), same centre line, 8 px apart. From the right edge: "i" first, then the page action. The title takes what is left and wraps (180 px with all three at 360).

## H2. Pages without a back button
```
 |Today                                 (i)|    same size, same right edge, centred on the title line
```

## N1. Today card, recovery warning
```
| TODAY                                |
| Push                                 |
| 6 exercises . about 55 min           |
| Still recovering: Chest, Triceps.    |
| [           Train anyway           ] |  secondary, full width; hides the note
| [G           Start workout         ] |
| [           Fit to time            ] |
| [     Swap day    ] [  Rest today  ] |
```
Swap day (once a day is picked) and Rest today also mark the note done. The welcome-back note is unchanged.

## R1. Replay
```
|          [ 3D or flat figure ]       |
|  # Now    # Earlier    # Not lit     |  legend: swatch + word, wraps
|  Front Delts . 4 sets                |
```
| Step | Gold (now) | Bronze (earlier) | Grey (not lit) |
|---|---|---|---|
| Overview | all trained | none | the rest |
| Muscle stop | this stop | stops already shown | later stops and untrained |
| Grouped | the group | stops already shown | the rest |
| Untouched | none | all trained | the rest (camera still turns to them) |
| Summary, short recap | all trained | none | the rest |

Legend words: "Now", "Earlier", "Not lit". A muscle that shares a 3D unit with the current one shows gold.

## C1. Similar day suggestion (top of the tracker day page)
```
| [<]  Push                   [=]  (i) |
| [ Similar day                      ] |
| [ Push (this routine)              ] |
| [ Chest day . Old PPL              ] |
| [ 9 workouts, last 12 Nov          ] |
| [ Same: Bench press, Incline press,] |
| [ Cable fly, Pushdown              ] |
| [ Only Push: Lateral raise         ] |
| [ Only Chest day: Dips             ] |
| [G            Combine              ] |
| [           Not the same           ] |
```
One card at a time; the next one appears after an answer. Matching free workouts come as one card: "Free workouts (3)" with their dates. A day with no workout yet says "Planned exercises" instead of a count. On `/routine/:id/tracker` the day row adds "Similar day found".

## C2. Combined day
```
| Combined: 2 days                     |
| [          Combined days           ] |  opens C3
| Latest: Wed 23 December              |
| Compare with  [ Previous          v] |
| Volume 7,900 kg . up 4%              |
| Same 4 exercises                     |  only when the two sets differ
| Only this time: Lateral raise        |
| Only that time: Dips                 |
```
Each top set row compares with the last time that exercise was done in any combined day. The week list names the day under each workout.

## C3. Combined days (sheet)
```
| Combined days                        |
| Push . this routine                  |
| Chest day . Old PPL     [ Separate ] |
| Free workout . 3 Nov    [ Separate ] |
```
Separate takes that day out at once. Its suggestion comes back, so it can be combined again or marked "Not the same". Workouts and routines are never changed.

## K1. Tracker day with charts
```
| (C1 or C2 lines, then the numbers)   |
| Volume by week                       |
|  [ line chart, gap = missed week ]   |
| Top sets                             |
| [ Bench press          60 kg x 8   ] |
| [ ~~~~~~~/ (small line)  up        ] |
| What this day trains                 |
|  [ front / back map ]                |
|  Mainly: Chest. Also: Triceps.       |
| Days done                            |
|  [ week heat grid ]                  |
| Weeks ... (list as today)            |
```
| History | Shows |
|---|---|
| None | today's empty state, no charts |
| One week | numbers and map; "Needs two weeks to draw a trend." instead of lines; grid with one day lit |
| Many weeks | everything, over the Customise "weeks" range (4-26) |

No weights (bodyweight, timed): the line shows reps and says so. Customise gains three switches: Volume line, Muscle map, Days grid. Simple mode shows the volume line and the map only.

## E1. History home
```
| [        All workouts              ] |
| [        Routine tracker           ] |  secondary; opens the active routine's tracker
```
Hidden when there is no active routine or `routine_builder` is off. Two taps to a day.

## E2. A workout `/history/:id`
```
| [        Compare this day          ] |  secondary
```
Shown when the workout belongs to a day of a current routine, or to a combined group that has one. Opens that tracker day. Hidden otherwise.

## Questions for the owner (the default is built unless you say otherwise)
1. Header order: "i" at the far right, Customise beside it. Default yes.
2. Replay: muscles not reached yet stay grey (default), or show bronze from the start?
3. Bronze `#8C6650` for "Earlier" (see the swatch).
4. "Not the same" is remembered and there is no screen to take it back. Do you want one? Default: no.
