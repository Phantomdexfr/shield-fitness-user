// Gym photo code (Phase 194, MILESTONE_19_PLAN 8.6). Pure. The chatbot looks at photos and answers `SFGYM1|slug,slug`; the
// result only sets the machine switches on screen until the person saves.

import { setAllMachines, setMachine, type AiMachines } from './machines';

export const GYM_SCHEMA = 'SFGYM1';
const MAX_PASTE = 60_000;

export function buildPhotoPrompt(machineSlugs: readonly string[]): string {
  return `I will send photos of my gym. Match what you can see to the machines in this list. Do not guess a machine you cannot see.
Then reply with one code block holding one line: ${GYM_SCHEMA}|slug,slug,slug
MACHINES
${[...machineSlugs].sort().join(', ')}`;
}

export type GymRead = { ok: true; on: string[]; unknown: string[] } | { ok: false };

/** The last `SFGYM1|` line that names something, forgiven like the plan code (8.1). Not ok = no listed machine in it. */
export function readGymCode(text: string, machineSlugs: readonly string[]): GymRead {
  if (text.length > MAX_PASTE) return { ok: false };
  const known = new Set(machineSlugs);
  let slugs: string[] | null = null;
  for (const raw of text.replace(/\u00a0/g, ' ').replace(/\\_/g, '_').split(/\r\n|\r|\n/)) {
    // fences, bold and quotes around the line are dropped; the prompt's own example line is not an answer
    const hit = /^[\s`*"'\u2018\u201c]*SFGYM1\s*\|(.*)$/i.exec(raw);
    if (!hit) continue;
    const found = hit[1]!.split(/[,|]/).map((s) => s.replace(/[`*"'\u2018\u2019\u201c\u201d]/g, '').trim().toLowerCase()).filter(Boolean);
    if (found.length && !found.every((s) => s === 'slug')) slugs = found;
  }
  const all = [...new Set(slugs ?? [])];
  const on = all.filter((s) => known.has(s));
  return on.length ? { ok: true, on, unknown: all.filter((s) => !known.has(s)) } : { ok: false };
}

/** Listed = on, the rest off. Mode and typed machines stay. */
export function applyGym(settings: AiMachines, machineSlugs: readonly string[], on: readonly string[]): AiMachines {
  return on.reduce((s, slug) => setMachine(s, slug, true), setAllMachines(settings, machineSlugs, false));
}
