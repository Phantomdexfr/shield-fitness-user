// Machine switches and modes for the AI prompt (Phase 186, MILESTONE_19_PLAN 3.3). Pure. These settings belong to the AI feature
// only: Library, suggestions, swaps, sessions and the equipment preset never read them.

export const AI_MODES = ['mine_bw', 'mine', 'hybrid', 'anything'] as const;
export type AiMode = (typeof AI_MODES)[number];
export const MAX_TYPED = 40;

export interface AiMachines {
  /** Switched-off machine slugs (an off list, so a new machine starts on). */
  off: string[];
  mode: AiMode;
  /** Machines the app does not list, typed by name. */
  typed: string[];
}

export const DEFAULT_AI_MACHINES: AiMachines = { off: [], mode: 'mine_bw', typed: [] };

const strings = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && s !== ''))] : []);
const key = (s: string): string => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** A stored value -> settings; anything unreadable falls back to the default for that field. */
export function parseAiMachines(raw: unknown): AiMachines {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mode = AI_MODES.find((m) => m === r.mode) ?? DEFAULT_AI_MACHINES.mode;
  return { off: strings(r.off), mode, typed: strings(r.typed) };
}

export const setMachine = (s: AiMachines, slug: string, on: boolean): AiMachines => ({
  ...s,
  off: on ? s.off.filter((x) => x !== slug) : s.off.includes(slug) ? s.off : [...s.off, slug],
});

export const setAllMachines = (s: AiMachines, slugs: readonly string[], on: boolean): AiMachines => ({ ...s, off: on ? [] : [...slugs] });

/** Adds a typed machine. An empty, too long or already known name (typed or listed) changes nothing. */
export function addTyped(s: AiMachines, name: string, listed: readonly string[] = []): AiMachines {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (clean === '' || clean.length > MAX_TYPED || [...s.typed, ...listed].some((n) => key(n) === key(clean))) return s;
  return { ...s, typed: [...s.typed, clean] };
}

export const removeTyped = (s: AiMachines, name: string): AiMachines => ({ ...s, typed: s.typed.filter((n) => n !== name) });

export interface AiExercise {
  slug: string;
  /** Machine slug, or '' for none (bodyweight, cardio). */
  machine: string;
}

export interface AiSelection {
  /** Exercise slugs that go into the prompt. */
  send: string[];
  /** True when the preview flags an outside exercise (Hybrid, Anything) instead of rejecting it. */
  outsideAllowed: boolean;
}

/** `never` = gym-hidden, in maintenance or marked "avoid": not sent in any mode. */
export function selectExercises(exercises: readonly AiExercise[], s: AiMachines, never: ReadonlySet<string> = new Set()): AiSelection {
  const off = new Set(s.off);
  const fits = (machine: string): boolean => {
    if (s.mode === 'anything') return true;
    if (machine === '') return s.mode !== 'mine';
    return !off.has(machine);
  };
  return {
    send: exercises.filter((e) => !never.has(e.slug) && fits(e.machine)).map((e) => e.slug),
    outsideAllowed: s.mode === 'hybrid' || s.mode === 'anything',
  };
}
