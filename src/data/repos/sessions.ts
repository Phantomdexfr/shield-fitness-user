// Sessions repo (Phase 34): stores sessions in the local `sessions` store (one row per session, `client_id` = id),
// starts them from a day, free or a repeat, finishes them and moves the schedule pointer. Screens ask here only.

import { applyPhase } from './phase';
import { withCardio } from './cardio';
import { newClientId, prefsRepo, sessionsRepo } from '../local';
import { pointerAfter } from '../../shared/schedule';
import { dayKeyStart, istDayKey, type DayKey } from '../../shared/dates';
import { finish, lastFinished, openSession, repeatOf, startFree, startFromDay, withLeftovers, type ItemRef, type Session } from '../../shared/session';
import { getRoutine } from './routines';
import { readState, writeState } from './schedule';

const LEFTOVER_ID = (dayId: string) => `leftover:${dayId}`;

type Row = Session & { client_id: string; updated_at?: number; deleted_at?: number };

const clean = (r: Row): Session => {
  const { client_id: _c, updated_at: _u, deleted_at: _d, ...s } = r;
  return s as Session;
};

export async function listSessions(): Promise<Session[]> {
  return ((await sessionsRepo.list()) as unknown as Row[]).filter((r) => typeof r.id === 'string' && Array.isArray(r.items)).map(clean);
}

export async function getSession(id: string): Promise<Session | undefined> {
  const r = (await sessionsRepo.get(id)) as unknown as Row | undefined;
  return r && Array.isArray(r.items) ? clean(r) : undefined;
}

/** Autosave: one write per change, so an app kill loses nothing. */
export async function putSession(s: Session): Promise<void> {
  await sessionsRepo.put({ ...s, client_id: s.id } as never);
}

export async function deleteSession(id: string): Promise<void> {
  await sessionsRepo.remove(id);
}

export async function currentOpen(): Promise<Session | undefined> {
  return openSession(await listSessions());
}

export async function previousFinished(): Promise<Session | undefined> {
  return lastFinished(await listSessions());
}

/**
 * Phases 164-168: a session started now carries the routine's Deload or Cut and today's cardio finisher (never a free
 * session, never a repeated cardio-only one). A read failure never stops the start.
 */
const phased = async (s: Session, nowMs: number): Promise<Session> => {
  const day = istDayKey(nowMs);
  const out = await applyPhase(s, day).catch(() => s);
  return out.cardioOnly || (!out.routineId && out.items.length === 0) ? out : withCardio(out, day).catch(() => out);
};

/** A routine day ready to start but not saved yet (Phase 167: the preview works on it). */
export interface DayDraft {
  /** Before any Deload or Cut. */
  raw: Session;
  session: Session;
  dayId: string;
  usedLeftovers: boolean;
}

export async function draftDay(routineId: string, dayId: string, nowMs = Date.now()): Promise<DayDraft | undefined> {
  const routine = await getRoutine(routineId);
  const day = routine?.days.find((d) => d.id === dayId);
  if (!routine || !day) return undefined;
  const left = (await prefsRepo.get(LEFTOVER_ID(day.id)))?.value as { refs?: ItemRef[] } | undefined;
  const raw = withLeftovers(startFromDay(day, routine.id, newClientId(), nowMs), Array.isArray(left?.refs) ? left.refs : []);
  return { raw, session: await phased(raw, nowMs), dayId: day.id, usedLeftovers: left?.refs !== undefined };
}

/** Saves a drafted day as the started session. `session` may carry the preview's set counts. */
export async function commitDraft(draft: DayDraft, session: Session = draft.session, nowMs = Date.now()): Promise<Session> {
  const s: Session = { ...session, startedAt: new Date(nowMs).toISOString() };
  await putSession(s);
  if (draft.usedLeftovers) await prefsRepo.remove(LEFTOVER_ID(draft.dayId));
  return s;
}

/** Starts a session from a routine day. Returns undefined when the routine or day no longer exists. */
export async function beginDay(routineId: string, dayId: string, nowMs = Date.now()): Promise<Session | undefined> {
  const draft = await draftDay(routineId, dayId, nowMs);
  return draft ? commitDraft(draft, draft.session, nowMs) : undefined;
}

export async function beginFree(nowMs = Date.now()): Promise<Session> {
  const s = startFree(newClientId(), nowMs);
  await putSession(s);
  return s;
}

export async function beginRepeat(nowMs = Date.now()): Promise<Session | undefined> {
  const prev = await previousFinished();
  if (!prev) return undefined;
  const s = await phased(repeatOf(prev, newClientId(), nowMs), nowMs);
  await putSession(s);
  return s;
}

/** Starts a new session with the same exercises as the finished session `id` (History: "Repeat this session"). */
export async function beginRepeatOf(id: string, nowMs = Date.now()): Promise<Session | undefined> {
  const prev = await getSession(id);
  if (!prev || prev.items.length === 0) return undefined;
  const s = await phased(repeatOf(prev, newClientId(), nowMs), nowMs);
  await putSession(s);
  return s;
}

/**
 * Finishes a session: sets `endedAt`, stores leftovers for the day's next start when asked, and moves the routine's
 * rotation pointer past the day that was trained. Never refuses; a pointer or leftover failure does not undo the finish.
 */
export async function finishSession(s: Session, keep: 'drop' | 'keep', nowMs = Date.now()): Promise<Session> {
  const res = finish(s, nowMs, keep);
  await putSession(res.session);
  try {
    if (keep === 'keep' && s.dayId && res.leftover.length > 0) await prefsRepo.put({ client_id: LEFTOVER_ID(s.dayId), value: { refs: res.leftover } });
    if (s.routineId && s.dayId) {
      const routine = await getRoutine(s.routineId);
      const at = routine?.days.findIndex((d) => d.id === s.dayId) ?? -1;
      if (routine && at >= 0) await writeState(routine.id, { ...(await readState(routine.id)), pointer: pointerAfter(at, routine.days.length) });
    }
  } catch {
    /* the finish itself is saved */
  }
  return res.session;
}

/** "Start new anyway": ends the old session as it is (no pointer move, no summary); it stays in History. */
export async function endAsIs(s: Session, nowMs = Date.now()): Promise<void> {
  await putSession(finish(s, nowMs, 'drop').session);
}

/**
 * Logs a workout on a past day you forgot to log: a finished session on `date` (18:00 to 19:00 IST until you edit the times)
 * with the Day's exercises and no sets yet, for you to fill in. The rotation moves on past that Day, but only when the date
 * is not before a workout already logged (an older day filled in late must not undo newer progress).
 */
export async function beginPast(routineId: string, dayId: string, date: DayKey): Promise<Session | undefined> {
  const routine = await getRoutine(routineId);
  const day = routine?.days.find((d) => d.id === dayId);
  if (!routine || !day) return undefined;
  const startMs = dayKeyStart(date) + 18 * 3600e3;
  const base = startFromDay(day, routine.id, newClientId(), startMs);
  const s: Session = { ...base, items: base.items.map((it) => ({ ...it, status: 'done' as const })), endedAt: new Date(startMs + 3600e3).toISOString() };
  const others = await listSessions();
  const newest = others.filter((o) => o.endedAt && o.routineId === routine.id).map((o) => istDayKey(Date.parse(o.startedAt))).sort().pop();
  await putSession(s);
  if (!newest || date >= newest) {
    try {
      const at = routine.days.findIndex((d) => d.id === dayId);
      if (at >= 0) await writeState(routine.id, { ...(await readState(routine.id)), pointer: pointerAfter(at, routine.days.length) });
    } catch {
      /* the session itself is saved */
    }
  }
  return s;
}
