// Phase 206: the comparison rules.
import { describe, expect, it } from 'vitest';
import { bestSets, bothDid, compareStart, sessionsBetween, sideTotals } from '../../src/shared/spectate/compare';
import type { Session } from '../../src/shared/session';

type S = { weightKg: number | null; reps: number; tag?: string };
const session = (id: string, day: string, sets: S[], slug = 'squat', ended = true): Session =>
  ({
    id, startedAt: `${day}T04:00:00.000Z`, ...(ended ? { endedAt: `${day}T05:00:00.000Z` } : {}),
    items: [{ ref: { kind: 'lib', slug }, status: 'done', order: 0, sets }],
  }) as unknown as Session;
const none = () => undefined;

describe('compare', () => {
  it('starts at the earliest day their copy has', () => {
    expect(compareStart(['2026-12-05', undefined, '2026-11-30', 'nonsense'])).toBe('2026-11-30');
    expect(compareStart([])).toBeNull();
  });

  it('keeps only finished workouts inside the period', () => {
    const all = [
      session('before', '2026-11-29', []), session('in', '2026-12-01', []),
      session('open', '2026-12-02', [], 'squat', false), session('after', '2026-12-28', []),
    ];
    expect(sessionsBetween(all, '2026-11-30', '2026-12-27').map((s) => s.id)).toEqual(['in']);
  });

  it('counts workouts a week, working sets and volume', () => {
    const list = [1, 2, 3, 4, 5, 6].map((n) =>
      session(String(n), `2026-12-0${n}`, [{ weightKg: 50, reps: 10 }, { weightKg: 20, reps: 10, tag: 'warmup' }]),
    );
    // 28 days = 4 weeks
    expect(sideTotals(list, [], '2026-11-30', '2026-12-27')).toEqual({ perWeek: 1.5, sets: 6, volumeKg: 3000 });
    // a period under a week is one week
    expect(sideTotals(list.slice(0, 2), [], '2026-12-26', '2026-12-27').perWeek).toBe(2);
    expect(sideTotals([], [], '2026-11-30', '2026-12-27')).toEqual({ perWeek: 0, sets: 0, volumeKg: 0 });
  });

  it('best set is the most lifted, then the most reps; warm-ups do not count', () => {
    const best = bestSets(
      [session('a', '2026-12-01', [{ weightKg: 60, reps: 8 }, { weightKg: 100, reps: 5, tag: 'warmup' }]), session('b', '2026-12-03', [{ weightKg: 60, reps: 10 }, { weightKg: 55, reps: 20 }])],
      [], none,
    );
    expect(best.get('squat')).toMatchObject({ weightKg: 60, reps: 10 });
  });

  it('on an assisted exercise less help is better, and the help is what is shown', () => {
    const best = bestSets([session('a', '2026-12-01', [{ weightKg: 30, reps: 8 }, { weightKg: 15, reps: 5 }], 'assisted-pull-up')], [{ day: '2026-12-01', kg: 70 }], none);
    expect(best.get('assisted-pull-up')).toMatchObject({ weightKg: 15, reps: 5, assisted: true, liftedKg: 55 });
  });

  it('lists only exercises both did', () => {
    const mine = bestSets([session('a', '2026-12-01', [{ weightKg: 60, reps: 8 }]), session('b', '2026-12-02', [{ weightKg: 9, reps: 8 }], 'curl')], [], none);
    const theirs = bestSets([session('c', '2026-12-01', [{ weightKg: 70, reps: 6 }])], [], none);
    expect(bothDid(mine, theirs).map((b) => [b.slug, b.mine.weightKg, b.theirs.weightKg])).toEqual([['squat', 60, 70]]);
  });
});
