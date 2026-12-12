// Muscle states (Phase 120-b): Ranked (has a tier) / Trained (worked, no strength rank) / Not trained. Pure.
// "Logging a valid set always changes something visible on every muscle it trains": Trained does not need sex,
// bodyweight, a ladder or a weight, so cardio, mobility, holds and bands are covered without inventing a kg value.

import type { DayKey } from '../dates';
import { TRAINED_WEIGHT } from './experience';

export interface TrainedSet {
  reps?: number | null | undefined;
  seconds?: number | null | undefined;
  tag?: string | undefined;
}

export interface TrainedExercise {
  weights: Readonly<Record<string, number>>;
  /** Every muscle the exercise lists, whatever its role (a mobility row has weight 0 but is still trained). */
  touched?: readonly string[] | undefined;
  sets: readonly TrainedSet[];
}

export interface Trained {
  sets: number;
  /** Total timed work (holds, cardio), seconds. */
  seconds: number;
  lastDay: DayKey;
}

export type MuscleState = 'ranked' | 'trained' | 'untrained';

/** A set that happened: not a warm-up, and it has reps or time. */
export const isValidSet = (s: TrainedSet): boolean => s.tag !== 'warmup' && ((s.reps ?? 0) > 0 || (s.seconds ?? 0) > 0);

/** What each muscle has done up to `asOf` (all history, no window). */
export function trainedOf(sessions: ReadonlyArray<{ day: DayKey; exercises: readonly TrainedExercise[] }>, asOf: DayKey): Record<string, Trained> {
  const out: Record<string, Trained> = {};
  for (const s of sessions) {
    if (s.day > asOf) continue;
    for (const ex of s.exercises) {
      const valid = ex.sets.filter(isValidSet);
      if (valid.length === 0) continue;
      const seconds = valid.reduce((n, x) => n + Math.max(0, x.seconds ?? 0), 0);
      const ids = new Set([...(ex.touched ?? []), ...Object.keys(ex.weights).filter((m) => ex.weights[m]! > 0)]);
      for (const id of ids) {
        const cur = out[id];
        out[id] = { sets: (cur?.sets ?? 0) + valid.length, seconds: (cur?.seconds ?? 0) + seconds, lastDay: cur && cur.lastDay > s.day ? cur.lastDay : s.day };
      }
    }
  }
  return out;
}

/** An exercise whose muscles all weigh nothing (mobility only) still earns Experience, at the lowest counted weight. */
export function expWeights(weights: Readonly<Record<string, number>>, touched: readonly string[]): Record<string, number> {
  if (Object.values(weights).some((w) => w > 0)) return { ...weights };
  return Object.fromEntries(touched.map((m) => [m, TRAINED_WEIGHT]));
}

export function muscleState(tier: number | null | undefined, trained: Trained | undefined): MuscleState {
  return tier != null ? 'ranked' : trained ? 'trained' : 'untrained';
}
