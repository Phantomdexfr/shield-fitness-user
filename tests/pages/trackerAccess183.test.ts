import { describe, expect, it } from 'vitest';
import { trackerPath } from '../../src/pages/history/trackerLink';
import { NO_LINKS, type DayLinks } from '../../src/shared/dayMatch';
import type { Routine } from '../../src/shared/routine';
import type { Session } from '../../src/shared/session';

const routine = (id: string, dayId: string, more: Partial<Routine> = {}) => ({ id, active: false, days: [{ id: dayId }], ...more }) as unknown as Routine;
const session = (more: Partial<Session> = {}) => ({ id: 's1', endedAt: '2026-12-24T10:00:00Z', routineId: 'a', dayId: 'd1', items: [], ...more }) as unknown as Session;
const free = session({ routineId: undefined, dayId: undefined });
const links: DayLinks = { groups: [{ id: 'g', members: ['f:s1', 'r:a:d1', 'r:b:d2'] }], no: [] };

describe('Phase 183: the tracker day of a workout', () => {
  const routines = [routine('a', 'd1'), routine('b', 'd2', { active: true })];

  it('opens the workout own day, even when another routine is active', () => {
    expect(trackerPath(session(), routines, links)).toBe('/routine/a/tracker/d1');
  });
  it('opens a combined day for a free workout, the active routine first', () => {
    expect(trackerPath(free, routines, links)).toBe('/routine/b/tracker/d2');
  });
  it('falls back to a combined day when the own routine is gone', () => {
    expect(trackerPath(session(), [routines[1]!], links)).toBe('/routine/b/tracker/d2');
  });
  it('is hidden for an unlinked free workout, a removed or archived day, cardio only and unfinished', () => {
    expect(trackerPath(free, routines, NO_LINKS)).toBeUndefined();
    expect(trackerPath(session({ dayId: 'gone' }), routines, NO_LINKS)).toBeUndefined();
    expect(trackerPath(session(), [routine('a', 'd1', { archived: true })], NO_LINKS)).toBeUndefined();
    expect(trackerPath(session({ cardioOnly: true }), routines, NO_LINKS)).toBeUndefined();
    expect(trackerPath(session({ endedAt: undefined }), routines, NO_LINKS)).toBeUndefined();
  });
});
