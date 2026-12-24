// Phase 168: daily cardio. Rest day, ramp cap, budget inside / outside, and what a cardio-only session does not count for.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/app/flags', () => ({ resolveFeature: () => true }));

import { cardioFor, cardioMinutes, DEFAULT_CARDIO_PLAN, parseCardioPlan, startCardio, withFinisher, type CardioPlan } from '../../src/shared/cardioPlan';
import { DEFAULT_TRIM_PREFS, fitSession, type FitSource } from '../../src/shared/trim';
import { finish, lastFinished, repeatOf, swapItem, type Session } from '../../src/shared/session';
import { weekCounts } from '../../src/shared/progressSeries';
import { planWeeks } from '../../src/shared/recapPlayer';
import { toServerOps } from '../../src/shared/sync';
import { sessionFromWire, sessionToWire } from '../../src/data/local/chunks';
import { restCardio, beginCardio, writeCardioPlan } from '../../src/data/repos/cardio';
import { beginDay, finishSession, listSessions } from '../../src/data/repos/sessions';
import { readSessionDates } from '../../src/data/repos/schedule';
import { putRoutine } from '../../src/data/repos/routines';
import type { Routine } from '../../src/shared/routine';

const plan = (more: Partial<CardioPlan> = {}): CardioPlan => ({ ...DEFAULT_CARDIO_PLAN, on: true, ...more });
const MON = '2026-12-21';
const SUN = '2026-12-27';
const NOW = Date.parse('2026-12-21T05:00:00.000Z');

describe('which days', () => {
  it('rest day: offered only when rest days are on', () => {
    expect(cardioFor(plan(), SUN, false, false)).toBeNull();
    expect(cardioFor(plan({ restDays: true }), SUN, false, false)).toEqual({ minutes: 20, kind: 'rest' });
    expect(cardioFor(plan({ restDays: true, weekdays: [0] }), SUN, false, false)).toBeNull();
    expect(cardioFor(plan({ weekdays: [0], extraDays: [6] }), SUN, false, false)).toEqual({ minutes: 20, kind: 'extra' });
  });
  it('training day: finisher on the chosen weekdays; a Cut adds one while the plan is off', () => {
    expect(cardioFor(plan(), MON, true, false)?.kind).toBe('finisher');
    expect(cardioFor(plan({ weekdays: [2] }), MON, true, false)).toBeNull();
    expect(cardioFor(DEFAULT_CARDIO_PLAN, MON, true, false)).toBeNull();
    expect(cardioFor(DEFAULT_CARDIO_PLAN, MON, true, true)).toEqual({ minutes: 20, kind: 'finisher' });
    expect(cardioFor(DEFAULT_CARDIO_PLAN, SUN, false, true)).toBeNull();
  });
  it('ramp adds a step a week and stops at the cap', () => {
    const p = plan({ ramp: { on: true, stepMin: 5, capMin: 30, fromDay: MON } });
    expect(['2026-12-27', '2026-12-28', '2027-01-04', '2027-03-01', '2026-12-01'].map((d) => cardioMinutes(p, d))).toEqual([20, 25, 30, 30, 20]);
  });
  it('bad stored values fall back', () => {
    expect(parseCardioPlan({ minutes: 9999, weekdays: [1, 1, 9], ref: { kind: 'x' } })).toEqual({ ...DEFAULT_CARDIO_PLAN, weekdays: [1] });
  });
});

describe('time budget', () => {
  const lift: Session = { id: 's', clientId: 's', startedAt: '2026-12-21T05:00:00.000Z', items: [{ ref: { kind: 'lib', slug: 'fly' }, order: 0, status: 'todo', sets: [], plan: { sets: 4, repMin: 8, repMax: 12, restSec: 90 } }] };
  const src = (cardioOnTop: boolean): FitSource => ({
    session: withFinisher(lift, DEFAULT_CARDIO_PLAN.ref, 20), cardioOnTop,
    kindOf: () => ({ compound: false, cardio: false }), pace: { perRef: new Map(), all: null }, cardioSec: new Map(),
    ctx: { signals: new Map(), marks: {}, prefs: DEFAULT_TRIM_PREFS, minSets: 1 },
  });
  it('inside: the cardio takes its minutes and lifting is cut to fit', () => {
    const f = fitSession(src(false), 25); // 1500 s - 1200 cardio = 2 sets of 135 s
    expect(f.rows.map((r) => r.sets)).toEqual([2, 1]);
    expect(f).toMatchObject({ totalSec: 1470, plannedSets: 4, todaySets: 2, fits: true });
    expect(f.rows[1]!.cardioMin).toBe(20);
  });
  it('on top: lifting gets the whole time', () => {
    expect(fitSession(src(true), 25)).toMatchObject({ totalSec: 540, todaySets: 4, changed: false });
  });
});

describe('cardio-only sessions', () => {
  const c: Session = { ...startCardio('c', NOW, DEFAULT_CARDIO_PLAN.ref, 20, 'Cardio'), endedAt: '2026-12-21T05:30:00.000Z' };
  it('not in week counts, plan weeks or "repeat last"; repeating it keeps it cardio-only', () => {
    expect(weekCounts([c]).size).toBe(0);
    expect(planWeeks([c], null, NOW)).toEqual([]);
    expect(lastFinished([c])).toBeUndefined();
    expect(repeatOf(c, 'n', NOW)).toMatchObject({ cardioOnly: true, items: [{ cardioMin: 20 }] });
  });
  it('a swap keeps the minutes; repeat and leftovers drop the finisher', () => {
    const s = withFinisher({ id: 'w', clientId: 'w', startedAt: c.startedAt, items: [] }, DEFAULT_CARDIO_PLAN.ref, 20);
    expect(swapItem(s, 0, { ref: { kind: 'lib', slug: 'bike' } }).items[1]!.cardioMin).toBe(20);
    expect(repeatOf(s, 'n', NOW).items).toEqual([]);
    expect(finish(s, NOW, 'keep').leftover).toEqual([]);
  });
  it('the gym server does not get the flag; backup keeps flag and minutes', () => {
    const row = { ...c, client_id: c.id, updated_at: NOW };
    const ops = toServerOps('sessions', 'put', row as never);
    expect(ops[0]!.table).toBe('workout_sessions');
    expect(JSON.stringify(ops)).not.toContain('cardioOnly');
    const w = sessionToWire(row as never);
    expect(sessionFromWire(w.head, w.sets, w.cardio)).toMatchObject({ cardioOnly: true, items: [{ cardioMin: 20 }] });
  });
});

describe('on the device', () => {
  const routine: Routine = {
    id: 'r1', name: 'R', days: [{ id: 'd1', name: 'Push', targetMuscles: [], items: [{ ref: { kind: 'lib', slug: 'fly' }, sets: 3, repMin: 8, repMax: 12, restSec: 90 }] }],
  } as unknown as Routine;
  it('finisher on a routine day; rest-day cardio is offered once and does not count as trained', async () => {
    await putRoutine(routine);
    await writeCardioPlan(plan({ restDays: true }));
    const day = (await beginDay('r1', 'd1', NOW))!;
    expect(day.items.map((i) => i.cardioMin)).toEqual([undefined, 20]);

    const rest = NOW + 6 * 86400e3;
    expect(await restCardio(true, rest)).toBeNull();
    expect(await restCardio(false, rest)).toMatchObject({ minutes: 20, kind: 'rest' });
    const s = (await beginCardio('Cardio', rest))!;
    expect(s.cardioOnly).toBe(true);
    await finishSession(s, 'drop', rest + 1200e3);
    expect(await restCardio(false, rest)).toBeNull();
    expect(await readSessionDates()).toEqual([]);
    expect((await listSessions()).length).toBe(2);
  });
});
