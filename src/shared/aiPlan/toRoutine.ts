// A checked plan plus the person's picks -> the plan envelope that `importPlan` turns into a new routine (Phase 190,
// MILESTONE_19_PLAN 8.7). Pure.

import { ENVELOPE_SCHEMA, type EnvelopeCustom, type PlanEnvelope } from '../planShare/envelope';
import type { RoutineItem } from '../routine';
import type { ParsedPlan, PlanCustom, PlanLine, PlanTarget } from './parse';

/** What the person did with an unsettled line: dropped it, or picked another exercise. */
export type Choice = { drop: true } | { slug: string };
/** By line number. */
export type Choices = Readonly<Record<number, Choice>>;

/** The exercise a line ends up as, or null when it is dropped or still unsettled. */
export function lineTarget(line: PlanLine, choices: Choices): PlanTarget | null {
  const c = choices[line.line];
  if (c) return 'drop' in c ? null : { kind: c.slug.startsWith('my-') ? 'own' : 'lib', slug: c.slug };
  return line.problem ? null : line.target;
}

/** Every unsettled line has a choice and at least one exercise is left. */
export function canAdd(plan: ParsedPlan, choices: Choices): boolean {
  const lines = plan.days.flatMap((d) => d.lines);
  return lines.every((l) => !l.problem || choices[l.line]) && lines.some((l) => lineTarget(l, choices));
}

/** Figure brightness by role (plan 3.4: main high, helper medium, steadying low). Mobility rows are not counted. */
const LEVEL: Record<string, 1 | 3 | 5> = { p: 5, primary: 5, s: 3, secondary: 3, t: 1, stabiliser: 1 };

/** The whole week on the figure (Phase 191): each muscle at its highest role among the lines that will be added. */
export function planMuscles(plan: ParsedPlan, choices: Choices, musclesOf: (slug: string) => readonly (readonly [string, string])[]): Record<string, 1 | 3 | 5> {
  const out: Record<string, 1 | 3 | 5> = {};
  for (const line of plan.days.flatMap((d) => d.lines)) {
    const target = lineTarget(line, choices);
    if (!target) continue;
    const rows: readonly (readonly [string, string])[] =
      target.kind === 'custom' ? (plan.customs.find((c) => c.id === target.id)?.muscles ?? []).map((m) => [m.id, m.role] as const) : musclesOf(target.slug);
    for (const [id, role] of rows) {
      const level = LEVEL[role];
      if (level && level > (out[id] ?? 0)) out[id] = level;
    }
  }
  return out;
}

export interface EnvelopeInput {
  plan: ParsedPlan;
  choices: Choices;
  /** Main muscles of a library or own exercise. */
  primaryOf: (slug: string) => readonly string[];
  /** Stored id of an own exercise. */
  ownId: (slug: string) => string;
  createdAt: string;
  contractMajor: number;
}

export function planEnvelope({ plan, choices, primaryOf, ownId, createdAt, contractMajor }: EnvelopeInput): PlanEnvelope {
  const used = new Set<string>();
  const days = plan.days.map((day) => {
    const muscles = new Set<string>();
    const items: RoutineItem[] = [];
    for (const line of day.lines) {
      const target = lineTarget(line, choices);
      if (!target) continue;
      let ref: RoutineItem['ref'];
      if (target.kind === 'custom') {
        used.add(target.id);
        ref = { kind: 'custom', id: target.id };
        for (const m of plan.customs.find((c) => c.id === target.id)?.muscles ?? []) if (m.role === 'primary') muscles.add(m.id);
      } else {
        // an own exercise keeps its stored id: it is not in `customExercises`, so `importPlan` leaves the id alone
        ref = target.kind === 'own' ? { kind: 'custom', id: ownId(target.slug) } : { kind: 'lib', slug: target.slug };
        for (const m of primaryOf(target.slug)) muscles.add(m);
      }
      items.push({ ref, sets: line.sets, repMin: line.repMin, repMax: line.repMax, restSec: line.restSec, ...(line.note ? { note: line.note } : {}) });
    }
    return { name: day.name, targetMuscles: [...muscles], items };
  });
  const customExercises: EnvelopeCustom[] = plan.customs
    .filter((c) => used.has(c.id))
    .map((c) => ({ name: c.name, slug: c.id, kind: c.kind, machineSlug: c.machineSlug, muscles: c.muscles, repMin: c.repMin, repMax: c.repMax }));
  return {
    schema: ENVELOPE_SCHEMA,
    contractMajor,
    createdAt,
    routine: { name: plan.name, splitStyle: 'custom', daysPerWeek: plan.days.length, weekdays: plan.weekdays, days },
    customExercises,
  };
}

/**
 * The plan with the unknown exercises the person chose to keep as their own (keyed by the line's `ref`, so one choice settles
 * every line naming it). From here on they are handled like the chatbot's `CX` exercises.
 */
export function withOwn(plan: ParsedPlan, own: Readonly<Record<string, PlanCustom>>): ParsedPlan {
  const used = new Map<string, PlanCustom>();
  const days = plan.days.map((d) => ({
    ...d,
    lines: d.lines.map((l): PlanLine => {
      const mine = l.problem === 'unknown_exercise' ? own[l.ref] : undefined;
      if (!mine) return l;
      used.set(mine.id, mine);
      const { problem: _, ...line } = l;
      return { ...line, target: { kind: 'custom', id: mine.id }, matches: [] };
    }),
  }));
  return { ...plan, days, customs: [...plan.customs, ...used.values()] };
}
