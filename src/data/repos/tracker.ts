// Routine tracker data (Phase 163): finished sessions, names, and the local Customise choice `tracker:view`. Screens ask here only.

import { prefsRepo } from '../local';
import { isDayKey, type DayKey } from '../../shared/dates';
import type { TrackAgainst } from '../../shared/tracker';

export const TRACK_FIELDS = ['top', 'sets', 'reps', 'volume', 'duration', 'skipped', 'missed', 'delta'] as const;
export type TrackField = (typeof TRACK_FIELDS)[number];
/** Simple mode shows only these (when ticked). */
export const SIMPLE_FIELDS: readonly TrackField[] = ['top', 'volume', 'missed', 'delta'];
export const WEEKS_MIN = 4;
export const WEEKS_MAX = 26;

/** Phase 182. Stored as what is hidden, so a `show` list saved earlier does not hide the new charts. */
export const TRACK_CHARTS = ['trend', 'map', 'grid'] as const;
export type TrackChart = (typeof TRACK_CHARTS)[number];

export interface TrackerView {
  hide?: TrackChart[];
  show: TrackField[];
  against: TrackAgainst;
  weekFrom?: DayKey;
  weeks: number;
}
export const DEFAULT_TRACKER_VIEW: TrackerView = { show: [...TRACK_FIELDS], against: 'previous', weeks: 8 };
const VIEW_ID = 'tracker:view';

export function parseTrackerView(raw: unknown): TrackerView {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const show = Array.isArray(r.show) ? TRACK_FIELDS.filter((f) => (r.show as unknown[]).includes(f)) : [...TRACK_FIELDS];
  const against = r.against === 'first' || r.against === 'best' || r.against === 'week' ? r.against : 'previous';
  const weeks = typeof r.weeks === 'number' && Number.isFinite(r.weeks) ? Math.min(WEEKS_MAX, Math.max(WEEKS_MIN, Math.round(r.weeks))) : DEFAULT_TRACKER_VIEW.weeks;
  const hide = Array.isArray(r.hide) ? TRACK_CHARTS.filter((c) => (r.hide as unknown[]).includes(c)) : [];
  return { show, against, weeks, ...(hide.length > 0 ? { hide } : {}), ...(typeof r.weekFrom === 'string' && isDayKey(r.weekFrom) ? { weekFrom: r.weekFrom } : {}) };
}

export async function readTrackerView(): Promise<TrackerView> {
  try {
    return parseTrackerView((await prefsRepo.get(VIEW_ID))?.value);
  } catch {
    return DEFAULT_TRACKER_VIEW;
  }
}

export async function writeTrackerView(v: TrackerView): Promise<void> {
  await prefsRepo.put({ client_id: VIEW_ID, value: v });
}
