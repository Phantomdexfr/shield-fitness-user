// Deload and Cut (Phase 164). Your own routine keeps its run in `scheduleMeta`; a followed gym program is read-only, so its run
// is a device pref `phase:<routineId>`. Choices are the pref `phase:prefs`. Screens ask here only.

import { prefsRepo } from '../local';
import { getRoutine, putRoutine } from './routines';
import { readSettings } from './schedule';
import { resolveFeature } from '../../app/flags';
import { exercisesRepo, listCustomExercises } from './exercises';
import type { DayKey } from '../../shared/dates';
import { DEFAULT_PHASE_PREFS, parseMeta, parsePhasePrefs, parsePhaseState, phaseOn, rampPct, type PhasePrefs, type PhaseState } from '../../shared/schedule';
import { refId, type ItemRef, type Session } from '../../shared/session';
import { trimSets, type TrimKind, type TrimMarks } from '../../shared/trim';
import { classOf } from '../../shared/pocket';
import type { Routine } from '../../shared/routine';

export type PhaseData = PhaseState & { deloadWeeks: string[] };

const PREFS_ID = 'phase:prefs';
const STATE_ID = (routineId: string) => `phase:${routineId}`;

export async function readPhasePrefs(): Promise<PhasePrefs> {
  try {
    return parsePhasePrefs((await prefsRepo.get(PREFS_ID))?.value);
  } catch {
    return DEFAULT_PHASE_PREFS;
  }
}

export async function writePhasePrefs(p: PhasePrefs): Promise<void> {
  await prefsRepo.put({ client_id: PREFS_ID, value: p });
}

export async function loadPhase(r: Routine): Promise<PhaseData> {
  const meta = parseMeta(r.scheduleMeta);
  if (!r.followed) return meta;
  return { deloadWeeks: meta.deloadWeeks, ...parsePhaseState((await prefsRepo.get(STATE_ID(r.id)))?.value) };
}

/** Writes onto a fresh read of the routine, so nothing saved since the screen loaded is lost. */
export async function savePhase(routineId: string, data: PhaseData): Promise<void> {
  const r = await getRoutine(routineId);
  if (!r) return;
  const { phase, phaseLog, deloadWeeks } = data;
  const { phase: _p, phaseLog: _l, ...meta } = parseMeta(r.scheduleMeta);
  const state: PhaseState = { ...(phase ? { phase } : {}), ...(phaseLog ? { phaseLog } : {}) };
  if (r.followed) {
    await prefsRepo.put({ client_id: STATE_ID(r.id), value: state });
    if (deloadWeeks.join() !== meta.deloadWeeks.join()) await putRoutine({ ...r, scheduleMeta: { ...meta, deloadWeeks } });
    return;
  }
  await putRoutine({ ...r, scheduleMeta: { ...meta, deloadWeeks, ...state } });
}

const MARKS_ID = 'trim:marks';

/** "Exercises you marked": exercise key -> never trim / trim first (Phase 165). */
export async function readTrimMarks(): Promise<TrimMarks> {
  try {
    const raw = (await prefsRepo.get(MARKS_ID))?.value;
    const entries = raw && typeof raw === 'object' ? Object.entries(raw as Record<string, unknown>) : [];
    return Object.fromEntries(entries.filter((e): e is [string, 'never' | 'first'] => e[1] === 'never' || e[1] === 'first'));
  } catch {
    return {};
  }
}

export async function writeTrimMarks(marks: TrimMarks): Promise<void> {
  await prefsRepo.put({ client_id: MARKS_ID, value: marks });
}

/** Compound or cardio, for each exercise of the session. Unknown ones are neither. */
export async function kindsOf(refs: readonly ItemRef[]): Promise<(ref: ItemRef) => TrimKind> {
  const custom = await listCustomExercises().catch(() => []);
  const out = new Map<string, TrimKind>();
  await Promise.all(
    refs.map(async (ref) => {
      if (ref.kind === 'custom') return void out.set(refId(ref), { compound: false, cardio: custom.find((c) => c.id === ref.id)?.kind === 'cardio' });
      const row = (await exercisesRepo.get(ref.slug).catch(() => undefined))?.row;
      if (row) out.set(refId(ref), { compound: row.category === 'compound', cardio: classOf(row) === 'cardio' });
    }),
  );
  return (ref) => out.get(refId(ref)) ?? { compound: false, cardio: false };
}

/**
 * The session as it should start on `day`: tagged with the routine's Deload or Cut and with its sets cut (or ramping back
 * after a Cut). Unchanged while the scheduler is switched off or locked. The routine is only read.
 */
export async function applyPhase(s: Session, day: DayKey): Promise<Session> {
  if (!s.routineId || !resolveFeature('rest_scheduler')) return s;
  const r = await getRoutine(s.routineId);
  if (!r) return s;
  const [data, settings, prefs] = await Promise.all([loadPhase(r), readSettings(), readPhasePrefs()]);
  const now = phaseOn(data, data, day, settings.weekStart);
  const ramp = now ? null : rampPct(data, data, day, settings.weekStart, prefs);
  if (!now && ramp === null) return s;
  const deload = now?.kind === 'deload';
  const tagged: Session = now ? { ...s, phase: { ...now, loadPct: deload ? settings.loadPct : prefs.cutLoadPct } } : s;
  const pct = ramp ?? (deload ? settings.setsPct : prefs.cutSetsPct);
  try {
    const [kindOf, marks] = await Promise.all([kindsOf(s.items.map((i) => i.ref)), readTrimMarks()]);
    // While ramping back, "trim first" no longer pushes an exercise down.
    const used = ramp === null ? marks : Object.fromEntries(Object.entries(marks).filter(([, m]) => m === 'never'));
    return trimSets(tagged, kindOf, { pct, minSets: prefs.minSets, keepMain: prefs.keepMain, marks: used });
  } catch {
    return tagged;
  }
}
