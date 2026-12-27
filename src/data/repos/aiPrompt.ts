// Gathers what the new-plan prompt needs (Phase 188). Read-only. Only exercise, machine, muscle and mark data is read.
import { getMuscles } from '../../dataset/loader';
import { avoidFilter } from '../../shared/avoid';
import type { PromptInput } from '../../shared/aiPlan/prompt';
import { getProfile, latestBodyweight } from './badges';
import { cleanHeightCm } from '../../shared/onboarding';
import { readPref } from './prefs';
import { listCustomExercises } from './exercises';
import { loadLabData } from './lab';
import { loadMarks } from './marks';

export type AiPromptData = Omit<PromptInput, 'settings'> & { machineSlugs: string[] };

export async function loadAiPromptData(): Promise<AiPromptData> {
  const [lab, marks, custom, { muscles }] = await Promise.all([loadLabData(), loadMarks(), listCustomExercises(), getMuscles()]);
  const [sex, kg] = await Promise.all([getProfile().then((x) => x.sex, () => null), latestBodyweight().catch(() => null)]);
  const cm = await readPref('account.heightCm').then(cleanHeightCm, () => 0);
  const names = new Map(custom.map((c) => [c.slug, c.name]));
  const never = new Set(lab.person.hidden);
  for (const c of lab.candidates) {
    const status = lab.machineStatus[c.machine ?? ''];
    if (status === 'maintenance' || status === 'out_of_order' || avoidFilter(lab.map[c.slug] ?? [], marks, lab.tax).excluded) never.add(c.slug);
  }
  const all = lab.candidates.map((c) => ({ slug: c.slug, machine: c.machine ?? '' }));
  return {
    about: { ...(sex === 'm' || sex === 'f' ? { sex } : {}), ...(kg ? { weightKg: Math.round(kg * 10) / 10 } : {}), ...(cm > 0 ? { heightCm: cm } : {}) },
    exercises: all.filter((e) => !names.has(e.slug)),
    own: all.filter((e) => names.has(e.slug)).map((e) => ({ ...e, name: names.get(e.slug)! })),
    never,
    muscleIds: muscles.map((m) => m.id),
    machineSlugs: lab.machines.map((m) => m.slug),
  };
}
