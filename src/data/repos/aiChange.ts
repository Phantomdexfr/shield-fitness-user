// Change a routine with a chatbot (Phase 192): the routine as plan code, Apply and Undo. Pure rules live in
// `src/shared/aiPlan/diff.ts`. Followed gym programs are never edited.

import { newClientId, customExercisesRepo } from '../local';
import { applyChange, canUndo, routineCode, routineSlugs, undone, type Catalog, type Change, type DayMap } from '../../shared/aiPlan/diff';
import type { ParsedPlan } from '../../shared/aiPlan/parse';
import { planEnvelope, type Choices } from '../../shared/aiPlan/toRoutine';
import type { PlanEnvelope } from '../../shared/planShare/envelope';
import type { Routine } from '../../shared/routine';
import { clearAiUndo, readAiCopy, readAiUndo, saveAiUndo } from './aiPlan';
import { loadAiPromptData, type AiPromptData } from './aiPrompt';
import { envelopeOf, type PasteData } from './aiPaste';
import { listCustom } from './customExercises';
import { CONTRACT_MAJOR, prepareImport } from './planShare';
import { getRoutine, listRoutines, putRoutine } from './routines';

async function loadCatalog(data: AiPromptData): Promise<Catalog> {
  const custom = await listCustom();
  return {
    library: new Set(data.exercises.map((e) => e.slug)),
    own: new Map(custom.map((c) => [c.client_id, c])),
    muscleIds: data.muscleIds,
  };
}

/** For the Change with AI screen. Null when there is no such routine, or it is a gym program. */
export async function loadRoutineCode(id: string, data?: AiPromptData): Promise<{ code: string; days: DayMap } | null> {
  const [routine, prompt] = await Promise.all([getRoutine(id), data ?? loadAiPromptData()]);
  if (!routine || routine.followed) return null;
  return routineCode(routine, await loadCatalog(prompt));
}

export interface ChangeData {
  routine: Routine;
  catalog: Catalog;
  dayMap: DayMap | null;
  takenNames: string[];
  /** Exercise slugs already in the routine. */
  inRoutine: Set<string>;
}

export async function loadChangeData(id: string): Promise<ChangeData | null> {
  const [routine, data, copy, all] = await Promise.all([getRoutine(id), loadAiPromptData(), readAiCopy(id), listRoutines()]);
  if (!routine || routine.followed) return null;
  const catalog = await loadCatalog(data);
  return { routine, catalog, dayMap: copy?.days ?? null, takenNames: all.filter((r) => r.id !== id).map((r) => r.name), inRoutine: routineSlugs(routine, catalog) };
}

const changeFrom = (data: ChangeData, envelope: PlanEnvelope, plan: ParsedPlan, makeId: () => string): Change =>
  applyChange({
    before: data.routine,
    plan: { name: plan.name, weekdays: plan.weekdays, days: envelope.routine.days.map((d, i) => ({ ...d, tag: plan.days[i]!.tag })) },
    dayMap: data.dayMap,
    catalog: data.catalog,
    takenNames: data.takenNames,
    makeId,
  });

/** What Apply would do; nothing is written. */
export function previewChange(data: ChangeData, paste: PasteData, plan: ParsedPlan, choices: Choices): Change {
  let n = 0;
  return changeFrom(data, envelopeOf(paste, plan, choices, CONTRACT_MAJOR), plan, () => `new-${(n += 1)}`);
}

/** Saves the new custom exercises, keeps the old version for Undo, then writes the routine. */
export async function applyAiChange(data: ChangeData, paste: PasteData, plan: ParsedPlan, choices: Choices): Promise<void> {
  const envelope = envelopeOf(paste, plan, choices, CONTRACT_MAJOR);
  const added = (await prepareImport(envelope, newClientId)).customs;
  const newId = new Map(envelope.customExercises.map((c, i) => [c.slug, added[i]!.id]));
  const days = envelope.routine.days.map((d) => ({
    ...d,
    items: d.items.map((it) => (it.ref.kind === 'custom' && newId.has(it.ref.id) ? { ...it, ref: { kind: 'custom' as const, id: newId.get(it.ref.id)! } } : it)),
  }));
  // the routine may have been edited since the preview was drawn
  const before = await getRoutine(data.routine.id);
  if (!before || before.followed) throw new Error('routine_gone');
  const { routine } = changeFrom({ ...data, routine: before }, { ...envelope, routine: { ...envelope.routine, days } }, plan, newClientId);
  for (const c of added) await customExercisesRepo.put({ ...(c as unknown as Record<string, unknown>), client_id: c.id } as never);
  await saveAiUndo(before, routine);
  await putRoutine(routine);
}

export async function undoOffered(r: Routine): Promise<boolean> {
  const row = await readAiUndo(r.id);
  return !!row && !r.followed && canUndo(r, row.after);
}

/** One level. Custom exercises added by the change stay. */
export async function undoAiChange(id: string): Promise<void> {
  const [current, row] = await Promise.all([getRoutine(id), readAiUndo(id)]);
  if (!current || !row || !canUndo(current, row.after)) return;
  await putRoutine(undone(current, row.before));
  await clearAiUndo(id);
}
