// Phase 202: the Mine / theirs choice, and keeping the copy on screen up to date. The UI uses this, never the store.
import { getDb, storeView } from '../local';
import { watchFollow, type WatchState } from '../relay/spectatePoll';
import { readSpectate, updateSpectate, type Followed } from './spectate';

export interface Watched {
  linkId: string;
  name?: string;
  seenAt?: number;
  told?: boolean;
}
const plain = ({ linkId, name, seenAt, told }: Followed): Watched => ({ linkId, name, seenAt, told });

export async function listWatched(): Promise<Watched[]> {
  return (await readSpectate()).follows.map(plain);
}

/** Changes what is stored about one followed person. Device bookkeeping in the viewer's own database. */
export async function noteWatched(linkId: string, patch: Partial<Watched>): Promise<void> {
  await updateSpectate((s) => ({ ...s, follows: s.follows.map((f) => (f.linkId === linkId ? { ...f, ...patch } : f)) }));
}

/** False when the person is no longer followed: the view must not open (it would make an empty database). */
export async function canView(linkId: string): Promise<boolean> {
  return (await readSpectate()).follows.some((f) => f.linkId === linkId);
}

/** Switch and load the app again on Today. */
export function openView(linkId: string | null, base: string, ended = false): void {
  storeView(linkId, ended);
  location.replace(base);
}

/** Their name as their feed gives it. Call only in a view. */
export async function viewedName(): Promise<string | undefined> {
  const v = (await (await getDb()).get('prefs', 'settings:account.name'))?.value;
  return typeof v === 'string' && v ? v : undefined;
}

/** Fetches while the view is open and visible. `onState` comes after the bookkeeping is stored. */
export function watchView(linkId: string, onState: (s: WatchState, now: Watched | undefined) => void): () => void {
  return watchFollow(linkId, (s) => {
    void (async () => {
      if (s.state === 'ok' || s.state === 'update_app') {
        const name = await viewedName().catch(() => undefined);
        await noteWatched(linkId, { seenAt: Date.now(), ...(name ? { name } : {}) });
      }
      onState(s, (await listWatched()).find((w) => w.linkId === linkId));
    })().catch(() => undefined);
  });
}
