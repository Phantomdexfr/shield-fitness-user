// Spectate keys, tokens and link lists (Phase 199). Device only: the `kv` store is never backed up, synced or exported
// (contract/spectate.md 3), and "delete all data" removes it with the database.

// Always the person's own database, also while someone else's is on screen (Phase 202).
import { getOwnDb as getDb } from '../local';
import type { LinkLedger } from '../../shared/spectate/publish';

export interface OwnLink {
  linkId: string;
  dataKey: Uint8Array;
  /** First day shared with this person. */
  since: string;
  expiresAtMs: number;
  state: 'invited' | 'joined';
  /** The spectator's name, known once they joined. */
  who?: string;
  /** Last time the server heard from them (Phase 205). */
  seenAt?: number;
}
export interface Followed {
  linkId: string;
  dataKey: Uint8Array;
  token: string;
  myName: string;
  joinedAt: number;
  /** Their name, from their feed; unknown before the first fetch. */
  name?: string;
  /** Last time the server was reached for this view. */
  seenAt?: number;
  /** "Numbers come from the shared period" was shown. */
  told?: boolean;
}
export interface SpectateState {
  /** Owner token, base64url. Never in a QR. */
  owner?: string;
  shareName: string;
  mine: OwnLink[];
  follows: Followed[];
}

const KEY = 'spectate';
const FEED_KEY = 'spectate.feed';
const empty = (): SpectateState => ({ shareName: '', mine: [], follows: [] });

export async function readSpectate(): Promise<SpectateState> {
  return { ...empty(), ...((await (await getDb()).get('kv', KEY))?.value as Partial<SpectateState> | undefined) };
}

/** Read, change and write in one transaction, so two callers cannot lose each other's change. */
export async function updateSpectate(change: (s: SpectateState) => SpectateState): Promise<SpectateState> {
  const tx = (await getDb()).transaction('kv', 'readwrite');
  const next = change({ ...empty(), ...((await tx.store.get(KEY))?.value as Partial<SpectateState> | undefined) });
  await tx.store.put({ key: KEY, value: next });
  await tx.done;
  return next;
}

/** What the server already holds, per link (Phase 200). Written by the publisher only; device only like the rest. */
export async function readFeedLedger(): Promise<Record<string, LinkLedger>> {
  return { ...((await (await getDb()).get('kv', FEED_KEY))?.value as Record<string, LinkLedger> | undefined) };
}
export async function writeFeedLedger(ledger: Record<string, LinkLedger>): Promise<void> {
  await (await getDb()).put('kv', { key: FEED_KEY, value: ledger });
}
