// Phase 162: all-workouts search, routine / day filters, pages, opening view and route.
import { describe, expect, it } from 'vitest';
import { filterWorkouts, pageOf, routineChoices } from '../../src/shared/history';
import { parseHistoryView } from '../../src/data/repos/history';
import { ROUTES } from '../../src/app/routes';
import type { Session } from '../../src/shared/session';

const s = (id: string, routineId?: string, dayId?: string, dayName?: string): Session => ({
  id, clientId: id, startedAt: '2026-12-01T05:00:00.000Z', items: [],
  ...(routineId ? { routineId } : {}), ...(dayId ? { dayId } : {}), ...(dayName ? { dayName } : {}),
});
const list = [s('a', 'r1', 'd1', 'Push'), s('b', 'r1', 'd2', 'Pull'), s('c', 'r2', 'd1', 'Legs'), s('d'), s('e', 'r1', 'old', 'Arms')];
const names: Record<string, string[]> = { a: ['Push', 'Barbell Bench Press'], b: ['Pull', 'Lat Pulldown'], c: ['Legs', 'Leg Press', 'Biceps Curl'], d: ['Free workout'], e: ['Arms'] };
const ids = (q: string, routineId?: string, dayId?: string) => filterWorkouts(list, { q, ...(routineId ? { routineId } : {}), ...(dayId ? { dayId } : {}) }, (x) => names[x.id]!).map((x) => x.id);

describe('filterWorkouts', () => {
  it('searches workout and exercise names, any case and word order', () => {
    expect(ids('')).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(ids('  PUSH ')).toEqual(['a']);
    expect(ids('press bench')).toEqual(['a']);
    expect(ids('press')).toEqual(['a', 'c']);
    expect(ids('leg curl')).toEqual([]); // words must be in one name
    expect(ids('free')).toEqual(['d']);
  });
  it('filters by routine and routine day, together with the search', () => {
    expect(ids('', 'r1')).toEqual(['a', 'b', 'e']);
    expect(ids('', 'r1', 'd1')).toEqual(['a']); // r2 also has a d1
    expect(ids('pull', 'r1')).toEqual(['b']);
    expect(ids('legs', 'r1')).toEqual([]);
    expect(ids('', undefined, 'd1')).toHaveLength(5);
  });
});

describe('routineChoices', () => {
  it('uses current names and order, keeps removed days and deleted routines, skips unused ones', () => {
    const routines = [
      { id: 'r1', name: 'My PPL', days: [{ id: 'd2', name: 'Back day' }, { id: 'd1', name: 'Push' }, { id: 'd9', name: 'Never done' }] },
      { id: 'r3', name: 'Unused', days: [] },
    ];
    expect(routineChoices(list, routines)).toEqual([
      { id: 'r1', name: 'My PPL', days: [{ id: 'd2', name: 'Back day' }, { id: 'd1', name: 'Push' }, { id: 'old', name: 'Arms' }] },
      { id: 'r2', days: [{ id: 'd1', name: 'Legs' }] },
    ]);
  });
});

describe('pageOf', () => {
  it('pages 500+ workouts by 50 and clamps', () => {
    const many = Array.from({ length: 523 }, (_, i) => i);
    expect(pageOf(many, 0)).toMatchObject({ page: 0, pages: 11 });
    expect(pageOf(many, 0).items).toHaveLength(50);
    expect(pageOf(many, 10).items).toEqual(many.slice(500));
    expect(pageOf(many, 99).page).toBe(10);
    expect(pageOf(many, -1).page).toBe(0);
    expect(pageOf([], 3)).toEqual({ items: [], page: 0, pages: 1 });
  });
});

describe('opening view and route', () => {
  it('defaults to the calendar', () => {
    expect(parseHistoryView(undefined).open).toBe('calendar');
    expect(parseHistoryView({ open: 'list' }).open).toBe('list');
    expect(parseHistoryView({ open: 'x' }).open).toBe('calendar');
  });
  it('registers /history/all before /history/:id', () => {
    const paths = ROUTES.map((r) => r.path);
    expect(paths.indexOf('/history/all')).toBeGreaterThan(-1);
    expect(paths.indexOf('/history/all')).toBeLessThan(paths.indexOf('/history/:id'));
  });
});
