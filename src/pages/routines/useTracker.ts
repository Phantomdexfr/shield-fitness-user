// Everything the two tracker pages (Phase 163) read, and the Customise choice.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { loadFinished, loadHistoryNames, type HistoryNames } from '../../data/repos/history';
import { loadEntries } from '../../data/repos/body';
import { readSettings } from '../../data/repos/schedule';
import { getLoggerPrefs } from '../../data/repos/logger';
import { listRoutinesWithDeleted } from '../../data/repos/routines';
import { cardioChoices } from '../../data/repos/cardio';
import { readDayLinks, saveDayLinks } from '../../data/repos/dayLinks';
import { newClientId } from '../../data/local';
import { useUx } from '../../ui/useUx';
import { combineDays, dayLabel as dayName, daySets, groupOf, refuseDays, routineDayId, separateDay, suggestFor, trainDayOf, type DayLinks, type Suggestion, type TrainDayId } from '../../shared/dayMatch';
import { DEFAULT_TRACKER_VIEW, readTrackerView, SIMPLE_FIELDS, writeTrackerView, type TrackChart, type TrackField, type TrackerView } from '../../data/repos/tracker';
import { isDeloadWeek, parseMeta, type WeekStart } from '../../shared/schedule';
import { trackDay, trackGroup, trackWeeks, type DayTrack } from '../../shared/tracker';
import { bodyKgOn } from '../../shared/loadModel';
import { DEFAULT_BODY_KG } from '../../shared/history';
import { istDayKey } from '../../shared/dates';
import { t } from '../../i18n';
import { dayLabel as dateText } from '../history/dayText';
import type { Routine } from '../../shared/routine';
import { refId, type Session } from '../../shared/session';
import type { PlanWeek } from '../../shared/recapPlayer';

interface Data {
  sessions: Session[];
  names: HistoryNames;
  weekStart: WeekStart;
  readings: Awaited<ReturnType<typeof loadEntries>>;
  simple: boolean;
  links: DayLinks;
  allRoutines: Routine[];
  cardio: Set<string>;
}
type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Data };

export interface TrackerState {
  routine: Routine;
  weeks: PlanWeek[];
  weekStart: WeekStart;
  day: (dayId: string) => DayTrack;
  exercise: (ref: string) => string;
  shows: (f: TrackField) => boolean;
  /** Phase 182 (Premium): is this chart drawn? Simple mode has no days grid. */
  chart: (c: TrackChart) => boolean;
  /** Small top-set lines: Premium, not Simple mode. */
  lines: boolean;
  /** Phase 181 (Premium): the days tracked with this one, itself included. Length 1 = not combined. */
  group: (dayId: string) => TrainDayId[];
  /** The next "Similar day" card for this day, if any. */
  suggestion: (dayId: string) => Suggestion | undefined;
  label: (id: TrainDayId) => { day: string; routine?: string };
  workouts: (id: TrainDayId) => Session[];
  dayNameOf: (sessionId: string) => string;
}

export function useTracker(routineId: string) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [view, setViewState] = useState<TrackerView>(DEFAULT_TRACKER_VIEW);
  const premium = useUx('layout') === 'premium';
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const read = () => {
    setLoad({ status: 'loading' });
    Promise.all([loadFinished(), loadHistoryNames(), readSettings(), loadEntries().catch(() => []), getLoggerPrefs(), readTrackerView(), readDayLinks(), listRoutinesWithDeleted(), cardioChoices().catch(() => [])]).then(
      ([sessions, names, settings, readings, logger, saved, links, allRoutines, cardio]) => {
        setViewState(saved);
        setLoad({ status: 'ready', data: { sessions, names, readings, weekStart: settings.weekStart, simple: logger.mode !== 'advanced', links, allRoutines, cardio: new Set(cardio.map((c) => refId(c.ref))) } });
      },
      () => setLoad({ status: 'error' }),
    );
  };
  useEffect(read, []);
  const setView = (v: TrackerView) => {
    setViewState(v);
    void writeTrackerView(v).catch(() => undefined);
  };

  const data = load.status === 'ready' ? load.data : undefined;
  const sets = useMemo(() => data && daySets(data.sessions, data.names.routines, (ref) => data.cardio.has(ref)), [data?.sessions]);

  const change = async (make: (links: DayLinks) => DayLinks) => {
    if (!data || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await saveDayLinks(data.links, make(data.links));
      const links = await readDayLinks();
      setLoad({ status: 'ready', data: { ...data, links } });
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  let state: TrackerState | undefined;
  const routine = data?.names.routines.find((r) => r.id === routineId);
  if (data && routine) {
    const now = Date.now();
    const weeks = trackWeeks(data.sessions, routine, now, routine.active ? istDayKey(now) : undefined);
    const meta = parseMeta(routine.scheduleMeta);
    const group = (dayId: string) => (premium ? groupOf(routineDayId(routine.id, dayId), data.links) : [routineDayId(routine.id, dayId)]);
    const opts = {
      ...(view.weekFrom ? { weekFrom: view.weekFrom } : {}),
      isDeload: (d: string) => isDeloadWeek(meta, d, data.weekStart),
      bodyKg: (d: string) => bodyKgOn(data.readings, d) ?? DEFAULT_BODY_KG,
    };
    const label = (id: TrainDayId) => {
      const l = dayName(id, data.sessions, data.allRoutines);
      if (id.startsWith('f:')) return { day: l.date ? `${t('tk.free')} · ${dateText(l.date)}` : t('tk.free') };
      return { day: l.day ?? (l.date ? dateText(l.date) : t('tk.free')), ...(l.routine ? { routine: l.routine } : {}) };
    };
    state = {
      routine,
      weeks,
      weekStart: data.weekStart,
      group,
      label,
      day: (dayId) => {
        const members = group(dayId);
        return members.length > 1
          ? trackGroup(data.sessions, members, view.against, { ...opts, routineId: routine.id, dayId, weekStart: data.weekStart, ...(routine.active ? { today: istDayKey(now) } : {}) })
          : trackDay(data.sessions, routine.id, dayId, weeks, view.against, opts);
      },
      suggestion: (dayId) => (premium && sets ? suggestFor(routineDayId(routine.id, dayId), sets, data.links)[0] : undefined),
      workouts: (id) => data.sessions.filter((s) => !s.cardioOnly && trainDayOf(s) === id),
      dayNameOf: (sessionId) => {
        const s = data.sessions.find((x) => x.id === sessionId);
        return s ? label(trainDayOf(s)).day : '';
      },
      exercise: (ref) => data.names.exercises.get(ref) ?? ref.replace(/^[a-z]+:/, ''),
      shows: (f) => view.show.includes(f) && (!data.simple || SIMPLE_FIELDS.includes(f)),
      chart: (c) => premium && !view.hide?.includes(c) && (!data.simple || c !== 'grid'),
      lines: premium && !data.simple,
    };
  }
  return {
    premium, status: load.status, routines: data?.names.routines ?? [], state, view, setView, read, busy, failed,
    combine: (dayId: string, ids: TrainDayId[]) => change((l) => combineDays(l, [routineDayId(routineId, dayId), ...ids], newClientId())),
    refuse: (dayId: string, ids: TrainDayId[]) => change((l) => refuseDays(l, routineDayId(routineId, dayId), ids)),
    separate: (id: TrainDayId) => change((l) => separateDay(l, id)),
  };
}
