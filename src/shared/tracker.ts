// Routine tracker (Phase 163, plan 3.2 and 9.6): one routine day compared week by week. Pure: no DOM, no storage, no clock.

import { addDays, type DayKey } from './dates';
import { sessionStats, type EngineSet } from './engine/sessionStats';
import { dayOfSession, effectiveSets, finishedSessions, isAssistedRef, summaryOf, DEFAULT_BODY_KG } from './history';
import { planWeeks, type PlanWeek } from './recapPlayer';
import type { Routine } from './routine';
import { refId, type Session, type SetLog } from './session';

export type TrackAgainst = 'previous' | 'first' | 'best' | 'week';
export type TrackDir = 'up' | 'down' | 'same';

export interface TopSet {
  /** Exercise key: `refId`, plus the variation so grips do not mix. */
  key: string;
  ref: string;
  assisted: boolean;
  /** What was logged (for an assisted machine: the help). */
  weightKg: number;
  /** What was lifted (assisted: body weight minus the help). Compared first, then reps, then seconds. */
  loadKg: number;
  reps: number;
  seconds: number;
}

export interface TrackSession {
  id: string;
  day: DayKey;
  sets: number;
  reps: number;
  volume: number;
  minutes: number;
  tops: TopSet[];
  /** `refId` of skipped exercises. */
  skipped: string[];
}

export interface TrackWeek {
  from: DayKey;
  to: DayKey;
  deload: boolean;
  /** Oldest first; empty = the day was missed that week. */
  sessions: TrackSession[];
}

export interface DayTrack {
  /** Oldest first, starting with the first week this day was done. */
  weeks: TrackWeek[];
  current?: TrackWeek;
  compare?: TrackWeek;
}

export interface TrackOptions {
  /** With `against: 'week'`: any day of the chosen week. */
  weekFrom?: DayKey;
  isDeload?: (day: DayKey) => boolean;
  bodyKg?: (day: DayKey) => number;
}

/**
 * The plan weeks of one routine (`planWeeks` over its own sessions only, so free workouts are left out), with a week added for
 * every full 7 days that had none. `today` set = also fill up to today (the routine still in use).
 */
export function trackWeeks(sessions: readonly Session[], routine: Routine, now: number, today?: DayKey): PlanWeek[] {
  const own = finishedSessions(sessions).filter((s) => s.routineId === routine.id);
  const out: PlanWeek[] = [];
  const fill = (after: DayKey, before: DayKey) => {
    for (let from = addDays(after, 1); addDays(from, 6) < before; from = addDays(from, 7)) {
      out.push({ kind: 'plan', from, to: addDays(from, 6), closedBy: 'cap', finished: true, sessionIds: [], missedDays: [] });
    }
  };
  for (const w of planWeeks(own, routine, now)) {
    const last = out[out.length - 1];
    if (last) fill(last.to, w.from);
    out.push(w);
  }
  const last = out[out.length - 1];
  if (last && today) fill(last.to, today);
  return out;
}

const hasCardio = (x: SetLog): boolean => x.distanceM != null || x.calories != null || x.incline != null;
const exKey = (it: Session['items'][number]): string => `${refId(it.ref)}${it.variation ? `|${it.variation}` : ''}`;
const cmpTop = (a: TopSet, b: TopSet): number => a.loadKg - b.loadKg || a.reps - b.reps || a.seconds - b.seconds;

function toSession(s: Session, bodyKg: number): TrackSession {
  const lifted: Session = { ...s, items: s.items.map((it) => ({ ...it, sets: it.sets.filter((x) => !hasCardio(x)) })) };
  const st = summaryOf(lifted, bodyKg);
  const tops = new Map<string, TopSet>();
  for (const it of lifted.items) {
    const eff = effectiveSets(it, bodyKg);
    it.sets.forEach((x, i) => {
      if (sessionStats([x as EngineSet]).workingSets === 0) return;
      const top: TopSet = {
        key: exKey(it), ref: refId(it.ref), assisted: isAssistedRef(it.ref),
        weightKg: x.weightKg ?? 0, loadKg: eff[i]?.weightKg ?? 0, reps: x.reps ?? 0, seconds: x.seconds ?? 0,
      };
      const old = tops.get(top.key);
      if (!old || cmpTop(top, old) > 0) tops.set(top.key, top);
    });
  }
  return {
    id: s.id,
    day: dayOfSession(s),
    sets: st.workingSets,
    reps: st.totalReps,
    volume: st.volume,
    minutes: st.minutes,
    tops: [...tops.values()],
    skipped: [...new Set(s.items.filter((it) => it.status === 'skipped' && sessionStats(it.sets as EngineSet[]).workingSets === 0).map((it) => refId(it.ref)))],
  };
}

/** The session of a week that is compared: the later one. */
export const sessionOf = (w: TrackWeek | undefined): TrackSession | undefined => w?.sessions[w.sessions.length - 1];

export function trackDay(sessions: readonly Session[], routineId: string, dayId: string, weeks: readonly PlanWeek[], against: TrackAgainst, opts: TrackOptions = {}): DayTrack {
  const byId = new Map(finishedSessions(sessions).filter((s) => s.routineId === routineId && s.dayId === dayId).map((s) => [s.id, s]));
  const all: TrackWeek[] = [];
  for (const w of weeks) {
    const done = w.sessionIds.flatMap((id) => byId.get(id) ?? []).map((s) => toSession(s, opts.bodyKg?.(dayOfSession(s)) ?? DEFAULT_BODY_KG));
    // Before the day was first done it cannot be "missed"; a week still running cannot be missed yet.
    if (done.length === 0 && (all.length === 0 || !w.finished)) continue;
    const days = done.length > 0 ? done.map((x) => x.day) : [w.from];
    all.push({ from: w.from, to: w.to, deload: days.some((d) => opts.isDeload?.(d) === true), sessions: done });
  }
  const done = all.filter((w) => w.sessions.length > 0);
  const current = done[done.length - 1];
  if (!current) return { weeks: all };
  const others = done.slice(0, -1);
  let compare: TrackWeek | undefined;
  if (against === 'previous') compare = others[others.length - 1];
  else if (against === 'first') compare = others[0];
  else if (against === 'best') compare = others.reduce<TrackWeek | undefined>((best, w) => (!best || volumeOf(w) >= volumeOf(best) ? w : best), undefined);
  else {
    const at = opts.weekFrom;
    compare = at ? others.find((w) => w.from <= at && at <= w.to) : undefined;
  }
  return { weeks: all, current, ...(compare ? { compare } : {}) };
}

/** A week's volume for a day: its best session, so doing the day twice does not count double. */
const volumeOf = (w: TrackWeek): number => Math.max(0, ...w.sessions.map((s) => s.volume));

export interface TrackChange {
  by: 'volume' | 'reps' | 'sets';
  dir: TrackDir;
  /** Whole percent, never negative. */
  pct: number;
}

/** Volume; without weights (bodyweight, timed) reps, then sets. */
export function changeOf(now: TrackSession, was: TrackSession): TrackChange {
  const by = now.volume > 0 && was.volume > 0 ? 'volume' : now.reps > 0 && was.reps > 0 ? 'reps' : 'sets';
  const pct = was[by] > 0 ? Math.round(((now[by] - was[by]) / was[by]) * 100) : 0;
  return { by, dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'same', pct: Math.abs(pct) };
}

export function topDir(now: TopSet, was: TopSet): TrackDir {
  const d = cmpTop(now, was);
  return d > 0 ? 'up' : d < 0 ? 'down' : 'same';
}
