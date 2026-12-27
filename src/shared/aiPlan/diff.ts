// Changing a routine with a chatbot (Phase 192, MILESTONE_19_PLAN 3.7, 8.5, 8.7). Pure: the routine written as plan code,
// the returned plan merged back into it (ids and hidden fields kept), and when the change may be undone.

import { freeName, MAX_NAME, type Routine, type RoutineDay, type RoutineItem } from '../routine';
import { tidyGroups } from '../routineEdit';
import { effectiveSchedule } from '../schedule';
import { MAX_NOTE } from '../planShare/envelope';

/** One of the person's own exercises, as the plan code needs it. */
export interface OwnRecord {
  slug: string;
  name: string;
  kind: string;
  machineSlug: string | null;
  muscles: readonly { id: string; role: string }[];
}

export interface Catalog {
  library: ReadonlySet<string>;
  /** By stored id. */
  own: ReadonlyMap<string, OwnRecord>;
  muscleIds: readonly string[];
}

/** Plan tag (`D1`) -> stored day id, saved when the prompt is copied. */
export type DayMap = Readonly<Record<string, string>>;

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const MAX_ID = 57;
const MAX_CUSTOM_NAME = 60;

/** A text the way it goes into the code, and the way it can come back: one line, no `|`, straight quotes. */
const flat = (s: string, max: number): string =>
  s
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\\_/g, '_')
    .replace(/\|/g, '/')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();

const within = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(n) || min));

/** The numbers and note of a line as the code carries them. */
const sent = (it: RoutineItem) => {
  const repMin = within(it.repMin, 1, 200);
  return { sets: within(it.sets, 1, 30), repMin, repMax: within(it.repMax, repMin, 200), restSec: within(it.restSec, 0, 3600), note: flat(it.note ?? '', MAX_NOTE) };
};

/** How an item is written, or null when the code cannot name it (a removed own or library exercise). */
function refText(it: RoutineItem, cat: Catalog): string | null {
  if (it.ref.kind === 'lib') return cat.library.has(it.ref.slug) ? it.ref.slug : null;
  const own = cat.own.get(it.ref.id);
  return own ? `my:${own.slug.replace(/^my-/, '')}` : null;
}

/** The exercise slugs in a routine (change mode never refuses these). */
export function routineSlugs(r: Routine, cat: Catalog): Set<string> {
  const out = new Set<string>();
  for (const it of r.days.flatMap((d) => d.items)) {
    const slug = it.ref.kind === 'lib' ? it.ref.slug : cat.own.get(it.ref.id)?.slug;
    if (slug) out.add(slug);
  }
  return out;
}

/** Weekdays the routine trains on. A cycle or other schedule has none. */
function fixedWeekdays(r: Routine): number[] {
  const s = effectiveSchedule(r);
  return s?.mode === 'weekdays' ? [...s.weekdays].sort((a, b) => a - b) : [];
}

/** The routine in `SFAI1`, and which tag stands for which day. */
export function routineCode(r: Routine, cat: Catalog): { code: string; days: DayMap } {
  const weekdays = fixedWeekdays(r);
  // the i-th weekday goes to the i-th day, extra weekdays go round again, days left over get none
  const perDay: number[][] = r.days.map(() => []);
  weekdays.forEach((w, i) => perDay[i % perDay.length]?.push(w));
  const days: Record<string, string> = {};
  const lines = ['SFAI1', `NAME|${flat(r.name, MAX_NAME)}`];
  const custom = new Map<string, string>();
  const muscles = new Set(cat.muscleIds);
  let count = 0;
  r.days.forEach((d, i) => {
    const tag = `D${i + 1}`;
    days[tag] = d.id;
    lines.push(`DAY|${tag}|${flat(d.name, MAX_NAME) || tag}|${perDay[i]!.map((w) => WEEKDAYS[w]).join(',') || '-'}`);
    for (const it of d.items) {
      const ref = refText(it, cat);
      if (!ref) continue;
      const v = sent(it);
      lines.push(`EX|${ref}|${v.sets}|${v.repMin === v.repMax ? v.repMin : `${v.repMin}-${v.repMax}`}|${v.restSec}|${v.note}`);
      count += 1;
      const own = it.ref.kind === 'custom' ? cat.own.get(it.ref.id) : undefined;
      const id = ref.slice(3);
      if (!own || custom.has(id) || id.length > MAX_ID || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) continue;
      const of = (role: string): string => own.muscles.filter((m) => m.role === role && muscles.has(m.id)).map((m) => m.id).join(',') || '-';
      if (of('primary') !== '-')
        custom.set(id, `CX|${id}|${flat(own.name, MAX_CUSTOM_NAME)}|${own.kind}|${own.machineSlug ?? '-'}|${of('primary')}|${of('secondary')}|${of('stabiliser')}`);
    }
  });
  lines.push(...custom.values(), `END|${count}`);
  return { code: lines.join('\n'), days };
}

export interface IncomingDay {
  tag: string;
  name: string;
  targetMuscles: readonly string[];
  items: readonly RoutineItem[];
}

export interface Incoming {
  name: string;
  weekdays: readonly number[];
  days: readonly IncomingDay[];
}

export type LineChange = 'added' | 'changed' | undefined;

export interface DayDiff {
  added: boolean;
  /** One per incoming item, in order. */
  lines: LineChange[];
  removed: RoutineItem[];
}

export interface Change {
  routine: Routine;
  /** One per incoming day. */
  days: DayDiff[];
  removedDays: RoutineDay[];
  /** The plan named weekdays, but the routine follows another kind of schedule. */
  weekdaysIgnored: boolean;
  /** Applying would leave the routine as it is. */
  same: boolean;
}

export interface ChangeInput {
  before: Routine;
  plan: Incoming;
  /** Null = never copied: days match by their current order. */
  dayMap: DayMap | null;
  catalog: Catalog;
  /** Names of the other routines. */
  takenNames: Iterable<string>;
  makeId: () => string;
}

const itemKey = (it: RoutineItem): string => (it.ref.kind === 'lib' ? `lib:${it.ref.slug}` : `custom:${it.ref.id}`);

/** A kept line: setup, variation, superset and tag stay; a value that came back as sent keeps what is stored. */
function mergeItem(old: RoutineItem, next: RoutineItem): { item: RoutineItem; changed: boolean } {
  const was = sent(old);
  const pick = (k: 'sets' | 'repMin' | 'repMax' | 'restSec'): number => (next[k] === was[k] ? old[k] : next[k]);
  const item: RoutineItem = { ...old, sets: pick('sets'), repMin: pick('repMin'), repMax: pick('repMax'), restSec: pick('restSec') };
  const note = flat(next.note ?? '', MAX_NOTE);
  if (note !== '' && note !== was.note) item.note = note;
  const changed = (['sets', 'repMin', 'repMax', 'restSec', 'note'] as const).some((k) => item[k] !== old[k]);
  return { item, changed };
}

function mergeDay(old: RoutineDay, next: IncomingDay, cat: Catalog): { day: RoutineDay; diff: DayDiff } {
  const pool = new Map<string, RoutineItem[]>();
  for (const it of old.items) if (refText(it, cat)) pool.set(itemKey(it), [...(pool.get(itemKey(it)) ?? []), it]);
  const lines: LineChange[] = [];
  const items = next.items.map((it) => {
    const match = pool.get(itemKey(it))?.shift(); // the n-th line of an exercise matches the n-th stored one
    if (!match) {
      lines.push('added');
      return { ...it };
    }
    const merged = mergeItem(match, it);
    lines.push(merged.changed ? 'changed' : undefined);
    return merged.item;
  });
  // what the code could not name was never sent, so it stays where it was
  old.items.forEach((it, i) => {
    if (!refText(it, cat)) items.splice(Math.min(i, items.length), 0, it);
  });
  const name = next.name === flat(old.name, MAX_NAME) ? old.name : next.name;
  return { day: { ...old, name, items: tidyGroups(items) }, diff: { added: false, lines, removed: [...pool.values()].flat() } };
}

const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

export function applyChange({ before, plan, dayMap, catalog, takenNames, makeId }: ChangeInput): Change {
  const byId = new Map(before.days.map((d) => [d.id, d]));
  const kept = new Set<string>();
  const merged = plan.days.map((next) => {
    const id = dayMap ? dayMap[next.tag] : before.days[Number(next.tag.slice(1)) - 1]?.id;
    const old = id === undefined || kept.has(id) ? undefined : byId.get(id);
    if (old) {
      kept.add(old.id);
      return mergeDay(old, next, catalog);
    }
    return {
      day: { id: makeId(), name: next.name, targetMuscles: [...next.targetMuscles], items: next.items.map((it) => ({ ...it })) },
      diff: { added: true, lines: next.items.map((): LineChange => 'added'), removed: [] as RoutineItem[] },
    };
  });

  const name = plan.name === flat(before.name, MAX_NAME) ? before.name : freeName(plan.name, takenNames);
  const routine: Routine = { ...before, name, days: merged.map((m) => m.day) };
  if (merged.length !== before.days.length) routine.daysPerWeek = merged.length;

  let weekdaysIgnored = false;
  const want = [...plan.weekdays].sort((a, b) => a - b);
  if (stable(want) !== stable(fixedWeekdays(before))) {
    const schedule = effectiveSchedule(before);
    if (schedule && schedule.mode !== 'weekdays') weekdaysIgnored = true;
    else {
      routine.weekdays = want;
      if (want.length) routine.schedule = { mode: 'weekdays', weekdays: want };
      else delete routine.schedule;
    }
  }

  return {
    routine,
    days: merged.map((m) => m.diff),
    removedDays: before.days.filter((d) => !kept.has(d.id)),
    weekdaysIgnored,
    same: stable(routine) === stable(before),
  };
}

/** Switching it active, archiving it or starting a Deload or Cut is not an edit of the plan. */
const planPart = ({ active: _a, archived: _h, scheduleMeta: _m, ...rest }: Routine): string => stable(rest);

/** Undo is offered only while the routine is still what Apply wrote. */
export const canUndo = (current: Routine, after: Routine): boolean => planPart(current) === planPart(after);

/** The old version, keeping what is not part of the plan as it is now. */
export function undone(current: Routine, before: Routine): Routine {
  const out: Routine = { ...before, active: current.active };
  if (current.archived === undefined) delete out.archived;
  else out.archived = current.archived;
  if (current.scheduleMeta === undefined) delete out.scheduleMeta;
  else out.scheduleMeta = current.scheduleMeta;
  return out;
}
