// Compare (Phase 206, plan 3.7): me against one followed person over the shared period. Pure: no DOM, no storage, no clock.
// Both sides go through the same rules. Weights stay in kg here; the screen converts them to the viewer's units.

import { daysBetween, isDayKey, type DayKey } from '../dates';
import { isWorking, setWeight, type EngineSet } from '../engine/sessionStats';
import { dayOfSession, finishedSessions, summaryOf } from '../history';
import { bodyKgOn, isAssistedRef, rankedSets, type BodyReading } from '../loadModel';
import type { Session } from '../session';

export type CustomSlug = (id: string) => string | undefined;

/** The first day their copy has anything for: the phone is never told the start day itself. Null = nothing dated. */
export function compareStart(days: readonly unknown[]): DayKey | null {
  let first: DayKey | null = null;
  for (const d of days) if (typeof d === 'string' && isDayKey(d) && (first === null || d < first)) first = d;
  return first;
}

/** Finished workouts that started inside the period. */
export function sessionsBetween(sessions: readonly Session[], from: DayKey, to: DayKey): Session[] {
  return finishedSessions([...sessions]).filter((s) => {
    if (!Number.isFinite(Date.parse(s.startedAt))) return false;
    const day = dayOfSession(s);
    return day >= from && day <= to;
  });
}

export interface SideTotals {
  /** Workouts per week, one decimal. A period under a week counts as one week. */
  perWeek: number;
  sets: number;
  /** kg x reps, the same figure each workout's summary shows. */
  volumeKg: number;
}

/** `sessions` must already be the period's own (`sessionsBetween`). */
export function sideTotals(sessions: readonly Session[], readings: readonly BodyReading[], from: DayKey, to: DayKey): SideTotals {
  const weeks = Math.max(1, (daysBetween(from, to) + 1) / 7);
  let sets = 0;
  let volume = 0;
  for (const s of sessions) {
    const sum = summaryOf(s, bodyKgOn(readings, dayOfSession(s)) ?? undefined);
    sets += sum.workingSets;
    volume += sum.volume;
  }
  return { perWeek: Math.round((sessions.length / weeks) * 10) / 10, sets, volumeKg: Math.round(volume) };
}

export interface BestSet {
  /** As logged: the weight, or the help on an assisted exercise. 0 = bodyweight only. */
  weightKg: number;
  reps: number;
  assisted: boolean;
  /** What was really lifted, for ranking. */
  liftedKg: number;
}

const better = (a: BestSet, b: BestSet): boolean => a.liftedKg > b.liftedKg || (a.liftedKg === b.liftedKg && a.reps > b.reps);

/** Best working set per exercise slug: the most lifted, then the most reps. */
export function bestSets(sessions: readonly Session[], readings: readonly BodyReading[], customSlug: CustomSlug): Map<string, BestSet> {
  const out = new Map<string, BestSet>();
  for (const s of sessions) {
    const day = dayOfSession(s);
    for (const it of s.items) {
      const slug = it.ref.kind === 'lib' ? it.ref.slug : customSlug(it.ref.id);
      if (!slug) continue;
      const logged = it.sets as EngineSet[];
      const lifted = rankedSets(it.ref, logged, day, readings);
      logged.forEach((x, i) => {
        if (!isWorking(x)) return;
        const next = { weightKg: setWeight(x), reps: x.reps as number, assisted: isAssistedRef(it.ref), liftedKg: setWeight(lifted[i]!) };
        const cur = out.get(slug);
        if (!cur || better(next, cur)) out.set(slug, next);
      });
    }
  }
  return out;
}

/** Exercises both did. */
export function bothDid(mine: ReadonlyMap<string, BestSet>, theirs: ReadonlyMap<string, BestSet>): { slug: string; mine: BestSet; theirs: BestSet }[] {
  return [...mine].flatMap(([slug, m]) => {
    const t = theirs.get(slug);
    return t ? [{ slug, mine: m, theirs: t }] : [];
  });
}
