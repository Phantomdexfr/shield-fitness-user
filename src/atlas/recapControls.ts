// Phase 130-b: the recap player's controls and the 3D-or-2D decision. Pure (no DOM, no clock).
import { stepAt, type RecapSequence } from './recapSequence';

type Seq = Pick<RecapSequence, 'steps' | 'totalMs'>;

export const clampMs = (seq: Seq, ms: number): number => Math.max(0, Math.min(seq.totalMs, Number.isFinite(ms) ? ms : 0));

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
