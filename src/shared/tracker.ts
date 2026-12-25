// Routine tracker (Phase 163, plan 3.2 and 9.6): one routine day compared week by week. Pure: no DOM, no storage, no clock.

import { addDays, type DayKey } from './dates';
import { exKey, isCardioSet, routineDayId, trainDayOf, type TrainDayId } from './dayMatch';
import { sessionStats, type EngineSet } from './engine/sessionStats';
import { dayOfSession, effectiveSets, finishedSessions, isAssistedRef, summaryOf, DEFAULT_BODY_KG } from './history';
import { planWeeks, type PlanWeek } from './recapPlayer';
import type { Routine } from './routine';
import { weekStartOf, type WeekStart } from './schedule';
import { refId, type Session } from './session';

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

export interface Totals {
  sets: number;
  reps: number;
  volume: number;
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
  /** Totals per exercise key, so two workouts can be compared on the exercises both did (Phase 180). */
  per: Record<string, Totals>;
  /** The Deload or Cut the workout was started under. */
  phase?: 'deload' | 'cut';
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

const cmpTop = (a: TopSet, b: TopSet): number => a.loadKg - b.loadKg || a.reps - b.reps || a.seconds - b.seconds;

function toSession(s: Session, bodyKg: number): TrackSession {
  const lifted: Session = { ...s, items: s.items.map((it) => ({ ...it, sets: it.sets.filter((x) => !isCardioSet(x)) })) };
  const st = summaryOf(lifted, bodyKg);
  const tops = new Map<string, TopSet>();
  const per: Record<string, Totals> = {};
  for (const it of lifted.items) {
    const eff = effectiveSets(it, bodyKg);
    const own = sessionStats(eff);
    if (own.workingSets > 0) {
      const t = (per[exKey(it)] ??= { sets: 0, reps: 0, volume: 0 });
      t.sets += own.workingSets;
      t.reps += own.totalReps;
      t.volume += own.volume;
    }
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
    per,
    ...(s.phase ? { phase: s.phase.kind } : {}),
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
export function changeOf(now: Totals, was: Totals): TrackChange {
  const by = now.volume > 0 && was.volume > 0 ? 'volume' : now.reps > 0 && was.reps > 0 ? 'reps' : 'sets';
  const pct = was[by] > 0 ? Math.round(((now[by] - was[by]) / was[by]) * 100) : 0;
  return { by, dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'same', pct: Math.abs(pct) };
}

export function topDir(now: TopSet, was: TopSet): TrackDir {
  const d = cmpTop(now, was);
  return d > 0 ? 'up' : d < 0 ? 'down' : 'same';
}

// ---------- combined history of similar days (Phase 180, MILESTONE_18_PLAN 3.7 and 8.5) ----------

export interface SharedChange {
  /** Exercise keys both workouts did, and those only one of them did (listed separately, never compared). */
  shared: string[];
  onlyNow: string[];
  onlyWas: string[];
  /** The two did different exercises: label the numbers "Same N exercises". */
  partial: boolean;
  /** Totals over `shared` only. */
  now: Totals;
  was: Totals;
  /** Missing when nothing is shared. */
  change?: TrackChange;
}

function totalsOf(s: TrackSession, keys: readonly string[]): Totals {
  const out: Totals = { sets: 0, reps: 0, volume: 0 };
  for (const k of keys) {
    const t = s.per[k]!;
    out.sets += t.sets;
    out.reps += t.reps;
    out.volume += t.volume;
  }
  return out;
}

export function sharedChange(now: TrackSession, was: TrackSession): SharedChange {
  const shared = Object.keys(now.per).filter((k) => k in was.per);
  const onlyNow = Object.keys(now.per).filter((k) => !(k in was.per));
  const onlyWas = Object.keys(was.per).filter((k) => !(k in now.per));
  const a = totalsOf(now, shared);
  const b = totalsOf(was, shared);
  return { shared, onlyNow, onlyWas, partial: onlyNow.length > 0 || onlyWas.length > 0, now: a, was: b, ...(shared.length > 0 ? { change: changeOf(a, b) } : {}) };
}

/** How strong `was` was against `now` on what both did (above 1 = stronger then). 0 = nothing to compare. */
function strength(now: TrackSession, was: TrackSession): number {
  const c = sharedChange(now, was);
  if (!c.change) return 0;
  const by = c.change.by;
  return c.now[by] > 0 ? c.was[by] / c.now[by] : 0;
}

export interface GroupTrackOptions extends TrackOptions {
  /** The routine day being viewed; `members` is its group. */
  routineId: string;
  dayId: string;
  weekStart: WeekStart;
  /** Set while the viewed routine is in use: weeks are filled up to today. */
  today?: DayKey;
}

/** Like `trackDay`, over every workout of the combined days, in calendar weeks. */
export function trackGroup(sessions: readonly Session[], members: readonly TrainDayId[], against: TrackAgainst, opts: GroupTrackOptions): DayTrack {
  const viewed = routineDayId(opts.routineId, opts.dayId);
  const wanted = new Set<TrainDayId>([viewed, ...members]);
  const own = finishedSessions(sessions)
    .filter((s) => !s.cardioOnly && wanted.has(trainDayOf(s)))
    .reverse(); // oldest first
  if (own.length === 0) return { weeks: [] };

  const byWeek = new Map<DayKey, TrackSession[]>();
  let viewedFrom: DayKey | undefined;
  for (const s of own) {
    const day = dayOfSession(s);
    const from = weekStartOf(day, opts.weekStart);
    if (trainDayOf(s) === viewed) viewedFrom ??= from;
    const list = byWeek.get(from) ?? [];
    list.push(toSession(s, opts.bodyKg?.(day) ?? DEFAULT_BODY_KG));
    byWeek.set(from, list);
  }

  const keys = [...byWeek.keys()].sort();
  const lastDone = keys[keys.length - 1]!;
  const thisWeek = opts.today ? weekStartOf(opts.today, opts.weekStart) : lastDone;
  const end = thisWeek > lastDone ? thisWeek : lastDone;
  const all: TrackWeek[] = [];
  for (let from = keys[0]!; from <= end; from = addDays(from, 7)) {
    const done = byWeek.get(from) ?? [];
    const to = addDays(from, 6);
    // A week is missed only after the viewed day itself was first done, and only once it is over.
    if (done.length === 0 && (viewedFrom === undefined || from < viewedFrom || (opts.today !== undefined && to >= opts.today))) continue;
    const days = done.length > 0 ? done.map((x) => x.day) : [from];
    all.push({ from, to, deload: days.some((d) => opts.isDeload?.(d) === true), sessions: done });
  }

  const done = all.filter((w) => w.sessions.length > 0);
  const current = done[done.length - 1]!;
  const others = done.slice(0, -1);
  const now = sessionOf(current)!;
  let compare: TrackWeek | undefined;
  if (against === 'previous') compare = others[others.length - 1];
  else if (against === 'first') compare = others[0];
  else if (against === 'best') {
    let top = 0;
    for (const w of others) {
      const v = strength(now, sessionOf(w)!);
      if (v > 0 && v >= top) [top, compare] = [v, w];
    }
  } else {
    const at = opts.weekFrom;
    compare = at ? others.find((w) => w.from <= at && at <= w.to) : undefined;
  }
  return { weeks: all, current, ...(compare ? { compare } : {}) };
}

export interface PastTop {
  day: DayKey;
  sessionId: string;
  top: TopSet;
}

/** Every top set of one exercise across the track, oldest first. */
export function exerciseHistory(track: DayTrack, key: string): PastTop[] {
  return track.weeks.flatMap((w) => w.sessions.flatMap((s) => s.tops.filter((t) => t.key === key).map((top) => ({ day: s.day, sessionId: s.id, top }))));
}

/** The last earlier time each exercise of `sessionId` was done, on any of the combined days. */
export function earlierTops(track: DayTrack, sessionId: string): Map<string, PastTop> {
  const out = new Map<string, PastTop>();
  for (const s of track.weeks.flatMap((w) => w.sessions)) {
    if (s.id === sessionId) {
      const own = new Set(s.tops.map((t) => t.key));
      return new Map([...out].filter(([k]) => own.has(k)));
    }
    for (const top of s.tops) out.set(top.key, { day: s.day, sessionId: s.id, top });
  }
  return new Map();
}

// ---------- charts (Phase 182, MILESTONE_18_PLAN 8.7) ----------

/** Best workout of each week; a missed week is a gap. Without any weight the line counts reps. */
export function volumeLine(weeks: readonly TrackWeek[]): { by: 'volume' | 'reps'; points: { x: DayKey; y: number | null }[]; done: number } {
  const by = weeks.some((w) => w.sessions.some((s) => s.volume > 0)) ? 'volume' : 'reps';
  const points = weeks.map((w) => ({ x: w.from, y: w.sessions.length > 0 ? Math.round(Math.max(...w.sessions.map((s) => s[by]))) : null }));
  return { by, points, done: points.filter((p) => p.y !== null).length };
}

/** One value per week the exercise was done: the week's best set as weight, else reps, else seconds. */
export function topTrend(weeks: readonly TrackWeek[], key: string): number[] {
  const best = weeks.flatMap((w) => {
    const tops = w.sessions.flatMap((s) => s.tops.filter((x) => x.key === key));
    return tops.length > 0 ? [tops.reduce((a, b) => (cmpTop(b, a) > 0 ? b : a))] : [];
  });
  const by = best.some((x) => x.loadKg > 0) ? 'loadKg' : best.some((x) => x.reps > 0) ? 'reps' : 'seconds';
  return best.map((x) => x[by]);
}
