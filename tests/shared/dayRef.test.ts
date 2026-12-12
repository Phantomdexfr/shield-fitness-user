import { describe, expect, it } from 'vitest';
import { focusOf, pickReference, sameFocus } from '../../src/shared/dayRef';
import { restHistory } from '../../src/shared/logger';
import { overload, type OverloadOptions } from '../../src/shared/engine/overload';
import type { Session, SessionItem } from '../../src/shared/session';

const BENCH = { kind: 'lib', slug: 'bench-press' } as const;
const FLY = { kind: 'lib', slug: 'cable-fly' } as const;
const PRESS = { kind: 'lib', slug: 'shoulder-press' } as const;
const RAISE = { kind: 'lib', slug: 'lateral-raise' } as const;
const PRIM: Record<string, string[]> = {
  'bench-press': ['chest', 'triceps', 'front_delts'], 'cable-fly': ['chest', 'front_delts'],
  'shoulder-press': ['shoulders', 'triceps'], 'lateral-raise': ['shoulders', 'rear_delts'],
};
const prim = (r: { slug?: string }) => PRIM[r.slug ?? ''] ?? [];
const OPTS: OverloadOptions = { mode: 'double', intensity: 'moderate', repMin: 8, repMax: 12, stepKg: 2.5 };

const sets = (w: number, reps: number, n = 3, rest?: number) => Array.from({ length: n }, () => ({ weightKg: w, reps, tag: 'normal' as const, doneAt: 'x', ...(rest ? { restSec: rest } : {}) }));
const item = (ref: SessionItem['ref'], w: number, reps: number, extra: Partial<SessionItem> = {}): SessionItem => ({ ref, status: 'done', sets: sets(w, reps), order: 0, ...extra });
const sess = (id: string, d: number, items: SessionItem[], extra: Partial<Session> = {}): Session => ({ id, clientId: id, startedAt: `2026-11-${String(d).padStart(2, '0')}T05:00:00.000Z`, endedAt: `2026-11-${String(d).padStart(2, '0')}T06:00:00.000Z`, items, ...extra });
const focus = (s: Session) => focusOf(s.items, (r) => prim(r as never));

const chest1 = sess('c1', 1, [item(BENCH, 80, 8), item(FLY, 20, 12)], { routineId: 'r', dayId: 'chest', dayName: 'Chest day' });
const shoulder = sess('s1', 2, [item(BENCH, 40, 10), item(PRESS, 30, 10), item(RAISE, 8, 12)], { routineId: 'r', dayId: 'shoulder', dayName: 'Shoulder day' });
const chest2 = sess('c2', 3, [item(BENCH, 82.5, 8), item(FLY, 22, 12)], { routineId: 'r', dayId: 'chest', dayName: 'Chest day' });
const all = [chest1, shoulder, chest2];

describe('day-aware reference', () => {
  it('the same lift on two days gives two references', () => {
    const onChest = pickReference(all, { ref: BENCH }, { routineId: 'r', dayId: 'chest', dayName: 'Chest day', focus: [] }, 'now', focus);
    const onShoulder = pickReference(all, { ref: BENCH }, { routineId: 'r', dayId: 'shoulder', dayName: 'Shoulder day', focus: [] }, 'now', focus);
    expect(onChest.kind).toBe('day');
    expect(onChest.results.map((r) => r.sets[0]?.weightKg)).toEqual([80, 82.5]);
    expect(onShoulder.kind).toBe('day');
    expect(onShoulder.results.map((r) => r.sets[0]?.weightKg)).toEqual([40]);
    expect(onShoulder.source?.dayName).toBe('Shoulder day');
  });

  it('falls back to the same day name when the routine day id is gone', () => {
    const r = pickReference(all, { ref: BENCH }, { routineId: 'other', dayId: 'zz', dayName: 'chest day', focus: [] }, 'now', focus);
    expect(r.kind).toBe('name');
    expect(r.results).toHaveLength(2);
  });

  it('a free workout uses the same muscle focus', () => {
    const free = [item(BENCH, 0, 0), item(FLY, 0, 0)];
    const f = focusOf(free, (r) => prim(r as never));
    const r = pickReference(all, { ref: BENCH }, { focus: f }, 'now', focus);
    expect(r.kind).toBe('focus');
    expect(r.results.map((x) => x.sets[0]?.weightKg)).toEqual([80, 82.5]);
    expect(r.others.map((o) => o.dayName)).toEqual(['Shoulder day']);
  });

  it('no match: the newest other session is information only, no results to progress from', () => {
    const lonely = [chest1, shoulder];
    const r = pickReference(lonely, { ref: PRESS }, { routineId: 'r', dayId: 'legs', dayName: 'Legs', focus: ['quads', 'glutes'] }, 'now', focus);
    expect(r.kind).toBe('other');
    expect(r.results).toEqual([]);
    expect(r.dated).toEqual([]);
    expect(r.info).toMatchObject({ dayName: 'Shoulder day', weightKg: 30, reps: [10, 10, 10] });
    expect(overload(r.results, OPTS).note).toBe('no_history');
  });

  it('never seen: kind none', () => {
    expect(pickReference(all, { ref: RAISE }, { dayName: 'Legs', focus: [] }, 'now', focus).kind).toBe('other');
    expect(pickReference([], { ref: BENCH }, { focus: [] }, 'now', focus).kind).toBe('none');
  });

  it('deload streak is per reference', () => {
    // Chest day: 3 sessions that stalled (reps under the floor); shoulder day: one good session.
    const bad = (id: string, d: number, day: string, name: string) => sess(id, d, [item(BENCH, 80, 9)], { routineId: 'r', dayId: day, dayName: name });
    const hist = [bad('a', 1, 'chest', 'Chest day'), bad('b', 3, 'chest', 'Chest day'), bad('c', 5, 'chest', 'Chest day'), bad('e', 7, 'chest', 'Chest day'), sess('d', 8, [item(BENCH, 40, 12)], { routineId: 'r', dayId: 'shoulder', dayName: 'Shoulder day' })];
    const chest = pickReference(hist, { ref: BENCH }, { routineId: 'r', dayId: 'chest', focus: [] }, 'now', focus);
    const sh = pickReference(hist, { ref: BENCH }, { routineId: 'r', dayId: 'shoulder', focus: [] }, 'now', focus);
    expect(overload(chest.results, OPTS).note).toBe('deload');
    expect(overload(sh.results, OPTS).note).not.toBe('deload');
  });

  it('prefers the same variation inside a tier', () => {
    const v1 = sess('v1', 1, [item(BENCH, 60, 10, { variation: 'incline' })], { routineId: 'r', dayId: 'd', dayName: 'D' });
    const v2 = sess('v2', 2, [item(BENCH, 80, 10)], { routineId: 'r', dayId: 'd', dayName: 'D' });
    const r = pickReference([v1, v2], { ref: BENCH, variation: 'incline' }, { routineId: 'r', dayId: 'd', focus: [] }, 'now', focus);
    expect(r.results.map((x) => x.sets[0]?.weightKg)).toEqual([60]);
  });

  it('rest history follows the reference sessions', () => {
    const a = sess('a', 1, [{ ...item(BENCH, 80, 8), sets: sets(80, 8, 3, 90) }], { routineId: 'r', dayId: 'chest', dayName: 'Chest day' });
    const b = sess('b', 2, [{ ...item(BENCH, 40, 8), sets: sets(40, 8, 3, 45) }], { routineId: 'r', dayId: 'shoulder', dayName: 'Shoulder day' });
    const r = pickReference([a, b], { ref: BENCH }, { routineId: 'r', dayId: 'chest', focus: [] }, 'now', focus);
    expect(restHistory(r.sessions, BENCH)).toEqual([90, 90, 90]);
  });

  it('excludes the open session and skipped or empty items', () => {
    const open = { ...chest2, endedAt: undefined } as Session;
    const r = pickReference([chest1, open], { ref: BENCH }, { routineId: 'r', dayId: 'chest', focus: [] }, 'c2', focus);
    expect(r.results).toHaveLength(1);
  });

  it('sameFocus needs two shared muscles', () => {
    expect(sameFocus(['chest', 'triceps', 'front_delts'], ['chest', 'front_delts'])).toBe(true);
    expect(sameFocus(['chest', 'triceps'], ['shoulders', 'triceps'])).toBe(false);
    expect(sameFocus(['chest', 'front_delts', 'triceps'], ['shoulders', 'triceps', 'chest'])).toBe(false);
    expect(sameFocus([], ['chest'])).toBe(false);
  });
});
