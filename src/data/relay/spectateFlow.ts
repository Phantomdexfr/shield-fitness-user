// Invite and join (Phase 199, contract/spectate.md 3, 4, 6). Randomness, time and the server are passed in.

import { assertOwnData } from '../local/view';
import { istDayKey } from '../../shared/dates';
import { sinceFor, type SharePick } from '../../shared/spectate/filter';
import { inviteId, openWho, parseQrPayload, qrPayload, sealWho, type Invite } from '../../shared/spectate/crypto';
import { fromBase64, toBase64, toHex } from '../../shared/planShare/crypto';
import { readSpectate, updateSpectate } from '../repos/spectate';
import { RelayError, type RelayDeps } from './client';
import { specClaim, specInvite, specList, specRemove, type ListedLink } from './spectateClient';

export const MAX_FOLLOWS = 5;
/** The server enforces it (contract/spectate.md 1); the screen uses it to hide the invite button. */
export const MAX_WATCHERS = 5;
const INVITE_MS = 10 * 60 * 1000;

export interface SpecEnv {
  relay: RelayDeps;
  random: (n: number) => Uint8Array;
  now: () => number;
}
export const specEnv = (): SpecEnv => ({ relay: {}, random: (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), now: () => Date.now() });

export type SpecError = 'used' | 'full' | 'limit' | 'offline' | 'too_new' | 'rate_limited' | 'server';
type Res<T> = { ok: true; value: T } | { ok: false; error: SpecError };

export const fail = (e: unknown): { ok: false; error: SpecError } => {
  const c = e instanceof RelayError ? e.code : 'server';
  return { ok: false, error: c === 'offline' || c === 'rate_limited' ? c : c === 'limit_reached' ? 'limit' : c === 'not_found' ? 'used' : 'server' };
};

const base64url = (b: Uint8Array): string => toBase64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const name30 = (s: string): string => [...s.trim()].slice(0, 30).join('');

export async function startInvite(env: SpecEnv, name: string, pick: SharePick): Promise<Res<{ linkId: string; payload: string; expiresAtMs: number }>> {
  assertOwnData();
  const fresh = base64url(env.random(32));
  const { owner } = await updateSpectate((s) => ({ ...s, owner: s.owner ?? fresh, shareName: name30(name) }));
  const invite: Invite = { linkId: toHex(env.random(16)), dataKey: env.random(32), inviteSecret: env.random(16) };
  const now = env.now();
  try {
    const r = await specInvite(owner!, invite.linkId, await inviteId(invite.inviteSecret), env.relay);
    // The server's time is used only when it is believable, so a wrong phone clock cannot expire a new QR at once.
    const at = Date.parse(r.expiresAt);
    const expiresAtMs = at > now && at <= now + INVITE_MS + 5 * 60 * 1000 ? at : now + INVITE_MS;
    const link = { linkId: invite.linkId, dataKey: invite.dataKey, since: sinceFor(istDayKey(now), pick), expiresAtMs, state: 'invited' as const };
    await updateSpectate((s) => ({ ...s, mine: [...s.mine, link] }));
    return { ok: true, value: { linkId: invite.linkId, payload: qrPayload(invite), expiresAtMs } };
  } catch (e) {
    return fail(e);
  }
}

/** Ask the server who has joined. Ended links and invites that expired unused are forgotten. Returns this device's links. */
export async function refreshLinks(env: SpecEnv) {
  assertOwnData();
  const state = await readSpectate();
  if (!state.owner || !state.mine.length) return state.mine;
  const { links } = await specList(state.owner, env.relay);
  const listed = new Map<string, ListedLink>(links.map((l) => [l.link_id, l]));
  const names = new Map<string, string>();
  for (const m of state.mine) {
    const who = listed.get(m.linkId)?.who;
    const bytes = who ? fromBase64(who) : null;
    const name = bytes ? await openWho(m, bytes) : null;
    if (name) names.set(m.linkId, name);
  }
  const next = await updateSpectate((s) => ({
    ...s,
    mine: s.mine.flatMap((m) => {
      const l = listed.get(m.linkId);
      if (l?.state === 'ended') return [];
      if (l?.state === 'joined') return [{ ...m, state: 'joined' as const, who: names.get(m.linkId) ?? m.who, seenAt: l.seenAt ? Date.parse(l.seenAt) : m.seenAt }];
      return m.state === 'invited' && env.now() >= m.expiresAtMs ? [] : [m];
    }),
  }));
  return next.mine;
}

/** A scanned or opened text (the whole join link or its fragment) -> the invite. */
export function readInvite(text: string): { ok: true; value: Invite } | { ok: false; error: 'bad' | 'too_new' } {
  const code = text.slice(text.indexOf('#') + 1).trim();
  const value = parseQrPayload(code);
  if (value) return { ok: true, value };
  const version = /^SFSPEC(\d+)\./.exec(code);
  return { ok: false, error: version && Number(version[1]) > 1 ? 'too_new' : 'bad' };
}

/** Claim an invite (single use), so the follow limit is checked before the server is asked. */
export async function joinInvite(env: SpecEnv, invite: Invite, myName: string): Promise<Res<null>> {
  assertOwnData();
  if ((await readSpectate()).follows.length >= MAX_FOLLOWS) return { ok: false, error: 'full' };
  try {
    const who = await sealWho(invite, myName, env.random(12));
    const { token } = await specClaim(invite.linkId, await inviteId(invite.inviteSecret), toBase64(who), env.relay);
    const follow = { linkId: invite.linkId, dataKey: invite.dataKey, token, myName: name30(myName), joinedAt: env.now() };
    await updateSpectate((s) => ({ ...s, follows: [...s.follows.filter((f) => f.linkId !== follow.linkId), follow] }));
    return { ok: true, value: null };
  } catch (e) {
    return fail(e);
  }
}

/** Removes one person, or everyone when no link is given (Phase 205). Nothing changes unless the server took it. */
export async function removeWatcher(env: SpecEnv, linkId?: string): Promise<Res<null>> {
  assertOwnData();
  const { owner } = await readSpectate();
  try {
    if (owner) await specRemove(owner, linkId, env.relay);
  } catch (e) {
    // Not there any more on the server is as good as removed.
    if (!(e instanceof RelayError && e.code === 'not_found')) return fail(e);
  }
  await updateSpectate((s) => ({ ...s, mine: linkId ? s.mine.filter((m) => m.linkId !== linkId) : [] }));
  return { ok: true, value: null };
}
