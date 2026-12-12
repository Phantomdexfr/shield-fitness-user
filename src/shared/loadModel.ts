// Load model for assisted lifts (Phase 118, docs/MILESTONE_13_PLAN.md 4.1). Pure: no DOM, no storage, no clock.
// An assisted machine (assisted pull-up, chin-up, dip) logs the HELP, not the load, in `weightKg`. What you lift is
// `max(0, bodyweight on that date - assist)`. Less assist = harder. Stored sets are never changed: every consumer
// converts on the way in and applies the result on the way out. The contract-mirrored `overload()` is not edited:
// it is fed the effective load, and the steps it decides are applied to the assist in the opposite direction.

import { roundKg } from './units';
import { overload, snapToStep, stepOf, type OverloadNote, type OverloadOptions, type OverloadResult } from './engine/overload';
import { workingSessions } from './engine/plateau';
import { setWeight, workingSets, type EngineSet, type ExerciseResult } from './engine/sessionStats';
import { warmupSets, type ExerciseClass, type RampSet } from './pocket';
import type { ItemRef } from './session';

/** Used only when no bodyweight was ever logged (the same 70 kg the volume and AI review code already use). */
export const DEFAULT_BODY_KG = 70;

/** Detection is by slug: `assisted-pull-up`, `assisted-chin-up`, `assisted-dip`. */
export const isAssistedSlug = (slug: string): boolean => slug.startsWith('assisted-');
export const isAssistedRef = (ref: ItemRef): boolean => ref.kind === 'lib' && isAssistedSlug(ref.slug);

/** Assist in kg of a set (a missing or zero weight is 0 assist = the unassisted lift). */
export const assistOf = (s: EngineSet): number => setWeight(s);

/** What you lift: bodyweight minus assist, never below 0. A bad bodyweight falls back to 70 kg. */
export function effectiveKg(assistKg: number | null | undefined, bodyKg: number | null | undefined): number {
  const bw = bodyKg != null && Number.isFinite(bodyKg) && bodyKg > 0 ? bodyKg : DEFAULT_BODY_KG;
  const a = assistKg != null && Number.isFinite(assistKg) && assistKg > 0 ? assistKg : 0;
  return Math.max(0, roundKg(bw - a));
}

export interface BodyReading {
  day: string;
  kg: number | null;
}

/**
 * Bodyweight to use for an IST day: the newest reading on or before it; a day before the first reading uses the first
 * reading (the rule the muscle badges use); null when there is no reading at all.
 */
export function bodyKgOn(readings: readonly BodyReading[], day: string): number | null {
  const ok = readings.filter((r) => r.kg != null && Number.isFinite(r.kg) && (r.kg as number) > 0).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  if (ok.length === 0) return null;
  let pick = ok[0] as BodyReading;
  for (const r of ok) if (r.day <= day) pick = r;
  return pick.kg as number;
}

/** The sets of one result converted to the load that was lifted (weight = bodyweight - assist). Other fields are kept. */
export function liftedSetsOf(sets: readonly EngineSet[], bodyKg: number | null | undefined): EngineSet[] {
  return sets.map((s) => ({ ...s, weightKg: effectiveKg(s.weightKg, bodyKg) }));
}

/**
 * The sets of one logged item as consumers should rank them: an assisted lift is converted to the load that was lifted on
 * that IST day (bodyweight of the day minus assist, 70 kg only when no reading exists); any other item is returned as is.
 * Records, charts and goals call this so "bigger" always means "harder".
 */
export function rankedSets(ref: ItemRef, sets: readonly EngineSet[], day: string, readings: readonly BodyReading[] = []): EngineSet[] {
  if (!isAssistedRef(ref)) return sets as EngineSet[];
  return liftedSetsOf(sets, bodyKgOn(readings, day));
}

/** Least assist among the working sets (0 when a working set had none); null when there is no working set. */
export function leastAssist(sets: readonly EngineSet[]): number | null {
  const w = workingSets(sets);
  if (w.length === 0) return null;
  return roundKg(Math.min(...w.map(assistOf)));
}

/** A result with the day it was logged, so each session can use the bodyweight of its own day. */
export interface DatedResult extends ExerciseResult {
  day: string;
}

export type AssistNote = OverloadNote | 'go_unassisted';

export interface AssistedSuggestion extends Omit<OverloadResult, 'note'> {
  /** `weightKg` is the suggested ASSIST in kg (0 = no help). */
  note: AssistNote;
  /** True when no bodyweight reading exists at all: the screen asks for one. Progression by assist still works. */
  needsBodyweight: boolean;
  /** Which way the assist moves: `less` = harder, `more` = deload, `same`. */
  direction: 'less' | 'more' | 'same';
}

/**
 * The next assist for an assisted lift. History is oldest first, one entry per session with its IST day.
 * Effective load goes into `overload()`; the number of steps it decides is applied to the assist the other way round
 * (`newAssist = lastAssist - steps x step`, a deload adds assist). Never below 0. At 0 assist and ready to progress the
 * note is `go_unassisted`.
 */
export function suggestAssisted(history: readonly DatedResult[], o: OverloadOptions, readings: readonly BodyReading[]): AssistedSuggestion {
  const needsBodyweight = !readings.some((r) => r.kg != null && (r.kg as number) > 0);
  const step = stepOf(o.stepKg);
  // Bodyweight of each session's own day; never smaller than assist + one step, so the effective load stays above 0.
  const asLifted = history.map((r) => {
    const bw = bodyKgOn(readings, r.day) ?? DEFAULT_BODY_KG;
    const top = Math.max(0, ...r.sets.map(assistOf));
    const use = Math.max(bw, top + step);
    return { sets: r.sets.map((s) => ({ ...s, weightKg: roundKg(use - assistOf(s)) })), use };
  });
  const res = overload(asLifted.map((x) => ({ sets: x.sets })), o);
  const base = (note: AssistNote, assistKg: number | null, reps: number[], direction: AssistedSuggestion['direction']): AssistedSuggestion => ({ weightKg: assistKg, reps, note, needsBodyweight, direction });
  if (res.weightKg == null) return base(res.note, null, [], 'same');

  const sessions = workingSessions(history);
  const lastSets = sessions[sessions.length - 1] ?? [];
  const lastAssist = leastAssist(lastSets) ?? 0;
  const lastEff = (asLifted[asLifted.length - 1]?.use ?? DEFAULT_BODY_KG) - lastAssist;

  if (res.note === 'add_weight' || res.note === 'add_weight_2') {
    if (lastAssist <= 0) return base('go_unassisted', 0, res.reps, 'same');
    const steps = res.note === 'add_weight_2' ? 2 : 1;
    const next = Math.max(0, roundKg(lastAssist - steps * step));
    return base(res.note, next, res.reps, 'less');
  }
  if (res.note === 'deload') {
    const dropped = Math.max(0, lastEff - res.weightKg);
    const steps = Math.max(1, Math.round(dropped / step));
    return base('deload', roundKg(lastAssist + steps * step), res.reps, 'more');
  }
  // hold, hold_reps, hold_form, hold_wait, bodyweight (assist at or above bodyweight): the assist stays
  const note: AssistNote = res.note === 'bodyweight' ? 'hold_reps' : res.note;
  return base(note, lastAssist, res.reps, 'same');
}

/** Warm-up ramp for an assisted lift: the ramp runs on the lifted load, then each set gets MORE help than the working set. */
export function assistedWarmups(workingAssistKg: number, bodyKg: number | null | undefined, cls: ExerciseClass, step: number): RampSet[] {
  const bw = bodyKg != null && Number.isFinite(bodyKg) && bodyKg > 0 ? bodyKg : DEFAULT_BODY_KG;
  const eff = effectiveKg(workingAssistKg, bw);
  const ramp = warmupSets(eff, cls, step);
  const out: RampSet[] = [];
  let prev = Infinity;
  for (const r of ramp) {
    const assist = snapToStep(Math.max(0, bw - r.weightKg), step);
    if (assist <= workingAssistKg || assist >= prev) continue;
    out.push({ weightKg: assist, reps: r.reps });
    prev = assist;
  }
  return out;
}
