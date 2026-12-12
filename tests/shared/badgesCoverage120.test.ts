// Phase 120-b: logging one valid set always shows something on every muscle the exercise trains.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import Papa from 'papaparse';
import {
  computeBadges, experienceMp, expWeights, groupsOf, ladderFromRecord, mapRowFromRecord, muscleState, tierFromRecord, trainedOf, withCore,
  type BadgeData, type BadgeInput, type BadgeResult, type Sex,
} from '../../src/shared/badges';
import { rowsToWeights, type MapRowTuple } from '../../src/shared/weights';
import { isTimedSlug } from '../../src/shared/timed';
import { trainedRows, withTrained, TRAINED_TIER } from '../../src/pages/badges/badgesModel';
import { stateClass } from '../../src/ui/body/BodyPicker';

const csv = (p: string): Array<Record<string, string>> => Papa.parse<Record<string, string>>(readFileSync(p, 'utf8').replace(/\r\n?/g, '\n'), { header: true, skipEmptyLines: true }).data;
const data: BadgeData = withCore({
  ladders: csv('contract/dataset/strength_ladders.csv').map(ladderFromRecord),
  map: csv('contract/dataset/strength_ladder_map.csv').map(mapRowFromRecord).filter((r): r is NonNullable<typeof r> => r != null),
  tiers: csv('contract/dataset/tier_fractions.csv').map(tierFromRecord),
});
const groups = groupsOf(csv('contract/dataset/detailed_muscles/muscle_taxonomy_detailed.csv').map((r) => ({ id: r.id!, parentGroup: r.parent_group! })));
const dir = 'src/dataset/generated';
const muscleMap = JSON.parse(readFileSync(`${dir}/${readdirSync(dir).find((f) => f.startsWith('muscle_map'))}`, 'utf8')) as Record<string, MapRowTuple[]>;

type S = { weightKg: number | null; reps: number | null; seconds?: number; tag: 'normal' | 'warmup' };
const session = (slug: string, rows: readonly MapRowTuple[], sets: S[]) => {
  const touched = rows.map((r) => r[0]);
  return { id: 's1', day: '2026-11-10', exercises: [{ slug, weights: expWeights(rowsToWeights(rows), touched), touched, sets }] };
};
const run = (s: ReturnType<typeof session>, sex: Sex | null = 'm', bw = 80) => computeBadges(data, {
  sessions: [s], bodyStats: bw ? [{ day: '2026-11-01', kg: bw }] : [], sex, asOf: '2026-11-25', groups, strict: true,
} satisfies BadgeInput);
const ok = (s: ReturnType<typeof session>): BadgeResult => run(s) as BadgeResult;

const oneSet = (slug: string): S => isTimedSlug(slug) ? { weightKg: null, reps: null, seconds: 30, tag: 'normal' } : { weightKg: 20, reps: 8, tag: 'normal' };
/** Every listed muscle is Ranked or Trained. Returns the ones that are blank. */
const blank = (slug: string, rows: readonly MapRowTuple[], set: S): string[] => {
  const s = session(slug, rows, [set]);
  const r = ok(s);
  const trained = trainedOf([s], '2026-11-25');
  return rows.map((x) => x[0]).filter((m) => muscleState(r.muscles[m]?.tier, trained[m]) === 'untrained');
};

describe('coverage', () => {
  it('all 634 exercises: every muscle shows Ranked or Trained after one valid set', () => {
    expect(Object.keys(muscleMap)).toHaveLength(634);
    const bad = Object.entries(muscleMap).filter(([slug, rows]) => blank(slug, rows, oneSet(slug)).length > 0).map(([slug]) => slug);
    expect(bad).toEqual([]);
  });
  it('the same for time-only, no-weight and very-high-rep sets', () => {
    for (const [slug, rows] of Object.entries(muscleMap)) {
      for (const set of [{ weightKg: null, reps: null, seconds: 600 }, { weightKg: null, reps: 50 }]) expect(blank(slug, rows, { ...set, tag: 'normal' }), slug).toEqual([]);
    }
  });
  it('every exercise also earns Experience from 3x8 or a timed set', () => {
    for (const [slug, rows] of Object.entries(muscleMap)) {
      expect(Object.keys(experienceMp([session(slug, rows, [oneSet(slug)])])).length, slug).toBeGreaterThan(0);
    }
  });
  it('a custom exercise, including neck, cardio and a mobility row', () => {
    const rows: MapRowTuple[] = [['neck', 'p', 'h'], ['cardio', 'primary', 'high'], ['serratus_anterior', 'mobility', 'low']];
    expect(blank('my-custom', rows, { weightKg: null, reps: 10, tag: 'normal' })).toEqual([]);
  });
  it('a warm-up set alone trains nothing', () => {
    expect(trainedOf([session('push-up', muscleMap['push-up']!, [{ weightKg: null, reps: 10, tag: 'warmup' }])], '2026-11-25')).toEqual({});
  });
});

describe('assisted lifts rank on the parent ladder by the load lifted', () => {
  const tierOf = (assist: number | null) => ok(session('assisted-pull-up', muscleMap['assisted-pull-up']!, [{ weightKg: assist, reps: 8, tag: 'normal' }])).muscles.lats!;
  it('less assist is a higher result; no assist counts like a pull-up; assist at bodyweight gives no rank', () => {
    expect(tierOf(20).best!.best!.e1rm).toBeGreaterThan(tierOf(40).best!.best!.e1rm);
    const pull = ok(session('pull-up', muscleMap['pull-up']!, [{ weightKg: null, reps: 8, tag: 'normal' }])).muscles.lats!;
    expect(tierOf(null).tier).toBe(pull.tier);
    expect(tierOf(80).tier).toBeNull();
  });
  it('chin-up and dip too', () => {
    expect(ok(session('assisted-chin-up', muscleMap['assisted-chin-up']!, [{ weightKg: 30, reps: 8, tag: 'normal' }])).muscles.biceps!.tier).not.toBeNull();
    expect(ok(session('assisted-dip', muscleMap['assisted-dip']!, [{ weightKg: 30, reps: 8, tag: 'normal' }])).muscles.triceps!.tier).not.toBeNull();
  });
});

describe('missing profile and the figure', () => {
  const s = session('seated-calf-raise', muscleMap['seated-calf-raise']!, [{ weightKg: 60, reps: 15, tag: 'normal' }]);
  it('without sex or bodyweight there is still Trained and Experience', () => {
    expect(run(s, null).status).toBe('needs_input');
    expect(run(s, 'm', 0).status).toBe('needs_input');
    expect(trainedRows(trainedOf([s], '2026-11-25')).map(([id]) => id)).toContain('calves');
    expect(experienceMp([s]).calves).toBeGreaterThan(0);
  });
  it('a trained, unranked muscle is drawn and ranked ones keep their tier', () => {
    expect(withTrained({ calves: 2 }, { calves: {}, neck: {} })).toEqual({ calves: 2, neck: TRAINED_TIER });
    expect(stateClass('calves', { mode: 'heat', tier: { calves: TRAINED_TIER } }, new Set(), new Set())).toBe('sf-body__u--trained');
  });
});
