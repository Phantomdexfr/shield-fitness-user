import { describe, expect, it } from 'vitest';
import { DEFAULT_AI_MACHINES } from '../../src/shared/aiPlan/machines';
import { parsePlan, type ParseContext, type ParsedPlan } from '../../src/shared/aiPlan/parse';
import { canAdd, planEnvelope, withOwn, type Choices } from '../../src/shared/aiPlan/toRoutine';
import { importPlan } from '../../src/shared/planShare/envelope';

const ctx: ParseContext = {
  library: [{ slug: 'bench', name: 'Bench', machine: 'flat' }, { slug: 'squat', name: 'Squat', machine: '' }],
  own: [{ slug: 'my-drag', name: 'Drag', machine: '' }],
  muscleIds: ['chest', 'quads', 'abs', 'front_delts'],
  machineSlugs: ['flat'],
  settings: DEFAULT_AI_MACHINES,
};
const CODE = `SFAI1
NAME|Plan
DAY|D1|Push|mon
EX|bench|4|6-10|150|slow
EX|my:press|3|8-12|90|
EX|my:drag|2|10|60|
DAY|D2|Legs|thu
EX|squatt|3|5|120|
CX|press|Land Press|strength|-|front_delts|chest|-
END|4`;

const plan = (): ParsedPlan => {
  const r = parsePlan(CODE, ctx);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.plan;
};
const run = (choices: Choices) => {
  let n = 0;
  const env = planEnvelope({
    plan: plan(),
    choices,
    primaryOf: (s) => ({ bench: ['chest'], squat: ['quads'], 'my-drag': ['abs'] })[s] ?? [],
    ownId: () => 'own-1',
    createdAt: '2026-12-26T00:00:00Z',
    contractMajor: 1,
  });
  return importPlan(env, {
    makeId: () => `id${++n}`,
    librarySlugs: new Set(['bench', 'squat']),
    hiddenSlugs: new Set(),
    takenCustomSlugs: ['my-drag'],
    takenRoutineNames: ['Plan'],
  });
};

describe('AI plan import', () => {
  it('stays off until the unknown line is settled', () => {
    expect(canAdd(plan(), {})).toBe(false);
    expect(canAdd(plan(), { 8: { drop: true } })).toBe(true);
  });
  it('adds a new inactive routine, reusing own exercises and adding the new one once', () => {
    const { routine, customs } = run({ 8: { slug: 'squat' } });
    expect(routine).toMatchObject({ name: 'Plan 2', source: 'mine', active: false, splitStyle: 'custom', daysPerWeek: 2, weekdays: [0, 3] });
    expect(customs.map((c) => [c.name, c.slug, c.repMin, c.repMax])).toEqual([['Land Press', 'my-land-press', 8, 12]]);
    expect(routine.days.map((d) => d.targetMuscles)).toEqual([['chest', 'front_delts', 'abs'], ['quads']]);
    expect(routine.days[0]!.items.map((i) => i.ref)).toEqual([{ kind: 'lib', slug: 'bench' }, { kind: 'custom', id: customs[0]!.id }, { kind: 'custom', id: 'own-1' }]);
    expect(routine.days[0]!.items[0]).toMatchObject({ sets: 4, repMin: 6, repMax: 10, restSec: 150, note: 'slow' });
  });
  it('keeps the day but not the dropped line, and no unused custom exercise', () => {
    const { routine, customs } = run({ 8: { drop: true }, 5: { drop: true } });
    expect(customs).toEqual([]);
    expect(routine.days.map((d) => d.items.length)).toEqual([2, 0]);
  });
});

describe('an unknown exercise kept as my own', () => {
  it('settles its lines and is imported as a custom exercise', () => {
    const made = { id: 'own:squatt', name: 'Squatt', kind: 'strength' as const, machineSlug: null, muscles: [{ id: 'quads', role: 'primary' as const, emphasis: 'high' as const }], repMin: 5, repMax: 5 };
    const kept = withOwn(plan(), { squatt: made });
    expect(canAdd(plan(), {})).toBe(false);
    expect(canAdd(kept, {})).toBe(true);
    let n = 0;
    const env = planEnvelope({ plan: kept, choices: {}, primaryOf: () => [], ownId: (s) => s, createdAt: '2026-12-27T00:00:00Z', contractMajor: 1 });
    const out = importPlan(env, { librarySlugs: new Set(['bench', 'squat']), hiddenSlugs: new Set(), takenCustomSlugs: [], takenRoutineNames: [], makeId: () => `id${(n += 1)}` });
    const saved = out.customs.find((c) => c.name === 'Squatt')!;
    expect(saved.slug).toBe('my-squatt');
    expect(out.routine.days[1]!.items[0]!.ref).toEqual({ kind: 'custom', id: saved.id });
    expect(out.routine.days[1]!.targetMuscles).toEqual(['quads']);
  });
});
