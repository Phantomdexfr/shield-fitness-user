// Phase 181: combine, refuse and separate as stored rows, and their trip through a `.shield` backup.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { exportAll, importAll, prefsRepo, resetDb, setClock, NEVER_SYNCED } from '../../src/data/local';
import { readDayLinks, saveDayLinks } from '../../src/data/repos/dayLinks';
import { combineDays, groupOf, noKey, refuseDays, separateDay } from '../../src/shared/dayMatch';

let tick = 1000;
const fresh = async () => {
  await resetDb();
  (globalThis as { indexedDB: IDBFactory }).indexedDB = new IDBFactory();
};
beforeEach(async () => {
  await fresh();
  setClock(() => ++tick);
});

const save = async (make: (l: Awaited<ReturnType<typeof readDayLinks>>) => Awaited<ReturnType<typeof readDayLinks>>) => {
  const prev = await readDayLinks();
  await saveDayLinks(prev, make(prev));
  return readDayLinks();
};

describe('stored day links', () => {
  it('combines, grows and separates, leaving one row per group', async () => {
    await save((l) => combineDays(l, ['r:a:1', 'r:b:1'], 'g1'));
    const grown = await save((l) => combineDays(l, ['r:a:1', 'f:x'], 'g2'));
    expect(grown.groups).toEqual([{ id: 'g2', members: ['r:a:1', 'r:b:1', 'f:x'] }]);
    const less = await save((l) => separateDay(l, 'r:b:1'));
    expect(groupOf('r:a:1', less)).toEqual(['r:a:1', 'f:x']);
    expect((await save((l) => separateDay(l, 'f:x'))).groups).toEqual([]);
    expect(await prefsRepo.get('daylink:g:g2')).toBeUndefined();
  });
  it('remembers "Not the same"', async () => {
    const l = await save((x) => refuseDays(x, 'r:a:1', ['f:x']));
    expect(l.no).toEqual([noKey('r:a:1', 'f:x')]);
  });
  it('travels in a file backup, removals too, and is never synced', async () => {
    await save((l) => combineDays(refuseDays(l, 'r:a:1', ['f:x']), ['r:a:1', 'r:b:1'], 'g1'));
    const combined = await exportAll();
    await save((l) => separateDay(l, 'r:b:1'));
    const separated = await exportAll();
    await fresh();
    await importAll(combined);
    expect(await readDayLinks()).toEqual({ groups: [{ id: 'g1', members: ['r:a:1', 'r:b:1'] }], no: [noKey('r:a:1', 'f:x')] });
    await importAll(separated); // newer wins
    expect((await readDayLinks()).groups).toEqual([]);
    expect(NEVER_SYNCED).toContain('prefs');
  });
});
