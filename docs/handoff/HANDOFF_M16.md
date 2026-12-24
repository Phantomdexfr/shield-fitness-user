# Handoff: plan Milestone 16 (written 2026-12-24)

## Your job (next session)
PLANNING ONLY. Update the docs with Milestone 16 and its phases. Do not change app code. The owner starts the phases in later sessions.
Follow CLAUDE_MUST_READ.md (append/edit in place; one phase per free-plan session).
- New: docs/MILESTONE_16_PLAN.md
- Append: PHASES.md, PHASE_STATUS.md (planned note; next phase 151), CLAUDE_MUST_READ.md banner if following the M13-M15 pattern

## State
App 1.6.0, last done Phase 150. The previous session changed no app code and no existing doc; it only added docs/handoff/.
Nothing was run or tested (no typecheck, tests or dev server). Findings are from reading code.

## Owner requests
1. Muscle look: keep Smooth AND add Striated (aggressive fibre pattern on tap), switchable. Mechanics are fine. Preview: striation-preview.png
2. Exercise counter always shows 1/x
3. Non-3D replay does not turn to the back by itself
4. 2D muscle map neck is a plain box
5. 3D lats inaccurate: use the lats from the previously extracted body model
6. Muscle badge bottom sheet: text overflows, non-uniform, cluttered
7. Bottom sheets only drag from the top bar; should drag from anywhere, premium feel
8. Research other improvements, plan next milestone and phases

## Findings
1. src/pages/session/SessionPage.tsx ~322-331 sorts done items to the end, so the open item is index 0; FocusHead gets n=vis+1 (~449). Also src/pages/session/FocusParts.tsx, string fx.pos. Fix: number by original programme position, keep the sort for prev/next.
2. src/pages/atlas/RecapPlayerPage.tsx line 71: view starts 'front', only the user toggle sets it. Fix: derive from the current step's muscle ids (bands(recap, step)) with viewsOf from src/ui/body, as ExercisePage does.
3. src/ui/body/figures/{maleFront,maleBack,femaleFront,femaleBack}.ts: unit *:neck:1 is the WHOLE body outline clipped by a polygon. Fix: real neck paths. Figures come from scripts/extract-body-figures.mjs (change there too); a unit test expects 124 units.
4. public/atlas/meta.json "fit" table (fit.bin) holds generated approximations: Latissimus dorsi X6/X7, X8/X9. src/atlas/atlas.json latissimus_dorsi shape "fitted". Fix: real meshes, shape "model", remove the fitted note.
5. src/pages/badges/BadgesPage.tsx ~52-118 MuscleSheet: up to ~10 free paragraphs, .sf-bd__row without width rules (src/ui/styles/body.css 158-176), button not in the Sheet footer prop. Overflow NOT reproduced visually. Fix: header, equal stat tiles, uniform rows, pinned footer.
6. src/ui/components/Overlay.tsx PremiumSheet ~120-240: pointer handlers only on .sf-sheet__grip (ClassicSheet too); release logic in components/motion.ts; CSS premium/sheets.css. Fix: drag from header, and from body when scrollTop is 0 and moving down; skip inputs, wheels, sliders, horizontal scrollers; handle pointercancel/touch-action. Keep a close button. Premium only. This overrides M15's "no new gestures" owner rule: record it.
7. src/atlas/scene.ts: gold additive, transparent ShaderMaterial. Striated needs an opaque lit material + per-muscle fibre direction (fan muscles pec/delt/lat/trap angle around the insertion; others follow the principal axis; abs vertical; ivory tendon ends; dark seams). Add a preference. Premium only.

## Lat mesh source (in this folder)
zanatomy_meshes.json + zanatomy_meshes.bin: lats plus other muscles to align with (higher detail extraction).
Per entry: v = byte offset, nv*3 int16, divide by 60000; i = byte offset, ni uint16 indices.
Origin: github.com/LluisV/Z-Anatomy, Resources/Models/FBX/MuscularSystem100.fbx. Licence CC BY-SA 4.0: attribution in Credits and share-alike (owner to accept; Credits already has an open BodyParts3D licence question).
Alignment: a crude per-axis bounding-box fit over 11 shared muscles to public/atlas/body.bin gave scale ~1.66/1.71/1.59, median error 3-12 mm, max 37 mm. Needs proper registration.
Atlas body.bin decode: gzip; int16 positions, (q+32767)*scale+lo (meta.json body).

## Proposed phases (not yet approved)
151 counter + 2D auto-turn [E]; 152 neck [E]; 153 drag-anywhere sheets [E]; 154 badge sheet [E]; 155 new lats [E]; 156 solid material [E]; 157 striations + Smooth/Striated switch [E]; 158 release gate [G]. Split any that will not fit one session.

## Open owner decisions (record as [A] if unanswered)
- Counter: exercise position (suggested) or number finished
- Default look: Smooth (suggested)
- Accept CC BY-SA 4.0 for the lat meshes

## Candidates for Milestone 17
- Weight suggestions: src/shared/engine/overload.ts and setting training.overloadMode exist; no page was found importing the engine (verify)
- 3D muscle highlight on the Exercise page; 2D/3D switch on heatmap/recovery
- Reminders (S-04) save a choice but nothing fires
- iOS web apps have no vibration, so do not rely on haptics for rest timer alerts
- Anatomy View palette.json uses purple/pink, against UI_RULES

---

# VISUAL SPEC (binding): match striation-preview.png

Owner (2026-12-24): "i want exact visual as you shown in image", for BOTH the 3D page (AtlasPage) and the replay page (RecapPlayerPage, 3D mode).
This replaces finding 7 and phases 156-157 above where they differ.

## What this means
- BOTH looks in the image are new: Smooth = the image's left half (solid, lit, gold/grey), NOT today's see-through hologram. Striated = right half.
- [A] The two looks replace the hologram in Premium (no third option). Classic stays unchanged. Confirm with the owner.
- No flicker, scanlines, sweep or additive glow in either look (the image has none).
- Both pages use src/atlas/scene.ts createScene, so build it once there. Put the Smooth/Striated switch on both pages, sharing one saved preference.

## Source of truth
render_preview.py (this folder) draws the image from the app's own public/atlas/body.bin + fit.bin. No Z-Anatomy data was used for it.
Run from anywhere: `python3 render_preview.py` (needs numpy, Pillow) -> striation-rerender.png. Where this text and the script differ, the script wins.

## Colours (put in tokens: no hex outside tokens). Output as raw sRGB, no gamma or tone mapping
| Use | Hex | RGB |
|---|---|---|
| Highlighted muscle | #DEAA30 | 222,170,48 |
| Other muscle | #4A4844 | 74,72,68 |
| Tendon ends (striated, highlighted only, 55% mix) | #F7EBC3 | 247,235,195 |
| Background | #0D0C0A | 13,12,10 |
| Rim, highlighted | | 150,110,30 |
| Rim, other | | 95,78,35 |

## Lighting (view space, so the light stays put while the body rotates)
- L = normalize(-0.45, 0.60, 0.66); flip normals that face away
- diffuse = clamp(dot(N2,L)); spec = clamp(dot(N2, normalize(L+(0,0,1))))^28; rim = (1 - clamp(N.z))^2.5 (rim uses the unbumped N)
- colour = base*(0.16 + 0.95*diffuse)*groove + spec*(150 highlighted, 55 other)*(1,0.92,0.7) + rim*rimColour
- Opaque, depth write on, no transparency

## Fibres: per-vertex attributes (compute once at load, per mesh)
Gives `across` (metres-like, sets stripe spacing) and `along` (0..1 origin to end).
- Fan muscles (pectoralis major, deltoid, latissimus, trapezius): group all meshes of that name on the same side; anchor = mean of the extreme 1/30 (+3) vertices:
  - deltoid: lowest y; across = atan2(d.z, d.x)*0.055
  - pec, lats: largest |x|; across = atan2(d.y, |d.x|)*0.11
  - trapezius: smallest |x|; same formula
  - d = vertex - anchor; along = |d|
- Others: PCA of the mesh; x,y,z = coordinates on the 3 axes; across = atan2(z,y)*max(std(y),0.008)*1.4; along = x
- Rectus abdominis: across = vertex.x, along = vertex.y
- Then normalise along to 0..1 per mesh

## Fibres: per pixel (striated only)
- wob = sin(along*9 + across*140)*0.9
- r1 = |sin(across*PI/0.0085 + wob)|; r2 = |sin(across*PI/0.0031 + wob*2.3)|
- height = r1^0.45*0.8 + r2^0.6*0.2
- tendon = clamp((|along-0.5| - 0.37)/0.12)
- amp = (1.0 highlighted, 0.22 other) * (1 - 0.7*tendon); amp = 0 in Smooth
- groove = 1 - amp*(1-height)*0.6
- N2 = normalize(N + (-gx, -gy_up, 0)*amp*4.5), where gx, gy_up = change in height per PREVIEW pixel. Preview scale = 2308 px per metre, so in GLSL:
  gx = dFdx(height) / (length(dFdx(viewPos))*2308.0); same for y with dFdy. Ignore |gradient| > 0.5.

## Seams
Pixels on the border between two muscle meshes are multiplied by 0.45 (about 1 CSS px wide). In WebGL: draw mesh ids to a render target and edge-detect, or an outline pass. Pick the cheaper one on a real phone.

## Which muscles light up
- 3D page: the tapped muscle(s) use the highlighted colour and full fibres; the rest stay grey (faint fibres in Striated). Nothing tapped = all grey.
- Replay page: the current step's muscles are exactly the highlighted look. [Open] how already-worked muscles look, since the image only shows on/off. Suggested: mix grey -> gold by heat level.

## Differences from the preview that are expected
- The preview is an offline front view (orthographic, centre y=1.27 m, 0.78 m visible height), rendered at 2x then downscaled. The app keeps its own camera.
- The preview shows speckle/moire on thin muscles. Fade fine ridge r2, then r1, using fwidth(across) when zoomed out. Show the owner a before/after.
- WebGL1 needs OES_standard_derivatives. Keep the 2D fallback.
- New lats (Z-Anatomy) go through the same fan rule.

## Phases for the look (replace 156-157)
- 156: solid lit material = Smooth, on both pages; seams; colour tokens. Check: side by side with the image's left half.
- 157: fibre attributes + striated shader. Check: side by side with the right half, same framing.
- 158: Smooth/Striated switch and saved preference on both pages; replay heat look; phone performance check.
- 159: release gate (was 158).
