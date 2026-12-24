// Session summary, history calendar and PR wall (Phase 39). Pure: no DOM, no storage, no clock (time is a parameter).
// Days are IST day keys (`YYYY-MM-DD`); a session belongs to the IST day it STARTED on.

import { addDays, dayKeyStart, istDayKey, weekdayOfKey, type DayKey } from './dates';
import { sessionStats } from './engine/sessionStats';
import type { EngineSet } from './engine/sessionStats';
import { PR_METRICS, type BoardCard, type PRMetric } from './pr';
import { isOpen, type Session } from './session';
import { DEFAULT_BODY_KG as LOAD_DEFAULT_BODY_KG, isAssistedRef as loadIsAssistedRef } from './loadModel';

// ---------- summary numbers ----------

export interface SummaryStats {
  /** Whole minutes from start to end (0 when not ended; never negative). */
  minutes: number;
  workingSets: number;
  /** Sum of weight x reps over working sets, kg. */
  volume: number;
  totalReps: number;
  /** Items with at least one working set. */
  exercises: number;
  skipped: number;
  /** Heaviest working weight across the session, kg (0 = bodyweight only). */
  topWeight: number;
}

/** What the summary and a history entry show about one session. Warm-ups never count (the stats engine drops them). */
export const DEFAULT_BODY_KG = LOAD_DEFAULT_BODY_KG;

/** An assisted machine logs the help, not the load: what you lift is bodyweight minus the assist (never below 0). A bodyweight-only set lifts bodyweight. */
export function isAssistedRef(ref: Session['items'][number]['ref']): boolean {
  return loadIsAssistedRef(ref); // Phase 118: one detection rule, in `loadModel.ts`
}

export function effectiveSets(it: Session['items'][number], bodyKg: number = DEFAULT_BODY_KG): EngineSet[] {
  const bw = bodyKg > 0 && Number.isFinite(bodyKg) ? bodyKg : DEFAULT_BODY_KG;
  if (!isAssistedRef(it.ref)) return it.sets as EngineSet[];
  return it.sets.map((x) => ({ ...x, weightKg: Math.max(0, bw - (x.weightKg != null && x.weightKg > 0 ? x.weightKg : 0)) }));
}

export function summaryOf(s: Session, bodyKg: number = DEFAULT_BODY_KG): SummaryStats {
  const all: EngineSet[] = s.items.flatMap((it) => effectiveSets(it, bodyKg));
  const st = sessionStats(all);
  const start = Date.parse(s.startedAt);
  const end = s.endedAt ? Date.parse(s.endedAt) : start;
  return {
    minutes: Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.round((end - start) / 60000)) : 0,
    workingSets: st.workingSets,
    volume: st.volume,
    totalReps: st.totalReps,
    exercises: s.items.filter((it) => sessionStats(it.sets as EngineSet[]).workingSets > 0).length,
    skipped: s.items.filter((it) => it.status === 'skipped').length,
    topWeight: st.topWeight,
  };
}

/** Compact volume text: 12,450 kg stays whole; kilo-tonnes are not used (a gym number should read exactly). */
export const volumeText = (kg: number): string => `${Math.round(kg).toLocaleString('en-IN')} kg`;

// ---------- muscles hit (mini body) ----------

/** A muscle map row as the dataset stores it: `[muscleId, role, emphasis]` with role p / s / t. */
export type MapRowLike = readonly [string, string, string, ...unknown[]];

/**
 * Muscles trained in a session for the read-only mini body: primary beats secondary, stabilisers count as secondary.
 * `perExercise` is one list of map rows per trained exercise (the caller skips exercises with no working set).
 */
export function musclesHit(perExercise: ReadonlyArray<readonly MapRowLike[]>): Record<string, 'primary' | 'secondary'> {
  const out: Record<string, 'primary' | 'secondary'> = {};
  for (const rows of perExercise) {
    for (const [id, role] of rows) {
      if (role === 'p') out[id] = 'primary';
      else if ((role === 's' || role === 't') && out[id] !== 'primary') out[id] = 'secondary';
    }
  }
  return out;
}

// ---------- history list + calendar ----------

/** The IST day a session started on. */
export const dayOfSession = (s: Session): DayKey => istDayKey(Date.parse(s.startedAt));

/** Finished sessions that have something to show (an item), newest first. Open sessions are not history yet. */
export function finishedSessions(list: readonly Session[]): Session[] {
  return list.filter((s) => !isOpen(s) && s.items.length > 0).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}

export interface DayGroup {
  day: DayKey;
  sessions: Session[];
}

/** Sessions grouped by IST start day, newest day first, newest session first inside a day. */
export function groupByDay(list: readonly Session[]): DayGroup[] {
  const map = new Map<DayKey, Session[]>();
  for (const s of finishedSessions(list)) {
    const k = dayOfSession(s);
    const g = map.get(k);
    if (g) g.push(s);
    else map.set(k, [s]);
  }
  return [...map].map(([day, sessions]) => ({ day, sessions })).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

export const monthOfDay = (day: DayKey): string => day.slice(0, 7);

/** `YYYY-MM` moved by whole months (negative = back). */
export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const idx = y * 12 + (m - 1) + delta;
  return `${String(Math.floor(idx / 12)).padStart(4, '0')}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

export interface CalendarCell {
  /** null for the blank cells before the 1st and after the last day. */
  day: DayKey | null;
  /** Day of month, 0 for blanks. */
  n: number;
  /** Finished sessions that started that day. */
  count: number;
}

/**
 * A month grid, Monday first unless `weekStart` is 'sun' (weeks of 7). `counts` maps day -> sessions. Always whole weeks; 4 to 6 rows.
 * Blank cells keep the columns aligned with the weekday header.
 */
export function monthGrid(ym: string, counts: ReadonlyMap<DayKey, number>, weekStart: 'mon' | 'sun' = 'mon'): CalendarCell[][] {
  const first = `${ym}-01`;
  const next = `${shiftMonth(ym, 1)}-01`;
  const length = Math.round((dayKeyStart(next) - dayKeyStart(first)) / 86_400_000);
  const cells: CalendarCell[] = [];
  for (let i = 0; i < (weekdayOfKey(first) + (weekStart === 'sun' ? 1 : 0)) % 7; i++) cells.push({ day: null, n: 0, count: 0 });
  for (let d = 0; d < length; d++) {
    const day = addDays(first, d);
    cells.push({ day, n: d + 1, count: counts.get(day) ?? 0 });
  }
  while (cells.length % 7 !== 0) cells.push({ day: null, n: 0, count: 0 });
  const weeks: CalendarCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Day -> number of finished sessions, for the calendar dots. */
export function countByDay(list: readonly Session[]): Map<DayKey, number> {
  const m = new Map<DayKey, number>();
  for (const s of finishedSessions(list)) m.set(dayOfSession(s), (m.get(dayOfSession(s)) ?? 0) + 1);
  return m;
}

// ---------- calendar intensity (Phase 161, plan 3.1 and 9.2) ----------

export type GradeBy = 'volume' | 'sets' | 'duration';
/** 1 light .. 4 very hard; 'trained' = not enough to compare with. */
export type Grade = 1 | 2 | 3 | 4 | 'trained';
export interface DayStat {
  volume: number;
  sets: number;
  minutes: number;
}
export interface GradeOptions {
  by: GradeBy;
  /** Own limits for `by`, rising: at or below the first = 1. Undefined = automatic. */
  limits?: readonly [number, number, number];
}

export const GRADE_WINDOW_DAYS = 56;
export const GRADE_MIN_DAYS = 4;

/** Totals per IST day, sessions added together. Sets that carry cardio fields are not counted as sets. */
export function dayStats(sessions: readonly Session[], bodyKgFor: (day: DayKey) => number): Map<DayKey, DayStat> {
  const out = new Map<DayKey, DayStat>();
  for (const s of finishedSessions(sessions)) {
    const day = dayOfSession(s);
    const st = summaryOf(s, bodyKgFor(day));
    const sets = summaryOf({ ...s, items: s.items.map((it) => ({ ...it, sets: it.sets.filter((x) => x.distanceM == null && x.calories == null && x.incline == null) })) }).workingSets;
    const a = out.get(day) ?? { volume: 0, sets: 0, minutes: 0 };
    out.set(day, { volume: a.volume + st.volume, sets: a.sets + sets, minutes: a.minutes + st.minutes });
  }
  return out;
}

const measureOf = (s: DayStat, by: GradeBy): number => (by === 'volume' ? s.volume : by === 'sets' ? s.sets : s.minutes);
const FALLBACKS: Record<GradeBy, GradeBy[]> = { volume: ['volume', 'sets', 'duration'], sets: ['sets', 'duration'], duration: ['duration'] };

export function gradeDays(stats: ReadonlyMap<DayKey, DayStat>, opts: GradeOptions): Map<DayKey, Grade> {
  const out = new Map<DayKey, Grade>();
  for (const [day, stat] of stats) {
    const by = FALLBACKS[opts.by].find((m) => measureOf(stat, m) > 0);
    if (!by) {
      out.set(day, 'trained');
      continue;
    }
    const value = measureOf(stat, by);
    if (opts.limits && by === opts.by) {
      out.set(day, (1 + opts.limits.filter((l) => value > l).length) as Grade);
      continue;
    }
    const from = addDays(day, -GRADE_WINDOW_DAYS);
    let n = 0;
    let rank = 0;
    for (const [d, other] of stats) {
      const v = measureOf(other, by);
      if (d < from || d >= day || v <= 0) continue;
      n++;
      rank += v < value ? 1 : v === value ? 0.5 : 0;
    }
    out.set(day, n < GRADE_MIN_DAYS ? 'trained' : (Math.min(4, Math.max(1, Math.ceil((rank / n) * 4))) as Grade));
  }
  return out;
}

// ---------- all workouts: search, filter, pages (Phase 162, plan 3.1) ----------

export const WORKOUTS_PER_PAGE = 50;

export interface WorkoutFilter {
  q: string;
  routineId?: string;
  /** Only read together with `routineId`. */
  dayId?: string;
}

/**
 * Keeps the order given. `namesOf` returns the names a session can be found by (workout and exercises).
 * Every typed word must be in the SAME name, so "leg curl" does not match "Leg Press" + "Biceps Curl".
 */
export function filterWorkouts(list: readonly Session[], f: WorkoutFilter, namesOf: (s: Session) => readonly string[]): Session[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((s) => {
    if (f.routineId && (s.routineId !== f.routineId || (f.dayId && s.dayId !== f.dayId))) return false;
    if (words.length === 0) return true;
    return namesOf(s).some((name) => {
      const n = name.toLowerCase();
      return words.every((w) => n.includes(w));
    });
  });
}

/** One page, 0 based. A page past either end is clamped. */
export function pageOf<T>(list: readonly T[], page: number, size: number = WORKOUTS_PER_PAGE): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const at = Math.min(pages - 1, Math.max(0, Math.trunc(page) || 0));
  return { items: list.slice(at * size, (at + 1) * size), page: at, pages };
}

export interface RoutineChoice {
  id: string;
  /** Undefined = the routine no longer exists. */
  name?: string;
  /** Only days that have a workout, in routine order; days since removed from the routine come last. */
  days: { id: string; name: string }[];
}

type NamedRoutine = { id: string; name: string; days: readonly { id: string; name: string }[] };

/** The routines and days that can be filtered on. `sessions` newest first: a removed day keeps its latest name. */
export function routineChoices(sessions: readonly Session[], routines: readonly NamedRoutine[]): RoutineChoice[] {
  const used = new Map<string, Map<string, string>>();
  for (const s of sessions) {
    if (!s.routineId) continue;
    const days = used.get(s.routineId) ?? new Map<string, string>();
    used.set(s.routineId, days);
    if (s.dayId && !days.has(s.dayId)) days.set(s.dayId, s.dayName ?? '');
  }
  const known = routines.filter((r) => used.has(r.id));
  const gone = [...used.keys()].filter((id) => !known.some((r) => r.id === id));
  return [
    ...known.map((r) => {
      const days = used.get(r.id)!;
      const current = r.days.filter((d) => days.has(d.id)).map((d) => ({ id: d.id, name: d.name }));
      const removed = [...days].filter(([id]) => !r.days.some((d) => d.id === id)).map(([id, name]) => ({ id, name }));
      return { id: r.id, name: r.name, days: [...current, ...removed] };
    }),
    ...gone.map((id) => ({ id, days: [...used.get(id)!].map(([dayId, name]) => ({ id: dayId, name })) })),
  ];
}

// ---------- PR wall ----------

export interface WallEntry {
  key: string;
  slug: string;
  grip?: string;
  metric: PRMetric;
  value: number;
  /** IST day the record was set. */
  day: DayKey;
}

/** Every current record on one list, newest first (ties: board order, then metric order). */
export function prWall(board: readonly BoardCard[]): WallEntry[] {
  const out: WallEntry[] = [];
  for (const c of board) {
    for (const m of PR_METRICS) {
      const value = c.records[m];
      const day = c.dates[m];
      if (value != null && day) out.push({ key: c.key, slug: c.slug, ...(c.grip ? { grip: c.grip } : {}), metric: m, value, day });
    }
  }
  return out.map((e, i) => ({ e, i })).sort((a, b) => (a.e.day === b.e.day ? a.i - b.i : a.e.day < b.e.day ? 1 : -1)).map((x) => x.e);
}
