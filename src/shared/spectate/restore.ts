// Feed parts -> the rows of a spectator database (Phase 201), pure. The reverse of `data/repos/spectateFeed.ts`: the rows
// have the same stores and ids as the person's own database, so the same readers work on them. Incoming objects go
// through the allow-list again, so a field the contract does not name (a note, say) is never stored.

import allowList from '../../../contract/fixtures/spectate_allowlist.json';
import { markClientId } from '../avoid';
import { BADGE_CALIBRATION } from '../badges/calibration';
import { isFollowedRoutine } from '../gymPrograms';
import { clientIdFor } from '../personal';
import { filterObject, type Obj, type PartTables } from './filter';

export type SpecStore = 'sessions' | 'routines' | 'customExercises' | 'favourites' | 'prefs' | 'marks' | 'bodyStats' | 'goals' | 'intake';
export type SpecRow = Obj & { client_id: string; updated_at: number; deleted_at: null };
export type SpecStores = Record<SpecStore, SpecRow[]>;

const COLLECTIONS = allowList.collections as Record<string, string>;
const str = (v: unknown): v is string => typeof v === 'string' && v !== '';

/** All stored parts of one link -> the rows of every store. */
export function storesFromParts(parts: Record<string, PartTables>): SpecStores {
  // `live` first: when a finished workout is in its month too (the two arrived apart), the finished one wins.
  const keys = Object.keys(parts).sort((a, b) => Number(b === 'live') - Number(a === 'live') || a.localeCompare(b));
  const all = (collection: string): Obj[] =>
    keys.flatMap((k) => (parts[k]![collection] ?? []).flatMap((r): Obj[] => {
      const kept = filterObject(COLLECTIONS[collection]!, r);
      return kept ? [kept] : [];
    }));

  const out: Record<SpecStore, Map<string, SpecRow>> = {
    sessions: new Map(), routines: new Map(), customExercises: new Map(), favourites: new Map(), prefs: new Map(),
    marks: new Map(), bodyStats: new Map(), goals: new Map(), intake: new Map(),
  };
  const put = (store: SpecStore, id: string, row: Obj): void => {
    out[store].set(id, { ...row, client_id: id, updated_at: 0, deleted_at: null });
  };
  const pref = (id: string, value: unknown): void => {
    if (value !== undefined && value !== '') put('prefs', id, { value });
  };

  for (const p of all('profile')) {
    pref('settings:account.name', p.name);
    pref('settings:training.units', p.units);
    pref('settings:account.level', p.level);
    pref('settings:account.birthYear', p.birthYear);
    pref('settings:account.birthDate', p.birthDate);
    pref('settings:account.heightUnit', p.heightUnit);
    pref('settings:account.heightCm', p.heightCm);
    pref('body-height', p.heightCm);
    // Peaks are never sent: the viewer works them out from the shared sessions.
    pref('badges.profile', { sex: p.sex ?? null, skipped: false, peaks: {}, confirmed: p.confirmedSets ?? [], calibration: BADGE_CALIBRATION });
  }
  for (const s of all('settings')) {
    pref('schedule-settings', s.schedule);
    pref('phase:prefs', s.phase);
    pref('trim:prefs', s.trim);
    pref('trim:minutes', s.trimMinutes);
    pref('trim:marks', s.trimMarks);
    pref('cardio:plan', s.cardioPlan);
  }
  for (const r of all('routines')) {
    if (!str(r.id)) continue;
    put('routines', r.id, r);
    // A followed gym routine keeps its Deload / Cut beside it, where the app looks for it.
    if (isFollowedRoutine(r as { id: string; followed?: boolean })) {
      const { phase, phaseLog } = (r.scheduleMeta ?? {}) as Obj;
      pref(`phase:${r.id}`, { ...(phase ? { phase } : {}), ...(phaseLog ? { phaseLog } : {}) });
    }
  }
  for (const s of all('sessions')) if (str(s.id) && Array.isArray(s.items)) put('sessions', s.id, s);
  for (const c of all('customExercises')) if (str(c.id)) put('customExercises', c.id, c);
  for (const c of all('exerciseChoices')) if (str(c.slug)) put('favourites', clientIdFor(c.slug), c);
  for (const m of all('marks')) if (str(m.muscle)) put('marks', markClientId(m.muscle), m);
  for (const g of all('goals')) if (str(g.id)) put('goals', g.id, g);
  for (const i of all('intake')) if (str(i.id)) put('intake', i.id, i);
  for (const b of all('bodyStats')) if (str(b.day)) put('bodyStats', `bw:${b.day}`, b);
  for (const { routineId, ...state } of all('planState')) if (str(routineId)) pref(`schedule-state:${routineId}`, state);
  for (const links of all('dayLinks')) {
    for (const g of (links.groups ?? []) as Obj[]) if (str(g.id)) pref(`daylink:g:${g.id}`, { members: g.members ?? [] });
    for (const pair of (links.no ?? []) as string[]) pref(`daylink:no:${pair}`, true);
  }

  return Object.fromEntries(Object.entries(out).map(([store, rows]) => [store, [...rows.values()]])) as SpecStores;
}
