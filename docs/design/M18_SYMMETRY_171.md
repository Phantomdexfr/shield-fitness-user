# Phase 171 checker results (Today recovery warning and /history only; not a full sweep)

# Symmetry report

Open findings: 17. Allow-listed (not shown): 10.

- broken-token: 11
- header-align: 6

| route | width | rule | element | expected | found |
|---|---|---|---|---|---|
| / (recovery warning) | 360 | broken-token | span.sf-btn__label "Train anyway" | the whole word or number on one line | "anyway" spread over 2 lines |
| / (recovery warning) | 360 | broken-token | span.sf-btn__label "Swap day" | the whole word or number on one line | "Swap" spread over 2 lines |
| / (recovery warning) | 360 | header-align | button.sf-press.sf-pagetip | every header button 44 x 44 px | 32 px x 32 px |
| / (recovery warning) | 360 | header-align | button.sf-press.sf-pagetip | the button centred on the title line | centres at 28 px, 32 px |
| / (recovery warning) [large text] | 360 | broken-token | span.sf-btn__label "Train anyway" | the whole word or number on one line | "Train" spread over 2 lines |
| / (recovery warning) [large text] | 360 | broken-token | span.sf-btn__label "Train anyway" | the whole word or number on one line | "anyway" spread over 3 lines |
| / (recovery warning) [large text] | 360 | broken-token | span.sf-btn__label "Rest" | the whole word or number on one line | "Rest" spread over 2 lines |
| / (recovery warning) [large text] | 360 | header-align | button.sf-press.sf-pagetip | the button centred on the title line | centres at 28 px, 36 px |
| / (recovery warning) [tips off, large text] | 360 | broken-token | span.sf-btn__label "Train anyway" | the whole word or number on one line | "Train" spread over 2 lines |
| / (recovery warning) [tips off, large text] | 360 | broken-token | span.sf-btn__label "Train anyway" | the whole word or number on one line | "anyway" spread over 3 lines |
| / (recovery warning) [tips off, large text] | 360 | broken-token | span.sf-btn__label "Rest" | the whole word or number on one line | "Rest" spread over 2 lines |
| / (recovery warning) | 390 | broken-token | span.sf-btn__label "Train anyway" | the whole word or number on one line | "anyway" spread over 2 lines |
| / (recovery warning) | 390 | header-align | button.sf-press.sf-pagetip | every header button 44 x 44 px | 32 px x 32 px |
| / (recovery warning) | 390 | header-align | button.sf-press.sf-pagetip | the button centred on the title line | centres at 28 px, 32 px |
| / (recovery warning) [large text] | 390 | broken-token | span.sf-btn__label "Swap day" | the whole word or number on one line | "Swap" spread over 2 lines |
| / (recovery warning) [large text] | 390 | header-align | button.sf-press.sf-pagetip | the button centred on the title line | centres at 28 px, 36 px |
| / (recovery warning) [tips off, large text] | 390 | broken-token | span.sf-btn__label "Swap day" | the whole word or number on one line | "Swap" spread over 2 lines |

## Not checked

- sheets with tips off or larger text (use --sheets-all)
- gym mode (connected screens need a real gym link: only the standalone version of /gym routes was reached)
- a real phone, iPhone Safari, lb mode, 320 px

# Symmetry report

Open findings: 36. Allow-listed (not shown): 6.

- broken-token: 2
- header-align: 18
- sibling-size: 16

| route | width | rule | element | expected | found |
|---|---|---|---|---|---|
| /history | 360 | sibling-size | button.sf-hs__month-name.sf-hs__month-open "December 2026" | 3 buttons in a row, equal width (within 2 px) | widths 52.4 px, 207.3 px, 52.4 px |
| /history | 360 | sibling-size | li "Very hard" | 4 rows in a row, equal width (within 2 px) | widths 44.1 px, 70.5 px, 43.3 px, 70.8 px |
| /history | 360 | header-align | button.sf-press.sf-pagetip | every header button 44 x 44 px | 44 px x 44 px, 44 px x 44 px, 32 px x 32 px |
| /history | 360 | header-align | button.sf-press.sf-pagetip | header buttons on one centre line | centres at 38 px, 38 px, 28 px |
| /history | 360 | header-align | button.sf-press.sf-pagetip | 8 px between header actions | 12 px |
| /history/all | 360 | header-align | button.sf-press.sf-pagetip | every header button 44 x 44 px | 44 px x 44 px, 32 px x 32 px |
| /history/all | 360 | header-align | button.sf-press.sf-pagetip | header buttons on one centre line | centres at 38 px, 28 px |
| /history/seedf0 | 360 | header-align | button.sf-press.sf-pagetip | every header button 44 x 44 px | 44 px x 44 px, 32 px x 32 px |
| /history/seedf0 | 360 | header-align | button.sf-press.sf-pagetip | header buttons on one centre line | centres at 38 px, 28 px |
| /history [large text] | 360 | sibling-size | button.sf-press.sf-btn.sf-btn--secondary "<" | 3 buttons in a row, equal height (within 1 px) | heights 48 px, 48 px, 44 px |
| /history [large text] | 360 | sibling-size | button.sf-hs__month-name.sf-hs__month-open "December 2026" | 3 buttons in a row, equal width (within 2 px) | widths 55 px, 55 px, 202.1 px |
| /history [large text] | 360 | sibling-size | li "Very hard" | 4 rows in a row, equal width (within 2 px) | widths 51.1 px, 84.1 px, 50.2 px, 84.6 px |
| /history/seedf0 [large text] | 360 | broken-token | span.sf-rt__meta "Records" | the whole word or number on one line | "Records" spread over 2 lines |
| /history [tips off] | 360 | header-align | button.sf-press.sf-iconbtn.sf-iconbtn--secondary | 12 px from the right edge, like the left side | 56 px from the right edge |
| /history [tips off, large text] | 360 | sibling-size | button.sf-press.sf-btn.sf-btn--secondary "<" | 3 buttons in a row, equal height (within 1 px) | heights 48 px, 48 px, 44 px |
| /history [tips off, large text] | 360 | sibling-size | button.sf-hs__month-name.sf-hs__month-open "December 2026" | 3 buttons in a row, equal width (within 2 px) | widths 55 px, 55 px, 202.1 px |
| /history [tips off, large text] | 360 | sibling-size | li "Very hard" | 4 rows in a row, equal width (within 2 px) | widths 51.1 px, 84.1 px, 50.2 px, 84.6 px |
| /history [tips off, large text] | 360 | header-align | button.sf-press.sf-iconbtn.sf-iconbtn--secondary | 12 px from the right edge, like the left side | 56 px from the right edge |
| /history/seedf0 [tips off, large text] | 360 | broken-token | span.sf-rt__meta "Records" | the whole word or number on one line | "Records" spread over 2 lines |
| /history | 390 | sibling-size | button.sf-hs__month-name.sf-hs__month-open "December 2026" | 3 buttons in a row, equal width (within 2 px) | widths 52.4 px, 237.3 px, 52.4 px |
| /history | 390 | sibling-size | li "Very hard" | 4 rows in a row, equal width (within 2 px) | widths 44.1 px, 70.5 px, 43.3 px, 70.8 px |
| /history | 390 | header-align | button.sf-press.sf-pagetip | every header button 44 x 44 px | 44 px x 44 px, 44 px x 44 px, 32 px x 32 px |
| /history | 390 | header-align | button.sf-press.sf-pagetip | header buttons on one centre line | centres at 38 px, 38 px, 28 px |
| /history | 390 | header-align | button.sf-press.sf-pagetip | 8 px between header actions | 12 px |
| /history/all | 390 | header-align | button.sf-press.sf-pagetip | every header button 44 x 44 px | 44 px x 44 px, 32 px x 32 px |
| /history/all | 390 | header-align | button.sf-press.sf-pagetip | header buttons on one centre line | centres at 38 px, 28 px |
| /history/seedf0 | 390 | header-align | button.sf-press.sf-pagetip | every header button 44 x 44 px | 44 px x 44 px, 32 px x 32 px |
| /history/seedf0 | 390 | header-align | button.sf-press.sf-pagetip | header buttons on one centre line | centres at 38 px, 28 px |
| /history [large text] | 390 | sibling-size | button.sf-press.sf-btn.sf-btn--secondary "<" | 3 buttons in a row, equal height (within 1 px) | heights 48 px, 48 px, 44 px |
| /history [large text] | 390 | sibling-size | button.sf-hs__month-name.sf-hs__month-open "December 2026" | 3 buttons in a row, equal width (within 2 px) | widths 55 px, 55 px, 232.1 px |
| /history [large text] | 390 | sibling-size | li "Very hard" | 4 rows in a row, equal width (within 2 px) | widths 51.1 px, 84.1 px, 50.2 px, 84.6 px |
| /history [tips off] | 390 | header-align | button.sf-press.sf-iconbtn.sf-iconbtn--secondary | 12 px from the right edge, like the left side | 56 px from the right edge |
| /history [tips off, large text] | 390 | sibling-size | button.sf-press.sf-btn.sf-btn--secondary "<" | 3 buttons in a row, equal height (within 1 px) | heights 48 px, 48 px, 44 px |
| /history [tips off, large text] | 390 | sibling-size | button.sf-hs__month-name.sf-hs__month-open "December 2026" | 3 buttons in a row, equal width (within 2 px) | widths 55 px, 55 px, 232.1 px |
| /history [tips off, large text] | 390 | sibling-size | li "Very hard" | 4 rows in a row, equal width (within 2 px) | widths 51.1 px, 84.1 px, 50.2 px, 84.6 px |
| /history [tips off, large text] | 390 | header-align | button.sf-press.sf-iconbtn.sf-iconbtn--secondary | 12 px from the right edge, like the left side | 56 px from the right edge |

## Not checked

- /history/month/:ym: params not filled
- /history/week/:day: params not filled
- /history/day/:day: params not filled
- sheets with tips off or larger text (use --sheets-all)
- gym mode (connected screens need a real gym link: only the standalone version of /gym routes was reached)
- a real phone, iPhone Safari, lb mode, 320 px
