// Phase 163: routine tracker rules, Customise pref and routes.
import { describe, expect, it } from 'vitest';
import { changeOf, sessionOf, topDir, trackDay, trackWeeks } from '../../src/shared/tracker';
import { DEFAULT_TRACKER_VIEW, parseTrackerView } from '../../src/data/repos/tracker';
import { ROUTES } from '../../src/app/routes';
import type { Routine } from '../../src/shared/routine';
import type { Session, SetLog } from '../../src/shared/session';

const day = (id: string, name: string) => ({ id, name, targetMuscles: [], items: [] });
const routine: Routine = { id: 'r1', name: 'PPL', source: 'custom' as Routine['source'], daysPerWeek: 2, weekdays: [], splitStyle: 'custom', days: [day('push', 'Push'), day('pull', 'Pull')], active: true };
const set = (weightKg: number | null, reps: number, tag: SetLog['tag'] = 'normal'): SetLog => ({ weightKg, reps, tag, doneAt: '2026-11-01T05:00:00.000Z' });
const workout = (id: string, date: string, dayId: string | undefined, sets: SetLog[], routineId: string | null = 'r1'): Session => ({
  id, clientId: id, startedAt: `${date}T05:00:00.000Z`, endedAt: `${date}T06:00:00.000Z`,
  ...(routineId ? { routineId } : {}), ...(dayId ? { dayId } : {}),
  items: [{ ref: { kind: 'lib', slug: 'bench' }, status: 'done', sets, order: 0 }],
});
const NOW = Date.parse('2026-12-02T05:00:00.000Z');
const today = '2026-12-02';

const list = [
  workout('a', '2026-11-02', 'push', [set(50, 10), set(100, 5, 'warmup')]), // week 1
  workout('b', '2026-11-03', 'pull', [set(40, 10)]),
  workout('free', '2026-11-04', undefined, [set(200, 10)], null), // free: never counted
  workout('c', '2026-11-09', 'pull', [set(40, 10)]), // week 2: push missed; then two weeks with nothing
  workout('d', '2026-11-30', 'push', [set(60, 8), set(55, 10)]),
  workout('e', '2026-12-01', 'pull', [set(40, 10)]),
];
const weeks = trackWeeks(list, routine, NOW, today);

describe('trackWeeks / trackDay', () => {
  it('lists missed weeks, including weeks with no workout at all, and leaves free workouts out', () => {
    expect(weeks.flatMap((w) => w.sessionIds)).not.toContain('free');
    const t = trackDay(list, 'r1', 'push', weeks, 'previous');
    expect(t.weeks.map((w) => [w.from, w.sessions.map((s) => s.id).join()])).toEqual([
      ['2026-11-02', 'a'], ['2026-11-09', ''], ['2026-11-16', ''], ['2026-11-23', ''], ['2026-11-30', 'd'],
    ]);
    expect(sessionOf(t.current)!.id).toBe('d');
    expect(sessionOf(t.compare)!.id).toBe('a');
  });
  it('compares top set and volume, warm-ups left out', () => {
    const t = trackDay(list, 'r1', 'push', weeks, 'previous');
    const now = sessionOf(t.current)!;
    const was = sessionOf(t.compare)!;
    expect(was).toMatchObject({ sets: 1, volume: 500 });
    expect(now).toMatchObject({ sets: 2, reps: 18, volume: 1030, minutes: 60 });
    expect(changeOf(now, was)).toEqual({ by: 'volume', dir: 'up', pct: 106 });
    expect(now.tops[0]).toMatchObject({ weightKg: 60, reps: 8 });
    expect(topDir(now.tops[0]!, was.tops[0]!)).toBe('up');
  });
  it('uses reps when there is no weight', () => {
    const bw = [workout('a', '2026-11-23', 'push', [set(null, 10)]), workout('b', '2026-11-30', 'push', [set(null, 8)])];
    const t = trackDay(bw, 'r1', 'push', trackWeeks(bw, routine, NOW, today), 'previous');
    expect(changeOf(sessionOf(t.current)!, sessionOf(t.compare)!)).toEqual({ by: 'reps', dir: 'down', pct: 20 });
  });
  it('compares with the first, best or a chosen week', () => {
    const l = [
      workout('a', '2026-11-09', 'push', [set(40, 10)]),
      workout('b', '2026-11-16', 'push', [set(90, 10)]),
      workout('c', '2026-11-23', 'push', [set(50, 10)]),
      workout('d', '2026-11-30', 'push', [set(60, 10)]),
    ];
    const w = trackWeeks(l, routine, NOW, today);
    const id = (against: 'first' | 'best' | 'week', weekFrom?: string) => sessionOf(trackDay(l, 'r1', 'push', w, against, weekFrom ? { weekFrom } : {}).compare)?.id;
    expect(id('first')).toBe('a');
    expect(id('best')).toBe('b');
    expect(id('week', '2026-11-23')).toBe('c');
    expect(id('week')).toBeUndefined();
  });
  it('keeps a renamed day by its id; a deleted day has no rows of its own but does not break the others', () => {
    const renamed = { ...routine, days: [day('push', 'Chest day')] };
    const w = trackWeeks(list, renamed, NOW, today);
    expect(trackDay(list, 'r1', 'push', w, 'previous').weeks.flatMap((x) => x.sessions.map((s) => s.id))).toEqual(['a', 'd']);
    expect(renamed.days.some((d) => d.id === 'pull')).toBe(false);
  });
  it('does not call the running week missed, stops at the last workout for a routine not in use, labels deload', () => {
    const l = [workout('a', '2026-11-23', 'push', [set(50, 10)]), workout('b', '2026-12-01', 'pull', [set(40, 10)])];
    const running = trackDay(l, 'r1', 'push', trackWeeks(l, routine, NOW, today), 'previous', { isDeload: (d) => d === '2026-11-23' });
    expect(running.weeks.map((w) => [w.sessions.length, w.deload])).toEqual([[1, true]]);
    expect(trackWeeks(l.slice(0, 1), routine, NOW)).toHaveLength(1);
    expect(trackDay([], 'r1', 'push', [], 'previous')).toEqual({ weeks: [] });
  });
});

describe('tracker pref and routes', () => {
  it('defaults and repairs a bad value', () => {
    expect(parseTrackerView(undefined)).toEqual(DEFAULT_TRACKER_VIEW);
    expect(parseTrackerView({ show: ['volume', 'x'], against: 'best', weeks: 99, weekFrom: 'no' })).toEqual({ show: ['volume'], against: 'best', weeks: 26 });
  });
  it('has both routes under routine_builder', () => {
    for (const p of ['/routine/:id/tracker', '/routine/:id/tracker/:dayId']) expect(ROUTES.find((r) => r.path === p)?.feature).toBe('routine_builder');
  });
});
