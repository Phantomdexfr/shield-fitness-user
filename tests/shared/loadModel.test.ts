import { describe, expect, it } from 'vitest';
import {
  assistedWarmups, bodyKgOn, effectiveKg, isAssistedRef, isAssistedSlug, leastAssist, liftedSetsOf, suggestAssisted,
  type BodyReading, type DatedResult,
} from '../../src/shared/loadModel';
import { lastTime } from '../../src/shared/logger';
import { overload, type OverloadOptions } from '../../src/shared/engine/overload';
import { isAssistedRef as historyIsAssisted } from '../../src/shared/history';

const OPTS: OverloadOptions = { mode: 'double', intensity: 'moderate', repMin: 8, repMax: 12, stepKg: 5 };
const BW: BodyReading[] = [{ day: '2026-11-01', kg: 70 }];
const sets = (assist: number, reps: number, n = 3) => Array.from({ length: n }, () => ({ weightKg: assist, reps, tag: 'normal' as const }));
const day = (i: number) => `2026-11-${String(i + 1).padStart(2, '0')}`;
const sessions = (assist: number, reps: number, count: number): DatedResult[] => Array.from({ length: count }, (_, i) => ({ sets: sets(assist, reps), day: day(i + 2) }));

describe('detection and effective load', () => {
  it('detects the assisted slugs only', () => {
    expect(isAssistedSlug('assisted-pull-up')).toBe(true);
    expect(isAssistedSlug('assisted-chin-up')).toBe(true);
    expect(isAssistedSlug('assisted-dip')).toBe(true);
    expect(isAssistedSlug('pull-up')).toBe(false);
    expect(isAssistedRef({ kind: 'lib', slug: 'assisted-dip' })).toBe(true);
    expect(isAssistedRef({ kind: 'custom', id: 'x' } as never)).toBe(false);
    expect(historyIsAssisted({ kind: 'lib', slug: 'assisted-dip' })).toBe(true);
  });
  it('effective = bodyweight minus assist, never below 0, 70 kg when unknown', () => {
    expect(effectiveKg(30, 70)).toBe(40);
    expect(effectiveKg(0, 70)).toBe(70);
    expect(effectiveKg(null, 80)).toBe(80);
    expect(effectiveKg(100, 70)).toBe(0);
    expect(effectiveKg(30, null)).toBe(40);
    expect(effectiveKg(30, 0)).toBe(40);
  });
  it('uses the bodyweight of the day: newest on or before, the first one for earlier days, null with none', () => {
    const r: BodyReading[] = [{ day: '2026-10-01', kg: 80 }, { day: '2026-11-01', kg: 78 }, { day: '2026-11-15', kg: null }];
    expect(bodyKgOn(r, '2026-10-20')).toBe(80);
    expect(bodyKgOn(r, '2026-11-20')).toBe(78);
    expect(bodyKgOn(r, '2026-09-01')).toBe(80);
    expect(bodyKgOn([], '2026-11-20')).toBeNull();
  });
  it('liftedSetsOf converts the weight and keeps the other fields; leastAssist picks the smallest working assist', () => {
    const out = liftedSetsOf([{ weightKg: 30, reps: 8, rpe: 8, tag: 'normal' }], 70);
    expect(out[0]).toEqual({ weightKg: 40, reps: 8, rpe: 8, tag: 'normal' });
    expect(leastAssist([{ weightKg: 30, reps: 8 }, { weightKg: 20, reps: 6 }, { weightKg: 5, reps: 5, tag: 'warmup' }])).toBe(20);
    expect(leastAssist([{ weightKg: 30, reps: 8, tag: 'warmup' }])).toBeNull();
  });
});

describe('assisted suggestion (the two reproduced cases)', () => {
  it('3 x 12 at 30 kg assist (range 8-12, step 5) now suggests LESS assist: 25', () => {
    const r = suggestAssisted(sessions(30, 12, 1), OPTS, BW);
    expect(r.weightKg).toBe(25);
    expect(r.direction).toBe('less');
    expect(r.note).toBe('add_weight');
    expect(r.needsBodyweight).toBe(false);
  });
  it('five sessions of 3 x 6 at 30 kg assist suggests MORE assist: 35 (deload)', () => {
    const r = suggestAssisted(sessions(30, 6, 5), OPTS, BW);
    expect(r.weightKg).toBe(35);
    expect(r.direction).toBe('more');
    expect(r.note).toBe('deload');
  });
  it('the old (inverted) engine answers are what the bug was: raw overload says 35 then 25', () => {
    expect(overload(sessions(30, 12, 1), OPTS).weightKg).toBe(35);
    expect(overload(sessions(30, 6, 5), OPTS).weightKg).toBe(25);
  });
  it('a miss of the range holds the assist and keeps the rep targets', () => {
    const r = suggestAssisted(sessions(30, 9, 1), OPTS, BW);
    expect(r.weightKg).toBe(30);
    expect(r.direction).toBe('same');
    expect(r.note).toBe('hold_reps');
    expect(r.reps).toEqual([10, 10, 10]);
  });
  it('never goes below 0 and at 0 assist suggests the unassisted lift', () => {
    expect(suggestAssisted(sessions(5, 12, 1), { ...OPTS, stepKg: 10 }, BW).weightKg).toBe(0);
    const zero = suggestAssisted(sessions(0, 12, 1), OPTS, BW);
    expect(zero.note).toBe('go_unassisted');
    expect(zero.weightKg).toBe(0);
  });
  it('with no bodyweight logged progression by assist still works and the screen is told to ask', () => {
    const r = suggestAssisted(sessions(30, 12, 1), OPTS, []);
    expect(r.weightKg).toBe(25);
    expect(r.needsBodyweight).toBe(true);
    const d = suggestAssisted(sessions(30, 6, 5), OPTS, []);
    expect(d.weightKg).toBe(35);
  });
  it('a heavier person does not change the direction', () => {
    const r = suggestAssisted(sessions(30, 12, 1), OPTS, [{ day: '2026-11-01', kg: 95 }]);
    expect(r.weightKg).toBe(25);
  });
  it('no history, off mode and out of order give no suggestion', () => {
    expect(suggestAssisted([], OPTS, BW).weightKg).toBeNull();
    expect(suggestAssisted(sessions(30, 12, 1), { ...OPTS, mode: 'off' }, BW).weightKg).toBeNull();
    expect(suggestAssisted(sessions(30, 12, 1), { ...OPTS, outOfOrder: true }, BW).weightKg).toBeNull();
  });
});

describe('last time and warm-ups', () => {
  const results = [{ sets: [{ weightKg: 30, reps: 10 }, { weightKg: 25, reps: 8 }, { weightKg: 20, reps: 6 }] }];
  it('an assisted last time shows the LEAST assist; a normal lift still shows the heaviest', () => {
    expect(lastTime(results, null, true)?.weightKg).toBe(20);
    expect(lastTime(results, null)?.weightKg).toBe(30);
    expect(lastTime(results, null, false)).toEqual(lastTime(results, null));
  });
  it('the trend arrow follows the note: add = up, deload = down, go_unassisted = up', () => {
    expect(lastTime(results, { weightKg: 15, reps: [], note: 'add_weight' }, true)?.trend).toBe('up');
    expect(lastTime(results, { weightKg: 35, reps: [], note: 'deload' }, true)?.trend).toBe('down');
    expect(lastTime(results, { weightKg: 0, reps: [], note: 'go_unassisted' }, true)?.trend).toBe('up');
    expect(lastTime(results, { weightKg: 20, reps: [], note: 'hold_reps' }, true)?.trend).toBe('hold');
  });
  it('warm-up ramp for an assisted lift gives MORE help than the working set, getting lighter in help', () => {
    const ramp = assistedWarmups(20, 80, 'compound', 5);
    expect(ramp).toEqual([{ weightKg: 50, reps: 8 }, { weightKg: 40, reps: 5 }, { weightKg: 30, reps: 3 }]);
    expect(ramp.every((r) => r.weightKg > 20)).toBe(true);
  });
  it('no ramp when the lifted load is under the 40 kg rule or the exercise is not compound', () => {
    expect(assistedWarmups(50, 80, 'compound', 5)).toEqual([]);
    expect(assistedWarmups(20, 80, 'isolation', 5)).toEqual([]);
  });
});

describe('normal (non-assisted) lifts are untouched', () => {
  it('overload output for a plain lift is the engine output', () => {
    const hist = [{ sets: sets(60, 12) }];
    expect(overload(hist, { ...OPTS, stepKg: 2.5 }).weightKg).toBe(62.5);
    expect(overload(hist, { ...OPTS, stepKg: 2.5 }).note).toBe('add_weight');
  });
});
