// Spectate publishing rules (Phase 200), pure: what changed for one link, what to drop to stay inside the limits and how
// to cut the upload into requests. Source of truth: contract/spectate.md sections 4, 7 and 8.

import { partFingerprint } from './crypto';
import type { FeedPart } from './filter';

export const LINK_MAX_BYTES = 3 * 1024 * 1024;
export const LINK_MAX_PARTS = 64;
export const REQUEST_MAX_BYTES = 1_000_000;

export interface SentPart {
  /** Fingerprint of the content the server holds. */
  h: string;
  /** Stored bytes. */
  n: number;
}
export interface LinkLedger {
  parts: Record<string, SentPart>;
  /** Months up to and including this one (`YYYY-MM`) are no longer kept on the server. */
  floor?: string;
}

export const monthOf = (key: string): string | undefined => /^(?:sessions|body):(\d{4}-\d{2})$/.exec(key)?.[1];

export const belowFloor = (key: string, floor: string | undefined): boolean => {
  const m = monthOf(key);
  return !!floor && !!m && m <= floor;
};

/** The parts whose content differs from what was last sent. A month that was sent and is now empty goes out with no rows. */
export async function changedParts(parts: FeedPart[], ledger: LinkLedger): Promise<(FeedPart & { h: string })[]> {
  const built = new Set(parts.map((p) => p.key));
  const emptied = Object.keys(ledger.parts)
    .filter((k) => monthOf(k) && !built.has(k))
    .map((key) => ({ key, t: {} }));
  const out: (FeedPart & { h: string })[] = [];
  for (const p of [...parts, ...emptied]) {
    if (belowFloor(p.key, ledger.floor)) continue;
    const h = await partFingerprint(p.key, p.t);
    if (ledger.parts[p.key]?.h !== h) out.push({ ...p, h });
  }
  return out;
}

export const oldestMonth = (keys: Iterable<string>): string | undefined =>
  [...keys].map(monthOf).filter((m): m is string => !!m).sort()[0];

/** `sizes` = stored bytes of every part the link would hold. Raises the floor, oldest month first, until they fit. */
export function floorFor(sizes: Record<string, number>, floor: string | undefined): string | undefined {
  let left = Object.entries(sizes).filter(([k]) => !belowFloor(k, floor));
  let next = floor;
  while (left.length > LINK_MAX_PARTS || left.reduce((sum, [, n]) => sum + n, 0) > LINK_MAX_BYTES) {
    const m = oldestMonth(left.map(([k]) => k));
    if (!m) break;
    next = m;
    left = left.filter(([k]) => !belowFloor(k, next));
  }
  return next;
}

export interface Upload {
  link_id: string;
  put: { key: string; ct: string }[];
  drop: string[];
}

/** Cuts the uploads into `spec_publish` bodies of at most 1 MB each (all ASCII, so characters are bytes). */
export function packRequests(owner: string, uploads: Upload[], max: number = REQUEST_MAX_BYTES): Upload[][] {
  const base = JSON.stringify({ owner, links: [] }).length;
  const out: Upload[][] = [];
  let batch: Upload[] = [];
  let size = base;
  const flush = () => {
    if (batch.length) out.push(batch);
    batch = [];
    size = base;
  };
  for (const u of uploads) {
    const open = (drop: string[]): Upload => ({ link_id: u.link_id, put: [], drop });
    let entry = open(u.drop);
    let head = JSON.stringify(entry).length + 1;
    if (size + head > max) flush();
    batch.push(entry);
    size += head;
    for (const p of u.put) {
      const n = JSON.stringify(p).length + 1;
      if (size + n > max && (entry.put.length || batch.length > 1)) {
        if (!entry.put.length && !entry.drop.length) batch.pop();
        flush();
        entry = open([]);
        head = JSON.stringify(entry).length + 1;
        batch.push(entry);
        size += head;
      }
      entry.put.push(p);
      size += n;
    }
  }
  flush();
  return out;
}
