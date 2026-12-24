// Daily cardio (Phase 168, MILESTONE_17_PLAN 3.6 and 9.5). Pure: no DOM, no storage, no clock. One plan for the whole app.
// The routine is never touched: cardio is added to the session being started, or started by itself on a rest day.

import { daysBetween, weekdayOfKey, type DayKey } from './dates';
import type { ItemRef, Session, SessionItem } from './session';

export interface CardioPlan {
  on: boolean;
  minutes: number;
  ref: ItemRef;
  finisher: boolean;
  restDays: boolean;
  /** 0 = Monday; empty = every day. Applies to the finisher and to rest days. */
  weekdays: number[];
  /** Cardio on these weekdays too, whatever `weekdays`, `finisher` and `restDays` say. */
  extraDays: number[];
  /** Counted inside the time budget. */
  inBudget: boolean;
  ramp: { on: boolean; stepMin: number; capMin: number; fromDay?: DayKey };
}

export const CARDIO_MIN = 5;
export const CARDIO_MAX = 120;
export const STEP_MAX = 30;

export const DEFAULT_CARDIO_PLAN: CardioPlan = {
  on: false, minutes: 20, ref: { kind: 'lib', slug: 'treadmill-walk-run' }, finisher: true, restDays: false,
  weekdays: [], extraDays: [], inBudget: true, ramp: { on: false, stepMin: 5, capMin: 30 },
};

const whole = (v: unknown, lo: number, hi: number, dflt: number): number => (Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? (v as number) : dflt);
const days = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : []);
const bool = (v: unknown, dflt: boolean): boolean => (typeof v === 'boolean' ? v : dflt);

/** Reads whatever was stored (pref `cardio:plan`); anything wrong falls back to the default for that field. */
export function parseCardioPlan(raw: unknown): CardioPlan {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_CARDIO_PLAN;
  const ref = r.ref as { kind?: unknown; slug?: unknown; id?: unknown } | undefined;
  const ramp = (r.ramp && typeof r.ramp === 'object' ? r.ramp : {}) as Record<string, unknown>;
  const fromDay = typeof ramp.fromDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ramp.fromDay) ? ramp.fromDay : undefined;
  return {
    on: bool(r.on, d.on),
    minutes: whole(r.minutes, CARDIO_MIN, CARDIO_MAX, d.minutes),
    ref: ref?.kind === 'lib' && typeof ref.slug === 'string' ? { kind: 'lib', slug: ref.slug } : ref?.kind === 'custom' && typeof ref.id === 'string' ? { kind: 'custom', id: ref.id } : d.ref,
    finisher: bool(r.finisher, d.finisher),
    restDays: bool(r.restDays, d.restDays),
    weekdays: days(r.weekdays),
    extraDays: days(r.extraDays),
    inBudget: bool(r.inBudget, d.inBudget),
    ramp: { on: bool(ramp.on, false), stepMin: whole(ramp.stepMin, 1, STEP_MAX, d.ramp.stepMin), capMin: whole(ramp.capMin, CARDIO_MIN, CARDIO_MAX, d.ramp.capMin), ...(fromDay ? { fromDay } : {}) },
  };
}

/** The minutes on `day`: plus one step for each whole week since the ramp began, never above the cap. */
export function cardioMinutes(plan: CardioPlan, day: DayKey): number {
  const { on, stepMin, capMin, fromDay } = plan.ramp;
  if (!on || !fromDay) return plan.minutes;
  return Math.min(capMin, plan.minutes + stepMin * Math.max(0, Math.floor(daysBetween(fromDay, day) / 7)));
}

export interface Cardio {
  minutes: number;
  kind: 'finisher' | 'rest' | 'extra';
}

/** What cardio `day` gets. A Cut (`cutOn`) adds a finisher even while the plan is off; a plan that is on keeps its own days. */
export function cardioFor(plan: CardioPlan, day: DayKey, isTrainingDay: boolean, cutOn: boolean): Cardio | null {
  const minutes = cardioMinutes(plan, day);
  if (!plan.on) return cutOn && isTrainingDay ? { minutes, kind: 'finisher' } : null;
  const wd = weekdayOfKey(day);
  const picked = plan.weekdays.length === 0 || plan.weekdays.includes(wd);
  const extra = plan.extraDays.includes(wd);
  if (isTrainingDay) return extra || (plan.finisher && picked) ? { minutes, kind: 'finisher' } : null;
  if (extra) return { minutes, kind: 'extra' };
  return plan.restDays && picked ? { minutes, kind: 'rest' } : null;
}

const cardioItem = (ref: ItemRef, minutes: number, order: number): SessionItem => ({ ref, status: 'todo', sets: [], order, cardioMin: minutes });

/** The session with the finisher as its last exercise. */
export const withFinisher = (s: Session, ref: ItemRef, minutes: number): Session => ({ ...s, items: [...s.items, cardioItem(ref, minutes, s.items.length)] });

/** A rest-day session: cardio and nothing else. It does not count for the weekly target, streak or plan. */
export function startCardio(id: string, nowMs: number, ref: ItemRef, minutes: number, name: string): Session {
  return { id, clientId: id, startedAt: new Date(nowMs).toISOString(), dayName: name, cardioOnly: true, items: [cardioItem(ref, minutes, 0)] };
}
