# MILESTONE 19: Bring your own AI (User app Phases 185-195)

**Status: PLANNED 2026-12-26; Phase 185 froze section 8 (docs only). Nothing built.** Release **1.10.0** at Phase 195 (stays 1.9.0 until then).
Source: the owner's chat of 2026-12-26. Member app only. No server, no AI API, no keys, no new dependency, `contract/` untouched.

## 1. The idea
The person uses a chatbot they already have. The app copies a ready prompt; the chatbot asks questions, builds the plan and
returns a small text code; the person pastes it into the app; the app previews it, then adds a new routine or changes one.

## 2. Owner rules (binding)
1. **Zero rupees.** Nothing is sent anywhere by the app. No paid service, no hosted AI.
2. **The machine switches belong to this feature only.** They never change Library, suggestions, swaps, sessions or the equipment preset.
3. Custom exercises made by the chatbot must light the right muscles on the body map.
4. A QR route is wanted; see 3.6.
5. Premium only for new UI **[A]** (the rule of Milestones 15-18; the owner did not say for this one).
6. `docs/design/UI_RULES.md` binds; strings in `src/i18n/en.ts`.

## 2a. STRICT UI NOTICE: declutter and symmetry (binding, every phase that touches the screen)
The same bar as Milestone 18. It covers every page, sheet, button and message this milestone adds or changes. A phase with a
screen change is **not done** until all of this holds.
1. **Declutter.** No duplicate button or action, no repeated label or heading, no extra text or control the plan does not ask for.
   One primary button per screen.
2. **Symmetry.** Buttons in one row have equal size; edges and centre lines align; header actions are 44 px, same line, same edge
   gap; no space is kept for something that is not shown.
3. **No broken or cut words**, no truncation, nothing bleeds off the screen; tap targets at least 44 px.
4. **Reuse** the existing components, sheets, headers and tokens. Fix in shared CSS or components first.
5. `docs/design/UI_RULES.md` and `DESIGN_TOKENS.md` bind.
6. **Check before DONE:** at 360 and 390 px, tips on and off, and larger text; run `scripts/symmetry-check.mjs` over the new
   screens (add their routes and states to it) and leave no new finding. Each intentional exception gets a written reason.
   If the check cannot run, write that under Standing gaps; never claim it passed.

## 3. Frozen direction (Phase 185 completes the details)

### 3.1 Flow
Routines -> **Build with AI** (or a routine -> **Change with AI**) -> machine switches and mode -> **Copy prompt** -> chatbot ->
**Paste plan** -> preview -> **Add as new** / **Apply changes**. Nothing is saved before that last tap.

### 3.2 The data goes inside the prompt, not on a web link
Measured 2026-12-26: 634 exercise slugs = 14,278 characters; 55 machine slugs = 947. With instructions and a routine the prompt
should be about 20,000 characters (estimate), less with machines off. Many chatbots cannot open a link or read only part of it.
No hosted file. Exercises are grouped by machine to avoid repeating names. Phase 187 measures the real size.

### 3.3 Machine modes
| Mode | Exercises sent | Outside the list |
|---|---|---|
| Only my machines | switched-on machines | rejected in preview |
| Mine + bodyweight (default) | switched-on machines + exercises with no machine | rejected in preview |
| Hybrid | as above, plus the names of switched-off machines | allowed, flagged in preview |
| Anything | all | allowed |

Facts: 125 exercises have no machine (112 bodyweight, 13 cardio). 51 of 55 machines have at least one exercise. Each exercise
records ONE machine only, so a lift that also needs a bench can appear with the bench off (known limit; say it in the prompt).
All switches off = bodyweight only. A machine the app does not list is typed by name; its exercises arrive as custom ones with
no machine. Gym-hidden exercises, machines in maintenance and the person's "avoid" marks are never sent.
The switches are saved on the device; first open = all on.

### 3.4 Plan code `SFAI1` (shape; exact grammar frozen in 185)
Plain text, one record per line, `|` between fields, inside one code block.
```
SFAI1
NAME|Push Pull Legs
DAY|D1|Push|mon
EX|barbell-bench-press|4|6-10|150|pause on chest
EX|my:landmine-press|3|8-12|90|
CX|landmine-press|Landmine Press|strength|-|front_delts|triceps,upper_chest|abs
END|2
```
- `CX` = custom exercise: id, name, kind, machine slug or `-`, primary, secondary, stabiliser muscles, comma separated.
- **Muscles are written by their id** (`front_delts`), the 34 ids in the dataset. No numbers and no binary: a chatbot's wrong
  digit is still a valid muscle and nobody notices; a wrong word is caught. `full_body` and `cardio` stay as ids.
- Emphasis: primary = high, secondary = medium, stabiliser = low. At least one primary.
- `END|n` = number of `EX` lines, to catch a cut-off reply.
- The parser forgives: text around the block, code fences, extra spaces, blank lines, smart quotes.

### 3.5 Checking (never silent)
- Unknown exercise slug: show close matches (`dataset/fuzzy.ts`); the person picks one or drops the line. Owner addition 2026-12-26: or **Add as mine** (name, kind, main muscle), saved as their own exercise.
- Unknown muscle, bad number, missing `END`, repeated day id: refuse, with a plain sentence.
- **Fix-it text:** one button copies the errors as a message to paste back to the chatbot.
- A custom name equal to a library or own exercise uses that exercise instead of making a copy.
- Limits are those of the plan envelope (`shared/planShare/envelope.ts`). Everything pasted is shown as text, never HTML.

### 3.6 QR
Most chatbots cannot be relied on to draw a QR that scans, so **paste is the main way in**. **[A]** The owner has not confirmed this.
Phase 193 also accepts a QR picture or camera scan holding the same `SFAI1` text (existing `jsqr`), for any tool that can make one.
The existing Share plan QR is a different thing (a key to a relay) and is not changed.

### 3.7 Changing a routine
The prompt carries the current routine in `SFAI1` with its day tags. The chatbot returns the **whole** routine. The app works out
the difference itself and shows added / removed / changed lines.
- A kept day keeps its stored day id, so history and the routine tracker still match.
- An unchanged line keeps what the code cannot carry (setup, variation, superset group, tag).
- Followed gym programs are never edited: only "Add as new".
- The old version is saved on the device before applying; **Undo** restores it. 185 freezes where.

### 3.8 The prompt tells the chatbot to
Ask first and in small batches (goal, experience, days, minutes per session, injuries, dislikes), use only listed slugs, make a
custom exercise only when nothing fits, show the plan in plain words for changes, output the code only after the person agrees,
and say this is not medical advice.

### 3.9 Privacy
The prompt holds no name, body stats, photos or gym or account details. The copy screen shows the full text and says the chatbot's
own privacy rules apply (same wording approach as `docs/AI_REVIEW_EXPORT.md`).

### 3.10 Feature key
**[A]** Gated by the existing `routine_builder` key, so `contract/` stays untouched. A separate gym lock would need a contract
phase in both apps.

## 4. Extras
- Muscle map preview of the whole week before adding (191).
- Gym photo scan: a second small prompt; the chatbot looks at photos and returns `SFGYM1|slug,slug`; the person checks the
  switches before saving (194).
- Weekly coach: the existing AI review text + the change prompt in one copy (194).

## 5. Out of scope
AI API calls, keys, accounts, a hosted data file, images of machines in the prompt, weights in the plan, Admin app work,
changes to Share plan.

## 6. Phase map
| Phase | Type | What | Key files | Verify |
|---|---|---|---|---|
| 185 | D | Freeze grammar, prompt wording, screens, undo storage, sample codes (good and broken) | this file, new `docs/design/M19_MOCKUPS.md` | docs only; owner approves |
| 186 | E | Machine switches and modes | new `shared/aiPlan/machines.ts`, new page | unit tests; other screens unchanged |
| 187 | E | Prompt builder (pure) | new `shared/aiPlan/prompt.ts` | size, mode filtering, no personal data |
| 188 | E | Build with AI screen and copy | routes, routines page, repo | browser check |
| 189 | E | Parser, checks, fix-it text (pure) | new `shared/aiPlan/parse.ts` | every sample code from 185 |
| 190 | E | Paste, preview, add as new routine + custom exercises | `importPlan` in `planShare/envelope.ts` | import test, browser check |
| 191 | E | Muscle map preview | `ui/body` | browser check |
| 192 | E | Change a routine, differences, undo | new `shared/aiPlan/diff.ts`, `shared/routine.ts` | ids and hidden fields kept; undo |
| 193 | E | QR picture / camera input | `pages/share/Scanner.tsx` | decode test |
| 194 | E | Gym photo code and weekly coach | `shared/aiPlan/*`, `shared/aiReview.ts` | unit tests |
| 195 | G | Release 1.10.0 | owner checklist, version | typecheck, M19 and guard tests, symmetry report |

## 7. Not tested
No chatbot has been tried with this prompt or format. The owner's check in 188 is the first real test: if a chatbot does not keep
to the format, fix the wording or grammar before building 189.

## 8. Frozen in Phase 185 (2026-12-26)
Binds Phases 186-194. Where it is more exact than section 3, this wins. Prompt wording and screens (`docs/design/M19_MOCKUPS.md`) are
PROPOSED until the owner approves.

### 8.1 SFAI1 grammar
```
plan   = "SFAI1" NL name NL { day | cx } end
name   = "NAME|" text(1..40)
day    = "DAY|" tag "|" text(1..40) "|" wd NL { ex NL }
tag    = "D" 1..7                      (unique)
wd     = "-" | weekday { "," weekday }  (mon tue wed thu fri sat sun)
ex     = "EX|" ref "|" sets "|" reps "|" rest [ "|" note(0..200) ]
ref    = library-slug | "my:" id
sets   = 1..30      reps = n | n "-" n   (1..200, low <= high)      rest = 0..3600 seconds
cx     = "CX|" id "|" name(1..60) "|" kind "|" machine "|" primary "|" secondary "|" stabiliser
id     = kebab, 1..57 characters       kind = strength | bodyweight | cardio
machine = machine-slug | "-"
primary = muscle { "," muscle }        secondary, stabiliser = "-" | "" | muscle { "," muscle }
end    = "END|" count of EX lines
```
- Limits: 1-7 days, 0-40 `EX` per day, at least 1 `EX` in the plan, up to 60 `CX`, a muscle once per `CX`. Pasted text: 60,000 characters at most.
- Weekdays: the routine's weekdays are the union of all days' `wd`. All `-` = flexible.
- `my:x` means the `CX` with id `x`; if there is none, the person's own exercise `my-x`; else it is unknown.
- Forgiven: text outside the block, code fences, blank lines, spaces around fields, non-breaking spaces, smart quotes, `\_` for `_`,
  `**` around a line, en dash in reps, upper case in keywords, weekdays and muscle ids, extra `|` inside a note (joined into it).
  With several blocks, the last complete one (`SFAI1` to `END`) is read.
- Not forgiven: any other line inside the block.

### 8.2 Errors and notices
Errors are collected (not only the first) with the line number in the block. The first block of rows refuses the whole plan:

| Code | Sentence (also used in the fix-it text) |
|---|---|
| `no_plan` | No plan code was found. |
| `too_long` | That text is too long. |
| `cut_off` | The code is cut off: the END line is missing or its number is wrong. |
| `bad_line` | Line {line} is not a plan line. |
| `bad_number` | Line {line}: check sets, reps or rest. |
| `bad_text` | Line {line}: a name is empty or too long. |
| `bad_weekday` | Line {line}: check the weekday. |
| `dup_day` | Day {tag} appears twice. |
| `dup_custom` | Exercise {id} is defined twice. |
| `no_day` | Line {line}: an exercise comes before any day. |
| `empty_plan` | The plan has no exercises. |
| `too_many` | Too many days, exercises or muscles. |
| `bad_kind` | Line {line}: kind must be strength, bodyweight or cardio. |
| `bad_muscle` | Line {line}: {muscle} is not a muscle id. |
| `no_primary` | Line {line}: give at least one main muscle. |

Per line, settled in the preview (Add / Apply stays off until each is picked or dropped):
- `unknown_exercise`: library slug not found, or a `my:` with nothing behind it. Up to 3 close matches.
- `not_allowed`: outside the list in "Only my machines" or "Mine + bodyweight". Includes gym-hidden, in-maintenance and "avoid".

Notices only: flagged outside the list (Hybrid, Anything); unused `CX` (not added); unknown machine slug in a `CX` (saved with none);
a name that matched an existing exercise (that one is used).
- A `CX` is allowed in every mode; only its machine, if it names one, is held to the mode.
- Change mode: an exercise already in the routine is never `not_allowed`.
- Fix-it text: `The app could not read the plan:` + one `- sentence` per error and unsettled line + `Send the whole corrected SFAI1 code in one code block.`

### 8.3 What is sent (exercise list, `{LIST}`)
One group per machine: a line `# <machine-slug>`, then its exercise slugs, comma separated. Exercises with no machine go under `# none`;
the person's own under `# my own`, as `my:<id> (Name)`. Timed exercises (`shared/timed.ts`) get a trailing `*`.
In Hybrid, `{OFF}` = the switched-off machine slugs. Machines typed by name go in `{TYPED}`.

### 8.4 Prompt wording, new plan (PROPOSED)
Lines in `[if ...]` appear only when they apply; the brackets are not sent.
```
You are helping me plan my gym training. This is not medical advice; say so once.

First ask me about my goal, experience, days per week, minutes per session, injuries and dislikes.
Ask two or three questions at a time and wait for my answer.

Then show the plan in plain words. Change it until I agree. Only after I agree, send the plan code.

Exercises: use only the slugs in LIST, spelled exactly. Make a custom exercise (CX) only when nothing in the list fits.
LIST is grouped by machine. Each exercise names one machine only, so it may also need a bench or rack I did not list: ask if unsure.
[if off machines, Hybrid] You may also use these machines if the plan needs them: {OFF}. Write such an exercise as CX with its usual name.
[if mode is Anything] I have no equipment limit.
[if typed machines] I also have: {TYPED}. Write their exercises as CX with machine "-".

PLAN CODE RULES
- One code block. Nothing else inside it. Fields are separated by |.
- SFAI1
- NAME|plan name (40 characters at most)
- DAY|D1|day name|mon      (weekday mon..sun, or - if I train on no fixed day)
- EX|slug|sets|reps|rest seconds|short note or empty       (reps like 8-12 or 10)
- A slug ending in * in LIST is timed: give seconds instead of reps, and leave the * out.
- For cardio: sets 1, reps 1, and write the minutes in the note.
- CX|short-id|Name|strength, bodyweight or cardio|machine slug or -|main muscles|helper muscles|steadying muscles
  then use it as EX|my:short-id|...   Use - for no muscles. Give at least one main muscle.
- Muscles must be these ids: {MUSCLES}
- At most 7 days. Last line: END|number of EX lines.

Example
SFAI1
NAME|Example
DAY|D1|Push|mon
EX|barbell-bench-press|4|6-10|150|pause on chest
EX|my:landmine-press|3|8-12|90|
CX|landmine-press|Landmine Press|strength|-|front_delts|triceps,upper_chest|abs
END|2

LIST
{LIST}
```

### 8.5 Change a routine (PROPOSED wording)
Replaces the "First ask me ... send the plan code." part of 8.4 with:
```
Here is my current routine in the plan code:
{ROUTINE}

Ask me what I want to change, two or three questions at a time. Show what you will change in plain words. Only after I agree,
send the WHOLE routine as plan code, not only the changed lines. Keep the D tag of every day you keep, give new days an unused tag,
and keep the lines you do not change exactly as they are. You may keep an exercise that is not in LIST.
```
- `{ROUTINE}`: tags D1.. in current day order; the *i*th weekday goes to the *i*th day, extra weekdays go round again, days left over get `-`.
  `|` and line breaks in names and notes become `/` and a space. Own exercises are written as `my:<id>` with their `CX` line.
- **Weekly coach** (switch "Include my last 7 days", off by default): adds `My last 7 days:` + the 7-day AI review text
  (`shared/aiReview.ts`) with name, bodyweight and body stats forced off and its intro line off.

### 8.6 Gym photo prompt and code (PROPOSED wording)
```
I will send photos of my gym. Match what you can see to the machines in this list. Do not guess a machine you cannot see.
Then reply with one code block holding one line: SFGYM1|slug,slug,slug
MACHINES
{MACHINES}
```
Reading: same forgiveness as 8.1. Unknown slugs are listed and ignored; none known = "No machines were found in that code."
The result only sets the switches on screen (listed = on, the rest off); nothing is kept until **Save**.

### 8.7 Preview, apply, storage, undo
- New routine: `source: 'mine'`, inactive, `splitStyle: 'custom'`, `daysPerWeek` = number of days, name made free as in `importPlan`.
  A day's `targetMuscles` = main muscles of its exercises. Own exercises already saved are reused, never copied.
  A new custom exercise takes reps from its first `EX` line, else 8-12.
- Storage: store `kv`, device only (not in the backup file, not synced), through a new repo:
  `aiPlan.machines` = `{ off: string[], mode, typed: string[] }` (off list, so a new machine starts on);
  `aiPlan.copy.<routineId>` = `{ at, days: { D1: dayId } }` written on Copy;
  `aiPlan.undo.<routineId>` = `{ at, before: Routine, after: Routine }` written on Apply.
- Matching days: by the copy map; with no map, by current order. Unmatched tags are new days (fresh ids); missing ones are removed.
- Matching lines: inside a kept day, by exercise and its occurrence. A matched line keeps setup, variation, superset group and tag;
  an empty returned note keeps the old note. A kept day keeps its `targetMuscles`.
- Weekdays: if the union differs from the routine's, set it (and a `weekdays` schedule with it). A cycle or other schedule is not
  touched; the preview says weekdays were ignored. `active` never changes.
- Undo: one level per routine. **Undo AI change** restores `before`, only while the routine still equals `after`; after a later hand edit
  it is not offered. Custom exercises added by the change stay. Deleting the routine deletes both rows.
- Followed gym programs: "Add as new" only.

### 8.8 Routes (all `routine_builder`, Premium only; Classic goes to `/routines`)
`/routines/ai`, `/routines/ai/machines`, `/routines/ai/paste`, `/routine/:id/ai`, `/routine/:id/ai/paste`.
