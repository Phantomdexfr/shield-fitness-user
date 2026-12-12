// Phase 120-a: reps up to 30 count on every ladder (strict rules), and the bodyweight ladders.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import Papa from 'papaparse';
import {
  ESTIMATE_TIER_CAP, buildLadderIndex, computeBadges, groupsOf, ladderFromRecord, mapRowFromRecord, tierFromRecord, withCore,
  type BadgeData, type BadgeInput, type BadgeResult, type BadgeSession,
} from '../../src/shared/badges';
import { BW_LADDERS, BW_MAP } from '../../src/shared/badges/bodyweight';

const csv = (p: string): Array<Record<string, string>> => Papa.parse<Record<string, string>>(readFileSync(p, 'utf8').replace(/\r\n?/g, '\n'), { header: true, skipEmptyLines: true }).data;
const base: BadgeData = {
  ladders: csv('contract/dataset/strength_ladders.csv').map(ladderFromRecord),
  map: csv('contract/dataset/strength_ladder_map.csv').map(mapRowFromRecord).filter((r): r is NonNullable<typeof r> => r != null),
  tiers: csv('contract/dataset/tier_fractions.csv').map(tierFromRecord),
};
const data = withCore(base);
const taxonomy = csv('contract/dataset/detailed_muscles/muscle_taxonomy_detailed.csv');
const groups = groupsOf(taxonomy.map((r) => ({ id: r.id!, parentGroup: r.parent_group! })));

type Set3 = { weightKg: number | null; reps: number };
const sess = (id: string, slug: string, set: Set3, n = 3): BadgeSession => ({
  id, day: `2026-11-${id}`, exercises: [{ slug, weights: {}, sets: Array.from({ length: n }, () => ({ ...set, tag: 'normal' as const })) }],
});
const run = (sessions: BadgeSession[], d: BadgeData = data): BadgeResult => {
  const input: BadgeInput = { sessions, bodyStats: [{ day: '2026-11-01', kg: 75 }], sex: 'm', asOf: '2026-11-25', groups, strict: true };
  const r = computeBadges(d, input);
  if (r.status !== 'ok') throw new Error('not ok');
  return r;
};

describe('reps up to 30 on every ladder', () => {
  it('seated calf raise 3x15 at 60 kg (75 kg male) ranks calves and soleus', () => {
    const r = run([sess('10', 'seated-calf-raise', { weightKg: 60, reps: 15 })]);
    expect(r.muscles.calves!.tier).not.toBeNull();
    expect(r.muscles.soleus!.tier).not.toBeNull();
  });
  it('30 reps count, 31 do not', () => {
    expect(run([sess('10', 'barbell-bench-press', { weightKg: 40, reps: 30 })]).muscles.chest!.tier).not.toBeNull();
    expect(run([sess('10', 'barbell-bench-press', { weightKg: 40, reps: 31 })]).muscles.chest!.tier).toBeNull();
  });
  it('bench 3x8 is the same with and without the new ladders', () => {
    const s = [sess('10', 'barbell-bench-press', { weightKg: 60, reps: 8 })];
    const before = run(s, { ...data, ladders: data.ladders.filter((l) => !BW_LADDERS.some((b) => b.ladderId === l.ladderId)), map: data.map.filter((m) => !BW_MAP.some((b) => b.slug === m.slug)) });
    const after = run(s);
    expect(after.muscles.chest!.tier).not.toBeNull();
    for (const m of ['chest', 'triceps', 'front_delts']) {
      expect(after.muscles[m]!.tier, m).toBe(before.muscles[m]!.tier);
      expect(after.muscles[m]!.progress, m).toBe(before.muscles[m]!.progress);
    }
  });
  it('a single high-rep session still needs a repeat for Gold', () => {
    const r = run([sess('10', 'seated-calf-raise', { weightKg: 180, reps: 20 })]);
    expect(r.muscles.soleus!.tier!).toBeLessThan(4);
    const twice = run(['10', '12'].map((d) => sess(d, 'seated-calf-raise', { weightKg: 180, reps: 20 })));
    expect(twice.muscles.soleus!.held).not.toBe('evidence');
  });
});

describe('bodyweight ladders', () => {
  it('rows are valid: real exercises, real muscles, real ladders, no clash with the contract map, all estimates', () => {
    const slugs = new Set<string>();
    for (const f of readdirSync('src/dataset/generated').filter((x) => x.startsWith('exercises.detail.'))) for (const k of Object.keys(JSON.parse(readFileSync(`src/dataset/generated/${f}`, 'utf8')))) slugs.add(k);
    const ids = new Set(taxonomy.map((r) => r.id));
    const idx = buildLadderIndex(data);
    const published = new Set(base.map.map((m) => m.slug));
    for (const l of BW_LADDERS) {
      expect(l.source).toBe('estimate');
      for (const m of Object.keys(l.muscles)) expect(ids.has(m), `${l.ladderId}:${m}`).toBe(true);
    }
    for (const m of BW_MAP) {
      expect(slugs.has(m.slug), m.slug).toBe(true);
      expect(idx.ladder(m.ladderId), m.slug).toBeDefined();
      expect(published.has(m.slug), m.slug).toBe(false);
    }
    expect(new Set(BW_MAP.map((m) => m.slug)).size).toBe(BW_MAP.length);
    expect(withCore(data).map).toHaveLength(data.map.length);
  });
  it('one set of each kind ranks its main muscle, below Gold', () => {
    const cases: Array<[string, string]> = [['bodyweight-squat', 'quads'], ['forward-lunge', 'quads'], ['glute-bridge', 'glutes'], ['suspension-row', 'back'], ['archer-push-up', 'chest']];
    for (const [slug, muscle] of cases) {
      const t = run([sess('10', slug, { weightKg: null, reps: 15 }, 1)]).muscles[muscle]!.tier;
      expect(t, slug).not.toBeNull();
      expect(t!, slug).toBeLessThan(4);
    }
  });
  it('a heavily loaded estimate ladder stops at Diamond', () => {
    const s = ['10', '12'].map((d) => sess(d, 'bodyweight-squat', { weightKg: 150, reps: 8 }));
    const q = run(s).muscles.quads!;
    expect(q.tier).not.toBeNull();
    expect(q.tier!).toBeLessThanOrEqual(ESTIMATE_TIER_CAP);
  });
});
