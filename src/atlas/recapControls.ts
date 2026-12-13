// Phase 130-b: the recap player's controls and the 3D-or-2D decision. Pure (no DOM, no clock).
import { stepAt, type RecapSequence } from './recapSequence';

type Seq = Pick<RecapSequence, 'steps' | 'totalMs'>;

export const clampMs = (seq: Seq, ms: number): number => Math.max(0, Math.min(seq.totalMs, Number.isFinite(ms) ? ms : 0));

/** Phase 150: replay speed choices (the setting `appearance.recapSpeed` holds one of these as text). 1 = the old speed; the default is 1.5. */
export const RECAP_SPEEDS = ['1', '1.5', '2'] as const;
export const DEFAULT_RECAP_SPEED = 1.5;
/** The stored choice as a number; anything else gives the default. */
export function recapSpeed(raw: unknown): number {
  return typeof raw === 'string' && (RECAP_SPEEDS as readonly string[]).includes(raw) ? Number(raw) : DEFAULT_RECAP_SPEED;
}
/** One clock tick: `deltaMs` of real time moves the replay `speed` times as far; never leaves 0..total. */
export const advanceMs = (seq: Seq, ms: number, deltaMs: number, speed: number): number => clampMs(seq, ms + (Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs : 0) * speed);
/** True only when the running clock carries the replay onto its end (not a scrub or Skip, which jump the position and do not call this). */
export const reachedEnd = (seq: Seq, before: number, after: number): boolean => seq.totalMs > 0 && before < seq.totalMs && after >= seq.totalMs;

/** Start of the next step; on the last step, the end. */
export function nextMs(seq: Seq, ms: number): number {
  const next = seq.steps[stepAt(seq, ms) + 1];
  return next ? next.startMs : seq.totalMs;
}
/** Start of the previous step; on the first step, the start. */
export function prevMs(seq: Seq, ms: number): number {
  return seq.steps[Math.max(0, stepAt(seq, ms) - 1)]?.startMs ?? 0;
}
/** Skip = jump to the summary card. */
export const skipMs = (seq: Seq): number => seq.steps[seq.steps.length - 1]?.startMs ?? 0;

export type FlatReason = 'reduced' | 'female' | 'no-webgl' | 'no-decompression' | 'low-power' | 'offline' | 'not-downloaded';
export interface PlayerEnv {
  reducedMotion: boolean;
  female: boolean;
  hasWebGL: boolean;
  hasDecompression: boolean;
  lowPower: boolean;
  online: boolean;
  modelCached: boolean;
}
export type PlayerMode = { kind: '3d' } | { kind: '2d'; reason: FlatReason; can3d: boolean };

/** `can3d`: the person may still ask for the 3D view (a button); data saver is asked about by the page. */
export function playerMode(e: PlayerEnv): PlayerMode {
  const flat = (reason: FlatReason, can3d = false): PlayerMode => ({ kind: '2d', reason, can3d });
  if (e.reducedMotion) return flat('reduced');
  if (!e.hasWebGL) return flat('no-webgl');
  if (!e.hasDecompression) return flat('no-decompression');
  if (!e.modelCached && !e.online) return flat('offline');
  if (e.lowPower) return flat('low-power');
  if (e.female) return flat('female', true);
  if (!e.modelCached) return flat('not-downloaded', true);
  return { kind: '3d' };
}
