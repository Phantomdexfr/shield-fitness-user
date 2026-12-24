// Shared pieces of the History pages (Phase 161).
import { useEffect, useMemo, useState } from 'preact/hooks';
import { t, type StringKey } from '../../i18n';
import { DEFAULT_HISTORY_VIEW, loadFinished, readHistoryView, writeHistoryView, type HistoryView } from '../../data/repos/history';
import { loadEntries, readBodyKg } from '../../data/repos/body';
import { readSettings } from '../../data/repos/schedule';
import { dayStats, gradeDays, summaryOf, volumeText, DEFAULT_BODY_KG, type Grade } from '../../shared/history';
import { bodyKgOn } from '../../shared/loadModel';
import { formatIst, parseIso, type DayKey } from '../../shared/dates';
import type { Session } from '../../shared/session';
import { dayLabel } from './dayText';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; sessions: Session[] };

export const gradeName = (g: Grade): string => t(`hs.grade.${g}` as StringKey);

export function useHistoryData() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [weekStart, setWeekStart] = useState<'mon' | 'sun'>('mon');
  const [view, setViewState] = useState<HistoryView>(DEFAULT_HISTORY_VIEW);
  const [viewReady, setViewReady] = useState(false);
  const [bodyKg, setBodyKg] = useState(DEFAULT_BODY_KG);
  const [readings, setReadings] = useState<Awaited<ReturnType<typeof loadEntries>>>([]);
  const read = () => {
    setLoad({ status: 'loading' });
    loadFinished().then((sessions) => setLoad({ status: 'ready', sessions }), () => setLoad({ status: 'error' }));
  };
  useEffect(() => {
    read();
    void readSettings().then((s) => setWeekStart(s.weekStart));
    void readHistoryView().then((v) => { setViewState(v); setViewReady(true); });
    void readBodyKg().then(setBodyKg).catch(() => undefined);
    void loadEntries().then(setReadings).catch(() => undefined);
  }, []);
  const stats = useMemo(() => dayStats(load.status === 'ready' ? load.sessions : [], (d) => bodyKgOn(readings, d) ?? DEFAULT_BODY_KG), [load, readings]);
  const grades = useMemo(() => gradeDays(stats, { by: view.by, ...(view.limits ? { limits: view.limits } : {}) }), [stats, view]);
  const setView = (v: HistoryView) => {
    setViewState(v);
    void writeHistoryView(v).catch(() => undefined);
  };
  return { load, read, weekStart, view, viewReady, setView, bodyKg, grades };
}

/** One workout row. `day` adds the date when the list spans several days. */
export function Entry({ s, bodyKg, day, onOpen }: { s: Session; bodyKg: number; day?: DayKey; onOpen: () => void }) {
  const st = summaryOf(s, bodyKg);
  const at = parseIso(s.startedAt);
  const time = at !== null ? formatIst(at).slice(11) : '';
  return (
    <button type="button" class="sf-hs__item" onClick={onOpen}>
      <span class="sf-hs__item-title">{s.dayName ?? t('hs.free')}</span>
      <span class="sf-rt__meta">{day ? `${dayLabel(day)}, ${time}` : time}</span>
      <span class="sf-rt__meta">{st.workingSets === 0 ? t('hs.line.none') : t('hs.line', { n: st.exercises, volume: volumeText(st.volume), min: st.minutes })}</span>
    </button>
  );
}
