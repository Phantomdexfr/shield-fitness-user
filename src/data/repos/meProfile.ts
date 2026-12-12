// Phase 124: what the Me tab's profile header shows. Reads only what other screens already compute (name pref, the badge overall tier,
// the Progress streak, finished sessions). No new stat is invented here.
import { listSessions } from './sessions';
import { activeRoutine } from './schedule';
import { readOwnTarget } from './progress';
import { readPref } from './prefs';
import { istDayKey, type DayKey } from '../../shared/dates';
import { consistency, weeklyTarget } from '../../shared/progressSeries';
import { effectiveSchedule } from '../../shared/schedule';
import { recentSessions, type RecentChip } from '../../shared/meProfile';

export interface MeProfile {
  name: string;
  /** Overall tier number, or null while there is no rank (skipped, no sex or weight yet, nothing logged). */
  tier: number | null;
  streak: number;
  recent: RecentChip[];
  today: DayKey;
}

export async function loadMeProfile(nowMs: number = Date.now()): Promise<MeProfile> {
  const today = istDayKey(nowMs);
  const [sessions, routine, own, name] = await Promise.all([listSessions(), activeRoutine().catch(() => undefined), readOwnTarget(), readPref('account.name')]);
  const target = weeklyTarget(own, routine ? effectiveSchedule(routine) : undefined);
  const streak = consistency(sessions, today, target).streak;
  let tier: number | null = null;
  try {
    const { loadBadgeState } = await import('./badges');
    const state = await loadBadgeState(today);
    if (state && state.result.status === 'ok') tier = state.result.overall.tier;
  } catch {
    tier = null;
  }
  return { name: typeof name === 'string' ? name.trim() : '', tier, streak, recent: recentSessions(sessions, 3), today };
}
