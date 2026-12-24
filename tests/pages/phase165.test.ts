// Phase 165: a Deload or Cut changes the session being started, never the routine, and a lighter week never becomes the
// next normal week's starting point.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const EX: Record<string, { category: string; kind: string; subCategory: string }> = {
  bench: { category: 'compound', kind: 'weighted', subCategory: 'press' },
  row: { category: 'compound', kind: 'weighted', subCategory: 'row' },
  ohp: { category: 'compound', kind: 'weighted', subCategory: 'press' },
  fly: { category: 'isolation', kind: 'weighted', subCategory: 'fly' },
  curl: { category: 'isolation', kind: 'weighted', subCategory: 'curl' },
  bike: { category: 'cardio', kind: 'cardio', subCategory: 'cardio_machine' },
};
vi.mock('../../src/data/repos/exercises', () => ({
  exercisesRepo: {
    get: async (slug: string) => (EX[slug] ? { row: { ...EX[slug], slug, primary: ['chest'] }, detail: { repMin: 8, repMax: 12 } } : undefined),
    getMachine: async () => undefined,
  },
  listCustomExercises: async () => [],
}));
vi.mock('../../src/app/flags', () => ({ resolveFeature: () => true }));

import { phaseAssist, phaseSets, phaseWeight, trimSets, type TrimMarks } from '../../src/shared/trim';
import { DEFAULT_PHASE_PREFS as prefs, rampPct, startPhase, stopPhase, type ScheduleMeta } from '../../src/shared/schedule';
import { phaseSuggestion } from '../../src/shared/phaseFill';
import { plateauHint } from '../../src/shared/progressSeries';
import { repeatOf, type Session, type SessionItem } from '../../src/shared/session';
import type { Routine } from '../../src/shared/routine';
import { beginDay, beginPast, beginRepeatOf, finishSession, putSession } from '../../src/data/repos/sessions';
import { getRoutine, putRoutine } from '../../src/data/repos/routines';
import { savePhase, writePhasePrefs, writeTrimMarks, type PhaseData } from '../../src/data/repos/phase';
import { loadHistory, loadLoggerInfo } from '../../src/data/repos/logger';

const newRoutine = (id: string): Routine =>
  ({
    id, client_id: id, name: 'Push', active: true, scheduleMeta: { deloadWeeks: [] },
    days: [{ id: 'd1', name: 'Push', targetMuscles: [], items: ['bench', 'row', 'fly'].map((slug) => ({ ref: { kind: 'lib', slug }, sets: 4, repMin: 8, repMax: 12, restSec: 90 })) }],
  }) as unknown as Routine;

const NONE: PhaseData = { deloadWeeks: [] };
const item = (slug: string, order: number, sets = 4, supersetGroup?: string): SessionItem => ({
  ref: { kind: 'lib', slug }, order, status: 'todo', sets: [], plan: { sets, repMin: 8, repMax: 12, restSec: 90 }, ...(supersetGroup ? { supersetGroup } : {}),
});
const ses = (items: SessionItem[]): Session => ({ id: 's', clientId: 's', startedAt: '2026-12-01T05:00:00.000Z', items });
const kindOf = (r: SessionItem['ref']) => {
  const e = EX[(r as { slug: string }).slug]!;
  return { compound: e.category === 'compound', cardio: e.category === 'cardio' };
};
const counts = (s: Session) => s.items.map((i) => i.plan?.sets);
const cut = (items: SessionItem[], pct = 60, marks: TrimMarks = {}, keepMain = true) => trimSets(ses(items), kindOf, { pct, minSets: 1, keepMain, marks });

describe('set counts', () => {
  it('rounds, and never goes below the fewest sets or above the plan', () => {
    expect([phaseSets(4, 60, 1), phaseSets(4, 75, 1), phaseSets(1, 40, 3), phaseSets(3, 40, 2)]).toEqual([2, 3, 1, 2]);
  });
  it('keeps the first 2 compounds and cardio, and remembers the untrimmed plan', () => {
    const s = cut([item('bench', 0), item('row', 1), item('ohp', 2), item('fly', 3), item('bike', 4, 1)]);
    expect(counts(s)).toEqual([4, 4, 2, 2, 1]);
    expect(s.items[2]!.planFull?.sets).toBe(4);
    expect(s.items[0]!.planFull).toBeUndefined();
    expect(counts(cut([item('bench', 0)], 60, {}, false))).toEqual([2]);
  });
  it('honours never trim and trim first', () => {
    expect(counts(cut([item('fly', 0), item('curl', 1)], 75, { fly: 'never', curl: 'first' }))).toEqual([4, 1]);
  });
  it('takes the same number from a superset pair, or none when one is held', () => {
    expect(counts(cut([item('fly', 0, 4, 'a'), item('curl', 1, 4, 'a')]))).toEqual([2, 2]);
    expect(counts(cut([item('fly', 0, 4, 'a'), item('curl', 1, 4, 'a')], 60, { curl: 'never' }))).toEqual([4, 4]);
  });
  it('is undone for a repeat', () => {
    expect(counts(repeatOf(cut([item('fly', 0)]), 't', 0))).toEqual([4]);
  });
});

describe('weights', () => {
  it('lands on the step and never above the reference', () => {
    expect([phaseWeight(60, 90, null), phaseWeight(60, 100, null), phaseWeight(0, 90, null), phaseWeight(1.25, 90, null)]).toEqual([55, 60, 0, 1.25]);
  });
  it('gives an assisted lift more help', () => {
    expect(phaseAssist(20, 90, 5, 80)).toBe(25);
  });
  it('a Cut never suggests adding weight', () => {
    const results = [{ sets: [{ weightKg: 60, reps: 12, tag: 'normal' as const }] }];
    const out = phaseSuggestion({ phase: { kind: 'cut', runId: 'x', week: 1, loadPct: 100 }, normal: { weightKg: 62.5, reps: [8], note: 'add_weight' }, withoutPhase: () => null, results, stepKg: null, timed: false });
    expect(out).toEqual({ weightKg: 60, reps: [12], note: 'hold' });
  });
});

describe('ramp and plateau', () => {
  const empty: ScheduleMeta = { deloadWeeks: [] };
  it('climbs back over the chosen weeks, then ends', () => {
    const m = stopPhase(startPhase(empty, 'cut', '2026-11-01', prefs), '2026-12-01');
    const p = { ...prefs, cutRampWeeks: 2 as const };
    expect(['2026-12-01', '2026-12-08', '2026-12-15'].map((d) => rampPct(m, m, d, 'mon', p))).toEqual([83, 92, null]);
    expect(rampPct(m, m, '2026-12-01', 'mon', prefs)).toBeNull();
  });
  it('lighter sessions under a phase never make a plateau', () => {
    const at = (n: number, kg: number, kind?: 'cut'): Session => ({
      id: `p${n}`, clientId: `p${n}`, startedAt: `2026-11-0${n}T05:00:00.000Z`, endedAt: `2026-11-0${n}T06:00:00.000Z`,
      items: [{ ref: { kind: 'lib', slug: 'bench' }, order: 0, status: 'done', sets: [{ weightKg: kg, reps: 8, tag: 'normal', doneAt: `2026-11-0${n}T05:10:00.000Z` }] }],
      ...(kind ? { phase: { kind, runId: 'x', week: 1 } } : {}),
    });
    const lighter = [2, 3, 4, 5].map((n) => at(n, 50, 'cut'));
    expect(plateauHint([at(1, 60), ...lighter.map(({ phase: _p, ...s }) => s)], 'bench')).toBe(true);
    expect(plateauHint([at(1, 60), ...lighter], 'bench')).toBe(false);
  });
});

describe('starting a session', () => {
  const day = (iso: string) => Date.parse(`${iso}T05:00:00.000Z`);
  const log = async (s: Session, kg: number, at: number) => {
    const items = s.items.map((i) => ({ ...i, status: 'done' as const, sets: [{ weightKg: kg, reps: 10, tag: 'normal' as const, doneAt: new Date(at).toISOString() }] }));
    await putSession({ ...s, items });
    return finishSession({ ...s, items }, 'drop', at + 3600e3);
  };
  const prefill = async (s: Session) => (await loadHistory(s, await loadLoggerInfo(s.items.map((i) => i.ref)))).get('fly')!;

  beforeEach(async () => {
    await writeTrimMarks({});
    await writePhasePrefs(prefs);
  });

  it('trims the session, leaves the routine alone, and the next normal week is not light', async () => {
    await putRoutine(newRoutine('r1'));
    const before = JSON.stringify((await getRoutine('r1'))!.days);
    await log((await beginDay('r1', 'd1', day('2026-11-02')))!, 60, day('2026-11-02'));

    await savePhase('r1', startPhase(NONE, 'deload', '2026-11-09', prefs));
    const light = (await beginDay('r1', 'd1', day('2026-11-09')))!;
    expect(light.phase).toMatchObject({ kind: 'deload', loadPct: 90 });
    expect(counts(light)).toEqual([4, 4, 2]);
    expect((await prefill(light)).suggestion).toMatchObject({ weightKg: 55, note: 'phase' });
    expect(JSON.stringify((await getRoutine('r1'))!.days)).toBe(before);
    await log(light, 55, day('2026-11-09'));

    const next = (await beginDay('r1', 'd1', day('2026-11-16')))!;
    expect(next.phase).toBeUndefined();
    expect(counts(next)).toEqual([4, 4, 4]);
    const h = await prefill(next);
    expect(h.results.at(-1)!.sets[0]!.weightKg).toBe(60);
    expect(h.suggestion?.weightKg ?? 60).toBeGreaterThanOrEqual(60);

    // Repeating the light session on a normal day gives the full plan back; a past-day log is never trimmed.
    expect(counts((await beginRepeatOf(light.id, day('2026-11-17')))!)).toEqual([4, 4, 4]);
    await savePhase('r1', startPhase(NONE, 'cut', '2026-11-18', prefs));
    const past = (await beginPast('r1', 'd1', '2026-11-19'))!;
    expect(past.phase).toBeUndefined();
    expect(counts(past)).toEqual([4, 4, 4]);
  });
});
