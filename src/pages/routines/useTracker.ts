// Everything the two tracker pages (Phase 163) read, and the Customise choice.
import { useEffect, useState } from 'preact/hooks';
import { loadFinished, loadHistoryNames, type HistoryNames } from '../../data/repos/history';
import { loadEntries } from '../../data/repos/body';
import { readSettings } from '../../data/repos/schedule';
import { getLoggerPrefs } from '../../data/repos/logger';
import { DEFAULT_TRACKER_VIEW, readTrackerView, SIMPLE_FIELDS, writeTrackerView, type TrackField, type TrackerView } from '../../data/repos/tracker';
import { isDeloadWeek, parseMeta, type WeekStart } from '../../shared/schedule';
import { trackDay, trackWeeks, type DayTrack } from '../../shared/tracker';
import { bodyKgOn } from '../../shared/loadModel';
import { DEFAULT_BODY_KG } from '../../shared/history';
import { istDayKey } from '../../shared/dates';
import type { Routine } from '../../shared/routine';
import type { Session } from '../../shared/session';
import type { PlanWeek } from '../../shared/recapPlayer';

interface Data {
  sessions: Session[];
  names: HistoryNames;
  weekStart: WeekStart;
  readings: Awaited<ReturnType<typeof loadEntries>>;
  simple: boolean;
}
type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Data };

export interface TrackerState {
  routine: Routine;
  weeks: PlanWeek[];
  day: (dayId: string) => DayTrack;
  exercise: (ref: string) => string;
  shows: (f: TrackField) => boolean;
}

export function useTracker(routineId: string) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [view, setViewState] = useState<TrackerView>(DEFAULT_TRACKER_VIEW);
  const read = () => {
    setLoad({ status: 'loading' });
    Promise.all([loadFinished(), loadHistoryNames(), readSettings(), loadEntries().catch(() => []), getLoggerPrefs(), readTrackerView()]).then(
      ([sessions, names, settings, readings, logger, saved]) => {
        setViewState(saved);
        setLoad({ status: 'ready', data: { sessions, names, readings, weekStart: settings.weekStart, simple: logger.mode !== 'advanced' } });
      },
      () => setLoad({ status: 'error' }),
    );
  };
  useEffect(read, []);
  const setView = (v: TrackerView) => {
    setViewState(v);
    void writeTrackerView(v).catch(() => undefined);
  };

  let state: TrackerState | undefined;
  const data = load.status === 'ready' ? load.data : undefined;
  const routine = data?.names.routines.find((r) => r.id === routineId);
  if (data && routine) {
    const now = Date.now();
    const weeks = trackWeeks(data.sessions, routine, now, routine.active ? istDayKey(now) : undefined);
    const meta = parseMeta(routine.scheduleMeta);
    state = {
      routine,
      weeks,
      day: (dayId) =>
        trackDay(data.sessions, routine.id, dayId, weeks, view.against, {
          ...(view.weekFrom ? { weekFrom: view.weekFrom } : {}),
          isDeload: (d) => isDeloadWeek(meta, d, data.weekStart),
          bodyKg: (d) => bodyKgOn(data.readings, d) ?? DEFAULT_BODY_KG,
        }),
      exercise: (ref) => data.names.exercises.get(ref) ?? ref.replace(/^[a-z]+:/, ''),
      shows: (f) => view.show.includes(f) && (!data.simple || SIMPLE_FIELDS.includes(f)),
    };
  }
  return { status: load.status, routines: data?.names.routines ?? [], state, view, setView, read };
}
