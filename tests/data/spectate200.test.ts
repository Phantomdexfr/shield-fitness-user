// Phase 200: the sharer's publishing, against a mocked server. Real repo writes, real encryption.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bodyStatsRepo, customExercisesRepo, favouritesRepo, goalsRepo, intakeRepo, marksRepo, photosRepo, prefsRepo, resetDb, routinesRepo, sessionsRepo, addChangeListener } from '../../src/data/local';
import { readSpectate, updateSpectate } from '../../src/data/repos/spectate';
import { publishOnce } from '../../src/data/relay/spectatePublish';
import { ASK_MS, createPublisher, DEBOUNCE_MS, RETRY_MS } from '../../src/data/relay/spectateTriggers';
import type { SpecEnv } from '../../src/data/relay/spectateFlow';
import { openPart } from '../../src/shared/spectate/crypto';
import { floorFor, packRequests, type Upload } from '../../src/shared/spectate/publish';
import { fromBase64 } from '../../src/shared/planShare/crypto';
import type { PartTables } from '../../src/shared/spectate/filter';

const NOW = Date.parse('2026-12-27T06:00:00.000Z');
const config = { url: 'https://core.test/functions/v1', anon: 'anon-key' };
const LINK = 'ab'.repeat(16);
const KEY = new Uint8Array(32).fill(7);

let calls: { name: string; body: any }[] = [];
let held = new Map<string, string>();
let offline = false;
let reply: 'ok' | 'ended' | 'too_large' = 'ok';
let listState: 'invited' | 'joined' = 'invited';

const server: typeof fetch = async (url, init) => {
  const name = String(url).split('/').pop()!;
  const body = JSON.parse(String(init!.body));
  if (offline) throw new TypeError('offline');
  calls.push({ name, body });
  if (name === 'spec_list') return new Response(JSON.stringify({ links: [{ link_id: LINK, state: listState }] }));
  if (reply === 'ok')
    for (const l of body.links) {
      for (const p of l.put) held.set(p.key, p.ct);
      for (const k of l.drop) held.delete(k);
    }
  return new Response(JSON.stringify({ links: body.links.map((l: any) => ({ link_id: l.link_id, state: reply })) }));
};
const env: SpecEnv = { relay: { fetch: server, config }, random: (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), now: () => NOW };

const share = (state: 'invited' | 'joined' = 'joined') =>
  updateSpectate((s) => ({ ...s, owner: 'owner-token', shareName: 'Sachin', mine: [{ linkId: LINK, dataKey: KEY, since: '2026-11-27', expiresAtMs: NOW + 600_000, state }] }));

const open = async (key: string): Promise<PartTables> => {
  const r = await openPart({ linkId: LINK, dataKey: KEY }, key, fromBase64(held.get(key)!)!);
  if (!r.ok) throw new Error(r.error);
  return r.t;
};
const sentKeys = () => calls.filter((c) => c.name === 'spec_publish').flatMap((c) => c.body.links.flatMap((l: any) => l.put.map((p: any) => p.key)));

const set = (kg: number) => ({ weightKg: kg, reps: 5, tag: 'working', doneAt: '2026-12-27T05:00:00.000Z' });
const workout = (id: string, startedAt: string, sets = [set(60)], endedAt?: string) =>
  sessionsRepo.put({
    client_id: id, id, startedAt, ...(endedAt ? { endedAt } : {}), note: 'SECRET session',
    items: [{ ref: { kind: 'exercise', slug: 'squat' }, status: 'done', order: 0, note: 'SECRET item', sets }],
  } as never);

beforeEach(async () => {
  await resetDb(true);
  calls = [];
  held = new Map();
  offline = false;
  reply = 'ok';
  listState = 'invited';
});
afterEach(() => vi.useRealTimers());

describe('nobody watching', () => {
  it('sends nothing at all with no invite', async () => {
    await workout('s1', '2026-12-27T04:00:00.000Z');
    await publishOnce(env);
    expect(calls).toEqual([]);
  });

  it('only asks while an invite is open, and publishes once someone joins', async () => {
    await workout('s1', '2026-12-27T04:00:00.000Z');
    await share('invited');
    expect(await publishOnce(env)).toEqual({ invited: true, again: false });
    expect(calls.map((c) => c.name)).toEqual(['spec_list']);
    listState = 'joined';
    await publishOnce(env);
    expect(sentKeys()).toEqual(['profile', 'plan', 'live']);
  });
});

describe('what goes out', () => {
  it('maps every local store, and no note or photo', async () => {
    const pref = (client_id: string, value: unknown) => prefsRepo.put({ client_id, value } as never);
    await pref('settings:training.units', 'lb');
    await pref('body-height', 181);
    await pref('badges.profile', { sex: 'm', confirmed: ['s1:0:0', 'old:0:0'], peaks: { chest: 3 } });
    await pref('trim:minutes', 45);
    await pref('schedule-state:r1', { pointer: 2 });
    await pref('daylink:no:a|b', true);
    await routinesRepo.put({ client_id: 'r1', id: 'r1', name: 'PPL', source: 'mine', daysPerWeek: 3, weekdays: [], splitStyle: 'ppl', active: true, days: [] } as never);
    await customExercisesRepo.put({ client_id: 'c1', id: 'c1', name: 'Mine', slug: 'my-mine', kind: 'machine', machineSlug: null, muscles: [], repMin: 5, repMax: 8, note: 'SECRET custom' } as never);
    await favouritesRepo.put({ client_id: 'ex:squat', slug: 'squat', favourite: true, hidden: false, note: 'SECRET fav' });
    await favouritesRepo.put({ client_id: 'ex:curl', slug: 'curl', favourite: false, hidden: false, note: 'SECRET only' });
    await marksRepo.put({ client_id: 'mk:biceps', muscle: 'biceps', kind: 'sore' });
    await goalsRepo.put({ client_id: 'g1', kind: 'weight', target: 80, start: 90, startDay: '2026-12-01' });
    await intakeRepo.put({ client_id: 'i1', kind: 'water', amount: 250, day: '2026-12-26', at: NOW });
    await intakeRepo.put({ client_id: 'i0', kind: 'water', amount: 250, day: '2026-11-26', at: NOW });
    await bodyStatsRepo.put({ client_id: 'bw:2026-12-20', day: '2026-12-20', kg: 82 });
    await photosRepo.put({ client_id: 'ph', mime: 'image/png', data: 'data:SECRETPHOTO' });
    await workout('s1', '2026-12-26T04:00:00.000Z', [set(100)], '2026-12-26T05:00:00.000Z');
    await workout('old', '2026-11-26T04:00:00.000Z', [set(90)], '2026-11-26T05:00:00.000Z');
    await share();
    await publishOnce(env);

    expect([...held.keys()].sort()).toEqual(['body:2026-12', 'live', 'plan', 'profile', 'sessions:2026-12']);
    const all: PartTables = Object.assign({}, await open('profile'), await open('plan'), await open('body:2026-12'), await open('sessions:2026-12'));
    expect(all.profile![0]).toMatchObject({ name: 'Sachin', units: 'lb', heightCm: 181, sex: 'm', confirmedSets: ['s1:0:0'] });
    expect(all.settings![0]).toMatchObject({ trimMinutes: 45 });
    expect(Object.keys(all).sort()).toEqual(['bodyStats', 'customExercises', 'dayLinks', 'exerciseChoices', 'goals', 'intake', 'marks', 'planState', 'profile', 'routines', 'sessions', 'settings']);
    expect(all.exerciseChoices).toEqual([{ slug: 'squat', favourite: true, hidden: false }]);
    expect(all.goals![0]).toMatchObject({ id: 'g1', target: 80 });
    expect(all.intake!.map((r) => r.id)).toEqual(['i1']);
    expect(all.planState![0]).toMatchObject({ routineId: 'r1', pointer: 2 });
    expect(all.sessions!.map((r) => r.id)).toEqual(['s1']);
    expect(JSON.stringify(all)).not.toContain('SECRET');
    expect(JSON.stringify(all)).not.toContain('peaks');
  });

  it('sends only changes: the live workout, then its month', async () => {
    await share();
    await workout('s1', '2026-12-27T04:00:00.000Z');
    await publishOnce(env);
    calls = [];
    await publishOnce(env);
    expect(calls).toEqual([]);

    await workout('s1', '2026-12-27T04:00:00.000Z', [set(60), set(65)]);
    await publishOnce(env);
    expect(sentKeys()).toEqual(['live']);
    expect((await open('live')).sessions).toHaveLength(1);

    calls = [];
    await workout('s1', '2026-12-27T04:00:00.000Z', [set(60), set(65)], '2026-12-27T05:00:00.000Z');
    await publishOnce(env);
    expect(sentKeys()).toEqual(['sessions:2026-12', 'live']);
    expect(await open('live')).toEqual({});

    calls = [];
    await sessionsRepo.remove('s1');
    await publishOnce(env);
    expect(sentKeys()).toEqual(['sessions:2026-12']); // emptied, not dropped
    expect(await open('sessions:2026-12')).toEqual({});
  });

  it('keeps the change while offline, and the latest content wins', async () => {
    await share();
    await publishOnce(env);
    offline = true;
    await workout('s1', '2026-12-27T04:00:00.000Z');
    await expect(publishOnce(env)).rejects.toMatchObject({ code: 'offline' });
    await workout('s1', '2026-12-27T04:00:00.000Z', [set(70)]);
    offline = false;
    calls = [];
    await publishOnce(env);
    expect(sentKeys()).toEqual(['live']);
    expect(JSON.stringify(await open('live'))).toContain('"weightKg":70');
  });

  it('forgets a spectator who left, and then sends nothing', async () => {
    await share();
    reply = 'ended';
    await publishOnce(env);
    expect((await readSpectate()).mine).toEqual([]);
    calls = [];
    await workout('s1', '2026-12-27T04:00:00.000Z');
    await publishOnce(env);
    expect(calls).toEqual([]);
  });

  it('drops the oldest month when the server says too large', async () => {
    await share();
    await workout('s1', '2026-11-28T04:00:00.000Z', [set(60)], '2026-11-28T05:00:00.000Z');
    await workout('s2', '2026-12-20T04:00:00.000Z', [set(60)], '2026-12-20T05:00:00.000Z');
    await publishOnce(env);
    reply = 'too_large';
    await workout('s3', '2026-12-27T04:00:00.000Z');
    expect((await publishOnce(env)).again).toBe(true);
    reply = 'ok';
    calls = [];
    await publishOnce(env);
    expect(calls[0]!.body.links[0].drop).toEqual(['sessions:2026-11']);
    expect(held.has('sessions:2026-11')).toBe(false);
  });
});

describe('limits', () => {
  it('raises the floor to stay within 64 parts and 3 MB', () => {
    const months = (n: number, size: number) =>
      Object.fromEntries(Array.from({ length: n }, (_, i) => [`sessions:${2020 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, size]));
    expect(floorFor(months(64, 10), undefined)).toBeUndefined();
    expect(floorFor({ profile: 10, ...months(64, 10) }, undefined)).toBe('2020-01');
    expect(floorFor(months(8, 512 * 1024), undefined)).toBe('2020-02');
  });

  it('cuts requests to the size limit and loses nothing', () => {
    const uploads: Upload[] = ['a', 'b'].map((link_id) => ({ link_id, drop: ['live'], put: [1, 2, 3].map((n) => ({ key: `k${n}`, ct: 'x'.repeat(400) })) }));
    const out = packRequests('o', uploads, 1000);
    for (const links of out) expect(JSON.stringify({ owner: 'o', links }).length).toBeLessThanOrEqual(1000);
    const flat = out.flat();
    expect(flat.flatMap((u) => u.put.map((p) => u.link_id + p.key))).toEqual(['ak1', 'ak2', 'ak3', 'bk1', 'bk2', 'bk3']);
    expect(flat.flatMap((u) => u.drop)).toEqual(['live', 'live']);
  });
});

describe('when it runs', () => {
  it('is told about saved rows', async () => {
    const seen: string[] = [];
    const off = addChangeListener((store) => seen.push(store));
    await workout('s1', '2026-12-27T04:00:00.000Z');
    off();
    await workout('s2', '2026-12-27T04:00:00.000Z');
    expect(seen).toEqual(['sessions']);
  });

  it('waits 2 s, pauses after a failure, and asks about an invite at a slow pace', async () => {
    vi.useFakeTimers();
    let fail = true;
    let invited = false;
    const asks: boolean[] = [];
    const p = createPublisher({
      run: async (ask) => {
        asks.push(ask);
        if (fail) throw new Error('offline');
        return { invited, again: false };
      },
      now: () => Date.now(),
      isHidden: () => false,
    });
    p.changed();
    p.changed();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 1);
    expect(asks).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(asks).toHaveLength(1);

    p.changed(); // a change does not shorten the pause
    await vi.advanceTimersByTimeAsync(RETRY_MS - 1);
    expect(asks).toHaveLength(1);
    fail = false;
    await vi.advanceTimersByTimeAsync(1);
    expect(asks).toHaveLength(2);

    invited = true;
    p.wake(); // network back: at once
    await vi.advanceTimersByTimeAsync(0);
    expect(asks).toHaveLength(3);
    p.changed();
    await vi.advanceTimersByTimeAsync(DEBOUNCE_MS);
    expect(asks[3]).toBe(false); // too soon to ask again
    await vi.advanceTimersByTimeAsync(ASK_MS);
    expect(asks[4]).toBe(true);
    p.stop();
  });
});
