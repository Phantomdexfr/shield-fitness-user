# M20 layouts (Phase 196) — PROPOSED, awaiting the owner's approval

360 px. Premium only. Plan 2a binds: one primary button per screen, equal buttons in a row, 44 px targets, no truncation. Reuse `SubPageHeader`, `RowGroup`, `Row`, `Sheet`, `Button`, `Segmented`, the M19 QR scan sheet. Contract: `contract/spectate.md`.

## What a spectator sees (please approve)
**Visible:** routines and schedule, your own exercises, all workouts and cardio from the start day, the workout in progress, weight, body fat, measurements, height, birth date, sex, goals, injury marks, favourite and hidden exercises, protein and water, units and plan settings, the name you type.
**Never:** progress photos, notes, login and gym details, device settings.

## 1. Me -> "Spectate" row -> `/spectate`
```
[<]  Spectate                      [i]
Watching me                     2 of 5
| Asha              since 1 Dec     > |
| Ravi              waiting         > |
[          Invite someone            ]   primary
People I watch
| Kiran             updated 2 min ago > |
[          Scan an invite            ]   secondary, same width
```
Empty lists show no heading. At 5 of 5 the invite button is replaced by "Remove someone to invite".

## 2. Invite sheet
```
Invite someone
Your name        [ Sachin            ]
Past history     1 month             >   (1 day, 1 week, 1 month, 3 months, 6 months)
They see your training and body stats.
Never photos or notes.
[             Show QR                ]
```

## 3. Invite QR
```
[<]  Invite
            [ QR, square, centred ]
              Expires in 9:59
They can keep what they have seen, even as screenshots.
If their phone is offline, their copy stays until it connects.
```
Joined: the screen says "<name> joined". Expired: one button "New QR".

## 4. Join (after scan)
```
[<]  Join
Watch Sachin from 27 Nov?
View only. Your own data does not change.
Your name        [ Asha              ]
[               Join                 ]
```
Failures (one line, one button): used or expired; already watching 5; offline; update the app.

## 5. Mine / theirs and banner (every screen in their view)
```
[  Mine  |  Sachin  ]                      segmented, full width
Sachin's data - view only - 2 min ago      one banner line, wraps, never cut
```
The switch is at the top of Today, and only when you watch someone. The banner stays on every screen of their view. First visit only: "Numbers come from the shared period." Start, log, edit, delete, share, backup, AI plan, reminders, timers and gym rows are not drawn. A long name wraps the segment to two lines.

## 6. Manage one person (sheet)
Watching me: name, "Sees from 1 Dec", last seen, `[ Remove ]`. At the bottom of the page when the list is not empty: `Stop all`.
People I watch: name, updated, `[ Compare ]` `[ Stop watching ]` (equal width). Each removal asks once.

## 7. Compare `/compare/:linkId`
```
[<]  Compare
              You        Sachin            two equal columns, centred
Workouts/wk   3.5         4.0
Sets           62          71
Volume kg   18,400      22,100
Muscles trained      two maps side by side, same size
Routines             two columns of day names
Best sets (both did)  Bench press   60x8   |   70x6
From 27 Nov. Weights in your units.
```

## Routes (flag `spectate`)
`/spectate`, `/spectate/join`, `/compare/:linkId`. Invite, QR and manage are sheets.
