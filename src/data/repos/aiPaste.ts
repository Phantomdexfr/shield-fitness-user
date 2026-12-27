// What reading a pasted plan needs, and saving it as a new routine (Phase 190). Pure rules live in `src/shared/aiPlan/*`.

import { newClientId } from '../local';
import { getExerciseIndex, getMuscleMap, getSearchIndex } from '../../dataset/loader';
import { buildFuzzyIndex, parseRawIndex } from '../../dataset/fuzzy';
import { tokenize } from '../../dataset/search';
import type { ParseContext, ParsedPlan } from '../../shared/aiPlan/parse';
import { planEnvelope, type Choices } from '../../shared/aiPlan/toRoutine';
import type { PlanEnvelope } from '../../shared/planShare/envelope';
import { loadAiPromptData } from './aiPrompt';
import { readAiMachines } from './aiPlan';
import { listCustom } from './customExercises';
import { CONTRACT_MAJOR, prepareImport, savePlan } from './planShare';

export interface PasteData {
  ctx: ParseContext;
  /** Exercise slug -> name. */
  names: Map<string, string>;
  /** Exercise slug -> [muscle id, role]. */
  muscles: Map<string, (readonly [string, string])[]>;
  /** Own exercise slug -> stored id. */
  ownIds: Map<string, string>;
}

export async function loadPasteData(): Promise<PasteData> {
  const [data, settings, { rows }, map, custom, raw] = await Promise.all([
    loadAiPromptData(),
    readAiMachines(),
    getExerciseIndex(),
    getMuscleMap(),
    listCustom(),
    getSearchIndex(),
  ]);
  const names = new Map<string, string>(rows.map((r) => [r.slug, r.name]));
  const muscles = new Map<string, (readonly [string, string])[]>(Object.entries(map).map(([slug, m]) => [slug, m.map((x) => [x[0], x[1]] as const)]));
  const ownIds = new Map<string, string>();
  for (const c of custom) {
    names.set(c.slug, c.name);
    muscles.set(c.slug, c.muscles.map((m) => [m.id, m.role] as const));
    ownIds.set(c.slug, c.client_id);
  }
  const named = (e: { slug: string; machine: string }) => ({ slug: e.slug, machine: e.machine, name: names.get(e.slug) ?? e.slug });
  const own = (data.own ?? []).map(named);
  const parsed = parseRawIndex(raw);
  const index = parsed
    ? buildFuzzyIndex(parsed, own.map((e) => ({ type: 'e' as const, slug: e.slug, name: tokenize(e.name), alias: [], machine: [], muscle: [], setup: [], category: [] })))
    : undefined;
  return {
    ctx: { library: data.exercises.map(named), own, muscleIds: data.muscleIds, machineSlugs: data.machineSlugs, settings, never: data.never, index },
    names,
    muscles,
    ownIds,
  };
}

/** The checked plan and picks as a plan envelope. */
export function envelopeOf(data: PasteData, plan: ParsedPlan, choices: Choices, contractMajor: number): PlanEnvelope {
  return planEnvelope({
    plan,
    choices,
    primaryOf: (slug) => (data.muscles.get(slug) ?? []).filter(([, role]) => role === 'p' || role === 'primary').map(([id]) => id),
    ownId: (slug) => data.ownIds.get(slug) ?? slug,
    createdAt: new Date().toISOString(),
    contractMajor,
  });
}

/** Saves a new, inactive routine with its new custom exercises. Returns the routine id. */
export async function addAiPlan(data: PasteData, plan: ParsedPlan, choices: Choices): Promise<string> {
  return savePlan(await prepareImport(envelopeOf(data, plan, choices, CONTRACT_MAJOR), newClientId), false);
}
