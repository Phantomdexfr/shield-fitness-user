// Time budget and preview data (Phase 167): everything the preview needs for one drafted day, plus its local choices
// `trim:prefs` and `trim:minutes`. The rules are in shared/trim.ts. Screens ask here only.

import { prefsRepo } from '../local';
import { kindsOf, readPhasePrefs, readTrimMarks } from './phase';
import { listSessions, type DayDraft } from './sessions';
import { getRoutine } from './routines';
import { readCardioPlan } from './cardio';
import { exercisesRepo, listCustomExercises } from './exercises';
import { loadExInfo } from './routineEdit';
import { loadMarks } from './marks';
import { loadEntries } from './body';
import { getLoggerPrefs } from './logger';
import { getMuscles } from '../../dataset/loader';
import { buildTaxonomy } from '../../shared/muscles';
import { markOf } from '../../shared/avoid';
import { refId, type ItemRef } from '../../shared/session';
import { cardioSeconds, learnPace, parseTrimPrefs, trimSignals, type FitSource, type TrimPrefs } from '../../shared/trim';

const PREFS_ID = 'trim:prefs';
const MINUTES_ID = 'trim:minutes';

export async function writeTrimPrefs(p: TrimPrefs): Promise<void> {
  await prefsRepo.put({ client_id: PREFS_ID, value: p });
}

/** The last minutes picked; null = all. */
export async function writeFitMinutes(minutes: number | null): Promise<void> {
  await prefsRepo.put({ client_id: MINUTES_ID, value: minutes });
}

async function musclesFor(refs: readonly ItemRef[]) {
  const custom = await listCustomExercises().catch(() => []);
  const out = new Map<string, { primary: string[]; secondary: string[] }>();
  await Promise.all(
    [...new Map(refs.map((r) => [refId(r), r])).values()].map(async (ref) => {
      if (ref.kind === 'custom') {
        const m = custom.find((c) => c.id === ref.id)?.muscles ?? [];
        return void out.set(refId(ref), { primary: m.filter((x) => x.role === 'primary').map((x) => x.id), secondary: m.filter((x) => x.role === 'secondary').map((x) => x.id) });
      }
      const rows = (await exercisesRepo.get(ref.slug).catch(() => undefined))?.muscles ?? [];
      out.set(refId(ref), { primary: rows.filter((r) => r[1] === 'p').map((r) => r[0]), secondary: rows.filter((r) => r[1] === 's').map((r) => r[0]) });
    }),
  );
  return (ref: ItemRef) => out.get(refId(ref)) ?? { primary: [], secondary: [] };
}

export interface FitData {
  draft: DayDraft;
  source: FitSource;
  names: ReadonlyMap<string, string>;
  minutes: number | null;
  advanced: boolean;
}

export async function loadFit(draft: DayDraft, nowMs = Date.now()): Promise<FitData> {
  const refs = draft.session.items.map((i) => i.ref);
  const [sessions, routine, marks, muscleMarks, { muscles }, readings, phasePrefs, rawPrefs, rawMinutes, logger, info] = await Promise.all([
    listSessions(),
    draft.session.routineId ? getRoutine(draft.session.routineId) : undefined,
    readTrimMarks(),
    loadMarks(),
    getMuscles(),
    loadEntries().catch(() => []),
    readPhasePrefs(),
    prefsRepo.get(PREFS_ID),
    prefsRepo.get(MINUTES_ID),
    getLoggerPrefs(),
    loadExInfo(refs),
  ]);
  const cardio = await readCardioPlan();
  const everyRef = [...refs, ...sessions.flatMap((s) => s.items.map((i) => i.ref)), ...(routine?.days.flatMap((d) => d.items.map((i) => i.ref)) ?? [])];
  const [kindOf, musclesOf] = await Promise.all([kindsOf(refs), musclesFor(everyRef)]);
  const prefs = parseTrimPrefs(rawPrefs?.value);
  const tax = buildTaxonomy(muscles);
  const signals = trimSignals({ refs, sessions, ...(routine ? { routine } : {}), nowMs, musclesOf, markOf: (m) => markOf(muscleMarks, m, tax), readings });
  const minutes = rawMinutes?.value;
  return {
    draft,
    source: { session: draft.session, cardioOnTop: !cardio.inBudget, kindOf, pace: learnPace(sessions), cardioSec: cardioSeconds(sessions), ctx: { signals, marks, prefs, minSets: phasePrefs.minSets } },
    names: new Map(refs.map((r) => [refId(r), info.get(refId(r))?.name ?? refId(r)])),
    minutes: typeof minutes === 'number' && minutes > 0 ? minutes : null,
    advanced: logger.mode === 'advanced',
  };
}
