import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { Button, Chip, EmptyState, IconButton, SubPageHeader } from '../../ui/components';
import { countByDay, groupByDay, monthGrid, monthOfDay, shiftMonth, type Grade } from '../../shared/history';
import { istDayKey } from '../../shared/dates';
import { dayLabel, monthLabel } from './dayText';
import { Entry, gradeName, useHistoryData } from './parts';
import { HistoryCustomiseSheet } from './HistoryCustomiseSheet';
import { AllWorkoutsList } from './AllWorkoutsList';
import { goBack } from '../../app/navBack';
import { useUx } from '../../ui/useUx';
import { useFeature } from '../../app/flags';
import { listRoutines } from '../../data/repos/routines';
import { viewingId } from '../../data/local';

/** The month being looked at, kept in memory so Back returns to it. */
let keptMonth: string | null = null;

/** `/history`: the shaded calendar and the last few workouts (Phase 161), or the list of all workouts if that is the chosen opening view (Phase 162). */
export default function HistoryPage() {
  const [, navigate] = useLocation();
  const { load, read, weekStart, view, viewReady, setView, bodyKg, grades } = useHistoryData();
  const [month, setMonthState] = useState(() => keptMonth ?? monthOfDay(istDayKey(Date.now())));
  const setMonth = (ym: string) => { keptMonth = ym; setMonthState(ym); };
  const [customise, setCustomise] = useState(false);
  const viewing = !!viewingId(); // Phase 203: no Customise (it saves a setting)
  // "List" opening view: the Calendar chip is remembered on this history entry, so Back returns to the calendar.
  const [calendarPicked, setCalendarPicked] = useState(() => (history.state as { sfCal?: boolean } | null)?.sfCal === true);
  const showCalendar = () => {
    history.replaceState({ ...(history.state as object | null), sfCal: true }, '');
    setCalendarPicked(true);
  };

  // Phase 183 (Premium): the active routine's tracker, two taps from a day.
  const premium = useUx('layout') === 'premium';
  const routinesOn = useFeature('routine_builder');
  const [activeId, setActiveId] = useState<string>();
  useEffect(() => {
    listRoutines().then((all) => setActiveId(all.find((r) => r.active && !r.archived)?.id), () => undefined);
  }, []);
  const tracker = premium && routinesOn && activeId ? <Button variant="secondary" onPress={() => navigate(`/routine/${activeId}/tracker`)}>{t('tk.from.history')}</Button> : null;

  const sessions = load.status === 'ready' ? load.sessions : [];
  const counts = useMemo(() => countByDay(sessions), [load]);
  const grid = useMemo(() => monthGrid(month, counts, weekStart), [month, counts, weekStart]);
  const recent = useMemo(() => groupByDay(sessions).flatMap((g) => g.sessions.map((s) => ({ s, day: g.day }))).slice(0, 3), [load]);

  const back = () => goBack(navigate, '/train');
  const head = <SubPageHeader title={t('page.history.title')} onBack={back} backLabel={t('sm.back')} right={viewing ? undefined : <IconButton icon="sliders-horizontal" label={t('hs.cz')} onPress={() => setCustomise(true)} />} />;
  if (load.status === 'loading' || !viewReady) return <section class="sf-page-body sf-rt sf-hs-page">{head}<p class="sf-lib__note" role="status">{t('hs.loading')}</p></section>;
  if (load.status === 'error') return <section class="sf-page-body sf-rt sf-hs-page">{head}<EmptyState icon="warning" title={t('hs.error')} actionLabel={t('rb.error.retry')} onAction={read} /></section>;
  if (sessions.length === 0) return <section class="sf-page-body sf-rt sf-hs-page">{head}<EmptyState icon="barbell" title={t('hs.empty.title')} hint={viewing ? undefined : t('hs.empty.body')} /></section>;

  const sheet = <HistoryCustomiseSheet open={customise} view={view} onChange={setView} onClose={() => setCustomise(false)} />;
  if (view.open === 'list' && !calendarPicked) {
    return (
      <section class="sf-page-body sf-rt sf-hs-page">
        {head}
        <div class="sf-hs__chips"><Chip icon="calendar-blank" onPress={showCalendar}>{t('hs.cz.open.calendar')}</Chip></div>
        {tracker}
        <AllWorkoutsList sessions={sessions} bodyKg={bodyKg} />
        {sheet}
      </section>
    );
  }

  const weekdays = weekStart === 'sun' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  const legend: Grade[] = [...grades.values()].some((g) => g !== 'trained') ? [1, 2, 3, 4] : ['trained'];
  return (
    <section class="sf-page-body sf-rt sf-hs-page">
      {head}
      <div class="sf-hs__month">
        <Button variant="secondary" aria-label={t('hs.prev')} onPress={() => setMonth(shiftMonth(month, -1))}>{'<'}</Button>
        <button type="button" class="sf-hs__month-name sf-hs__month-open" aria-label={t('hs.month.open', { month: monthLabel(month) })} onClick={() => navigate(`/history/month/${month}`)}>{monthLabel(month)}</button>
        <Button variant="secondary" aria-label={t('hs.next')} onPress={() => setMonth(shiftMonth(month, 1))}>{'>'}</Button>
      </div>
      <div class="sf-hs__grid" role="grid">
        {weekdays.map((i) => <span key={i} class="sf-hs__wd" role="columnheader">{t(`hs.wd.${i}` as StringKey)}</span>)}
        {grid.flat().map((c, i) => {
          if (c.day === null) return <span key={`b${i}`} class="sf-hs__cell sf-hs__cell--blank" aria-hidden="true" />;
          const day = c.day;
          const g = view.grade ? grades.get(day) : undefined;
          const label = c.count === 0 ? t('hs.cell.none', { day: dayLabel(day) }) : g === undefined ? t('hs.cell', { day: dayLabel(day), n: c.count }) : t('hs.cell.grade', { day: dayLabel(day), n: c.count, level: gradeName(g) });
          return (
            <button key={day} type="button" class={`sf-hs__cell${g === undefined ? '' : ` sf-hs__cell--g${g}`}`} aria-label={label} aria-disabled={c.count === 0} onClick={() => { if (c.count > 0) navigate(`/history/day/${day}`); }}>
              <span>{c.n}</span>
              {c.count > 0 && g === undefined && <span class="sf-hs__dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      {view.grade && (
        <ul class="sf-hs__legend" aria-label={t('hs.legend')}>
          {legend.map((g) => <li key={g}><span class={`sf-hs__swatch sf-hs__cell--g${g}`} aria-hidden="true" />{gradeName(g)}</li>)}
        </ul>
      )}
      <div class="sf-hs__list">
        <h3 class="sf-hs__day">{t('hs.recent')}</h3>
        {recent.map(({ s, day }) => <Entry key={s.id} s={s} bodyKg={bodyKg} day={day} onOpen={() => navigate(`/history/${s.id}`)} />)}
      </div>
      <Button variant="secondary" onPress={() => navigate('/history/all')}>{t('page.historyAll.title')}</Button>
      {tracker}
      {sheet}
    </section>
  );
}
