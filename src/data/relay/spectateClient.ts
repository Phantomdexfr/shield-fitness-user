// Spectate wire calls (Phase 199): the seven functions of contract/spectate.md section 4. Nothing is sent on import.
// Always the build's core project, never a gym's.

import { buildRelayConfig, call, type RelayDeps } from './client';

/** Off until the Phase 197 server is deployed: hides the Me entry and the Spectate pages, and nothing is sent. Set true then. */
const SPECTATE_LIVE: boolean = false;
export const spectateAvailable = (): boolean => SPECTATE_LIVE && buildRelayConfig() !== null;

const post = <T>(name: string, body: Record<string, unknown>, deps: RelayDeps): Promise<T> =>
  call<T>(name, body, { ...deps, config: deps.config === undefined ? buildRelayConfig() : deps.config });

export interface ListedLink {
  link_id: string;
  state: 'invited' | 'joined' | 'ended';
  who?: string;
  joinedAt?: string;
  expiresAt?: string;
  seenAt?: string;
}
export interface PublishLink {
  link_id: string;
  put: { key: string; ct: string }[];
  drop: string[];
}
export type PollReply = { state: 'active'; parts: { key: string; hash: string; ct: string }[]; more: boolean } | { state: 'ended' };

export const specInvite = (owner: string, link_id: string, invite_id: string, deps: RelayDeps = {}) =>
  post<{ expiresAt: string }>('spec_invite', { owner, link_id, invite_id }, deps);
export const specClaim = (link_id: string, invite_id: string, who: string, deps: RelayDeps = {}) =>
  post<{ token: string }>('spec_claim', { link_id, invite_id, who }, deps);
export const specPublish = (owner: string, links: PublishLink[], deps: RelayDeps = {}) =>
  post<{ links: { link_id: string; state: 'ok' | 'ended' | 'too_large' }[] }>('spec_publish', { owner, links }, deps);
export const specList = (owner: string, deps: RelayDeps = {}) => post<{ links: ListedLink[] }>('spec_list', { owner }, deps);
/** No `linkId` = stop all. */
export const specRemove = (owner: string, linkId?: string, deps: RelayDeps = {}) =>
  post<{ ok: true }>('spec_remove', { owner, ...(linkId ? { link_id: linkId } : {}) }, deps);
export const specPoll = (link_id: string, token: string, have: Record<string, string>, deps: RelayDeps = {}) =>
  post<PollReply>('spec_poll', { link_id, token, have }, deps);
export const specLeave = (link_id: string, token: string, deps: RelayDeps = {}) => post<{ ok: true }>('spec_leave', { link_id, token }, deps);
