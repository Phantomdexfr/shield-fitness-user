// Phase 60: pure decisions for the atlas page (no DOM, no three.js). Tested in tests/atlas/atlasPage.test.ts.
import atlasJson from './atlas.json';
import { parentOf, tierOf } from '../ui/body/taxonomy';

export interface AtlasRow {
  muscleId: string;
  name: string;
  group: string;
  shape: 'model' | 'fitted';
  meshKeys: string[];
  taxonomyIds: string[];
  inDailyLife: string[];
  whenWeak: string[];
  quickFacts: string[];
  seeAlso: string[];
  reviewed: boolean;
}

export const ATLAS: readonly AtlasRow[] = atlasJson as AtlasRow[];

/** The 8 list chips; a row's `group` is the finer 13 (docs/HOLO_ATLAS.md, "Region chips"). */
export type Region = 'neck' | 'shoulders' | 'chest' | 'back' | 'arms' | 'core' | 'hips' | 'legs';
export const REGIONS: readonly Region[] = ['neck', 'shoulders', 'chest', 'back', 'arms', 'core', 'hips', 'legs'];
const REGION_OF_GROUP: Record<string, Region> = {
  Neck: 'neck',
  Shoulders: 'shoulders',
  Chest: 'chest',
  Back: 'back',
  Arms: 'arms',
  Forearms: 'arms',
  Core: 'core',
  Glutes: 'hips',
  'Hip flexors': 'hips',
  Adductors: 'hips',
  Quadriceps: 'legs',
  Hamstrings: 'legs',
  'Calves & shins': 'legs',
};
export const regionOf = (row: Pick<AtlasRow, 'group'>): Region => REGION_OF_GROUP[row.group] ?? 'core';

export const rowById = (id: string, rows: readonly AtlasRow[] = ATLAS): AtlasRow | undefined => rows.find((r) => r.muscleId === id);

/** Mesh key -> the unit that owns it (a tap on any mesh selects its unit). `Skin` has no owner. */
export function meshOwners(rows: readonly AtlasRow[] = ATLAS): Map<string, string> {
  const m = new Map<string, string>();
  for (const r of rows) for (const k of r.meshKeys) m.set(k, r.muscleId);
  return m;
}

/** List filter: a query matches the name, the group or a mesh key, case-insensitive; an empty query matches all. */
export function filterUnits(rows: readonly AtlasRow[], query: string, region: Region | 'all' = 'all'): AtlasRow[] {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => {
    if (region !== 'all' && regionOf(r) !== region) return false;
    if (!q) return true;
    return r.name.toLowerCase().includes(q) || r.group.toLowerCase().includes(q) || r.meshKeys.some((k) => k.toLowerCase().includes(q));
  });
}

/** Rows grouped by region chip, in chip order, empty groups left out. */
export function groupByRegion(rows: readonly AtlasRow[]): Array<{ region: Region; rows: AtlasRow[] }> {
  return REGIONS.map((region) => ({ region, rows: rows.filter((r) => regionOf(r) === region) })).filter((g) => g.rows.length > 0);
}

/* ---------- which renderer, and low power ---------- */

export interface RendererEnv {
  hasWebGL: boolean;
  hasDecompression: boolean;
  /** Set once a 3D attempt failed or took too long, or the person chose the 2D figure. */
  forced2d?: boolean;
}
export type RendererChoice = { kind: '3d' } | { kind: '2d'; reason: 'no-webgl' | 'no-decompression' | 'chosen' };

/** WebGL missing or no way to unpack the model: the 2D figure plus the same panel. */
export function chooseRenderer(env: RendererEnv): RendererChoice {
  if (env.forced2d) return { kind: '2d', reason: 'chosen' };
  if (!env.hasWebGL) return { kind: '2d', reason: 'no-webgl' };
  if (!env.hasDecompression) return { kind: '2d', reason: 'no-decompression' };
  return { kind: '3d' };
}

export interface PowerEnv {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  saveData?: boolean;
  /** 0..1 and not charging; omit when unknown. */
  batteryLevel?: number;
  batteryCharging?: boolean;
  /** The person's own switch on the page. */
  userSetting?: boolean;
}
export const LOW_BATTERY = 0.2;

/** Why low-power mode is on (empty = off). Thresholds from docs/HOLO_ATLAS.md. */
export function lowPowerReasons(e: PowerEnv): string[] {
  const out: string[] = [];
  if (e.userSetting) out.push('setting');
  if (e.hardwareConcurrency !== undefined && e.hardwareConcurrency <= 4) out.push('cores');
  if (e.deviceMemory !== undefined && e.deviceMemory <= 2) out.push('memory');
  if (e.saveData) out.push('save-data');
  if (e.batteryLevel !== undefined && e.batteryLevel < LOW_BATTERY && !e.batteryCharging) out.push('battery');
  return out;
}
export const isLowPower = (e: PowerEnv): boolean => lowPowerReasons(e).length > 0;

export interface SceneSettings {
  pixelRatio: number;
  autoRotate: boolean;
  flicker: boolean;
}
/** Motion and cost settings for the scene. Reduced motion and low power both stop auto-rotate and flicker; low power also caps the pixel ratio at 1. */
export function sceneSettings(opts: { lowPower: boolean; reducedMotion: boolean; devicePixelRatio: number }): SceneSettings {
  const dpr = Number.isFinite(opts.devicePixelRatio) && opts.devicePixelRatio > 0 ? opts.devicePixelRatio : 1;
  return {
    pixelRatio: opts.lowPower ? 1 : Math.min(dpr, 2),
    autoRotate: !opts.lowPower && !opts.reducedMotion,
    flicker: !opts.lowPower && !opts.reducedMotion,
  };
}

/** saveData: ask before the 2.4 MB download. */
export const shouldAskBeforeDownload = (e: { saveData?: boolean }): boolean => !!e.saveData;
/** The first frame must appear within this time of starting the 3D load, or the page falls back to the 2D figure. */
export const FIRST_FRAME_MS = 20000;

/**
 * Phase 156-b: units hidden under others in the opaque (solid) looks, so a lit one is drawn on top of the body.
 * Rule: more than half of the unit is covered even from the best of 8 views around the body (measured on body.bin + fit2.bin; the Phase 179 abs and internal oblique were not re-measured).
 */
export const DEEP_UNITS: ReadonlySet<string> = new Set([
  'transversus_abdominis', 'pectoralis_minor', 'erector_spinae', 'multifidus', 'coracobrachialis', 'rhomboids',
  'iliopsoas', 'rectus_abdominis', 'rotator_cuff', 'internal_oblique', 'serratus_anterior', 'adductors',
  'brachialis', 'levator_scapulae', 'gluteus_medius_minimus', 'teres_major', 'vasti', 'pronator_teres',
]);

/* ---------- Phase 178: repair of the solid looks (nothing here touches the model files or the Classic hologram) ---------- */

/**
 * Units that lie under the external oblique or the back and would show through it in patches: the made-up shapes, and the
 * abs and internal oblique (real meshes since Phase 179, but from another body). The solid looks draw one only while it is
 * lit (then it is on top).
 */
export const UNDER_UNITS: ReadonlySet<string> = new Set([
  ...ATLAS.filter((r) => r.shape === 'fitted').map((r) => r.muscleId), 'internal_oblique', 'rectus_abdominis',
]);

/** Heights and distances are in metres, in model space (y up, front is +z). */
export const TUCK = { mesh: 'Abdominal part of pectoralis major', under: 'External oblique', maxY: 1.225, near: 0.001, depth: 0.002 } as const;

/**
 * The lowest tip of the chest pokes through the external oblique as small specks. Every vertex of `positions` below `maxY`
 * that is in front of the `cover` surface (or less than `near` behind it) is moved `depth` behind it. Edits in place,
 * returns how many moved. A vertex with no cover behind or in front of it stays.
 */
export function tuckBehind(positions: Float32Array, cover: ReadonlyArray<{ positions: Float32Array; index: ArrayLike<number> }>, maxY: number = TUCK.maxY, near: number = TUCK.near, depth: number = TUCK.depth): number {
  let moved = 0;
  for (let v = 0; v < positions.length; v += 3) {
    const x = positions[v]!, y = positions[v + 1]!, z = positions[v + 2]!;
    if (y >= maxY || z <= 0) continue;
    let front = -Infinity; // z of the cover's frontmost point at this x, y
    for (const { positions: p, index } of cover) {
      for (let t = 0; t < index.length; t += 3) {
        const a = index[t]! * 3, b = index[t + 1]! * 3, c = index[t + 2]! * 3;
        const den = (p[b + 1]! - p[c + 1]!) * (p[a]! - p[c]!) + (p[c]! - p[b]!) * (p[a + 1]! - p[c + 1]!);
        if (den === 0) continue;
        const u = ((p[b + 1]! - p[c + 1]!) * (x - p[c]!) + (p[c]! - p[b]!) * (y - p[c + 1]!)) / den;
        const w = ((p[c + 1]! - p[a + 1]!) * (x - p[c]!) + (p[a]! - p[c]!) * (y - p[c + 1]!)) / den;
        if (u < 0 || w < 0 || u + w > 1) continue;
        front = Math.max(front, u * p[a + 2]! + w * p[b + 2]! + (1 - u - w) * p[c + 2]!);
      }
    }
    if (front > 0 && z > front - near) { positions[v + 2] = front - depth; moved++; }
  }
  return moved;
}

/** The meshes whose inner edges border the gap down the front. */
export const MIDLINE_MESHES: readonly string[] = ['External oblique', 'Sternocostal part of pectoralis major'];
export const MIDLINE = { fromY: 0.92, toY: 1.38, step: 0.01, reach: 0.035, overlap: 0.009, recess: 0.003 } as const;

/**
 * The model has a 1-2 cm gap down the front midline, through which the inside of the back shows as a dark slit. This builds
 * a narrow strip just behind the two inner edges: per height slice, from the innermost front vertex on one side to the
 * innermost on the other. A slice with nothing on one side is skipped.
 */
export function midlineStrip(meshes: ReadonlyArray<Float32Array>): { positions: Float32Array; index: Uint16Array } {
  const { fromY, toY, step, reach, overlap, recess } = MIDLINE;
  const out: number[] = [];
  for (let n = 0; n <= Math.round((toY - fromY) / step); n++) {
    const y = fromY + n * step;
    const edge = [-1, 1].map((side) => {
      let best: { x: number; z: number } | null = null;
      for (const p of meshes) {
        for (let v = 0; v < p.length; v += 3) {
          const x = p[v]! * side;
          if (Math.abs(p[v + 1]! - y) > step || x < 0 || x > reach || p[v + 2]! < 0.02) continue;
          if (!best || x < best.x) best = { x, z: p[v + 2]! };
        }
      }
      return best;
    });
    const [l, r] = edge;
    if (!l || !r) continue;
    const z = Math.min(l.z, r.z) - recess;
    out.push(-(l.x + overlap), y, z, r.x + overlap, y, z);
  }
  const index: number[] = [];
  for (let i = 0; i + 3 < out.length / 3; i += 2) index.push(i, i + 1, i + 3, i, i + 3, i + 2);
  return { positions: new Float32Array(out), index: new Uint16Array(index) };
}

/** A tap on the strip means the chest above the bottom of the breastbone (model height), the abs below it. */
export const midlineOwner = (y: number): 'pectoralis_major' | 'rectus_abdominis' => (y >= 1.25 ? 'pectoralis_major' : 'rectus_abdominis');

/* ---------- 2D fallback mapping ---------- */

/** Taxonomy ids of a unit that have a drawn 2D region (lats, abs, obliques, lower back and so on). */
export const drawnIds = (row: AtlasRow): string[] => row.taxonomyIds.filter((id) => tierOf(id) !== 'list' && tierOf(id) !== 'sys');
/** Units with no drawn 2D region at all: text only in the fallback. */
export const textOnlyUnits = (rows: readonly AtlasRow[] = ATLAS): AtlasRow[] => rows.filter((r) => drawnIds(r).length === 0);

/**
 * A tap on the 2D figure gives a taxonomy id (a detailed muscle or a parent such as `chest`). The units it can mean,
 * the units listed for that id, or for its children when it has none, in atlas order. The first one opens; the rest are offered as "same area".
 */
export function unitsForRegion(id: string, rows: readonly AtlasRow[] = ATLAS): AtlasRow[] {
  const exact = rows.filter((r) => r.taxonomyIds.includes(id));
  // Only a parent id with no unit of its own (chest, back, shoulders, traps) looks at its children. An id that has units keeps just those:
  // the taxonomy files hip_flexors under abs, and a tap on abs must not offer the hip flexors.
  if (exact.length > 0) return exact;
  const viaChildren = rows.filter((r) => r.taxonomyIds.some((t) => t !== id && parentOf(t) === id));
  return viaChildren;
}
