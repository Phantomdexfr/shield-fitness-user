# MILESTONE 16: Solid muscles and daily friction (User app Phases 151-159)

**Status: PLANNED 2026-12-24, docs only. Nothing built. Not yet approved by the owner.**
Source: the owner's requests of 2026-12-24 and `docs/handoff/HANDOFF_M16.md`. Findings come from reading 1.6.0 code and data; no app, typecheck, test or dev server was run.
Version: **1.7.0 at Phase 159** [A] (stays 1.6.0 until then). Member app only; `contract/` untouched; no new feature key.

**Binding visual spec:** the section "VISUAL SPEC" in `docs/handoff/HANDOFF_M16.md`, with `striation-preview.png` and `render_preview.py` beside it. The owner: "i want exact visual as you shown in image", on both the 3D page and the 3D replay. Where its text and the script differ, the script wins. It is not repeated here. Section 4 below adds what it does not cover.

**Rules (as Milestones 13-15):** one phase per session (split NN-a / NN-b if long); `src/shared/*` pure; tokens only, no hex outside tokens, no purple/violet/magenta/pink/cyan; strings in `src/i18n/en.ts`; no truncation; never rewrite a file; Classic is never removed or restyled; visual changes Premium only, bug fixes (151, 152) work in both styles; screenshots of seeded data at 360 and 390 px, saved outside the project; the vitest failure set unchanged.

**Change to an earlier owner rule:** Milestone 15 said "no new gestures". Request 7 (drag sheets from anywhere) overrides that for sheets only.

## 1. What the owner asked for
1. Muscle look: keep Smooth and add Striated, switchable (image).
2. Exercise counter always shows 1/x.
3. Non-3D replay does not turn to the back by itself.
4. 2D muscle map neck is a plain box.
5. 3D lats are inaccurate: use the lats from the extracted body model.
6. Muscle badge sheet: text overflows, non-uniform, cluttered.
7. Sheets drag from anywhere, not only the top bar; premium feel.
8. Research other improvements, plan the next milestone.

## 2. Findings (checked against code 2026-12-24)
| Item | Cause |
|---|---|
| 2 counter | `SessionPage.tsx` ~322-331 sorts done items last, so the open one is index 0; `FocusHead` gets `n={vis + 1}` (~line 449). String `fx.pos`. |
| 3 replay | `RecapPlayerPage.tsx`: `view` starts `'front'` and only the person's toggle changes it. |
| 4 neck | In all four `ui/body/figures/*.ts`, unit `*:neck:1` is the whole body outline (`d` equals `outline`) cut by a six-point `clip` polygon. |
| 5 lats | `public/atlas/fit.bin` holds four generated lat meshes (L/R, 4928 and 432 vertices). `atlas.json` `latissimus_dorsi` is `shape: "fitted"`. |
| 6 badge sheet | `BadgesPage.tsx` `MuscleSheet`: up to about 10 loose paragraphs, rows without width rules (`body.css` 158-176), button not in the `footer` prop. **Overflow not reproduced.** |
| 7 sheets | `Overlay.tsx` `PremiumSheet`: pointer handlers only on `.sf-sheet__grip`. Release maths in `components/motion.ts`. |
| 1 look | `atlas/scene.ts` (used by both pages): transparent additive hologram, for Classic and Premium alike. |

## 3. Frozen design, items 2 to 7
- **Counter (151):** position among today's non-"Later" exercises in programme order, out of that total. The sorted list still drives previous/next. Finishing exercise 1 and moving on shows 2/x.
- **2D replay turn (151):** on each step, set the view from the step's muscles with `viewsOf` (`ui/body`), as `ExercisePage` does. One muscle: its first view. Several: the view holding most of them, front on a tie. The person's toggle holds until the step changes.
- **Neck (152):** hand-drawn neck paths (SCM and upper trapezius shape) for the four figures, as an override in `scripts/extract-body-figures.mjs` so a re-run keeps them. Same unit ids; 124 units stays. The source art only has the clipped outline, so show the owner before/after for all four.
- **Drag anywhere (153), Premium only:** drag from the header, and from the body when its `scrollTop` is 0 and the finger moves down. Never start on inputs, wheels, sliders, sideways scrollers, or the 3D canvas. A tap stays a tap. The body scrolls natively, so pointer events get cancelled once it scrolls: use a non-passive `touchmove` with `preventDefault` for the body case, handle `pointercancel`. Keep the close button, footer, detents and backdrop guard. Classic sheet untouched.
- **Badge sheet (154), Premium only:** reproduce first with seeded data (longest muscle and lift names, ranked, unranked, held, rusty) at 360 px. Then: header (crest, tier, one line), equal stat tiles (next tier, best, experience) using the Phase 145 `StatTile` rules, uniform lift rows, secondary notes grouped under one heading, "Train this" pinned in `footer`. Nothing the sheet says today is dropped.

## 4. The look: what the visual spec does not cover
1. **Deep muscles [A].** Opaque surfaces hide muscles under others (transversus, internal oblique, multifidus, rhomboids, rotator cuff and more). Today they show through. A selected or current-step muscle that is deep is drawn on top; Phase 156 lists which ids count as deep.
2. **Skin, floor rings and cone [A].** The image has none, so Premium solid looks draw none. Classic keeps them.
3. **Look choice in code [A].** `createScene` takes `look: 'holo' | 'smooth' | 'striated'`. Classic passes `holo` (today's shader, unchanged). Premium is decided by `ux.surfaces`.
4. **Angle wrap (157).** `across` uses `atan2`, so triangles straddling the wrap interpolate through the whole range: 123 of 1250 on a rectus femoris, about 50-65 per biceps head. This is a likely cause (not proven) of the speckle on thin muscles. Try fixing the wrap before fading ridges, and show the owner before/after.
5. **WebGL1:** enable the derivatives extension on the material; if unavailable, Striated falls back to Smooth.

## 5. Lats (155)
- Source: `docs/handoff/zanatomy_meshes.{json,bin}` (lats 2379 vertices, 4746 triangles per side, plus 11 neighbours for alignment). Format is in the handoff.
- The handoff's bounding-box fit had max error 37 mm: do a proper registration (similarity or affine ICP on the shared muscles), record median and max error, and check front, back and side that lats neither poke through nor float.
- **Cache trap:** `src/sw.ts` serves `atlas/` `CacheFirst` by URL, so a changed `fit.bin` under the same name never reaches installed phones. Publish under new names (`fit2.bin`, `meta2.json`), update `MODEL_FILES` and the size figure in `atlas/env.ts`, and both pages' loaders.
- `scripts/extract-atlas-model.mjs` copies the prototype's blobs byte for byte and would undo the change: add a separate merge script that runs after it. `render_preview.py` reads the old names: update it too.
- Also: `atlas.json` shape `model`; `atlas.fittedNote`; `atlas/credits.ts` (drop lats from "Fitted models", add Z-Anatomy, CC BY-SA 4.0, and say the meshes were modified); counts in `tests/atlas/atlas.test.ts` and the validator.
- **Licence gate:** the Z-Anatomy repository states CC BY-SA 4.0 (checked 2026-12-24). Share-alike would apply to the adapted model files. Do not ship these meshes without the owner's yes. Without it, skip 155; the look phases do not depend on it. This is not legal advice.

## 6. Owner answers needed ([A] = used if unanswered)
| Question | [A] |
|---|---|
| Counter: which exercise you are on, or how many are done? | which one you are on |
| Do Smooth and Striated replace the see-through hologram in Premium (no third option)? Classic keeps it. | yes |
| Default look | Smooth |
| Replay: how do already-worked muscles look? | grey mixed toward gold by work done |
| Accept CC BY-SA 4.0 for the new lats? | **no default: 155 waits for a yes** |
| Deep muscles drawn on top when selected? | yes |

## 7. Phases
| # | Type | Title | Key files | Verify |
|---|---|---|---|---|
| 151 | E | Counter and 2D replay turn | `SessionPage.tsx`, `RecapPlayerPage.tsx` | tests: counter after done/later/skip; back muscles turn the figure |
| 152 | E | Neck shapes | `extract-body-figures.mjs`, `ui/body/figures/*` | 124 units test; before/after of 4 figures |
| 153 | E | Drag sheets from anywhere | `Overlay.tsx`, `components/motion.ts`, `premium/sheets.css` | pure tests for "may this start a drag"; browser touch run |
| 154 | E | Muscle badge sheet | `BadgesPage.tsx`, premium css | no sideways overflow at 320/360/390; screenshots |
| 155 | E | New lats (155-a register and build files, 155-b wire in, credits, tests) | section 5 | error figures; views from 3 sides; licence yes recorded |
| 156 | E | Smooth solid look on both pages (156-a material and tokens, 156-b seams) | `atlas/scene.ts`, both pages, `tokens.css` | side by side with the image's left half; Classic unchanged |
| 157 | E | Striated look (157-a fibre attributes, pure + tests, 157-b shader) | new `shared/fibres.ts`, `atlas/scene.ts` | side by side with the right half, same framing |
| 158 | E | Smooth/Striated switch, saved preference, replay heat look | both pages, `shared/settings.ts` | one preference drives both; frame rate noted |
| 159 | G | Gate, release 1.7.0 | version, `docs/OWNER_CHECKLIST_1.7.0.md` | checklist includes phone checks |

Order: 151-154 are independent quick wins. 155 before 157 so fibres are checked on the final lats. 156 -> 157 -> 158 in order.

## 8. Candidates for Milestone 17 (not planned)
- 3D muscle highlight on the Exercise page; 2D/3D switch on heatmap and recovery.
- Reminders (S-04) save a choice but nothing fires.
- Do not rely on vibration for the rest timer: iOS web apps have none.
- Anatomy View `palette.json` uses purple/pink, against `UI_RULES`.
- Make weight suggestions easier to notice, if the owner has not seen them. Correction to the handoff: the engine **is** used (`data/repos/logger.ts` calls `overload()` for the logger), so this is not a missing feature.

## 9. Not verified
Nothing was run. Not checked: the badge overflow, real-thumb sheet dragging, iPhone Safari, frame rate of the solid and striated looks on a real phone, seam cost, lat registration.
