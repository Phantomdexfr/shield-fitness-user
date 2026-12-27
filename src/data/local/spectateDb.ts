// One database per followed person (Phase 201, contract/spectate.md 7): `sf-spec-<link_id>`, the same schema as the
// person's own, which it never touches. Written straight through IndexedDB, not through the repos, so no outbox row,
// backup trigger or spectate upload can ever come from someone else's data. Only the sync writes here.

import { deleteDB, type IDBPDatabase } from 'idb';
import { openSfDb, type SfDb } from './db';
import { specDbName } from './view';
import { storesFromParts, type SpecStore } from '../../shared/spectate/restore';
import type { PartTables } from '../../shared/spectate/filter';

export { specDbName };

/** `t` is what the rows are built from; `hash` is what the server is told we have. */
export interface StoredPart {
  hash: string;
  t: PartTables;
}
const PART = 'spec.part:';

const open = new Map<string, Promise<IDBPDatabase<SfDb>>>();

export function getSpecDb(linkId: string): Promise<IDBPDatabase<SfDb>> {
  let db = open.get(linkId);
  if (!db) {
    db = openSfDb(specDbName(linkId)).then((d) => {
      // Another tab is deleting it: let go, so the delete is not left waiting.
      d.addEventListener('versionchange', () => {
        d.close();
        open.delete(linkId);
      });
      return d;
    });
    open.set(linkId, db);
  }
  return db;
}

export async function readSpecParts(linkId: string): Promise<Record<string, StoredPart>> {
  const rows = await (await getSpecDb(linkId)).getAll('kv');
  return Object.fromEntries(rows.filter((r) => r.key.startsWith(PART)).map((r) => [r.key.slice(PART.length), r.value as StoredPart]));
}

/** Stores the received parts and rebuilds every row from all parts held, in one transaction: a reader sees old or new. */
export async function writeSpecParts(linkId: string, changed: Record<string, StoredPart>): Promise<void> {
  const parts = { ...(await readSpecParts(linkId)), ...changed };
  const stores = storesFromParts(Object.fromEntries(Object.entries(parts).map(([k, p]) => [k, p.t])));
  const names = Object.keys(stores) as SpecStore[];
  const tx = (await getSpecDb(linkId)).transaction(['kv', ...names], 'readwrite');
  for (const [key, value] of Object.entries(changed)) void tx.objectStore('kv').put({ key: PART + key, value });
  for (const name of names) {
    const store = tx.objectStore(name);
    void store.clear();
    for (const row of stores[name]) void store.put(row);
  }
  await tx.done;
}

export async function deleteSpecDb(linkId: string): Promise<void> {
  const db = open.get(linkId);
  open.delete(linkId);
  (await db?.catch(() => undefined))?.close();
  await deleteDB(specDbName(linkId));
}
