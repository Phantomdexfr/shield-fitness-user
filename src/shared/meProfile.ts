// Phase 124: pure helper for the Me profile header. The last finished sessions as short chips (day name and IST day). Nothing here reads the clock.
import { istDayKey, type DayKey } from './dates';
import type { Session } from './session';

export interface RecentChip {
  id: string;
  /** The routine day's name, or '' for a free session (the screen words it). */
  name: string;
  day: DayKey;
}

/** Newest finished sessions first, at most `n`. An open session is not "recent". */
export function recentSessions(sessions: readonly Session[], n: number): RecentChip[] {
  return sessions
    .filter((s) => Boolean(s.endedAt))
    .slice()
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, Math.max(0, n))
    .map((s) => ({ id: s.id, name: s.dayName ?? '', day: istDayKey(Date.parse(s.startedAt)) }));
}
