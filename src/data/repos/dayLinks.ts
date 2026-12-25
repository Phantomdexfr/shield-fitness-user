// Combined and refused days (Phase 181, MILESTONE_18_PLAN 8.6): one `prefs` row per group and one per "no". Device only; the
// `.shield` file backup carries prefs rows (merged newer wins), sync never uploads them. Screens ask here only.

import { prefsRepo } from '../local';
import type { DayLinks, LinkGroup, TrainDayId } from '../../shared/dayMatch';

const GROUP = 'daylink:g:';
const NO = 'daylink:no:';

export async function readDayLinks(): Promise<DayLinks> {
  const rows = await prefsRepo.list({ where: (r) => r.client_id.startsWith('daylink:') });
  const groups: LinkGroup[] = [];
  const no: string[] = [];
  for (const r of rows.sort((a, b) => a.client_id.localeCompare(b.client_id))) {
    if (r.client_id.startsWith(NO)) no.push(r.client_id.slice(NO.length));
    else if (r.client_id.startsWith(GROUP)) {
      const members = (r.value as { members?: unknown } | undefined)?.members;
      if (Array.isArray(members)) groups.push({ id: r.client_id.slice(GROUP.length), members: members.filter((m): m is TrainDayId => typeof m === 'string') });
    }
  }
  return { groups, no };
}

/** Writes only what differs between `prev` (as read) and `next`; a group that is gone is soft-deleted, so backups carry that too. */
export async function saveDayLinks(prev: DayLinks, next: DayLinks): Promise<void> {
  const before = new Map(prev.groups.map((g) => [g.id, g.members.join()]));
  for (const g of next.groups) {
    if (before.get(g.id) !== g.members.join()) await prefsRepo.put({ client_id: GROUP + g.id, value: { members: g.members } });
    before.delete(g.id);
  }
  for (const id of before.keys()) await prefsRepo.remove(GROUP + id);
  for (const pair of next.no) if (!prev.no.includes(pair)) await prefsRepo.put({ client_id: NO + pair, value: true });
}
