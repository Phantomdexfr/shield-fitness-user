// The number pre-filled for an exercise under a Deload or a Cut (Phase 165, MILESTONE_17_PLAN 3.4 and 9.3). Pure.

import { topWeight, workingSets, type ExerciseResult } from './engine/sessionStats';
import { leastAssist } from './loadModel';
import type { SuggestionLike } from './logger';
import type { Session } from './session';
import { phaseAssist, phaseWeight } from './trim';

export interface PhaseFillInput {
  /** The open session's phase. */
  phase: Session['phase'];
  /** What the overload engine says from all the reference sessions. */
  normal: SuggestionLike | null;
  /** The same, without the sessions done under a Cut or its ramp. */
  withoutPhase: () => SuggestionLike | null;
  /** Reference results, oldest first, Deload sessions already left out. */
  results: readonly ExerciseResult[];
  stepKg: number | null;
  timed: boolean;
  /** Assisted lifts only. */
  assistBodyKg?: number;
}

const ADDS = ['add_weight', 'add_weight_2', 'go_unassisted'];

export function phaseSuggestion(i: PhaseFillInput): SuggestionLike | null {
  const assisted = i.assistBodyKg !== undefined;
  const last = [...i.results].reverse().map((r) => workingSets(r.sets)).find((w) => w.length > 0);
  const refKg = last ? (assisted ? (leastAssist(last) ?? 0) : topWeight(last)) : 0;
  const reps = last ? last.map((s) => s.reps as number) : [];
  const hold: SuggestionLike | null = last ? { weightKg: refKg, reps, note: 'hold' } : null;

  let out = i.normal;
  if (out?.note === 'deload') {
    const clean = i.withoutPhase();
    if (clean?.note !== 'deload') out = hold;
  }
  const phase = i.phase;
  if (!phase) return out;
  const pct = phase.loadPct ?? 100;
  if (!i.timed && last && (phase.kind === 'deload' || pct < 100)) {
    const weightKg = assisted ? phaseAssist(refKg, pct, i.stepKg, i.assistBodyKg!) : phaseWeight(refKg, pct, i.stepKg);
    return { weightKg, reps, note: 'phase' };
  }
  if (phase.kind === 'deload') return null;
  // A running Cut never suggests adding weight.
  return out && ADDS.includes(out.note) ? hold : out;
}
