// Phase 60: the three.js scene. This is the ONLY file that imports `three`; the page loads it with a dynamic import(),
// so three.js, the shader and OrbitControls are one lazy chunk that standalone users never download unless they open /atlas.
// Gold hologram: fresnel rim, scanlines, flicker, additive blend (an adaptation of the prototype's ideas, no cyan).
// Phase 156: `look` picks that hologram (Classic) or a solid lit surface (Premium, docs/handoff/render_preview.py).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEEP_UNITS, MIDLINE_MESHES, TUCK, UNDER_UNITS, midlineOwner, midlineStrip, tuckBehind, type SceneSettings } from './logic';
import { fibreAttributes } from '../shared/fibres';

export type ViewName = 'front' | 'back' | 'side';
/** `striated` is `smooth` plus fibre ridges and tendon ends (Phase 157); it needs shader derivatives, else it draws smooth. */
export type AtlasLook = 'holo' | 'smooth' | 'striated';
interface Table { lo: number[]; scale: number[]; meshes: Array<{ id: string; k: string; s: string; v: number; t: number; po: number; io: number }> }

export interface SceneOptions {
  host: HTMLElement;
  look: AtlasLook;
  /** Fetches a model file; the page owns progress and cancel. */
  fetchBuffer: (file: 'body.bin' | 'fit3.bin') => Promise<ArrayBuffer>;
  meta: { body: Table; fit: Table };
  settings: SceneSettings;
  /** unit id -> mesh keys, from atlas.json. Meshes of a unit light up together. */
  units: Array<{ muscleId: string; meshKeys: string[] }>;
  onPick: (unitId: string | null) => void;
  onContextLost: () => void;
  signal: AbortSignal;
}
export interface AtlasScene {
  select: (unitId: string | null, fly?: boolean) => void;
  view: (v: ViewName | 'reset') => void;
  /** Phase 130-a: shade units by load, unit id -> 0..1 (null clears it). Units not listed read as untouched. */
  setHeat: (heat: Record<string, number> | null) => void;
  /** Phase 177, solid looks only: `now` units gold, `earlier` units bronze, the rest grey (whatever is selected). */
  setReplay: (look: { now: readonly string[]; earlier: readonly string[] } | null) => void;
  /** Phase 130-a: light several units together and fly to them (the recap stops). */
  focusUnits: (unitIds: string[]) => void;
  /** Phase 130-a: back to the whole body, nothing lit; the shading stays. */
  overview: () => void;
  setSettings: (s: SceneSettings) => void;
  dispose: () => void;
}

const css = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'gold';

const VS = `varying vec3 vW;varying vec3 vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = `varying vec3 vW;varying vec3 vN;uniform float uT,uF,uI,uRim,uHatch,uPulse,uScan;uniform vec3 uC,uR;
void main(){vec3 V=normalize(cameraPosition-vW);vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
 float nv=abs(dot(N,V));float fr=pow(1.-nv,2.3);
 float scan=.5+.5*sin(vW.y*420.-uT*2.6*uF);
 float sweep=smoothstep(.985,1.,sin(vW.y*3.1-uT*.9*uF));
 float fl=1.-uF*(.07*sin(uT*41.)+.06*step(.985,fract(sin(floor(uT*9.)*91.3)*437.58)));
 float pul=1.+uPulse*uF*.35*sin(uT*4.2);
 float fill=uI*(.30+.70*scan)*(.55+.45*nv)*uScan+uI*.45*(1.-uScan);
 vec3 col=(uC*(fill+sweep*.35*uI)+uR*fr*uRim)*pul*fl;
 float h=step(.5,fract((gl_FragCoord.x+gl_FragCoord.y)/5.));col*=mix(1.,.28+.72*h,uHatch);
 gl_FragColor=vec4(col,1.);}`;

/* Phase 156: the solid look. Light is fixed in view space, so it stays put while the body turns. Raw sRGB out, no tone mapping. */
const SOLID_VS = `varying vec3 vN;
#ifdef STRIATED
attribute vec2 aFib;varying vec2 vFib;varying vec3 vPos;
#endif
void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);
#ifdef STRIATED
 vFib=aFib;vPos=mv.xyz;
#endif
 gl_Position=projectionMatrix*mv;}`;
/* Phase 157: the STRIATED parts follow "Fibres: per pixel" in docs/handoff. The height gradient is per preview pixel (2308 per
   metre of screen plane, as render_preview.py measures it). Added: when zoomed out each ridge set fades to its mean height
   (fine first), so it cannot shimmer and the brightness stays the same. */
const SOLID_FS = `varying vec3 vN;uniform float uHi,uDone,uId;uniform vec3 uBase,uBaseDone,uBaseHi,uRim,uRimHi,uSpec;
#ifdef STRIATED
varying vec2 vFib;varying vec3 vPos;uniform vec3 uTendon;
float ridge(float phase,float wob,float power,float mean,float period,float px){
 return mix(mean,pow(abs(sin(phase*3.14159265/period+wob)),power),1.-smoothstep(period/3.5,period/2.,px));}
float heightAt(vec2 f,float px){float wob=sin(f.y*9.+f.x*140.)*.9;
 return ridge(f.x,wob,.45,.7796,.0085,px)*.8+ridge(f.x,wob*2.3,.6,.7319,.0031,px)*.2;}
#endif
void main(){vec3 N=normalize(vN);if(N.z<0.)N=-N;
 float tint=max(uHi,uDone*.5); // fibre depth: earlier muscles show half; only gold ones get the bright rim and shine
 vec3 base=mix(mix(uBase,uBaseDone,uDone),uBaseHi,uHi);float groove=1.;vec3 Nb=N;
#ifdef STRIATED
 float ac=vFib.x,al=vFib.y,px=fwidth(ac);
 float height=heightAt(vFib,px);
 float tendon=clamp((abs(al-.5)-.37)/.12,0.,1.);
 float amp=mix(.22,1.,tint)*(1.-tendon*.7);
 base=mix(base,uTendon,tendon*.55*uHi);
 groove=1.-amp*(1.-height)*.6;
 // A centred difference, like the script: dFdx(height) itself is one-sided and speckles the sharp groove bottoms.
 vec2 dx=dFdx(vFib),dy=dFdy(vFib);
 float gx=(heightAt(vFib+dx,px)-heightAt(vFib-dx,px))*.5/max(length(dFdx(vPos).xy)*2308.,1e-6);
 float gy=(heightAt(vFib+dy,px)-heightAt(vFib-dy,px))*.5/max(length(dFdy(vPos).xy)*2308.,1e-6);
 if(abs(gx)>.5)gx=0.;if(abs(gy)>.5)gy=0.;
 Nb=normalize(N+vec3(-gx,-gy,0.)*amp*4.5);
#endif
 vec3 L=normalize(vec3(-.45,.6,.66));vec3 H=normalize(L+vec3(0.,0.,1.));
 float dif=clamp(dot(Nb,L),0.,1.);float spec=pow(clamp(dot(Nb,H),0.,1.),28.);float rim=pow(1.-clamp(N.z,0.,1.),2.5);
 vec3 col=base*(.16+.95*dif)*groove+uSpec*spec*mix(55./255.,150./255.,uHi)+mix(uRim,uRimHi,uHi)*rim;
 gl_FragColor=vec4(col,uId);}`;

/* Seams: the solid pass writes each mesh's id into alpha (0 = background); this full-screen pass darkens the border pixels.
   One geometry pass plus one quad, instead of a second geometry pass for outlines. */
const SEAM_VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const SEAM_FS = `varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uStep;
void main(){vec4 c=texture2D(tMap,vUv);
 float l=texture2D(tMap,vUv-vec2(uStep.x,0.)).a;float u=texture2D(tMap,vUv+vec2(0.,uStep.y)).a;
 float seam=step(.001,c.a)*step(.002,max(abs(c.a-l),abs(c.a-u)));
 gl_FragColor=vec4(c.rgb*mix(1.,.45,seam),1.);}`;

async function gunzip(buf: ArrayBuffer): Promise<ArrayBuffer> {
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function createScene(o: SceneOptions): Promise<AtlasScene> {
  const gold = new THREE.Color(css('--gold-400'));
  const goldHi = new THREE.Color(css('--gold-200'));
  const ivory = new THREE.Color(css('--text'));
  const solid = o.look !== 'holo';
  const bg = new THREE.Color(css(solid ? '--bg-base' : '--bg-void'));
  const token = (name: string) => ({ value: new THREE.Color(css(name)) });
  const paint = { uBase: token('--atlas-muscle'), uBaseDone: token('--atlas-done'), uBaseHi: token('--atlas-hot'), uRim: token('--atlas-rim'), uRimHi: token('--atlas-rim-hot'), uSpec: token('--atlas-spec'), uTendon: token('--atlas-tendon') };

  const renderer = new THREE.WebGLRenderer({ antialias: !solid && o.settings.pixelRatio > 1, alpha: false, premultipliedAlpha: !solid });
  renderer.setClearColor(bg, solid ? 0 : 1); // solid: alpha 0 marks the background for the seam pass
  const el = renderer.domElement;
  el.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  el.setAttribute('role', 'img');
  o.host.appendChild(el);

  const striated = o.look === 'striated' && (renderer.capabilities.isWebGL2 || renderer.extensions.has('OES_standard_derivatives'));

  // Solid looks draw into a target first (antialiased there, on WebGL2), then the seam pass puts it on screen.
  const target = solid ? new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, samples: o.settings.pixelRatio > 1 ? 4 : 0 }) : null;
  const seamStep = new THREE.Vector2(1, 1);
  const seamScene = new THREE.Scene();
  const seamCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const extras: Array<{ dispose: () => void }> = [];
  if (target) {
    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({ uniforms: { tMap: { value: target.texture }, uStep: { value: seamStep } }, vertexShader: SEAM_VS, fragmentShader: SEAM_FS, depthTest: false, depthWrite: false });
    seamScene.add(new THREE.Mesh(geo, mat));
    extras.push(target, geo, mat);
    renderer.autoClear = false;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 30);
  camera.position.set(0, 0.95, 3.1);
  const controls = new OrbitControls(camera, el);
  controls.target.set(0, 0.9, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.minDistance = 0.5;
  controls.maxDistance = 5;
  controls.screenSpacePanning = true;
  let settings = o.settings;
  const applySettings = () => {
    renderer.setPixelRatio(settings.pixelRatio);
    controls.autoRotate = settings.autoRotate;
    controls.autoRotateSpeed = 0.7;
    UF.value = settings.flicker ? 1 : 0;
    resize();
  };

  const UT = { value: 0 };
  const UF = { value: settings.flicker ? 1 : 0 };
  const makeMat = () =>
    solid
      ? new THREE.ShaderMaterial({ uniforms: { uHi: { value: 0 }, uDone: { value: 0 }, uId: { value: 1 }, ...paint }, vertexShader: SOLID_VS, fragmentShader: SOLID_FS, side: THREE.DoubleSide, defines: striated ? { STRIATED: '' } : {}, extensions: { derivatives: striated } })
      : new THREE.ShaderMaterial({
      uniforms: { uT: UT, uF: UF, uC: { value: gold.clone() }, uR: { value: ivory.clone() }, uI: { value: 0.2 }, uRim: { value: 0.9 }, uHatch: { value: 0 }, uPulse: { value: 0 }, uScan: { value: 1 } },
      vertexShader: VS,
      fragmentShader: FS,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  const occMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: THREE.DoubleSide });

  const group = new THREE.Group();
  scene.add(group);
  const byKey = new Map<string, THREE.Mesh[]>();
  const pickables: THREE.Mesh[] = [];
  const owners = new Map<string, string>();
  const keysOf = new Map<string, string[]>();
  for (const u of o.units) {
    keysOf.set(u.muscleId, u.meshKeys);
    for (const k of u.meshKeys) owners.set(k, u.muscleId);
  }
  const disposables: Array<{ dispose: () => void }> = [renderer, occMat, ...extras];
  const deepKeys = new Set([...DEEP_UNITS].flatMap((u) => keysOf.get(u) ?? []));
  const underKeys = new Set([...UNDER_UNITS].flatMap((u) => keysOf.get(u) ?? []));
  let meshNo = 0;

  async function unpack(buf: ArrayBuffer, table: Table) {
    const raw = await gunzip(buf);
    const { lo, scale: sc } = table;
    for (const m of table.meshes) {
      if (solid && m.k === 'Skin') continue; // the solid looks draw no skin
      const q = new Int16Array(raw, m.po, m.v * 3);
      const idx = new Uint16Array(raw, m.io, m.t);
      const p = new Float32Array(m.v * 3);
      for (let i = 0; i < m.v; i++) {
        p[i * 3] = (q[i * 3]! + 32767) * sc[0]! + lo[0]!;
        p[i * 3 + 1] = (q[i * 3 + 1]! + 32767) * sc[1]! + lo[1]!;
        p[i * 3 + 2] = (q[i * 3 + 2]! + 32767) * sc[2]! + lo[2]!;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.computeVertexNormals();
      g.computeBoundingBox();
      disposables.push(g);
      const mesh = new THREE.Mesh(g, makeMat());
      disposables.push(mesh.material as THREE.Material);
      mesh.userData = { key: m.k, id: m.id, side: m.s };
      if (solid) (mesh.material as THREE.ShaderMaterial).uniforms.uId!.value = ((meshNo++ % 254) + 1) / 255;
      group.add(mesh);
      if (m.k === 'Skin') {
        const u = (mesh.material as THREE.ShaderMaterial).uniforms;
        u.uI!.value = 0.015;
        u.uRim!.value = 0.22;
        mesh.renderOrder = 0;
        mesh.raycast = () => {};
        continue;
      }
      mesh.renderOrder = 2;
      if (!solid) {
        const oc = new THREE.Mesh(g, occMat);
        oc.renderOrder = 1;
        oc.raycast = () => {};
        group.add(oc);
      }
      pickables.push(mesh);
      const list = byKey.get(m.k) ?? [];
      list.push(mesh);
      byKey.set(m.k, list);
    }
  }
  /* Fibre values for all muscles at once (fans span meshes). Vertices are copied at the angle wrap, AFTER the normals were
     computed, so the copies keep the same normal and no crease appears. */
  function addFibres(meshes: THREE.Mesh<THREE.BufferGeometry>[]) {
    const all = fibreAttributes(meshes.map((m) => ({ key: m.userData.key as string, positions: m.geometry.getAttribute('position').array, index: m.geometry.index!.array })));
    meshes.forEach((m, n) => {
      const { across, along, source, index } = all[n]!;
      const g = m.geometry;
      for (const name of ['position', 'normal']) {
        const from = g.getAttribute(name).array;
        const to = new Float32Array(source.length * 3);
        source.forEach((v, i) => { for (let c = 0; c < 3; c++) to[i * 3 + c] = from[v * 3 + c]!; });
        g.setAttribute(name, new THREE.BufferAttribute(to, 3));
      }
      const fib = new Float32Array(source.length * 2);
      across.forEach((v, i) => { fib[i * 2] = v; fib[i * 2 + 1] = along[i]!; });
      g.setAttribute('aFib', new THREE.BufferAttribute(fib, 2));
      g.setIndex(new THREE.BufferAttribute(index, 1));
    });
  }
  /* Phase 178, solid looks only: hide the chest tip that pokes through the obliques, and close the slit down the front. */
  function repair() {
    const of = (key: string) => (byKey.get(key) ?? []) as THREE.Mesh<THREE.BufferGeometry>[];
    const xyz = (m: THREE.Mesh<THREE.BufferGeometry>) => m.geometry.getAttribute('position').array as Float32Array;
    const cover = of(TUCK.under).map((m) => ({ positions: xyz(m), index: m.geometry.index!.array }));
    for (const m of of(TUCK.mesh)) if (tuckBehind(xyz(m), cover)) m.geometry.computeVertexNormals();
    const strip = midlineStrip(MIDLINE_MESHES.flatMap((k) => of(k).map(xyz)));
    if (!strip.index.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(strip.positions, 3));
    g.setIndex(new THREE.BufferAttribute(strip.index, 1));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, makeMat());
    (mesh.material as THREE.ShaderMaterial).uniforms.uId!.value = ((meshNo++ % 254) + 1) / 255;
    mesh.renderOrder = 2;
    mesh.userData = { key: '', id: 'midline', side: '' }; // never lit (not in byKey); pick() names it by height
    disposables.push(g, mesh.material as THREE.Material);
    group.add(mesh);
    pickables.push(mesh);
  }
  const [bodyBuf, fitBuf] = await Promise.all([o.fetchBuffer('body.bin'), o.fetchBuffer('fit3.bin')]);
  if (o.signal.aborted) throw new DOMException('aborted', 'AbortError');
  await unpack(bodyBuf, o.meta.body);
  await unpack(fitBuf, o.meta.fit);
  if (striated) addFibres(pickables);
  if (solid) repair(); // after the fibres: the strip has none, so it stays flat
  if (o.signal.aborted) throw new DOMException('aborted', 'AbortError');

  /* projector base: rings, grid disc, soft cone (gold, additive) */
  const base = new THREE.Group();
  if (!solid) scene.add(base); // the solid looks have no floor rings or cone
  const addMat = (c: THREE.Color, op: number) => {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    disposables.push(m);
    return m;
  };
  const ring = (r1: number, r2: number, op: number) => {
    const g = new THREE.RingGeometry(r1, r2, 96);
    disposables.push(g);
    const m = new THREE.Mesh(g, addMat(gold, op));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.002;
    base.add(m);
  };
  ring(0.74, 0.76, 0.9);
  ring(0.5, 0.505, 0.5);
  ring(0.97, 0.985, 0.35);
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.97, 1.9, 48, 1, true).translate(0, 0.95, 0),
    new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uC: { value: gold.clone() } },
      vertexShader: 'varying float vY;void main(){vY=position.y/1.9;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float vY;uniform vec3 uC;void main(){float a=pow(1.-vY,2.2)*.07;gl_FragColor=vec4(uC*a*2.,1.);}',
    }),
  );
  disposables.push(cone.geometry, cone.material as THREE.Material);
  base.add(cone);

  /* selection styling: the chosen unit glows gold-hi, everything else dims */
  let selected: Set<string> = new Set();
  /* recap shading (Phase 130-a): mesh key -> 0..1, null = off */
  let heatByKey: Map<string, number> | null = null;
  let replay: { now: Set<string>; earlier: Set<string> } | null = null; // solid looks, mesh keys
  const colHi = goldHi;
  const tmpCol = new THREE.Color();
  function applyStyles(snap: boolean) {
    for (const [k, ms] of byKey) {
      const on = selected.has(k);
      if (solid) {
        // In the replay the colour follows the step (gold / bronze / grey); elsewhere the selection is gold.
        const hi = replay ? replay.now.has(k) : on;
        const done = !hi && !!replay?.earlier.has(k);
        for (const m of ms) {
          const { uHi, uDone } = (m.material as THREE.ShaderMaterial).uniforms;
          uHi!.value += ((hi ? 1 : 0) - uHi!.value) * (snap ? 1 : 0.22);
          uDone!.value += ((done ? 1 : 0) - uDone!.value) * (snap ? 1 : 0.22);
          const top = on && hi && deepKeys.has(k);
          m.layers.set(top ? 1 : 0); // layer 1 is drawn after a depth clear: on top
          if (underKeys.has(k)) m.visible = top;
        }
        continue;
      }
      const any = selected.size > 0;
      // Heat mode: a trained muscle glows by its load, an untouched one stays faint; a lit stop is brighter than any shade.
      const h = heatByKey ? heatByKey.get(k) ?? 0 : 0;
      const i = on ? 0.62 : heatByKey ? (any ? 0.03 + 0.12 * h : 0.05 + 0.5 * h) : any ? 0.045 : 0.2;
      const r = on ? 2.1 : heatByKey ? (any ? 0.25 : 0.35 + 0.9 * h) : any ? 0.3 : 0.9;
      for (const m of ms) {
        const u = (m.material as THREE.ShaderMaterial).uniforms;
        const e = snap ? 1 : 0.22;
        u.uI!.value += (i - u.uI!.value) * e;
        u.uRim!.value += (r - u.uRim!.value) * e;
        u.uPulse!.value = on ? 1 : 0;
        (u.uC!.value as THREE.Color).copy(on ? colHi : heatByKey ? tmpCol.copy(gold).lerp(colHi, h) : gold);
        m.renderOrder = on ? 5 : 2;
        (m.material as THREE.ShaderMaterial).depthTest = !on;
      }
    }
  }

  /* camera tween */
  let tween: null | { t0: number; ms: number; p0: THREE.Vector3; p1: THREE.Vector3; g0: THREE.Vector3; g1: THREE.Vector3 } = null;
  const flyTo = (pos: THREE.Vector3, tgt: THREE.Vector3, ms = 700) => {
    tween = { t0: performance.now(), ms: settings.flicker || settings.autoRotate ? ms : 1, p0: camera.position.clone(), p1: pos, g0: controls.target.clone(), g1: tgt };
  };
  const view = (v: ViewName | 'reset') => {
    controls.autoRotate = false;
    const d = 3.1;
    const t = new THREE.Vector3(0, 0.9, 0);
    flyTo(v === 'back' ? new THREE.Vector3(0, 0.95, -d) : v === 'side' ? new THREE.Vector3(d, 0.95, 0) : new THREE.Vector3(0, 0.95, d), t);
  };
  const zBias = (keys: string[]) => {
    let s = 0, n = 0;
    for (const k of keys) for (const m of byKey.get(k) ?? []) { s += m.geometry.boundingBox!.getCenter(new THREE.Vector3()).z; n++; }
    return n ? s / n : 0;
  };
  function focus(keys: string[]) {
    const bb = new THREE.Box3();
    let any = false;
    for (const k of keys) for (const m of byKey.get(k) ?? []) { bb.union(m.geometry.boundingBox!); any = true; }
    if (!any) return;
    const c = bb.getCenter(new THREE.Vector3());
    const sz = bb.getSize(new THREE.Vector3());
    const dist = Math.min(2.7, Math.max(0.8, Math.max(sz.x, sz.y, sz.z) * 2.4));
    const dir = camera.position.clone().sub(controls.target);
    dir.y *= 0.5;
    dir.normalize();
    const back = zBias(keys);
    if (back < 0 && dir.z > 0) dir.z = -dir.z;
    else if (back > 0 && dir.z < 0) dir.z = -dir.z;
    flyTo(c.clone().add(dir.multiplyScalar(dist)), c);
  }

  /* picking: a clean tap (little movement, short time) selects the unit under the finger */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  ray.layers.enableAll();
  function pick(cx: number, cy: number): string | null {
    const r = el.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const all = ray.intersectObjects(pickables, false); // the raycaster also hits hidden meshes
    const h = all.filter((x) => x.object.visible);
    if (!h.length) return null;
    const top = h.find((x) => x.object.layers.mask === 2); // a deep muscle drawn on top is what the finger is on
    if (top) return owners.get(top.object.userData.key as string) ?? null;
    let k = h[0]!.object.userData.key as string;
    if (h[0]!.object.userData.id === 'midline') return midlineOwner(h[0]!.point.y);
    if (k === 'External oblique') {
      // The abs lie under the obliques (and are hidden until lit), so this one looks at the hidden hits too.
      const r2 = all.find((x) => x.object.userData.key === 'Rectus abdominis' && x.distance - h[0]!.distance < 0.04);
      if (r2) k = 'Rectus abdominis';
    }
    return owners.get(k) ?? null;
  }
  let down: { x: number; y: number; t: number } | null = null;
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e: PointerEvent) => {
    if (!down) return;
    const mv = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const dt = performance.now() - down.t;
    down = null;
    if (mv < 7 && dt < 600) o.onPick(pick(e.clientX, e.clientY));
  };
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointerup', onUp);
  controls.addEventListener('start', () => { controls.autoRotate = false; tween = null; });
  const lost = (e: Event) => { e.preventDefault(); o.onContextLost(); };
  el.addEventListener('webglcontextlost', lost);

  /* size, pause when hidden or off screen */
  function resize() {
    const r = o.host.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    renderer.setSize(r.width, r.height, false);
    if (target) {
      const px = renderer.getDrawingBufferSize(new THREE.Vector2());
      target.setSize(px.x, px.y);
      seamStep.set(renderer.getPixelRatio() / px.x, renderer.getPixelRatio() / px.y); // about 1 CSS px
    }
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(o.host);
  let visible = true;
  let onScreen = true;
  const io = new IntersectionObserver((es) => { onScreen = es.some((e) => e.isIntersecting); kick(); });
  io.observe(o.host);
  const onVis = () => { visible = document.visibilityState !== 'hidden'; kick(); };
  document.addEventListener('visibilitychange', onVis);

  const clock = new THREE.Clock();
  let raf = 0;
  let dead = false;
  let frames = 0;
  function frame() {
    raf = 0;
    if (dead || !visible || !onScreen) return;
    raf = requestAnimationFrame(frame);
    UT.value = clock.getElapsedTime();
    if (tween) {
      const t = Math.min(1, (performance.now() - tween.t0) / tween.ms);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      camera.position.lerpVectors(tween.p0, tween.p1, e);
      controls.target.lerpVectors(tween.g0, tween.g1, e);
      if (t >= 1) tween = null;
    }
    controls.update();
    applyStyles(false);
    draw();
    frames++;
    (el as HTMLElement).dataset.frames = String(frames);
  }
  function draw() {
    if (!target) return renderer.render(scene, camera);
    renderer.setRenderTarget(target);
    renderer.clear();
    camera.layers.set(0);
    renderer.render(scene, camera);
    renderer.clearDepth();
    camera.layers.set(1);
    renderer.render(scene, camera);
    camera.layers.set(0);
    renderer.setRenderTarget(null);
    renderer.render(seamScene, seamCamera);
  }
  function kick() { if (!raf && !dead && visible && onScreen) raf = requestAnimationFrame(frame); }

  applySettings();
  applyStyles(true);
  kick();

  return {
    select(unitId, fly = true) {
      selected = new Set(unitId ? keysOf.get(unitId) ?? [] : []);
      if (unitId && fly) focus([...selected]);
      if (!unitId) view('front');
      applyStyles(false);
    },
    view,
    setHeat(heat) {
      if (!heat) {
        heatByKey = null;
      } else {
        heatByKey = new Map();
        for (const [unitId, v] of Object.entries(heat)) for (const k of keysOf.get(unitId) ?? []) heatByKey.set(k, Math.max(heatByKey.get(k) ?? 0, v));
      }
      applyStyles(false);
    },
    setReplay(look) {
      const keys = (ids: readonly string[]) => new Set(ids.flatMap((u) => keysOf.get(u) ?? []));
      replay = look && { now: keys(look.now), earlier: keys(look.earlier) };
      applyStyles(false);
    },
    focusUnits(unitIds) {
      const keys = unitIds.flatMap((u) => keysOf.get(u) ?? []);
      selected = new Set(keys);
      if (keys.length) focus(keys);
      applyStyles(false);
    },
    overview() {
      selected = new Set();
      view('front');
      applyStyles(false);
    },
    setSettings(s) { settings = s; applySettings(); },
    dispose() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('webglcontextlost', lost);
      controls.dispose();
      for (const d of disposables) d.dispose();
      el.remove();
    },
  };
}
