// Phase 129 verify: the recap data engine. One named test per data row of the plan section 4.5 edge-case table, the plan-week rule
// (owner answer 5) with IST boundaries, load share maths, advice for the latest training only, and "no clock inside the module".
// The player rows of that table (female figure, no WebGL, low power, data saver, reduced motion, backgrounded) belong to Phase 130.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildRecap, planWeeks, type RecapExercise, type RecapInput, type RecapScope } from '../../src/shared/recapPlayer';
import { buildTaxonomy } from '../../src/shared/muscles';
import { kgToLb } from '../../src/shared/units';
import type { Routine } from '../../src/shared/routine';
import type { Session, SessionItem, SetLog } from '../../src/shared/session';

const tax = buildTaxonomy([
  { id: 'chest', parent: 'chest' }, { id: 'upper_chest', parent: 'chest' }, { id: 'lower_chest', parent: 'chest' },
  { id: 'triceps', parent: 'triceps' }, { id: 'quads', parent: 'quads' }, { id: 'glutes', parent: 'glutes' },
  { id: 'hamstrings', parent: 'hamstrings' }, { id: 'biceps', parent: 'biceps' }, { id: 'lats', parent: 'lats' }, { id: 'front_delts', parent: 'front_delts' },
]);

const EX: Record<string, RecapExercise> = {
  bench: { name: 'Bench press', weights: { upper_chest: 1, lower_chest: 0.6, triceps: 0.3, front_delts: 0.3 } },
  squat: { name: 'Squat', weights: { quads: 1, glutes: 0.6, hamstrings: 0.3 } },
  curl: { name: 'Dumbbell curl', weights: { biceps: 1 }, loadMode: 'per_hand' },
  'curl-total': { name: 'Machine curl', weights: { biceps: 1 }, loadMode: 'total' },
  pushup: { name: 'Push-up', weights: { lower_chest: 1, triceps: 0.6 }, kind: 'bodyweight', bwFraction: 0.5 },
  'assisted-pull-up': { name: 'Assisted pull-up', weights: { lats: 1, biceps: 0.6 }, kind: 'assisted' },
  plank: { name: 'Plank', weights: { glutes: 0.6 }, kind: 'timed' },
  farmers: { name: 'Farmers carry', weights: { biceps: 0.3 }, kind: 'carry' },
  treadmill: { name: 'Treadmill', weights: { quads: 0.3 }, kind: 'cardio' },
  'band-row': { name: 'Band row', weights: { lats: 1 }, kind: 'band' },
  stretch: { name: 'Hamstring stretch', weights: { hamstrings: 1 }, kind: 'mobility' },
};

const iso = (ms: number): string => new Date(ms).toISOString();
const set = (kg: number | null, reps: number | null, extra: Partial<SetLog> = {}): SetLog => ({ weightKg: kg, reps, tag: 'normal', doneAt: '', ...extra });
const item = (slug: string, sets: SetLog[], status: SessionItem['status'] = 'done', order = 0): SessionItem => ({ ref: { kind: 'lib', slug }, status, sets, order });
/** 10:00 IST on the given UTC start; 1 h long; sets are stamped 10 min in. */
function mk(id: string, start: string, items: SessionItem[], extra: Partial<Session> = {}): Session {
  const a = Date.parse(start);
  return {
    id, clientId: id, startedAt: start, endedAt: iso(a + 3_600_000), ...extra,
    items: items.map((it, i) => ({ ...it, order: i, sets: it.sets.map((s) => ({ ...s, doneAt: s.doneAt || iso(a + 600_000) })) })),
  };
}
// 2026-12-07 is a Monday (IST). 04:30Z = 10:00 IST.
const MON = '2026-12-07T04:30:00.000Z';
const TUE = '2026-12-08T04:30:00.000Z';
const WED = '2026-12-09T04:30:00.000Z';
const FRI = '2026-12-11T04:30:00.000Z';
const NOW_SAT = Date.parse('2026-12-12T06:00:00.000Z');

const day = (id: string, name: string, targetMuscles: string[], n = 2): Routine['days'][number] => ({
  id, name, targetMuscles, items: Array.from({ length: n }, () => ({ ref: { kind: 'lib', slug: 'bench' }, sets: 3, repMin: 8, repMax: 10, restSec: 90 })),
});
const ROUTINE: Routine = {
  id: 'r1', name: 'PPL', source: 'mine', daysPerWeek: 3, weekdays: [], splitStyle: 'ppl', active: true,
  days: [day('push', 'Push', ['chest']), day('pull', 'Pull', ['lats', 'biceps']), day('legs', 'Legs', ['quads', 'glutes'])],
};

function run(scope: RecapScope, sessions: Session[], extra: Partial<RecapInput> = {}) {
  return buildRecap({ scope, sessions, exercises: EX, taxonomy: tax, now: NOW_SAT, ...extra });
}
const ofSession = (s: Session, sessions: Session[] = [s], extra: Partial<RecapInput> = {}) => run({ kind: 'session', id: s.id }, sessions, extra);
const BW = [{ day: '2026-12-01', kg: 80 }];

describe('edge-case table 4.5: bodyweight', () => {
  it('counts a bodyweight fraction plus added weight', () => {
    const s = mk('a', MON, [item('pushup', [set(null, 10), set(null, 10)])]);
    const r = ofSession(s, [s], { bodyReadings: BW });
    // 0.5 x 80 kg = 40 kg a rep, 20 reps
    expect(r.totals.volumeKg).toBe(800);
    expect(r.stops.find((m) => m.id === 'lower_chest')?.loadKg).toBe(800);
    expect(r.stops.find((m) => m.id === 'triceps')?.loadKg).toBe(480);
    const added = mk('b', MON, [item('pushup', [set(10, 10)])]);
    expect(ofSession(added, [added], { bodyReadings: BW }).totals.volumeKg).toBe(500); // (40 + 10) x 10
  });
  it('shows reps and no kg when bodyweight is unknown', () => {
    const s = mk('a', MON, [item('pushup', [set(null, 10), set(null, 10)])]);
    const r = ofSession(s);
    expect(r.totals.volumeKg).toBe(0);
    expect(r.totals.reps).toBe(20);
    expect(r.exercises[0]?.repsOnly).toBe(true);
    const chest = r.stops.find((m) => m.id === 'lower_chest');
    expect(chest?.sets).toBe(2);
    expect(chest?.reps).toBe(20);
    expect(chest?.loadKg).toBe(0);
    expect(chest?.share).toBe(0);
  });
});

describe('edge-case table 4.5: assisted', () => {
  it('uses bodyweight minus assist, and less assist is more load', () => {
    const more = mk('a', MON, [item('assisted-pull-up', [set(30, 8)])]);
    const less = mk('b', MON, [item('assisted-pull-up', [set(20, 8)])]);
    expect(ofSession(more, [more], { bodyReadings: BW }).totals.volumeKg).toBe(400); // (80 - 30) x 8
    expect(ofSession(less, [less], { bodyReadings: BW }).totals.volumeKg).toBe(480); // (80 - 20) x 8
    expect(ofSession(more, [more], { bodyReadings: BW }).stops.find((m) => m.id === 'biceps')?.loadKg).toBe(240); // x 0.6
  });
  it('falls back to 70 kg with no bodyweight and says so', () => {
    const s = mk('a', MON, [item('assisted-pull-up', [set(30, 8)])]);
    const r = ofSession(s);
    expect(r.totals.volumeKg).toBe(320); // (70 - 30) x 8
    expect(r.exercises[0]?.bodyEstimated).toBe(true);
  });
});

describe('edge-case table 4.5: dumbbells', () => {
  it('counts the logged weight per hand (twice the load), the same as the badges', () => {
    const s = mk('a', MON, [item('curl', [set(12.5, 10)])]);
    const r = ofSession(s);
    expect(r.dumbbells).toBe('per_hand');
    expect(r.totals.volumeKg).toBe(250); // 2 x 12.5 x 10
    const t = mk('b', MON, [item('curl-total', [set(12.5, 10)])]);
    expect(ofSession(t).totals.volumeKg).toBe(125);
  });
});

describe('edge-case table 4.5: holds and carries', () => {
  it('shows time, a carry also shows its weight, and neither adds kg', () => {
    const s = mk('a', MON, [item('plank', [set(null, null, { seconds: 60 }), set(null, null, { seconds: 45 })]), item('farmers', [set(40, null, { seconds: 30 })])]);
    const r = ofSession(s);
    expect(r.holds).toEqual({ seconds: 105, carrySeconds: 30, carryTopKg: 40 });
    expect(r.totals.volumeKg).toBe(0);
    expect(r.exercises.find((e) => e.ref === 'farmers')?.topKg).toBe(40);
    expect(r.stops.find((m) => m.id === 'glutes')).toMatchObject({ sets: 2, seconds: 105, loadKg: 0 });
  });
});

describe('edge-case table 4.5: cardio', () => {
  it('shows minutes, distance and incline, and never adds to kg or to a muscle', () => {
    const s = mk('a', MON, [item('bench', [set(60, 5)]), item('treadmill', [set(null, null, { seconds: 1200, distanceM: 3000, incline: 4, calories: 210 })])]);
    const r = ofSession(s);
    expect(r.cardio).toEqual({ minutes: 20, distanceM: 3000, maxIncline: 4, calories: 210 });
    expect(r.totals.volumeKg).toBe(300);
    expect(r.totals.workingSets).toBe(1);
    expect(r.stops.some((m) => m.id === 'quads')).toBe(false);
  });
});

describe('edge-case table 4.5: bands and mobility', () => {
  it('bands give sets and no kg; mobility gives sets and time and tires no muscle', () => {
    const s = mk('a', MON, [item('band-row', [set(null, 15), set(null, 15), set(null, 15)]), item('stretch', [set(null, null, { seconds: 30 }), set(null, null, { seconds: 30 })])]);
    const r = ofSession(s, [s], { now: Date.parse(MON) + 7_200_000 });
    expect(r.totals.volumeKg).toBe(0);
    expect(r.totals.workingSets).toBe(3);
    expect(r.stops.find((m) => m.id === 'lats')).toMatchObject({ sets: 3, loadKg: 0 });
    expect(r.mobility).toEqual({ sets: 2, seconds: 60 });
    expect(r.stops.some((m) => m.id === 'hamstrings')).toBe(false);
    expect(r.advice?.some((a) => a.id === 'hamstrings')).toBe(false);
  });
});

describe('edge-case table 4.5: warm-ups and skipped', () => {
  it('leaves out warm-up and drop sets and counts a skipped item that has no set', () => {
    const s = mk('a', MON, [
      item('bench', [set(20, 10, { tag: 'warmup' }), set(60, 5), set(40, 8, { tag: 'drop' })]),
      item('squat', [], 'skipped'),
    ]);
    const r = ofSession(s);
    expect(r.totals.workingSets).toBe(1);
    expect(r.totals.volumeKg).toBe(300);
    expect(r.skippedExercises).toBe(1);
  });
  it('still counts the working sets logged on an item that was skipped afterwards (the work was done)', () => {
    const s = mk('a', MON, [item('squat', [set(100, 5), set(100, 5)], 'skipped')]);
    expect(ofSession(s).totals.workingSets).toBe(2);
  });
});

describe('edge-case table 4.5: cardio-only or one-set session', () => {
  it('a cardio-only session is a short valid recap', () => {
    const s = mk('a', MON, [item('treadmill', [set(null, null, { seconds: 600 })])]);
    const r = ofSession(s);
    expect(r.status).toBe('ok');
    expect(r.shortRecap).toBe(true);
    expect(r.stops).toEqual([]);
    expect(r.untouched).toEqual([]);
    expect(r.cardio.minutes).toBe(10);
  });
  it('a one-set session is a short valid recap with its muscles', () => {
    const s = mk('a', MON, [item('bench', [set(60, 5)])]);
    const r = ofSession(s);
    expect(r.status).toBe('ok');
    expect(r.shortRecap).toBe(true);
    expect(r.stops.map((m) => m.id)).toEqual(['upper_chest', 'lower_chest', 'front_delts', 'triceps']);
    expect(r.untouched).toContain('quads');
  });
});

describe('edge-case table 4.5: empty day or week', () => {
  it('has status empty (no Play button) for a day, a week and a session with nothing', () => {
    const s = mk('a', MON, [item('bench', [set(60, 5)])]);
    expect(run({ kind: 'day', day: '2026-12-08' }, [s]).status).toBe('empty');
    expect(run({ kind: 'week', day: '2026-12-21' }, [s]).status).toBe('empty');
    expect(run({ kind: 'session', id: 'nope' }, [s]).status).toBe('empty');
    expect(run({ kind: 'day', day: '2026-12-07' }, []).status).toBe('empty');
  });
  it('ignores an open session', () => {
    const open: Session = { ...mk('o', MON, [item('bench', [set(60, 5)])]), endedAt: undefined };
    expect(run({ kind: 'day', day: '2026-12-07' }, [open]).status).toBe('empty');
  });
});

describe('edge-case table 4.5: plan week not finished yet', () => {
  const push = mk('p', MON, [item('bench', [set(60, 5)])], { routineId: 'r1', dayId: 'push' });
  const pull = mk('q', WED, [item('band-row', [set(null, 10)])], { routineId: 'r1', dayId: 'pull' });
  it('is not_finished until the last plan day is logged', () => {
    const r = run({ kind: 'week', day: '2026-12-07' }, [push, pull], { routine: ROUTINE });
    expect(r.status).toBe('not_finished');
    expect(r.stops).toEqual([]);
    expect(r.sessionIds).toEqual(['p', 'q']);
    // a day replay of the same week is still playable
    expect(run({ kind: 'day', day: '2026-12-07' }, [push, pull], { routine: ROUTINE }).status).toBe('ok');
  });
  it('closes on the IST day the last plan day is logged, and later sessions start a new week', () => {
    const legs = mk('l', FRI, [item('squat', [set(100, 5)])], { routineId: 'r1', dayId: 'legs' });
    const later = mk('n', '2026-12-11T12:00:00.000Z', [item('bench', [set(60, 5)])], { routineId: 'r1', dayId: 'push' }); // same IST day: stays in
    const next = mk('m', '2026-12-12T04:30:00.000Z', [item('bench', [set(60, 5)])], { routineId: 'r1', dayId: 'push' }); // next day: new week
    const all = [push, pull, legs, later, next];
    const r = run({ kind: 'week', day: '2026-12-09' }, all, { routine: ROUTINE });
    expect(r.status).toBe('ok');
    expect(r.week?.closedBy).toBe('plan');
    expect(r.from).toBe('2026-12-07');
    expect(r.to).toBe('2026-12-11');
    expect(r.sessionIds).toEqual(['p', 'q', 'l', 'n']);
    const weeks = planWeeks(all, ROUTINE, NOW_SAT);
    expect(weeks.map((w) => [w.from, w.to, w.closedBy])).toEqual([['2026-12-07', '2026-12-11', 'plan'], ['2026-12-12', '2026-12-18', 'open']]);
  });
});

describe('edge-case table 4.5: skipped plan day', () => {
  it('closes at the 7-day cap and lists the skipped day and its muscles as missed', () => {
    const push = mk('p', MON, [item('bench', [set(60, 5)])], { routineId: 'r1', dayId: 'push' });
    const pull = mk('q', TUE, [item('band-row', [set(null, 10)])], { routineId: 'r1', dayId: 'pull' });
    const after = Date.parse('2026-12-14T06:00:00.000Z'); // the 8th day
    const r = run({ kind: 'week', day: '2026-12-07' }, [push, pull], { routine: ROUTINE, now: after });
    expect(r.status).toBe('ok');
    expect(r.week?.closedBy).toBe('cap');
    expect(r.from).toBe('2026-12-07');
    expect(r.to).toBe('2026-12-13');
    expect(r.week?.missedDays).toEqual([{ id: 'legs', name: 'Legs' }]);
    expect(r.missedMuscles).toEqual(expect.arrayContaining(['quads', 'glutes']));
    expect(r.days).toHaveLength(7);
  });
  it('is still open on the 7th day, and a session on the 8th day starts a new week', () => {
    const push = mk('p', MON, [item('bench', [set(60, 5)])], { routineId: 'r1', dayId: 'push' });
    const eighth = mk('e', '2026-12-14T04:30:00.000Z', [item('bench', [set(60, 5)])], { routineId: 'r1', dayId: 'push' });
    const lastDay = Date.parse('2026-12-13T12:00:00.000Z');
    expect(planWeeks([push], ROUTINE, lastDay)[0]?.finished).toBe(false);
    expect(planWeeks([push], ROUTINE, lastDay + 86_400_000)[0]).toMatchObject({ finished: true, closedBy: 'cap' });
    expect(planWeeks([push, eighth], ROUTINE, NOW_SAT + 7 * 86_400_000).map((w) => w.from)).toEqual(['2026-12-07', '2026-12-14']);
  });
  it('free workouts sit in the week but do not tick a plan day', () => {
    const free = mk('f', MON, [item('bench', [set(60, 5)])]);
    const w = planWeeks([free], ROUTINE, NOW_SAT)[0];
    expect(w?.missedDays).toHaveLength(3);
  });
});

describe('week boundaries in IST (no routine: Monday to Sunday)', () => {
  it('puts 00:30 IST Monday in the new week and 23:30 IST Sunday in the old one', () => {
    const sunLate = mk('a', '2026-12-06T18:00:00.000Z', [item('bench', [set(60, 5)])]); // Sun 6 Dec 23:30 IST
    const monEarly = mk('b', '2026-12-06T19:00:00.000Z', [item('bench', [set(60, 5)])]); // Mon 7 Dec 00:30 IST
    const sunEnd = mk('c', '2026-12-13T18:00:00.000Z', [item('bench', [set(60, 5)])]); // Sun 13 Dec 23:30 IST
    const monNext = mk('d', '2026-12-13T18:31:00.000Z', [item('bench', [set(60, 5)])]); // Mon 14 Dec 00:01 IST
    const weeks = planWeeks([sunLate, monEarly, sunEnd, monNext], null, Date.parse('2026-12-21T06:00:00.000Z'));
    expect(weeks.map((w) => [w.from, w.to, w.sessionIds.join(',')])).toEqual([
      ['2026-11-30', '2026-12-06', 'a'], ['2026-12-07', '2026-12-13', 'b,c'], ['2026-12-14', '2026-12-20', 'd'],
    ]);
    expect(weeks.every((w) => w.kind === 'calendar' && w.finished)).toBe(true);
  });
  it('the current Monday to Sunday week is playable while it runs', () => {
    const s = mk('a', MON, [item('bench', [set(60, 5)])]);
    const r = run({ kind: 'week', day: '2026-12-09' }, [s]);
    expect(r.status).toBe('ok');
    expect(r.week).toMatchObject({ kind: 'calendar', closedBy: 'calendar' });
  });
  it('a routine with no days falls back to Monday to Sunday', () => {
    const s = mk('a', MON, [item('bench', [set(60, 5)])]);
    expect(planWeeks([s], { ...ROUTINE, days: [] }, NOW_SAT)[0]?.kind).toBe('calendar');
  });
});

describe('edge-case table 4.5: several sessions a day', () => {
  it('merges them into one day recap, while a session recap stays alone', () => {
    const am = mk('am', MON, [item('bench', [set(60, 5)])]);
    const pm = mk('pm', '2026-12-07T12:30:00.000Z', [item('bench', [set(60, 5)]), item('squat', [set(100, 5)])]);
    const d = run({ kind: 'day', day: '2026-12-07' }, [am, pm]);
    expect(d.totals).toMatchObject({ sessions: 2, workingSets: 3, volumeKg: 1100, minutes: 120 });
    expect(d.days).toHaveLength(1);
    expect(d.days[0]).toMatchObject({ sessions: 2, share: 1 });
    expect(ofSession(am, [am, pm]).totals.workingSets).toBe(1);
  });
});

describe('edge-case table 4.5: custom or later-deleted exercise', () => {
  it('uses stored picks when given, else lists it as not mapped (sets count, muscles do not)', () => {
    const s = mk('a', MON, [
      { ref: { kind: 'custom', id: 'abc' }, status: 'done', order: 0, sets: [set(30, 10, { doneAt: iso(Date.parse(MON)) })] },
      item('bench', [set(60, 5)]),
    ]);
    const gone = ofSession(s);
    expect(gone.notMapped).toEqual(['custom:abc']);
    expect(gone.totals.workingSets).toBe(2);
    expect(gone.stops.some((m) => m.id === 'biceps')).toBe(false);
    const stored = ofSession(s, [s], { exercises: { ...EX, 'custom:abc': { name: 'My cable curl', weights: { biceps: 1 } } } });
    expect(stored.notMapped).toEqual([]);
    expect(stored.stops.find((m) => m.id === 'biceps')?.loadKg).toBe(300);
  });
});

describe('edge-case table 4.5: edited or deleted history', () => {
  it('is computed fresh from the sessions given, so an edit or a delete shows at once', () => {
    const a = mk('a', MON, [item('bench', [set(60, 5)])]);
    const b = mk('b', TUE, [item('bench', [set(60, 5)])]);
    const before = run({ kind: 'week', day: '2026-12-07' }, [a, b]);
    expect(before.totals.volumeKg).toBe(600);
    const edited = mk('a', MON, [item('bench', [set(100, 5)])]);
    expect(run({ kind: 'week', day: '2026-12-07' }, [edited, b]).totals.volumeKg).toBe(800);
    expect(run({ kind: 'week', day: '2026-12-07' }, [b]).totals.volumeKg).toBe(300);
  });
});

describe('load share maths', () => {
  const s = mk('a', MON, [item('bench', [set(60, 10), set(60, 8)]), item('squat', [set(100, 5)])]);
  it('is the sum of load x reps x muscle weight, ranked, with shares that add to 1', () => {
    const r = ofSession(s);
    const byId = Object.fromEntries(r.stops.map((m) => [m.id, m]));
    expect(byId.upper_chest?.loadKg).toBe(1080); // 60 x 18 x 1
    expect(byId.lower_chest?.loadKg).toBe(648); // x 0.6
    expect(byId.quads?.loadKg).toBe(500);
    expect(byId.glutes?.loadKg).toBe(300);
    expect(byId.hamstrings?.loadKg).toBe(150); // 0.3 counts: it is the minimum weight
    expect(r.stops[0]?.id).toBe('upper_chest');
    expect(r.stops.map((m) => m.rank)).toEqual(r.stops.map((_, i) => i + 1));
    expect(r.stops.reduce((a, m) => a + m.share, 0)).toBeCloseTo(1, 2);
    expect(r.label).toBe('estimated');
    expect(byId.upper_chest?.exercises).toEqual([{ ref: 'bench', name: 'Bench press', sets: 2 }]);
  });
  it('ignores a muscle weight under 0.3', () => {
    const r = ofSession(s, [s], { exercises: { ...EX, bench: { name: 'Bench press', weights: { upper_chest: 1, triceps: 0.29 } } } });
    expect(r.stops.some((m) => m.id === 'triceps')).toBe(false);
  });
  it('shows the display unit', () => {
    const r = ofSession(s, [s], { unit: 'lb' });
    expect(r.unit).toBe('lb');
    expect(r.stops[0]?.load).toBe(kgToLb(1080));
    expect(r.totals.volume).toBe(kgToLb(1580));
    expect(r.totals.volumeKg).toBe(1580);
  });
  it('keeps the top muscles as stops and groups the rest', () => {
    const r = ofSession(s, [s], { maxStops: 2 });
    expect(r.stops.map((m) => m.id)).toEqual(['upper_chest', 'lower_chest']);
    expect(r.grouped?.ids).toEqual(['quads', 'front_delts', 'triceps', 'glutes', 'hamstrings']); // ties on load and sets go by id
    expect(r.grouped?.sets).toBe(7);
    expect(ofSession(s).grouped).toBeNull();
  });
  it('lists the tracked muscles nobody worked as untouched', () => {
    const r = ofSession(s);
    expect(r.untouched).toEqual(['biceps', 'lats']);
  });
});

describe('records', () => {
  it('lists the records a session sets against earlier finished sessions, in the display unit', () => {
    const first = mk('a', MON, [item('bench', [set(60, 5)])]);
    const second = mk('b', TUE, [item('bench', [set(65, 5)])]);
    const r = ofSession(second, [first, second]);
    const w = r.records.find((x) => x.metric === 'weight');
    expect(w).toMatchObject({ ref: 'bench', name: 'Bench press', value: 65, previous: 60 });
    expect(r.stops.find((m) => m.id === 'upper_chest')?.records.some((x) => x.metric === 'weight')).toBe(true);
    expect(r.stops.find((m) => m.id === 'triceps')?.records).toEqual([]); // weight 0.3 is not primary
    const lb = ofSession(second, [first, second], { unit: 'lb' });
    expect(lb.records.find((x) => x.metric === 'weight')?.value).toBe(kgToLb(65));
    expect(ofSession(first, [first, second]).records).toEqual([]);
  });
});

describe('week extras', () => {
  it('shows the day strip, per-day contribution and the change from the previous week', () => {
    const w1 = mk('w1', '2026-11-30T04:30:00.000Z', [item('bench', [set(60, 10)])]); // 600 kg
    const w2a = mk('w2a', MON, [item('bench', [set(60, 10)])]); // 600
    const w2b = mk('w2b', WED, [item('squat', [set(100, 6)])]); // 600
    const r = run({ kind: 'week', day: '2026-12-09' }, [w1, w2a, w2b]);
    expect(r.days.map((d) => d.day)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    expect(r.days[0]).toMatchObject({ sessions: 1, volumeKg: 600, share: 0.5, topMuscles: ['upper_chest', 'lower_chest', 'front_delts'] });
    expect(r.days[1]).toMatchObject({ sessions: 0, volumeKg: 0, share: 0 });
    expect(r.change).toMatchObject({ from: '2026-11-30', to: '2026-12-06', sessions: 1, sessionsDelta: 1, setsDelta: 1, volumeDeltaKg: 600, volumePct: 100 });
    expect(r.change?.muscles[0]).toEqual({ id: 'quads', deltaKg: 600 });
    expect(r.missedMuscles).toEqual([]);
  });
  it('lists last week\u2019s muscles that this week missed', () => {
    const w1 = mk('w1', '2026-11-30T04:30:00.000Z', [item('squat', [set(100, 5)]), item('band-row', [set(null, 10)])]);
    const w2 = mk('w2', MON, [item('bench', [set(60, 5)])]);
    const r = run({ kind: 'week', day: '2026-12-07' }, [w1, w2]);
    expect(r.missedMuscles).toEqual(expect.arrayContaining(['quads', 'glutes', 'hamstrings', 'lats']));
    expect(r.missedMuscles).not.toContain('upper_chest');
  });
  it('has no change when the previous week is empty', () => {
    const w2 = mk('w2', MON, [item('bench', [set(60, 5)])]);
    expect(run({ kind: 'week', day: '2026-12-07' }, [w2]).change).toBeNull();
  });
  it('compares a plan week with the previous plan week', () => {
    const rt: Routine = { ...ROUTINE, days: [ROUTINE.days[0] as Routine['days'][number]] };
    const a = mk('a', '2026-11-23T04:30:00.000Z', [item('bench', [set(50, 10)])], { dayId: 'push' });
    const b = mk('b', MON, [item('bench', [set(60, 10)])], { dayId: 'push' });
    const r = run({ kind: 'week', day: '2026-12-07' }, [a, b], { routine: rt });
    expect(r.change).toMatchObject({ from: '2026-11-23', to: '2026-11-23', volumeDeltaKg: 100, volumePct: 20 });
  });
});

describe('advice and the next routine day (latest training only)', () => {
  const squat = mk('s', MON, [item('squat', [set(100, 5)])], { routineId: 'r1', dayId: 'legs' });
  const setAt = Date.parse(squat.items[0]?.sets[0]?.doneAt ?? '');
  it('gives Rest / Light / Ready from the recovery clock at the next day', () => {
    const curlToo = mk('s', MON, [item('squat', [set(100, 5)]), item('curl', [set(10, 10)])], { dayId: 'legs' });
    const at = Date.parse(curlToo.items[0]?.sets[0]?.doneAt ?? '');
    const r = ofSession(curlToo, [curlToo], { now: at + 1 * 3_600_000 }); // clock reads 25 h after the sets
    const by = Object.fromEntries((r.advice ?? []).map((a) => [a.id, a.advice]));
    expect(r.latest).toBe(true);
    expect(by.quads).toBe('rest'); // large, 72 h: 25 h is under half
    expect(by.biceps).toBe('light'); // medium, 48 h: 25 h is past half
    const later = ofSession(curlToo, [curlToo], { now: at + 48 * 3_600_000 });
    expect(Object.fromEntries((later.advice ?? []).map((a) => [a.id, a.advice])).quads).toBe('ready'); // 72 h
  });
  it('is hidden on an old replay', () => {
    const newer = mk('t', TUE, [item('bench', [set(60, 5)])]);
    const r = ofSession(squat, [squat, newer]);
    expect(r.latest).toBe(false);
    expect(r.advice).toBeNull();
    expect(r.nextDay).toBeNull();
    expect(ofSession(newer, [squat, newer]).advice).not.toBeNull();
  });
  it('builds the next routine day card from the day after the one just done', () => {
    const r = ofSession(squat, [squat], { routine: ROUTINE, now: setAt + 3_600_000 });
    expect(r.nextDay).toMatchObject({ dayId: 'push', name: 'Push', exerciseCount: 2, verdict: 'go' }); // wraps from the last day
    expect(r.nextDay?.muscles.every((m) => m.advice === 'ready')).toBe(true);
  });
  it('says wait when the next day targets muscles that are still tired', () => {
    const rt: Routine = { ...ROUTINE, days: [day('a', 'Back A', ['lats']), day('b', 'Back B', ['lats'])] };
    const pull = mk('p', MON, [item('band-row', [set(null, 12)])], { dayId: 'a' });
    const r = ofSession(pull, [pull], { routine: rt, now: Date.parse(pull.items[0]?.sets[0]?.doneAt ?? '') + 3_600_000 });
    expect(r.nextDay).toMatchObject({ dayId: 'b', verdict: 'wait' });
    expect(r.nextDay?.muscles).toEqual([{ id: 'lats', advice: 'rest' }]);
  });
  it('has no next day card without a routine, and a free workout starts at the first plan day not done', () => {
    expect(ofSession(squat).nextDay).toBeNull();
    const free = mk('f', MON, [item('squat', [set(100, 5)])]);
    expect(ofSession(free, [free], { routine: ROUTINE }).nextDay?.dayId).toBe('push');
  });
});

describe('purity', () => {
  it('reads no clock and no randomness', () => {
    const src = readFileSync('src/shared/recapPlayer.ts', 'utf8');
    expect(src).not.toMatch(/Date\.now|new Date\(|performance\.now|Math\.random|document\.|window\.|localStorage|fetch\(/);
  });
  it('gives the same answer twice and never changes its input', () => {
    const s = mk('a', MON, [item('bench', [set(60, 5)])]);
    const input: RecapInput = { scope: { kind: 'day', day: '2026-12-07' }, sessions: [s], exercises: EX, taxonomy: tax, now: NOW_SAT };
    const copy = JSON.stringify(input.sessions);
    expect(buildRecap(input)).toEqual(buildRecap(input));
    expect(JSON.stringify(input.sessions)).toBe(copy);
  });
});
