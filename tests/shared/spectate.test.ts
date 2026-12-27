// Phase 198: feed, encryption and privacy filter, against the contract's four spectate fixtures.
import { describe, expect, it } from 'vitest';
import allow from '../../contract/fixtures/spectate_allowlist.json';
import vec from '../../contract/fixtures/spectate_crypto.json';
import filterCase from '../../contract/fixtures/spectate_filter.json';
import windowCases from '../../contract/fixtures/spectate_window.json';
import { buildParts, filterObject, sinceFor, type FeedPart, type SharePick } from '../../src/shared/spectate/filter';
import { inviteId, openPart, openWho, parseQrPayload, partFingerprint, partJson, qrPayload, sealPart, sealWho } from '../../src/shared/spectate/crypto';

const hex = (h: string) => Uint8Array.from(h.match(/../g)!, (x) => parseInt(x, 16));
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const link = { linkId: vec.linkIdHex, dataKey: hex(vec.dataKeyHex) };
const iv = hex(vec.ivHex);
const build = (records: Record<string, unknown>, since = '2026-12-01') => buildParts({ records, since, shareName: 'Asha' });
const part = (parts: FeedPart[], key: string) => parts.find((p) => p.key === key)?.t;
const done = (id: string, startedAt: string, more: object = {}) => ({ id, startedAt, endedAt: startedAt, items: [], ...more });

/** Every object key at every depth. */
function keysOf(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => keysOf(x, out));
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      out.add(k);
      keysOf(x, out);
    }
  return out;
}

describe('privacy filter', () => {
  it('matches the contract filter fixture', () => {
    const parts = build(filterCase.input, filterCase.since).filter((p) => Object.keys(p.t).length);
    expect(Object.fromEntries(parts.map((p) => [p.key, p.t]))).toEqual(filterCase.parts);
  });

  it('lets no photo or note field through, whatever the input holds', () => {
    // A record of every allowed type with every field filled, plus notes and photos planted at every level.
    const types = allow.types as unknown as Record<string, Record<string, string> | string>;
    const bad = { note: 'SECRET', notes: ['SECRET'], photo: 'SECRET', photos: ['SECRET'], token: 'SECRET', somethingNew: 'SECRET' };
    const sample = (type: string, depth: number): unknown => {
      if (type.startsWith('map:')) return { a: sample(type.slice(4), depth), note: 'SECRET', notes: 'SECRET' };
      const t = type.split('|')[0]!;
      if (t.endsWith('[]')) return [sample(t.slice(0, -2), depth)];
      if (t === 'string') return 'x';
      if (t === 'number') return 1;
      if (t === 'boolean') return true;
      const spec = types[t]!;
      if (typeof spec === 'string') return sample(spec, depth);
      const out: Record<string, unknown> = { ...bad };
      if (depth < 5) for (const [n, ty] of Object.entries(spec)) out[n.replace('?', '')] = sample(ty, depth + 1);
      return out;
    };
    const records: Record<string, unknown> = { photos: [{ ...bad, data: 'SECRET' }], kv: [bad], meta: bad, gymConnection: bad };
    for (const [name, type] of Object.entries(allow.collections)) records[name] = [sample(type, 0)];
    const day = '2026-12-20';
    Object.assign((records.sessions as Record<string, unknown>[])[0]!, { startedAt: `${day}T03:00:00.000Z`, endedAt: 'x' });
    for (const n of ['bodyStats', 'intake']) Object.assign((records[n] as Record<string, unknown>[])[0]!, { day });
    const parts = build(records);
    const seen = new Set(parts.flatMap((p) => Object.keys(p.t)));
    expect([...seen].sort()).toEqual(Object.keys(allow.collections).sort());
    const keys = keysOf(parts);
    for (const k of Object.keys(bad)) expect(keys.has(k), k).toBe(false);
    expect(JSON.stringify(parts)).not.toContain('SECRET');
  });

  it('drops a wrong type and a smuggled object, and leaves deleted rows out', () => {
    expect(filterObject('BodyStat', { day: '2026-12-02', kg: null, fat: { note: 'x' }, cm: { waist: 80, hip: 'x' } })).toEqual({
      day: '2026-12-02',
      kg: null,
      cm: { waist: 80 },
    });
    const parts = build({ sessions: [done('gone', '2026-12-05T03:00:00.000Z', { deleted_at: 5 })], goals: [{ id: 'g', deleted_at: 1 }] });
    expect(parts.map((p) => p.key)).toEqual(['profile', 'plan', 'live']);
    expect(parts.every((p) => Object.keys(p.t).length === 0)).toBe(true);
  });

  it('sends the typed name, shared confirmed sets only, and a followed routine as gym', () => {
    const parts = build({
      profile: { name: 'Account Name', units: 'kg', confirmedSets: ['in:0:0', 'old:0:0', 'now:1:2'], peaks: { a: 1 } },
      sessions: [done('in', '2026-12-05T03:00:00.000Z'), done('old', '2026-10-05T03:00:00.000Z'), { id: 'now', startedAt: '2026-12-27T03:00:00.000Z', items: [] }],
      routines: [{ id: 'gym-prog:a', source: 'x' }, { id: 'b', source: 'mine' }],
    });
    expect(part(parts, 'profile')!.profile).toEqual([{ name: 'Asha', units: 'kg', confirmedSets: ['in:0:0', 'now:1:2'] }]);
    expect(part(parts, 'plan')!.routines!.map((r) => r.source)).toEqual(['mine', 'gym']);
  });

  it('keeps one live workout (the newest) and splits months by IST day', () => {
    const parts = build({
      sessions: [
        { id: 'a', startedAt: '2026-12-26T03:00:00.000Z', items: [] },
        { id: 'b', startedAt: '2026-12-27T03:00:00.000Z', items: [] },
        done('jan', '2026-12-31T18:30:00.000Z'),
      ],
    });
    expect(part(parts, 'live')!.sessions!.map((s) => s.id)).toEqual(['b']);
    expect(part(parts, 'sessions:2027-01')!.sessions).toHaveLength(1);
  });

  it('works out the start day as the contract says', () => {
    for (const c of windowCases.cases) expect(sinceFor(c.today, c.pick as SharePick), `${c.today} ${c.pick}`).toBe(c.since);
  });
});

describe('keys and encryption', () => {
  it('makes and reads the fixture QR payload and invite id', async () => {
    const invite = { ...link, inviteSecret: hex(vec.inviteSecretHex) };
    expect(qrPayload(invite)).toBe(vec.qrPayload);
    expect(parseQrPayload(vec.qrPayload)).toEqual(invite);
    expect(await inviteId(invite.inviteSecret)).toBe(vec.inviteId);
    for (const bad of ['', 'SFSPEC1.abc', vec.qrPayload.replace('1.', '2.'), `${vec.qrPayload}A`]) expect(parseQrPayload(bad)).toBeNull();
  });

  it('reproduces the raw vector and opens the gzip one', async () => {
    expect(partJson(vec.partKey, {})).toBe(vec.plaintext);
    const sealed = await sealPart(link, vec.partKey, {}, iv, { gzip: false });
    expect(sealed.ok && sealed.bytes).toEqual(b64(vec.rawStoredBase64));
    for (const s of [vec.rawStoredBase64, vec.gzipStoredBase64MustDecrypt])
      expect(await openPart(link, vec.partKey, b64(s))).toEqual({ ok: true, t: {} });
  });

  it('round-trips a part and refuses a wrong key, link, part or byte', async () => {
    const t = part(build(filterCase.input, filterCase.since), 'sessions:2026-12')!;
    const sealed = await sealPart(link, 'sessions:2026-12', t, iv);
    if (!sealed.ok) throw new Error('seal failed');
    expect(await openPart(link, 'sessions:2026-12', sealed.bytes)).toEqual({ ok: true, t });
    const corrupt = { ok: false, error: 'corrupt' };
    const flipped = sealed.bytes.slice();
    flipped[20]! ^= 1;
    expect(await openPart(link, 'sessions:2026-11', sealed.bytes)).toEqual(corrupt);
    expect(await openPart({ ...link, linkId: 'f'.repeat(32) }, 'sessions:2026-12', sealed.bytes)).toEqual(corrupt);
    expect(await openPart({ ...link, dataKey: new Uint8Array(32) }, 'sessions:2026-12', sealed.bytes)).toEqual(corrupt);
    expect(await openPart(link, 'sessions:2026-12', flipped)).toEqual(corrupt);
    expect(await openPart(link, 'live', new Uint8Array(512 * 1024 + 1))).toEqual({ ok: false, error: 'too_large' });
  });

  it('fingerprints by content, not by key order', async () => {
    const a = await partFingerprint('plan', { marks: [{ muscle: 'm', kind: 'k' }] });
    expect(await partFingerprint('plan', { goals: [], marks: [{ kind: 'k', muscle: 'm' }] })).toBe(a);
    expect(await partFingerprint('plan', {})).not.toBe(a);
    expect(() => partJson('photos', {})).toThrow();
  });

  it('seals the spectator name', async () => {
    const who = await sealWho(link, ` ${'é'.repeat(40)} `, iv);
    expect(who.length).toBeLessThanOrEqual(512);
    expect(await openWho(link, who)).toBe('é'.repeat(30));
    expect(await openWho({ ...link, dataKey: new Uint8Array(32) }, who)).toBeNull();
  });
});
