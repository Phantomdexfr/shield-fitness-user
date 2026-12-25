// Similar days (Phase 180, MILESTONE_18_PLAN 3.7, 8.3, 8.4, 8.6). Pure: no DOM, no storage, no clock.
// Matching only reads history. Sessions and routines are never changed, and nothing is combined by itself.

import { sessionStats, type EngineSet } from './engine/sessionStats';
import { dayOfSession, finishedSessions } from './history';
import type { DayKey } from './dates';
import type { Routine } from './routine';
import { refId, type Session, type SessionItem, type SetLog } from './session';

export type TrainDayId = `r:${string}:${string}` /* routineId:dayId */ | `f:${string}` /* sessionId */;

export const routineDayId = (routineId: string, dayId: string): TrainDayId => `r:${routineId}:${dayId}`;
export const trainDayOf = (s: Session): TrainDayId => (s.routineId && s.dayId ? routineDayId(s.routineId, s.dayId) : `f:${s.id}`);

/** Exercise key: `refId`, plus the variation so grips and variations stay separate. */
export const exKey = (it: { ref: SessionItem['ref']; variation?: string }): string => `${refId(it.ref)}${it.variation ? `|${it.variation}` : ''}`;
export const isCardioSet = (x: SetLog): boolean => x.distanceM != null || x.calories != null || x.incline != null;

/** The exercises of one day. `latest` = start of its newest counted workout; missing = planned only, never a candidate. */
export interface DaySet extends Set<string> {
  latest?: number;
}

export const RECENT_WORKOUTS = 8;
export const MIN_SHARED = 3;

/** Exercises of one workout that count: at least one working set that is not cardio. */
function counted(s: Session): string[] {
  const keys = new Set<string>();
  for (const it of s.items) {
    if (it.cardioMin != null) continue;
    if (sessionStats(it.sets.filter((x) => !isCardioSet(x)) as EngineSet[]).workingSets > 0) keys.add(exKey(it));
  }
  return [...keys];
}

/**
 * Every day's exercise set. A day with logged workouts uses those of its last 8 (present in at least half of them); a current
 * routine day without any uses its planned list. `routines` = the routines that still exist; `isCardio` takes a `refId`.
 */
export function daySets(sessions: readonly Session[], routines: readonly Routine[], isCardio: (ref: string) => boolean): Map<TrainDayId, DaySet> {
  const logged = new Map<TrainDayId, { latest: number; workouts: string[][] }>();
  for (const s of finishedSessions(sessions)) {
    if (s.cardioOnly) continue;
    const keys = counted(s);
    if (keys.length === 0) continue;
    const id = trainDayOf(s);
    const day = logged.get(id); // newest first
    if (!day) logged.set(id, { latest: Date.parse(s.startedAt), workouts: [keys] });
    else if (day.workouts.length < RECENT_WORKOUTS) day.workouts.push(keys);
  }

  const out = new Map<TrainDayId, DaySet>();
  for (const [id, { latest, workouts }] of logged) {
    const seen = new Map<string, number>();
    for (const keys of workouts) for (const k of keys) seen.set(k, (seen.get(k) ?? 0) + 1);
    const need = Math.ceil(workouts.length / 2);
    const set: DaySet = new Set([...seen].filter(([, n]) => n >= need).map(([k]) => k));
    set.latest = latest;
    out.set(id, set);
  }
  for (const r of routines) {
    for (const d of r.days) {
      const id = routineDayId(r.id, d.id);
      if (!out.has(id)) out.set(id, new Set(d.items.filter((it) => !isCardio(refId(it.ref))).map(exKey)));
    }
  }
  return out;
}

// ---------- links (stored by Phase 181 as `daylink:g:<id>` and `daylink:no:<a>~<b>` prefs rows) ----------

export interface LinkGroup {
  id: string;
  members: TrainDayId[];
}

export interface DayLinks {
  groups: readonly LinkGroup[];
  /** `noKey` of every refused pair. */
  no: readonly string[];
}

export const NO_LINKS: DayLinks = { groups: [], no: [] };

export const noKey = (a: TrainDayId, b: TrainDayId): string => (a < b ? `${a}~${b}` : `${b}~${a}`);

/** Groups that share a member are one group (two devices can each have written one). The first row's id is kept. */
export function mergedGroups(groups: readonly LinkGroup[]): LinkGroup[] {
  let out: LinkGroup[] = [];
  for (const g of groups) {
    const touching = out.filter((o) => o.members.some((m) => g.members.includes(m)));
    const members = [...new Set([...touching.flatMap((o) => o.members), ...g.members])];
    out = [...out.filter((o) => !touching.includes(o)), { id: touching[0]?.id ?? g.id, members }];
  }
  return out;
}

/** The days tracked together with `id`, itself included. */
export function groupOf(id: TrainDayId, links: DayLinks): TrainDayId[] {
  return mergedGroups(links.groups).find((g) => g.members.includes(id))?.members ?? [id];
}

/** "Combine": one group holding every given day and everything already grouped with any of them. */
export function combineDays(links: DayLinks, ids: readonly TrainDayId[], newId: string): DayLinks {
  const members = [...new Set(ids.flatMap((id) => groupOf(id, links)))];
  if (members.length < 2) return links;
  const rest = mergedGroups(links.groups).filter((g) => !g.members.some((m) => members.includes(m)));
  return { ...links, groups: [...rest, { id: newId, members }] };
}

/** "Separate": the day leaves its group; a group of one is dropped. No "no" is written, so it can be suggested again. */
export function separateDay(links: DayLinks, id: TrainDayId): DayLinks {
  const groups = mergedGroups(links.groups)
    .map((g) => ({ ...g, members: g.members.filter((m) => m !== id) }))
    .filter((g) => g.members.length >= 2);
  return { ...links, groups };
}

/** "Not the same": one refused pair per (candidate day x day of the viewed group). */
export function refuseDays(links: DayLinks, anchor: TrainDayId, ids: readonly TrainDayId[]): DayLinks {
  const pairs = groupOf(anchor, links).flatMap((own) => ids.filter((id) => id !== own).map((id) => noKey(own, id)));
  return { ...links, no: [...new Set([...links.no, ...pairs])] };
}

// ---------- suggestions ----------

export interface Suggestion {
  /** The days "Combine" adds (and "Not the same" refuses). */
  ids: TrainDayId[];
  /** Exercise keys, from the best matching day of the card. */
  shared: string[];
  onlyAnchor: string[];
  onlyOther: string[];
}

interface Match {
  id: TrainDayId;
  shared: string[];
  all: number;
  latest: number;
}

export const isSimilar = (shared: number, all: number): boolean => shared >= MIN_SHARED && shared * 5 >= all * 3;

/** Higher ratio, then more shared, then latest workout. Ratios are compared as integers. */
const byStrength = (a: Match, b: Match): number =>
  b.shared.length * a.all - a.shared.length * b.all || b.shared.length - a.shared.length || b.latest - a.latest || a.id.localeCompare(b.id);

/**
 * Cards for the routine day being viewed, strongest first. A grouped candidate is one card with all its days; matching free
 * workouts are one card together. Only days with logged workouts can match, and matches do not chain.
 */
export function suggestFor(anchor: TrainDayId, sets: ReadonlyMap<TrainDayId, DaySet>, links: DayLinks): Suggestion[] {
  const mine = sets.get(anchor);
  if (!mine) return [];
  const own = groupOf(anchor, links);
  const refused = new Set(links.no);
  const isRefused = (id: TrainDayId): boolean => own.some((o) => refused.has(noKey(o, id)));

  const cards = new Map<string, { ids: TrainDayId[] | null; matches: Match[] }>();
  for (const [id, other] of sets) {
    if (own.includes(id) || other.latest === undefined) continue;
    const shared = [...mine].filter((k) => other.has(k)).sort();
    const all = mine.size + other.size - shared.length;
    if (!isSimilar(shared.length, all)) continue;
    const group = groupOf(id, links);
    if (group.some(isRefused)) continue;
    const grouped = group.length > 1;
    const key = grouped ? `g:${[...group].sort()[0]}` : id.startsWith('f:') ? 'free' : id;
    const card = cards.get(key) ?? { ids: grouped ? group : null, matches: [] };
    card.matches.push({ id, shared, all, latest: other.latest });
    cards.set(key, card);
  }

  return [...cards.values()]
    .map((c) => {
      const matches = [...c.matches].sort(byStrength);
      const best = matches[0]!;
      const newest = Math.max(...matches.map((m) => m.latest));
      return { ids: c.ids ?? matches.map((m) => m.id), rank: { ...best, latest: newest } };
    })
    .sort((a, b) => byStrength(a.rank, b.rank))
    .map(({ ids, rank }) => {
      const other = sets.get(rank.id)!;
      return {
        ids,
        shared: rank.shared,
        onlyAnchor: [...mine].filter((k) => !other.has(k)).sort(),
        onlyOther: [...other].filter((k) => !mine.has(k)).sort(),
      };
    });
}

// ---------- names ----------

export interface DayLabel {
  routine?: string;
  /** Missing = show `date` instead. */
  day?: string;
  date?: DayKey;
}

/** Pass deleted (tombstoned) routines too: their names are used first, then the name saved on the newest workout. */
export function dayLabel(id: TrainDayId, sessions: readonly Session[], routines: readonly Routine[]): DayLabel {
  const newest = finishedSessions(sessions).find((s) => trainDayOf(s) === id);
  const routine = routines.find((r) => id.startsWith(`r:${r.id}:`));
  const day = routine?.days.find((d) => routineDayId(routine.id, d.id) === id)?.name ?? newest?.dayName;
  return {
    ...(routine ? { routine: routine.name } : {}),
    ...(day ? { day } : {}),
    ...(newest ? { date: dayOfSession(newest) } : {}),
  };
}
