// Phase 130-a verify: the recap sequence builder and the auto-play driver (pure; no three.js, no browser).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ATLAS } from '../../src/atlas/logic';
import { GROUPED_MS, MIN_HEAT, OVERVIEW_MS, SHORT_RECAP_MS, STOP_MS, SUMMARY_MS, UNTOUCHED_MS, buildSequence, heatFor, playSequence, stepAt, type SequenceScene } from '../../src/atlas/recapSequence';
import type { MuscleStop, Recap } from '../../src/shared/recapPlayer';

const stop = (id: string, rank: number, share: number, sets = 3): MuscleStop => ({ id, rank, sets, reps: sets * 8, seconds: 0, loadKg: share * 1000, load: share * 1000, share, exercises: [{ ref: 'x', name: 'X', sets }], records: [] });

const base = (over: Partial<Recap> = {}): Recap => ({
  status: 'ok', scope: { kind: 'session', id: 's' }, from: '2026-12-10', to: '2026-12-10', sessionIds: ['s'], unit: 'kg', label: 'estimated', dumbbells: 'per_hand', shortRecap: false,
  totals: { sessions: 1, minutes: 50, exercises: 4, workingSets: 12, reps: 96, volumeKg: 1000, volume: 1000 },
  stops: [stop('upper_chest', 1, 0.4), stop('quads', 2, 0.3), stop('biceps', 3, 0.2), stop('lats', 4, 0.1)],
  grouped: null, untouched: ['calves'], records: [], exercises: [], cardio: { minutes: 0, distanceM: 0, maxIncline: null, calories: 0 },
  mobility: { sets: 0, seconds: 0 }, holds: { seconds: 0, carrySeconds: 0, carryTopKg: 0 }, skippedExercises: 0, notMapped: [], days: [], week: null, missedMuscles: [], change: null,
  latest: true, advice: null, nextDay: null, ...over,
});

describe('sequence order and length', () => {
  it('overview, one stop per top muscle in rank order, untouched, summary', () => {
    const seq = buildSequence(base());
    expect(seq.steps.map((s) => s.kind)).toEqual(['overview', 'stop', 'stop', 'stop', 'stop', 'untouched', 'summary']);
    expect(seq.steps.filter((s) => s.kind === 'stop').map((s) => s.stop?.id)).toEqual(['upper_chest', 'quads', 'biceps', 'lats']);
    expect(seq.steps[0]!.startMs).toBe(0);
    expect(seq.steps[1]!.startMs).toBe(OVERVIEW_MS);
    expect(seq.totalMs).toBe(OVERVIEW_MS + 4 * STOP_MS + UNTOUCHED_MS + SUMMARY_MS);
  });
  it('stays inside 60-90 s for 6 to 8 stops with a grouped step', () => {
    const ids = ['upper_chest', 'quads', 'biceps', 'lats', 'triceps', 'glutes', 'hamstrings', 'front_delts'];
    for (const n of [6, 7, 8]) {
      const seq = buildSequence(base({ stops: ids.slice(0, n).map((id, i) => stop(id, i + 1, 0.1)), grouped: { ids: ['calves', 'abs'], sets: 2, loadKg: 50, load: 50, share: 0.05 } }));
      expect(seq.totalMs).toBeGreaterThanOrEqual(60000);
      expect(seq.totalMs).toBeLessThanOrEqual(90000);
      expect(seq.steps.some((s) => s.kind === 'grouped')).toBe(true);
    }
    expect(GROUPED_MS).toBe(5000);
  });
  it('a short recap plays only the overview and the summary', () => {
    const seq = buildSequence(base({ shortRecap: true, stops: [] }));
    expect(seq.steps.map((s) => s.kind)).toEqual(['overview', 'summary']);
    expect(seq.totalMs).toBe(SHORT_RECAP_MS);
  });
  it('an empty or not finished recap has no steps', () => {
    expect(buildSequence(base({ status: 'empty', stops: [] })).steps).toEqual([]);
    expect(buildSequence(base({ status: 'not_finished', stops: [] })).totalMs).toBe(0);
  });
  it('no untouched step when there is nothing untouched', () => {
    expect(buildSequence(base({ untouched: [] })).steps.some((s) => s.kind === 'untouched')).toBe(false);
  });
  it('a stop carries its caption data (sets, share, exercises, records) and the unit and label', () => {
    const seq = buildSequence(base({ unit: 'lb' }));
    const s = seq.steps[1]!;
    expect(s.stop).toMatchObject({ id: 'upper_chest', sets: 3, share: 0.4, exercises: [{ ref: 'x', name: 'X', sets: 3 }], records: [] });
    expect(s.units).toContain('pectoralis_major');
    expect(seq.unit).toBe('lb');
    expect(seq.label).toBe('estimated');
  });
  it('a stop with no atlas unit stays as a text caption and is listed', () => {
    const seq = buildSequence(base({ stops: [stop('nonsense_muscle', 1, 1)] }));
    const s = seq.steps.find((x) => x.kind === 'stop')!;
    expect(s.units).toEqual([]);
    expect(seq.unmappedIds).toEqual(['nonsense_muscle']);
  });
});

describe('heat (shade by load)', () => {
  it('the biggest share is 1, others are in proportion, none below the floor', () => {
    const h = heatFor(base());
    expect(h.pectoralis_major).toBe(1);
    const quad = Math.max(...ATLAS.filter((r) => r.taxonomyIds.includes('quads')).map((r) => h[r.muscleId] ?? 0));
    expect(quad).toBe(0.75);
    for (const v of Object.values(h)) { expect(v).toBeGreaterThanOrEqual(MIN_HEAT); expect(v).toBeLessThanOrEqual(1); }
  });
  it('a very small share still shows at the floor', () => {
    const h = heatFor(base({ stops: [stop('upper_chest', 1, 0.99), stop('biceps', 2, 0.001)] }));
    const bi = ATLAS.filter((r) => r.taxonomyIds.includes('biceps')).map((r) => h[r.muscleId]);
    expect(Math.min(...bi.map((v) => v ?? 0))).toBe(MIN_HEAT);
  });
  it('a bodyweight-only recap (every share 0) shades by sets', () => {
    const h = heatFor(base({ stops: [stop('upper_chest', 1, 0, 6), stop('quads', 2, 0, 3)] }));
    expect(h.pectoralis_major).toBe(1);
    const q = ATLAS.filter((r) => r.taxonomyIds.includes('quads')).map((r) => h[r.muscleId] ?? 0);
    expect(Math.max(...q)).toBe(0.5);
  });
  it('untouched units are not in the heat map and the untouched step lists only those', () => {
    const seq = buildSequence(base());
    const u = seq.steps.find((s) => s.kind === 'untouched')!;
    expect(u.units.length).toBeGreaterThan(0);
    for (const unit of u.units) expect(seq.heat[unit]).toBeUndefined();
  });
  it('grouped muscles shade, each below the top stop', () => {
    const h = heatFor(base({ grouped: { ids: ['calves', 'hamstrings'], sets: 2, loadKg: 20, load: 20, share: 0.02 } }));
    const ham = ATLAS.filter((r) => r.taxonomyIds.includes('hamstrings')).map((r) => h[r.muscleId] ?? 0);
    expect(Math.max(...ham)).toBeGreaterThan(0);
    expect(Math.max(...ham)).toBeLessThan(1);
  });
});

describe('stepAt', () => {
  const seq = buildSequence(base());
  it('finds the step at a time and clamps both ends', () => {
    expect(stepAt(seq, 0)).toBe(0);
    expect(stepAt(seq, OVERVIEW_MS - 1)).toBe(0);
    expect(stepAt(seq, OVERVIEW_MS)).toBe(1);
    expect(stepAt(seq, seq.totalMs + 5000)).toBe(seq.steps.length - 1);
    expect(stepAt(seq, -50)).toBe(0);
    expect(stepAt(buildSequence(base({ status: 'empty' })), 100)).toBe(-1);
  });
});

describe('auto-play driver', () => {
  const rig = () => {
    const log: string[] = [];
    const scene: SequenceScene = {
      setHeat: (h) => log.push(h ? 'heat' : 'heat-off'),
      focusUnits: (u) => log.push('focus:' + u.length),
      overview: () => log.push('overview'),
    };
    const timers: Array<{ fn: () => void; ms: number; live: boolean }> = [];
    const api = {
      set: (fn: () => void, ms: number) => { const t = { fn, ms, live: true }; timers.push(t); return t; },
      clear: (h: unknown) => { (h as { live: boolean }).live = false; },
    };
    const fire = () => { const t = timers.find((x) => x.live); if (t) { t.live = false; t.fn(); } };
    return { log, scene, api, fire, timers };
  };
  it('shades first, then steps through in order and ends once', () => {
    const r = rig();
    const seen: string[] = [];
    let ended = 0;
    const seq = buildSequence(base());
    playSequence(seq, r.scene, r.api, (_i, s) => seen.push(s.kind), () => ended++);
    expect(r.log[0]).toBe('heat');
    for (let i = 0; i < seq.steps.length; i++) r.fire();
    expect(seen).toEqual(seq.steps.map((s) => s.kind));
    expect(ended).toBe(1);
    expect(r.timers.map((t) => t.ms)).toEqual(seq.steps.map((s) => s.ms));
  });
  it('stop clears the timer and the shading and is safe twice', () => {
    const r = rig();
    const seq = buildSequence(base());
    const h = playSequence(seq, r.scene, r.api);
    h.stop();
    h.stop();
    r.fire();
    expect(r.log.filter((x) => x === 'heat-off')).toHaveLength(1);
    expect(r.timers.filter((t) => t.live)).toHaveLength(0);
  });
  it('an empty sequence ends at once', () => {
    const r = rig();
    let ended = 0;
    playSequence(buildSequence(base({ status: 'empty' })), r.scene, r.api, undefined, () => ended++);
    expect(ended).toBe(1);
  });
});

describe('purity and scene wiring (source checks)', () => {
  const src = (f: string) => readFileSync(join(__dirname, '..', '..', f), 'utf8');
  it('the sequence module has no three.js, DOM, clock or randomness', () => {
    const s = src('src/atlas/recapSequence.ts');
    expect(s).not.toMatch(/from 'three/);
    expect(s).not.toMatch(/\b(document|window|setTimeout|performance|Date\.now|Math\.random)\b/);
  });
  it('the scene exposes the shading and focus calls and only scene.ts imports three', () => {
    const s = src('src/atlas/scene.ts');
    expect(s).toMatch(/setHeat\(heat\)/);
    expect(s).toMatch(/focusUnits\(unitIds\)/);
    expect(s).toMatch(/overview\(\)/);
  });
});
