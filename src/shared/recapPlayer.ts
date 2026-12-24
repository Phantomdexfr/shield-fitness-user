// Recap data engine (Phase 129, docs/MILESTONE_13_PLAN.md 4.5 and section 8). Pure: no DOM, no storage, no network, no clock
// (`now` is a parameter). One summary that feeds the recap player for a just-finished session, a day or a plan week.
//
// Load share, not "tension": for every muscle the sum of (effective load x reps x muscle weight), in the user's unit, and always
// labelled "estimated". The app cannot measure tension. Edited or deleted history is never cached: every call reads the sessions it
// is given, so a replay is always computed fresh.
//
// Rules frozen here (each has a test, see tests/shared/recapPlayer129.test.ts):
//  - Working sets only: tag normal or superset (warm-up and drop sets never count, as the engine's `isWorking`). A set logged on an
//    item that was skipped afterwards still counts (the work was done, same as the session summary); a skipped item with no set adds
//    nothing and is counted in `skippedExercises`.
//  - Dumbbells: the logged weight is PER HAND (owner answer 2, the logger label says so), so the load of a rep is twice the logged
//    weight, the same as the badges' `per_hand` load mode. The result says so in `dumbbells`.
//  - A muscle takes part only with a weight of at least `MIN_SHARE_WEIGHT` (0.3) in the exercise; stabiliser crumbs are ignored.
//  - Cardio never touches kg and never a muscle; mobility (stretches, rolls) is sets and time only and does not tire a muscle;
//    bands, holds and carries credit their muscles with sets and time but add no kg.
//  - Advice is the recovery state at `now + 24 h` (the next day), and only when the scope holds the newest finished session.

import { addDays, istDayKey, weekdayOfKey, type DayKey } from './dates';
import { effectiveKg, bodyKgOn, type BodyReading } from './loadModel';
import { sessionPRs, type PRMetric } from './pr';
import { recoveryMap, sizeOf, trackedMuscles, HOUR_MS, type RecoveryEntry, type RecoveryInfo } from './recovery';
import type { Routine } from './routine';
import { refId, type Session, type SessionItem, type SetLog } from './session';
import type { Taxonomy } from './muscles';
import { kgToLb, roundKg } from './units';

// ---------- constants ----------

/** A muscle counts in the recap only when its weight in the exercise is at least this (low-emphasis primary = 0.3). */
export const MIN_SHARE_WEIGHT = 0.3;
/** A muscle is "primary" for a record line when its weight is at least this (the recovery clock's TRAINED_WEIGHT). */
export const PRIMARY_WEIGHT = 0.6;
/** Muscle stops with their own caption; the rest are grouped. */
export const STOP_MAX = 8;
/** Exercises named in one muscle stop. */
export const STOP_EXERCISES = 5;
/** A plan week closes at the latest this many days after its first session day (that day included). */
export const PLAN_WEEK_CAP_DAYS = 7;
/** Advice is the recovery state this long after `now`. */
export const ADVICE_AHEAD_MS = 24 * HOUR_MS;
export const DUMBBELLS: 'per_hand' = 'per_hand';

// ---------- input ----------

export type RecapKind = 'weighted' | 'bodyweight' | 'assisted' | 'timed' | 'carry' | 'cardio' | 'band' | 'mobility';

/** What the caller knows about one exercise (keyed by `refId`). A missing entry is a "not mapped" exercise. */
export interface RecapExercise {
  name: string;
  /** Detailed muscle id -> weight for the exercise as logged (`exerciseWeights`; a custom exercise passes its stored picks). */
  weights: Readonly<Record<string, number>>;
  /** Default 'weighted'. */
  kind?: RecapKind;
  /** Weighted only. Default 'total' (the logged weight is the whole load); dumbbells pass 'per_hand'. */
  loadMode?: 'total' | 'per_hand';
  /** Bodyweight kind only: share of bodyweight that is lifted. Default 1. */
  bwFraction?: number;
}

export type RecapScope =
  | { kind: 'session'; id: string }
  | { kind: 'day'; day: DayKey }
  /** The plan week that contains `day` (see `planWeeks`). */
  | { kind: 'week'; day: DayKey };

export interface RecapInput {
  scope: RecapScope;
  /** Every session the person has (open ones are only used for the recovery clock). */
  sessions: readonly Session[];
  exercises: Readonly<Record<string, RecapExercise>>;
  taxonomy: Taxonomy;
  bodyReadings?: readonly BodyReading[];
  /** The plan that defines a week. Null or no days: Monday to Sunday IST. */
  routine?: Routine | null;
  unit?: 'kg' | 'lb';
  now: number;
  /** Custom exercise id -> slug, only for grip-separated records (see `sessionPRs`). Optional. */
  customSlug?: (id: string) => string | undefined;
  /** Test hook, default `STOP_MAX`. */
  maxStops?: number;
}

// ---------- output ----------

export type RecapStatus = 'ok' | 'empty' | 'not_finished';
export type Advice = 'rest' | 'light' | 'ready';

export interface RecapExerciseRow {
  ref: string;
  name: string;
  kind: RecapKind;
  sets: number;
  reps: number;
  seconds: number;
  /** Sum of load x reps in kg (0 when the exercise adds no kg). */
  volumeKg: number;
  /** Heaviest load or carried weight in kg of a working set (0 when none). */
  topKg: number;
  /** Bodyweight work with no bodyweight on record: reps are shown, no kg. */
  repsOnly: boolean;
  /** An assisted lift with no bodyweight on record used 70 kg. */
  bodyEstimated: boolean;
}

export interface RecapRecord {
  ref: string;
  slug: string;
  name: string;
  metric: PRMetric;
  /** In the display unit for weight, e1rm and volume; reps stay reps. */
  value: number;
  previous: number | null;
}

export interface MuscleStop {
  id: string;
  rank: number;
  sets: number;
  reps: number;
  seconds: number;
  loadKg: number;
  /** In the display unit. */
  load: number;
  /** Share of the summed muscle load, 0..1 (3 dp); 0 for every muscle when nothing carried kg. */
  share: number;
  exercises: Array<{ ref: string; name: string; sets: number }>;
  records: RecapRecord[];
}

export interface GroupedStop {
  ids: string[];
  sets: number;
  loadKg: number;
  load: number;
  share: number;
}

export interface DayStat {
  day: DayKey;
  sessions: number;
  workingSets: number;
  volumeKg: number;
  /** Share of the scope's volume, 0..1 (3 dp). */
  share: number;
  topMuscles: string[];
  /** Plan day names of the sessions that day (own names first, as logged). */
  names: string[];
}

export interface AdviceRow {
  id: string;
  advice: Advice;
  /** The recovery state at the advice time. */
  state: RecoveryInfo['state'];
  hoursLeft: number;
}

export interface NextDayCard {
  dayId: string;
  name: string;
  exerciseCount: number;
  muscles: Array<{ id: string; advice: Advice }>;
  /** go = every target muscle ready; wait = none ready; mixed = some. */
  verdict: 'go' | 'mixed' | 'wait';
}

export interface WeekChange {
  from: DayKey;
  to: DayKey;
  sessions: number;
  workingSets: number;
  volumeKg: number;
  sessionsDelta: number;
  setsDelta: number;
  volumeDeltaKg: number;
  /** Whole percent of the previous volume; null when the previous week carried no kg. */
  volumePct: number | null;
  muscles: Array<{ id: string; deltaKg: number }>;
}

export interface Recap {
  status: RecapStatus;
  scope: RecapScope;
  from: DayKey | null;
  to: DayKey | null;
  sessionIds: string[];
  unit: 'kg' | 'lb';
  /** Always 'estimated': the app cannot measure muscle tension. */
  label: 'estimated';
  dumbbells: 'per_hand';
  /** No muscle stops worth a fly-through: a cardio-only or one-set recap. The player plays a short card. */
  shortRecap: boolean;
  totals: { sessions: number; minutes: number; exercises: number; workingSets: number; reps: number; volumeKg: number; volume: number };
  stops: MuscleStop[];
  grouped: GroupedStop | null;
  untouched: string[];
  records: RecapRecord[];
  exercises: RecapExerciseRow[];
  cardio: { minutes: number; distanceM: number; maxIncline: number | null; calories: number };
  mobility: { sets: number; seconds: number };
  holds: { seconds: number; carrySeconds: number; carryTopKg: number };
  skippedExercises: number;
  /** Ref ids of exercises with no muscle map (custom exercise deleted, unknown slug): sets and reps count, muscles do not. */
  notMapped: string[];
  /** Day strip: every day of a week window, or the one day. */
  days: DayStat[];
  /** Week scope only. */
  week: { kind: 'plan' | 'calendar'; closedBy: 'plan' | 'cap' | 'calendar'; missedDays: Array<{ id: string; name: string }> } | null;
  missedMuscles: string[];
  change: WeekChange | null;
  /** Null on an old replay (the scope does not hold the newest finished session). */
  latest: boolean;
  advice: AdviceRow[] | null;
  nextDay: NextDayCard | null;
}

// ---------- small helpers ----------

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const toUnit = (kg: number, unit: 'kg' | 'lb'): number => (unit === 'lb' ? kgToLb(kg) : roundKg(kg));
const num = (n: number | null | undefined): number => (n != null && Number.isFinite(n) && n > 0 ? n : 0);
const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export const dayOf = (s: Session): DayKey => istDayKey(Date.parse(s.startedAt));
const isFinished = (s: Session): boolean => s.endedAt !== undefined && s.items.length > 0;
const startMs = (s: Session): number => Date.parse(s.startedAt);
const asc = (a: Session, b: Session): number => startMs(a) - startMs(b) || byId(a.id, b.id);

const advOf = (state: RecoveryInfo['state']): Advice => (state === 'fatigued' ? 'rest' : state === 'recovering' ? 'light' : 'ready');

const kindOf = (info: RecapExercise | undefined): RecapKind => info?.kind ?? 'weighted';
const NO_MUSCLE: ReadonlySet<RecapKind> = new Set(['cardio', 'mobility']);
const TIME_BASED: ReadonlySet<RecapKind> = new Set(['timed', 'carry', 'mobility']);

/** Is this logged set part of the recap? Warm-up and drop sets never are. */
function counts(kind: RecapKind, known: boolean, s: SetLog): boolean {
  const tag = s.tag ?? 'normal';
  if (tag !== 'normal' && tag !== 'superset') return false;
  const reps = num(s.reps);
  const secs = num(s.seconds);
  if (kind === 'cardio') return secs > 0 || num(s.distanceM) > 0;
  if (TIME_BASED.has(kind)) return secs > 0;
  if (!known) return reps >= 1 || secs > 0; // an unmapped exercise: take what was logged
  return reps >= 1;
}

/** Load in kg of one rep of a set, or null when this set carries no kg (reps are still counted). */
function repLoad(kind: RecapKind, info: RecapExercise | undefined, s: SetLog, bodyKg: number | null): number | null {
  const w = num(s.weightKg);
  if (kind === 'weighted') return w > 0 ? (info?.loadMode === 'per_hand' ? 2 * w : w) : null;
  if (kind === 'bodyweight') return bodyKg == null ? null : (info?.bwFraction ?? 1) * bodyKg + w;
  if (kind === 'assisted') return effectiveKg(w, bodyKg);
  return null; // band, timed, carry, cardio, mobility never add kg
}

// ---------- plan weeks ----------

export interface PlanWeek {
  kind: 'plan' | 'calendar';
  from: DayKey;
  to: DayKey;
  closedBy: 'plan' | 'cap' | 'calendar' | 'open';
  /** A plan week is finished when every plan day was logged or the 7-day cap has passed; a calendar week when Sunday is over. */
  finished: boolean;
  sessionIds: string[];
  missedDays: Array<{ id: string; name: string }>;
}

/**
 * Weeks that hold at least one finished session, oldest first (owner answer 5, an [A] rule until he sees it).
 *  - With a routine: a week starts on the IST day of the first finished session after the previous week closed. It closes when
 *    every day of the routine has been logged at least once (it ends at the end of that IST day, so sessions the same day stay in),
 *    or when `PLAN_WEEK_CAP_DAYS` days have passed from the start day, whichever is first. Sessions that are not a plan day
 *    (free workouts, a day since deleted) sit in the week but do not tick a plan day.
 *  - With no routine, or one with no days: Monday to Sunday IST.
 */
export function planWeeks(sessions: readonly Session[], routine: Routine | null | undefined, now: number): PlanWeek[] {
  const list = sessions.filter((s) => isFinished(s) && !s.cardioOnly).sort(asc);
  const today = istDayKey(now);
  const days = routine?.days ?? [];
  const out: PlanWeek[] = [];
  if (days.length === 0) {
    const by = new Map<DayKey, Session[]>();
    for (const s of list) {
      const d = dayOf(s);
      const monday = addDays(d, -weekdayOfKey(d));
      by.set(monday, [...(by.get(monday) ?? []), s]);
    }
    for (const monday of [...by.keys()].sort()) {
      const to = addDays(monday, 6);
      out.push({ kind: 'calendar', from: monday, to, closedBy: 'calendar', finished: today > to, sessionIds: (by.get(monday) ?? []).map((s) => s.id), missedDays: [] });
    }
    return out;
  }
  const planIds = new Set(days.map((d) => d.id));
  let i = 0;
  while (i < list.length) {
    const first = list[i] as Session;
    const from = dayOf(first);
    const cap = addDays(from, PLAN_WEEK_CAP_DAYS - 1);
    const logged = new Set<string>();
    const ids: string[] = [];
    let closeDay: DayKey | null = null;
    let j = i;
    while (j < list.length) {
      const s = list[j] as Session;
      const d = dayOf(s);
      if (d > (closeDay ?? cap)) break;
      ids.push(s.id);
      if (s.dayId && planIds.has(s.dayId)) logged.add(s.dayId);
      if (closeDay === null && logged.size === planIds.size) closeDay = d;
      j++;
    }
    const capped = closeDay === null && today > cap;
    out.push({
      kind: 'plan',
      from,
      to: closeDay ?? cap,
      closedBy: closeDay !== null ? 'plan' : capped ? 'cap' : 'open',
      finished: closeDay !== null || capped,
      sessionIds: ids,
      missedDays: days.filter((d) => !logged.has(d.id)).map((d) => ({ id: d.id, name: d.name })),
    });
    i = j;
  }
  return out;
}

// ---------- aggregation ----------

interface MuscleAcc {
  sets: number;
  reps: number;
  seconds: number;
  loadKg: number;
  ex: Map<string, { sets: number; kg: number }>;
}
interface ExAcc extends RecapExerciseRow {
  distanceM: number;
}
interface Agg {
  muscles: Map<string, MuscleAcc>;
  exercises: Map<string, ExAcc>;
  workingSets: number;
  reps: number;
  volumeKg: number;
  minutes: number;
  cardio: { seconds: number; distanceM: number; maxIncline: number; hasIncline: boolean; calories: number };
  mobility: { sets: number; seconds: number };
  holds: { seconds: number; carrySeconds: number; carryTopKg: number };
  skipped: number;
  notMapped: Set<string>;
}

function aggregate(list: readonly Session[], input: RecapInput): Agg {
  const agg: Agg = {
    muscles: new Map(), exercises: new Map(), workingSets: 0, reps: 0, volumeKg: 0, minutes: 0,
    cardio: { seconds: 0, distanceM: 0, maxIncline: 0, hasIncline: false, calories: 0 },
    mobility: { sets: 0, seconds: 0 }, holds: { seconds: 0, carrySeconds: 0, carryTopKg: 0 }, skipped: 0, notMapped: new Set(),
  };
  const readings = input.bodyReadings ?? [];
  for (const s of list) {
    const a = startMs(s);
    const b = s.endedAt ? Date.parse(s.endedAt) : a;
    if (Number.isFinite(a) && Number.isFinite(b)) agg.minutes += Math.max(0, Math.round((b - a) / 60000));
    const bodyKg = bodyKgOn(readings, dayOf(s));
    for (const it of s.items) addItem(agg, it, input.exercises[refId(it.ref)], refId(it.ref), bodyKg);
  }
  return agg;
}

function addItem(agg: Agg, it: SessionItem, info: RecapExercise | undefined, ref: string, bodyKg: number | null): void {
  const kind = kindOf(info);
  const known = info !== undefined;
  const sets = it.sets.filter((x) => counts(kind, known, x));
  if (sets.length === 0) {
    if (it.status === 'skipped') agg.skipped += 1;
    return;
  }
  if (!known) agg.notMapped.add(ref);
  let row = agg.exercises.get(ref);
  if (!row) {
    row = { ref, name: info?.name ?? '', kind, sets: 0, reps: 0, seconds: 0, volumeKg: 0, topKg: 0, repsOnly: false, bodyEstimated: false, distanceM: 0 };
    agg.exercises.set(ref, row);
  }
  for (const s of sets) {
    const reps = num(s.reps);
    const secs = num(s.seconds);
    const per = repLoad(kind, info, s, bodyKg);
    if (kind === 'cardio') {
      agg.cardio.seconds += secs;
      agg.cardio.distanceM += num(s.distanceM);
      agg.cardio.calories += num(s.calories);
      if (num(s.incline) > 0) { agg.cardio.hasIncline = true; agg.cardio.maxIncline = Math.max(agg.cardio.maxIncline, num(s.incline)); }
      row.seconds += secs;
      row.distanceM += num(s.distanceM);
      row.sets += 1;
      continue;
    }
    if (kind === 'mobility') {
      agg.mobility.sets += 1;
      agg.mobility.seconds += secs;
      row.sets += 1;
      row.seconds += secs;
      continue;
    }
    agg.workingSets += 1;
    agg.reps += reps;
    row.sets += 1;
    row.reps += reps;
    row.seconds += secs;
    if (kind === 'timed') agg.holds.seconds += secs;
    if (kind === 'carry') {
      agg.holds.carrySeconds += secs;
      agg.holds.carryTopKg = Math.max(agg.holds.carryTopKg, num(s.weightKg));
      row.topKg = Math.max(row.topKg, num(s.weightKg));
    }
    if (kind === 'bodyweight' && bodyKg == null) row.repsOnly = true;
    if (kind === 'assisted' && bodyKg == null) row.bodyEstimated = true;
    const rep = per ?? 0;
    const volume = rep * reps;
    if (per !== null) { row.volumeKg += volume; row.topKg = Math.max(row.topKg, per); agg.volumeKg += volume; }
    if (!info) continue; // not mapped: counts in the totals, never in a muscle
    for (const [id, w] of Object.entries(info.weights)) {
      if (!(w >= MIN_SHARE_WEIGHT)) continue;
      let m = agg.muscles.get(id);
      if (!m) { m = { sets: 0, reps: 0, seconds: 0, loadKg: 0, ex: new Map() }; agg.muscles.set(id, m); }
      const kg = volume * w;
      m.sets += 1;
      m.reps += reps;
      m.seconds += secs;
      m.loadKg += kg;
      const e = m.ex.get(ref) ?? { sets: 0, kg: 0 };
      e.sets += 1;
      e.kg += kg;
      m.ex.set(ref, e);
    }
  }
}

// ---------- the engine ----------

const empty = (input: RecapInput, status: RecapStatus, from: DayKey | null, to: DayKey | null): Recap => ({
  status, scope: input.scope, from, to, sessionIds: [], unit: input.unit ?? 'kg', label: 'estimated', dumbbells: DUMBBELLS, shortRecap: true,
  totals: { sessions: 0, minutes: 0, exercises: 0, workingSets: 0, reps: 0, volumeKg: 0, volume: 0 },
  stops: [], grouped: null, untouched: [], records: [], exercises: [],
  cardio: { minutes: 0, distanceM: 0, maxIncline: null, calories: 0 }, mobility: { sets: 0, seconds: 0 }, holds: { seconds: 0, carrySeconds: 0, carryTopKg: 0 },
  skippedExercises: 0, notMapped: [], days: [], week: null, missedMuscles: [], change: null, latest: false, advice: null, nextDay: null,
});

const touchedSet = (agg: Agg): Set<string> => new Set(agg.muscles.keys());
function isTouched(id: string, touched: ReadonlySet<string>, tax: Taxonomy): boolean {
  if (touched.has(id)) return true;
  const parent = tax.parentOf(id);
  if (parent && parent !== id && touched.has(parent)) return true;
  return tax.childrenOf(id).some((c) => touched.has(c));
}

function rankedIds(agg: Agg): string[] {
  return [...agg.muscles.entries()]
    .sort(([ia, a], [ib, b]) => b.loadKg - a.loadKg || b.sets - a.sets || byId(ia, ib))
    .map(([id]) => id);
}

export function buildRecap(input: RecapInput): Recap {
  const unit = input.unit ?? 'kg';
  const finished = input.sessions.filter(isFinished).sort(asc);
  const scope = input.scope;

  // 1. which sessions
  let picked: Session[] = [];
  let from: DayKey | null = null;
  let to: DayKey | null = null;
  let week: PlanWeek | undefined;
  let weeks: PlanWeek[] = [];
  if (scope.kind === 'session') {
    const s = finished.find((x) => x.id === scope.id);
    if (s) { picked = [s]; from = to = dayOf(s); }
  } else if (scope.kind === 'day') {
    picked = finished.filter((s) => dayOf(s) === scope.day);
    from = to = scope.day;
  } else {
    weeks = planWeeks(finished, input.routine, input.now);
    week = weeks.find((w) => scope.day >= w.from && scope.day <= w.to);
    if (week) {
      from = week.from;
      to = week.to;
      const ids = new Set(week.sessionIds);
      picked = finished.filter((s) => ids.has(s.id));
    }
  }
  if (picked.length === 0) return empty(input, 'empty', from, to);
  if (week && week.kind === 'plan' && !week.finished) return { ...empty(input, 'not_finished', from, to), sessionIds: picked.map((s) => s.id) };

  // 2. numbers
  const agg = aggregate(picked, input);
  const tax = input.taxonomy;
  const order = rankedIds(agg);
  const totalLoad = [...agg.muscles.values()].reduce((a, m) => a + m.loadKg, 0);
  const share = (kg: number): number => (totalLoad > 0 ? r3(kg / totalLoad) : 0);

  // records (judged against finished sessions before each one; the same lift in two sessions keeps the later value)
  const nameOf = (ref: string): string => input.exercises[ref]?.name ?? '';
  const recs = new Map<string, RecapRecord>();
  for (const s of picked) {
    for (const p of sessionPRs(s, finished, false, input.customSlug, input.bodyReadings ?? [])) {
      for (const h of p.hits) {
        const k = `${p.key}|${h.metric}`;
        const conv = (v: number): number => (h.metric === 'reps' ? v : toUnit(v, unit));
        const old = recs.get(k);
        recs.set(k, { ref: p.ref, slug: p.slug, name: nameOf(p.ref), metric: h.metric, value: conv(h.value), previous: old ? old.previous : h.previous === null ? null : conv(h.previous) });
      }
    }
  }
  const records = [...recs.values()];

  const stopOf = (id: string, rank: number): MuscleStop => {
    const m = agg.muscles.get(id) as MuscleAcc;
    return {
      id, rank, sets: m.sets, reps: m.reps, seconds: m.seconds, loadKg: roundKg(m.loadKg), load: toUnit(m.loadKg, unit), share: share(m.loadKg),
      exercises: [...m.ex.entries()].sort(([ra, a], [rb, b]) => b.kg - a.kg || b.sets - a.sets || byId(ra, rb)).slice(0, STOP_EXERCISES).map(([ref, e]) => ({ ref, name: nameOf(ref), sets: e.sets })),
      records: records.filter((r) => (input.exercises[r.ref]?.weights[id] ?? 0) >= PRIMARY_WEIGHT),
    };
  };
  const cap = Math.max(1, input.maxStops ?? STOP_MAX);
  const stops = order.slice(0, cap).map((id, i) => stopOf(id, i + 1));
  const rest = order.slice(cap);
  const grouped: GroupedStop | null = rest.length === 0 ? null : (() => {
    const ms = rest.map((id) => agg.muscles.get(id) as MuscleAcc);
    const kg = ms.reduce((a, m) => a + m.loadKg, 0);
    return { ids: rest, sets: ms.reduce((a, m) => a + m.sets, 0), loadKg: roundKg(kg), load: toUnit(kg, unit), share: share(kg) };
  })();

  const touched = touchedSet(agg);
  const untouched = touched.size === 0 ? [] : trackedMuscles(tax).filter((id) => !isTouched(id, touched, tax));

  // 3. day strip
  const dayKeys: DayKey[] = [];
  if (week) for (let d = week.from; d <= week.to; d = addDays(d, 1)) dayKeys.push(d);
  else if (from) dayKeys.push(from);
  const days: DayStat[] = dayKeys.map((d) => {
    const ss = picked.filter((s) => dayOf(s) === d);
    const a = aggregate(ss, input);
    return {
      day: d, sessions: ss.length, workingSets: a.workingSets, volumeKg: roundKg(a.volumeKg), share: agg.volumeKg > 0 ? r3(a.volumeKg / agg.volumeKg) : 0,
      topMuscles: rankedIds(a).slice(0, 3), names: ss.map((s) => s.dayName ?? '').filter((n) => n !== ''),
    };
  });

  // 4. week extras
  let missedMuscles: string[] = [];
  let change: WeekChange | null = null;
  if (week) {
    const targets = new Set<string>();
    for (const m of week.missedDays) for (const t of input.routine?.days.find((d) => d.id === m.id)?.targetMuscles ?? []) for (const id of tax.expand(t)) targets.add(id);
    const idx = weeks.indexOf(week);
    const prevWeek: { from: DayKey; to: DayKey; ids: Set<string> } | null = week.kind === 'plan'
      ? (idx > 0 ? { from: (weeks[idx - 1] as PlanWeek).from, to: (weeks[idx - 1] as PlanWeek).to, ids: new Set((weeks[idx - 1] as PlanWeek).sessionIds) } : null)
      : (() => {
          const pf = addDays(week.from, -7);
          const pt = addDays(week.from, -1);
          return { from: pf, to: pt, ids: new Set(finished.filter((s) => dayOf(s) >= pf && dayOf(s) <= pt).map((s) => s.id)) };
        })();
    const prevList = prevWeek ? finished.filter((s) => prevWeek.ids.has(s.id)) : [];
    const prev = prevWeek && prevList.length > 0 ? aggregate(prevList, input) : null;
    const prevTouched = prev ? touchedSet(prev) : new Set<string>();
    missedMuscles = trackedMuscles(tax).filter((id) => !isTouched(id, touched, tax) && (isTouched(id, prevTouched, tax) || targets.has(id)));
    if (prev && prevWeek) {
      const ids = new Set([...agg.muscles.keys(), ...prev.muscles.keys()]);
      const deltas = [...ids].map((id) => ({ id, deltaKg: roundKg((agg.muscles.get(id)?.loadKg ?? 0) - (prev.muscles.get(id)?.loadKg ?? 0)) }))
        .filter((d) => d.deltaKg !== 0)
        .sort((a, b) => Math.abs(b.deltaKg) - Math.abs(a.deltaKg) || byId(a.id, b.id)).slice(0, 5);
      change = {
        from: prevWeek.from, to: prevWeek.to, sessions: prevList.length, workingSets: prev.workingSets, volumeKg: roundKg(prev.volumeKg),
        sessionsDelta: picked.length - prevList.length, setsDelta: agg.workingSets - prev.workingSets, volumeDeltaKg: roundKg(agg.volumeKg - prev.volumeKg),
        volumePct: prev.volumeKg > 0 ? Math.round(((agg.volumeKg - prev.volumeKg) / prev.volumeKg) * 100) : null,
        muscles: deltas,
      };
    }
  }

  // 5. advice: only when the scope holds the newest finished session
  const newest = finished[finished.length - 1];
  const latest = newest !== undefined && picked.some((s) => s.id === newest.id);
  let advice: AdviceRow[] | null = null;
  let nextDay: NextDayCard | null = null;
  if (latest) {
    const map = recoveryMap(recoveryEntries(input), tax, input.now + ADVICE_AHEAD_MS);
    advice = order.filter((id) => map[id] !== undefined).map((id) => {
      const i = map[id] as RecoveryInfo;
      return { id, advice: advOf(i.state), state: i.state, hoursLeft: i.hoursLeft };
    });
    nextDay = nextDayCard(input, newest as Session, week, map);
  }

  const exercises = [...agg.exercises.values()].map(({ distanceM: _d, ...row }) => ({ ...row, volumeKg: roundKg(row.volumeKg), topKg: roundKg(row.topKg) }));
  const exCount = exercises.filter((e) => e.kind !== 'cardio' && e.kind !== 'mobility').length;
  return {
    status: 'ok', scope, from, to, sessionIds: picked.map((s) => s.id), unit, label: 'estimated', dumbbells: DUMBBELLS,
    shortRecap: agg.workingSets <= 1 || stops.length === 0,
    totals: { sessions: picked.length, minutes: agg.minutes, exercises: exCount, workingSets: agg.workingSets, reps: agg.reps, volumeKg: roundKg(agg.volumeKg), volume: toUnit(agg.volumeKg, unit) },
    stops, grouped, untouched, records, exercises,
    cardio: { minutes: r1(agg.cardio.seconds / 60), distanceM: Math.round(agg.cardio.distanceM), maxIncline: agg.cardio.hasIncline ? roundKg(agg.cardio.maxIncline) : null, calories: Math.round(agg.cardio.calories) },
    mobility: agg.mobility,
    holds: { seconds: agg.holds.seconds, carrySeconds: agg.holds.carrySeconds, carryTopKg: roundKg(agg.holds.carryTopKg) },
    skippedExercises: agg.skipped,
    notMapped: [...agg.notMapped].sort(byId),
    days,
    week: week ? { kind: week.kind, closedBy: week.closedBy === 'open' ? 'cap' : week.closedBy, missedDays: week.missedDays } : null,
    missedMuscles, change, latest, advice, nextDay,
  };
}

/** One clock entry per item that has a counted set: the latest working set's time, else the session's start. Open sessions count. */
function recoveryEntries(input: RecapInput): RecoveryEntry[] {
  const out: RecoveryEntry[] = [];
  for (const s of input.sessions) {
    for (const it of s.items) {
      const info = input.exercises[refId(it.ref)];
      const kind = kindOf(info);
      if (!info || NO_MUSCLE.has(kind)) continue;
      const sets = it.sets.filter((x) => counts(kind, true, x));
      if (sets.length === 0) continue;
      const times = sets.map((x) => Date.parse(x.doneAt)).filter((t) => Number.isFinite(t));
      out.push({ at: times.length > 0 ? Math.max(...times) : startMs(s), weights: info.weights });
    }
  }
  return out;
}

/** The routine day after the one just done (else the first plan day not logged in the latest week, else the first day), with advice per target muscle. */
function nextDayCard(input: RecapInput, last: Session, week: PlanWeek | undefined, map: Record<string, RecoveryInfo>): NextDayCard | null {
  const days = input.routine?.days ?? [];
  if (days.length === 0) return null;
  let idx = days.findIndex((d) => d.id === last.dayId);
  if (idx >= 0) idx = (idx + 1) % days.length;
  else {
    const weeks = week ? [week] : planWeeks(input.sessions, input.routine, input.now).slice(-1);
    const done = new Set((weeks[0]?.sessionIds ?? []).map((id) => input.sessions.find((s) => s.id === id)?.dayId));
    idx = Math.max(0, days.findIndex((d) => !done.has(d.id)));
  }
  const day = days[idx];
  if (!day) return null;
  const seen = new Set<string>();
  const muscles: NextDayCard['muscles'] = [];
  for (const t of day.targetMuscles) {
    for (const id of input.taxonomy.expand(t)) {
      const i = map[id];
      if (seen.has(id) || !i || sizeOf(id) === undefined) continue;
      seen.add(id);
      muscles.push({ id, advice: advOf(i.state) });
    }
  }
  const ready = muscles.filter((m) => m.advice === 'ready').length;
  return {
    dayId: day.id, name: day.name, exerciseCount: day.items.length, muscles,
    verdict: muscles.length === 0 || ready === muscles.length ? 'go' : ready === 0 ? 'wait' : 'mixed',
  };
}
