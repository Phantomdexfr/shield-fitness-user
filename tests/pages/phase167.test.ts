// Phase 167: pace, the preview's numbers (impossible budget, no history, undo) and saving a drafted day.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/app/flags', () => ({ resolveFeature: () => true }));

import { CARDIO_SEC, DEFAULT_TRIM_PREFS, fitSession, learnPace, withSets, type FitSource } from '../../src/shared/trim';
import type { Session, SessionItem, SetLog } from '../../src/shared/session';
import { commitDraft, draftDay, getSession, listSessions } from '../../src/data/repos/sessions';
import { putRoutine } from '../../src/data/repos/routines';
import type { Routine } from '../../src/shared/routine';

const item = (slug: string, order: number, sets = 4): SessionItem => ({ ref: { kind: 'lib', slug }, order, status: 'todo', sets: [], plan: { sets, repMin: 8, repMax: 12, restSec: 90 } });
const ses = (items: SessionItem[], id = 's'): Session => ({ id, clientId: id, startedAt: '2026-12-01T05:00:00.000Z', items });
const src = (items: SessionItem[], more: Partial<FitSource> = {}): FitSource => ({
  session: ses(items),
  kindOf: (r) => ({ compound: r.kind === 'lib' && ['bench', 'row'].includes(r.slug), cardio: r.kind === 'lib' && r.slug === 'bike' }),
  pace: { perRef: new Map(), all: null },
  cardioSec: new Map(),
  ctx: { signals: new Map(), marks: {}, prefs: DEFAULT_TRIM_PREFS, minSets: 1 },
  ...more,
});
const day = [item('bench', 0), item('row', 1), item('fly', 2)];

/** A finished workout: one set every `gap` seconds, 60 s rest before each. */
const worked = (id: string, gap: number, n = 6): Session => {
  const at = Date.parse('2026-11-01T05:00:00.000Z');
  const sets: SetLog[] = Array.from({ length: n }, (_, i) => ({ weightKg: 40, reps: 8, tag: 'normal', restSec: 60, doneAt: new Date(at + i * gap * 1000).toISOString() }));
  return { ...ses([{ ...item('bench', 0), sets }], id), endedAt: '2026-11-01T06:00:00.000Z' };
};

describe('pace', () => {
  it('needs 3 usable sessions, takes the rest off the gap', () => {
    expect(learnPace([worked('a', 100), worked('b', 100)]).all).toBeNull();
    const p = learnPace([worked('a', 100), worked('b', 100), worked('c', 100)]);
    expect(p.all).toBe(40);
    expect(p.perRef.get('bench')).toBe(40);
  });
  it('ignores long gaps, open sessions and short sessions', () => {
    const open = { ...worked('o', 100), endedAt: undefined };
    expect(learnPace([worked('a', 1300), worked('b', 100, 4), open, worked('c', 100)]).all).toBeNull();
  });
});

describe('preview', () => {
  it('no history: uses 45 s work plus rest, and changes nothing without a time', () => {
    const f = fitSession(src(day), null);
    expect(f.totalSec).toBe(12 * 135);
    expect(f).toMatchObject({ plannedSets: 12, todaySets: 12, fits: true, changed: false });
  });
  it('fits the minutes, cutting the accessory before the main lifts', () => {
    const f = fitSession(src(day), 23); // 1380 s = 10 sets
    expect(f.rows.map((r) => r.sets)).toEqual([4, 4, 2]);
    expect(f.rows[2]!.why).toBe('time');
    expect(f).toMatchObject({ fits: true, changed: true });
  });
  it('impossible budget: shortest plan shown, no exercise removed', () => {
    const f = fitSession(src(day), 5);
    expect(f.fits).toBe(false);
    expect(f.shortestSec).toBe(3 * 135);
    expect(f.rows.map((r) => r.sets)).toEqual([1, 1, 1]);
  });
  it('own numbers win and drop the reason; cardio and unplanned rows are counted, not cut', () => {
    const extra: SessionItem = { ref: { kind: 'lib', slug: 'curl' }, order: 1, status: 'todo', sets: [] };
    const f = fitSession(src([item('bike', 0, 1), extra]), 5);
    expect(f.rows.map((r) => [r.sets, r.fixed])).toEqual([[1, false], [3, true]]);
    expect(f.totalSec).toBe(CARDIO_SEC + 3 * 135);
    const mine = fitSession(src(day), 23, { 2: 3 });
    expect(mine.rows[2]).toMatchObject({ sets: 3 });
    expect(mine.rows[2]!.why).toBeUndefined();
    expect(mine.fits).toBe(false);
  });
  it('undo: a Cut is shown with its reason and goes back to the planned sets', () => {
    const cut = { ...item('fly', 0, 3), planFull: { sets: 4, repMin: 8, repMax: 12, restSec: 90 } };
    const source = src([cut]);
    expect(fitSession(source, null).rows[0]).toMatchObject({ planned: 4, sets: 3, why: 'phase' });
    expect(fitSession(source, null, { 0: 4 }).changed).toBe(false);
    const back = withSets(source.session, [4]).items[0]!;
    expect(back.plan!.sets).toBe(4);
    expect(back.planFull).toBeUndefined();
    expect(withSets(ses(day), [4, 4, 2]).items[2]).toMatchObject({ plan: { sets: 2 }, planFull: { sets: 4 } });
  });
});

describe('drafted day', () => {
  it('is saved only when started, with the chosen sets', async () => {
    await putRoutine({ id: 'r', client_id: 'r', name: 'R', active: true, scheduleMeta: { deloadWeeks: [] }, days: [{ id: 'd', name: 'D', targetMuscles: [], items: [{ ref: { kind: 'lib', slug: 'fly' }, sets: 4, repMin: 8, repMax: 12, restSec: 90 }] }] } as unknown as Routine);
    const draft = (await draftDay('r', 'd'))!;
    expect(await listSessions()).toEqual([]);
    const s = await commitDraft(draft, withSets(draft.session, [2]));
    expect((await getSession(s.id))!.items[0]).toMatchObject({ plan: { sets: 2 }, planFull: { sets: 4 } });
  });
});
