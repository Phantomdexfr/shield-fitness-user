// App-level rest and hold timers (Phase 119, docs/MILESTONE_13_PLAN.md 4.3). One store outside any page, so a timer survives leaving the
// exercise, collapsing it, "Mark done", page changes and a reload. Both timers are TIMESTAMPS (`startedAt` + seconds), never a counter, so the
// time is right on return. Persisted in localStorage (a per-device convenience; if it throws the store simply stays in memory).
// No clock here: callers pass `now`.

import { viewingId } from '../data/local/view';
import { useEffect, useState } from 'preact/hooks';
import type { RestTimer } from '../shared/pocket';
import { MAX_HOLD_SECONDS, type HoldTimer } from '../shared/timed';

export interface Scope {
  sessionId: string;
  /** Index of the item in the sorted list (what the session reducers take). */
  idx: number;
  /** Exercise name, shown on the bar. */
  name: string;
}

export interface ActiveRest extends Scope {
  timer: RestTimer;
  /** The suggested next set as text ("60 kg x 8"), or null. */
  next: string | null;
}

export interface ActiveHold extends Scope {
  timer: HoldTimer;
  countdown: boolean;
  target: number;
}

export interface Timers {
  rest: ActiveRest | null;
  hold: ActiveHold | null;
}

export const KEY = 'sf.timers.v1';
/** A saved timer older than this is dropped on restore (a forgotten timer must not haunt the next day). */
export const MAX_AGE_MS = 6 * 60 * 60 * 1000;

const EMPTY: Timers = { rest: null, hold: null };
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const scopeOk = (o: Record<string, unknown>): boolean => typeof o.sessionId === 'string' && o.sessionId !== '' && num(o.idx) && o.idx >= 0 && typeof o.name === 'string';

/** Read saved timers back; anything malformed or older than MAX_AGE_MS is dropped. Never throws. */
export function parseTimers(raw: string | null | undefined, now: number): Timers {
  if (!raw) return EMPTY;
  let j: unknown;
  try {
    j = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (typeof j !== 'object' || j === null) return EMPTY;
  const o = j as Record<string, unknown>;
  let rest: ActiveRest | null = null;
  let hold: ActiveHold | null = null;
  const r = o.rest as Record<string, unknown> | null | undefined;
  const rt = r?.timer as Record<string, unknown> | undefined;
  if (r && rt && scopeOk(r) && num(rt.startedAt) && num(rt.seconds) && rt.seconds >= 0 && rt.seconds <= 900 && now - rt.startedAt <= MAX_AGE_MS && rt.startedAt <= now + 60_000) {
    rest = { sessionId: r.sessionId as string, idx: r.idx as number, name: r.name as string, timer: { startedAt: rt.startedAt, seconds: rt.seconds }, next: typeof r.next === 'string' ? r.next : null };
  }
  const h = o.hold as Record<string, unknown> | null | undefined;
  const ht = h?.timer as Record<string, unknown> | undefined;
  if (h && ht && scopeOk(h) && typeof ht.running === 'boolean' && num(ht.bankedMs) && ht.bankedMs >= 0 && ht.bankedMs <= MAX_HOLD_SECONDS * 1000) {
    const started = ht.startedAt;
    const okStart = started === null || (num(started) && now - started <= MAX_AGE_MS && started <= now + 60_000);
    if (okStart && (ht.running ? started !== null : true)) {
      hold = {
        sessionId: h.sessionId as string, idx: h.idx as number, name: h.name as string,
        timer: { running: ht.running, bankedMs: ht.bankedMs, startedAt: ht.running ? (started as number) : null },
        countdown: h.countdown === true, target: num(h.target) && h.target >= 5 && h.target <= MAX_HOLD_SECONDS ? h.target : 30,
      };
    }
  }
  return rest || hold ? { rest, hold } : EMPTY;
}

let state: Timers = EMPTY;
let loaded = false;
const subs = new Set<() => void>();

function load(): void {
  if (loaded) return;
  loaded = true;
  try {
    state = parseTimers(typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY), Date.now());
  } catch {
    state = EMPTY;
  }
}

function put(next: Timers): void {
  if (viewingId()) return; // Phase 202: no timers while someone else's data is on screen
  state = next.rest || next.hold ? next : EMPTY;
  try {
    if (state === EMPTY) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode or storage blocked: the timers stay in memory */
  }
  subs.forEach((f) => f());
}

export const getTimers = (): Timers => {
  load();
  return state;
};
/** A new rest replaces the old one; null clears it. */
export const setRest = (rest: ActiveRest | null): void => put({ ...getTimers(), rest });
export const setHold = (hold: ActiveHold | null): void => put({ ...getTimers(), hold });
/** Finishing or deleting a workout ends its timers. With no id, every timer is cleared. */
export function clearTimers(sessionId?: string): void {
  const cur = getTimers();
  put({
    rest: cur.rest && (!sessionId || cur.rest.sessionId === sessionId) ? null : cur.rest,
    hold: cur.hold && (!sessionId || cur.hold.sessionId === sessionId) ? null : cur.hold,
  });
}
export const subscribe = (f: () => void): (() => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
/** Test helper: forget the in-memory copy so the next read goes to storage again (what a reload does). */
export function resetTimersForTest(): void {
  loaded = false;
  state = EMPTY;
  subs.clear();
}

/** The current timers, re-rendered when they change, plus a `now` that ticks while one is active. */
export function useTimers(tickMs = 500): Timers & { now: number } {
  const [, bump] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => subscribe(() => bump((n) => n + 1)), []);
  const t = getTimers();
  const active = t.rest !== null || t.hold !== null;
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), tickMs);
    return () => clearInterval(id);
  }, [active, tickMs]);
  return { ...t, now };
}
