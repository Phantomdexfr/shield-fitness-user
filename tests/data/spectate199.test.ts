// Phase 199: invite, scan text and join against a mocked server that keeps the contract's rules.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from '../../src/data/local';
import { readSpectate, updateSpectate } from '../../src/data/repos/spectate';
import { exportAll } from '../../src/data/local';
import { joinInvite, readInvite, refreshLinks, startInvite, type SpecEnv } from '../../src/data/relay/spectateFlow';
import { setGymRelay } from '../../src/data/relay/client';
import { specLeave, specPoll, specPublish, specRemove } from '../../src/data/relay/spectateClient';

const NOW = Date.parse('2026-12-27T06:00:00.000Z');
const config = { url: 'https://core.test/functions/v1', anon: 'anon-key' };
let now = NOW;
let sent: { name: string; body: Record<string, unknown> }[] = [];
let links: Map<string, { invite: string; who?: string; ended?: boolean }>;
let force: { status: number; code: string } | 'offline' | null;

const server: typeof fetch = async (url, init) => {
  const name = String(url).split('/').pop()!;
  const body = JSON.parse(String(init!.body));
  sent.push({ name, body });
  if (force === 'offline') throw new TypeError('offline');
  const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
  if (force) return json({ code: force.code }, force.status);
  const link = links.get(body.link_id);
  if (name === 'spec_invite') {
    links.set(body.link_id, { invite: body.invite_id });
    return json({ expiresAt: new Date(now + 600_000).toISOString() });
  }
  if (name === 'spec_claim') {
    if (!link || link.who || link.invite !== body.invite_id) return json({ code: 'not_found' }, 404);
    link.who = body.who;
    return json({ token: 'spectator-token' });
  }
  if (name === 'spec_list')
    return json({ links: [...links].map(([link_id, l]) => ({ link_id, state: l.ended ? 'ended' : l.who ? 'joined' : 'invited', who: l.who })) });
  return json({ ok: true });
};

let seed = 0;
const env: SpecEnv = { relay: { fetch: server, config }, random: (n) => new Uint8Array(n).fill(++seed), now: () => now };
const invite = async (pick: '1d' | '1m' = '1m') => {
  const r = await startInvite(env, ' Sachin ', pick);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const scanned = (payload: string) => {
  const r = readInvite(`https://app.test/spectate/join#${payload}`);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

beforeEach(async () => {
  await resetDb(true);
  now = NOW;
  sent = [];
  links = new Map();
  force = null;
});

describe('invite and join', () => {
  it('invites, joins once, and the sharer learns the name', async () => {
    const made = await invite();
    const code = scanned(made.payload);
    const s = await readSpectate();
    expect(s.shareName).toBe('Sachin');
    expect(s.mine).toMatchObject([{ linkId: made.linkId, since: '2026-11-27', state: 'invited', expiresAtMs: NOW + 600_000 }]);
    expect(await joinInvite(env, code, 'Asha')).toEqual({ ok: true, value: null });
    expect((await refreshLinks(env))[0]).toMatchObject({ state: 'joined', who: 'Asha' });
    expect((await readSpectate()).follows).toMatchObject([{ linkId: made.linkId, token: 'spectator-token', myName: 'Asha' }]);
    expect(await joinInvite(env, code, 'Ravi')).toEqual({ ok: false, error: 'used' });
  });

  it('never sends the data key, the invite secret or a plain name', async () => {
    const code = scanned((await invite()).payload);
    await joinInvite(env, code, 'Asha');
    const wire = JSON.stringify(sent);
    for (const secret of [code.dataKey, code.inviteSecret]) {
      expect(wire).not.toContain(Buffer.from(secret).toString('hex'));
      expect(wire).not.toContain(Buffer.from(secret).toString('base64').replace(/=+$/, ''));
    }
    expect(wire).not.toContain('Asha');
    expect(wire).not.toContain('Sachin');
  });

  it('keeps one owner token and forgets an invite that expired unused', async () => {
    const a = await invite('1d');
    now += 600_001;
    await invite('1d');
    expect(sent[0]!.body.owner).toBe(sent[1]!.body.owner);
    expect((await refreshLinks(env)).map((m) => m.linkId)).not.toContain(a.linkId);
    links.get((await readSpectate()).mine[0]!.linkId)!.ended = true;
    expect(await refreshLinks(env)).toEqual([]);
  });

  it('stops at five followed before the invite is used up', async () => {
    const code = scanned((await invite()).payload);
    await updateSpectate((s) => ({ ...s, follows: [1, 2, 3, 4, 5].map((n) => ({ linkId: `${n}`, dataKey: new Uint8Array(32), token: 't', myName: 'a', joinedAt: 0 })) }));
    sent = [];
    expect(await joinInvite(env, code, 'Asha')).toEqual({ ok: false, error: 'full' });
    expect(sent).toEqual([]);
  });

  it('maps server failures and keeps nothing', async () => {
    const code = scanned((await invite()).payload);
    await resetDb(true);
    for (const [reply, error] of [
      ['offline', 'offline'],
      [{ status: 409, code: 'limit_reached' }, 'limit'],
      [{ status: 429, code: 'rate_limited' }, 'rate_limited'],
      [{ status: 503, code: 'relay_full' }, 'server'],
    ] as const) {
      force = reply;
      expect(await startInvite(env, 'S', '1m')).toEqual({ ok: false, error });
      expect((await joinInvite(env, code, 'A')).ok).toBe(false);
    }
    const s = await readSpectate();
    expect([s.mine, s.follows]).toEqual([[], []]);
  });

  it('refuses other codes, and says when the app is too old', () => {
    expect(readInvite('https://app.test/share#ABCD')).toEqual({ ok: false, error: 'bad' });
    expect(readInvite('SFSPEC2.abc')).toEqual({ ok: false, error: 'too_new' });
  });

  it('keeps keys and tokens out of a backup', async () => {
    await invite();
    expect(JSON.stringify(await exportAll({ includePhotos: true, now }))).not.toContain((await readSpectate()).owner!);
  });
});

describe('the other calls', () => {
  it('use the contract names and bodies', async () => {
    await specPublish('o', [{ link_id: 'l', put: [], drop: [] }], env.relay);
    await specRemove('o', undefined, env.relay);
    await specPoll('l', 't', {}, env.relay);
    await specLeave('l', 't', env.relay);
    expect(sent.map((s) => [s.name, Object.keys(s.body)])).toEqual([
      ['spec_publish', ['owner', 'links']],
      ['spec_remove', ['owner']],
      ['spec_poll', ['link_id', 'token', 'have']],
      ['spec_leave', ['link_id', 'token']],
    ]);
  });

  it('never goes to a gym server', async () => {
    setGymRelay({ url: 'https://gym.test/functions/v1', anon: 'x' });
    const urls: string[] = [];
    await specLeave('l', 't', { fetch: async (u) => (urls.push(String(u)), new Response('{}')) }).catch(() => undefined);
    setGymRelay(null);
    expect(urls.filter((u) => u.includes('gym.test'))).toEqual([]);
  });
});
