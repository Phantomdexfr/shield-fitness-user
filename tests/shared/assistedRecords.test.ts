// Phase 118-b: records, charts, goals input and recap use the load lifted for assisted lifts (less assist = better).
import { describe, expect, it } from 'vitest';
import { buildBoard, detectPRs, sessionPRs } from '../../src/shared/pr';
import { exercisePoints, exerciseSummary, plateauHint } from '../../src/shared/progressSeries';
import { computeRecap } from '../../src/shared/recap';
import { rankedSets, type BodyReading } from '../../src/shared/loadModel';
import type { Session, SessionItem, SetLog } from '../../src/shared/session';

const set = (weightKg: number, reps: number): SetLog => ({ weightKg, reps, tag: 'normal', doneAt: '2026-11-01T06:00:00.000Z' });
const item = (slug: string, sets: SetLog[]): SessionItem => ({ ref: { kind: 'lib', slug }, status: 'done', sets, order: 0 });
const sess = (day: string, items: SessionItem[]): Session => ({ id: day, clientId: day, startedAt: `${day}T06:00:00.000Z`, endedAt: `${day}T07:00:00.000Z`, items });
const BW: BodyReading[] = [{ day: '2026-10-01', kg: 70 }];
const A = 'assisted-pull-up';

describe('assisted records and charts', () => {
  const s1 = sess('2026-11-01', [item(A, [set(30, 10)])]);
  const s2 = sess('2026-11-08', [item(A, [set(25, 10)])]);
  const s3 = sess('2026-11-15', [item(A, [set(35, 10)])]);

  it('less assist is the heaviest set and a PR; more assist is not', () => {
    const hits = sessionPRs(s2, [s1, s2, s3], false, () => undefined, BW);
    const w = hits[0]?.hits.find((h) => h.metric === 'weight');
    expect(w).toEqual({ metric: 'weight', value: 45, previous: 40 });
    expect(sessionPRs(s3, [s1, s2, s3], false, () => undefined, BW)).toEqual([]);
  });
  it('without bodyweight the direction is still right (70 kg default)', () => {
    const w = sessionPRs(s2, [s1, s2], false, () => undefined)[0]?.hits.find((h) => h.metric === 'weight');
    expect(w?.value).toBe(45);
  });
  it('board shows the best lifted load and the day it was set', () => {
    const c = buildBoard([s1, s2, s3], false, () => undefined, BW)[0];
    expect(c?.records.weight).toBe(45);
    expect(c?.dates.weight).toBe('2026-11-08');
  });
  it('chart points and summary rise as assist falls', () => {
    const pts = exercisePoints([s1, s2, s3], A, () => undefined, BW);
    expect(pts.map((p) => p.weight)).toEqual([40, 45, 35]);
    expect(exerciseSummary(pts).bestWeight).toBe(45);
    expect(exerciseSummary(pts).bestE1rm).toBe(Math.max(...pts.map((p) => p.e1rm as number)));
  });
  it('uses the bodyweight of each day', () => {
    const r: BodyReading[] = [{ day: '2026-10-01', kg: 70 }, { day: '2026-11-05', kg: 80 }];
    expect(exercisePoints([s1, s2], A, () => undefined, r).map((p) => p.weight)).toEqual([40, 55]);
  });
  it('plateau hint reads lifted load: improving assist is not a plateau', () => {
    const list = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06'].map((d, i) => sess(d, [item(A, [set(40 - i * 5, 8)])]));
    expect(plateauHint(list, A, () => undefined, BW)).toBe(false);
  });
  it('recap heaviest and biggest PR use the lifted load', () => {
    const st = computeRecap([s1, s2], { from: '2026-11-01', to: '2026-11-30' } as never, { slugOf: (r: any) => r.slug, musclesOf: () => [], readings: BW });
    expect(st.heaviest?.kg).toBe(45);
    expect(st.biggestPr?.value).toBe(45);
  });
});

describe('normal lifts are untouched', () => {
  it('rankedSets returns the same array for a non-assisted lift', () => {
    const sets = [set(60, 5)];
    expect(rankedSets({ kind: 'lib', slug: 'bench-press' }, sets, '2026-11-01', BW)).toBe(sets);
  });
  it('PR and chart numbers for a normal lift are the raw weights', () => {
    const a = sess('2026-11-01', [item('bench-press', [set(60, 5)])]);
    const b = sess('2026-11-08', [item('bench-press', [set(65, 5)])]);
    expect(sessionPRs(b, [a, b], false, () => undefined, BW)[0]?.hits.find((h) => h.metric === 'weight')).toEqual({ metric: 'weight', value: 65, previous: 60 });
    expect(exercisePoints([a, b], 'bench-press', () => undefined, BW).map((p) => p.weight)).toEqual([60, 65]);
    expect(detectPRs([{ sets: [set(60, 5)] as never }], { sets: [set(65, 5)] as never }).length).toBeGreaterThan(0);
  });
});
