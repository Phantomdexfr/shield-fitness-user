// Phase 201: the spectator's copy, against a mocked server that keeps the contract's rules. Real encryption.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENTITY_STORES, exportAll, getDb, prefsRepo, resetDb, sessionsRepo, addChangeListener, setOutboxEnabled } from '../../src/data/local';
import { deleteSpecDb, getSpecDb, readSpecParts, specDbName } from '../../src/data/local/spectateDb';
import { readSpectate, updateSpectate } from '../../src/data/repos/spectate';
import { loadFeedRecords } from '../../src/data/repos/spectateFeed';
import { wipeAllData } from '../../src/data/repos/dataTools';
import { syncFollow } from '../../src/data/relay/spectateSync';
import { createPoller, IDLE_MS, LIVE_MS, type WatchState } from '../../src/data/relay/spectatePoll';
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
  items: [{ ref: { kind: 'exercise', slug: 'squat' }, status: 'done', order: 0, sets: [{ weightKg: 60, reps: 5, tag: 'working', doneAt: '2026-12-27T04:10:00.000Z' }] }],
});

const follow = () =>
  updateSpectate((s) => ({ ...s, follows: [{ linkId: LINK, dataKey: KEY, token: 't', myName: 'Asha', joinedAt: 0 }] }));
const rows = async (store: 'sessions' | 'prefs' | 'routines') => (await getSpecDb(LINK)).getAll(store);

const own = async () => {
  const db = await getDb();
  return JSON.stringify(await Promise.all([...ENTITY_STORES, 'outbox' as const].map((s) => db.getAll(s))));
};
const exists = async () => (await indexedDB.databases()).some((d) => d.name === specDbName(LINK));

beforeEach(async () => {
  await deleteSpecDb(LINK);
  await resetDb(true);
  feed = new Map();
  ended = false;
  offline = false;
  pageSize = 99;
  polls = [];
  await follow();
});
afterEach(() => {
  vi.useRealTimers();
  setOutboxEnabled(false);
});

describe('the copy', () => {
  it('fills its own database and leaves mine untouched', async () => {
    await sessionsRepo.put({ client_id: 'mine', id: 'mine', startedAt: '2026-12-27T01:00:00.000Z', items: [] } as never);
    await prefsRepo.put({ client_id: 'settings:training.units', value: 'kg' } as never);
    const before = await own();
    const backup = JSON.stringify((await exportAll({ includePhotos: true, now: 0 })).tables);
    const seen: string[] = [];
    const off = addChangeListener((s) => seen.push(s));
    setOutboxEnabled(true);

    await publish({ profile: { name: 'x', units: 'lb' }, sessions: [session('theirs', '2026-12-27T05:00:00.000Z')] });
    expect(await syncFollow(env, LINK)).toEqual({ state: 'ok', changed: true, live: false });
    off();

    expect((await rows('sessions')).map((r) => r.client_id)).toEqual(['theirs']);
    expect((await rows('prefs')).find((r) => r.client_id === 'settings:training.units')).toMatchObject({ value: 'lb' });
    expect(await own()).toBe(before);
    expect(JSON.stringify((await exportAll({ includePhotos: true, now: 0 })).tables)).toBe(backup);
    expect(seen).toEqual([]);
  });

  it('asks only for what changed, follows a workout from live to finished, and empties a month', async () => {
    await publish({ sessions: [session('s1')] });
    expect(await syncFollow(env, LINK)).toMatchObject({ live: true });
    polls = [];
    expect(await syncFollow(env, LINK)).toEqual({ state: 'ok', changed: false, live: true });
    expect(Object.keys(polls[0]!).sort()).toEqual(['live', 'plan', 'profile']);

    pageSize = 1; // the month and the emptied `live` arrive in separate replies
    await publish({ sessions: [session('s1', '2026-12-27T05:00:00.000Z')] });
    polls = [];
    expect(await syncFollow(env, LINK)).toMatchObject({ changed: true, live: false });
    expect(polls.length).toBeGreaterThan(1);
    expect(await rows('sessions')).toHaveLength(1);
    expect((await rows('sessions'))[0]).toMatchObject({ endedAt: '2026-12-27T05:00:00.000Z' });

    const empty = await sealPart({ linkId: LINK, dataKey: KEY }, 'sessions:2026-12', {}, env.random(12));
    if (!empty.ok) throw new Error(empty.error);
    feed.set('sessions:2026-12', { hash: await sha256Hex(empty.bytes), ct: toBase64(empty.bytes) });
    await syncFollow(env, LINK);
    expect(await rows('sessions')).toEqual([]);
  });

  it('keeps what it has when a part is missing, broken or the server cannot be reached', async () => {
    await publish({ sessions: [session('s1', '2026-12-27T05:00:00.000Z')] });
    await syncFollow(env, LINK);
    feed.delete('sessions:2026-12'); // dropped by the sharer's size limit
    await syncFollow(env, LINK);
    expect(await rows('sessions')).toHaveLength(1);
    feed.set('sessions:2026-12', { hash: 'f'.repeat(64), ct: toBase64(new Uint8Array(60)) });
    expect(await syncFollow(env, LINK)).toMatchObject({ state: 'ok', changed: false });
    expect(await rows('sessions')).toHaveLength(1);
    expect((await readSpecParts(LINK))['sessions:2026-12']!.hash).toBe('f'.repeat(64));
    offline = true;
    await expect(syncFollow(env, LINK)).rejects.toMatchObject({ code: 'offline' });
    expect(await rows('sessions')).toHaveLength(1);
  });

  it('gives back exactly what the sharer sent', async () => {
    const records: Obj = {
      profile: { units: 'lb', heightCm: 181, heightUnit: 'cm', level: 'advanced', birthDate: '1990-01-02', birthYear: '1990', sex: 'm', confirmedSets: ['s1:0:0'] },
      settings: { trimMinutes: 45, trimMarks: { squat: 'never' } },
      routines: [{ id: 'gym-prog:1', name: 'Gym', source: 'gym', daysPerWeek: 3, weekdays: [1], splitStyle: 'ppl', active: true, followed: true, days: [], scheduleMeta: { deloadWeeks: [], phaseLog: [{ id: 'p', kind: 'cut', startDay: '2026-12-01' }] } }],
      customExercises: [{ id: 'c1', name: 'Mine', slug: 'my-mine', kind: 'machine', machineSlug: null, muscles: [], repMin: 5, repMax: 8 }],
      exerciseChoices: [{ slug: 'squat', favourite: true, hidden: false }],
      marks: [{ muscle: 'biceps', kind: 'sore' }],
      goals: [{ id: 'g1', kind: 'weight', target: 80, start: 90, startDay: '2026-12-01' }],
      planState: [{ routineId: 'gym-prog:1', pointer: 2, overrides: {}, dayPicks: {}, decided: [], hintDone: [] }],
      dayLinks: { groups: [{ id: 'd', members: ['a', 'b'] }], no: ['a|c'] },
      sessions: [session('s1', '2026-12-27T05:00:00.000Z')],
      bodyStats: [{ day: '2026-12-20', kg: 82, fat: null, cm: {} }],
      intake: [{ id: 'i1', kind: 'water', amount: 250, day: '2026-12-26', at: 1 }],
    };
    await publish(records);
    await syncFollow(env, LINK);
    // Read the copy back with the sharer's own mapping, by putting its rows where that mapping looks.
    const copy = await getSpecDb(LINK);
    const mine = await getDb();
    for (const store of ENTITY_STORES) for (const row of await copy.getAll(store)) await mine.put(store, row);
    const parts = (r: Obj) => buildParts({ records: r, since: '2026-11-27', shareName: 'Sachin' });
    const sent = parts(records);
    const back = parts(await loadFeedRecords());
    expect(back.map((p) => p.key)).toEqual(sent.map((p) => p.key));
    for (const p of sent) {
      const got = back.find((b) => b.key === p.key)!.t;
      // Settings that were never set come back as the app's defaults, so they are compared by what was sent.
      for (const [name, list] of Object.entries(p.t)) expect(got[name], `${p.key} ${name}`).toMatchObject(list);
    }
  });
});

describe('the end of a link', () => {
  it('deletes the copy and forgets the person', async () => {
    await publish({ sessions: [session('s1')] });
    await syncFollow(env, LINK);
    expect(await exists()).toBe(true);
    ended = true;
    expect(await syncFollow(env, LINK)).toEqual({ state: 'ended' });
    expect(await exists()).toBe(false);
    expect((await readSpectate()).follows).toEqual([]);
  });

  it('"delete all data" removes the copy too', async () => {
    await publish({ sessions: [session('s1')] });
    await syncFollow(env, LINK);
    await wipeAllData();
    expect(await exists()).toBe(false);
  });
});

describe('polling', () => {
  it('runs every 10 s during a workout, else 30 s, pauses when hidden and after errors, and stops at the end', async () => {
    vi.useFakeTimers();
    let hidden = false;
    let next: 'live' | 'idle' | 'fail' | 'ended' = 'live';
    let runs = 0;
    const states: WatchState['state'][] = [];
    const p = createPoller({
      run: async () => {
        runs++;
        if (next === 'fail') throw new Error('x');
        return next === 'ended' ? { state: 'ended' } : { state: 'ok', changed: false, live: next === 'live' };
      },
      isHidden: () => hidden,
      onState: (s) => states.push(s.state),
    });
    const after = async (ms: number) => (await vi.advanceTimersByTimeAsync(ms), runs);
    p.wake();
    expect(await after(0)).toBe(1);
    expect(await after(LIVE_MS - 1)).toBe(1);
    next = 'idle';
    expect(await after(1)).toBe(2);
    expect(await after(IDLE_MS - 1)).toBe(2);
    next = 'fail';
    expect(await after(1)).toBe(3);
    expect(await after(IDLE_MS)).toBe(4); // first pause 30 s, then 60 s
    expect(await after(IDLE_MS)).toBe(4);
    expect(await after(IDLE_MS)).toBe(5);
    hidden = true;
    p.pause();
    expect(await after(10 * IDLE_MS)).toBe(5);
    hidden = false;
    next = 'ended';
    p.wake();
    expect(await after(10 * IDLE_MS)).toBe(6);
    p.wake();
    expect(await after(0)).toBe(6);
    expect(states.at(-1)).toBe('ended');
  });
});
