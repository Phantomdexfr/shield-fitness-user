// Phase 161: calendar grading (pure), week start, and the new History routes.
import { describe, expect, it } from 'vitest';
import { dayStats, gradeDays, monthGrid, type DayStat } from '../../src/shared/history';
import { ROUTES } from '../../src/app/routes';
import { parseHistoryView } from '../../src/data/repos/history';
import type { Session } from '../../src/shared/session';

const stat = (volume: number, sets = 10, minutes = 40): DayStat => ({ volume, sets, minutes });
const days = (...v: DayStat[]) => new Map(v.map((s, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, s]));
const last = (v: DayStat[], by: 'volume' | 'sets' | 'duration' = 'volume', limits?: [number, number, number]) => [...gradeDays(days(...v), { by, ...(limits ? { limits } : {}) }).values()].pop();
const base = [stat(1000), stat(2000), stat(3000), stat(4000)];

const session = (id: string, startedAt: string, sets: Array<Record<string, unknown>>): Session => ({
  id, clientId: id, startedAt, endedAt: new Date(Date.parse(startedAt) + 30 * 60000).toISOString(),
  items: [{ ref: { kind: 'lib', slug: 'bench' }, status: 'done', order: 0, sets: sets.map((s) => ({ weightKg: 50, reps: 10, tag: 'normal', doneAt: startedAt, ...s })) as never }],
});

describe('gradeDays', () => {
  it('is neutral with one day or fewer than 4 earlier days', () => {
    expect(last([stat(1000)])).toBe('trained');
    expect(last([...base.slice(0, 3), stat(9000)])).toBe('trained');
  });
  it('ranks against earlier days', () => {
    expect(last([...base, stat(500)])).toBe(1);
    expect(last([...base, stat(2500)])).toBe(2);
    expect(last([...base, stat(3500)])).toBe(3);
    expect(last([...base, stat(9000)])).toBe(4);
  });
  it('ties are moderate and one huge outlier does not flatten the rest', () => {
    expect(last(Array.from({ length: 5 }, () => stat(1000)))).toBe(2);
    expect(last([stat(1000), stat(2000), stat(3000), stat(999999), stat(3500)])).toBe(3);
  });
  it('falls back to sets, then duration, and uses own limits', () => {
    expect(last([stat(0, 5), stat(0, 6), stat(0, 7), stat(0, 8), stat(0, 20)])).toBe(4);
    expect(last([stat(0, 0, 10), stat(0, 0, 20), stat(0, 0, 30), stat(0, 0, 40), stat(0, 0, 5)])).toBe(1);
    expect(last([stat(6000)], 'volume', [3000, 6000, 10000])).toBe(2);
    expect(last([stat(1, 25)], 'sets', [8, 14, 20])).toBe(4);
  });
  it('ignores days older than 8 weeks', () => {
    const m = days(...base);
    m.set('2027-03-01', stat(9000));
    expect(gradeDays(m, { by: 'volume' }).get('2027-03-01')).toBe('trained');
  });
});

describe('dayStats', () => {
  it('splits at IST midnight, adds sessions of a day, skips warm-ups and cardio rows as sets', () => {
    const m = dayStats([
      session('a', '2026-12-01T18:00:00.000Z', [{}]), // 23:30 IST on the 1st
      session('b', '2026-12-01T19:00:00.000Z', [{}, { tag: 'warmup' }]), // 00:30 IST on the 2nd
      session('c', '2026-12-02T05:00:00.000Z', [{ weightKg: null, reps: null, distanceM: 2000 }]),
    ], () => 70);
    expect(m.get('2026-12-01')).toEqual({ volume: 500, sets: 1, minutes: 30 });
    expect(m.get('2026-12-02')).toEqual({ volume: 500, sets: 1, minutes: 60 });
  });
});

describe('calendar, prefs and routes', () => {
  it('monthGrid follows the week start', () => {
    // 1 Dec 2026 is a Tuesday
    expect(monthGrid('2026-12', new Map())[0]!.findIndex((c) => c.n === 1)).toBe(1);
    expect(monthGrid('2026-12', new Map(), 'sun')[0]!.findIndex((c) => c.n === 1)).toBe(2);
  });
  it('drops bad stored values', () => {
    expect(parseHistoryView({ by: 'x', limits: [3, 2, 1] })).toEqual({ open: 'calendar', grade: true, by: 'volume' });
  });
  it('registers month, week and day before /history/:id', () => {
    const paths = ROUTES.map((r) => r.path);
    for (const p of ['/history/month/:ym', '/history/week/:day', '/history/day/:day']) expect(paths.indexOf(p)).toBeGreaterThan(-1);
    expect(paths.indexOf('/history/day/:day')).toBeLessThan(paths.indexOf('/history/:id'));
  });
});
