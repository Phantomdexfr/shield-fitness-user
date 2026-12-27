// Phase 202: in a view every write path is refused, the reads are the followed person's, and nothing changes.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  ENTITY_STORES, bodyStatsRepo, createRepo, exportAll, getDb, getOwnDb, importAll, prefsRepo, resetDb, routinesRepo, sessionsRepo,
} from '../../src/data/local';
import { buildAllChunks, buildChunk } from '../../src/data/local/chunks';
import { ReadOnlyViewError, setViewForTest } from '../../src/data/local/view';
import { deleteSpecDb, getSpecDb, writeSpecParts } from '../../src/data/local/spectateDb';
import { readSpectate, updateSpectate } from '../../src/data/repos/spectate';
import { wipeAllData } from '../../src/data/repos/dataTools';
import { readPref, writePref } from '../../src/data/repos/prefs';
import { setUxMaster, setUxSwitch } from '../../src/data/repos/ux';
import { listWatched, noteWatched, viewedName } from '../../src/data/repos/spectateView';
import { cancelShare, receivePlan, startShare } from '../../src/data/relay/shareFlow';
import { joinInvite, refreshLinks, startInvite } from '../../src/data/relay/spectateFlow';
import { publishOnce } from '../../src/data/relay/spectatePublish';
import { getTimers, resetTimersForTest, setRest } from '../../src/app/timers';
import { VIEW_ROUTES, viewAllows } from '../../src/app/viewMode';
import { ROUTES } from '../../src/app/routes';
import { copyAge } from '../../src/shared/spectate/view';

const LINK = 'ef'.repeat(16);
const STORES = [...ENTITY_STORES, 'kv', 'meta', 'outbox'] as const;
const dump = async (db: Awaited<ReturnType<typeof getOwnDb>>) => JSON.stringify(await Promise.all(STORES.map((s) => db.getAll(s))));
const snapshot = async () => [await dump(await getOwnDb()), await dump(await getSpecDb(LINK))];
const refused = (p: () => unknown) => expect((async () => p())()).rejects.toBeInstanceOf(ReadOnlyViewError);

beforeEach(async () => {
  setViewForTest(null);
  await deleteSpecDb(LINK);
  await resetDb(true);
  await sessionsRepo.put({ client_id: 'mine', id: 'mine', startedAt: '2026-12-27T01:00:00.000Z', items: [] } as never);
  await writePref('training.units', 'kg');
  await writePref('appearance.density', 'compact');
  await updateSpectate((s) => ({ ...s, follows: [{ linkId: LINK, dataKey: new Uint8Array(32), token: 't', myName: 'Asha', joinedAt: 0 }] }));
  await writeSpecParts(LINK, {
    profile: { hash: 'a', t: { profile: [{ name: 'Sachin', units: 'lb' }] } },
    'sessions:2026-12': { hash: 'b', t: { sessions: [{ id: 'theirs', startedAt: '2026-12-26T04:00:00.000Z', endedAt: '2026-12-26T05:00:00.000Z', items: [] }] } },
  });
  setViewForTest(LINK);
});

describe('view only', () => {
  it('reads their data, keeps my look and phone settings', async () => {
    expect((await sessionsRepo.list()).map((r) => r.client_id)).toEqual(['theirs']);
    expect(await sessionsRepo.get('mine')).toBeUndefined();
    expect(await readPref('training.units')).toBe('lb');
    expect(await readPref('appearance.density')).toBe('compact');
    expect((await prefsRepo.list()).map((r) => r.client_id)).toContain('settings:appearance.density');
    expect(await viewedName()).toBe('Sachin');
    expect(await bodyStatsRepo.list()).toEqual([]);
  });

  it('refuses every repo and database write, in every store', async () => {
    const before = await snapshot();
    for (const store of ENTITY_STORES) {
      const repo = createRepo(store);
      await refused(() => repo.put({ client_id: 'x' } as never));
      await refused(() => repo.remove('theirs'));
    }
    const db = await getDb();
    for (const s of STORES) {
      await refused(() => db.put(s as never, { client_id: 'x', key: 'x' } as never));
      await refused(() => db.add(s as never, { client_id: 'y', key: 'y' } as never));
      await refused(() => db.delete(s as never, 'theirs' as never));
      await refused(() => db.clear(s as never));
      await refused(() => db.transaction(s as never, 'readwrite'));
    }
    expect(await snapshot()).toEqual(before);
  });

  it('refuses settings, files, backup, share, invite, publish and delete all', async () => {
    const before = await snapshot();
    const env = { relay: {}, random: (n: number) => new Uint8Array(n), now: () => 0 };
    for (const write of [
      () => writePref('training.units', 'kg'),
      () => writePref('appearance.density', 'comfortable'),
      () => setUxSwitch('layout', false),
      () => setUxMaster('classic'),
      () => routinesRepo.put({ client_id: 'r' } as never),
      () => exportAll({ includePhotos: true, now: 0 }),
      () => importAll('{}'),
      () => buildAllChunks(),
      () => buildChunk('plan'),
      () => wipeAllData(),
      () => startShare(env as never, {} as never),
      () => cancelShare('x', {}),
      () => receivePlan(env as never, new Uint8Array(16)),
      () => startInvite(env, 'A', '1d' as never),
      () => refreshLinks(env),
      () => joinInvite(env, {} as never, 'A'),
      () => publishOnce(env),
    ]) await refused(write);
    expect(await snapshot()).toEqual(before);
  });

  it('starts no timer', () => {
    resetTimersForTest();
    setRest({ sessionId: 's', endsAt: Date.now() + 60_000 } as never);
    expect(getTimers().rest).toBeNull();
  });

  it('keeps my follow notes in my own database', async () => {
    await noteWatched(LINK, { seenAt: 5, name: 'Sachin', told: true });
    expect(await listWatched()).toEqual([{ linkId: LINK, name: 'Sachin', seenAt: 5, told: true }]);
    setViewForTest(null);
    expect((await readSpectate()).follows[0]!.seenAt).toBe(5);
    expect((await sessionsRepo.list()).map((r) => r.client_id)).toEqual(['mine']);
  });
});

describe('what a view shows', () => {
  it('has only known routes and none that edits, shares, backs up or reaches a gym', () => {
    const ids = new Set(ROUTES.map((r) => r.id));
    for (const id of VIEW_ROUTES) expect(ids.has(id), id).toBe(true);
    for (const r of ROUTES) {
      if (/^(ai-|settings-(backup|gym|data)|gym-|spectate|share)|-new$|-edit$|quick|welcome|photos|scan/.test(r.id)) {
        expect(VIEW_ROUTES.has(r.id), r.id).toBe(false);
      }
    }
  });
  it('does not open a new workout', () => {
    expect([viewAllows('session', { id: 'new' }), viewAllows('session', { id: 's1' })]).toEqual([false, true]);
  });
  it('says how old the copy is', () => {
    expect([copyAge(0, 59_000), copyAge(0, 120_000), copyAge(0, 7_200_000), copyAge(0, 2 * 86_400_000)]).toEqual([
      { unit: 'now' }, { unit: 'min', n: 2 }, { unit: 'hour', n: 2 }, { unit: 'day', n: 2 },
    ]);
  });
});
