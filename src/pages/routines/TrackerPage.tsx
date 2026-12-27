// `/routine/:id/tracker` (Phase 163, mockup T1): one row per routine day.
import { useState } from 'preact/hooks';
import { useLocation, useRoute } from 'wouter-preact';
import { t } from '../../i18n';
import { EmptyState, IconButton, Select, SubPageHeader } from '../../ui/components';
import { goBack } from '../../app/navBack';
import { viewingId } from '../../data/local';
import { sessionOf, type DayTrack } from '../../shared/tracker';
import { useTracker, type TrackerState } from './useTracker';
import { changeText, combinedChangeText, TrackerCustomiseSheet } from './trackerParts';

export default function TrackerPage() {
  const [, params] = useRoute('/routine/:id/tracker');
  const id = params?.id ?? '';
  return <Tracker key={id} id={id} />;
}

function Tracker({ id }: { id: string }) {
  const [, navigate] = useLocation();
  const { premium, status, routines, state, view, setView, read } = useTracker(id);
  const [customise, setCustomise] = useState(false);
  const viewing = !!viewingId(); // Phase 203
  const back = () => goBack(navigate, `/routine/${id}`);
  const head = <SubPageHeader title={t('tk.title')} onBack={back} backLabel={t('sm.back')} right={state && !viewing && <IconButton icon="sliders-horizontal" label={t('hs.cz')} onPress={() => setCustomise(true)} />} />;
  const page = 'sf-page-body sf-rt sf-hs-page';

  if (status === 'loading') return <section class={page}>{head}<p class="sf-lib__note" role="status">{t('hs.loading')}</p></section>;
  if (status === 'error') return <section class={page}>{head}<EmptyState icon="warning" title={t('hs.error')} actionLabel={t('rb.error.retry')} onAction={read} /></section>;
  if (!state) return <section class={page}>{head}<EmptyState icon="warning" title={t('rb.w.notfound')} actionLabel={t('rb.list.title')} onAction={() => navigate('/routines')} /></section>;

  const { routine, weeks } = state;
  const shown = routines.filter((r) => !r.archived || r.id === routine.id);
  return (
    <section class={page}>
      {head}
      <Select label={t('tk.routine')} value={routine.id} options={shown.map((r) => ({ value: r.id, label: r.name }))} onChange={(v) => navigate(`/routine/${v}/tracker`, { replace: true })} />
      {weeks.length === 0 && !routine.days.some((d) => state.group(d.id).length > 1 || state.suggestion(d.id)) ? (
        <EmptyState icon="barbell" title={t('tk.empty.title')} hint={viewing ? undefined : t('tk.empty.body')} />
      ) : (
        <div class="sf-hs__list">
          {routine.days.map((d) => (
            <button key={d.id} type="button" class="sf-hs__item" onClick={() => navigate(`/routine/${routine.id}/tracker/${d.id}`)}>
              <span class="sf-hs__item-title">{d.name}</span>
              <span class="sf-rt__meta">{summary(state, state.day(d.id), view.weeks, state.group(d.id).length > 1)}</span>
              {!viewing && state.suggestion(d.id) && <span class="sf-rt__meta">{t('tk.similar.found')}</span>}
            </button>
          ))}
        </div>
      )}
      <TrackerCustomiseSheet charts={premium} open={customise} view={view} weeks={weeks} weekStart={state.weekStart} onChange={setView} onClose={() => setCustomise(false)} />
    </section>
  );
}

function summary({ shows }: TrackerState, track: DayTrack, count: number, combined: boolean): string {
  const now = sessionOf(track.current);
  if (!now) return t('tk.notyet');
  const was = sessionOf(track.compare);
  const missed = track.weeks.slice(-count).filter((w) => w.sessions.length === 0).length;
  return [
    track.current!.deload ? t('tk.deload.week') : shows('delta') ? (was ? (combined ? combinedChangeText : changeText)(now, was) : t('tk.nocompare')) : '',
    shows('missed') ? t('tk.missed', { n: missed }) : '',
  ].filter(Boolean).join(' · ') || t('tk.open');
}
