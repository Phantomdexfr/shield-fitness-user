# PHASES — Shield Fitness USER APP (72 phases, 9 milestones)

**Edit in place.** Never renumber a completed phase. If a phase proves too large, split it, give the new phases the next plain numbers, renumber the later ones everywhere (use a script, then grep), and log it in `PHASE_STATUS.md`. No letter suffixes.
Each phase fits ONE free Claude session. Big topics = a docs-only **[D]** phase freezes the contract, small **[E]** phases build, **[G]** phases check and release.
Format: **Goal · Depends · In scope · Out of scope · Key files · Version · Verify.**
Shorthand: `AI` = `docs/AI_REVIEW_EXPORT.md`, `MM` = `docs/MOVEMENT_MAP.md`, `MB` = `docs/MUSCLE_BADGES.md`, `XT` = `docs/EXTRAS.md`, `PS` = `docs/PLAN_SHARE.md`, `SO` = `docs/SETUP_OPTIONS.md`, `ML` = `docs/MACHINE_LAB.md`, `SR` = `docs/SEARCH.md`, `SC` = `docs/SCHEDULER.md`, `BC` = `docs/BARCODE.md`, `CT` = `contract/`, `DS` = `contract/dataset/`, `EN` = `contract/engines.md`, `UI` = `docs/design/UI_RULES.md`, `DT` = `docs/design/DESIGN_TOKENS.md`, `BP` = `docs/BODY_PICKER.md`, `HM` = `docs/HEATMAP.md`, `RB` = `docs/ROUTINE_BUILDER.md`, `FS` = `docs/FLEXIBLE_SESSION.md`, `EP` = `docs/EXERCISE_PAGE.md`, `HA` = `docs/HOLO_ATLAS.md`, `SM` = `docs/SETTINGS_MAP.md`, `GC` = `docs/GYM_CONNECTION.md`, `OL` = `docs/reference/PROGRESSIVE_OVERLOAD_RULES.md`, `PROTO` = `reference/prototypes/`.
**Honesty rule:** the sandbox has no phone, no Safari, no real gym server. Each phase says what tests prove and what stays a *standing gap for the owner*.
**Versions:** `0.0.x` while building; `0.1.0` = Phase 64 (standalone release); `0.2.0` = Phase 70; `1.0.0` = Phase 71.
**Cross-zip:** Phases 1-64 need NOTHING from the Admin zip. Phases 65-70 need the Admin zip's Phases 9-18 done and deployed by the owner.

---
## MILESTONE 1 — Foundation (1-6)
*Exit: themed, routed, installable, offline empty shell with install gate and a local store. No data features yet.*

## Phase 1 — Scaffold, toolchain, Pages + Vercel configs [E]
**Goal:** Runnable Vite + Preact + TS + Tailwind project, pinned deps, deployable to GitHub Pages and Vercel from the same build.
**In scope:** (a) `npm init`, `.npmrc` `save-exact=true`, install ONLY Phase-1 packages from `DEPENDENCY_VERSIONS.md`; (b) configs per `PROJECT_STRUCTURE.md`; scripts `dev build typecheck test`; (c) `VITE_BASE` env (`/shield-fitness-user/` on Pages, `/` on Vercel); (d) `scripts/postbuild.mjs` copies `dist/index.html` to `dist/404.html`; (e) `.github/workflows/deploy.yml` (tag `v*` + manual only), `vercel.json`; (f) placeholder page; (g) fill the Install-test log.
**Out:** design, router, PWA. **Key files:** `package.json`, `vite.config.ts`, `tsconfig.json`, `tailwind.config.js`, `vitest.config.ts`, `vercel.json`, `scripts/postbuild.mjs`, `GITHUB_UPDATE_PUSH.md`.
**Version:** 0.0.1. **Verify:** `npm install`; typecheck once; one trivial test; `npm run build` once; `dist/404.html` equals `dist/index.html`. Install failure = blocker: record and stop.

## Phase 2 — Design tokens, fonts, guard tests [E]
**Goal:** The dark + gold language as CSS variables, self-hosted fonts, guard tests. **Read:** `DT`, `UI`.
**In scope:** `src/ui/styles/tokens.css` (surfaces, text, gold ramp, tier colours, semantic, **heat ramp 0-5, recovery colours**, radii, spacing, type, motion), `base.css` (reset, safe-area, focus ring, reduced-motion, `overflow-x: clip`), Tailwind theme from variables, self-hosted woff2 fonts (pick + pin the packages; record in `DEPENDENCY_VERSIONS.md`), `guard.test.ts`: fails on colour literals outside `tokens.css`, hues 250-350 with saturation > 10%, `text-overflow`, `line-clamp`, any `https://` font/CDN URL in `src/` or `index.html`.
**Out:** components. **Version:** none. **Verify:** guard passes; deliberate bad fixtures prove every rule can fail.

## Phase 3 — UI primitives [E]
**Goal:** The component kit: Card, Button, IconButton, Chip, Badge, Segmented, Tabs, Field/Input/Select/Toggle, Stepper, Sheet, Dialog, Toast, Skeleton, EmptyState, ProgressRing/Bar, Avatar, Icon (inlined Phosphor via build script), Pressable, `motion.ts`, `haptics.ts`, **PhotoFrame** (4:3, lazy, placeholder), **SubPageHeader** (back + title, for settings sub-pages).
**Depends:** 2. **Key files:** `src/ui/components/*`. **Version:** none.
**Verify:** typecheck once; smoke tests (render, press fires, long text wraps, no truncation classes); guard still passes.

## Phase 4 — Router, slugs, route registry, feature flags, shell [E]
**Goal:** Slug routes + module registry + `useFeature(key)` + app shell + `/dev/design-preview`.
**In scope:** wouter with base path; `src/app/routes.ts` registry `{id, path, feature, component}`; `src/app/flags.ts` reading `CT/features.catalogue.json` (standalone defaults; policy hook point left for Phase 66); bottom tab bar (Today, Body, Train, Library, Me) + page transitions; 404 page; dev-only design preview.
**Depends:** 3. **Version:** none. **Verify:** registry test (unique ids/paths, every feature key exists in the catalogue), flag default tests, typecheck once.

## Phase 5 — PWA: service worker, manifest, update flow, install gate [E]
**Goal:** Installable, offline shell, nothing runs until installed. **Read:** `docs/PWA_INSTALL_GATE.md`.
**In scope:** `vite-plugin-pwa` (`injectManifest`), `src/sw.ts` (precache shell, navigation fallback so every slug works offline, large assets cached on demand only), manifest, `src/pwa/installGate.ts` (pure `detectInstallState`) + tests, `InstallGate` page (iOS Safari steps, Android prompt, iOS other, in-app browser, desktop "open on your phone" + QR), update toast, `version.json` check.
**Depends:** 4. **Version:** 0.0.2. **Verify:** installGate unit tests for every state; build emits `sw.js` + manifest. STANDING GAP: real install on iOS/Android (Phase 64 checklist).

## Phase 6 — Local store: IndexedDB, migrations, outbox, backup [E]
**Goal:** The offline database. **Read:** `docs/SYNC_SPEC.md` (local section).
**In scope:** `idb`; `src/data/local/db.ts` (versioned migrations; stores: `kv`, `meta`, `sessions`, `routines`, `customExercises`, `favourites`, `prefs`, `marks`, `bodyStats`, `goals`, `intake`, `photos` (device-only), `outbox`); typed repos; `outbox.ts` (used only when connected; harmless otherwise); `exportAll/importAll` (backup file shape in `API_CONTRACTS.md`); `navigator.storage.persist()`; quota helper.
**Depends:** 4. **Version:** none. **Verify:** fake-indexeddb tests: migration keeps data, export/import round-trip, repo queries, photos excluded from outbox.

---
## MILESTONE 2 — Dataset and pure core (7-15)
*Exit: the 634-exercise dataset is compiled, searchable offline, and the suggestion engine exists as tested pure code.*

## Phase 7 — Dataset compile + runtime spec [D]
**Goal:** Freeze how CSVs become app data. **DOCS ONLY. Read:** `DS/DATASET_GUIDE.md`, `EN` sections 1-3.
**In scope:** the compiled JSON shapes (`exercises.index.json` small: slug, name, category, sub_category, kind, machine slug, primary core muscles, difficulty; `exercises.detail.<n>.json` chunks of ~60 with cues, rep range, variations, cautions, track_fit; `muscles.json`; `machines.json`; `muscle_map.json`; `variation_shift.json`; `substitutions.json`; `supersets.json`; `media.json`); chunking + hash-versioned filenames; precache policy (index + muscles + machines precached; detail chunks and photos cached on first view); search design (normalised tokens, prefix index, diacritics, typo tolerance rule); dedupe rules for the 6 variation files; fallback rule for the 42 exercises with no map rows; size budgets (index <= 120 KB gzip). Write into `API_CONTRACTS.md` and `docs/DATASET_RUNTIME.md`.
**Out:** code. **Verify:** every dataset file in the guide is accounted for; budgets stated with arithmetic.

## Phase 8 — Setup options, search and machine-reach data spec [D]
**Goal:** Freeze the data work behind grips, fuzzy search and the Machine Lab. **DOCS + DATA CSVs ONLY (no app code). Read:** `DS/DATASET_GUIDE.md` (Added gaps), `EN` sections 13-15, `docs/SETUP_OPTIONS.md`, `docs/MACHINE_LAB.md`, `docs/SEARCH.md`.
**In scope:** (1) write `contract/dataset/setup_rules.csv` (keyword -> axis/value; covers the ~1,500 tagged phrases, incl. "reverse grip", "neutral", "MAG", "rope", "half-kneeling"); (2) `setup_muscle_shift.csv` (axis/value/applies_to/muscle/shift) for the main patterns: pulldown, row, press, fly, curl, pushdown, raise; (3) `machine_companions.csv` (bench/attachment per machine) and machine `modes`; (4) `search_aliases.csv` (at least 150 aliases: butterfly, lat pd, rdf, db/bb, ohp, rdl, skullcrusher ...); (5) gap list `contract/dataset/REACH_GAPS.md`: per unreached muscle, which exercises to add per machine (Cable Crossover first), and the 6 unmapped taxonomy muscles; (6) physio-review flag on every shift row. **STOP and tell the owner:** these files live in `contract/` so the Admin zip must receive a copy (see CT/CONTRACT.md), and `contract/CHECKSUMS.txt` must be regenerated.
**Out:** compiler code, UI. **Verify:** every rule file parses; every axis value is in the engines.md vocabulary; counts printed in `PHASE_STATUS.md`.

## Phase 9 — Dataset compiler script [E]
**Depends:** 7. **In scope:** `scripts/compile-dataset.mjs` (papaparse, no network) -> `src/dataset/generated/*.json`; validation (slug uniqueness, every `machine_name` resolves, muscle ids in taxonomy, rep_min <= rep_max, every machine has a primary image in the manifest, counts printed); idempotent; `npm run dataset`.
**Version:** none. **Verify:** run once; counts match `DS/DATASET_GUIDE.md` (634 exercises, 55 machines, 34 muscles, 592 mapped); validator tests with broken fixtures.

## Phase 10 — Compiler: setup options, search index, reach table [E]
**Depends:** 8, 9. **In scope:** extend `scripts/compile-dataset.mjs`: tag variations -> `setup_options.json`; `search.index.json` (normalised tokens + aliases); `machine_reach.json` (per machine, per companion filter, using `EN` 15 at compile time); `review/untagged_variations.csv` report; validator (unknown axis values, alias loops).
**Version:** none. **Verify:** counts printed; >= 90% of the variation rows that contain a grip/handle keyword are tagged; Cable Crossover reach matches the gap list; size budgets (search index <= 250 KB gz) stated with arithmetic.

## Phase 11 — Dataset runtime: loader, search, repos [E]
**Depends:** 6, 9. **In scope:** `src/dataset/{loader,search,query}.ts`: lazy chunk loading, in-memory index, `getExercise(slug)`, `search(q, filters)`, `byMuscle(id)`, `byMachine(slug)`, `variationsOf(slug)`, machine `imageUrls(slug)`; merge of custom exercises at query time; `src/data/repos/exercises.ts`.
**Version:** none. **Verify:** tests on a trimmed fixture dataset (search ranking, filters, chunk lazy-load called once, custom merge, missing slug).

## Phase 12 — Pure basics + muscle weights [E]
**Depends:** 7. **In scope:** `src/shared/{slug,units,dates,validators}.ts`; `src/shared/muscles.ts` (taxonomy, parent roll-up); `src/shared/weights.ts` implementing `EN` sections 2-3 (`muscleWeight`, `applyVariation`, fallback); `src/i18n/en.ts` + `t()`.
**Version:** none. **Verify:** slug tests (diacritics, collisions), IST day edges, weight tests on real rows copied into fixtures (incline press shifts upper chest, etc.).

## Phase 13 — Option-aware muscle weights [E]
**Depends:** 12, 10. **In scope:** `src/shared/weights.ts` gets `applySetup` (`EN` 13b); `Setup` type + zod; heat/recovery callers take an optional setup; creates `contract/fixtures/setup_*.json` (new files; copy to Admin zip later).
**Verify:** worked examples (lat pulldown supinated/wide, reverse pec deck neutral, cable row handles); stacking and cap tests; exact-variation row beats setup shift.

## Phase 14 — Suggestion, routine and session contract [D]
**Goal:** Freeze the shapes and scoring before any UI. **DOCS ONLY. Read:** `EN` sections 1, 6-10, `RB`, `FS`.
**In scope:** finalise `Routine/Day/Item/Session/SessionItem/CustomExercise` JSON in `API_CONTRACTS.md`; scoring constants table; seeded jitter definition; list-order rules (suggested -> built -> more); skip reasons; 8+ worked numeric examples for `scoreExercise`; alternatives pool order with examples; confirm which `EN` [A] values stand. If any `contract/` file must change, STOP and tell the owner (a contract change is a two-zip job).
**Verify:** each rule has a worked example.

## Phase 15 — Suggestion engine (pure) [E]
**Depends:** 12, 14. **In scope:** `src/shared/suggest/{score,rank,list,jitter}.ts`; creates `contract/fixtures/suggest_*.json` (new files only, copy to Admin zip later); no UI.
**Version:** none. **Verify:** worked examples from Phase 14 pass; property tests (hidden/avoided never returned, deterministic per date+slug, stable under reordering input).
**Added scope (2026-11-18):** each suggestion also returns up to 2 **reason codes** (`EN` 25: recovered, neglected, in_routine, built_by_you, same_variation, favourite, progress_ready, balances_week); tests for reason selection.

---
## MILESTONE 3 — Body Picker, library, exercises (16-27)
*Exit: tap a body to explore exercises, browse the library, open exercise and machine pages, add your own exercises.*

## Phase 16 — Body Picker + Muscle Lab spec [D]
**Goal:** Plan the port of the owner's 2D prototype. **DOCS ONLY. Read:** `BP`, `PROTO/muscle_lab_2d.html` (read selectively: `grep -n`, `sed -n`), `DS/detailed_muscles/html_unit_to_detailed.csv`.
**In scope:** how SVG region paths + unit ids are extracted from the prototype into `src/ui/body/figures/*.ts` (male/female x front/back); region -> detailed muscle map; hit-area rules for tiny muscles (44 px + zoom); props of `<BodyPicker>` (mode: `pick-one | pick-many | heat | recovery | marks`, `value`, `onChange`, `heat`, `view`, `sex`); labels/tooltips; the prototype's good ideas to keep (explorer + "muscles worked", search list, sheet panel) and what to drop (cyan palette, Google Fonts); update `BP`.
**Verify:** every figure unit id appears in the map; palette mapping to tokens listed.

## Phase 17 — Body Picker component [E]
**Depends:** 3, 16. **In scope:** extract SVG (MuscleMap MIT credit retained in `credits.json` later), `<BodyPicker>` with the modes above, front/back swipe, sex toggle, a11y (keyboard/ARIA labels), gold theming from tokens, `<MuscleChips>` text twin list; preview in `/dev/design-preview`.
**Version:** none. **Verify:** component tests (pick-one/pick-many/heat bands render classes, keyboard select, every region has a name), overflow audit on the preview at 320 px.

## Phase 18 — Muscle Lab page [E]
**Depends:** 11, 15, 17. **In scope:** `/body` (explorer: tap muscle or pick from list -> list order **Suggested for you / Built for you / More**, "Surprise me", filters: equipment, category, kind, difficulty, track, unilateral, beginner-friendly), `/muscle/<id>` slug; "muscles worked" mode (pick an exercise or machine, see primary/secondary on the body with emphasis bands); empty states.
**Version:** none. **Verify:** list-order tests with a fixture user (plan items appear in section 2), filter tests; STANDING GAP: touch feel on devices.
**Added scope (2026-11-18):** render the **why chips** (plain-sentence reasons) on suggested and built exercises (feature `why_chips`); **machine finder**: choose a muscle, see the best machines with photo (uses reach table; feature `machine_finder`).

## Phase 19 — Library: browse, search, filters [E]
**Depends:** 11. **In scope:** `/library` (exercises | machines tabs), search-as-you-type, category and sub-category chips, machine cards with thumbs, filters sheet, result counts, recent searches (local), slugged URLs with query params.
**Version:** none. **Verify:** URL <-> filter state tests, search UX tests with fixtures.
**Added scope (2026-11-18):** **equipment mode** switch (bodyweight / dumbbells / bands / home / gym presets from `equipment_presets.csv`, `EN` 22) filtering library, suggestions, day builder and swaps (feature `equipment_mode`).

## Phase 20 — Fuzzy search [E]
**Depends:** 11, 10. **In scope:** `src/dataset/fuzzy.ts` implementing `EN` 14 (no library); search box component with instant results, "did you mean", recent searches (device), setup chips ("reverse", "neutral", "rope"); used by library, routine builder picker, swap sheet, custom-exercise machine picker; creates `contract/fixtures/search_*.json`.
**Verify:** >= 20 fixture queries (typos, aliases, word order, "lat pulldown reverse grip"); < 50 ms on 700 docs in a test benchmark (state the standing gap: real phones).

## Phase 21 — Exercise page + machine page [E]
**Depends:** 17, 19. **Read:** `EP`. **In scope:** `/exercise/<slug>` (header, category/difficulty/pattern chips, mini body with primary/secondary emphasis, machine card with photo link, variations list where tapping selects the variation for logging, rep range, cues, cautions with "evidence mixed" label, substitutes, history/PR placeholder hooks, **YouTube button** = search URL for `<name> exercise form` opened in a new tab, override from custom/policy), `/machine/<slug>` (photo gallery from manifest, status badge, muscles, exercises on this machine).
**Version:** none. **Verify:** YouTube URL builder tests (encoding, overrides), photo URL resolution tests, a11y tests.
**Added scope (2026-11-18):** **form cue card** (3 cues + 1 common mistake, swipeable, shown before the first set of a new exercise, dismissible forever per exercise; feature `form_cues`).

## Phase 22 — Setup picker (exercise page + logger) [E]
**Depends:** 13, 21. **In scope:** `SetupPicker` (chips per axis, only options the exercise offers, compact, nothing bleeds); on exercise page, in routine items, in the set logger and in swap suggestions; remembers last setup per exercise; heatmap/recovery use the chosen setup; "separate PRs per grip" toggle in Settings; feature `setup_options`.
**Verify:** choosing underhand changes logged muscle weights; item stores `setup`; default when none chosen; overflow audit on 320 px.

## Phase 23 — Machine Lab map [E]
**Depends:** 16, 17, 10, 21. **In scope:** `/machines/:slug/lab` and a Machine Lab tab on the machine page: body figure heated by reach (gold ramp), companion filter chips (bench / attachment / position), list of exercises that reach a tapped muscle, machine `modes`, honest "not reachable with current data" state; `/machines` index sortable by reach (muscles reached); feature `machine_lab`; creates `contract/fixtures/reach_*.json`.
**Verify:** reach numbers equal compile-time table; filters change results; Cable Crossover + adjustable bench + rope test; text twin for accessibility.
**Added scope (2026-11-18):** machine finder entry from the machine list (shared with Phase 18).

## Phase 24 — Movement patterns data + geometry spec [D]
**Goal:** Freeze how a geometric movement map is drawn for each exercise. **DOCS + DATA CSVs ONLY. Read:** `EN` section 19, `docs/MOVEMENT_MAP.md`, `DS/DATASET_GUIDE.md`.
**In scope:** author `contract/dataset/movement_patterns.csv` (about 30 patterns, joint angles start/end, view, path hint, equipment glyph), `pattern_rules.csv` (keyword and category rules), generate `exercise_pattern_map.csv` for the 634 exercises (target >= 85% mapped; list the unmapped ones), `equipment_presets.csv` (bodyweight, dumbbells, bands, home, gym -> equipment categories); screen sketches (exercise page figure, machine page tab, creator preview, session mini-figure); wording ("typical movement", never a prescription); coach/physio review flag on every pattern. **STOP and tell the owner:** new files are in `contract/`, so the Admin zip needs a copy and `CHECKSUMS.txt` must be regenerated.
**Out:** renderer, UI code. **Verify:** CSV parse, every pattern has all 12 joints, mapped counts printed in `PHASE_STATUS.md`.

## Phase 25 — Movement Map renderer + screens [E]
**Depends:** 24, 17. **In scope:** `src/shared/movement.ts` (forward kinematics from joint angles with shared segment proportions, male/female variants, pose parameters from setups such as bench angle/width) and `src/ui/movement/MovementFigure.tsx` (SVG: faded start pose, solid end pose, capsule limbs, joint dots, arc arrows with angle text, resistance line and equipment glyph in gold on dark, muscle chips below, text twin for accessibility); shown on the exercise page, the machine page (movement tab), the custom-exercise creator (pick a pattern, figure updates) and as an optional mini figure in the session header; unmapped exercises show the plain muscle map with a quiet note; feature `movement_map`; creates `contract/fixtures/movement_*.json`.
**Verify:** kinematics tests against fixtures (0.5 px), pose changes with bench angle, 320 px overflow audit, no purple/colour guard hits. Standing gap: coach review of angles.

## Phase 26 — Favourites, hide, notes, easier/harder [E]
**Depends:** 21. **In scope:** favourite / "never show" / personal note per exercise (local), easier/harder buttons (family members by `difficulty`, same pattern/muscle), "my go-tos" list, repos + tests.
**Version:** none. **Verify:** easier/harder selection tests, hidden exercises excluded from search/suggest but readable in history.

## Phase 27 — Custom exercise creator [E]
**Depends:** 17, 26. **In scope:** `/library/new` and `/exercise/my-<slug>`: name, kind, machine (pick from the 55 or "none/other"), **tap primary/secondary muscles on the Body Picker with emphasis**, rep range, YouTube link (validated https), notes; edit/delete; merges into search, suggestions, heatmap; duplicate-name guard.
**Version:** none. **Verify:** validator tests (name, rep range, URL), merge-into-query tests, muscle-weight test for a custom exercise.

---
## MILESTONE 4 — Routines and sessions (28-42)
*Exit: build any routine (any days, any split), start any day or a free session in any order, skip with smart swaps, log sets with overload hints, see history and PRs.*

## Phase 28 — Routine and session UX spec [D]
**DOCS ONLY. Read:** `RB`, `FS`, `EN` 1, 8-10. **In scope:** screens and flows (setup -> days -> editor -> week view -> start), split-style definitions (PPL, upper/lower, full body, bro, custom) with day->muscle maps, flexible rules (weekdays optional, any day any date, rest-day suggestions), session card states, "later" shelf, skip sheet, finish rules, empty and error states, microcopy list; update `RB`, `FS`.
**Verify:** each flow has a screen list and the states for every control.

## Phase 29 — Schedule and rest-day spec [D]
**Goal:** Freeze scheduling UX before building. **DOCS ONLY. Read:** `EN` 16, `RB`, `docs/SCHEDULER.md`.
**In scope:** screens (schedule step in the builder; week/cycle view; missed-day sheet; rest-day hint card; settings page "Schedule"); wording; 8+ worked examples (weekdays, TTR cycle, every 2 days, floating with the recovery clock, A/B weeks, missed-day shift vs skip, deload); stop and tell the owner if any `contract/` change is needed.
**Verify:** each rule has a worked example.

## Phase 30 — Routine Builder I: setup [E]
**Depends:** 6, 27, 28. **In scope:** `/routines`, `/routine/new`: pick days per week (2-7) and optional weekdays, split style or custom, name; creates empty/auto-labelled days; `src/shared/routine.ts` (create/validate/clone) + tests.
**Version:** none. **Verify:** validation tests (days 2-7 or flexible, unique day ids), clone tests.

## Phase 31 — Routine Builder II: day editor, week view [E]
**Depends:** 30, 18. **In scope:** `/routine/<id>` week grid (rest days, suggested rest day if one muscle is overloaded by planned volume), `/routine/<id>/day/<dayId>` editor: name, target muscles via Body Picker, add/remove/reorder exercises (drag + up/down buttons), sets/rep range/rest/notes/superset group, suggestions panel per day; save, duplicate, rename, delete, set active; several routines.
**Version:** none. **Verify:** reorder/superset tests, planned-volume overload detector test.

## Phase 32 — Scheduler engine + UI [E]
**Depends:** 29, 31. **In scope:** `src/shared/schedule.ts` (`nextDayFor`, cycle/every_n/floating/ab_weeks, missed-day shift/skip, deload scaling); schedule step in the Routine Builder (weekday picker, cycle editor with T/A/M/R tiles, "every N days", "let recovery decide"); Home "Today" uses the schedule; "let recovery decide" and the rest-day hint card are built here as UI + engine hooks that take a `recoveryStates` input (empty until Phase 48/49 wire the real clock; Phase 49 connects them); feature `rest_suggestions` (default on, switch in Settings); any split style label allowed, any number of days; creates `contract/fixtures/schedule_*.json`; feature `rest_scheduler`.
**Verify:** all worked examples as tests; hints never block; hint hidden when recovery data is absent; floating mode falls back to maxPerWeek only until Phase 49.
**Added scope (2026-11-18):** **Today card** on Home: today's planned day (or best recovered day), est. time, exercise count and one big Start button (feature `today_card`).

## Phase 33 — Day builder [E]
**Depends:** 15, 31. **Read:** `EN` 10. **In scope:** `src/shared/dayBuilder.ts` (+ fixtures `daybuilder_*`), UI "Build this day for me": muscles or split label, time box 30/45/60/custom, track/level, avoid marks; slots warm-up / compound / isolation / finisher / cooldown; output is a normal editable Day; "shuffle one" per slot.
**Version:** none. **Verify:** time-box arithmetic tests, slot rules, no duplicate exercises, avoid marks respected.
**Added scope (2026-11-18):** **Workout in a pinch** (`EN` 21: 15/20/30/45/60 min + muscles or full body, respects equipment mode and marks; feature `quick_workout`) and **superset swipe** (swipe through suggested partners from the pairs data; feature `superset_swipe`).

## Phase 34 — Flexible session I [E]
**Depends:** 31. **Read:** `FS`. **In scope:** `/train` (today's suggested day, any other day, free session, repeat last), `/session/<id>`: all items as compact cards on one screen, tap any in any order, add on the fly (search/Body Picker), reorder, "do later" shelf, skip, finish anytime, resume after app kill; `src/shared/session.ts` state machine (any status transition allowed) + tests; items may be untouched at finish.
**Version:** none. **Verify:** state tests (no forced order, add/remove during session, finish with todo items), crash-resume test.

## Phase 35 — Skip and busy-machine swaps [E]
**Depends:** 15, 34. **Read:** `EN` 9. **In scope:** `src/shared/alternatives.ts` (+ fixtures `alternatives_*`), skip sheet (reasons: busy, pain, no time, too hard, other; pain asks which area), ranked alternatives (variation family -> same muscle/pattern -> substitution groups -> same muscle), one-tap swap that keeps sets already done on the original, "mark machine busy for this session" (local).
**Version:** none. **Verify:** reason-handling tests (busy drops same machine; pain applies avoid filter; too hard only easier), fixtures pass.

## Phase 36 — Overload, 1RM, PR engine (pure) [E]
**Depends:** 12. **Read:** `OL`. **In scope:** `src/shared/engine/{oneRm,pr,overload,plateau,sessionStats}.ts` + fixtures `overload_*` from the worked examples (>= 8, exact numbers); per-exercise rule (linear / double progression / off) + intensity; step from machine or user.
**Version:** none. **Verify:** all examples pass; property tests (never negative, capped jump, warm-ups ignored).

## Phase 37 — Three-metric PRs [E]
**Depends:** 36. **In scope:** `src/shared/pr.ts` per `EN` 17 (best weight, best reps, best volume, e1RM; optional per-setup PRs); PR toast in the logger and session summary; PR board page (`/progress/records`) with per-exercise cards; feature `pr_board`; creates `contract/fixtures/pr_*.json`.
**Verify:** independent-metric tests, ties, bodyweight, first-log rule.

## Phase 38 — Set logger UI [E]
**Depends:** 34, 36. **In scope:** inside a session card: set rows (weight, reps, optional RPE via Simple/Advanced), one-handed Steppers, auto-fill from last time, overload suggestion chip, warm-up/drop/superset tags (Advanced), rest timer (wake lock where available, vibrate on Android), autosave every set, cardio rows (time, distance, incline, calories), swipe to delete/duplicate set.
**Version:** none. **Verify:** logger reducer tests, timer tests with a fake clock; STANDING GAP: wake lock/vibration on devices.
**Added scope (2026-11-18):** **pocket tools** per `EN` 20: plate calculator sheet (editable bar and plate inventory), warm-up ramp button on heavy compounds (ramp sets tagged `warmup`, excluded from volume/PRs), smart rest timer, **big-number gym mode**, and **last-time inline** ("Last: 60 kg x 10, 10, 9" with a small up/hold arrow from the overload engine); features `plate_calculator`, `warmup_ramp`, `smart_rest_timer`, `big_number_mode`; fixtures `pocket_*`.

## Phase 39 — Session summary, history, PR board [E]
**Depends:** 38. **In scope:** finish flow -> summary (duration, volume, sets, PRs, muscles hit as a mini body), `/history` calendar + list (IST), session detail, "repeat this session", `/records` PR board per exercise.
**Version:** none. **Verify:** calendar grouping tests, repeat-session cloning, PR integration tests.
**Added scope (2026-11-18):** **PR celebration** (short gold burst showing new vs old record, respects reduced-motion) and a **PR wall** of all records (feature `pr_celebration`).

---
## Phase 40 — Copy for AI review [E]
**Depends:** 39. **In scope:** `src/shared/aiReview.ts` per `EN` section 18 (`aiReviewText` for a session, a date range and a single exercise); buttons: **Copy for AI review** on the session summary and on every history entry; a **range picker** (last 7 / 30 days, this month, custom) and an **exercise trend** button on the exercise page; preview sheet showing the exact text (editable before copying); include options (name off by default, body stats off, bodyweight off, notes on, RPE on), editable intro prompt, units; copy via the Clipboard API with a fallback "select all" text area; optional system share sheet; a short privacy note ("This text goes only where you paste it"); feature `ai_review_export` (a gym can lock it off).
**Out:** sending to any AI automatically, any API key, any server. **Verify:** fixtures `aireview_*` (session, range, exercise, trimming at 12,000 chars, missing values, units kg/lb, setups text, no personal data by default), property test: output never contains the name or body stats unless opted in; copy fallback path tested.

## Phase 41 — Plan envelope + encryption (pure) [E]
**Depends:** 32, 12. **In scope:** `src/shared/planShare/{envelope,crypto,secret}.ts` per `contract/plan-share.md` sections 2-3: build an envelope from a routine (strips ids, history and personal data; collects only referenced custom exercises), zod `PlanEnvelope`, secret generation (80-bit Crockford base32 with typo mapping), `id`/`key` derivation (WebCrypto SHA-256 + HKDF + AES-GCM), gzip via `CompressionStream` with raw fallback, import mapping (ids regenerated, slug collisions, unknown/hidden exercises flagged). Creates `contract/fixtures/planshare_*.json` (fixed secret + plaintext -> exact id, ciphertext decrypts, tampering fails, size cap).
**Out:** network, UI. **Verify:** round-trip, wrong secret fails, tampered tag fails, 64 KB cap, typo-mapped typed codes decrypt, no personal field ever present (property test).

## Phase 42 — Share and receive UI [E]
**Depends:** 41, 34. **In scope:** `src/data/relay/client.ts` (the four relay calls, relay URL from gym config when connected else `VITE_SHARE_RELAY_URL/ANON`, hidden feature when none); **Share plan** on the routine page (choose routine; default active; optional sender name + note): QR (qrcode-generator), link, typed code, 3-minute countdown, polling `share_status` every 3 s (max 60), Delivered / Expired / Cancel; **Receive**: `/share` route reading the link fragment (works from the browser link or the in-app scanner via jsqr camera scan, plus a typed-code field), claim, decrypt, preview screen with flags, "Add as new routine" (default) or "Add and make active"; all failure states in `docs/PLAN_SHARE.md`; feature `plan_share` (default on, gym can lock off); Settings -> Privacy explains what is shared.
**Verify:** tests against a mock relay (create, status, claim-once, expiry, cancel, rate-limited, relay missing -> feature hidden); second claim of the same code fails; no network call before the user taps Share/Receive; the secret never appears in any request (assert on the mock). Standing gap: live relay needs Admin Phases 11 + 15 deployed and the owner to set `VITE_SHARE_RELAY_*`.

## MILESTONE 5 — Heatmap, recovery, progress (43-57)
*Exit: see what you trained on the body over any period, know what's recovered, track progress with great graphs.*

## Phase 43 — Heat engine (pure) [E]
**Depends:** 12, 39. **Read:** `EN` 4, `HM`. **In scope:** `src/shared/heat/{rawHeat,reference,bands,compare,periods}.ts`; periods day/week/month/custom/all-time; compare mode; parent roll-up; creates `contract/fixtures/heatmap_*.json` (>= 8 worked examples).
**Version:** none. **Verify:** fixtures pass; custom range scaling, empty history, single set, variation shift, custom exercise.

## Phase 44 — Heatmap page [E]
**Depends:** 17, 43. **In scope:** `/heatmap`: period chips (Day/Week/Month/Custom/All) + date range sheet, front/back/sex, gold band legend, tap a muscle -> sheet with sets, exercises that hit it and "train this" shortcut, compare two periods (gold gain / steel loss), "neglected muscles" strip, text list twin.
**Version:** none. **Verify:** render tests for bands; period selection tests; overflow audit on the page.
**Added scope (2026-11-18):** **weak-spot finder** card (`EN` 23; "add to my routine" one-tap; feature `weak_spots`); fixtures `weakspots_*`.

## Phase 45 — Muscle badges: strength ladders + tiers data spec [D]
**Goal:** Freeze the bodyweight-relative badge system before any code. **DOCS + DATA CSVs ONLY. Read:** `EN` section 26, `docs/MUSCLE_BADGES.md`, `DS/DATASET_GUIDE.md`.
**In scope:** author `contract/dataset/strength_ladders.csv` (about 40 benchmark lifts: anchors for M/F, reference bodyweights, load mode, bodyweight fraction, muscle rank weights, source = published/derived/estimate), `ladder_rules.csv` and generated `strength_ladder_map.csv` (each of the 634 exercises -> ladder + factor, or none; print coverage and the unmapped list), `tier_fractions.csv`; badge/profile screen sketches; wording of the honest-limits note; list of assumptions for sport-scientist review. Re-check the published anchors against the primary paper (van den Hoek et al. 2024) if a network is available and record the result; otherwise log it as an open item. **STOP and tell the owner:** new files are in `contract/`; copy `contract/` into the Admin zip and regenerate `CHECKSUMS.txt`.
**Out:** engine and UI code. **Verify:** CSVs parse; every ladder has anchors and at least one muscle with rank >= 0.6; all 11 groups have at least 2 ranking ladders; counts in `PHASE_STATUS.md`.

## Phase 46 — Muscle strength engine (pure) [E]
**Depends:** 45, 12, 34. **In scope:** `src/shared/badges/{ladders,thresholds,tiers,experience}.ts` per `EN` 26: allometric `thresholdKg`, per-set benchmark e1RM (reps 1-12, warm-ups ignored, per-hand and bodyweight load modes, implausible-set guard), muscle tier + progress + peak, group tier, overall rank, experience meter, rust, `promotions[]`; unspecified-sex averaging with the Estimated flag; missing bodyweight -> returns `needsBodyweight`; creates `contract/fixtures/badges_*.json`.
**Verify:** all fixtures in `EN` 26.7; thresholds at 60/80/100 kg match the spec table; 365-day window; peak tier persistence; no randomness; benchmark speed (1,000 sessions) stated.

## Phase 47 — Muscle badges and profile screens [E]
**Depends:** 46, 17, 44. **In scope:** `/profile/muscles`: body figure coloured by tier (tier colour tokens), badge wall (shield crests with the tier name written), per-muscle sheet (current tier, progress bar to next tier with the kg needed at your bodyweight, best lift, peak tier, experience meter, rusty tag, "lifts that rank this muscle"), group list, overall rank card, strongest/weakest summary linked to the weak-spot finder, promotion celebration (reuses PR celebration, reduced-motion safe), first-run prompt for sex and bodyweight (never assumed; skip allowed = badges hidden), "Estimated" and honest-limits notes, Settings page; feature `muscle_badges`.
**Verify:** screens at 320 px with the overflow audit, text twin for the body figure, unranked/rusty/estimated states, no purple/violet/magenta/pink in tier colours (guard test).

## Phase 48 — Recovery clock + avoid marks (pure) [E]
**Depends:** 43. **Read:** `EN` 5-6. **In scope:** `src/shared/recovery.ts`, `src/shared/avoid.ts` (+ fixtures `recovery_*`), balance metrics (push/pull, upper/lower, front/back), neglected-muscle detection; repos for marks.
**Version:** none. **Verify:** fixtures pass; mark semantics tests (avoid excludes, sore demotes).

## Phase 49 — Recovery and marks UI [E]
**Depends:** 17, 48. **In scope:** Body Picker modes `recovery` and `marks`; `/body/recovery` (freshness per muscle, "ready today" list feeding "Suggested day"); `/body/marks` (tap areas: avoid / sore / clear); marks respected by Muscle Lab, day builder and swaps; balance card; **connects the real recovery states to the scheduler** (rest-day hint card and "let recovery decide" from Phase 32).
**Version:** none. **Verify:** state colour mapping tests; marks flow tests; scheduler hint appears when >= 60% of a day's target muscles are fatigued.

## Phase 50 — Chart kit spec [D]
**DOCS ONLY. Read:** `UI`, `DT`. **In scope:** `docs/design/CHART_KIT.md`: LineChart, AreaChart, BarChart, StackedBar, Ring, Sparkline, HeatGrid (consistency), StatTile (count-up), data shapes, nice-scale rules, IST dates, touch scrub tooltip + haptic tick, gold series ramp (no purple), empty/loading, reduced motion, text summary per chart, <= 400 points (downsample), where each chart is used.
**Verify:** every chart named in `docs/FEATURES.md` has a spec.

## Phase 51 — Chart kit I: line, area, bar, sparkline [E]
**Depends:** 3, 50. **In scope:** `src/ui/charts/*`, `src/shared/chartMath.ts` (`niceScale`, `downsample`) + tests, scrub via pointer events, preview section.
**Verify:** chartMath tests; render tests (role, text summary, no NaN for empty/1-point/flat).

## Phase 52 — Chart kit II: ring, heat grid, stat tile, stacked bar [E]
**Depends:** 51. **In scope:** `Ring`, `Gauge`, `HeatGrid`, `StatTile`, `StackedBar`; preview; fallbacks. **Verify:** zero/overflow value tests, no NaN.

## Phase 53 — Progress pages [E]
**Depends:** 39, 52. **In scope:** `/progress` hub, `/progress/exercise/<slug>` (weight, reps, e1RM over time, scrub), weekly volume bars, consistency HeatGrid, plateau hints; `src/shared/progressSeries.ts` + tests.
**Verify:** series tests with gaps, single session, large history (downsample).
**Added scope (2026-11-18):** **streaks and consistency ring** (`EN` 24; weekly target, grace week; feature `streaks`).

## Phase 54 — Body stats and goals [E]
**Depends:** 52. **In scope:** `/progress/body` (weight, body fat %, measurements, BMI, trend charts), `/goals` (weight/body-fat/lift/attendance/event, deadline, milestones, progress, achievement moment); math in `src/shared/goals.ts` + tests.
**Verify:** goal progress math tests.

## Phase 55 — Protein, water, device-only photos [E]
**Depends:** 52. **In scope:** `/intake` (protein target from weight x factor, quick-add +10/+25/+50 g, undo; water by glass/250 ml; rings; 7/30-day charts) via generic typed `intake` log; `/progress/photos` (IndexedDB only, side-by-side compare, UI warns they never leave the device and are not in server sync); features `intake`, `progress_photos`.
**Verify:** target maths, IST roll-over tests, photos never enter the outbox.

---
## Phase 56 — Barcode scanner + nutrition card [E]
**Depends:** 55. **In scope:** `/intake/scan`: camera scan (native `BarcodeDetector` when present, else the `barcode-detector` WASM ponyfill, lazy chunk) + manual barcode entry; formats EAN-13/8, UPC-A/E, Code-128; lookup against Open Food Facts (public API, no key) **only when the user taps Scan/Look up** (never in the background); result card with name, brand, serving, calories, protein, carbs, fat, sugar, salt per 100 g and per serving, with the "Data from Open Food Facts (ODbL)" credit; offline = clear message, no fake data; cache last 50 looked-up products on the device; camera permission handling (denied, unsupported, iOS standalone); feature `barcode_scan` (default on; **a gym can lock it off**).
**Out:** food log, photo recognition (the old VIT/AI idea is dropped), calorie goals, saved meals.
**Verify:** barcode parsing tests, manual-entry normalisation, lookup mocked (found, not found, offline, malformed JSON), cache eviction, CSP allows only `https://world.openfoodfacts.org` for this call, no request fires without a tap. Standing gap: real camera on real phones.

## Phase 57 — Scan result -> protein counter [E]
**Depends:** 56. **In scope:** one button on the nutrition card: "Add protein to today" (serving selector 0.5/1/2 or grams) writing a generic typed `intake` entry (protein only); undo; no other nutrient is stored; the card itself is never logged.
**Verify:** maths for per-100 g vs serving; entry is protein-only; undo; protein ring updates.

## MILESTONE 6 — Body Holo Lab and recaps (58-61)
*Exit: a 3D atlas showing what each muscle does in everyday life.*

## Phase 58 — Atlas content spec [D]
**DOCS ONLY. Read:** `HA`, `PROTO/holo_body_3d.html` (selectively), `DS/detailed_muscles/*`. **In scope:** content schema `atlas.json` `{ muscleId, name, group, inDailyLife[], whenWeak[], quickFacts[], seeAlso[] }`; muscle list = the meshes in the 3D model (list them) mapped to taxonomy ids; the 5 muscles that are FITTED approximations in the 3D model, not BodyParts3D data (lats, rectus abdominis, internal oblique, transversus abdominis, multifidus; the file lists them in `FITGRP`, their meshes are in `META2`), with the "approximate shape" label they carry; tone rules (plain English, educational, no medical claims, no exercises here by default); length limits; `youtube`-free; update `HA`.
**Verify:** every 3D mesh name and every taxonomy id has an owner row.

## Phase 59 — Atlas content authoring [E]
**Depends:** 58. **In scope:** write `src/atlas/atlas.json` for every muscle in scope (from standard anatomy knowledge; mark `reviewed: false`), validator script + tests (schema, length limits, no banned phrases like "cure", "treat", "diagnose").
**Verify:** validator passes; counts printed. STANDING GAP: owner/physio review of wording.

## Phase 60 — Atlas 3D page [E]
**Depends:** 5, 59. **In scope:** vendor `three@0.147.0` + `OrbitControls` (no CDN), the model asset from the prototype (about 3.5 MB file; measure the extracted asset) stored as a file (not base64 in JS), `/atlas` page lazy-loaded; gold-ified hologram shader per `DT`; tap/select muscle, list + search, front/back/side views, daily-life panel, WebGL fallback to the 2D figure, low-power mode (no auto-rotate, pixel ratio 1), reduced-motion respect, model cached on first open only (not at install), male only note, "approximate shape, not anatomical data" notice for the 5 fitted muscles (they ARE in the 3D model now), credits link.
**Version:** none. **Verify:** fallback logic tests, lazy-load test (not in the main chunk), bundle budget check; STANDING GAP: real-device 3D performance.

---
## Phase 61 — Recap cards: year-in-review, muscle of the week, routine image [E]
**Depends:** 60, 39. **In scope:** swipeable **year-in-review** (and any date range) cards from history (total sessions, sets, volume, heaviest lift, most-trained and least-trained muscle, longest streak, favourite exercise, biggest PR), **muscle of the week** (deterministic by ISO week from the atlas content, one daily-life fact), **routine as an image**: draws the routine to a 1080x1350 canvas (gold on dark, day lists, no photos or personal data), saved/shared via the share sheet or download, generated on the phone only; features `year_review`, `muscle_of_week`, `routine_image`.
**Verify:** card maths tests on fixtures, week-seed determinism test, image is generated with no network, canvas output size and text-overflow tests (long names wrap, nothing bleeds).

## MILESTONE 7 — Settings, About, Credits (62-64)
## Phase 62 — Settings I: groups and sub-pages [E]
**Depends:** 4. **Read:** `SM`. **In scope:** `/settings` = a list of groups only; sub-pages: Account, Training (units, rest timer, overload mode default, intensity), Workout flow (flexible options, suggestions on/off, warm-up suggestions), Body and goals, Appearance (theme, motion, haptics, density), Simple/Advanced; each row shows "Set by your gym" when locked (policy hook, inert until Phase 66); prefs repo + `usePref`.
**Verify:** every sub-page registered; pref persistence tests; overflow audit.

## Phase 63 — Settings II: data, privacy, About, Credits [E]
**Depends:** 62. **In scope:** sub-pages Data and backup (export/import file, wipe with confirm), Privacy (what is stored, photos stay on device), Reminders (local workout reminders), Gym connection (shows Standalone + disabled "Add a gym" until Phase 66), **About** and **Credits** pages driven by `src/content/about.json` and `credits.json` (owner fills later; **pre-filled required licences**: BodyParts3D CC BY 4.0, human-atlas MIT, MuscleMap MIT, three.js MIT, hologram shader idea MIT, Phosphor MIT, fonts) with a visible "owner to fill" placeholder state that never looks broken.
**Verify:** content schema tests; credits cannot render empty; licence list matches `reference/prototypes` headers.

## Phase 64 — GATE: standalone release 0.1.0 [G]
**In scope:** run checks once; **overflow audit** (Playwright from the sandbox's pre-installed copy) over all registered routes at 320/360/390/414/430 px; bundle/first-load budget report (`UI`); offline scenario test (log a session offline, reload, history intact); write `docs/OWNER_CHECKLIST_0.1.0.md` (install gate iOS/Android, offline workout, tap-a-muscle, routine builder with 3/5/6 days, skip with swap, heatmap, atlas on a mid-range phone, photos, backup/restore, settings sub-pages); bump 0.1.0; changed-files zip.
**Version:** 0.1.0. **Verify:** audit output + budgets pasted into `PHASE_STATUS.md`; checklist exists.

---
## MILESTONE 8 — Connect to a gym (65-70)
*Needs the Admin zip's Phases 9-18 built and deployed by the owner. Everything here is additive: standalone keeps working with no gym.*

## Phase 65 — Connection UX + policy consumption spec [D]
**DOCS ONLY. Read:** `CT/gym-config.md`, `CT/policy.md`, `CT/connected-api.md`, `GC`. **In scope:** screens (add gym by QR/paste/link, confirm host, login, first-run "upload my history?", disconnect), error words, offline behaviour, what each feature does when locked, merging gym programs as a routine source, how library overrides apply, upload-history rules; update `GC`.
**Verify:** every `CT/policy.md` field has a UI effect listed.

## Phase 66 — Policy engine + gym config [E]
**Depends:** 65. **In scope:** `src/shared/policy.ts` (zod schema, `resolveFeature`, `applyLibraryOverrides`) + `src/shared/gymConfig.ts` (`SFCFG1` parse/validate, host allow-list) + fixtures `policy_*`, `gymconfig_*` (same names the Admin zip will use); wire into `useFeature`, search, suggestions, machine badges; "Add a gym" flow up to the confirm screen (no network yet); QR scan reuses `jsqr`.
**Verify:** fixtures pass (locks, defaults, hidden slugs, youtube overrides, maintenance); bad configs rejected.

## Phase 67 — Gym link: clients, login, sync [E]
**Depends:** 6, 66, Admin 9-18 deployed. **In scope:** `src/data/gym/*` (lazy `@supabase/supabase-js`, client per shard, session persistence, `lookup-login`, `change-password` forced flow, offline session restore), sync engine (outbox push idempotent by `client_id`, delta pull, per `docs/SYNC_SPEC.md`), sync chip, Pending screen.
**Verify:** engine tests with a fake remote (offline queue, replay idempotent, backoff); STANDING GAP: real login/sync against the owner's Supabase.

## Phase 68 — Gym data: membership, QR, attendance, inbox, requests [E]
**Depends:** 67. **In scope:** `/gym` area (features `membership`, `attendance_qr`, `inbox`, `requests`): membership card + days left, offline member QR (`SF1:<code>:<crc>`), attendance calendar/streak, announcements + inbox, requests (freeze, locker, complaint, equipment, forgot password).
**Verify:** days-left/expiry tests, QR encode/crc tests, request state tests.

## Phase 69 — Gym programs, overrides, proposals, history upload [E]
**Depends:** 67. **In scope:** gym programs appear as a routine source (follow / copy to mine / ignore), library overrides applied live, machine status badges, "propose to gym" on a custom exercise, one-time upload of standalone history (resumable, idempotent).
**Verify:** merge tests (gym program -> routine), upload resume test.

## Phase 70 — GATE: connected release 0.2.0 [G]
**In scope:** checks once; overflow audit again; write `docs/OWNER_CHECKLIST_0.2.0.md` (connect by QR, forced password change, offline then sync, locked feature shows "Set by your gym", hide an exercise from admin and see it vanish, disconnect returns standalone with data kept); bump 0.2.0.
**Version:** 0.2.0. **Verify:** checklist exists; standing gaps listed.

---
## MILESTONE 9 — Release and fixes (71-72)
## Phase 71 — GATE: 1.0.0 [G]
**Depends:** owner returns the filled checklists. **In scope:** close "must" issues, docs sweep, Vercel-switch re-verified, `contract/CHECKSUMS.txt` compared with the Admin zip's, bump 1.0.0. **Version:** 1.0.0.

## Phase 72 — Fix pack (reserved, repeatable) [E]
One session of fixes from the owner's device reports (no keys/passwords). Only listed fixes; one patch bump; log in `PHASE_STATUS.md`. Further packs 52-b, 52-c.

---
## MILESTONE 10 — Never lose a workout: restore, chunk backup, free accounts (73-81)
> **Plan first:** `docs/RECOVERY_PLAN.md` (decisions, binding safety rules, every edge case in order, owner questions). The server side is built in the Admin zip, Phases 49-55; the order of work across both zips is the table in section 15 of that file. **Only Phase 73 needs no contract change.** `contract/` 1.1.0 comes from Admin Phase 49 and must be copied into this zip (Phase 74) before Phase 75. All of it is unproven until it runs on a real Supabase (the same gap as Phases 67-69: advise the owner to run `docs/OWNER_CHECKLIST_0.2.0.md` first).

## Phase 73 — Restore safety net (Tier 0) [E]
**Depends:** 6, 67, 71. **Read:** `docs/RECOVERY_PLAN.md` sections 4.5, 6. **In scope:** pure `src/shared/emptyCheck.ts` (local empty, rows below the shrink threshold of base, owner mismatch -> `ok | restore_offer | block_push | different_owner`); an owner stamp (member id or free id) in `meta`; reset of the pull cursors when local rows are empty; a Restore screen for a connected member that refills from the EXISTING delta pull (no new tables, no contract change); `scripts/measure-chunks.mjs` reporting raw vs gzip vs compact-packed size of `exportAll` on the seeded 1,000-session fixture (replaces the guesses in `RECOVERY_PLAN.md` 4.6; write the numbers into that file and `PHASE_STATUS.md`).
**Verify:** fixtures `restore_*` (empty phone + server data; rows gone but cursor kept; shrunk by more than the threshold; different member; merge-not-overwrite); measurement printed. STANDING GAP: real Supabase, real wipe.

## Phase 74 — Receive contract 1.1.0 + recovery UX spec [D]
**Depends:** Admin 49 done and its `contract/` copied into this zip. **In scope (docs only):** verify `contract/CHECKSUMS.txt` against the Admin zip; extend `docs/SYNC_SPEC.md` (chunks, manifest, triggers, three-way diff, modes) and `docs/GYM_CONNECTION.md` (new screens: Back up my data, consent, show-once password, Already have an account, Restore progress, Forgot password, Switch to free backup; every string with a `t()` key name; error table for the new `SFE7xx` codes); `API_CONTRACTS.md` extended first; register the new feature keys the contract added. **Verify:** none (docs phase); a list of screens and strings the later phases must match.

## Phase 75 — Chunk engine (pure) [E]
**Depends:** 74. **Read:** contract `engines.md` chunk section + `fixtures/chunks_*`. **In scope:** `src/shared/chunks.ts` (chunk keys by IST month, grouping, compact encoding, gzip with raw fallback, `sha256`, schema check and migrate, merge by `client_id` with the final-state rule, `planSync(local, base, server)` returning push / pull / merge / restore / block per chunk, rules S1-S7); `src/data/local` helpers to build and apply a chunk in one transaction. No network.
**Verify:** the contract fixtures pass; matrix cases (every row of the diff table); never-push-empty; tombstones; tie on `updated_at`; newer schema refused; HTML or truncated gzip rejected; 1,000-session speed test.

## Phase 76 — Backup runtime [E]
> **Phase 76 DONE (2026-11-21).** 76-b2 finished it (resumable restore, chip, Data status line, boot wiring). Earlier note: **SPLIT 76-a / 76-b1 / 76-b2 (2026-11-21, owner request).** 76-b1 DONE (real adapter, trigger scheduler, repo change listener). 76-a DONE: pure planner, `BackupRemote` interface, meta helpers, push executor + fault tests (see `PHASE_STATUS.md` Log "Phase 76 PARTIAL"). 76-b TODO: real adapter, trigger wiring, resumable restore, chip + Settings line, remaining tests. Still ONE phase number (76); do not start 77.
**Depends:** 75, Admin 50 (SQL applied) for the real remote. **In scope:** dirty flags in `meta`; trigger on session finished/edited/deleted (10-30 s delay) and on `small` edits; check on open, foreground, `online`, after a row sync; a daily full check; executor (chunk first, manifest last, compare-and-swap, keep 2 revisions, ambiguous-failure re-read); retry/back-off reuse; a RESUMABLE restore that blocks pushes until done; sync chip states; Settings -> Data "Last backed up" (amber past about 7 days online); remote adapter added under `src/data/gym/` only.
**Verify:** engine tests with a fake remote and fault injection (drop, timeout-after-save, duplicate response, 200 with HTML, 401 midway, kill and resume during restore, two devices). STANDING GAP: real network, real Storage.

## Phase 77 — New-device auto restore (gym member) [E]
**Depends:** 73, 76. **In scope:** after sign-in and the forced password change, local empty + a manifest -> automatic restore with progress "n of m" (newest month first), then the delta pull; owner stamp mismatch -> export-or-fresh choice; merge-not-overwrite when local has data; expired/frozen policy [A-R4]; closed or moved shard message; Wi-Fi line above 500 rows; install-gate line "your data returns after you sign in"; "update the app" for a newer schema.
**Verify:** flow tests on a fake remote (all edge cases of `RECOVERY_PLAN.md` section 6); STANDING GAP: real new phone, iOS Safari.

## Phase 78 — Free account + backup [E]
**Depends:** 76, Admin 51 deployed for the real call. **In scope:** modes (`standalone`, `free_backup`, `connected`) stored locally; generate `free_id`, username, 16-character password on the phone; consent screen; show-once password with copy / share / save-as-image and the "I saved it" tick; sign-in on reinstall ("Already have an account?"); `free-signup` client; backup to the free shard through the Phase 76 runtime; "Delete my backup"; signups-closed and quota messages; nothing is sent before the opt-in (standalone stays complete).
**Verify:** state and flow tests (collision regenerates, signup closed, reinstall sign-in, delete); STANDING GAP: real free shard.

## Phase 79 — Recovery questions + forgot password (member side) [E]
**Depends:** 78, Admin 52. **In scope:** required recovery-questions step at opt-in (short fixed list, no government ids or phone numbers); Forgot password screen (free id or username + answers) -> ticket code and status; on a still-signed-in device, the "A reset was requested, cancel?" prompt during cooling-off; redeem screen that generates the new password on the phone and shows it once; stale or used ticket messages; linked-to-gym accounts told to see the desk.
**Verify:** state tests (one open ticket, expiry, cancel, single-use redeem, attempt-limit message); STANDING GAP: real functions.

## Phase 80 — Free to gym transition [E]
**Depends:** 77, 78. **In scope:** the ordered switch (connect, sign in, password change, first manifest write, then `mode = connected`; any failure leaves the old mode); Phase 69 history prompt reused with the plain "not uploaded = not restorable from the gym" line; delete the free account after the first successful gym backup; "Is this your data?" on a shared phone; leaving a gym offers "Switch to free backup" with fresh consent; identity shown as the member code with the old free id kept in Settings; restore-from-free-first on a new phone that has both.
**Verify:** transition tests on a fake remote (failure at each step, two copies, shared phone, phone dies mid-transition); STANDING GAP: real gym + real free shard.

## Phase 81 — GATE: recovery release 1.1.0 [G]
**Depends:** 73-80, Admin 55. **In scope:** checks once; overflow audit of the new routes; guard test; compare `contract/CHECKSUMS.txt` with the Admin zip; write `docs/OWNER_CHECKLIST_1.1.0.md` (wipe a phone and restore; finish a session offline then sync; kill the app mid-restore; free signup; reinstall and sign in; forgot password with admin approval; free to gym; two phones); bump 1.1.0. **Version:** 1.1.0. **Verify:** checklist exists; standing gaps listed honestly.

---
## MILESTONE 11 — Native feel and a calmer UI (82-88)
**Full plan, design spec, onboarding flow and every decision: `docs/UX_REDESIGN_PLAN.md` (identical copy in the Admin zip, whose Phases 56-59 are the admin side). Read it before any of these phases.** Docs only so far, nothing started (2026-11-22).
**Versions:** 1.2.0 at Phase 88. **Cross-zip:** none of 82-88 needs the Admin zip; `contract/` stays untouched unless Phase 85 proves the gym must see height or date of birth (then stop and say so).

## Phase 82 — Safe first pack [E]
**Goal:** pinch-zoom off, Share visible for everyone, body figure follows the profile. **Depends:** 81. **In scope:** viewport `maximum-scale=1, user-scalable=no`; `touch-action: pan-x pan-y` and `overscroll-behavior: none` on html/body; iOS `gesturestart` block; inputs 16px+; `relayConfig()` falls back to the free-backup core functions URL and anon key; visible Share on routine cards and routine page, Receive/Scan on Train and Today; `useFigureSex()` hook used by Heatmap, Marks, Recovery, Muscle lab and every BodyPicker; the in-page Male/Female control becomes a "Switch figure" link. **Out of scope:** new relay, Edge Function or SQL changes. **Key files:** `index.html`, `src/ui/styles/base.css`, `src/main.tsx`, `src/data/relay/client.ts`, `src/pages/routines/*`, `src/pages/heatmap/HeatmapPage.tsx`, `src/pages/body/MarksPage.tsx`, `src/ui/body/BodyPicker.tsx`. **Version:** none. **Verify:** hook and fallback tests; viewport guard test; STANDING GAP: two real phones for share (the `share_*` functions were never called), iPhone for zoom.

## Phase 83 — Button and control kit [E]
**Depends:** 82. **In scope:** `docs/UX_REDESIGN_PLAN.md` section 2: four button kinds, one card style, `Row`/`RowGroup`/`ChoiceRow`/`Switch`/`NumberRow`, and the shared `Collapsible` section (aria-expanded, remembered per page, Collapse all link); remove the visible ghost style and convert its 67 call sites and the plain-link rows; guard test. **Out of scope:** screen layouts (86-87). **Verify:** component tests, guard test that no naked-text button remains.

## Phase 84 — Calendar picker [E]
**Depends:** 83. **In scope:** shared picker (section 2), pure helpers in `src/shared/`, replace the 6 native date inputs (AI review range, schedule edit, recap, heatmap) and the birth-year text; guard test against `type="date"`. **Verify:** unit tests (month lengths, leap years, min/max, Mon-first grid); one 360 px check.

## Phase 85 — Onboarding [E]
**Depends:** 83, 84. **In scope:** section 3: `/welcome` flow (name, date of birth, sex + figure preview, height, weight, units, level, backup choice with the plain risk text, optional gym QR), skippable steps, resumable, runs once, re-runnable from Settings; new profile fields saved locally and in backup/restore. **Out of scope:** changing `contract/` (stop and say so if needed). **Verify:** state tests for each step, skip, resume, gym-member shortcuts, backup round-trip of the new fields; STANDING GAP: real free signup on a phone.

## Phase 86 — Declutter I: Today, Train, Routines, Routine week and day, Quick workout, Session, Session summary, History [E]
**Depends:** 83. **In scope:** section 2 screen targets; `Collapsible` sections for everything below the first block (live workout: current exercise and set logger stay open, notes/history/setup closed); before/after screenshots at 390x844 in `review/ux/`. **Verify:** screenshots, overflow audit at 360 px.

## Phase 87 — Declutter II: Library, Exercise page, Machine pages, Muscle page, Me, Settings, Body, Heatmap, Progress, Records, Goals, Gym, Backup and every remaining long page [E]
**Depends:** 83, 86. **In scope:** `Collapsible` sections on the Exercise page and Machine pages (index, page, Lab) first, then every page that scrolls past one screen; guard test: no page renders more than 3 always-open top-level sections; fewer settings pages, dropdown rows for 4+ options, one primary action per screen; before/after screenshots. **Verify:** same as 86.

## Phase 88 — GATE: release 1.2.0 [G]
**Depends:** 82-87. **In scope:** overflow audit, a11y labels, guard tests (viewport lock, no native date, no ghost, figure from profile, collapsible sections), write `docs/OWNER_CHECKLIST_1.2.0.md`, bump 1.2.0. **Version:** 1.2.0.

## Phase 89 — Android install button and About page [E]
**Depends:** 88. **In scope:** the install screen shows one primary "Install app" button for every Android state (direct browser install dialog when the browser offered it; otherwise a toast that names the menu steps); About page restructured: app name and release, "Made by" with the maker's name in bold and email link, the story, links; `author` added to `about.json` schema (optional). **Out:** iOS flow, new install states, contract/, any other page. **Verify:** typecheck once; `tests/pages/about89.test.ts`, `tests/pages/settings63.test.ts`.

---
## MILESTONE 12 — Premium UI: Premium by default, Classic kept, switch anywhere (96-111)
**Full plan, verdict tables, the Style System and risks: `docs/UI_PREMIUM_PLAN.md`. Read it before any phase of this milestone. Classic (the 1.2.0 look and behaviour) must NEVER be removed.** Planned 2026-11-26, docs only, nothing started. Member app only: the Admin app and `contract/` are untouched; no Edge Function redeploy, no SQL.
**Versions:** 1.3.0 at Phase 111 (stays 1.2.0 until then). **Rules for every phase:** add the premium version beside the classic one behind its `ux.*` switch (never replace); classic CSS is frozen, premium CSS goes in `src/ui/styles/premium/*.css` scoped under `:root[data-ux-<key]='premium'`, tokens only; structural differences read `useUx('<key>')`, the classic path stays in place; `ux.motion` loses to the Motion setting and `prefers-reduced-motion`; screenshots of touched screens in BOTH styles at 390x844 and 360x800, saved OUTSIDE the project folder. **Standing gaps recorded by EVERY phase (never claimed):** real phone, iPhone Safari, vibration, frosted-blur cost on low-end Android, how wheels feel under a thumb. Order may change only if a dependency forces it (log why). Phase 110 is BLOCKED until Phase 109 is done.

## Phase 96 — Style system + Depth foundation [E]
**Goal:** the switches, the default, the early apply and the depth tokens exist, so every later phase only adds a premium variant. **Depends:** 95.
**Key files:** `src/app/appearance.ts`, `index.html`, `src/pages/settings/SettingsGroupPage.tsx` (Appearance group), `src/ui/styles/tokens.css`, `src/ui/styles/premium/` (new), `tests/guard/`.
**Do:** (1) prefs row `appearance:ux` = master (`premium|classic|custom`) + the nine switches `ux.surfaces`, `ux.icons`, `ux.tabbar`, `ux.headers`, `ux.controls`, `ux.wheels`, `ux.sheets`, `ux.motion`, `ux.layout`; default Premium for everyone including existing installs; device-only (not in the cloud backup), included in the backup FILE. (2) `useUx('<key>')` hook + `data-ux-<key>="premium|classic"` root attributes from `applyAppearance`, and a tiny inline script in `index.html` that applies them before first paint (record the storage source as an [A], see the plan section 3.3). (3) Settings -> Appearance -> "Interface style": master 3-way segmented control (Premium / Classic / Custom, Custom shown automatically on a mix) and a bordered group of nine switches each with a one-line plain description; changes apply instantly; strings via `t()`. (4) Depth tokens in `tokens.css` only (shadow levels 1-3, 1px top highlight, hero wash 18%, tile tint) and an empty `premium/index.css` imported once. (5) Scrollbar audit: page, sheets, drawers, horizontal rows and swipe strips (for example `.sf-rcp__track` hides its bar); list what differs from `base.css`, fix only by adding premium-scoped or shared token-based rules, never by editing a classic rule. (6) Write the full Depth rule into `docs/design/UI_RULES.md` and `DESIGN_TOKENS.md` (replacing the one-line pointer). (7) Guard tests: no hex outside tokens / no `text-overflow` / `line-clamp` / no hue 250-350 in `premium/*.css`; classic-integrity list (selectors, classes, component paths; later phases append); every `ux.*` key has a Settings row and a default.
**Verify:** typecheck once; named tests only: the new guard test, `tests/guard.test.ts`, a prefs/appearance unit test (default Premium, master vs switches, Custom detection), the Settings appearance page test. Screenshots of Settings -> Appearance in both styles.
**Standing gaps to record:** the five M12 gaps; scrollbars were audited by code and CSS only, not on a phone; the early-apply flash is not proven on a real phone.
**Owner check:** open Settings -> Appearance; flip Premium / Classic and see the master row react; mix two switches and see Custom; reopen the app and see no wrong-style flash.

## Phase 97 — Surfaces and grouped lists [E]
**Goal:** depth: 3 elevations, inset-grouped lists, the gold hero card (A1, A2). **Depends:** 96.
**Key files:** `src/ui/components/Card.tsx`, `src/ui/components/Rows.tsx`, `src/ui/styles/premium/surfaces.css` (new), `src/ui/styles/tokens.css`, `tests/guard/`.
**Do:** under `ux.surfaces` only: elevation 1/2/3 card styles (soft layered shadow + 1px top highlight); an inset-grouped `RowGroup` variant (one container, hairline dividers, no box per row, kills box-in-a-box); a `HeroCard` component (faint gold radial wash + thin gold gradient border, ONE per screen, gold-only); classic card and row code left as is. Append the touched classic selectors to the classic-integrity list.
**Verify:** component tests for `RowGroup` and `HeroCard` in both states; guard tests from Phase 96 stay green; screenshots in both styles.
**Standing gaps to record:** the five M12 gaps; shadow look on an OLED phone not judged.
**Owner check:** compare one list page in Premium and Classic; check the gold card is subtle, not loud.

## Phase 98 — Icons [E]
**Goal:** about 80 correct Phosphor icons in tinted tiles (A3). **Depends:** 96.
**Key files:** `src/ui/icons/generated.ts`, `src/ui/components/Icon.tsx`, `src/ui/icons/premiumMap.ts` (new), `src/ui/styles/premium/icons.css` (new), the Me and Settings row definitions, `tests/`.
**Do:** grow `generated.ts` from 21 to about 80 inlined Phosphor icons (regular + fill, no emoji, no icon font, no CDN); a premium mapping table beside the UNTOUCHED classic mapping that fixes the wrong icons: History, Goals, Reminders (checkmark), Progress (dumbbell), Personal records (plus-square), Year in review (generic image), Settings (info), Food and water (plus), Muscle badges and Gym (same user-circle), Simple/Advanced (search); 32px tinted rounded tiles on Me/Settings (tile tint token); the full icon grid as an owner-visible page or screenshot. `ux.icons` OFF = the current 21-icon set and mapping.
**Verify:** test that every mapped name exists, that classic mapping is byte-for-byte the old one, and that the premium table has no duplicate meaning for two different pages; screenshots of Me and Settings in both styles.
**Standing gaps to record:** the five M12 gaps; bundle size growth not measured by a build (no build here); icon meaning judged by the owner, not tested.
**Owner check:** look at the icon grid and Me/Settings; say any icon that still feels wrong.

## Phase 99 — Tab bar and headers [E]
**Goal:** frosted tab bar and large-title headers (A4, A5). **Depends:** 96, 97.
**Key files:** `src/app/Shell.tsx` (tab bar), `src/ui/components/SubPageHeader.tsx`, `src/ui/styles/shell.css` (read only), `src/ui/styles/premium/shell.css` (new), `src/ui/styles/premium/headers.css` (new), `tests/`.
**Do:** `ux.tabbar`: frosted bar (`backdrop-filter` with a solid fallback via `@supports`), sliding gold indicator, filled icon when active, spring on tap; classic solid bar with hairline kept. `ux.headers`: large title that collapses to a small frosted bar on scroll, plus a back-button variant for sub-pages; classic fixed 28px title kept. Safe-area insets honoured; no layout shift on collapse.
**Verify:** component tests for both states; a test that the fallback rule exists; screenshots at top of page and scrolled, both styles, 390x844 and 360x800.
**Standing gaps to record:** the five M12 gaps (the blur cost one is the main one here); scroll collapse smoothness not felt on a phone.
**Owner check:** scroll a long page; watch the title collapse; tap tabs; if it feels slow on your phone, turn Tab bar and Headers off in Settings and tell me.

## Phase 100 — Controls kit [E]
**Goal:** the app's controls feel native (B1, B2, B4, B6, B7). **Depends:** 96, 97.
**Key files:** `src/ui/components/Choice.tsx`, `Chip.tsx`, `Form.tsx`, `Button.tsx`, `Rows.tsx`, `src/ui/styles/premium/controls.css` (new).
**Do:** under `ux.controls`: segmented with a sliding gold thumb (4+ options becomes a value row that opens a sheet list); switch with gold on state and a spring thumb; ONE chip shape (selected = gold outline + wash, no OS checkbox glyph); floating-label inputs with a gold focus ring (16px+ text kept for iOS); search with Cancel; button kinds primary/secondary/danger/icon each in default, pressed, disabled, loading; an action menu = one primary + a "..." popover (Add to go-tos, Never show, Got it do not show again). Classic components stay as is.
**Verify:** component tests for each control in both states, including keyboard and aria; guard test still green; a states page or screenshots of the four button kinds in all four states.
**Standing gaps to record:** the five M12 gaps; focus ring and floating label with a real soft keyboard not checked.
**Owner check:** try a segmented row, a switch, a chip, a text field, search and the "..." menu in both styles.

## Phase 101 — Wheel picker [E]
**Goal:** one reusable wheel (B3). **Depends:** 96, 100.
**Key files:** `src/ui/components/WheelPicker.tsx` (new), `src/shared/wheel.ts` (new, pure: value lists, step rules, snapping), `src/ui/components/Rows.tsx` (`NumberRow`), `src/ui/styles/premium/wheel.css` (new), `src/data/repos/` (read weight steps only), `tests/`.
**Do:** a wheel with scroll-snap, a tick feel, selected value in gold between two thin gold lines; used for weight, reps, height and rest seconds; value lists come from existing rules (weight steps and units: never invented, see "Awaiting from owner"; stop and say if a step table is missing); every number field that opens a wheel gets a small "Use steppers instead" link (`ux.wheels`); steppers and sheet rows stay as Classic. The calendar sheet is NOT touched.
**Verify:** pure tests for value lists, kg/lb, snapping and clamping; component test for keyboard and aria (spinbutton role) access; guard test.
**Standing gaps to record:** the five M12 gaps (wheels under a thumb is the main one); haptic tick on Android not tried.
**Owner check:** open a height row and a rest-time row; scroll with your thumb; say if it is too fast, too slow, or mis-taps.

## Phase 102 — Sheets [E]
**Goal:** sheets that feel native (B5 minus the calendar). **Depends:** 96, 100.
**Key files:** `src/ui/components/Overlay.tsx`, `src/ui/components/motion.ts`, `src/ui/styles/premium/sheets.css` (new), `tests/`.
**Do:** under `ux.sheets`: fading scrim, spring up, grab handle, finger-follow drag with velocity, rubber-band at the top, medium and large detents, keyboard-aware bottom padding (`dvh`, visual viewport). **The calendar sheet (`DatePicker.tsx`) keeps its Month/Year dropdowns above the day grid, Clear and Done: its structure is not touched; it only gets the shared scrim and handle.** Reduced motion: instant sheets.
**Verify:** component tests for open/close, drag-to-dismiss threshold, detent choice and reduced motion; a test that `DatePicker` still renders the two dropdowns, Clear and Done.
**Standing gaps to record:** the five M12 gaps; finger-follow and velocity feel, soft-keyboard behaviour on iPhone Safari, rubber-band on real touch.
**Owner check:** open three different sheets and drag them; open the date picker and confirm it looks the same as before.

## Phase 103 — Motion I: navigation [E]
**Goal:** pages move with direction (C1 part, swipe-back, shared element). **Depends:** 96, 99.
**Key files:** `src/app/` (router/shell transition), `src/ui/components/motion.ts`, `src/ui/styles/premium/motion.css` (new), `src/pages/library/`, `src/pages/exercise/`, `tests/`.
**Do:** under `ux.motion`: directional push/pop between pages (View Transitions API with a plain CSS fallback, no flash when unsupported); swipe-from-left-edge back that follows the finger and cancels on a short pull; shared-element transition from a library row to the exercise page (photo or figure); classic 8px fade-up kept. The Motion (Full/Reduced) setting and `prefers-reduced-motion` always win. Browser back stays the source of truth.
**Verify:** tests for the direction rule (push vs pop), the fallback path and reduced motion; guard test.
**Standing gaps to record:** the five M12 gaps; swipe-back versus the iOS edge-swipe and Android gesture back not tried on a phone; View Transitions support differs by browser.
**Owner check:** open an exercise from the library and go back with the swipe and with the button; try with Motion set to Reduced.

## Phase 104 — Motion II: feedback [E]
**Goal:** the app answers every action (C2-C7). **Depends:** 96, 103.
**Key files:** `src/ui/components/motion.ts`, `src/ui/components/Pressable.tsx`, `src/ui/charts/`, `src/ui/styles/premium/motion.css`, `src/ui/components/Feedback.tsx`, `tests/`.
**Do:** under `ux.motion`: audit and apply count-up (stat tiles, XP, volume) and draw-in (rings, lines), once per view, never looping; set-complete check; a restrained gold PR moment (no confetti); gold skeleton shimmer for anything over 150 ms; pull-to-refresh on data pages with the sync pill; press feedback rules (scale 0.97 + background shift; Android 8 ms vibration through the existing haptics switch; iPhone visual only).
**Verify:** tests for count-up/draw-in off under reduced motion, one-time rule, pull threshold; guard test still green.
**Standing gaps to record:** the five M12 gaps; pull-to-refresh against the browser's own pull on iPhone Safari; 8 ms vibration not felt.
**Owner check:** finish a set, open Progress, pull down on a data page, hit a PR (or the preview of it); say if anything is too much.

## Phase 105 — Screens I: Me and Settings, Library, Train [E]
**Goal:** grouped lists with tiles, the library list, a Train tab that is no longer blank (D6, D7, D8). **Depends:** 97, 98, 100, 104.
**Key files:** `src/pages/MePage.tsx`, `src/pages/settings/SettingsHub.tsx` and `SettingsGroupPage.tsx`, `src/pages/library/`, `src/pages/session/TrainPage.tsx`, `src/ui/styles/premium/screens.css` (new), `tests/pages/`.
**Do:** under `ux.layout` (+ `ux.surfaces`, `ux.icons`, `ux.controls`): Me and Settings as inset-grouped lists with icon tiles and the new controls instead of 4-way segmented rows; Library as an inset-grouped list with filter chips, search with Cancel and machine photo thumbs (4:3 frame, gold-outline placeholder); Train = next workout, routines, history preview and other ways to train. Each page gets a "View" entry in its "..." menu or header with the switches relevant to it (Layout, Look). Existing `Collapsible` bars keep working.
**Verify:** page tests in both styles for the three pages (rows present, View sheet flips the layout); the existing page tests stay green; screenshots in both styles.
**Standing gaps to record:** the five M12 gaps; Train preview content depends on the owner's own data on a phone.
**Owner check:** walk Me, Settings, Library and Train in Premium, then use each page's View sheet to go back to Classic.

## Phase 106 — Screens II: Body, Exercise page, Progress [E]
**Goal:** figure-first Body, a cleaner Exercise page, a better Progress (D2, D4, D5). **Depends:** 97, 100, 102, 104.
**Key files:** `src/pages/body/`, `src/pages/exercise/`, `src/pages/progress/`, `src/ui/body/figures` (the repo's real figures), `src/ui/charts/`, `src/ui/styles/premium/screens.css`.
**Do:** under `ux.layout`: **Body** figure first using the REPO's real figures (not a hand-drawn one), tap a muscle opens a half-height sheet, Front/Back toggle, links in a compact row below; "Layout: Figure first / List first" in the page's View sheet (list first = today's page). **Exercise page:** figure up top, one primary + "..." menu, unified tag chips, existing `Collapsible` bars kept, 4:3 photo frame with gold-outline placeholder. **Progress:** count-up hero numbers, a proper 2-up grid (Streak tile aligned), scrubbable line chart (touch-and-drag readout). Every list stays paired with the figure (not colour alone).
**Verify:** page tests in both styles for the three pages; the BodyPicker tests stay green; screenshots in both styles.
**Standing gaps to record:** the five M12 gaps; scrubbing on a real touchscreen; figure tap targets on small phones.
**Owner check:** tap muscles on Body, open an exercise, scrub the Progress chart; switch each page to Classic and back.

## Phase 107 — Workout logger [E] (pre-split: 107-a, 107-b)
**Goal:** logging a set is one-thumb and satisfying (D3). **Depends:** 101, 102, 104, 106.
**Key files:** `src/pages/session/`, `src/ui/components/WheelPicker.tsx`, `src/ui/components/Overlay.tsx`, `src/ui/styles/premium/logger.css` (new), `src/shared/` (read only), `tests/pages/`.
**Do (107-a):** wheels for BOTH weight and reps as the main input replacing the plus/minus steppers (steppers stay as the Classic option); sticky exercise header; "Weight and reps input: Wheels / Steppers" in the page's View sheet (`ux.wheels`); autosave per set unchanged. **Do (107-b):** swipe to delete/duplicate set rows (with undo); rest-timer docking animation; finish summary sheet; set-complete check from Phase 104 reused. Autosave, assisted-volume and timed-hold logic (Phases 92-93) are NOT changed; stop and say if they conflict.
**Verify:** page tests for logging with wheels and with steppers (same saved values), swipe actions with undo, summary sheet; existing session tests stay green.
**Standing gaps to record:** the five M12 gaps (wheels under a thumb during a real workout is the main one); sweaty-thumb swipe reliability; rest-timer behaviour with the screen off.
**Owner check:** log a full workout with wheels, then flip to Steppers and log another; compare the two summaries.

## Phase 108 — Onboarding polish + launch polish [E]
**Goal:** the first minute and the install feel premium (D9, E). **Depends:** 100, 101, 102.
**Key files:** `src/pages/welcome/WelcomePage.tsx`, `src/ui/styles/onboarding.css` (read only), `src/ui/styles/premium/onboarding.css` (new), `public/icons/`, `index.html`, the manifest block in `vite.config.ts`.
**Do:** "About you": segmented with a real selected state, Date of birth / Height / Weight rows that open sheets (the existing calendar sheet and the wheels); splash screen, app icon, theme and status-bar colour, gold text selection, 8-point grid pass on touched CSS. App icon and logo files: use what the owner supplied; if none, keep the placeholders and say so (never invent a logo).
**Verify:** onboarding state tests stay green; guard tests; screenshots in both styles.
**Standing gaps to record:** the five M12 gaps; install splash and status-bar colour on a real Android and iPhone.
**Owner check:** reinstall the app, watch the splash, walk `/welcome` in both styles.

## Phase 109 — Today decision [D]
**Goal:** the owner decides what the Today screen becomes (D1). DOCS ONLY: no code, no typecheck, no tests. **Depends:** 97, 99, 105.
**Key files:** `docs/UI_PREMIUM_PLAN.md`, `PHASES.md`, `PHASE_STATUS.md` (and a mock or screenshot of today's Today screen, if one can be made).
**Do:** show the D1 proposal (date label + small sync pill; workout hero card with ring, exercise count, Start workout primary, Swap day + Rest today secondary; 7-cell week strip with today in gold outline; "Next up" first 3 exercises with a mini body figure; Quick 2x2 grid; empty state with gold figure, one line, one primary button) next to today's 1.2.0 Today screen; ask the owner for a verdict per part (keep, change, drop); record it in the plan; fill in the exact scope of Phase 110; mark 110 unblocked.
**Verify:** the plan has a "Today verdict" section and Phase 110 lists exactly what to build.
**Standing gaps to record:** the five M12 gaps; the proposal is not approved until the owner says so.
**Owner check:** answer the verdict questions (this is the only thing blocking Phase 110).

## Phase 110 — Today [E] (DONE 2026-11-27)
**Goal:** build exactly the verdict in `docs/UI_PREMIUM_PLAN.md` section 2.3 ("Today verdict"). **Depends:** 109 (DONE), 97, 100, 104.
**Key files:** `src/pages/today/TodayPage.tsx`, `src/ui/styles/premium/screens.css` (or a new `premium/today.css` imported from `premium/index.css`), `src/ui/components/` (`HeroCard` from Phase 97, `ViewSheet`), `src/pages/routines/WeekView.tsx` (style only), `tests/pages/` or `tests/app/`.
**Do (exactly this, all under `ux.layout`; Classic Today stays byte-for-byte as is):**
1. **Top:** a small date label (IST, e.g. "Thursday, 26 Nov") and the sync pill on one line above the hero; the large title keeps working with the Phase 99 header.
2. **Hero card** (`HeroCard`): a progress ring (exercises with sets logged / exercises planned in an open session of today; full when "Workout for today completed"; hidden on rest / mobility / active kinds) [A-P109.2], "N exercises" with the existing minutes estimate, the **liquid-gold Start workout button** (spec in plan 2.3.1), then Swap day and Rest today as two smaller secondary buttons. All existing lines (label, day name, notice, hint, deload banner, done-today text) keep their strings and their conditions.
3. **Week strip:** restyle the existing `WeekView strip`: 7 equal cells, today with a gold outline, done days with a gold dot. No logic change.
4. **Next up:** NEW block for train / suggest days (not rest, mobility, active, or done-today): the first 3 exercises of today's workout, each row a small body figure of the muscle it trains (the existing mini `BodyPicker`), the name and sets x reps; a tap opens `/exercise/<slug>`; "+N more" when there are more. Reads the day already loaded; no new data layer.
5. **Quick:** 2x2 grid of icon tiles (Share, Scan, History, Quick workout), each still gated by its own feature flag (hidden tiles leave no gap).
6. **Empty state (no routine):** a gold body figure, ONE line (the existing "Make a routine, or just start" string), ONE primary button "Make a routine"; "Just start" becomes a small text link under it.
7. **View:** a "View" entry on Today (Layout / Look, `ViewSheet`) so the Classic Today can be chosen from the page itself.
8. New strings in `src/i18n/en.ts`; icons from the existing set; tokens only, no truncation, nothing wider than 360 px.
**Out:** any change to the plan engine, schedule logic, session logic or notices; streaks, calories or new stats; new routes; the Classic Today.
**Verify:** Today page tests in both styles (hero, ring on and off, Next up count and hidden cases, Quick tiles with flags off, empty state, View switch), the existing Today tests stay green; typecheck once; one 360 px browser check of Today with a plan, without a plan, and after a finished workout.
**Standing gaps to record:** the five M12 gaps; the liquid-gold look and the sheen on a real phone (brightness, battery); the ring meaning [A-P109.2] until the owner sees it.
**Owner check:** open Today in Premium and Classic, with a plan, without a plan, and after a finished workout; say if the Start button is shiny enough.

## Phase 111 — GATE: release 1.3.0 [G] (DONE 2026-11-27)
**Goal:** ship Premium as the default with Classic intact. **Depends:** 96-110 (110 may be recorded as dropped if the owner dropped Today).
**Key files:** `package.json`, `package-lock.json`, `docs/OWNER_CHECKLIST_1.3.0.md` (new), `tests/guard/`, `PHASE_STATUS.md`.
**Do:** overflow audit in BOTH styles at 320/360/390/414/430 (the Phase 70 method); tap targets (44 px); a11y labels on new controls; the guard tests; the classic-integrity check against the final list; write `docs/OWNER_CHECKLIST_1.3.0.md` (iPhone and Android: wheels under a thumb, frosted blur speed, vibration, swipe-back, install splash, switching Premium/Classic live, upgrade from 1.2.0 lands on Premium); bump version to 1.3.0 (`package.json` and the two spots in `package-lock.json`).
**Verify:** typecheck once; guard tests; the checklist exists; standing gaps listed honestly; version 1.3.0.
**Standing gaps to record:** every M12 gap still open after the owner checklist.
**Owner check:** run `docs/OWNER_CHECKLIST_1.3.0.md` on an iPhone and an Android phone.

---
## MILESTONE 13 — Trust and polish (118-132)
**Full frozen spec, findings, edge-case table and owner questions: `docs/MILESTONE_13_PLAN.md`. Read it (the sections the phase names) before any phase of this milestone.** Planned 2026-12-12, docs only, nothing started. Member app only; `contract/` is untouched (reuse the feature keys `holo_atlas`, `muscle_badges`, `overload_suggestions`, `flexible_session`; a new key would need a contract phase and a copy to the Admin zip, none is planned).
**Note on numbering:** this file stops at Phase 111 before this milestone; Phases 112-117b exist only in the `PHASE_STATUS.md` log. Nothing is renumbered.
**Versions:** 1.4.0 at Phase 132 (stays 1.3.0 until then). **Rules for every phase:** `src/shared/*` stays pure (no DOM, no clock); dark + gold tokens only, no hex outside tokens, no purple/violet/magenta/pink/cyan, no truncation; strings in `src/i18n/en.ts`; weights via `roundKg()`; days in Asia/Kolkata; stored sets and history are never migrated or changed; **Classic (the 1.2.0 look) is never removed (owner answered 2026-12-12: retire nothing)**; bug fixes and features work in both styles, **all UI and visual changes are Premium only (owner, 2026-12-12), behind the existing `ux.*` switches; Classic's look is not changed**; new routes get a page tip (Phase 117b rule); keep `data-tour` anchors alive or update the Phase 116 tour; UI phases screenshot seeded data at 360 and 390 px (outside the project folder). **Regression baseline:** three tests already fail per the Phase 114 log (`tests/app/routes.test.ts`, the Sheet test in `primitives.test.tsx`, the NumberRow test in `buttonKit.test.tsx`); do not count them against a phase, and do not fix them unless a phase touches that code. **Standing gaps recorded by EVERY phase (never claimed):** real phone, iPhone Safari, vibration, 3D speed on a low-end phone, lb mode, connected/gym mode. **Order reason:** harmful or broken behaviour first (118-121), then the design approval (122), then UI (123-125), swipes on the new layouts (126-127), badge art (128), recap (129-131, needs the load model and badges), gate (132). Order changes only if a dependency forces it (log why). **Pre-split if a session runs long:** 118, 120, 123, 128, 130 (halves named in each entry).

## Phase 118 — Assisted load direction [E] (pre-split: 118-a, 118-b)
**Goal:** assisted pull-up, chin-up and dip stop suggesting the wrong way (the owner's item 9). **Depends:** 117b.
**In:** spec 4.1. One pure module answers effective load, the direction of "harder" and the display label; every consumer uses it. `effective = max(0, bodyweight on that date - assist)`. Do not edit the contract-mirrored `overload()` rules: feed it effective load, take the number of steps it decides, apply that to assist (`newAssist = lastAssist - steps x step`; a deload means MORE assist; never below 0). Wording: "Assist 30 kg", "Try 25 kg assist x 8"; at 0 assist suggest the unassisted lift. No bodyweight logged: ask for it; progression by assist still works without it; records = least assist / highest effective load. Stored sets unchanged. **118-a:** the pure module + suggestions (`overload`), `lastTime` trend arrow, warm-up ramp, rest-timer e1RM fraction, set-logger labels. **118-b:** `pr.ts` records and toasts, exercise progress charts, goals, any remaining label. First VERIFY each suspected consumer in code (the plan section 3.5 lists them as suspicion only), then fix.
**Out:** any change to stored data; the contract rules; day-aware reference choice (Phase 121).
**Key files:** `src/shared/history.ts` (`isAssistedRef`, `liftedSets`), `src/shared/logger.ts`, `src/shared/pr.ts`, `src/pages/session/SetLogger.tsx`, new pure module (for example `src/shared/loadModel.ts`), `tests/shared/`.
**Version:** none.
**Verify:** typecheck once; named tests: 3x12 at 30 kg assist (range 8-12, step 5) now suggests LESS assist (25), and after five sessions of 3x6 suggests MORE assist (35); at 0 assist the "unassisted lift" line; no-bodyweight path; PR and chart direction; normal (non-assisted) lifts byte-identical in output.
**Standing gaps to record:** the M13 list; any suspected consumer that was checked and found fine (say which).
**Owner check:** log an assisted pull-up session, open it again next time: the suggestion should ask for less help when you did well.

## Phase 119 — Persistent timer and sticky header fix [E]
**Goal:** the rest and hold timers survive leaving the exercise, and the exercise name is never covered or see-through (item 2). **Depends:** 118 (next-set target uses the suggestion).
**In:** spec 4.3. One app-level store holding rest and hold timers as end/start TIMESTAMPS, persisted, restored after a reload. A slim bar (about 44 px) under the status bar and above the exercise name, on every page: time, progress line, next set target, +15, skip; tap = back to the exercise; -15 inside a sheet. The sticky exercise name sits directly under whatever is above it, no gap, nothing paints over it (fix the `z-index` clash: `.sf-lg__rest` 6 vs name header 5, and the 52 px empty strip at 390 px). Survives collapse, "Mark done" and page changes; a new set replaces the timer; finishing or deleting the workout clears it. Keep the existing wake lock. **Honest limit to put in the owner notes:** the time is right on return, but a PWA cannot reliably alert while the phone is locked without a push server, and iOS web apps cannot vibrate.
**Out:** push notifications; a new feature key; sound changes.
**Key files:** `src/pages/session/SetLogger.tsx`, `src/pages/session/HoldTimer.tsx`, `src/pages/session/SessionPage.tsx`, `src/app/Shell.tsx`, `src/ui/styles/premium/logger.css`, new store file, `tests/`.
**Version:** none.
**Verify:** typecheck once; named tests (store: start, restore after reload, replace, clear, hold); seeded screenshots at 360 and 390 of the bar and of the scrolled header; start rest, go to Today, come back: still running.
**Standing gaps to record:** the M13 list; locked-screen alert limit; wake lock on iOS.
**Owner check:** start a rest, switch pages, lock and unlock the phone: time is right and the bar is on every page.

## Phase 120 — Every exercise counts: badge engine [E] (pre-split: 120-a, 120-b)
**Goal:** logging a valid set always changes something visible on every muscle it trains (item 1). **Depends:** 118 (assisted ranks by effective load).
**In:** spec 4.2. **120-a:** count reps up to 30 on all ladders using the existing taper (above 12 counts a third); add bodyweight ladders (push-up variants, lunges, squats, glute bridge, rows) as app-code additions like `CORE_LADDERS`, marked `estimate`; the seated calf raise 3x15 at 60 kg (75 kg male) must rank `calves` and `soleus`. **120-b:** muscle states Ranked (tier) / Trained / Not trained, never blank for a trained muscle; cardio, mobility, holds, bands give Experience credit (sets or minutes), never a kg value; assisted pull-up, chin-up, dip rank on the parent ladder with effective load; missing sex or bodyweight shows Trained/Experience plus a prompt, not an empty page; each unranked muscle says what to log to rank it (extend `suggest`); the coverage test over all 634 exercises plus a custom one. Keep the strict rules in `calibration.ts` (repeat in 2 sessions from Gold, estimate cap Diamond, at most 3 tiers above experience). Muscles no ladder ranks (`serratus_anterior`, `tibialis_anterior`, `neck`, `cardio`, `full_body`) get Trained, not blank.
**Out:** editing `contract/` (fix in app code); badge art and page split (Phase 128).
**Key files:** `src/shared/badges/core.ts`, `thresholds.ts`, `calibration.ts`, `src/data/repos/badges.ts`, `tests/shared/`.
**Version:** none.
**Verify:** typecheck once; coverage test over all 634 + a custom exercise (every muscle the exercise trains shows Ranked or Trained after one valid set); calf 60x15 not blank; bench 3x8 unchanged; strict rules still enforced; missing-profile state.
**Standing gaps to record:** the M13 list; custom exercises in badges on a real profile.
**Owner check:** log seated calf raises and a push-up set: the calves and chest show something.

## Phase 121 — Day-aware "Last time" [E]
**Goal:** the same exercise on chest day and shoulder day has its own reference (item 4). **Depends:** 118.
**In:** spec 4.4. Reference order: same routine day (`routineId` + `dayId`), else same `dayName`; else same muscle focus derived from the session's muscles (covers free and quick workouts); prefer same variation/setup, then similar position. No match: show "From Shoulder day - 40 kg x 10" as information only, no "beat this", no suggestion to add weight. Applies to last-time, overload (including deload streaks), auto-fill and rest history. Records and badges stay global. Always label the source; tapping "Last time" shows the other days. Works on existing history, no migration.
**Out:** records, badges, PR logic; any stored-data change.
**Key files:** `src/shared/logger.ts` (`resultsFor`, `overload`, `restHistory`), `src/data/repos/logger.ts`, `src/pages/session/SetLogger.tsx` (label and sheet), `tests/shared/`.
**Version:** none.
**Verify:** typecheck once; named tests: same lift on two days gives two references; free workout with the same muscle focus; no-match information-only line; deload streak is per reference; records unchanged.
**Standing gaps to record:** the M13 list.
**Owner check:** do bench on chest day and on shoulder day: each shows its own "Last time".

## Phase 122 — UI direction and mockups [D]
**Goal:** the owner approves the premium direction before any UI code (item 3). DOCS ONLY: no code, no typecheck, no tests. **Depends:** 118-121.
**In:** spec 4.7 and the findings in 3.3. Produce mockups of Workout (one-exercise focus view, compact set rows, shorter wheels, "Log set" pinned at the bottom, full list reachable), Body (large clearly lit figure first) and Today, plus short notes for Library, Me, Train, and the "i" button moved into the header; ask for a verdict per part (keep, change, drop); (Classic stays, owner answered); update `docs/design/*` and `docs/UI_PREMIUM_PLAN.md` with a new verdict section; fill in the exact scope of Phases 123-125 and mark them unblocked.
**Out:** any code.
**Key files:** docs only (`docs/design/*`, `docs/UI_PREMIUM_PLAN.md`, `PHASES.md`, `PHASE_STATUS.md`).
**Version:** none.
**Verify:** the plan has the new verdict section and Phases 123-125 list exactly what to build.
**Standing gaps to record:** the mockups are not approved until the owner says so.
**Owner check:** answer the verdict questions (the only thing blocking 123-125).

## Phase 123 — UI I: workout screen [E] (pre-split: 123-a, 123-b)
**Goal:** build the approved Workout layout. **Depends:** 119, 122 (DONE 2026-12-12; APPROVED by the owner 2026-12-12, verdicts 1-4 KEEP). **Additions from the owner:** a Settings switch between the focus view and the full-list view (both stay; pref stored, default focus); tapping the machine thumbnail opens the machine image large (the existing photo viewer or a sheet).
**In (exactly, from `docs/design/M13_MOCKUPS.md` section 1):** **123-a:** header row (back, name, position n/N, previous/next, "i" slot, "..." menu) with the machine photo as a 56 px thumb in the same row, muscles, day-aware Last time and the Try chip; one-exercise focus view; logged sets as 40 px one-line rows with hairline dividers (no card per row); wheels cut to 3 visible rows. **123-b:** pinned bottom bar above the tab bar and the keyboard with an "All exercises" button (opens the existing list as a sheet; jump to any exercise, order never forced) and "Log set"; the 119 timer bar stays above everything. Premium only.
**Out:** logger logic, timer logic, the suggestion engine; any Classic visual change (UI is Premium only).
**Key files:** `src/pages/session/*`, `src/ui/styles/premium/logger.css`, `tests/pages/`.
**Version:** none.
**Verify:** typecheck once; page tests in Premium (and Classic if kept); seeded screenshots at 360 and 390 (top, scrolled, with rest bar running).
**Standing gaps to record:** the M13 list; wheel feel under a thumb.
**Owner check:** log a full exercise on your phone; say if Log set is always in reach.

## Phase 124 — UI II: Today, Train, Me, tip button [E]
**Goal:** build the approved Today, Train and Me, and move the "i" button into the header. **Depends:** 122 (DONE 2026-12-12; verdicts 6, 8, 9, 10 all KEEP).
**In (exactly, from mockups sections 3 and 4):** Today keeps the Phase 110 layout, gold only on Start, neutral Quick tiles; Train loses the History and Progress blocks, shows friendly dates, the logger setting moves to Settings > Workout; Me gets a profile header (name, rank badge, streak, last 3 sessions) over the existing grouped links; the "i" tip button becomes a 32 px header control on every page. Spec 4.7: one focal point and one primary action per screen, gold only for action and achievement; Train without duplicates of History and Progress, friendly dates (no `2026-12-11`), the logger setting moved to Settings; Me with a profile header (rank and recent training); the "i" tip button no longer floats over "Log set" and rows.
**Out:** new stats or features; any Classic visual change (UI is Premium only).
**Key files:** `src/pages/today/*`, `src/pages/session/TrainPage.tsx`, `src/pages/me/MePage.tsx`, the tip button component, `tests/pages/`.
**Version:** none.
**Verify:** typecheck once; page tests; seeded screenshots at 360 and 390; tip still reachable on every route (117b test stays green).
**Standing gaps to record:** the M13 list.
**Owner check:** open Today, Train, Me; the "i" is in the header and nothing is covered.

## Phase 125 — UI III: Body and Library [E]
**Goal:** build the approved Body and Library. **Depends:** 122 (DONE 2026-12-12; verdicts 5 and 7 KEEP). **Owner addition:** a lower-body-focused small figure (zoomed on hips to feet, front and back) used EVERYWHERE the small body figure appears (Library thumbnails, start page, any other small figure), so leg days are readable; find every small-figure use first and list them in the log.
**In (exactly, from mockups section 2 and the Library note):** Body: figure about 60% of the screen with a raised base tone and rim light, Front/Back segmented control, ONE control row (what to show, period, Filters), units/labels/3D link moved into the Filters sheet, chips never cut off, one summary line for the tapped muscle; Library: a muscle thumbnail row (existing figure renderer drawn small, no new images) and groups under sticky headers, search and filters unchanged. Spec 4.7: Body shows a large, clearly lit figure first (it is nearly invisible now), fewer control rows, no cut-off chip row; Library gets muscle thumbnails and grouping instead of 634 near-identical text rows.
**Out:** dataset changes; the figure model; search logic.
**Key files:** `src/pages/body/*`, `src/pages/library/*`, `src/ui/body/*`, `tests/pages/`.
**Version:** none.
**Verify:** typecheck once; page tests; seeded screenshots at 360 and 390 (Body with heatmap data, Library top and scrolled).
**Standing gaps to record:** the M13 list.
**Owner check:** open Body and Library; the figure is easy to see and exercises are easy to find.

## Phase 126 — Shared swipe behaviour [E]
**Goal:** every swipe action feels the same and properly animated (items 7-8). **Depends:** 123-125.
**In:** spec 4.8 core: one shared gesture behaviour that follows the finger, rubber-bands at limits, springs back, flicks by velocity, reveals the action label behind, Android haptic, off under reduced motion. Apply it to set rows, the body figure front/back, the superset partner sheet (act on release), recap cards, and edge swipe-back. Every swipe action keeps a button.
**Out:** tab swipe (Phase 127).
**Key files:** `src/ui/components/motion.ts`, `src/app/pageMotion.ts`, `src/pages/session/SetLogger.tsx`, `PartnerSheet`, `BodyPicker`, `tests/`.
**Version:** none.
**Verify:** typecheck once; pure gesture tests (follow, limit, velocity flick, cancel, vertical scroll never starts a swipe, reduced motion); existing swipe tests stay green.
**Standing gaps to record:** the M13 list; swipes with a real finger (mouse and synthetic events only).
**Owner check:** swipe a set row, the body figure and a partner; each follows your finger and springs.

## Phase 127 — Swipe between tabs [E]
**Goal:** swipe to change pages (item 7). **Depends:** 126.
**In:** spec 4.8 tabs: swipe between Today, Body, Train, Library, Me only; sub-pages keep edge swipe-back. A tab swipe never starts on: the body figure, chip rows, set rows, wheels, charts, sheets, the 3D canvas, sliders, inputs, or the screen edges (system gestures). A vertical scroll never becomes a swipe. The tab bar has the same buttons as before.
**Out:** swipe on sub-pages.
**Key files:** `src/app/Shell.tsx`, `src/app/pageMotion.ts`, `tests/app/`.
**Version:** none.
**Verify:** typecheck once; named tests for the exclusion list (each excluded target); screenshot or log of a tab swipe with the page sliding; conflict list checked against 126.
**Standing gaps to record:** the M13 list; tab swipe with a real finger, on iPhone Safari edge gesture.
**Owner check:** swipe across the five tabs; try the body figure and a set row: they must not change the tab.

## Phase 128 — Badge art and split pages [E] (pre-split: 128-a, 128-b)
> **128-a DONE 2026-12-12 (art proposed). 128-b DONE 2026-12-12 (art wired, two pages; owner approval of the art taken as given by the request to run 128-b).**
**Goal:** real badge designs, with Strength and Experience on separate pages (item 6). **Depends:** 120, 122.
**In:** spec 4.6. **128-a (stops for approval):** nine distinct emblems (Wood, Beginner, Bronze, Silver, Gold, Platinum, Diamond, Master, Olympian): silhouette and detail grow with tier, not only colour; inline SVG with tier tokens, readable at 24 px, tier name always written; Diamond must not read as violet; Unranked and Trained states have their own art; present an art sheet to the owner and STOP until he approves. **128-b:** wire the approved art; Strength = shields (kg based), Experience = medallions (work based), two pages or two clearly separate routes with their own explanation and progress (new routes get page tips and flags reuse `muscle_badges`); the unlock animation used by the recap finale (Phase 131), off under reduced motion. "Exceprice badge" is read as Experience (owner answered: both Strength and Experience badges).
**Out:** ranking rules (Phase 120); the recap player.
**Key files:** `src/pages/badges/*`, tokens, `src/shared/badges/*` (read only), `tests/pages/`.
**Version:** none.
**Verify:** typecheck once; page tests; the art sheet at 24 px and full size; seeded screenshots at 360 and 390 of both pages; tier-name text present everywhere.
**Standing gaps to record:** the M13 list; art not approved until the owner says so.
**Owner check:** approve or change the art sheet; then open both badge pages.

## Phase 129 — Recap data engine [E]
> **DONE 2026-12-12 (pure `src/shared/recapPlayer.ts`; typecheck once; 42 tests; no UI).**
**Goal:** one pure summary that feeds the recap player for a just-finished session, a day or a week (item 5, item 10). **Depends:** 118, 120, 121.
**In:** spec 4.5 data side. New pure `src/shared/recapPlayer.ts`: input sessions plus profile plus time as a parameter; output per-muscle load share (sum of effective load x reps x muscle weight, in the user's unit, labelled "estimated"), top 6-8 muscle stops with the rest grouped, untouched muscles, records, per-day contribution and missed muscles and change from the previous week (week = a plan week that ends when the last planned day is logged, with a 7-day cap, and Monday to Sunday IST when there is no routine; owner answer 5, [A] rule in the plan section 8), next-day advice per muscle (Rest / Light / Ready from `recovery.ts`, for the latest training only), and the next routine day card. Every row of the edge-case table in the plan section 4.5 has a defined result (bodyweight, assisted, dumbbell per hand vs total [owner answered: per hand, same as badges' `load_mode`], holds and carries, cardio, bands and mobility, warm-ups and skipped sets, one-set and cardio-only sessions, empty day or week, several sessions a day merged, custom or deleted exercise, edited or deleted history recomputed fresh).
**Out:** any UI; the 3D scene.
**Key files:** new `src/shared/recapPlayer.ts`, `src/shared/recovery.ts` (read), `src/shared/history.ts`, `tests/shared/`.
**Version:** none.
**Verify:** typecheck once; one named test per row of the 4.5 edge-case table; week boundaries in IST; no clock inside the module.
**Standing gaps to record:** the M13 list; the plan-week rule (owner answer 5) is an [A] until he sees it.
**Owner check:** none (engine only).

## Phase 130 — Recap player: 3D shading, controls, 2D fallback [E] (pre-split: 130-a, 130-b)
> **130-a DONE 2026-12-12 (scene shading and auto-play sequence: `src/atlas/recapSequence.ts`, `scene.ts` `setHeat` / `focusUnits` / `overview`; typecheck once, 18 tests; no page yet, no browser). 130 b-a DONE 2026-12-12 (player page and 2D player, code only, typecheck). 130 b-b DONE 2026-12-12 (tests and browser check). Phase 130 complete.**
**Goal:** the Holo Lab plays the recap (item 5). **Depends:** 129, 128-b for the unlock art (may be added in 131).
**In:** spec 4.5 player side. **130-a:** `atlas/scene.ts` per-muscle shading by load, auto-play sequence (whole body shaded, fly to each top muscle with a caption: sets, load share in kg/lb, exercises, records; then untouched muscles; then the summary), about 60-90 s. **130-b:** the player page with play/pause, previous/next, scrub, skip, close; the 2D player with the same captions for: no WebGL, low-power mode, model not downloaded, offline, female figure (3D is male only: offer the 2D female figure); data saver asks before download; reduced motion = step-through cards with no fly-through; pause when the app is backgrounded. Reuse the `holo_atlas` key.
**Out:** a new 3D model; entry points (Phase 131); advice for old replays.
**Key files:** `src/atlas/scene.ts`, `src/atlas/logic.ts`, `src/pages/atlas/AtlasPage.tsx`, new player page, `tests/`.
**Version:** none.
**Verify:** typecheck once; logic tests (sequence builder, pause, reduced-motion path); headless 3D check if WebGL works in the sandbox, otherwise say it was not run; the 2D fallback plays in a screenshot at 360 and 390.
**Standing gaps to record:** the M13 list; 3D speed and the 2.6 MB model download on real phones.
**Owner check:** play a finished workout and a week on your phone; say if it feels smooth.

## Phase 131 — Entry points [E]
> **131 DONE 2026-12-12 (code, typecheck, 5 tests, one browser check; auto-start after Finish not run end to end).**
**Goal:** the recap starts from everywhere the owner asked (items 5, 10). **Depends:** 130.
**In:** spec 4.5 entry list: auto-start after Finish (skippable, with an off switch in Settings; owner answered: yes, skippable, off switch); "Play day" for a picked day in History; "Play week" on each calendar week row; "Play" on a session view (`/history/:id`); no Play button for an empty day or week; the badge unlock moment in the recap finale; the next-routine-day card at the end; "Last time" tap-to-see-other-days stays from 121. New routes (if any) get a page tip and a flag key from the existing four.
**Out:** new features beyond the list.
**Key files:** `src/pages/session/SessionPage.tsx`, `src/pages/history/*`, `src/app/routes.ts`, page tips, Settings, `tests/`.
**Version:** none.
**Verify:** typecheck once; page tests for each entry and the empty case; the off switch; seeded screenshots at 360 and 390 of History with Play day and Play week.
**Standing gaps to record:** the M13 list.
**Owner check:** finish a workout and watch the recap; play yesterday and last week from History.

## Phase 132 — GATE: release 1.4.0 [G]
**Goal:** ship Milestone 13. **Depends:** 118-131.
**In:** typecheck once; the guard tests; the three known failing tests compared with the baseline; overflow and tap-target audit at 320/360/390/414/430 in both styles (the Phase 70 method); the classic-integrity check; `docs/OWNER_CHECKLIST_1.4.0.md` for iPhone and Android (assisted suggestion, timer across pages and after a reload, badges for calf and push-ups, day-aware last time, tab swipes, set swipes, badge pages, recap after Finish and from History, reduced motion); bump version to 1.4.0 (`package.json` and the two spots in `package-lock.json`).
**Out:** new work.
**Key files:** `package.json`, `package-lock.json`, `docs/OWNER_CHECKLIST_1.4.0.md` (new), `tests/guard/`, `PHASE_STATUS.md`.
**Version:** 1.4.0.
**Verify:** the checklist exists; version 1.4.0; standing gaps listed honestly.
**Standing gaps to record:** every M13 gap still open after the owner checklist.
**Owner check:** run `docs/OWNER_CHECKLIST_1.4.0.md` on an iPhone and an Android phone.

---
## MILESTONE 14 — Fit and finish (133-141)
**Full frozen spec, findings, size kit, tab-bar tiers and owner answers: `docs/MILESTONE_14_PLAN.md`. Read it (the sections the phase names) before any phase of this milestone.** Planned 2026-12-12 after the owner's real-phone screenshots of 1.4.0; docs only, nothing started. Member app only; `contract/` untouched; no new feature key. **Versions:** 1.5.0 at Phase 141 (stays 1.4.0 until then). **Rules for every phase:** same as Milestone 13 (pure `src/shared/*`, tokens only, no truncation, strings in `en.ts`, IST days, never rewrite a file, one phase per session, 360 and 390 px seeded screenshots outside the project, Classic never removed and **all UI and visual changes are Premium only**; non-visual behaviour fixes work in both styles). The vitest failure set must stay the same as before the phase. **Standing gaps every phase records (never claimed):** real phone, iPhone Safari, vibration, lb mode, gym mode. **Order reason:** quick behaviour fixes (133-134), design approval (135), screens that use the fixed-size kit (136-139), tab bar (140), gate (141). **Pre-split if a session runs long:** 136, 139, 140.

## Phase 133 — Native feel guard [E]
**Goal:** long press never selects text or opens Copy / Select all / Web search / the Google sheet outside text boxes (item 4). **Depends:** 132.
**In:** spec 3.5. Global `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none` on the shell and content; re-allow in `input`, `textarea`, `[contenteditable]` and a `.sf-selectable` class (use it on the plan-share code and any place the owner may need to copy, found by a quick grep); block `contextmenu` outside those; `draggable=false` on images; transparent tap highlight. Behaviour fix: both styles.
**Out:** any visual change; text inputs; zoom accessibility.
**Key files:** `src/ui/styles/base.css` (~line 86), `src/main.tsx` or the shell (one `contextmenu` listener), `tests/guard/`.
**Version:** none.
**Verify:** typecheck once; a guard test (the CSS rule and the allow-list exist; inputs stay selectable); one browser check that a long press on cue text selects nothing and an input still selects.
**Standing gaps to record:** the M14 list; other Android skins may still show a system popup.
**Owner check:** long press on exercise cue text, a muscle name and a photo: nothing selects and no Google sheet appears; a text box still lets you paste.

## Phase 134 — Pinned sheet footer [E]
**Goal:** Done is always visible in every sheet; no scrolling to finish (item 7). **Depends:** 133 (any order is fine).
**In:** spec 3.6. `Sheet` gets a `footer` slot pinned above the safe area (Done primary + Cancel), the body scrolls above it, plus a Done/close affordance in the header. Apply to every sheet with a Done / Save / Apply / Add action: first the add and remove exercise search sheet, then filters, pickers, edit sheets (list them with a grep and record the list). Behaviour fix: both styles, minimal Classic styling.
**Out:** redesigning the sheet look; wheels.
**Key files:** `src/ui/components/Overlay.tsx`, `src/ui/styles/premium/sheets.css`, the sheet users under `src/pages/**`, `tests/ui/`.
**Version:** none.
**Verify:** typecheck once; sheet tests (footer present, body scrolls, footer does not scroll); one browser check with the add-exercise sheet at 360 px and a long list.
**Standing gaps to record:** the M14 list; which sheets were converted and which were left (name them).
**Owner check:** add an exercise from search: Done is on screen without scrolling.

## Phase 135 — Fit-and-finish mockups [D]
**Goal:** the owner approves the fixed-size kit and the new layouts before any screen is rebuilt. DOCS ONLY: no code, no typecheck, no tests. **Depends:** 133, 134.
**In:** spec 3.1-3.4, 3.7. Mockups (images or HTML outside the project, linked in the docs) of: the workout page (header slot, info block, equal chips row, fixed Log button, Logger options at the bottom), the Body muscle sheet, the Library muscle sub-page, the Me page, and the tab-bar tiers; a size table (the kit in 3.1) the owner can read; ask the owner for a verdict per part (keep, change, drop), including whether the Log button should show the numbers or only "Log set"; record the verdicts in `docs/UI_PREMIUM_PLAN.md` (new section) and fill in the exact scope of 136-140; mark them unblocked.
**Out:** any code.
**Key files:** docs only (`docs/UI_PREMIUM_PLAN.md`, `docs/MILESTONE_14_PLAN.md`, `PHASES.md`, `PHASE_STATUS.md`).
**Version:** none.
**Verify:** the plan has the verdict section and Phases 136-140 list exactly what to build.
**Standing gaps to record:** mockups are not approved until the owner says so.
**Owner check:** answer the verdict questions (the only thing blocking 136-140).
**Status (2026-12-12): DONE as docs.** Mockups, size table and 7 verdict questions in `docs/design/M14_MOCKUPS.md`; verdict table (all PENDING) in `docs/UI_PREMIUM_PLAN.md` section 8. Exact scope of 136-140 is in `M14_MOCKUPS.md` section 7 and matches the entries below. **Owner verdicts recorded 2026-12-12: all seven KEEP; Log button = A1 "Log set" only (no numbers in the button). 136-140 are UNBLOCKED.**

## Phase 136 — Fixed-size kit and workout page [E] (pre-split: 136-a, 136-b)
**Status (2026-12-12): DONE (136-a and 136-b).**
**Goal:** nothing on the workout page changes size or height with its content (item 1). **Depends:** 135 (approved).
**In:** spec 3.1 and 3.2. **136-a:** the size tokens, the reserved-slot rules, the fit-to-width helper (pure sizing logic in `src/shared/` + a thin hook), equal-pair and grid utilities; apply to the exercise header slot (fixed two lines, same height for every exercise) and the info block (muscles, Last + source + tag). **136-b:** the equal chips row ("Other days" + "Try ..."), the fixed-size Log button and All exercises button, bottom padding equal to the pinned bar, and **Logger options moved to the bottom of the page**. Premium only.
**Out:** logger logic, suggestions, timer; any Classic visual change.
**Key files:** `src/ui/styles/tokens.css` (or premium token file), `src/ui/styles/premium/logger.css`, `src/pages/session/SessionPage.tsx`, `SetLogger.tsx`, `FocusParts.tsx`, `PinnedBar.tsx`, new `src/shared/fitText.ts`, `tests/`.
**Version:** none.
**Verify:** typecheck once; unit tests for the fit helper (long, short, two-line names, floor size, no truncation); a page test that the header slot and Log button have the same size for three different exercises and different numbers; seeded screenshots at 360 and 390 for a one-line name, a long name and a long weight.
**Standing gaps to record:** the M14 list; wheel feel under a thumb.
**Owner check:** swipe through 9 exercises: the header never jumps; change weights: Log set never changes size; Logger options is at the bottom.

## Phase 137 — Body: muscle list sheet [E]
**Goal:** tapping a muscle always shows the compact list (item 2). **Depends:** 135 (approved), 134.
**In:** spec 3.3. First verify the suspected cause (inline list below the fold) at 360 px. Then: tap highlights the muscle and opens a half-height sheet with the compact list (exercises, or machines with the Machine toggle) in BOTH Find exercises and Muscles worked; pinned footer with "Open muscle page"; fewer control rows above the figure. Premium only.
**Out:** the figure model; heatmap logic; Classic.
**Key files:** `src/pages/body/MuscleLab.tsx`, `LabPanel.tsx`, `WorkedPanel.tsx`, `src/ui/styles/premium/*`, `tests/pages/`.
**Version:** none.
**Verify:** typecheck once; page tests (tap shows the sheet in both modes, Exercise and Machine variants, close restores); seeded screenshots at 360 and 390.
**Standing gaps to record:** the M14 list.
**Owner check:** tap Chest in both tabs: the list appears at once; close it and tap another muscle.

## Phase 138 — Library: a sub-page per muscle [E]
**Goal:** picking a muscle opens its own page; no more scrolling back up (item 3). **Depends:** 135 (approved).
**In:** spec 3.4. New route `/library/muscle/:id` (tab library, feature null, page tip, `data-tour` anchors kept, edge swipe-back works) with the muscle's title and count, search within the muscle, the grouped list and the muscle figure thumbnail; the Library strip opens it (no auto-scroll); strip labels never break mid-word; the search placeholder is never clipped. Existing `/muscle/:id` stays. Premium only (Classic keeps the old scroll behaviour).
**Out:** dataset changes; search logic.
**Key files:** `src/pages/library/LibraryPage.tsx`, `libraryState.ts`, new muscle page, `src/app/routes.ts`, page tips (`tipForPath` test stays green), `tests/`.
**Version:** none.
**Verify:** typecheck once; route and tip tests; page tests (open, back, search inside, deep link, back swipe); seeded screenshots at 360 and 390.
**Standing gaps to record:** the M14 list.
**Owner check:** Library -> Chest -> back: you are at the top with the strip.

## Phase 139 — Me page and the symmetry audit [E] (pre-split: 139-a, 139-b)
**Goal:** Me is symmetric, and every other screen is checked for the same unevenness (item 5). **Depends:** 136-a (the kit).
**In:** spec 3.7. **139-a:** the Me page (profile header with aligned rank, equal-cell "Recent workouts", equal row heights). **139-b:** the audit: every Premium screen at 360 and 390 px, looking for uneven chip or button widths in a row, heights that change with content, mid-word breaks, clipped placeholders, `...`, uneven padding; fix with the kit; the result is an audit table in `PHASE_STATUS.md` (screen, problem, fixed or left and why). Premium only.
**Out:** new features; Classic.
**Key files:** `src/pages/me/MePage.tsx`, `src/ui/styles/premium/*`, the screens the audit finds, `tests/`.
**Version:** none.
**Verify:** typecheck once; a page test for Me (equal cell sizes); the audit table with zero open items or each left item explained; seeded screenshots at 360 and 390.
**Standing gaps to record:** the M14 list; screens not reachable in the sandbox (gym mode).
**Owner check:** open Me, Train, Library, Body, a routine page: everything lines up.

## Phase 140 — Liquid tab bar, adaptive [E] (pre-split: 140-a, 140-b)
**Goal:** a liquid gold tab switcher that picks its own look by device ability (item 6). **Depends:** 136-139, 127.
**In:** spec 3.8. **140-a:** the pure tier decision in `src/shared/` (inputs: `deviceMemory`, `hardwareConcurrency`, battery saver, reduced motion, frame-probe average, manual setting), the frame probe (about 30 frames after first paint, cached per device in prefs), the Light look (gold pill moved by transform with a squash-and-stretch spring, no filter), the Settings -> Appearance -> "Tab bar motion" control (Auto / Liquid / Light / Off). **140-b:** the Liquid look (SVG goo filter), the automatic fallback to Light after two slow transitions, the tab-swipe coupling (the blob follows the finger), reduced-motion and Off paths, and tests for every tier. Premium only; gold from tokens, no cyan or violet.
**Out:** the Classic tab bar; changing which tabs exist.
**Key files:** `src/app/Shell.tsx`, `src/ui/styles/premium/shell.css`, new `src/shared/tabMotion.ts`, `src/app/appearance.ts`, `src/pages/settings/SettingsGroupPage.tsx`, `tests/`.
**Version:** none.
**Verify:** typecheck once; pure tests for the tier function (low memory, high memory, no `deviceMemory`, battery saver, reduced motion, slow probe, manual override); a browser check of both looks (screenshots or frame strips at 360); tabs still work with the effect Off.
**Standing gaps to record:** the M14 list; the 20 ms probe threshold and the goo filter's speed on real phones (tune on the owner's Android); iPhone Safari.
**Owner check:** switch tabs in Auto; then try Liquid, Light and Off in Settings; say which looks smooth on your phone.

## Phase 141 — GATE: release 1.5.0 [G]
**Goal:** ship Milestone 14. **Depends:** 133-140.
**In:** typecheck once; the guard tests; the failing-test set compared with the baseline; overflow and tap-target audit at 320/360/390/414/430 in Premium and Classic (Classic must look unchanged); `docs/OWNER_CHECKLIST_1.5.0.md` for iPhone and Android (long press guard, Done in every sheet, header never jumps, Log button fixed, Logger options at the bottom, Body list, Library sub-pages, Me symmetry, the three tab-bar looks); bump version to 1.5.0 (`package.json` and the two spots in `package-lock.json`).
**Out:** new work.
**Key files:** `package.json`, `package-lock.json`, `docs/OWNER_CHECKLIST_1.5.0.md` (new), `tests/guard/`, `PHASE_STATUS.md`.
**Version:** 1.5.0.
**Verify:** the checklist exists; version 1.5.0; standing gaps listed honestly.
**Standing gaps to record:** every M14 gap still open after the owner checklist.
**Owner check:** run `docs/OWNER_CHECKLIST_1.5.0.md` on an iPhone and an Android phone.

---
## MILESTONE 15 — Fit and finish II (142-148)
**Full frozen spec, findings, the card kit, the checker rules and owner answers: `docs/MILESTONE_15_PLAN.md`. Read it (the sections the phase names) before any phase of this milestone.** Planned 2026-12-13 after the owner's real-phone screenshots of 1.4.0 / 1.5.0; docs only, nothing started. Member app only; `contract/` untouched; no new feature key. **Versions:** 1.6.0 at Phase 148 (stays 1.5.0 until then). **Rules for every phase:** same as Milestones 13-14 (pure `src/shared/*`, tokens only, no truncation and no mid-word or mid-number breaks, strings in `en.ts`, IST days, never rewrite a file, one phase per session, 360 and 390 px seeded screenshots outside the project, Classic never removed or restyled, **all UI and visual changes Premium only**, behaviour fixes both styles, the vitest failure set unchanged). **The owner said NO new animations or gestures in this milestone: add none.** **Standing gaps every phase records (never claimed):** real phone, iPhone Safari, vibration, lb mode, gym mode. **Order reason:** quick fixes (142-144), card kit (145), checker (146), fixes from its report (147), gate (148). **Pre-split if a session runs long:** 145, 147.

## Phase 142 — Logger: live wheels, label slot, Add exercise down [E]
**Goal:** the wheels are level and always live (with a setting to lock them again), and Add exercise sits at the bottom (items 1, 2, 5). **Depends:** 141.
**In:** spec 3.1. (1) Remove the "armed" lock in Premium (`WheelPicker.tsx`, `premium/tidy.css` ~line 136); new device-only pref and a Settings -> Workout switch "Tap a wheel to unlock it" (default OFF; ON = the old behaviour). (2) The two wheel labels in one fixed one-line slot using the Phase 136 `fitText` helper (shorter label such as "Per hand (kg)" when needed), both wheels at the same y and height, no gap above. (3) Add exercise moves below the set list and above Logger options, as a secondary button; an empty session keeps it primary at the top; the tour step `add-exercise` and its `data-tour` anchor keep working; page tip updated if it names the position. Verify first that a page scroll still works from the gutters and labels with live wheels.
**Out:** any animation or gesture; logger logic; Classic.
**Key files:** `src/ui/components/WheelPicker.tsx`, `src/ui/styles/premium/tidy.css`, `src/pages/session/SessionPage.tsx`, `SetLogger.tsx`, `src/pages/settings/SettingsGroupPage.tsx`, `src/shared/fitText.ts`, prefs repo, `src/i18n/en.ts`, `tests/`.
**Version:** none.
**Verify:** typecheck once; tests (setting default and ON path, label slot same height for kg and per-hand, Add exercise order, empty-session case, tour anchor present); seeded screenshots at 360 and 390 of a barbell and a dumbbell exercise; one browser check that the page scrolls from a gutter.
**Standing gaps to record:** the M15 list; how a live wheel feels next to page scroll under a real thumb.
**Owner check:** open a dumbbell exercise: both wheels level; spin a wheel with one touch; Add exercise is above Logger options; turn the new setting on and see the old lock return.

## Phase 143 — Body stats and food to Me [E]
**Goal:** Body stats and Protein and water live on Me, not on Progress (item 4). **Depends:** 141.
**In:** spec 3.2. Remove the two rows from `ProgressHub.tsx`; add the Body stats row to `ME_LINKS` (Protein and water is already there) in the Premium grouping; feature-off rows stay hidden; Progress and Me page tips and tests updated; Settings links untouched.
**Out:** any other change to Progress or Me; the symmetry work.
**Key files:** `src/pages/progress/ProgressHub.tsx`, `src/pages/MePage.tsx`, `src/i18n/en.ts`, page tips, `tests/pages/`.
**Version:** none.
**Verify:** typecheck once; tests (Progress has neither row; Me shows both; features off hide them; `splitMeGroups` still groups right); screenshots of Me and Progress at 360.
**Standing gaps to record:** the M15 list.
**Owner check:** Progress no longer lists Body stats or Protein and water; Me does, and both open.

## Phase 144 — AI review in performed order [E]
**Goal:** the AI review lists exercises in the order they were done (item 6). **Depends:** 141.
**In:** spec 3.3. A pure helper sorts by the time of each item's first logged set (`doneAt`), ties by list order, items without sets after; whole-session fallback to list order if any item with sets lacks `doneAt`. Use it in the single-session text and the range review. No stored-data change; the History session view is unchanged.
**Out:** the session view order; what the review includes.
**Key files:** `src/shared/aiReview.ts` (~lines 295 and 392), `src/shared/session.ts`, `tests/shared/`.
**Version:** none.
**Verify:** typecheck once; named tests: done in a different order than the list, tie, no-set items, missing `doneAt` fallback, superset interleave, numbering, range review lines; an existing aiReview test set stays green.
**Standing gaps to record:** the M15 list.
**Owner check:** do exercise 5 first, finish, open the AI review: it appears first.

## Phase 145 — Card kit: Progress and Body stats [E] (pre-split: 145-a, 145-b)
**Goal:** every stat card is defined, equal and never breaks (item 3). **Depends:** 136-a (kit and `fitText`).
**In:** spec 3.4. **145-a:** `StatTile` (Premium): fixed heights, one-line label and number that shrink in steps, compact form below the floor ([A] record the form), equal pairs; applies to Progress hero tiles, Body stats and Exercise progress. **145-b:** the Progress week card (no card in a card, ring and stat aligned) and the Weekly target control (full-width "From my routine" + equal 1-7 grid, no horizontal scroll).
**Out:** Classic; chart drawing; new stats.
**Key files:** `src/ui/charts/StatTile.tsx`, `src/pages/progress/ProgressHub.tsx`, `BodyPage.tsx`, `ExerciseProgress.tsx`, `src/ui/styles/premium/*`, `src/shared/fitText.ts`, `tests/`.
**Version:** none.
**Verify:** typecheck once; tests with 15, 1,58,870, 12,34,56,789, 0, a decimal and the longest labels (no wrap, no break, equal heights); before and after seeded screenshots at 360 and 390 of Progress and Body stats.
**Standing gaps to record:** the M15 list; the compact number form is the owner's to judge.
**Owner check:** open Progress and Body stats: all cards line up and no number breaks.

## Phase 146 — Symmetry checker [E]
**Goal:** a tool finds uneven sizes, broken text and clipped content on every screen, so fixing is not by eye (item 7). **Depends:** 145.
**In:** spec 3.5. `scripts/symmetry-check.mjs` (Playwright, dev server, app repos seed the data per `docs/BROWSER_CHECK.md`) over every route and the button-opened sheets at 360 and 390 px, Premium; the pure comparison module `src/shared/symmetry.ts` + tests; the allow-list `scripts/symmetry-allow.json`; the first full report saved OUTSIDE the project and its counts recorded in `PHASE_STATUS.md`.
**Out:** fixing the findings (Phase 147); any app code change beyond the pure module.
**Key files:** `scripts/symmetry-check.mjs` (new), `scripts/symmetry-allow.json` (new), `src/shared/symmetry.ts` (new), `docs/BROWSER_CHECK.md` (add a short section), `tests/shared/`.
**Version:** none.
**Verify:** typecheck once; the pure tests (sibling height and width, broken token, ellipsis, clip, tap size, state change); one run of the script producing the report; the checker FLAGS the known Progress and dumbbell cases when run against a copy of the 1.5.0 look if easy to do, otherwise say it was not proven on them.
**Standing gaps to record:** the M15 list; routes the sandbox cannot reach (gym mode) are listed as not checked.
**Owner check:** none (tool only); the owner may read the report.

## Phase 147 — Symmetry fixes [E] (pre-split: 147-a, 147-b)
**Goal:** the report has zero open items (item 7). **Depends:** 146.
**In:** spec 3.6. Fix each finding with the size kit and card kit, or allow-list it with a written reason; re-run the checker until clean. **147-a:** Workout, Today, Train, Me, Body, Library. **147-b:** everything else (Settings, Routines and days, History, Progress sub-pages, Exercise, Machine and Muscle pages, Badges, Goals, Records, sheets). Premium only; Classic untouched.
**Out:** new features; animations or gestures.
**Key files:** the screens named in the report, `src/ui/styles/premium/*`, `scripts/symmetry-allow.json`, `tests/`.
**Version:** none.
**Verify:** typecheck once; the checker re-run shows zero open items for the phase's area (report saved outside the project, counts in `PHASE_STATUS.md`); before and after screenshots of the five worst screens at 360 and 390.
**Standing gaps to record:** the M15 list; every allow-listed exception with its reason.
**Owner check:** walk Me, Train, Library, Body, Progress and Settings: rows and cards line up.

## Phase 148 — GATE: release 1.6.0 [G]
**Goal:** ship Milestone 15. **Depends:** 142-147.
**In:** typecheck once; the guard tests; the failing-test set compared with the baseline; the symmetry checker run over everything (zero open items); overflow and tap-target audit at 320/360/390/414/430 in Premium and Classic (Classic must look unchanged); `docs/OWNER_CHECKLIST_1.6.0.md` for iPhone and Android (dumbbell wheels level, live wheels and the unlock setting, Add exercise position, Body stats and food on Me, Progress cards, AI review order, nothing breaks mid-number); bump version to 1.6.0 (`package.json` and the two spots in `package-lock.json`).
**Out:** new work.
**Key files:** `package.json`, `package-lock.json`, `docs/OWNER_CHECKLIST_1.6.0.md` (new), `tests/guard/`, `PHASE_STATUS.md`.
**Version:** 1.6.0.
**Verify:** the checklist exists; version 1.6.0; standing gaps listed honestly.
**Standing gaps to record:** every M15 gap still open after the owner checklist.
**Owner check:** run `docs/OWNER_CHECKLIST_1.6.0.md` on an iPhone and an Android phone.

---
## Phase 149 — Opening animations [E] (pre-split: 149-a, 149-b, 149-c) — added 2026-12-13, outside Milestone 15
**Source:** the owner's splash pack (`shields-splash-pack`: `CLAUDE_ADD_SPLASH.md`, `source/`, `layers/`). **Owner decisions:** all 17 animations; each fresh app open shows the next one (1..17, then 1); text SHIELDS FITNESS / JUST LIFT WEIGHTS BRO (in `en.ts`); remove the static intro first so there is never a second intro. **This overrides the Milestone 15 line "no new animations" for this one feature (the owner asked for it).** Classic gets no animation; `contract/` untouched; no new dependency; version stays 1.6.0.
- **149-a (DONE 2026-12-13):** remove the old intro (`index.html` logo image and its rules, `launch108` test), the player (`src/ui/splash/`), the rotation rule (`src/shared/splash.ts`), layers in `public/icons/splash/`, animations 1-4. **Verify:** `splash149` + `launch108` + guard tests; headless browser frames of 1-4, Classic, reduced motion, overlay gone.
- **149-b (DONE 2026-12-13):** animations 5-12 (`source/05` to `12`; 12 and 2 use `@property`, 8 has an SVG `id="c"` to rename). **149-c (DONE 2026-12-13):** animations 13-17 (whole pages with inline SVG: scope the generic classes, prefix keyframes, move SVG hex fills to tokens, rename clipPath `jc`).
- **Adding one:** one entry in `SPLASH_ANIMS` (`src/ui/splash/anims.ts`) + its rules in `splash.css` under `#splash[data-n='N']`; the rotation wraps at the registry length, so nothing else changes.

## Phase 150 — Replay speed and auto-summary [E] — added 2026-12-13, outside Milestone 15
> **150 DONE 2026-12-13.**
**Source:** the owner's request after 149. **In:** (1) the replay runs 1.5x faster than before by default; (2) a Settings choice 1x / 1.5x / 2x (`appearance.recapSpeed`, Settings > Appearance, right under "Replay after a workout"), Settings page ONLY, no speed control inside the player; (3) a replay opened by Finish (`?from=finish`) goes on to `/session/<id>/summary` by itself when the clock carries it to its end; Skip, a scrub to the end, or a replay started from History never auto-navigates. **Out:** reduced-motion step-through (no clock, unchanged), the 3D camera (its 0.7 s fly is shorter than any step even at 2x). `contract/` untouched; no dependency; version stays 1.6.0.
**Key files:** `src/atlas/recapControls.ts` (`RECAP_SPEEDS`, `recapSpeed`, `advanceMs`, `reachedEnd`), `src/pages/atlas/RecapPlayerPage.tsx`, `src/shared/settings.ts`, `src/pages/settings/SettingsGroupPage.tsx`, `src/i18n/en.ts`, `tests/pages/recapSpeed150.test.tsx`.

---
## MILESTONE 16 — Solid muscles and daily friction (151-159)
**Full spec: `docs/MILESTONE_16_PLAN.md`; the look is bound by "VISUAL SPEC" in `docs/handoff/HANDOFF_M16.md`. Read the sections your phase names first.** Planned 2026-12-24, docs only. Member app only; `contract/` untouched; no new feature key. 1.7.0 at Phase 159 [A]. **Every phase:** typecheck once, named tests only, Classic unchanged, visual changes Premium only, record what was not run (real phone, iPhone Safari, lb mode, gym mode).

## Phase 151 — Counter and 2D replay turn [E]
**Goal:** the counter shows the exercise you are on; the flat replay turns to the muscle. **In:** plan 3 (both styles). **Out:** session order, 3D camera. **Key files:** `src/pages/session/SessionPage.tsx`, `FocusParts.tsx`, `src/pages/atlas/RecapPlayerPage.tsx`, `tests/pages/`. **Verify:** counter after done, later and skip; a back-muscle step shows the back; the person's toggle holds until the next step. **Owner check:** finish exercise 1: the next shows 2/x; watch a back-day replay with 3D off.

## Phase 152 — Neck shapes [E]
**Goal:** the 2D neck looks like a neck. **In:** plan 3 (both styles). **Out:** other regions. **Key files:** `scripts/extract-body-figures.mjs`, `src/ui/body/figures/*.ts`, `tests/ui/body.test.tsx`. **Verify:** still 124 units; before/after screenshots of all four figures. **Owner check:** male and female, front and back.

## Phase 153 — Drag sheets from anywhere [E]
**Goal:** Premium sheets drag from the header and from the top of their content. **In:** plan 3. **Out:** Classic sheet, dialogs. **Key files:** `src/ui/components/Overlay.tsx`, `components/motion.ts`, `src/ui/styles/premium/sheets.css`, `tests/ui/sheets102.test.tsx`. **Verify:** pure tests for when a drag may start; browser touch run: long sheet scrolls, then drags; wheels and sliders still work. **Owner check:** drag a few sheets from the middle.

## Phase 154 — Muscle badge sheet [E]
**Goal:** one clean, even sheet with nothing overflowing. **In:** plan 3 (reproduce first). **Out:** badge rules and numbers. **Key files:** `src/pages/badges/BadgesPage.tsx` (~lines 52-118), `src/ui/styles/premium/*`, `src/i18n/en.ts`, `tests/pages/badges128.test.tsx`. **Verify:** no sideways overflow at 320/360/390; screenshots of ranked, unranked and rusty. **Owner check:** open the muscle that looked broken.

## Phase 155 — New lats [E] (pre-split: 155-a, 155-b)
**Goal:** the 3D lats are the Z-Anatomy meshes. **Gate:** the owner's yes to CC BY-SA 4.0; without it skip this phase. **In:** plan 5 (read all of it, including the cache trap). 155-a registration and new model files; 155-b wiring, `atlas.json`, credits, strings, tests. **Out:** other fitted muscles. **Key files:** `docs/handoff/zanatomy_meshes.*`, a new merge script, `public/atlas/`, `src/atlas/{env.ts,atlas.json,credits.ts}`, `tests/atlas/`. **Verify:** median and max error recorded; front, back and side screenshots; atlas tests. **Owner check:** tap Lats in 3D.

## Phase 156 — Smooth solid look [E] (pre-split: 156-a, 156-b)
**Goal:** 3D page and 3D replay match the left half of the image. **In:** visual spec (colours, lighting) + plan 4 (1-3). 156-a material, tokens, `look` option; 156-b seams (cheaper of id buffer or outline pass) and deep muscles. **Out:** fibres, the switch. **Key files:** `src/atlas/scene.ts`, `AtlasPage.tsx`, `RecapPlayerPage.tsx`, `src/ui/styles/tokens.css`. **Verify:** side by side with the image, same framing; Classic still the hologram; three.js still a lazy chunk. **Owner check:** compare on your phone.

## Phase 157 — Striated look [E] (pre-split: 157-a, 157-b)
**Goal:** matches the right half of the image. **In:** visual spec (fibres) + plan 4 (4-5). 157-a per-vertex `across`/`along` as a pure module with tests; 157-b shader. **Out:** the switch (drive it from a dev-only flag or the test harness). **Key files:** `src/shared/fibres.ts` (new), `src/atlas/scene.ts`, `docs/handoff/render_preview.py`. **Verify:** side by side; a zoomed-out before/after for speckle. **Owner check:** judge the fibres.

## Phase 158 — Switch, preference, replay heat [E]
**Owner change (2026-12-24):** the switch is in Settings > Appearance only, not on the 3D pages; default Smooth.
**Goal:** Smooth/Striated on both pages, one saved choice. **In:** default Smooth [A]; replay mixes worked muscles grey to gold by heat [A]; current step fully highlighted. **Out:** a third look. **Key files:** both atlas pages, `src/shared/settings.ts`, `src/i18n/en.ts`, `tests/pages/`. **Verify:** change on one page, the other follows after reload; frame rate noted, or listed as not measured. **Owner check:** switch on both pages; check it stays smooth.

## Phase 159 — GATE: release 1.7.0 [G]
**Goal:** ship Milestone 16. **In:** typecheck once; M16 tests and guard tests; overflow and tap targets on the touched screens at 320/360/390/414/430; Classic unchanged; `docs/OWNER_CHECKLIST_1.7.0.md`; version in `package.json` and both spots in `package-lock.json`. **Out:** new work. **Verify:** checklist exists, version 1.7.0, gaps listed. **Owner check:** run the checklist on iPhone and Android.

## MILESTONE 17 — History, tracker, Deload/Cut, smart trimming, daily cardio (160-169)
Spec: `docs/MILESTONE_17_PLAN.md` (binding: fully customisable, no clutter). One phase per session.

## Phase 160 — Freeze rules and layouts [D]
**Goal:** Freeze the M17 rules, data shapes and screen layouts. No code. **In:** Sections 1-5 and 8 of the plan; extend `API_CONTRACTS.md`; re-check the code facts; `docs/design/M17_MOCKUPS.md` for every new screen and Customise sheet. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 160. **Owner check:** Owner approves the mockups.

## Phase 161 — History pages [E]
**Goal:** History home, then month, week and day pages. **In:** Plan 3.1 including calendar intensity grading (4 gold levels by volume); keep replay, AI review and old links. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 161. **Owner check:** Find an old workout in a few taps.

## Phase 162 — All workouts [E]
**Goal:** Searchable, filterable list of every workout. **In:** Plan 3.1: search, routine and routine-day filters, opening-view choice. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 162. **Owner check:** Filter one routine day.

## Phase 163 — Routine tracker [E]
**Goal:** Compare each routine day week by week. **In:** Plan 3.2 with its Customise sheet. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 163. **Owner check:** Compare two Push days.

## Phase 164 — Deload and Cut switch [E]
**Goal:** Turn a phase on or off for any routine. **In:** Plan 3.3: switch, tags, auto-end, Customise sheet. Fix `parseMeta`. No trimming yet. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 164. **Owner check:** Start and stop both.

## Phase 165 — Set trimming and progression safety [E]
**Goal:** Phases change the started session, never the routine. **In:** Plan 3.3 percentages, 3.4. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 165. **Owner check:** Routine same after; next normal week not light.

## Phase 166 — Smart trimmer [E]
**Goal:** Pure rules deciding which sets to cut, with reasons. **In:** Plan 3.5 signals and cut order; section 4 fixtures. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 166. **Owner check:** Read the reasons on a real routine.

## Phase 167 — Time budget and preview [E]
**Goal:** Fit a session into the chosen minutes. **In:** Plan 3.5 pace, preview, edit, undo. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 167. **Owner check:** Try 30, 45, 60 minutes.

## Phase 168 — Daily cardio [E]
**Goal:** Planned cardio on training and rest days. **In:** Plan 3.6 with its Customise sheet. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 168. **Owner check:** One training day and one rest day.

## Phase 169 — GATE: release 1.8.0 [G]
**Goal:** Ship Milestone 17. **In:** Typecheck, M17 and guard tests, baseline comparison, overflow and tap targets, `docs/OWNER_CHECKLIST_1.8.0.md`, version in `package.json` and both spots in `package-lock.json`. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 169. **Owner check:** Run the checklist on iPhone and Android.

## MILESTONE 18 — Straight and clear (170-184)

Spec: `docs/MILESTONE_18_PLAN.md`. Premium only. Planned 2026-12-25, nothing built.

## Phase 170 — Freeze rules and layouts [D]
**Goal:** Decide everything the [E] phases need. **In:** Mockups for headers, Today note, replay colours, combine suggestion, tracker charts; freeze match numbers and link storage. Docs only. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 170. **Owner check:** Approve the mockups.

## Phase 171 — Checker sees the real problems [E]
**Goal:** The checker catches what the owner saw. **In:** Plan F6: header alignment rule, recovery-warning state, tips on and off, larger text. No app change. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 171. **Owner check:** Report lists the Today and header faults.

## Phase 172 — Headers [E]
**Goal:** Matching header buttons everywhere. **In:** Plan 3.1. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 172. **Owner check:** Back, Customise and i line up, tips on and off.

## Phase 173 — Today card [E]
**Goal:** No broken words, no duplicate buttons. **In:** Plan 3.2. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 173. **Owner check:** Warning day on your phone.

## Phase 174 — Sweep A [E]
**Goal:** Symmetry and declutter. **In:** Plan 3.3 for Today, Train, routines, session, history. Split 174-a / 174-b if long. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 174. **Owner check:** Walk those pages.

## Phase 175 — Sweep B [E]
**Goal:** Symmetry and declutter. **In:** Plan 3.3 for Body, Library, exercise, progress, Me, settings, all sheets. Split if long. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 175. **Owner check:** Walk those pages.

## Phase 176 — Opening animation always plays [E]
**Goal:** Battery and power mode never stop it. **In:** Plan 3.4 and F7. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 176. **Owner check:** Turn battery saver on, open the app.

## Phase 177 — Replay colours [E]
**Goal:** Current muscle is unmistakable. **In:** Plan 3.5, F4a, F4b. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 177. **Owner check:** Play a replay in 3D and 2D.

## Phase 178 — 3D repair [E]
**Goal:** No torn patches, specks or slit. **In:** Plan 3.6 (178), F3. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 178. **Owner check:** Light obliques, chest, abs.

## Phase 179 — Real abs and internal oblique [E] (may be BLOCKED)
**Goal:** Replace two made-up shapes. **In:** Plan 3.6 (179). **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 179. **Owner check:** Light abs; read Credits.

## Phase 180 — Day matching rules [E]
**Goal:** Find similar days. **In:** Plan 3.7 pure logic with the section 4 fixtures. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 180. **Owner check:** None (tests).

## Phase 181 — Suggest and confirm [E]
**Goal:** Combined tracking the person approves. **In:** Plan 3.7 screens and storage. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 181. **Owner check:** Combine two days, then separate.

## Phase 182 — Tracker charts and map [E]
**Goal:** Better overview. **In:** Plan 3.8 charts. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 182. **Owner check:** Open a tracked day.

## Phase 183 — Tracker from History [E]
**Goal:** Reachable from History. **In:** Plan 3.8 access. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 183. **Owner check:** Get there in two taps.

## Phase 184 — GATE: release 1.9.0 [G]
**Goal:** Ship Milestone 18. **In:** Typecheck, M18 and guard tests, symmetry report against the baseline, owner checklist, version in package.json and both spots in package-lock.json. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 184. **Owner check:** Run the checklist on your phone.

# Milestone 19: Bring your own AI (Phases 185-195)

Spec: `docs/MILESTONE_19_PLAN.md`. Planned 2026-12-26, nothing built.

**STRICT UI RULE (binding): every UI change must be decluttered and symmetrical everywhere, as in Milestone 18. Follow plan section 2a; a phase with a screen change is not DONE without that check.**

## Phase 185 — Freeze the plan code and screens [D]
**Goal:** Freeze the plan code and screens. **In:** Exact SFAI1 grammar, prompt wording, screens, undo storage, sample codes. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 185. **UI:** plan section 2a applies, strictly. **Owner check:** Approve the mockups and prompt wording.

## Phase 186 — Machine switches and modes [E]
**Goal:** Machine switches and modes. **In:** Plan 3.3. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 186. **UI:** plan section 2a applies, strictly. **Owner check:** Switch machines off; Library is unchanged.

## Phase 187 — Prompt builder [E]
**Goal:** Prompt builder. **In:** Plan 3.2, 3.8, 3.9, pure rules only. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 187. **Owner check:** Nothing to check.

## Phase 188 — Build with AI screen [E]
**Goal:** Build with AI screen. **In:** Plan 3.1 up to Copy prompt. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 188. **UI:** plan section 2a applies, strictly. **Owner check:** Paste into a chatbot; does it ask questions and return the code?

## Phase 189 — Read and check the code [E]
**Goal:** Read and check the code. **In:** Plan 3.4, 3.5, pure rules only. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 189. **Owner check:** Nothing to check.

## Phase 190 — Paste, preview, add routine [E]
**Goal:** Paste, preview, add routine. **In:** Plan 3.1, 3.5, custom exercises. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 190. **UI:** plan section 2a applies, strictly. **Owner check:** Import a real chatbot plan.

## Phase 191 — Muscle map preview [E]
**Goal:** Muscle map preview. **In:** Plan section 4, map. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 191. **UI:** plan section 2a applies, strictly. **Owner check:** Custom exercises light the right muscles.

## Phase 192 — Change a routine and undo [E]
**Goal:** Change a routine and undo. **In:** Plan 3.7. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 192. **UI:** plan section 2a applies, strictly. **Owner check:** Change a routine, then undo.

## Phase 193 — QR input [E]
**Goal:** QR input. **In:** Plan 3.6. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 193. **UI:** plan section 2a applies, strictly. **Owner check:** Scan a QR holding a sample code.

## Phase 194 — Gym photo and weekly coach [E]
**Goal:** Gym photo and weekly coach. **In:** Plan section 4, the last two. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 194. **UI:** plan section 2a applies, strictly. **Owner check:** Try both with a chatbot.

## Phase 195 — GATE: release 1.10.0 [G]
**Goal:** GATE: release 1.10.0. **In:** Typecheck, symmetry report for all M19 screens, M19 and guard tests (the 1.9.0 version guard must allow later versions), owner checklist, version in package.json and both spots in package-lock.json. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 195. **UI:** plan section 2a applies, strictly. **Owner check:** Run the checklist on your phone.

# Milestone 20: Spectate and compare (Phases 196-207)

Spec: `docs/MILESTONE_20_PLAN.md`. Planned 2026-12-27, nothing built. Starts after Phase 195 (owner 2026-12-27: not a blocker; both gates run after this milestone).

**STRICT UI RULE (binding): every UI change must be decluttered and symmetrical everywhere (plan section 2a); a screen phase is not DONE without that check.**

## Phase 196 — Freeze contract and layouts [D]
**Goal:** Freeze contract and layouts. **In:** Plan section 3; `contract/spectate.md`, feature key `spectate`, version 1.2.0, the same bytes in both zips. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 196. **UI:** plan section 2a applies, strictly. **Owner check:** Approve the mockups and what is visible.

## Phase 197 — Server (ADMIN zip) [E]
**Goal:** Server (ADMIN zip). **In:** `docs/handoff/M20_SERVER.md`. Not built in this zip. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 197. **Owner check:** Deploy the functions.

## Phase 198 — Feed, encryption and privacy filter [E]
**Goal:** Feed, encryption and privacy filter. **In:** Plan 3.2, 3.3, pure rules only. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 198. **Owner check:** Nothing to check.

## Phase 199 — Invite QR and join [E]
**Goal:** Invite QR and join. **In:** Plan 3.2, 3.6 invite wording. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 199. **UI:** plan section 2a applies, strictly. **Owner check:** Scan an invite on a second phone.

## Phase 200 — Sharer publishing [E]
**Goal:** Sharer publishing. **In:** Plan 3.4. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 200. **UI:** plan section 2a applies, strictly. **Owner check:** Log a set with a spectator joined.

## Phase 201 — Spectator store and sync [E]
**Goal:** Spectator store and sync. **In:** Plan 3.4, 3.5, 3.6. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 201. **UI:** plan section 2a applies, strictly. **Owner check:** Your own data is unchanged.

## Phase 202 — Mine / theirs switch, view-only [E]
**Goal:** Mine / theirs switch, view-only. **In:** Plan 3.5. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 202. **UI:** plan section 2a applies, strictly. **Owner check:** Try to change something of theirs.

## Phase 203 — View screens A [E]
**Goal:** View screens A. **In:** Today, routines, live workout, history. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 203. **UI:** plan section 2a applies, strictly. **Owner check:** Watch a workout live.

## Phase 204 — View screens B [E]
**Goal:** View screens B. **In:** Progress, body, heatmap, library, Me. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 204. **UI:** plan section 2a applies, strictly. **Owner check:** Compare with the sharer's phone.

## Phase 205 — Manage and end links [E]
**Goal:** Manage and end links. **In:** Plan 3.6; limit of 5. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 205. **UI:** plan section 2a applies, strictly. **Owner check:** Remove, rejoin, leave.

## Phase 206 — Compare [E]
**Goal:** Compare. **In:** Plan 3.7. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 206. **UI:** plan section 2a applies, strictly. **Owner check:** Compare two people.

## Phase 207 — GATE: release 1.11.0 [G]
**Goal:** GATE: release 1.11.0. **In:** Typecheck, M20 and guard tests (older version guards must allow later versions), symmetry report, two-phone checklist, version in package.json and both spots in package-lock.json. **Out:** anything outside the plan. **Key files / Verify:** plan section 6, row 207. **UI:** plan section 2a applies, strictly. **Owner check:** Run the checklist on two phones.

---
## LATER (flag exists, nothing built)
Classes/PT booking, store, leaderboards, food log + calories, Kannada/Hindi, extra muscle detail (neck split, serratus on the map), exercise video hosting, share cards, wearables. **Parked:** native wrapper (Capacitor + SQLite) for Android and iOS, see `docs/RECOVERY_PLAN.md` section 12.
