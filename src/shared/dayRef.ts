// Day-aware "Last time" (Phase 121, docs/MILESTONE_13_PLAN.md 4.4). Pure: no DOM, no storage, no clock.
// The same lift on chest day and on shoulder day has its own reference. Order: same routine day (routineId + dayId), else same
// day name, else same muscle focus (covers free and quick workouts). Inside a tier, the same variation/setup is preferred.
// No match: the newest other session is shown as INFORMATION ONLY (no "beat this", no suggestion). Records and badges are not
// touched here; they stay global.

import { refId, type ItemRef, type Session, type SessionItem } from './session';
import type { EngineSet, ExerciseResult } from './engine/sessionStats';
import type { DatedResult } from './loadModel';
import { istDayKey } from './dates';

export type RefKind = 'day' | 'name' | 'focus' | 'other' | 'none';

/** The day a session is being (or was) done on. */
export interface DayCtx {
  routineId?: string;
  dayId?: string;
  dayName?: string;
  /** Muscle focus of the session (see `focusOf`). */
  focus: readonly string[];
}

export interface RefSource {
  /** Day name of the reference session, or null for a free workout. */
  dayName: string | null;
  /** IST day the reference was logged. */
  day: string;
}

/** What a reference session did, shown as information. */
export interface RefInfo extends RefSource {
  weightKg: number;
  reps: number[];
}

export interface DayReference {
  kind: RefKind;
  /** Results that feed overload, auto-fill, last time and rests: empty for `other` and `none`. */
  results: ExerciseResult[];
  dated: DatedResult[];
  /** Sessions the results came from (the rest history reads these plus the open one). */
  sessions: Session[];
  /** Label of the newest reference (kinds day / name / focus / other). */
  source: RefSource | null;
  /** `other` only: the newest session's top working set, information only. */
  info: RefInfo | null;
  /** Newest result of each OTHER day (distinct day name or free workout), for the tap-to-see sheet. */
  others: RefInfo[];
}

const norm = (s: string | undefined): string => (s ?? '').trim().toLowerCase();
const setsOf = (it: SessionItem): EngineSet[] => it.sets as EngineSet[];

/** Muscle focus of a list of items: the three most-trained primary muscles (count desc, id asc). */
export function focusOf(items: readonly SessionItem[], primariesOf: (ref: ItemRef) => readonly string[]): string[] {
  const count = new Map<string, number>();
  for (const it of items) {
    if (it.status === 'skipped') continue;
    for (const m of primariesOf(it.ref)) count.set(m, (count.get(m) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([m]) => m);
}

/**
 * Two foci match when they share at least two muscles (or all of the smaller one when it has fewer) AND the leading muscle of each
 * is in the other's top two, so a shoulder day that happens to include one bench set is not a chest day.
 */
export function sameFocus(a: readonly string[], b: readonly string[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  const shared = a.filter((m) => b.includes(m)).length;
  return shared >= Math.min(2, a.length, b.length) && b.slice(0, 2).includes(a[0] as string) && a.slice(0, 2).includes(b[0] as string);
}

const topWorking = (sets: readonly EngineSet[]): { weightKg: number; reps: number[] } => {
  const working = sets.filter((s) => (s as { tag?: string }).tag !== 'warmup' && (s.reps ?? 0) > 0);
  const weights = working.map((s) => s.weightKg ?? 0);
  return { weightKg: weights.length ? Math.max(...weights) : 0, reps: working.map((s) => s.reps as number) };
};

/**
 * Pick the reference for one exercise of the current session.
 * `sessions` = every stored session (the open one is excluded by id); `focusOfSession` gives a finished session's focus.
 */
export function pickReference(
  sessions: readonly Session[],
  item: Pick<SessionItem, 'ref' | 'variation'>,
  current: DayCtx,
  excludeId: string,
  focusOfSession: (s: Session) => readonly string[],
): DayReference {
  const id = refId(item.ref);
  const cands = sessions
    .filter((s) => s.endedAt !== undefined && s.id !== excludeId)
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))
    .map((s) => ({ s, it: s.items.find((x) => refId(x.ref) === id && x.status !== 'skipped' && x.sets.length > 0) }))
    .filter((c): c is { s: Session; it: SessionItem } => c.it !== undefined);
  if (cands.length === 0) return { kind: 'none', results: [], dated: [], sessions: [], source: null, info: null, others: [] };

  const sourceOf = (s: Session): RefSource => ({ dayName: s.dayName?.trim() ? s.dayName : null, day: istDayKey(Date.parse(s.startedAt)) });
  const infoOf = (c: { s: Session; it: SessionItem }): RefInfo => ({ ...sourceOf(c.s), ...topWorking(setsOf(c.it)) });

  const sameDay = cands.filter((c) => !!current.routineId && !!current.dayId && c.s.routineId === current.routineId && c.s.dayId === current.dayId);
  const sameName = cands.filter((c) => norm(current.dayName) !== '' && norm(c.s.dayName) === norm(current.dayName));
  const sameFoc = cands.filter((c) => sameFocus(current.focus, focusOfSession(c.s)));
  const tier: [RefKind, typeof cands][] = [['day', sameDay], ['name', sameName], ['focus', sameFoc]];
  const hit = tier.find(([, list]) => list.length > 0);

  let kind: RefKind = 'other';
  let used: typeof cands = [];
  if (hit) {
    kind = hit[0];
    // Prefer the same variation / setup when at least one session used it.
    const v = hit[1].filter((c) => (c.it.variation ?? '') === (item.variation ?? '') && JSON.stringify(c.it.setup ?? null) === JSON.stringify((item as SessionItem).setup ?? null));
    const v2 = v.length > 0 ? v : hit[1].filter((c) => (c.it.variation ?? '') === (item.variation ?? ''));
    used = v2.length > 0 ? v2 : hit[1];
  }

  // Newest result of each other day (by day name; free workouts group together).
  const usedIds = new Set(used.map((c) => c.s.id));
  const seen = new Set<string>();
  const others: RefInfo[] = [];
  for (const c of [...cands].reverse()) {
    if (usedIds.has(c.s.id)) continue;
    const key = norm(c.s.dayName);
    if (seen.has(key)) continue;
    seen.add(key);
    others.push(infoOf(c));
    if (others.length >= 5) break;
  }

  if (kind === 'other') {
    const newest = cands[cands.length - 1] as { s: Session; it: SessionItem };
    return { kind, results: [], dated: [], sessions: [], source: sourceOf(newest.s), info: infoOf(newest), others };
  }
  const results = used.map((c) => ({ sets: setsOf(c.it) as readonly EngineSet[] }));
  const dated = used.map((c) => ({ sets: setsOf(c.it) as readonly EngineSet[], day: istDayKey(Date.parse(c.s.startedAt)) }));
  const newest = used[used.length - 1] as { s: Session; it: SessionItem };
  return { kind, results, dated, sessions: used.map((c) => c.s), source: sourceOf(newest.s), info: null, others };
}
