// Fetching a followed person's feed (Phase 201, contract/spectate.md 4 and 7). Only parts that differ are asked for. The
// copy on this device is deleted only when the server says the link ended, never on an error or a missing part.

import { fromBase64 } from '../../shared/planShare/crypto';
import { openPart } from '../../shared/spectate/crypto';
import { deleteSpecDb, readSpecParts, writeSpecParts, type StoredPart } from '../local/spectateDb';
import { readSpectate, updateSpectate } from '../repos/spectate';
import { assertOwnData } from '../local/view';
import { RelayError } from './client';
import { specLeave, specPoll } from './spectateClient';
import { fail, type SpecEnv, type SpecError } from './spectateFlow';

export type SyncResult =
  | { state: 'ok'; changed: boolean; live: boolean }
  /** The sharer removed this device, or it left: the copy is gone. */
  | { state: 'ended' }
  /** The sharer's app is newer than this one: nothing was changed. */
  | { state: 'update_app' };

/** A full link is 64 parts, so this is never reached by a server that keeps the contract. */
const MAX_PAGES = 70;

/** Deletes the copy first, so a failure in between is repaired by the next "ended". */
export async function wipeFollow(linkId: string): Promise<void> {
  await deleteSpecDb(linkId);
  await updateSpectate((s) => ({ ...s, follows: s.follows.filter((f) => f.linkId !== linkId) }));
}

/** Stop watching (Phase 205): the server first, then the copy. Nothing changes when the server cannot be told. */
export async function leaveFollow(env: SpecEnv, linkId: string): Promise<{ ok: true } | { ok: false; error: SpecError }> {
  assertOwnData();
  const follow = (await readSpectate()).follows.find((f) => f.linkId === linkId);
  try {
    if (follow) await specLeave(linkId, follow.token, env.relay);
  } catch (e) {
    // A server that no longer knows this link has nothing left to stop.
    if (!(e instanceof RelayError && (e.code === 'not_found' || e.code === 'unauthorized'))) return fail(e);
  }
  await wipeFollow(linkId);
  return { ok: true };
}

/** Throws `RelayError` when the server cannot be reached or says no; nothing is changed then. */
async function sync(env: SpecEnv, linkId: string): Promise<SyncResult> {
  const follow = (await readSpectate()).follows.find((f) => f.linkId === linkId);
  if (!follow) return { state: 'ended' };
  const held = await readSpecParts(linkId);
  const have = Object.fromEntries(Object.entries(held).map(([k, p]) => [k, p.hash]));
  const got: Record<string, StoredPart> = {};
  let changed = false;

  for (let page = 0; page < MAX_PAGES; page++) {
    const reply = await specPoll(linkId, follow.token, have, env.relay);
    if (reply.state === 'ended') {
      await wipeFollow(linkId);
      return { state: 'ended' };
    }
    if (reply.state !== 'active') break;
    let fresh = 0;
    for (const p of reply.parts) {
      if (have[p.key] === p.hash) continue;
      const bytes = fromBase64(p.ct);
      const r = bytes ? await openPart(follow, p.key, bytes) : ({ ok: false, error: 'corrupt' } as const);
      if (!r.ok && r.error === 'too_new') return { state: 'update_app' };
      have[p.key] = p.hash;
      fresh++;
      // A part that cannot be read keeps its old content and is not asked for again until it changes.
      got[p.key] = { hash: p.hash, t: r.ok ? r.t : (held[p.key]?.t ?? {}) };
      if (r.ok) changed = true;
    }
    if (!reply.more || !fresh) break;
  }

  // The person may have left while this was on its way.
  if (!(await readSpectate()).follows.some((f) => f.linkId === linkId)) return { state: 'ended' };
  if (Object.keys(got).length) await writeSpecParts(linkId, got);
  const live = got.live ?? held.live;
  return { state: 'ok', changed, live: !!live?.t.sessions?.length };
}

const running = new Map<string, Promise<SyncResult>>();

/** One fetch at a time per link; a second caller gets the same answer. */
export function syncFollow(env: SpecEnv, linkId: string): Promise<SyncResult> {
  let p = running.get(linkId);
  if (!p) {
    p = sync(env, linkId).finally(() => running.delete(linkId));
    running.set(linkId, p);
  }
  return p;
}
