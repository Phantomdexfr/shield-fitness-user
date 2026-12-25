// Phase 130-a: the recap auto-play sequence. Pure (no DOM, no three.js, no clock: timers are passed in). Turns a `Recap`
// (Phase 129) into timed steps for the Holo Lab: whole body shaded by load, a stop per top muscle, the grouped rest,
// the untouched muscles, the summary. 130-b adds the page, controls (pause, scrub, skip) and the 2D player on top of this.
import type { GroupedStop, MuscleStop, Recap } from '../shared/recapPlayer';
import { ATLAS, unitsForRegion, type AtlasRow } from './logic';

export const OVERVIEW_MS = 7000;
export const STOP_MS = 7000;
export const GROUPED_MS = 5000;
export const UNTOUCHED_MS = 6000;
export const SUMMARY_MS = 7000;
/** A short recap (cardio-only, one set) plays only the overview and the summary. */
export const SHORT_RECAP_MS = OVERVIEW_MS + SUMMARY_MS;
/** A muscle that was trained never shades below this, so it stays visible next to the untouched ones. */
export const MIN_HEAT = 0.15;

export type SeqStepKind = 'overview' | 'stop' | 'grouped' | 'untouched' | 'summary';

export interface SeqStep {
  kind: SeqStepKind;
  /** Start and length in ms from the start of the sequence. */
  startMs: number;
  ms: number;
  /** Atlas unit ids the camera flies to and lights up (empty for overview and summary). */
  units: string[];
  /** Caption data for `stop`: sets, load share, exercises, records. The words are made by the player (130-b). */
  stop?: MuscleStop;
  grouped?: GroupedStop;
  /** Taxonomy ids behind an `untouched` or `grouped` step. */
  ids?: string[];
}

export interface RecapSequence {
  steps: SeqStep[];
  totalMs: number;
  /** Atlas unit id -> 0..1 shade. Trained units are at least MIN_HEAT; units not listed are untouched. */
  heat: Record<string, number>;
  unit: 'kg' | 'lb';
  label: 'estimated';
  /** Stops whose muscle has no atlas unit at all (text caption only, no flight). */
  unmappedIds: string[];
}

const unitIds = (id: string, rows: readonly AtlasRow[]): string[] => unitsForRegion(id, rows).map((r) => r.muscleId);
/** Share when kg were carried, otherwise sets, so a bodyweight-only recap still shades. */
const weightOf = (share: number, sets: number): number => (share > 0 ? share : sets);

/** Atlas unit shade, 0..1: the largest weight of any trained muscle that maps to the unit, divided by the largest overall. */
export function heatFor(recap: Pick<Recap, 'stops' | 'grouped'>, rows: readonly AtlasRow[] = ATLAS): Record<string, number> {
  const raw = new Map<string, number>();
  const add = (id: string, w: number) => {
    for (const u of unitIds(id, rows)) raw.set(u, Math.max(raw.get(u) ?? 0, w));
  };
  const anyKg = recap.stops.some((s) => s.share > 0) || (recap.grouped?.share ?? 0) > 0;
  for (const s of recap.stops) add(s.id, anyKg ? s.share : s.sets);
  if (recap.grouped) {
    // The grouped muscles share one total; each gets an equal slice so none outshines a stop of its own.
    const each = (anyKg ? recap.grouped.share : recap.grouped.sets) / Math.max(1, recap.grouped.ids.length);
    for (const id of recap.grouped.ids) add(id, each);
  }
  let max = 0;
  for (const v of raw.values()) max = Math.max(max, v);
  const out: Record<string, number> = {};
  for (const [u, v] of raw) out[u] = max > 0 ? Math.round(Math.max(MIN_HEAT, Math.min(1, v / max)) * 1000) / 1000 : MIN_HEAT;
  return out;
}

/** Phase 177: what a step shows in the Premium replay. `now` = full gold, `earlier` = bronze, everything else grey. */
export interface ReplayLook { now: string[]; earlier: string[] }

/** `ofStep` gives a stop's or group's ids (atlas units in 3D, taxonomy ids on the flat figure); `trained` is every trained id. */
export function replayLook(steps: readonly SeqStep[], index: number, trained: readonly string[], ofStep: (s: SeqStep) => readonly string[]): ReplayLook {
  const step = steps[index];
  if (!step) return { now: [], earlier: [] };
  if (step.kind === 'overview' || step.kind === 'summary') return { now: [...trained], earlier: [] };
  if (step.kind === 'untouched') return { now: [], earlier: [...trained] };
  const now = [...new Set(ofStep(step))];
  const shown = steps.slice(0, index).filter((s) => s.kind === 'stop' || s.kind === 'grouped').flatMap(ofStep);
  return { now, earlier: [...new Set(shown)].filter((id) => !now.includes(id)) };
}

const flatIds = (s: SeqStep): readonly string[] => (s.stop ? [s.stop.id] : s.grouped?.ids ?? []);

/** Heat bands for the 2D figure. Premium: 5 = now, 1 = earlier (CSS paints them gold and bronze). Classic: shaded by load. */
export function flatBands(recap: Pick<Recap, 'stops' | 'grouped'>, steps: readonly SeqStep[], index: number, premium: boolean): Record<string, 1 | 2 | 3 | 4 | 5> {
  const out: Record<string, 1 | 2 | 3 | 4 | 5> = {};
  const step = steps[index];
  if (!step) return out;
  if (premium) {
    const look = replayLook(steps, index, [...recap.stops.map((s) => s.id), ...(recap.grouped?.ids ?? [])], flatIds);
    for (const id of look.earlier) out[id] = 1;
    for (const id of look.now) out[id] = 5;
  } else if (step.kind === 'stop' && step.stop) out[step.stop.id] = 5;
  else if (step.kind === 'grouped' && step.grouped) for (const id of step.grouped.ids) out[id] = 3;
  else if (step.kind === 'untouched') for (const id of step.ids ?? []) out[id] = 1;
  else {
    // Share when any kg were carried, otherwise sets (never a set count measured against shares).
    const anyKg = recap.stops.some((s) => s.share > 0) || (recap.grouped?.share ?? 0) > 0;
    const weight = (s: MuscleStop) => (anyKg ? s.share : s.sets);
    const max = Math.max(0, ...recap.stops.map(weight)) || 1;
    for (const id of recap.grouped?.ids ?? []) out[id] = 1;
    for (const s of recap.stops) out[s.id] = Math.max(1, Math.round((weight(s) / max) * 5)) as 1 | 2 | 3 | 4 | 5;
  }
  return out;
}

/** The ordered, timed steps for one recap. An empty or not-finished recap gives no steps (the page shows no Play button). */
export function buildSequence(recap: Recap, rows: readonly AtlasRow[] = ATLAS): RecapSequence {
  const heat = heatFor(recap, rows);
  const steps: SeqStep[] = [];
  const unmapped: string[] = [];
  let t = 0;
  const push = (s: Omit<SeqStep, 'startMs'>) => {
    steps.push({ ...s, startMs: t });
    t += s.ms;
  };
  if (recap.status === 'ok') {
    push({ kind: 'overview', ms: OVERVIEW_MS, units: [] });
    if (!recap.shortRecap) {
      for (const stop of recap.stops) {
        const units = unitIds(stop.id, rows);
        if (units.length === 0) unmapped.push(stop.id);
        push({ kind: 'stop', ms: STOP_MS, units, stop });
      }
      if (recap.grouped) {
        const units = [...new Set(recap.grouped.ids.flatMap((id) => unitIds(id, rows)))];
        push({ kind: 'grouped', ms: GROUPED_MS, units, grouped: recap.grouped, ids: recap.grouped.ids });
      }
      // Untouched muscles: units of the untouched ids that no trained muscle shades.
      const units = [...new Set(recap.untouched.flatMap((id) => unitIds(id, rows)))].filter((u) => !(u in heat));
      if (recap.untouched.length > 0 && units.length > 0) push({ kind: 'untouched', ms: UNTOUCHED_MS, units, ids: recap.untouched });
    }
    push({ kind: 'summary', ms: SUMMARY_MS, units: [] });
  }
  return { steps, totalMs: t, heat, unit: recap.unit, label: recap.label, unmappedIds: unmapped };
}

/** Index of the step playing at `elapsedMs`; clamps to the first and last step. -1 when there are no steps. */
export function stepAt(seq: Pick<RecapSequence, 'steps' | 'totalMs'>, elapsedMs: number): number {
  if (seq.steps.length === 0) return -1;
  if (!(elapsedMs > 0)) return 0;
  if (elapsedMs >= seq.totalMs) return seq.steps.length - 1;
  for (let i = seq.steps.length - 1; i >= 0; i--) if (elapsedMs >= seq.steps[i]!.startMs) return i;
  return 0;
}

/** What the sequence needs from the scene: three.js is never imported here. */
export interface SequenceScene {
  setHeat: (heat: Record<string, number> | null) => void;
  focusUnits: (unitIds: string[]) => void;
  /** Back to the whole body (no unit lit). */
  overview: () => void;
}
export interface SequenceTimers {
  set: (fn: () => void, ms: number) => unknown;
  clear: (h: unknown) => void;
}
export interface SequenceHandle {
  /** Stops the auto-play and clears the shading. Safe to call twice. */
  stop: () => void;
}

/**
 * Auto-play: shade the whole body, then run the steps one after the other (fly to a stop, caption through `onStep`,
 * next one after its length). Pause, scrub and skip are 130-b; this only plays from the start to the end.
 */
export function playSequence(seq: RecapSequence, scene: SequenceScene, timers: SequenceTimers, onStep?: (i: number, step: SeqStep) => void, onEnd?: () => void): SequenceHandle {
  let handle: unknown = null;
  let dead = false;
  const run = (i: number) => {
    if (dead) return;
    const step = seq.steps[i];
    if (!step) {
      onEnd?.();
      return;
    }
    if (step.units.length > 0) scene.focusUnits(step.units);
    else scene.overview();
    onStep?.(i, step);
    handle = timers.set(() => run(i + 1), step.ms);
  };
  scene.setHeat(seq.heat);
  run(0);
  return {
    stop() {
      if (dead) return;
      dead = true;
      if (handle !== null) timers.clear(handle);
      scene.setHeat(null);
      scene.overview();
    },
  };
}
