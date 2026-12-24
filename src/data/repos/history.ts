// History data (Phase 39): the finished-session list and everything one session screen needs. Read-only. Screens ask here only.

import { listSessions, getSession } from './sessions';
import { readBodyKg } from './body';
import { exercisesRepo, listCustomExercises } from './exercises';
import { prsForSession } from './records';
import { listRoutines } from './routines';
import { getExerciseIndex } from '../../dataset/loader';
import type { Routine } from '../../shared/routine';
import { finishedSessions, musclesHit, summaryOf, type GradeBy, type MapRowLike } from '../../shared/history';
import { prefsRepo } from '../local';
import { refId, type Session } from '../../shared/session';
import type { SessionPR } from '../../shared/pr';

export async function loadFinished(): Promise<Session[]> {
  return finishedSessions(await listSessions());
}

export interface SessionView {
  session: Session;
  /** Exercise name by `refId`. A name that cannot be found shows the slug. */
  names: Record<string, string>;
  prs: SessionPR[];
  /** Muscles trained (working sets only) for the mini body. */
  muscles: Record<string, 'primary' | 'secondary'>;
  /** Body weight used for assisted exercises (70 when unset). */
  bodyKg: number;
}

/** One session with names, the PRs it set (judged against sessions before it) and the muscles it trained. Undefined if it does not exist. */
export async function loadSessionView(id: string): Promise<SessionView | undefined> {
  const session = await getSession(id);
  if (!session) return undefined;
  const custom = await listCustomExercises().catch(() => []);
  const names: Record<string, string> = {};
  const rows: MapRowLike[][] = [];
  await Promise.all(
    session.items.map(async (it) => {
      const slug = it.ref.kind === 'custom' ? custom.find((c) => c.id === (it.ref as { id: string }).id)?.slug : it.ref.slug;
      const full = slug ? await exercisesRepo.get(slug).catch(() => undefined) : undefined;
      names[refId(it.ref)] = full?.row.name ?? (it.ref.kind === 'custom' ? custom.find((c) => c.id === (it.ref as { id: string }).id)?.name : undefined) ?? slug ?? refId(it.ref);
      if (full && summaryOfItem(it)) rows.push(full.muscles as unknown as MapRowLike[]);
    }),
  );
  const prs = session.endedAt ? await prsForSession(session).catch(() => []) : [];
  return { session, names, prs, muscles: musclesHit(rows), bodyKg: await readBodyKg().catch(() => 70) };
}

const summaryOfItem = (it: Session['items'][number]): boolean => summaryOf({ id: '', clientId: '', startedAt: '', items: [it] }).workingSets > 0;

export interface HistoryNames {
  /** Exercise name by `refId`. */
  exercises: Map<string, string>;
  routines: Routine[];
}

/** Phase 162: the names the all-workouts search and filter need. A part that cannot be read is left empty. */
export async function loadHistoryNames(): Promise<HistoryNames> {
  const [index, custom, routines] = await Promise.all([
    getExerciseIndex().catch(() => null),
    listCustomExercises().catch(() => []),
    listRoutines().catch(() => []),
  ]);
  const exercises = new Map<string, string>();
  for (const row of index?.rows ?? []) exercises.set(refId({ kind: 'lib', slug: row.slug }), row.name);
  for (const c of custom) if (c.id) exercises.set(refId({ kind: 'custom', id: c.id }), c.name);
  return { exercises, routines };
}

/** How History opens (162) and how the calendar is shaded (161); local pref `history:view`. */
export interface HistoryView {
  open: 'calendar' | 'list';
  grade: boolean;
  by: GradeBy;
  limits?: [number, number, number];
}
export const DEFAULT_HISTORY_VIEW: HistoryView = { open: 'calendar', grade: true, by: 'volume' };
const VIEW_ID = 'history:view';

export function parseHistoryView(raw: unknown): HistoryView {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const l = r.limits;
  const limits = Array.isArray(l) && l.length === 3 && l.every((x) => typeof x === 'number' && Number.isFinite(x)) && l[0] < l[1] && l[1] < l[2] ? (l as [number, number, number]) : undefined;
  return { open: r.open === 'list' ? 'list' : 'calendar', grade: r.grade !== false, by: r.by === 'sets' || r.by === 'duration' ? r.by : 'volume', ...(limits ? { limits } : {}) };
}

export async function readHistoryView(): Promise<HistoryView> {
  try {
    return parseHistoryView((await prefsRepo.get(VIEW_ID))?.value);
  } catch {
    return DEFAULT_HISTORY_VIEW;
  }
}

export async function writeHistoryView(v: HistoryView): Promise<void> {
  await prefsRepo.put({ client_id: VIEW_ID, value: v });
}
