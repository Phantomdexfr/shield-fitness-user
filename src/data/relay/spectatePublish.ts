// Sharer publishing (Phase 200, contract/spectate.md 7 and 8): one pass that sends each joined spectator the parts that
// changed since the last pass. Nothing is queued on disk: whatever the server does not hold yet differs on the next
// pass, so after being offline the latest content wins. With nobody joined, nothing is published.

import { assertOwnData } from '../local/view';
import { resolveFeature } from '../../app/flags';
import { toBase64 } from '../../shared/planShare/crypto';
import { sealPart } from '../../shared/spectate/crypto';
import { buildParts } from '../../shared/spectate/filter';
import { belowFloor, changedParts, floorFor, oldestMonth, packRequests, type LinkLedger, type Upload } from '../../shared/spectate/publish';
import { readFeedLedger, readSpectate, updateSpectate, writeFeedLedger, type OwnLink } from '../repos/spectate';
import { loadFeedRecords } from '../repos/spectateFeed';
import { specPublish } from './spectateClient';
import { refreshLinks, type SpecEnv } from './spectateFlow';

export interface PublishResult {
  /** An invite is still open, so it is worth asking again who joined. */
  invited: boolean;
  /** The server refused a part as too large and older months will be dropped: run again. */
  again: boolean;
}

interface Plan {
  upload: Upload;
  sent: Record<string, { h: string; n: number }>;
  floor: string | undefined;
}

async function planFor(env: SpecEnv, link: OwnLink, records: Record<string, unknown>, shareName: string, ledger: LinkLedger): Promise<Plan | null> {
  const parts = buildParts({ records, since: link.since, shareName });
  const sealed: { key: string; ct: string; h: string; n: number }[] = [];
  for (const p of await changedParts(parts, ledger)) {
    const r = await sealPart(link, p.key, p.t, env.random(12));
    // A single part above 512 KB cannot be split under the contract's part keys: the old copy stays.
    if (r.ok) sealed.push({ key: p.key, ct: toBase64(r.bytes), h: p.h, n: r.bytes.length });
  }
  const sizes: Record<string, number> = {};
  for (const [key, s] of Object.entries(ledger.parts)) sizes[key] = s.n;
  for (const p of sealed) sizes[p.key] = p.n;
  const floor = floorFor(sizes, ledger.floor);
  const put = sealed.filter((p) => !belowFloor(p.key, floor));
  const drop = Object.keys(ledger.parts).filter((key) => belowFloor(key, floor));
  if (!put.length && !drop.length) return null;
  return {
    upload: { link_id: link.linkId, put: put.map(({ key, ct }) => ({ key, ct })), drop },
    sent: Object.fromEntries(put.map((p) => [p.key, { h: p.h, n: p.n }])),
    floor,
  };
}

/** Throws `RelayError` when the server cannot be reached or says no; what was accepted before that stays recorded. */
export async function publishOnce(env: SpecEnv, opts: { ask?: boolean } = {}): Promise<PublishResult> {
  assertOwnData();
  const idle = { invited: false, again: false };
  const state = await readSpectate();
  if (!state.owner || !state.mine.length || !resolveFeature('spectate')) return idle;

  let mine = state.mine;
  let failed: unknown;
  if (opts.ask !== false && mine.some((m) => m.state === 'invited')) {
    try {
      mine = await refreshLinks(env);
    } catch (e) {
      failed = e; // people who already joined are still served
    }
  }
  const invited = mine.some((m) => m.state === 'invited');
  const joined = mine.filter((m) => m.state === 'joined');
  let again = false;

  if (joined.length) {
    const records = await loadFeedRecords();
    const stored = await readFeedLedger();
    const ledger: Record<string, LinkLedger> = {};
    for (const m of joined) ledger[m.linkId] = stored[m.linkId] ?? { parts: {} };

    const plans = new Map<string, Plan>();
    for (const link of joined) {
      const plan = await planFor(env, link, records, state.shareName, ledger[link.linkId]!);
      if (plan) plans.set(link.linkId, plan);
    }

    for (const batch of packRequests(state.owner, [...plans.values()].map((p) => p.upload))) {
      const { links } = await specPublish(state.owner, batch, env.relay);
      for (const upload of batch) {
        const reply = links.find((l) => l.link_id === upload.link_id)?.state;
        const mineNow = ledger[upload.link_id];
        const plan = plans.get(upload.link_id)!;
        if (!mineNow) continue;
        if (reply === 'ok') {
          for (const { key } of upload.put) mineNow.parts[key] = plan.sent[key]!;
          for (const key of upload.drop) delete mineNow.parts[key];
          if (plan.floor) mineNow.floor = plan.floor;
        } else if (reply === 'ended') {
          delete ledger[upload.link_id];
          await updateSpectate((s) => ({ ...s, mine: s.mine.filter((m) => m.linkId !== upload.link_id) }));
        } else if (reply === 'too_large') {
          // The server's limit is lower than ours: give up the oldest month and try again.
          const month = oldestMonth([...Object.keys(mineNow.parts), ...Object.keys(plan.sent)].filter((k) => !belowFloor(k, mineNow.floor)));
          if (month) {
            mineNow.floor = month;
            again = true;
          }
        }
      }
      await writeFeedLedger(ledger);
    }
  }
  if (failed) throw failed;
  return { invited, again };
}
