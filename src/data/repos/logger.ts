// Set logger data (Phase 38): what the logger needs to know about each exercise in a session, the history it reads
// for "Last time", the overload chip and the smart rest timer, and the stored logger preferences. Read-only except prefs.
// The screen asks here; it never reads the dataset or the store directly.

import { prefsRepo } from '../local';
import { classOf, type ExerciseClass } from '../../shared/pocket';
import { DEFAULT_LOGGER_PREFS, datedResultsFor, restHistory, resultsFor, sanitizePrefs, type LoggerPrefs, type SuggestionLike } from '../../shared/logger';
import { phaseSuggestion } from '../../shared/phaseFill';
import { focusOf, pickReference, type DayReference } from '../../shared/dayRef';
import { DEFAULT_BODY_KG, bodyKgOn, isAssistedRef, suggestAssisted } from '../../shared/loadModel';
import { istDayKey } from '../../shared/dates';
import { loadEntries } from './body';
import { overload, type Intensity, type OverloadMode } from '../../shared/engine/overload';
import type { ExerciseResult } from '../../shared/engine/sessionStats';
import { isTimedSlug } from '../../shared/timed';
import { refId, type ItemRef, type Session } from '../../shared/session';
import { exercisesRepo, listCustomExercises } from './exercises';
import { listSessions } from './sessions';

export interface LoggerInfo {
  cls: ExerciseClass;
  cardio: boolean;
  /** Logged as a time (plank, hold, carry), not reps. */
  timed: boolean;
  repMin: number;
  repMax: number;
  /** Machine weight step, or null (then 2.5 kg). */
  stepKg: number | null;
  /** Machine marked out of order is not tracked yet; always false. */
  outOfOrder: boolean;
  /** Assisted pull-up / chin-up / dip: the logged number is the ASSIST, less is harder (Phase 118). */
  assisted?: boolean;
  /** Two-handed dumbbell lift: the logged weight is ONE dumbbell (per hand). Label only; no numbers change. */
  perHand?: boolean;
}

const FALLBACK: LoggerInfo = { cls: 'isolation', cardio: false, timed: false, repMin: 8, repMax: 12, stepKg: null, outOfOrder: false };

/** Class, rep range and weight step for each distinct exercise. A missing exercise gets the fallback (never throws). */
export async function loadLoggerInfo(refs: readonly ItemRef[]): Promise<Map<string, LoggerInfo>> {
  const custom = await listCustomExercises().catch(() => []);
  const unique = new Map<string, ItemRef>();
  for (const r of refs) unique.set(refId(r), r);
  const out = new Map<string, LoggerInfo>();
  await Promise.all(
    [...unique].map(async ([key, ref]) => {
      try {
        if (ref.kind === 'custom') {
          const c = custom.find((x) => x.id === ref.id);
          if (!c) return void out.set(key, FALLBACK);
          const machine = c.machineSlug ? await exercisesRepo.getMachine(c.machineSlug).catch(() => undefined) : undefined;
          return void out.set(key, {
            cls: c.kind === 'cardio' ? 'cardio' : c.kind === 'bodyweight' ? 'bodyweight' : 'isolation',
            cardio: c.kind === 'cardio',
            timed: false,
            repMin: c.repMin,
            repMax: c.repMax,
            stepKg: machine?.stepKg ?? null,
            outOfOrder: false,
          });
        }
        const full = await exercisesRepo.get(ref.slug);
        if (!full) return void out.set(key, FALLBACK);
        const machine = full.row.machine ? await exercisesRepo.getMachine(full.row.machine).catch(() => undefined) : undefined;
        const cls = classOf(full.row);
        out.set(key, {
          cls,
          cardio: cls === 'cardio',
          timed: cls !== 'cardio' && isTimedSlug(ref.slug),
          repMin: full.detail.repMin ?? FALLBACK.repMin,
          repMax: full.detail.repMax ?? FALLBACK.repMax,
          stepKg: machine?.stepKg ?? null,
          outOfOrder: false,
          ...(isAssistedRef(ref) ? { assisted: true } : {}),
          ...(ref.slug.startsWith('dumbbell-') && !full.row.unilateral && !ref.slug.includes('goblet') ? { perHand: true } : {}),
        });
      } catch {
        out.set(key, FALLBACK);
      }
    }),
  );
  return out;
}

// ---------- prefs ----------

const PREFS_ID = 'logger:prefs';
const OVERLOAD_ID = 'overload:prefs';

export async function getLoggerPrefs(): Promise<LoggerPrefs> {
  try {
    return sanitizePrefs((await prefsRepo.get(PREFS_ID))?.value);
  } catch {
    return { ...DEFAULT_LOGGER_PREFS, plates: [...DEFAULT_LOGGER_PREFS.plates] };
  }
}

export async function putLoggerPrefs(p: LoggerPrefs): Promise<void> {
  await prefsRepo.put({ client_id: PREFS_ID, value: p } as never);
}

/** Overload mode and dial. Settings (Phase 62) will write `overload:prefs`; until then the defaults apply [A-P38.2]. */
export async function getOverloadSettings(): Promise<{ mode: OverloadMode; intensity: Intensity }> {
  try {
    const v = (await prefsRepo.get(OVERLOAD_ID))?.value as { mode?: string; intensity?: string } | undefined;
    const mode: OverloadMode = v?.mode === 'linear' || v?.mode === 'off' ? v.mode : 'double';
    const intensity: Intensity = v?.intensity === 'light' || v?.intensity === 'hard' || v?.intensity === 'beast' ? v.intensity : 'moderate';
    return { mode, intensity };
  } catch {
    return { mode: 'double', intensity: 'moderate' };
  }
}

// ---------- history ----------

export interface ItemHistory {
  results: ExerciseResult[];
  rests: number[];
  suggestion: SuggestionLike | null;
  /** Assisted lifts only: the bodyweight used today and whether any bodyweight was ever logged (Phase 118). */
  assist?: { bodyKg: number; known: boolean };
  /** Phase 121: which day this reference came from (label, info-only line, other days). `results` already follow it. */
  ref: Pick<DayReference, 'kind' | 'source' | 'info' | 'others'>;
}

/** Primary muscles of one exercise (library or custom); [] when unknown. Never throws. */
async function primariesFor(ref: ItemRef, custom: readonly { id: string; muscles?: { id: string; role: string }[] }[]): Promise<string[]> {
  try {
    if (ref.kind === 'custom') return (custom.find((x) => x.id === ref.id)?.muscles ?? []).filter((m) => m.role === 'primary').map((m) => m.id);
    return (await exercisesRepo.get(ref.slug))?.row.primary ?? [];
  } catch {
    return [];
  }
}

/** For each exercise of the session: finished results (oldest first), real rests so far, and the overload suggestion. */
export async function loadHistory(session: Session, infos: ReadonlyMap<string, LoggerInfo>): Promise<Map<string, ItemHistory>> {
  const [all, settings, readings, custom] = await Promise.all([listSessions().catch(() => [] as Session[]), getOverloadSettings(), loadEntries().catch(() => []), listCustomExercises().catch(() => [])]);
  // Phase 121: muscles of every exercise in the open session and in the finished sessions that share an exercise with it (for the muscle-focus tier).
  const mine = new Set(session.items.map((i) => refId(i.ref)));
  const related = all.filter((s) => s.endedAt !== undefined && s.id !== session.id && s.items.some((i) => mine.has(refId(i.ref))));
  const prim = new Map<string, string[]>();
  const refs = new Map<string, ItemRef>();
  for (const s of [session, ...related]) for (const i of s.items) refs.set(refId(i.ref), i.ref);
  await Promise.all([...refs].map(async ([k, r]) => void prim.set(k, await primariesFor(r, custom as never))));
  const primariesOf = (r: ItemRef): string[] => prim.get(refId(r)) ?? [];
  const ctx = { ...(session.routineId ? { routineId: session.routineId } : {}), ...(session.dayId ? { dayId: session.dayId } : {}), ...(session.dayName ? { dayName: session.dayName } : {}), focus: focusOf(session.items, primariesOf) };
  const focusCache = new Map<string, string[]>();
  const focusOfSession = (s: Session): string[] => {
    let f = focusCache.get(s.id);
    if (!f) focusCache.set(s.id, (f = focusOf(s.items.filter((i) => i.sets.length > 0), primariesOf)));
    return f;
  };
  const usable = all.filter((s) => s.phase?.kind !== 'deload');
  const out = new Map<string, ItemHistory>();
  for (const it of session.items) {
    const key = refId(it.ref);
    if (out.has(key)) continue;
    const info = infos.get(key) ?? FALLBACK;
    // Phase 165: a Deload workout is not a reference for anything (pre-fill, "Last", overload, stalls).
    const picked = pickReference(usable, it, ctx, session.id, focusOfSession);
    const results = picked.results;
    const rests = restHistory([...picked.sessions, session], it.ref);
    const opts = { mode: settings.mode, intensity: settings.intensity, repMin: it.plan?.repMin ?? info.repMin, repMax: it.plan?.repMax ?? info.repMax, stepKg: info.stepKg, outOfOrder: info.outOfOrder };
    const assisted = info.assisted === true;
    const assist = assisted ? { bodyKg: bodyKgOn(readings, istDayKey(Date.now())) ?? DEFAULT_BODY_KG, known: bodyKgOn(readings, istDayKey(Date.now())) != null } : undefined;
    let suggestion: SuggestionLike | null = info.cardio ? null : assisted ? suggestAssisted(picked.dated, opts, readings) : overload(results, opts);
    if (!info.cardio) {
      // Phase 165: sessions under a Cut (or ramping back) never count as a stall.
      const clean = picked.sessions.map((s) => ({ ...s, items: s.items.filter((i) => !s.phase && !i.planFull) }));
      suggestion = phaseSuggestion({
        phase: session.phase,
        normal: suggestion,
        withoutPhase: () => (assisted ? suggestAssisted(datedResultsFor(clean, it.ref), opts, readings) : overload(resultsFor(clean, it.ref), opts)),
        results: results.length > 0 ? results : picked.info ? [{ sets: picked.info.reps.map((reps) => ({ weightKg: picked.info!.weightKg, reps, tag: 'normal' as const })) }] : [],
        stepKg: info.stepKg,
        timed: info.timed,
        ...(assist ? { assistBodyKg: assist.bodyKg } : {}),
      });
    }
    out.set(key, { results, rests, suggestion: suggestion && suggestion.note !== 'off' && suggestion.note !== 'no_history' && suggestion.note !== 'out_of_order' ? suggestion : null, ...(assist ? { assist } : {}), ref: { kind: picked.kind, source: picked.source, info: picked.info, others: picked.others } });
  }
  return out;
}
