import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildFuzzyIndex, parseRawIndex } from '../../src/dataset/fuzzy';
import { DEFAULT_AI_MACHINES as D } from '../../src/shared/aiPlan/machines';
import { fixItText, parsePlan, type ParseContext, type ParsedPlan, type ParseResult } from '../../src/shared/aiPlan/parse';

// Every sample code of docs/design/M19_MOCKUPS.md (Phase 185), against the real dataset.
const dir = 'src/dataset/generated';
const load = (prefix: string) => JSON.parse(readFileSync(`${dir}/${readdirSync(dir).find((f) => f.startsWith(prefix))!}`, 'utf8'));
const index = load('exercises.index.') as { cols: string[]; rows: unknown[][] };
const at = (c: string) => index.cols.indexOf(c);
const library = index.rows.map((r) => ({ slug: r[at('slug')] as string, name: r[at('name')] as string, machine: (r[at('machine')] as string | null) ?? '' }));
const ctx: ParseContext = {
  library,
  muscleIds: (load('muscles.').muscles as { id: string }[]).map((m) => m.id),
  machineSlugs: [...new Set(library.map((e) => e.machine).filter(Boolean))],
  settings: D,
  index: buildFuzzyIndex(parseRawIndex(load('search.index.'))!),
};

const G1 = `SFAI1
NAME|Upper Lower
DAY|D1|Upper|mon,thu
EX|barbell-bench-press|4|6-10|150|pause on chest
EX|lat-pulldown|3|8-12|90|
DAY|D2|Lower|tue,fri
EX|barbell-back-squat|4|5-8|180|
EX|plank|3|30-45|60|
END|4`;
const CXL = 'CX|landmine-press|Landmine Press|strength|-|front_delts|triceps,upper_chest|abs';
const G2 = `SFAI1
NAME|Home push
DAY|D1|Push|-
EX|my:landmine-press|3|8-12|90|
${CXL}
END|1`;
const G3 = [
  'Here is your plan!',
  '```',
  'sfai1',
  'NAME | Ravi\u2019s plan',
  '',
  'DAY|D1|Legs|SAT',
  'EX | leg-press | 3 | 10\u201312 | 90 | slow | controlled',
  'CX|step-drill|Step Drill|bodyweight|-|front\\_delts|-|-',
  'EX|my:step-drill|2|10|60',
  'END|2',
  '```',
  'Good luck!',
].join('\n');

const good = (r: ParseResult): ParsedPlan => {
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.plan;
};
const lines = (p: ParsedPlan) => p.days.flatMap((d) => d.lines);
const codes = (text: string) => {
  const r = parsePlan(text, ctx);
  return r.ok ? [] : r.errors.map((e) => e.code);
};

describe('SFAI1 good samples', () => {
  it('G1 plain', () => {
    const p = good(parsePlan(G1, ctx));
    expect([p.name, p.weekdays, p.days.map((d) => d.weekdays)]).toEqual(['Upper Lower', [0, 1, 3, 4], [[0, 3], [1, 4]]]);
    expect(lines(p)).toHaveLength(4);
    expect(lines(p).some((l) => l.problem || l.flagged)).toBe(false);
    expect(lines(p)[0]).toMatchObject({ target: { kind: 'lib', slug: 'barbell-bench-press' }, sets: 4, repMin: 6, repMax: 10, restSec: 150, note: 'pause on chest' });
    expect(fixItText(parsePlan(G1, ctx))).toBeNull();
  });
  it('G2 custom exercise, no fixed days', () => {
    const p = good(parsePlan(G2, ctx));
    expect(p.weekdays).toEqual([]);
    expect(lines(p)[0]!.target).toEqual({ kind: 'custom', id: 'landmine-press' });
    expect(p.customs[0]).toMatchObject({ name: 'Landmine Press', machineSlug: null, repMin: 8, repMax: 12 });
    expect(p.customs[0]!.muscles.map((m) => `${m.id}:${m.emphasis}`)).toEqual(['front_delts:high', 'triceps:medium', 'upper_chest:medium', 'abs:low']);
  });
  it('G3 messy but accepted', () => {
    const p = good(parsePlan(G3, ctx));
    expect([p.name, p.days.length, p.weekdays]).toEqual(["Ravi's plan", 1, [5]]);
    expect(lines(p)).toHaveLength(2);
    expect(lines(p)[0]).toMatchObject({ repMin: 10, repMax: 12, note: 'slow | controlled' });
    expect(p.customs[0]!.muscles[0]!.id).toBe('front_delts');
  });
});

describe('SFAI1 broken samples', () => {
  const bench = 'EX|barbell-bench-press|4|6-10|150|pause on chest';
  const nine = ['SFAI1', 'NAME|x', ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => [`DAY|D${n}|Day ${n}|-`, 'EX|plank|1|30|60|']), 'END|8'].join('\n');
  it.each([
    ['B1', G1.replace('\nEND|4', ''), 'cut_off'],
    ['B2', G1.replace('END|4', 'END|6'), 'cut_off'],
    ['B3', G1.replace('press|4|', 'press|0|'), 'bad_number'],
    ['B4', G1.replace('6-10', '10-6'), 'bad_number'],
    ['B5', G1.replace('DAY|D2', 'DAY|D1'), 'dup_day'],
    ['B6', G1.replace('mon,thu', 'monday'), 'bad_weekday'],
    ['B7', G1.replace('END|4', 'Rest 2 minutes\nEND|4'), 'bad_line'],
    ['B8', G1.replace(`\n${bench}`, '').replace('DAY|D1', `${bench}\nDAY|D1`), 'no_day'],
    ['B9', G2.replace('front_delts', 'front_delt'), 'bad_muscle'],
    ['B10', G2.replace('|front_delts|', '|-|'), 'no_primary'],
    ['B11', G2.replace('|strength|', '|weights|'), 'bad_kind'],
    ['B12', G2.replace(CXL, `${CXL}\n${CXL}`), 'dup_custom'],
    ['B13', G1.replace('NAME|Upper Lower', 'NAME|'), 'bad_text'],
    ['B14', 'SFAI1\nNAME|x\nEND|0', 'empty_plan'],
    ['B15', 'hello', 'no_plan'],
    ['B16', nine, 'too_many'],
  ])('%s', (_, text, code) => {
    expect(codes(text)).toEqual([code]);
  });
  it('B17 and B18 unknown exercise, with close matches', () => {
    const b17 = parsePlan(G1.replace('bench-press|', 'bench-pres|'), ctx);
    const first = lines(good(b17))[0]!;
    expect(first.problem).toBe('unknown_exercise');
    expect(first.matches).toContain('barbell-bench-press');
    expect(first.matches.length).toBeLessThanOrEqual(3);
    expect(fixItText(b17)).toContain('- Line 4: barbell-bench-pres is not in the exercise list.');
    expect(lines(good(parsePlan(G2.replace('my:landmine-press', 'my:landmine'), ctx)))[0]!.problem).toBe('unknown_exercise');
  });
  it('B19 machine off in Only my machines', () => {
    const p = good(parsePlan(G1, { ...ctx, settings: { ...D, mode: 'mine', off: ['olympic-flat-bench'] } }));
    expect(lines(p)[0]!.problem).toBe('not_allowed');
    expect(lines(p)[1]!.problem).toBeUndefined();
  });
});

describe('SFAI1 checking rules', () => {
  const off = { ...D, off: ['olympic-flat-bench'] };
  it('collects every error and writes the fix-it message', () => {
    const r = parsePlan(G1.replace('press|4|', 'press|0|').replace('tue,fri', 'x'), ctx);
    expect(fixItText(r)).toBe(
      'The app could not read the plan:\n- Line 4: check sets, reps or rest.\n- Line 6: check the weekday.\nSend the whole corrected SFAI1 code in one code block.',
    );
    expect(codes('x'.repeat(60001))).toEqual(['too_long']);
  });
  it('flags instead of rejecting in Hybrid, and keeps routine exercises in change mode', () => {
    expect(lines(good(parsePlan(G1, { ...ctx, settings: { ...off, mode: 'hybrid' } })))[0]).toMatchObject({ flagged: true });
    const kept = lines(good(parsePlan(G1, { ...ctx, settings: off, inRoutine: new Set(['barbell-bench-press']) })))[0]!;
    expect([kept.problem, kept.flagged]).toEqual([undefined, false]);
    expect(lines(good(parsePlan(G1, { ...ctx, never: new Set(['lat-pulldown']) })))[1]!.problem).toBe('not_allowed');
  });
  it('reuses a same-named exercise, ignores unused and unknown-machine customs with a notice', () => {
    const text = G2.replace('|Landmine Press|strength|-|', '|Landmine Press|strength|rocket|').replace('END|1', 'CX|extra|Extra One|cardio|-|cardio|-|-\nEND|1');
    const r = parsePlan(text, ctx);
    expect(r.ok && r.notices.map((n) => n.code)).toEqual(['unknown_machine', 'unused_custom']);
    expect(good(r).customs.map((c) => [c.id, c.machineSlug])).toEqual([['landmine-press', null]]);
    const same = parsePlan(G2.replace('|Landmine Press|', '|Barbell  bench PRESS|'), ctx);
    expect(lines(good(same))[0]!.target).toEqual({ kind: 'lib', slug: 'barbell-bench-press' });
    expect(good(same).customs).toEqual([]);
  });
  it('reads the last complete block', () => {
    expect(good(parsePlan(`${G1}\n\nchanged:\n${G2}\nSFAI1\nNAME|half`, ctx)).name).toBe('Home push');
  });
});
