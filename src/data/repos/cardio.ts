// Daily cardio (Phase 168): the plan (pref `cardio:plan`), the finisher on a starting session, rest-day cardio and the list of
// cardio activities. The rules are in shared/cardioPlan.ts. Screens ask here only.

import { newClientId, prefsRepo, sessionsRepo } from '../local';
import { resolveFeature } from '../../app/flags';
import { getExerciseIndex } from '../../dataset/loader';
import { listCustomExercises } from './exercises';
import { loadPhase, readPhasePrefs } from './phase';
import { activeRoutine, readSettings } from './schedule';
import { cardioFor, parseCardioPlan, startCardio, withFinisher, type Cardio, type CardioPlan } from '../../shared/cardioPlan';
import { istDayKey, type DayKey } from '../../shared/dates';
import { phaseOn } from '../../shared/schedule';
import { classOf } from '../../shared/pocket';
import { refId, type ItemRef, type Session } from '../../shared/session';

const PLAN_ID = 'cardio:plan';

export async function readCardioPlan(): Promise<CardioPlan> {
  try {
    return parseCardioPlan((await prefsRepo.get(PLAN_ID))?.value);
  } catch {
    return parseCardioPlan(undefined);
  }
}

export async function writeCardioPlan(plan: CardioPlan): Promise<void> {
  await prefsRepo.put({ client_id: PLAN_ID, value: plan });
}

/**
 * The starting session with today's finisher. `s` has already had its Deload or Cut applied: a Deload adds no cardio, a Cut
 * adds it even while the plan is off (unless switched off in Phase Customise).
 */
export async function withCardio(s: Session, day: DayKey): Promise<Session> {
  if (!resolveFeature('rest_scheduler') || s.phase?.kind === 'deload') return s;
  const [plan, prefs] = await Promise.all([readCardioPlan(), readPhasePrefs()]);
  const c = cardioFor(plan, day, true, s.phase?.kind === 'cut' && prefs.cutCardio);
  return c ? withFinisher(s, plan.ref, c.minutes) : s;
}

export interface CardioChoice {
  ref: ItemRef;
  name: string;
}

/** Every cardio activity: your own first, then the dataset's. */
export async function cardioChoices(): Promise<CardioChoice[]> {
  const [index, custom] = await Promise.all([getExerciseIndex().catch(() => undefined), listCustomExercises().catch(() => [])]);
  const own = custom.filter((c) => c.kind === 'cardio' && c.id).map((c): CardioChoice => ({ ref: { kind: 'custom', id: c.id! }, name: c.name }));
  const lib = (index?.rows ?? []).filter((r) => classOf(r) === 'cardio').map((r): CardioChoice => ({ ref: { kind: 'lib', slug: r.slug }, name: r.name }));
  return [...own, ...lib.sort((a, b) => a.name.localeCompare(b.name))];
}

export async function cardioName(ref: ItemRef): Promise<string> {
  const found = (await cardioChoices()).find((c) => refId(c.ref) === refId(ref));
  return found?.name ?? (ref.kind === 'lib' ? ref.slug : '');
}

/**
 * The optional cardio for a day with no workout planned. Null when none is offered, during a Deload, or once a cardio-only
 * session was finished (or is open) today.
 */
export async function restCardio(isTrainingDay: boolean, nowMs = Date.now()): Promise<(Cardio & { name: string }) | null> {
  if (isTrainingDay || !resolveFeature('rest_scheduler')) return null;
  const day = istDayKey(nowMs);
  const plan = await readCardioPlan();
  const c = cardioFor(plan, day, false, false);
  if (!c) return null;
  const routine = await activeRoutine().catch(() => undefined);
  if (routine) {
    const [data, settings] = await Promise.all([loadPhase(routine), readSettings()]);
    if (phaseOn(data, data, day, settings.weekStart)?.kind === 'deload') return null;
  }
  const rows = (await sessionsRepo.list()) as unknown as Partial<Session>[];
  if (rows.some((s) => s.cardioOnly === true && typeof s.startedAt === 'string' && istDayKey(Date.parse(s.startedAt)) === day)) return null;
  return { ...c, name: await cardioName(plan.ref) };
}

/** Starts the rest-day session with today's minutes. Undefined while the scheduler is switched off or locked. */
export async function beginCardio(name: string, nowMs = Date.now()): Promise<Session | undefined> {
  if (!resolveFeature('rest_scheduler')) return undefined;
  const day = istDayKey(nowMs);
  const plan = await readCardioPlan();
  const c = cardioFor(plan, day, false, false);
  if (!c) return undefined;
  const s = startCardio(newClientId(), nowMs, plan.ref, c.minutes, name);
  await sessionsRepo.put({ ...s, client_id: s.id } as never);
  return s;
}
