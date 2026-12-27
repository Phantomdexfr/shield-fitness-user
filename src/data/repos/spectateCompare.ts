// Compare (Phase 206): reads my own data and one followed copy and hands the page both sides. Read only: it writes nothing
// of mine; the copy is refreshed by the normal spectator sync first, and what is already held is used when that fails.

import { getSpecDb } from '../local/spectateDb';
import { syncFollow } from '../relay/spectateSync';
import { specEnv, type SpecEnv } from '../relay/spectateFlow';
import { readSpectate } from './spectate';
import { listSessions } from './sessions';
import { listCustomExercises, exercisesRepo } from './exercises';
import { loadEntries } from './body';
import { activeRoutine } from './schedule';
import { getProfile, parseProfile } from './badges';
import { readPref } from './prefs';
import { heatFrom } from './heatmap';
import { customFrom, heatBands } from '../../pages/heatmap/heatmapModel';
import { heatMap, type Band } from '../../shared/heat';
import { istDayKey, type DayKey } from '../../shared/dates';
import { dayOfSession } from '../../shared/history';
import { parseEntries, type BodyEntry } from '../../shared/goals';
import { sortRoutines, type Routine } from '../../shared/routine';
import { bestSets, bothDid, compareStart, sessionsBetween, sideTotals, type BestSet, type SideTotals } from '../../shared/spectate/compare';
import type { Session } from '../../shared/session';
import type { CustomExercise } from '../../dataset/query';

interface Source {
  sessions: Session[];
  custom: CustomExercise[];
  readings: BodyEntry[];
  routine: Routine | undefined;
  sex: 'm' | 'f' | 'unspecified' | null | undefined;
}

export interface CompareSide extends SideTotals {
  sex: Source['sex'];
  /** Body map bands over the period. */
  bands: Record<string, Band>;
  routine: { name: string; days: string[] } | null;
}

export interface CompareData {
  /** Their name; unknown before the first fetch. */
  name?: string;
  /** null = their copy has nothing dated to compare with. */
  period: null | {
    from: DayKey;
    units: 'kg' | 'lb';
    mine: CompareSide;
    theirs: CompareSide;
    best: { slug: string; name: string; mine: BestSet; theirs: BestSet }[];
  };
}

async function ownSource(): Promise<Source> {
  const [sessions, custom, readings, routine, profile] = await Promise.all([
    listSessions(), listCustomExercises(), loadEntries(), activeRoutine(), getProfile(),
  ]);
  return { sessions, custom, readings, routine, sex: profile.sex };
}

/** The followed copy has the same stores and row shapes as my own database. Reads only. */
async function theirSource(linkId: string): Promise<Source & { days: unknown[] }> {
  const db = await getSpecDb(linkId);
  const [sessionRows, custom, bodyRows, intake, routineRows, profile] = await Promise.all([
    db.getAll('sessions'), db.getAll('customExercises'), db.getAll('bodyStats'), db.getAll('intake'), db.getAll('routines'), db.get('prefs', 'badges.profile'),
  ]);
  const sessions = (sessionRows as unknown as Session[]).filter((s) => Array.isArray(s.items));
  const live = sortRoutines((routineRows as unknown as Routine[]).filter((r) => !r.archived));
  return {
    sessions,
    custom: custom as unknown as CustomExercise[],
    readings: parseEntries(bodyRows),
    routine: live[0],
    sex: parseProfile((profile as { value?: unknown } | undefined)?.value).sex,
    days: [
      ...sessions.filter((s) => Number.isFinite(Date.parse(s.startedAt))).map(dayOfSession),
      ...[...bodyRows, ...intake].map((r) => (r as unknown as { day?: unknown }).day),
    ],
  };
}

async function side(src: Source, from: DayKey, today: DayKey): Promise<{ view: CompareSide; best: Map<string, BestSet> }> {
  const sessions = sessionsBetween(src.sessions, from, today);
  const heat = await heatFrom(sessions, src.custom);
  const period = customFrom(from, today)!;
  return {
    view: {
      ...sideTotals(sessions, src.readings, from, today),
      sex: src.sex,
      bands: heatBands(heatMap(heat.entries, period, heat.tax)),
      routine: src.routine ? { name: src.routine.name, days: src.routine.days.map((d) => d.name) } : null,
    },
    best: bestSets(sessions, src.readings, (id) => src.custom.find((c) => c.id === id)?.slug),
  };
}

/** Undefined = this person is not followed (never, or sharing has just ended). */
export async function loadCompare(linkId: string, env: SpecEnv = specEnv(), nowMs: number = Date.now()): Promise<CompareData | undefined> {
  const followed = async () => (await readSpectate()).follows.find((f) => f.linkId === linkId);
  if (!(await followed())) return undefined;
  // Offline or a server fault: compare with what is held. "Ended" removes the copy, seen by the check below.
  await syncFollow(env, linkId).catch(() => undefined);
  const follow = await followed();
  if (!follow) return undefined;

  const theirs = await theirSource(linkId);
  const name = follow.name ?? ((await (await getSpecDb(linkId)).get('prefs', 'settings:account.name')) as { value?: string } | undefined)?.value;
  const from = compareStart(theirs.days);
  const today = istDayKey(nowMs);
  if (!from || from > today) return { name, period: null };

  const mine = await ownSource();
  const [a, b, units] = await Promise.all([side(mine, from, today), side(theirs, from, today), readPref('training.units')]);
  const nameOf = async (slug: string): Promise<string> =>
    [...mine.custom, ...theirs.custom].find((c) => c.slug === slug)?.name ?? (await exercisesRepo.get(slug).catch(() => undefined))?.row.name ?? slug;
  const best = await Promise.all(bothDid(a.best, b.best).map(async (x) => ({ ...x, name: await nameOf(x.slug) })));
  best.sort((x, y) => x.name.localeCompare(y.name));
  return { name, period: { from, units: units === 'lb' ? 'lb' : 'kg', mine: a.view, theirs: b.view, best } };
}
