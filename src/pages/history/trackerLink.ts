// Phase 183 (mockup E2): which tracker day a finished workout belongs to, if any.
import { groupOf, routineDayId, trainDayOf, type DayLinks } from '../../shared/dayMatch';
import type { Routine } from '../../shared/routine';
import type { Session } from '../../shared/session';

/** `/routine/:id/tracker/:dayId` for the workout's own day, else for a day it is combined with; the active routine wins. */
export function trackerPath(session: Session, routines: readonly Routine[], links: DayLinks): string | undefined {
  if (!session.endedAt || session.cardioOnly) return undefined;
  const current = routines.filter((r) => !r.archived);
  current.sort((a, b) => Number(b.active) - Number(a.active));
  const find = (ids: readonly string[]) => {
    for (const r of current) {
      const day = r.days.find((d) => ids.includes(routineDayId(r.id, d.id)));
      if (day) return `/routine/${r.id}/tracker/${day.id}`;
    }
    return undefined;
  };
  const own = trainDayOf(session);
  return find([own]) ?? find(groupOf(own, links));
}
