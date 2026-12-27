// Spectate keys, QR payload and part encryption (Phase 198), pure: WebCrypto and CompressionStream as globals,
// no network, no storage, no randomness (keys, secrets and IVs come from the caller).
// Source of truth: contract/spectate.md sections 3 and 6; vectors in contract/fixtures/spectate_crypto.json.

import { compareBytes, MAX_INFLATED_BYTES, MAX_STORED_BYTES, pipe, sha256Hex } from '../chunks';
import { fromBase64, toBase64, toHex } from '../planShare/crypto';
import type { PartTables } from './filter';

export const SPEC_APP = 'shield-fitness';
export const SPEC_SCHEMA = 1;
export const LINK_ID_BYTES = 16;
export const DATA_KEY_BYTES = 32;
export const INVITE_SECRET_BYTES = 16;
export const IV_BYTES = 12;
export const MAX_WHO_BYTES = 512;
const PREFIX = 'SFSPEC1';
const PART_KEY_RE = /^(profile|plan|live|(sessions|body):\d{4}-(0[1-9]|1[0-2]))$/;
const LINK_ID_RE = /^[0-9a-f]{32}$/;

const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });
const buf = (u: Uint8Array): Uint8Array<ArrayBuffer> => u as Uint8Array<ArrayBuffer>;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// ---------------------------------------------------------------- invite (section 3)

export interface Invite {
  /** 32 lowercase hex characters. */
  linkId: string;
  dataKey: Uint8Array;
  inviteSecret: Uint8Array;
}

const fromHex = (h: string): Uint8Array => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));

/** `SFSPEC1.<base64url(link_id ‖ data_key ‖ invite_secret)>`: the fragment of the join link. */
export function qrPayload({ linkId, dataKey, inviteSecret }: Invite): string {
  if (!LINK_ID_RE.test(linkId) || dataKey.length !== DATA_KEY_BYTES || inviteSecret.length !== INVITE_SECRET_BYTES)
    throw new Error('bad invite');
  const all = new Uint8Array(LINK_ID_BYTES + DATA_KEY_BYTES + INVITE_SECRET_BYTES);
  all.set(fromHex(linkId), 0);
  all.set(dataKey, LINK_ID_BYTES);
  all.set(inviteSecret, LINK_ID_BYTES + DATA_KEY_BYTES);
  return `${PREFIX}.${toBase64(all).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

export function parseQrPayload(text: string): Invite | null {
  const m = /^SFSPEC1\.([A-Za-z0-9_-]{86})$/.exec(text);
  const all = m && fromBase64(`${m[1]!.replace(/-/g, '+').replace(/_/g, '/')}==`);
  if (!all || all.length !== 64) return null;
  return { linkId: toHex(all.subarray(0, 16)), dataKey: all.slice(16, 48), inviteSecret: all.slice(48) };
}

/** What the server sees of the invite secret. */
export async function inviteId(inviteSecret: Uint8Array): Promise<string> {
  const prefix = enc.encode('sfspec/invite/v1');
  const all = new Uint8Array(prefix.length + inviteSecret.length);
  all.set(prefix, 0);
  all.set(inviteSecret, prefix.length);
  return (await sha256Hex(all)).slice(0, 32);
}

// ---------------------------------------------------------------- parts (section 6)

function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (!isObj(v)) return v;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v).sort(compareBytes)) if (v[k] !== undefined) out[k] = sortKeys(v[k]);
  return out;
}

const countRows = (t: Record<string, unknown[]>): number => Object.values(t).reduce((n, rows) => n + rows.length, 0);

/** Canonical plaintext of one part. Row order is the caller's (`buildParts` sorts); empty collections are left out. */
export function partJson(key: string, t: PartTables): string {
  if (!PART_KEY_RE.test(key)) throw new Error(`bad part key: ${key}`);
  const full = Object.fromEntries(Object.entries(t).filter(([, rows]) => rows.length > 0));
  return JSON.stringify(sortKeys({ app: SPEC_APP, schema: SPEC_SCHEMA, key, rows: countRows(full), t: full }));
}

/** Tells the publisher whether a part's content changed since it was last sent. */
export function partFingerprint(key: string, t: PartTables): Promise<string> {
  return sha256Hex(enc.encode(partJson(key, t)));
}

export interface LinkKey {
  linkId: string;
  dataKey: Uint8Array;
}

async function aes(link: LinkKey, partKey: string, iv: Uint8Array) {
  if (link.dataKey.length !== DATA_KEY_BYTES) throw new Error('bad data key');
  const key = await globalThis.crypto.subtle.importKey('raw', buf(link.dataKey), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { key, params: { name: 'AES-GCM', iv: buf(iv), additionalData: buf(enc.encode(`${PREFIX}|${link.linkId}|${partKey}`)) } };
}

/** Marker byte + gzip or raw, then AES-256-GCM: `iv ‖ ciphertext+tag`. */
async function seal(link: LinkKey, partKey: string, json: Uint8Array, iv: Uint8Array, gzip: boolean): Promise<Uint8Array> {
  if (iv.length !== IV_BYTES) throw new Error('bad iv');
  let marker = 0x00;
  let body = json;
  if (gzip && typeof CompressionStream !== 'undefined') {
    const z = await pipe(json, new CompressionStream('gzip'), json.length + 1024);
    if (z) {
      marker = 0x01;
      body = z;
    }
  }
  const plain = new Uint8Array(body.length + 1);
  plain[0] = marker;
  plain.set(body, 1);
  const { key, params } = await aes(link, partKey, iv);
  const ct = new Uint8Array(await globalThis.crypto.subtle.encrypt(params, key, buf(plain)));
  const out = new Uint8Array(IV_BYTES + ct.length);
  out.set(iv, 0);
  out.set(ct, IV_BYTES);
  return out;
}

/** `corrupt`: wrong key, link or part, a changed byte, or content that is not what it should be. */
export type OpenError = 'corrupt' | 'too_large' | 'too_new';

async function open(link: LinkKey, partKey: string, stored: Uint8Array): Promise<{ ok: true; value: unknown } | { ok: false; error: OpenError }> {
  const bad = { ok: false, error: 'corrupt' } as const;
  if (stored.length > MAX_STORED_BYTES) return { ok: false, error: 'too_large' };
  if (stored.length < IV_BYTES + 17) return bad;
  try {
    const { key, params } = await aes(link, partKey, stored.subarray(0, IV_BYTES));
    const plain = new Uint8Array(await globalThis.crypto.subtle.decrypt(params, key, buf(stored.subarray(IV_BYTES))));
    let json: Uint8Array | null = plain.subarray(1);
    if (plain[0] === 0x01) {
      if (typeof DecompressionStream === 'undefined') return bad;
      json = await pipe(json, new DecompressionStream('gzip'), MAX_INFLATED_BYTES);
    } else if (plain[0] !== 0x00) return bad;
    return json ? { ok: true, value: JSON.parse(dec.decode(json)) } : bad;
  } catch {
    return bad;
  }
}

/** One part -> stored bytes. `too_large` above 512 KB. */
export async function sealPart(
  link: LinkKey,
  key: string,
  t: PartTables,
  iv: Uint8Array,
  opts: { gzip?: boolean } = {},
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: 'too_large' }> {
  const bytes = await seal(link, key, enc.encode(partJson(key, t)), iv, opts.gzip !== false);
  return bytes.length > MAX_STORED_BYTES ? { ok: false, error: 'too_large' } : { ok: true, bytes };
}

/** Stored bytes -> the part's collections, after the header checks. `too_new` = "update the app", change nothing. */
export async function openPart(link: LinkKey, key: string, stored: Uint8Array): Promise<{ ok: true; t: PartTables } | { ok: false; error: OpenError }> {
  const r = await open(link, key, stored);
  if (!r.ok) return r;
  const p = r.value;
  const bad = { ok: false, error: 'corrupt' } as const;
  if (!isObj(p) || p.app !== SPEC_APP || p.key !== key) return bad;
  if (typeof p.schema !== 'number' || !Number.isInteger(p.schema) || p.schema < 1) return bad;
  if (p.schema > SPEC_SCHEMA) return { ok: false, error: 'too_new' };
  const t = p.t;
  if (!isObj(t) || !Object.values(t).every((rows) => Array.isArray(rows) && rows.every(isObj))) return bad;
  if (countRows(t as PartTables) !== p.rows) return bad;
  return { ok: true, t: t as PartTables };
}

/** The spectator's name for `spec_claim`: cut to 30 characters, at most 512 bytes stored. */
export async function sealWho(link: LinkKey, name: string, iv: Uint8Array): Promise<Uint8Array> {
  const short = [...name.trim()].slice(0, 30).join('');
  const bytes = await seal(link, 'who', enc.encode(JSON.stringify({ name: short })), iv, false);
  if (bytes.length > MAX_WHO_BYTES) throw new Error('who too large');
  return bytes;
}

export async function openWho(link: LinkKey, stored: Uint8Array): Promise<string | null> {
  if (stored.length > MAX_WHO_BYTES) return null;
  const r = await open(link, 'who', stored);
  return r.ok && isObj(r.value) && typeof r.value.name === 'string' ? [...r.value.name].slice(0, 30).join('') : null;
}
