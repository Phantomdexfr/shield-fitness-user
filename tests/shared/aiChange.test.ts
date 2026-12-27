// Phase 192: the routine as plan code, the returned plan merged back (ids and hidden fields kept), and undo.
import { describe, expect, it } from 'vitest';
import { applyChange, canUndo, routineCode, routineSlugs, undone, type Catalog, type DayMap } from '../../src/shared/aiPlan/diff';
import { parsePlan } from '../../src/shared/aiPlan/parse';
import { planEnvelope } from '../../src/shared/aiPlan/toRoutine';
import { buildPrompt } from '../../src/shared/aiPlan/prompt';
import type { Routine } from '../../src/shared/routine';

const library = ['barbell-bench-press', 'lat-pulldown', 'barbell-back-squat', 'plank'];
const catalog: Catalog = {
  library: new Set(library),
  own: new Map([['c1', { slug: 'my-land-press', name: 'Land | Press', kind: 'strength', machineSlug: null, muscles: [{ id: 'front_delts', role: 'primary' }] }]]),
  muscleIds: ['front_delts', 'chest'],
};

const routine = (over: Partial<Routine> = {}): Routine => ({
  id: 'r1',
  name: 'Mine',
  source: 'mine',
  daysPerWeek: 2,
  weekdays: [0, 3],
  splitStyle: 'ppl',
  active: true,
  days: [
    {
      id: 'day-a',
      name: 'Push',
      targetMuscles: ['chest'],
      items: [
        { ref: { kind: 'lib', slug: 'barbell-bench-press' }, sets: 4, repMin: 6, repMax: 10, restSec: 150, note: "don't | bounce", setup: { seat: 3 }, variation: 'close', supersetGroup: 'g1', tag: 'superset' },
        { ref: { kind: 'custom', id: 'c1' }, sets: 3, repMin: 8, repMax: 12, restSec: 90, supersetGroup: 'g1', tag: 'superset' },
        { ref: { kind: 'custom', id: 'deleted' }, sets: 2, repMin: 5, repMax: 5, restSec: 60 },
      ],
    },
    { id: 'day-b', name: 'Legs', targetMuscles: ['quads'], items: [{ ref: { kind: 'lib', slug: 'barbell-back-squat' }, sets: 5, repMin: 5, repMax: 5, restSec: 180 }] },
  ],
  ...over,
});

function change(before: Routine, edit: (code: string) => string = (c) => c, dayMap?: DayMap | null) {
  const out = routineCode(before, catalog);
  const parsed = parsePlan(edit(out.code), {
    library: library.map((slug) => ({ slug, machine: '', name: slug })),
    own: [{ slug: 'my-land-press', machine: '', name: 'Land | Press' }],
    muscleIds: catalog.muscleIds,
    machineSlugs: [],
    settings: { off: [], mode: 'mine_bw', typed: [] },
    inRoutine: routineSlugs(before, catalog),
  });
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  const envelope = planEnvelope({ plan: parsed.plan, choices: {}, primaryOf: () => ['chest'], ownId: () => 'c1', createdAt: '2026-12-26T00:00:00Z', contractMajor: 1 });
  let n = 0;
  const result = applyChange({
    before,
    plan: { name: parsed.plan.name, weekdays: parsed.plan.weekdays, days: envelope.routine.days.map((d, i) => ({ ...d, tag: parsed.plan.days[i]!.tag })) },
    dayMap: dayMap === undefined ? out.days : dayMap,
    catalog,
    takenNames: ['Other'],
    makeId: () => `new-${(n += 1)}`,
  });
  return { ...result, notices: parsed.notices, code: out.code };
}

describe('change a routine', () => {
  it('writes the routine as plan code with day tags and own exercises', () => {
    expect(routineCode(routine(), catalog).code).toBe(
      [
        'SFAI1',
        'NAME|Mine',
        'DAY|D1|Push|mon',
        "EX|barbell-bench-press|4|6-10|150|don't / bounce",
        'EX|my:land-press|3|8-12|90|',
        'DAY|D2|Legs|thu',
        'EX|barbell-back-squat|5|5|180|',
        'CX|land-press|Land / Press|strength|-|front_delts|-|-',
        'END|3',
      ].join('\n'),
    );
  });

  it('asks for a change in the prompt', () => {
    const text = buildPrompt({ exercises: [], settings: { off: [], mode: 'mine_bw', typed: [] }, muscleIds: ['chest'], routine: 'SFAI1\nNAME|Mine\nEND|0' });
    expect(text).toContain('Here is my current routine in the plan code:\nSFAI1\nNAME|Mine');
    expect(text).not.toContain('First ask me about my goal');
  });

  it('leaves an untouched plan exactly as it was', () => {
    const r = change(routine());
    expect(r.same).toBe(true);
    expect(r.routine).toEqual(routine());
    expect(r.notices).toEqual([]);
  });

  it('keeps day ids and the fields the code cannot carry', () => {
    const before = routine();
    const r = change(before, (c) => c.replace("|4|6-10|150|don't / bounce", '|5|6-10|150|'));
    expect(r.routine.days.map((d) => d.id)).toEqual(['day-a', 'day-b']);
    expect(r.routine.days[0]!.items[0]).toEqual({ ...before.days[0]!.items[0]!, sets: 5 });
    expect(r.routine.days[0]!.items[2]).toEqual(before.days[0]!.items[2]); // never sent, so untouched
    expect(r.routine.days[0]!.targetMuscles).toEqual(['chest']);
    expect(r.days[0]!.lines).toEqual(['changed', undefined]);
    expect(r.routine).toMatchObject({ id: 'r1', active: true, splitStyle: 'ppl', weekdays: [0, 3] });
  });

  it('shows added and removed lines and days, and ends a superset of one', () => {
    const r = change(routine(), (c) =>
      c.replace('EX|my:land-press|3|8-12|90|\n', 'EX|plank|3|30|60|\n').replace('DAY|D2|Legs|thu\nEX|barbell-back-squat|5|5|180|', 'DAY|D3|Back|thu\nEX|lat-pulldown|3|8|90|'),
    );
    expect(r.days[0]!.lines).toEqual([undefined, 'added']);
    expect(r.days[0]!.removed.map((i) => i.ref)).toEqual([{ kind: 'custom', id: 'c1' }]);
    expect(r.routine.days[0]!.items[0]).toMatchObject({ tag: 'normal' });
    expect(r.routine.days[0]!.items[0]!.supersetGroup).toBeUndefined();
    expect(r.routine.days[1]).toMatchObject({ id: 'new-1', name: 'Back', targetMuscles: ['chest'] });
    expect(r.days[1]).toMatchObject({ added: true, lines: ['added'] });
    expect(r.removedDays.map((d) => d.id)).toEqual(['day-b']);
  });

  it('matches days by the copy map after a reorder, and by order without one', () => {
    const before = routine();
    const map = routineCode(before, catalog).days;
    const moved = { ...before, days: [before.days[1]!, before.days[0]!] };
    const out = routineCode(before, catalog).code;
    expect(change(moved, () => out, map).routine.days.map((d) => d.id)).toEqual(['day-a', 'day-b']);
    expect(change(before, undefined, null).routine.days.map((d) => d.id)).toEqual(['day-a', 'day-b']);
  });

  it('sets new weekdays with their schedule, but leaves a cycle alone', () => {
    const edit = (c: string) => c.replace('|Push|mon', '|Push|tue').replace('|Legs|thu', '|Legs|fri');
    const r = change(routine(), edit);
    expect(r.routine.weekdays).toEqual([1, 4]);
    expect(r.routine.schedule).toEqual({ mode: 'weekdays', weekdays: [1, 4] });
    const cycle = { mode: 'cycle', pattern: ['T', 'R'], startDate: '2026-12-01' };
    const c = change(routine({ weekdays: [], schedule: cycle }), (code) => code.replace('|Push|-', '|Push|tue'));
    expect(c.weekdaysIgnored).toBe(true);
    expect(c.routine.schedule).toEqual(cycle);
    expect(c.routine.weekdays).toEqual([]);
  });

  it('offers undo until the plan is edited by hand', () => {
    const before = routine();
    const after = change(before, (c) => c.replace('|5|5|180|', '|4|5|180|')).routine;
    expect(canUndo(after, after)).toBe(true);
    expect(canUndo({ ...after, active: false, scheduleMeta: { deloadWeeks: [] } }, after)).toBe(true);
    expect(canUndo({ ...after, name: 'Renamed' }, after)).toBe(false);
    expect(undone({ ...after, active: false }, before)).toEqual({ ...before, active: false });
  });
});
