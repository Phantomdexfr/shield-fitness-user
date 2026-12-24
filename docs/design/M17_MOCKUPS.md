# Milestone 17 mockups (Phase 160, 2026-12-24)

**Status: PROPOSED, waiting for the owner's verdict.** Docs only: nothing built or run.
Frame = 360 px phone, ASCII wireframes (layout and order, not colour). `[G ...]` = the one gold button. `( )` = chip. `>` = opens a page. `[=]` = Customise (44 px icon button in the header).
Rules: `UI_RULES.md`; plan `docs/MILESTONE_17_PLAN.md`; data and behaviour `API_CONTRACTS.md` "Milestone 17". Both styles use the same layout with their own components. Names and numbers are examples only. Rows and cards grow and wrap; nothing is cut.

## Screen list
| Id | Screen | Route or sheet | Built in |
|---|---|---|---|
| H1-H5 | History home, month, week, day, Customise | `/history...` | 161 |
| A1-A2 | All workouts, filter | `/history/all` | 162 |
| T1-T3 | Tracker, day compare, Customise | `/routine/:id/tracker...` | 163 |
| P1-P3 | Phase start, tag, Customise | sheets | 164 (marks 165) |
| S1-S3 | Today's session preview, edit, Customise | sheets | 166-167 |
| C1-C3 | Cardio Customise, finisher, rest day | sheet, cards | 168 |

## H1. History home `/history`
```
+--------------------------------------+
| <  History                       [=] |
|   <      December 2026 >       >     |  month name opens H2
|  Mo  Tu  We  Th  Fr  Sa  Su          |
|      1   2▓  3   4░  5   6           |  4 gold shades; blank = not trained
|  7▒  8   9█  10  11▓D 12  13         |  D / C corner letter = Deload / Cut
|  ...                                 |
|  Light ░ Moderate ▒ Hard ▓ Very █    |  legend
| Recent                               |
| [ Push          Wed 23, 18:10      > ]|
| [ Pull          Mon 21, 07:05      > ]|
| [ Legs          Sat 19, 17:40      > ]|  last 3 only
| [        All workouts              ]  |  secondary button
+--------------------------------------+
```
Tap a day: trained day opens H4; untrained does nothing. With fewer than 4 earlier trained days a day gets one neutral shade, and the legend shows only "Trained".

## H2. Month `/history/month/2026-12`
```
| <  December 2026                     |
| 14 workouts . 96,400 kg . 11 h 20 m  |
| [ 21 - 27 Dec     3 workouts       > ]|
| [ 14 - 20 Dec     4 workouts  Cut  > ]|
| [ 7 - 13 Dec      4 workouts       > ]|
| [ AI review of this month           ]|
```
## H3. Week `/history/week/2026-12-21`
```
| <  21 - 27 Dec                       |
| 3 workouts . 21,300 kg . 2 h 40 m    |
| [ Mon 21   Pull                    > ]|
| [ Wed 23   Push                    > ]|
| [ Tue 22   Legs                    > ]|  trained days only
| [G Play week ]                       |  one per plan week starting here
| [ AI review of this week            ]|
```
## H4. Day `/history/day/2026-12-23`
```
| <  Wednesday 23 December             |
| Hard day . Cut, week 3               |  level in words
| [ Push   18:10                     > ]|  opens /history/:id (unchanged)
|   6 exercises . 7,900 kg . 58 min    |
| [ Cardio  07:00  20 min            > ]|
| [G Play this day ]                   |
```
## H5. History Customise (sheet)
```
| History                              |
| Open with     (Calendar) (List)      |
| Shade days    [on]                   |
| Shade by      (Volume)(Sets)(Time)   |
| Limits        (Automatic) (My own)   |  Advanced
|   Moderate from [ - 5,000 + ]        |  only with "My own"
|   Hard from     [ - 8,000 + ]        |
|   Very hard from[ - 12,000 + ]       |
| [ Reset ]                            |
```
## A1. All workouts `/history/all`
```
| <  All workouts                      |
| [ Search name or exercise          ] |
| ( Filter )  ( Push / Day 1  x )      |
| 23 Dec 2026                          |
| [ Push     6 exercises . 58 min    > ]|
| ...            50 per page           |
| [ Newer ]                  [ Older ] |
| [ AI review by period               ]|
```
With "Open with: List", `/history` shows this list, plus one `( Calendar )` chip that shows H1.
Empty result: "No workout matches. Clear the filter." + `[G Clear]`.

## A2. Filter (sheet)
```
| Routine     (All)(My PPL)(Old split) |
| Day         (All)(Push)(Pull)(Legs)  |  appears once a routine is picked
| [G Show 34 workouts ]                |  pinned
```

## T1. Tracker `/routine/:id/tracker` (row "Tracker" on the routine page)
```
| <  Tracker                       [=] |
| ( My PPL  v )                        |  pick any routine
| [ Push                             > ]|
|   Volume up 4%  . 0 missed           |  arrow + word, never colour alone
| [ Pull                             > ]|
|   Volume down 12% . 1 missed         |
| [ Legs     Deload week (planned)   > ]|
```
Empty: "Start a workout from this routine to track it. Free workouts are not counted." + `[G Open routine]`.

## T2. Day compare `/routine/:id/tracker/:dayId`
```
| <  Push                          [=] |
| This week vs  ( Previous v )         |
| Volume   7,900 kg     up 4%          |
| Sets 18 . Reps 164 . 58 min          |
| Skipped: Cable Fly                   |
| Bench Press                          |
|   60 kg x 8   was 57.5 x 8    up     |  top set
| Incline DB Press                     |
|   22.5 x 10   was 22.5 x 10   same   |
| Weeks                                |
| [ 21 Dec   7,900 kg                > ]|  opens that workout
| [ 14 Dec   7,600 kg                > ]|
| [  7 Dec   missed                   ]|
| [ 30 Nov   4,600 kg   Deload       > ]|
```
## T3. Tracker Customise (sheet)
```
| Show  [x] Top set   [x] Sets         |
|       [x] Reps      [x] Volume       |
|       [x] Duration  [x] Skipped      |
|       [x] Missed    [x] Up / down    |
| Compare with (Previous)(First)(Best) |
|              (Choose week)           |
| Weeks shown  [ - 8 + ]               |  4 to 26
| [ Reset ]                            |
```
Simple mode shows top set, volume, up/down and missed; Advanced shows all that are ticked.

## P1. Deload or Cut (sheet; row on the routine page)
```
| Deload or Cut                    [=] |
| Routine: My PPL                      |
| [ Deload                            ]|
|   1 week. 60% sets, 90% weight.      |
|   Stops by itself.                   |
| [ Cut                               ]|
|   75% sets, same weight, cardio on.  |
|   Until you stop it.                 |
| End date (Cut, optional) ( None v )  |
| [G Start Deload ]                    |  label follows the pick
```
Running: the sheet shows "Cut, week 3. Since 7 Dec." and `[G Stop Cut]`. Starting one kind while the other runs says "This stops the Cut."

## P2. Tag (Today, session header, routine page)
```
| Push day                             |
| ( Cut, week 3 ) ( Stop )             |  two 44 px targets
```
Stop is one tap, then a toast "Cut stopped. Undo". The open session does not change: the toast adds "from your next workout".

## P3. Phase Customise (sheet)
```
| Deload   Sets    [ - 60% + ]         |  same value as Settings > Schedule
|          Weight  [ - 90% + ]         |  same value
|          Length  [ - 1 week + ]      |  1 to 3
| Cut      Sets    [ - 75% + ]         |
|          Weight  [ - 100% + ]        |
|          Cardio  [on]                |
|          Ramp back (Off)(1 wk)(2 wk) |  Advanced
| Fewest sets      [ - 1 + ]           |  Advanced
| Keep main lifts' sets  [on]          |
| Exercises you marked               > |  list: Never trim / Trim first
| [ Reset ]                            |
```

## S1. Today's session (sheet; opens on Start when something would be cut, or from "Fit to time" beside Start)
```
| Today's session                  [=] |
| Time (30)(45)(60)(All)(Other)        |
| About 44 min . 16 of 20 sets         |
| [ Bench Press        3 -> 3        > ]|
|   Main lift, kept                    |
| [ Incline DB Press   4 -> 3        > ]|
|   Chest already at 14 sets this week |
| [ Cable Fly          3 -> 2        > ]|
|   Trained 26 hours ago               |
| ( Undo all )  ( Start untrimmed )    |
| [G Start ]                           |  pinned
```
Impossible time, in place of the total line: "30 min is not enough. Shortest is 38 min." Chips: `( Use 38 min )`; "Start untrimmed" stays. No exercise is removed.

## S2. Edit one exercise (opens from an S1 row)
```
| Incline DB Press                     |
| Sets today     [ - 3 + ]             |  1 to planned
| Always         (Normal)(Never trim)  |
|                (Trim first)          |
| [G Done ]                            |
```
## S3. Trimmer Customise (sheet)
```
| What decides the cuts                |
| [x] Sets this week per muscle        |
| [x] Hours since trained              |
| [x] Sore / avoid marks               |
| [x] Progress per lift                |
| [x] Skips and their reasons          |
| [x] Missed days                      |
| Enough sets a week  [ - 10 + ]       |  Advanced
| Too few sets a week [ - 6 + ]        |  Advanced
| [ Reset ]                            |
```

## C1. Daily cardio (sheet; row in Settings > Training schedule, and from C3)
```
| Daily cardio                         |
| On                    [on]           |
| Minutes   (10)(20)(30)(Other)        |
| Machine   Treadmill Walk / Run     > |  dataset or your own
| When      [x] After a workout        |
|           [ ] On rest days           |
| Days      Mo Tu We Th Fr Sa Su       |  7 toggles (4+3 rows at 360)
| Extra cardio days   Mo ... Su        |  Advanced
| Time budget   (Inside) (On top)      |  Advanced
| Add weekly [off]  Step [ - 5 + ] min |  Advanced
|                   Cap  [ - 30 + ]    |
| [ Reset ]                            |
```
The weekday buttons are a 4 + 3 grid so each is at least 44 px.

## C2. Finisher (in the session, last row)
```
| [ Treadmill Walk / Run     20 min  > ]|  normal item: log, swap or skip
|   Cardio finisher                    |
```
## C3. Rest day (card on Today)
```
| Rest day                             |
| Cardio, 20 min (optional)            |
| [ Start cardio ]   ( Change )        |  secondary; never forced
```

## Verdict sheet (answer KEEP or CHANGE; unanswered = KEEP)
1. History home: calendar + last 3 + "All workouts" (H1).
2. AI review moves to month, week and all-workouts pages; "Play week" moves to the week page (H2, H3, A1).
3. Tracker entry on the routine page; layout T1-T2.
4. Deload or Cut as one sheet with a one-tap Stop (P1, P2).
5. Preview sheet before Start (S1).
6. Daily cardio lives in Settings > Training schedule (C1).

Rule questions (details in plan section 9): "Keep main lifts" means their set count is not cut; "main lift" = the first 2 compound exercises of the day.
