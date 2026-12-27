// Spectate privacy filter and feed parts (Phase 198), pure: no DOM, no network, no storage, no clock.
// Source of truth: contract/spectate.md section 5. The allow-list is read from the contract fixture itself,
// so a field is not sent until the contract names it. Progress photos and notes are never sent.

import allowList from '../../../contract/fixtures/spectate_allowlist.json';
import { compareBytes } from '../chunks';
import { addDays, type DayKey, isDayKey, istDayKey } from '../dates';
import { isFollowedRoutine } from '../gymPrograms';

export type SharePick = '1d' | '1w' | '1m' | '3m' | '6m';
export type Obj = Record<string, unknown>;
/** The `t` of one part: collection -> objects. */
export type PartTables = Record<string, Obj[]>;
export interface FeedPart {
  key: string;
  t: PartTables;
}

/** A field list, or a string alias for another type. */
const TYPES = allowList.types as unknown as Record<string, Record<string, string> | string>;
const COLLECTIONS = allowList.collections as Record<string, string>;
/** Dropped at any depth, also inside free-key maps. */
const NEVER_KEYS: ReadonlySet<string> = new Set(['note', 'notes', '__proto__']);

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

/** The value as the type allows it, or undefined when it does not fit. */
function filterValue(type: string, v: unknown): unknown {
  if (type.startsWith('map:')) {
    if (!isObj(v)) return undefined;
    const out: Obj = {};
    for (const [k, x] of Object.entries(v)) {
      if (NEVER_KEYS.has(k)) continue;
      const y = filterValue(type.slice(4), x);
      if (y !== undefined) out[k] = y;
    }
    return out;
  }
  for (const t of type.split('|')) {
    if (t.endsWith('[]')) {
      if (!Array.isArray(v)) continue;
      return v.map((x) => filterValue(t.slice(0, -2), x)).filter((x) => x !== undefined);
    }
    if (t === 'null') {
      if (v === null) return null;
    } else if (t === 'string' || t === 'boolean') {
      if (typeof v === t) return v;
    } else if (t === 'number') {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
    } else if (Object.hasOwn(TYPES, t)) {
      // A named type is a field list, or an alias such as `Setup`: "map:..."
      const spec: unknown = TYPES[t];
      if (typeof spec === 'string') return filterValue(spec, v);
      if (isObj(v)) return filterObject(t, v);
    }
  }
  return undefined;
}

/** Copy only the allowed fields of one object. A field of the wrong type is left out. */
export function filterObject(typeName: string, value: Obj): Obj | undefined {
  const spec = TYPES[typeName];
  if (typeof spec === 'string') return filterValue(spec, value) as Obj | undefined;
  if (!spec) return undefined;
  const out: Obj = {};
  for (const [name, type] of Object.entries(spec)) {
    const field = name.endsWith('?') ? name.slice(0, -1) : name;
    if (NEVER_KEYS.has(field) || !Object.hasOwn(value, field)) continue;
    const x = filterValue(type, value[field]);
    if (x !== undefined) out[field] = x;
  }
  return out;
}

/** The first day that is shared, from the IST day of the invite. Months clamp to the month's last day. */
export function sinceFor(today: DayKey, pick: SharePick): DayKey {
  if (!isDayKey(today)) throw new Error(`bad day key: ${today}`);
  if (pick === '1d') return today;
  if (pick === '1w') return addDays(today, -6);
  const months = pick === '1m' ? 1 : pick === '3m' ? 3 : 6;
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m - months, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 - months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

const sortId = (o: Obj): string => String(o.id ?? o.muscle ?? o.slug ?? o.day ?? o.routineId ?? '');

/** Live records of one collection (a single object is a list of one). Deleted rows are left out. */
function rowsIn(records: Obj, name: string): Obj[] {
  const v = records[name];
  const list = Array.isArray(v) ? v : [v];
  return list.filter((r): r is Obj => isObj(r) && r.deleted_at == null && r.deletedAt == null);
}

function put(t: PartTables, collection: string, rows: Obj[]): void {
  const type = COLLECTIONS[collection]!;
  const kept = rows.map((r) => filterObject(type, r)).filter((r): r is Obj => !!r && Object.keys(r).length > 0);
  if (kept.length) t[collection] = kept.sort((a, b) => compareBytes(sortId(a), sortId(b)));
}

const startMs = (s: Obj): number => (typeof s.startedAt === 'string' ? Date.parse(s.startedAt) : NaN);

/** `sessionId:item:set` -> `sessionId`. */
const sessionOfSetKey = (k: string): string => k.split(':').slice(0, -2).join(':');

export interface BuildInput {
  /** Collection name (as in the allow-list) -> its records in the app's shape. Other names are ignored. */
  records: Obj;
  since: DayKey;
  /** The name the sharer typed for sharing (cut to 30 characters). It replaces the profile name. */
  shareName: string;
}

/**
 * Local records -> the parts one link may hold. `profile`, `plan` and `live` are always listed (possibly empty);
 * a month part only when it has data. Publishing an emptied month is the publisher's job.
 */
export function buildParts({ records, since, shareName }: BuildInput): FeedPart[] {
  const months = new Map<string, Record<string, Obj[]>>();
  const add = (key: string, collection: string, row: Obj): void => {
    const m = months.get(key) ?? {};
    (m[collection] ??= []).push(row);
    months.set(key, m);
  };

  const sharedIds = new Set<string>();
  let live: Obj | null = null;
  for (const s of rowsIn(records, 'sessions')) {
    const ms = startMs(s);
    if (!Number.isFinite(ms)) continue;
    const day = istDayKey(ms);
    if (day < since) continue;
    if (typeof s.endedAt === 'string') {
      add(`sessions:${day.slice(0, 7)}`, 'sessions', s);
      sharedIds.add(String(s.id));
    } else if (!live || ms > startMs(live)) live = s;
  }
  if (live) sharedIds.add(String(live.id));

  for (const collection of ['bodyStats', 'intake']) {
    for (const r of rowsIn(records, collection)) {
      const day = r.day;
      if (typeof day === 'string' && isDayKey(day) && day >= since) add(`body:${day.slice(0, 7)}`, collection, r);
    }
  }

  const profile: PartTables = {};
  const name = [...shareName.trim()].slice(0, 30).join('');
  put(
    profile,
    'profile',
    rowsIn(records, 'profile').map((p) => ({
      ...p,
      name,
      ...(Array.isArray(p.confirmedSets)
        ? { confirmedSets: p.confirmedSets.filter((k) => typeof k === 'string' && sharedIds.has(sessionOfSetKey(k))) }
        : {}),
    })),
  );
  put(profile, 'settings', rowsIn(records, 'settings'));

  const plan: PartTables = {};
  put(
    plan,
    'routines',
    rowsIn(records, 'routines').map((r) => (isFollowedRoutine(r as { id: string; followed?: boolean }) ? { ...r, source: 'gym' } : r)),
  );
  for (const c of ['customExercises', 'exerciseChoices', 'marks', 'goals', 'planState', 'dayLinks']) put(plan, c, rowsIn(records, c));

  const liveT: PartTables = {};
  if (live) put(liveT, 'sessions', [live]);

  const parts: FeedPart[] = [
    { key: 'profile', t: profile },
    { key: 'plan', t: plan },
  ];
  for (const key of [...months.keys()].sort()) {
    const t: PartTables = {};
    for (const [collection, rows] of Object.entries(months.get(key)!)) put(t, collection, rows);
    parts.push({ key, t });
  }
  parts.push({ key: 'live', t: liveT });
  return parts;
}
