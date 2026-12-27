// Phase 206: Compare reads my data and a followed copy, against a mocked server. Real encryption.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTITY_STORES, getDb, resetDb } from '../../src/data/local';
import { deleteSpecDb } from '../../src/data/local/spectateDb';
import { updateSpectate } from '../../src/data/repos/spectate';
import { putSession } from '../../src/data/repos/sessions';
import { loadCompare } from '../../src/data/repos/spectateCompare';
import type { SpecEnv } from '../../src/data/relay/spectateFlow';
import { sealPart } from '../../src/shared/spectate/crypto';
import { buildParts, type Obj } from '../../src/shared/spectate/filter';
import { toBase64 } from '../../src/shared/planShare/crypto';
import { sha256Hex } from '../../src/shared/chunks';

const config = { url: 'https://core.test/functions/v1', anon: 'anon-key' };
const LINK = 'cd'.repeat(16);
const KEY = new Uint8Array(32).fill(9);

let feed = new Map<string, { hash: string; ct: string }>();
let ended = false;
let offline = false;
let pageSize = 99;
let polls: Record<string, string>[] = [];
const server: typeof fetch = async (_url, init) => {
  if (offline) throw new TypeError('offline');
  if (ended) return new Response(JSON.stringify({ state: 'ended' }));
  const { have } = JSON.parse(String(init!.body));
  polls.push(have);
  const diff = [...feed].filter(([k, p]) => have[k] !== p.hash).map(([key, p]) => ({ key, ...p }));
  return new Response(JSON.stringify({ state: 'active', parts: diff.slice(0, pageSize), more: diff.length > pageSize }));
};
const env: SpecEnv = { relay: { fetch: server, config }, random: (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), now: () => 0 };

/** What the sharer's phone would send for these records. */
async function publish(records: Obj): Promise<void> {
  for (const p of buildParts({ records, since: '2026-11-27', shareName: 'Sachin' })) {
    const r = await sealPart({ linkId: LINK, dataKey: KEY }, p.key, p.t, env.random(12));
    if (!r.ok) throw new Error(r.error);
    feed.set(p.key, { hash: await sha256Hex(r.bytes), ct: toBase64(r.bytes) });
  }
}

const session = (id: string, endedAt?: string): Obj => ({
  id, startedAt: '2026-12-27T04:00:00.000Z', ...(endedAt ? { endedAt } : {}),
  items: [{ ref: { kind: 'lib', slug: 'squat' }, status: 'done', order: 0, sets: [{ weightKg: 60, reps: 5, tag: 'normal', doneAt: '2026-12-27T04:10:00.000Z' }] }],
});

const follow = () =>
  updateSpectate((s) => ({ ...s, follows: [{ linkId: LINK, dataKey: KEY, token: 't', myName: 'Asha', joinedAt: 0 }] }));
const NOW = Date.parse('2026-12-27T12:00:00.000Z');
const own = async () => {
  const db = await getDb();
  return JSON.stringify(await Promise.all([...ENTITY_STORES, 'outbox' as const].map((s) => db.getAll(s))));
};

beforeEach(async () => {
  feed = new Map(); ended = false; offline = false; pageSize = 99; polls = [];
  await resetDb(true);
  await deleteSpecDb(LINK);
  await follow();
});
afterEach(async () => {
  await resetDb(true);
});

describe('loadCompare', () => {
  it('gives both sides over the shared period and changes nothing of mine', async () => {
    await putSession(session('mine', '2026-12-27T05:00:00.000Z') as never);
    await publish({ profile: { units: 'kg' }, sessions: [session('theirs', '2026-12-27T05:00:00.000Z')] });
    const before = await own();

    const data = (await loadCompare(LINK, env, NOW))!;
    expect(data.name).toBe('Sachin');
    expect(data.period).toMatchObject({ from: '2026-12-27', units: 'kg', mine: { perWeek: 1, sets: 1, volumeKg: 300 }, theirs: { perWeek: 1, sets: 1, volumeKg: 300 } });
    expect(data.period!.best.map((b) => b.slug)).toEqual(['squat']);
    expect(await own()).toBe(before);
  });

  it('says nothing to compare for an empty copy, and works offline from what is held', async () => {
    offline = true;
    expect(await loadCompare(LINK, env, NOW)).toEqual({ name: undefined, period: null });
    offline = false;
    await publish({ sessions: [session('theirs', '2026-12-27T05:00:00.000Z')] });
    await loadCompare(LINK, env, NOW);
    offline = true;
    expect((await loadCompare(LINK, env, NOW))!.period?.theirs.sets).toBe(1);
  });

  it('is undefined for someone not followed, or once sharing ended', async () => {
    expect(await loadCompare('ab'.repeat(16), env, NOW)).toBeUndefined();
    ended = true;
    expect(await loadCompare(LINK, env, NOW)).toBeUndefined();
  });
});
