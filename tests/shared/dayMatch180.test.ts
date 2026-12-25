// Phase 180: similar-day matching and combined history. Fixtures: MILESTONE_18_PLAN section 4 and the table in 8.4.
import { describe, expect, it } from 'vitest';
import {
  combineDays, dayLabel, daySets, noKey, NO_LINKS, refuseDays, separateDay, suggestFor, groupOf,
  type DayLinks, type TrainDayId,
} from '../../src/shared/dayMatch';
import { earlierTops, exerciseHistory, sessionOf, sharedChange, trackGroup, type GroupTrackOptions } from '../../src/shared/tracker';
import type { Routine } from '../../src/shared/routine';
import type { Session, SessionItem, SetLog } from '../../src/shared/session';

const isCardio = (ref: string) => ref.includes('treadmill');
const set = (weightKg: number, reps = 10, more: Partial<SetLog> = {}): SetLog => ({ weightKg, reps, tag: 'normal', doneAt: '2026-11-01T05:00:00.000Z', ...more });
/** `bench` or `row|wide`; a second argument to `ex` gives its sets. */
const ex = (name: string, sets: SetLog[] = [set(50)], order = 0): SessionItem => {
  const [slug, variation] = name.split('|') as [string, string?];
  return { ref: { kind: 'lib', slug }, ...(variation ? { variation } : {}), status: 'done', sets, order };
};
/** A workout on `date` (YYYY-MM-DD). `at` = 'routine/day', or '' for a free one. */
const workout = (id: string, date: string, at: string, items: (string | SessionItem)[], more: Partial<Session> = {}): Session => {
  const [routineId, dayId] = at.split('/');
  return {
    id, clientId: id, startedAt: `${date}T05:00:00.000Z`, endedAt: `${date}T06:00:00.000Z`,
    ...(dayId ? { routineId: routineId!, dayId } : {}),
    items: items.map((it, i) => (typeof it === 'string' ? ex(it, [set(50)], i) : it)),
    ...more,
  };
};
const routine = (id: string, days: Record<string, string[]>): Routine => ({
  id, name: `Routine ${id}`, source: 'mine', daysPerWeek: 3, weekdays: [], splitStyle: 'custom', active: true,
  days: Object.entries(days).map(([d, names]) => ({
    id: d, name: `Day ${d}`, targetMuscles: [],
    items: names.map((slug) => ({ ref: { kind: 'lib' as const, slug }, sets: 3, repMin: 8, repMax: 12, restSec: 90 })),
  })),
});

const NOW: TrainDayId = 'r:new:a';
const OLD: TrainDayId = 'r:old:a';
const FIVE = ['a', 'b', 'c', 'd', 'e'];
const match = (mine: string[], theirs: string[], links: DayLinks = NO_LINKS, theirAt = 'old/a') =>
  suggestFor(NOW, daySets([workout('o', '2026-11-02', theirAt, theirs), workout('n', '2026-12-01', 'new/a', mine)], [], isCardio), links);

describe('match rule (8.4)', () => {
  it.each([
    ['copied routine, same 5', FIVE, FIVE, true],
    ['new routine, 4 of 5 kept, 1 swapped', ['a', 'b', 'c', 'd', 'x'], FIVE, true],
    ['3 of 5 kept, 2 swapped', ['a', 'b', 'c', 'x', 'y'], FIVE, false],
    ['boundary 3 of 5', ['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'e'], true],
    ['same name, different exercises', ['v', 'w', 'x', 'y', 'z'], FIVE, false],
    ['one-exercise day', ['a'], ['a'], false],
    ['variations stay separate', ['a|wide', 'b', 'c'], ['a|close', 'b', 'c'], false],
  ])('%s', (_name, mine, theirs, suggested) => {
    expect(match(mine, theirs)).toHaveLength(suggested ? 1 : 0);
  });

  it('lists what is shared and what only one side did', () => {
    expect(match(['a', 'b', 'c', 'd', 'x'], FIVE)).toEqual([
      { ids: [OLD], shared: ['a', 'b', 'c', 'd'], onlyAnchor: ['x'], onlyOther: ['e'] },
    ]);
  });
  it('a renamed day is one day, so there is no card', () => {
    const s = [workout('a', '2026-11-02', 'new/a', FIVE, { dayName: 'Push' }), workout('b', '2026-12-01', 'new/a', FIVE, { dayName: 'Chest' })];
    expect(suggestFor(NOW, daySets(s, [routine('new', { a: FIVE })], isCardio), NO_LINKS)).toEqual([]);
  });
  it('matching free workouts are one card', () => {
    const s = [workout('f1', '2026-11-02', '', ['a', 'b', 'c', 'd', 'x']), workout('f2', '2026-11-09', '', FIVE), workout('n', '2026-12-01', 'new/a', FIVE)];
    expect(suggestFor(NOW, daySets(s, [], isCardio), NO_LINKS).map((c) => c.ids)).toEqual([['f:f2', 'f:f1']]);
  });
  it('orders by ratio, then shared, then the latest workout', () => {
    const s = [
      workout('n', '2026-12-01', 'new/a', FIVE),
      workout('1', '2026-11-20', 'four/a', ['a', 'b', 'c', 'd']),
      workout('2', '2026-11-02', 'early/a', FIVE),
      workout('3', '2026-11-09', 'late/a', FIVE),
    ];
    expect(suggestFor(NOW, daySets(s, [], isCardio), NO_LINKS).map((c) => c.ids[0])).toEqual(['r:late:a', 'r:early:a', 'r:four:a']);
  });
  it('the weight, so also the unit shown, changes nothing', () => {
    const s = [workout('o', '2026-11-02', 'old/a', FIVE.map((k) => ex(k, [set(22.68)]))), workout('n', '2026-12-01', 'new/a', FIVE.map((k) => ex(k, [set(100)])))];
    expect(suggestFor(NOW, daySets(s, [], isCardio), NO_LINKS)).toEqual(match(FIVE, FIVE));
  });
});

describe('what a day is (8.3)', () => {
  it('a deleted routine still matches, named from the saved day name', () => {
    const s = [workout('o', '2026-11-02', 'gone/a', FIVE, { dayName: 'Old push' }), workout('n', '2026-12-01', 'new/a', FIVE)];
    expect(suggestFor(NOW, daySets(s, [routine('new', { a: FIVE })], isCardio), NO_LINKS)[0]!.ids).toEqual(['r:gone:a']);
    expect(dayLabel('r:gone:a', s, [])).toEqual({ day: 'Old push', date: '2026-11-02' });
  });
  it('an edited routine: the last 8 workouts decide, older ones keep their exercises', () => {
    const last8 = Array.from({ length: 8 }, (_, i) => workout(`w${i}`, `2026-11-${10 + i}`, 'new/a', ['a', ...(i < 3 ? ['x'] : []), ...(i >= 3 ? ['y'] : [])]));
    const all = [workout('first', '2026-11-01', 'new/a', ['a', 'z']), ...last8];
    expect([...daySets(all, [], isCardio).get(NOW)!].sort()).toEqual(['a', 'y']);
    const t = trackGroup(all, [NOW], 'previous', { routineId: 'new', dayId: 'a', weekStart: 'mon' });
    expect(exerciseHistory(t, 'x').map((p) => p.sessionId)).toEqual(['w0', 'w1', 'w2']);
  });
  it('a planned-only day uses its list and is never a candidate', () => {
    const s = [workout('o', '2026-11-02', 'old/a', FIVE)];
    const sets = daySets(s, [routine('new', { a: [...FIVE, 'treadmill'], b: FIVE })], isCardio);
    expect(sets.get(NOW)!.size).toBe(5);
    expect(suggestFor(NOW, sets, NO_LINKS).map((c) => c.ids)).toEqual([[OLD]]);
  });
  it('cardio, warm-ups and rest-day cardio do not count', () => {
    const s = [
      workout('a', '2026-11-02', 'old/a', [
        'a',
        ex('treadmill', [set(0, 0, { distanceM: 2000 })]),
        ex('w', [set(20, 10, { tag: 'warmup' })]),
        { ...ex('bike'), cardioMin: 10 },
      ]),
      workout('c', '2026-11-03', '', ['a'], { cardioOnly: true }),
    ];
    const sets = daySets(s, [], isCardio);
    expect([...sets.keys()]).toEqual([OLD]);
    expect([...sets.get(OLD)!]).toEqual(['a']);
  });
});

describe('links (8.6)', () => {
  const pair = [NOW, OLD];
  it('"Not the same" is remembered', () => {
    const links = refuseDays(NO_LINKS, NOW, [OLD]);
    expect(links.no).toEqual([noKey(OLD, NOW)]);
    expect(match(FIVE, FIVE, links)).toEqual([]);
  });
  it('Combine hides the card, Separate brings it back', () => {
    const combined = combineDays(NO_LINKS, pair, 'g1');
    expect(groupOf(NOW, combined)).toEqual(pair);
    expect(match(FIVE, FIVE, combined)).toEqual([]);
    const apart = separateDay(combined, OLD);
    expect(apart).toEqual({ groups: [], no: [] });
    expect(match(FIVE, FIVE, apart)).toHaveLength(1);
  });
  it('rows that share a member are one group, and Separate keeps the rest together', () => {
    const links: DayLinks = { groups: [{ id: 'g1', members: ['r:x:a', 'f:1'] }, { id: 'g2', members: ['f:1', 'f:2'] }], no: [] };
    expect(groupOf('f:2', links)).toEqual(['r:x:a', 'f:1', 'f:2']);
    expect(separateDay(links, 'f:1').groups).toEqual([{ id: 'g1', members: ['r:x:a', 'f:2'] }]);
  });
  it('a grouped candidate is one card with all its days, and a "no" against any of them hides it', () => {
    const links = combineDays(NO_LINKS, [OLD, 'r:older:a'], 'g1');
    expect(match(FIVE, FIVE, links)[0]!.ids).toEqual([OLD, 'r:older:a']);
    expect(match(FIVE, FIVE, { ...links, no: [noKey(NOW, 'r:older:a')] })).toEqual([]);
  });
});

describe('combined history (8.5)', () => {
  const opts: GroupTrackOptions = { routineId: 'new', dayId: 'a', weekStart: 'mon', today: '2026-12-02' };
  const list = [
    workout('o1', '2026-11-02', 'old/a', [ex('a', [set(40)]), ex('b', [set(30)]), ex('e', [set(90)])], { phase: { kind: 'deload', runId: null, week: 1 } }),
    workout('o2', '2026-11-09', 'old/a', [ex('a', [set(60)]), ex('b', [set(30)])]),
    workout('n1', '2026-11-23', 'new/a', [ex('a', [set(50)]), ex('x', [set(10)])]),
  ];
  const members: TrainDayId[] = [NOW, OLD];

  it('counts missed weeks only from the first week the viewed day was done', () => {
    const t = trackGroup(list, members, 'previous', opts);
    expect(t.weeks.map((w) => [w.from, w.sessions.map((s) => s.id).join()])).toEqual([['2026-11-02', 'o1'], ['2026-11-09', 'o2'], ['2026-11-23', 'n1']]);
    const later = trackGroup(list, members, 'previous', { ...opts, today: '2026-12-09' });
    expect(later.weeks.slice(-1).map((w) => [w.from, w.sessions.length])).toEqual([['2026-11-30', 0]]);
    expect(later.weeks).toHaveLength(4);
  });
  it('a new routine day starts with the earlier numbers', () => {
    const t = trackGroup(list.slice(0, 2), members, 'previous', opts);
    expect(sessionOf(t.current)!.id).toBe('o2');
    expect(t.weeks).toHaveLength(2);
  });
  it('compares only the exercises both workouts did and lists the others', () => {
    const t = trackGroup(list, members, 'previous', opts);
    const c = sharedChange(sessionOf(t.current)!, sessionOf(t.compare)!);
    expect(c).toMatchObject({ shared: ['a'], onlyNow: ['x'], onlyWas: ['b'], partial: true, now: { volume: 500 }, was: { volume: 600 } });
    expect(c.change).toEqual({ by: 'volume', dir: 'down', pct: 17 });
  });
  it('"best" is judged on shared exercises, not on total volume', () => {
    // o1 has the larger total (mostly `e`, which this week did not do); o2 was stronger on what both did.
    expect(sessionOf(trackGroup(list, members, 'best', opts).compare)!.id).toBe('o2');
  });
  it('each top set looks back to the last time that exercise was done', () => {
    const t = trackGroup(list, members, 'previous', opts);
    const was = earlierTops(t, 'n1');
    expect([...was.keys()]).toEqual(['a']);
    expect(was.get('a')).toMatchObject({ sessionId: 'o2', top: { weightKg: 60 } });
  });
  it('keeps the Deload label of the workout and of the marked week', () => {
    const t = trackGroup(list, members, 'first', { ...opts, isDeload: (d) => d === '2026-11-23' });
    expect(sessionOf(t.compare)!.phase).toBe('deload');
    expect(t.weeks.map((w) => w.deload)).toEqual([false, false, true]);
  });
  it('separated days leave the history', () => {
    const t = trackGroup(list, [NOW], 'previous', opts);
    expect(t.weeks[0]!.sessions.map((s) => s.id)).toEqual(['n1']);
  });
});
