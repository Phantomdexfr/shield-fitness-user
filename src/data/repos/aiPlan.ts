// AI plan settings (Phase 186, MILESTONE_19_PLAN 8.7): store `kv`, this device only (not in the backup file, never synced).
import { getDb } from '../local';
import { parseAiMachines, type AiMachines } from '../../shared/aiPlan/machines';
import type { DayMap } from '../../shared/aiPlan/diff';
import type { Routine } from '../../shared/routine';

const MACHINES = 'aiPlan.machines';

export async function readAiMachines(): Promise<AiMachines> {
  return parseAiMachines((await (await getDb()).get('kv', MACHINES))?.value);
}

export async function saveAiMachines(value: AiMachines): Promise<void> {
  await (await getDb()).put('kv', { key: MACHINES, value });
}

// Per routine (Phase 192): which day each tag stood for at Copy, and the one level of undo.
export interface AiCopy {
  at: string;
  days: DayMap;
}
export interface AiUndo {
  at: string;
  before: Routine;
  after: Routine;
}

const copyKey = (id: string) => `aiPlan.copy.${id}`;
const undoKey = (id: string) => `aiPlan.undo.${id}`;

export async function readAiCopy(id: string): Promise<AiCopy | null> {
  return ((await (await getDb()).get('kv', copyKey(id)))?.value as AiCopy | undefined) ?? null;
}

export async function saveAiCopy(id: string, days: DayMap): Promise<void> {
  await (await getDb()).put('kv', { key: copyKey(id), value: { at: new Date().toISOString(), days } satisfies AiCopy });
}

export async function readAiUndo(id: string): Promise<AiUndo | null> {
  return ((await (await getDb()).get('kv', undoKey(id)))?.value as AiUndo | undefined) ?? null;
}

export async function saveAiUndo(before: Routine, after: Routine): Promise<void> {
  await (await getDb()).put('kv', { key: undoKey(before.id), value: { at: new Date().toISOString(), before, after } satisfies AiUndo });
}

export async function clearAiUndo(id: string): Promise<void> {
  await (await getDb()).delete('kv', undoKey(id));
}

/** A deleted routine takes both rows with it. */
export async function clearAiRoutine(id: string): Promise<void> {
  await (await getDb()).delete('kv', copyKey(id));
  await clearAiUndo(id);
}
