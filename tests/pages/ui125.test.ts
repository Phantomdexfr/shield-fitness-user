// Phase 125: the lower-body small figure rule and the Library muscle grouping (pure), plus string and CSS presence.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { isLowerOnly } from '../../src/ui/body/taxonomy';
import { OTHER_GROUP, groupByMuscle, groupOfRow } from '../../src/pages/library/libraryState';
import { LOWER_VIEWBOX } from '../../src/ui/body/BodyPicker';
import { en } from '../../src/i18n/en';
import type { ExerciseRow } from '../../src/dataset/loader';

const row = (slug: string, primary: string[]): ExerciseRow => ({ slug, name: slug, category: 'x', subCategory: '', kind: 'strength', machine: '', primary, difficulty: 1, unilateral: false, beginner: false, tracks: 0, warmup: false, chunk: 0, custom: false });

describe('isLowerOnly (small figure crop)', () => {
  it('true only when every muscle is lower body', () => {
    expect(isLowerOnly(['quads'])).toBe(true);
    expect(isLowerOnly(['quads', 'glutes', 'calves', 'hamstrings'])).toBe(true);
    expect(isLowerOnly(['adductors', 'soleus'])).toBe(true);
  });
  it('false for upper, mixed, empty and unknown', () => {
    expect(isLowerOnly([])).toBe(false);
    expect(isLowerOnly(['chest'])).toBe(false);
    expect(isLowerOnly(['quads', 'chest'])).toBe(false);
    expect(isLowerOnly(['nonsense'])).toBe(false);
  });
  it('the lower crop starts below the shoulders and ends past the feet', () => {
    expect(LOWER_VIEWBOX.y).toBeGreaterThan(500);
    expect(LOWER_VIEWBOX.y + LOWER_VIEWBOX.h).toBeGreaterThanOrEqual(1500);
  });
});

describe('Library muscle groups', () => {
  it('groups by the first core muscle, parents for detailed muscles, fixed order, empty groups left out', () => {
    const rows = [row('a', ['quads']), row('b', ['upper_chest']), row('c', ['chest']), row('d', ['cardio']), row('e', []), row('f', ['biceps']), row('g', ['zzz'])];
    expect(groupOfRow(rows[1]!)).toBe('chest');
    expect(groupOfRow(rows[4]!)).toBe(OTHER_GROUP);
    const g = groupByMuscle(rows);
    expect(g.map((x) => x.muscle)).toEqual(['chest', 'biceps', 'quads', 'cardio', 'other']);
    expect(g[0]!.rows.map((r) => r.slug)).toEqual(['b', 'c']); // order inside a group is kept
    expect(g[4]!.rows.map((r) => r.slug)).toEqual(['e', 'g']);
    expect(g.reduce((n, x) => n + x.rows.length, 0)).toBe(rows.length);
  });
  it('nothing in, nothing out', () => {
    expect(groupByMuscle([])).toEqual([]);
  });
});

describe('strings and CSS', () => {
  it('new strings exist', () => {
    for (const k of ['lab.filters.title', 'lab.sum.count', 'lab.sum.one', 'lab.sum.exercises', 'lab.sum.open', 'lib.group.other', 'lib.muscles.aria'] as const) expect(en[k], k).toBeTruthy();
  });
  it('the Premium CSS for Body and Library is scoped to ux.layout', () => {
    const css = readFileSync('src/ui/styles/premium/screens.css', 'utf8');
    for (const sel of ['.sf-lab__ctl', '.sf-lab__sumline', '.sf-body--mini.sf-body--lower', '.sf-lib__mrow', '.sf-lib__grph']) expect(css).toContain(`:root[data-ux-layout='premium'] ${sel}`);
  });
});
