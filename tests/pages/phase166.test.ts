// Phase 166: which sets the smart trimmer cuts, and why. One case per signal, then the edge cases of plan section 4.
import { describe, expect, it } from 'vitest';
import { DEFAULT_TRIM_PREFS, parseTrimPrefs, trimPlan, trimSignals, type ItemSignals, type SignalInput, type TrimItem, type TrimMarks, type TrimPrefs } from '../../src/shared/trim';
import type { ItemRef, Session, SessionItem } from '../../src/shared/session';

const lib = (slug: string): ItemRef => ({ kind: 'lib', slug });
const item = (slug: string, sets = 3, extra: Partial<TrimItem> = {}): TrimItem => ({ ref: lib(slug), sets, secPerSet: 100, compound: false, cardio: false, ...extra });
const sig = (s: Partial<ItemSignals> = {}): ItemSignals => ({ recent: false, missed: false, skippedOften: false, flat: false, ...s });

/** Cut `n` sets and report the set counts left. */
function cut(items: TrimItem[], n: number, signals: Record<string, Partial<ItemSignals>> = {}, marks: TrimMarks = {}, prefs: TrimPrefs = DEFAULT_TRIM_PREFS, minSets = 1) {
  const total = items.reduce((a, i) => a + i.sets * i.secPerSet, 0);
  const res = trimPlan(items, { signals: new Map(Object.entries(signals).map(([k, v]) => [k, sig(v)])), marks, prefs, minSets }, { seconds: total - n * 100 });
  const left = items.map((i, at) => res.rows.find((r) => r.index === at)?.to ?? i.sets);
  return { ...res, left, why: (at: number) => res.rows.find((r) => r.index === at)?.why };
}

describe('cut order', () => {
  const day = [item('bench', 3, { compound: true }), item('row', 3, { compound: true }), item('dip', 3, { compound: true }), item('fly'), item('curl'), item('raise')];
  const week = { fly: { weekSets: 14 }, curl: { weekSets: 8 }, raise: { weekSets: 2 } };

  it('goes trim first, well-trained isolation, other accessories, under-trained, main lifts', () => {
    const marks: TrimMarks = { curl: 'first' };
    expect(cut(day, 2, week, marks).left).toEqual([3, 3, 3, 3, 1, 3]);
    expect(cut(day, 4, week, marks).left).toEqual([3, 3, 3, 1, 1, 3]);
    expect(cut(day, 6, week, marks).left).toEqual([3, 3, 1, 1, 1, 3]);
    expect(cut(day, 8, week, marks).left).toEqual([3, 3, 1, 1, 1, 1]);
    expect(cut(day, 9, week, marks).left).toEqual([3, 2, 1, 1, 1, 1]);
  });
  it('says why', () => {
    const r = cut(day, 2, week);
    expect([r.why(0), r.why(3), r.why(5)]).toEqual(['main_kept', 'enough_volume', 'few_volume']);
  });
  it('takes from the exercise with most sets left, then the later one', () => {
    expect(cut([item('a', 4), item('b', 3)], 1).left).toEqual([3, 3]);
    expect(cut([item('a'), item('b')], 1).left).toEqual([3, 2]);
  });
});

describe('each signal, and switching it off', () => {
  const pair = [item('a'), item('b')];
  const cases: [keyof TrimPrefs['signals'], Partial<ItemSignals>, string][] = [
    ['marks', { mark: 'avoid' }, 'avoid'],
    ['marks', { mark: 'sore' }, 'sore'],
    ['skips', { skippedOften: true }, 'skipped_often'],
    ['recency', { recent: true }, 'recent'],
    ['progress', { flat: true }, 'flat'],
  ];
  it.each(cases)('%s: %o', (name, signal, why) => {
    const r = cut(pair, 1, { a: signal });
    expect([r.left, r.why(0)]).toEqual([[2, 3], why]);
    const off = { ...DEFAULT_TRIM_PREFS, signals: { ...DEFAULT_TRIM_PREFS.signals, [name]: false } };
    expect(cut(pair, 1, { a: signal }, {}, off).left).toEqual([3, 2]);
  });
  it('volume and missed days keep an exercise for last', () => {
    for (const [name, signal, why] of [['volume', { weekSets: 0 }, 'few_volume'], ['missed', { missed: true }, 'missed_day']] as const) {
      const r = cut(pair, 1, { b: signal });
      expect([r.left, r.why(1)]).toEqual([[2, 3], why]);
      expect(cut(pair, 1, { b: signal }, {}, { ...DEFAULT_TRIM_PREFS, signals: { ...DEFAULT_TRIM_PREFS.signals, [name]: false } }).left).toEqual([3, 2]);
    }
  });
});

describe('limits', () => {
  it('cuts nothing when the session already fits', () => {
    expect(cut([item('a'), item('b')], 0)).toMatchObject({ left: [3, 3], rows: [], fits: true });
  });
  it('gives the shortest plan when the time cannot be met, and removes nothing', () => {
    const r = cut([item('a'), item('b', 1), item('c', 4, { cardio: true }), item('d')], 99, {}, { d: 'never' }, DEFAULT_TRIM_PREFS, 2);
    expect(r).toMatchObject({ left: [2, 1, 4, 3], fits: false, totalSec: 1000, shortestSec: 1000 });
    expect(r.why(3)).toBe('never');
  });
  it('cuts a superset equally, or not at all', () => {
    const ss = [item('a', 3, { group: 's' }), item('b', 3, { group: 's' }), item('c')];
    expect(cut(ss, 3).left).toEqual([2, 2, 2]);
    expect(cut(ss, 9, {}, { b: 'never' })).toMatchObject({ left: [3, 3, 1], shortestSec: 700 });
  });
  it('marks what a Deload or Cut already trimmed', () => {
    expect(cut([item('a', 2, { phaseCut: true })], 0).why(0)).toBe('phase');
  });
  it('reads stored choices safely', () => {
    expect(parseTrimPrefs(undefined)).toEqual(DEFAULT_TRIM_PREFS);
    expect(parseTrimPrefs({ signals: { flat: 1, skips: false }, enough: 5, few: 99 })).toMatchObject({ signals: { skips: false, volume: true }, enough: 5, few: 5 });
  });
});

describe('signals from history', () => {
  const NOW = Date.parse('2026-12-24T12:00:00.000Z');
  const MUSCLES: Record<string, { primary: string[]; secondary: string[] }> = {
    bench: { primary: ['chest'], secondary: ['triceps'] },
    pushdown: { primary: ['triceps'], secondary: [] },
    squat: { primary: ['quads'], secondary: [] },
  };
  const done = (slug: string, iso: string, kg = 60, n = 4, extra: Partial<SessionItem> = {}, ses: Partial<Session> = {}): Session => ({
    id: `${slug}-${iso}`, clientId: `${slug}-${iso}`, startedAt: iso, endedAt: iso,
    items: [{ ref: lib(slug), order: 0, status: 'done', sets: Array.from({ length: n }, () => ({ weightKg: kg, reps: 8, tag: 'normal' as const, doneAt: iso })), ...extra }],
    ...ses,
  });
  const read = (sessions: Session[], more: Partial<SignalInput> = {}) =>
    trimSignals({ refs: ['bench', 'pushdown', 'squat'].map(lib), sessions, nowMs: NOW, musclesOf: (r) => MUSCLES[(r as { slug: string }).slug] ?? { primary: [], secondary: [] }, markOf: () => undefined, ...more });

  it('no history, a new exercise and one with no muscles say nothing', () => {
    expect(read([]).get('bench')).toEqual(sig());
    expect(read([done('bench', '2026-12-23T05:00:00.000Z')], { refs: [{ kind: 'custom', id: 'x' }] }).get('custom:x')).toEqual(sig());
  });
  it('counts the last 7 days, secondary as half, and adds two sessions of one day', () => {
    const s = read([done('bench', '2026-12-23T18:25:00.000Z'), done('bench', '2026-12-23T18:40:00.000Z'), done('bench', '2026-12-10T05:00:00.000Z')]);
    expect(s.get('bench')).toMatchObject({ weekSets: 8, recent: true });
    expect(s.get('pushdown')).toMatchObject({ weekSets: 4, recent: false });
    expect(s.get('squat')).toMatchObject({ weekSets: 0 });
  });
  it('finds a missed day of the routine, not one trained a week ago or deleted', () => {
    const days = [{ id: 'legs', items: [{ ref: lib('squat') }] }];
    const legs = (iso: string) => [done('squat', iso, 60, 4, {}, { routineId: 'r', dayId: 'legs' })];
    expect(read(legs('2026-12-10T05:00:00.000Z'), { routine: { id: 'r', days } }).get('squat')!.missed).toBe(true);
    expect(read(legs('2026-12-17T05:00:00.000Z'), { routine: { id: 'r', days } }).get('squat')!.missed).toBe(false);
    expect(read(legs('2026-12-10T05:00:00.000Z'), { routine: { id: 'r', days: [] } }).get('squat')!.missed).toBe(false);
  });
  it('counts 2 skips in the last 4 times, but not a busy machine', () => {
    const skip = (d: number, skipReason: 'no_time' | 'busy') => done('bench', `2026-12-0${d}T05:00:00.000Z`, 60, 0, { status: 'skipped', skipReason });
    expect(read([skip(1, 'no_time'), skip(2, 'no_time')]).get('bench')!.skippedOften).toBe(true);
    expect(read([skip(1, 'no_time'), skip(2, 'busy')]).get('bench')!.skippedOften).toBe(false);
  });
  it('sees a flat lift, and ignores lighter Cut work', () => {
    const at = (d: number) => `2026-12-0${d}T05:00:00.000Z`;
    const flat = [1, 2, 3, 4, 5].map((d) => done('bench', at(d), 60));
    expect(read(flat).get('bench')!.flat).toBe(true);
    const cutRun = [done('bench', at(1), 60), ...[2, 3, 4, 5].map((d) => done('bench', at(d), 50, 3, {}, { phase: { kind: 'cut', runId: 'x', week: 1 } }))];
    expect(read(cutRun).get('bench')!.flat).toBe(false);
  });
  it('reads sore and avoid marks, avoid first', () => {
    expect(read([], { markOf: (m) => (m === 'chest' ? 'sore' : undefined) }).get('bench')!.mark).toBe('sore');
  });
});
