# M18 symmetry baseline (1.8.0, 2026-12-25, `scripts/symmetry-check.mjs`, 360 and 390 px)


Open findings: 95. Allow-listed (not shown): 173.

- broken-token: 2
- sibling-size: 9
- tap-size: 84

| route | width | rule | element | expected | found |
|---|---|---|---|---|---|
| /train | 360 | sibling-size | button.sf-press.sf-btn.sf-btn--secondary "Fit to time" | 2 buttons in a row, equal width (within 2 px) | widths 63.6 px, 102.8 px |
| /history | 360 | sibling-size | button.sf-hs__month-name.sf-hs__month-open "December 2026" | 3 buttons in a row, equal width (within 2 px) | widths 52.4 px, 207.3 px, 52.4 px |
| /history | 360 | sibling-size | li "Very hard" | 4 rows in a row, equal width (within 2 px) | widths 44.1 px, 70.5 px, 43.3 px, 70.8 px |
| /routine/1a0c16c2-96ee-4c4e-9023-b6c6630d5d3d [sheet: Move a day] | 360 | sibling-size | button.sf-press.sf-btn.sf-btn--secondary "↑" | 3 buttons in a row, equal height (within 1 px) | heights 48 px, 48 px, 44 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "30" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "1" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "2" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "3" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "4" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "5" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "6" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "7" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "8" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "9" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "10" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "11" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "12" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "13" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "14" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "15" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "16" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "17" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "18" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "19" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "20" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "21" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "22" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "23" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "24" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--on.sf-cal__day--today "25" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "26" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "27" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "28" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "29" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "30" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day "31" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "1" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "2" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "3" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "4" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "5" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "6" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "7" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "8" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "9" | at least 44 x 44 px | 43.7 px x 42 px |
| /settings/account [sheet: Not set] | 360 | tap-size | button.sf-cal__day.sf-cal__day--out "10" | at least 44 x 44 px | 43.7 px x 42 px |
| /atlas [sheet: Credits and licences] | 360 | broken-token | p.sf-atlas__note "BodyParts3D, © The Database " | the whole word or number on one line | "bodyparts3d" spread over 2 lines |
| /train | 390 | sibling-size | button.sf-press.sf-btn.sf-btn--secondary "Fit to time" | 2 buttons in a row, equal width (within 2 px) | widths 63.6 px, 102.8 px |
| /history | 390 | sibling-size | button.sf-hs__month-name.sf-hs__month-open "December 2026" | 3 buttons in a row, equal width (within 2 px) | widths 52.4 px, 237.3 px, 52.4 px |
| /history | 390 | sibling-size | li "Very hard" | 4 rows in a row, equal width (within 2 px) | widths 44.1 px, 70.5 px, 43.3 px, 70.8 px |
| /routine/90806360-c740-46db-8b53-cb937be5b563 [sheet: Move a day] | 390 | sibling-size | button.sf-press.sf-btn.sf-btn--secondary "↑" | 3 buttons in a row, equal height (within 1 px) | heights 48 px, 48 px, 44 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "30" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "1" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "2" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "3" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "4" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "5" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "6" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "7" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "8" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "9" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "10" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "11" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "12" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "13" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "14" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "15" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "16" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "17" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "18" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "19" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "20" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "21" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "22" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "23" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "24" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--on.sf-cal__day--today "25" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "26" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "27" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "28" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "29" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "30" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day "31" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "1" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "2" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "3" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "4" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "5" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "6" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "7" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "8" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "9" | at least 44 x 44 px | 48 px x 42 px |
| /settings/account [sheet: Not set] | 390 | tap-size | button.sf-cal__day.sf-cal__day--out "10" | at least 44 x 44 px | 48 px x 42 px |
| /atlas [sheet: Credits and licences] | 390 | broken-token | p.sf-atlas__note "BodyParts3D, © The Database " | the whole word or number on one line | "bodyparts3d" spread over 2 lines |
| /muscle/chest | 390 | sibling-size | li "One of your favourites." | 2 rows in a row, equal width (within 2 px) | widths 113.2 px, 151.2 px |

## Not checked

- /session/seedo1/summary (360px): the app moved to /session/seedo1 (feature off, redirect or gate); screen at /session/seedo1 was checked instead
- /history/month/:ym: params not filled
- /history/week/:day: params not filled
- /history/day/:day: params not filled
- /settings/gym/confirm (360px): the app moved to /settings/gym/add (feature off, redirect or gate); screen at /settings/gym/add was checked instead
- /settings/gym/signin (360px): the app moved to /settings/gym (feature off, redirect or gate); screen at /settings/gym was checked instead
- /settings/gym/disconnect (360px): the app moved to /settings/gym (feature off, redirect or gate); screen at /settings/gym was checked instead
- /settings/gym/upload (360px): the app moved to /settings/gym (feature off, redirect or gate); screen at /settings/gym was checked instead
- /gym/restore (360px): the app moved to /settings/gym (feature off, redirect or gate); screen at /settings/gym was checked instead
- /session/seedo1/summary (390px): the app moved to /session/seedo1 (feature off, redirect or gate); screen at /session/seedo1 was checked instead
- /settings/gym/confirm (390px): the app moved to /settings/gym/add (feature off, redirect or gate); screen at /settings/gym/add was checked instead
- /settings/gym/signin (390px): the app moved to /settings/gym (feature off, redirect or gate); screen at /settings/gym was checked instead
- /settings/gym/disconnect (390px): the app moved to /settings/gym (feature off, redirect or gate); screen at /settings/gym was checked instead
- /settings/gym/upload (390px): the app moved to /settings/gym (feature off, redirect or gate); screen at /settings/gym was checked instead
- /gym/restore (390px): the app moved to /settings/gym (feature off, redirect or gate); screen at /settings/gym was checked instead
- gym mode (connected screens need a real gym link: only the standalone version of /gym routes was reached)
- a real phone, iPhone Safari, lb mode, 320 px
