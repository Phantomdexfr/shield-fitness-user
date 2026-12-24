// `/routine/:id/tracker/:dayId` (Phase 163, mockup T2): one day, week against week.
import { useState } from 'preact/hooks';
import { useLocation, useRoute } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { EmptyState, IconButton, Select, SubPageHeader } from '../../ui/components';
import { goBack } from '../../app/navBack';
import { NotFound } from '../NotFound';
import { volumeText } from '../../shared/history';
import { sessionOf, topDir } from '../../shared/tracker';
import { dayLabel, weekLabel } from '../history/dayText';
import { useTracker } from './useTracker';
import { changeText, dirText, topText, TrackerCustomiseSheet, weekChoices, withWeek } from './trackerParts';

export default function TrackerDayPage() {
  const [, params] = useRoute('/routine/:id/tracker/:dayId');
  const id = params?.id ?? '';
  const dayId = params?.dayId ?? '';
  return <Day key={`${id}/${dayId}`} id={id} dayId={dayId} />;
}

function Day({ id, dayId }: { id: string; dayId: string }) {
  const [, navigate] = useLocation();
  const { status, state, view, setView, read } = useTracker(id);
  const [customise, setCustomise] = useState(false);
  const back = () => goBack(navigate, `/routine/${id}/tracker`);
  const day = state?.routine.days.find((d) => d.id === dayId);
  const head = <SubPageHeader title={day?.name ?? t('tk.title')} onBack={back} backLabel={t('sm.back')} right={day && <IconButton icon="sliders-horizontal" label={t('hs.cz')} onPress={() => setCustomise(true)} />} />;
  const page = 'sf-page-body sf-rt sf-hs-page';

  if (status === 'loading') return <section class={page}>{head}<p class="sf-lib__note" role="status">{t('hs.loading')}</p></section>;
  if (status === 'error') return <section class={page}>{head}<EmptyState icon="warning" title={t('hs.error')} actionLabel={t('rb.error.retry')} onAction={read} /></section>;
  // A deleted day is not listed (plan 9.6).
  if (!state || !day) return <NotFound />;

  const { shows, exercise } = state;
  const track = state.day(day.id);
  const now = sessionOf(track.current);
  const was = sessionOf(track.compare);
  const rows = track.weeks.slice(-view.weeks).reverse();
  const missed = rows.filter((w) => w.sessions.length === 0).length;
  const counts = now
    ? [shows('sets') && t('hs.sets', { n: now.sets }), shows('reps') && t('tk.reps', { n: now.reps }), shows('duration') && t('hs.min', { n: now.minutes })].filter(Boolean).join(' · ')
    : '';
  const deload = <span class="sf-rt__meta">{t('tk.deload.week')}</span>;

  return (
    <section class={page}>
      {head}
      {!now ? (
        <EmptyState icon="barbell" title={t('tk.empty.title')} hint={t('tk.empty.body')} />
      ) : (
        <>
          <p class="sf-rt__meta">{t('tk.latest', { day: dayLabel(now.day) })}</p>
          {track.current!.deload && deload}
          <Select label={t('tk.against')} value={view.against} options={(['previous', 'first', 'best', 'week'] as const).map((v) => ({ value: v, label: t(`tk.against.${v}` as StringKey) }))} onChange={(v) => setView({ ...view, against: v })} />
          {view.against === 'week' && <Select label={t('tk.week')} value={view.weekFrom ?? ''} options={weekChoices(track.weeks.filter((w) => w.sessions.length > 0 && w !== track.current))} onChange={(v) => setView(withWeek(view, v))} />}
          <p class="sf-rt__meta">{was ? t(track.compare!.deload ? 'tk.was.deload' : 'tk.was.from', { day: dayLabel(was.day) }) : t('tk.nocompare')}</p>
          <div class="sf-hs__list">
            {shows('volume') && <span class="sf-hs__item-title">{t('tk.volume', { v: volumeText(now.volume) })}</span>}
            {shows('delta') && was && <span>{changeText(now, was)}</span>}
            {counts && <span class="sf-rt__meta">{counts}</span>}
            {shows('skipped') && now.skipped.length > 0 && <span class="sf-rt__meta">{t('tk.skipped', { names: now.skipped.map(exercise).join(', ') })}</span>}
            {shows('missed') && <span class="sf-rt__meta">{t('tk.missed', { n: missed })}</span>}
          </div>
          {shows('top') && now.tops.length > 0 && (
            <div class="sf-hs__list">
              <h3 class="sf-hs__day">{t('tk.f.top')}</h3>
              {now.tops.map((x) => {
                const old = was?.tops.find((o) => o.key === x.key);
                return (
                  <div key={x.key} class="sf-hs__item">
                    <span class="sf-hs__item-title">{exercise(x.ref)}</span>
                    <span class="sf-rt__meta">{topText(x)}</span>
                    {was && <span class="sf-rt__meta">{old ? t('tk.was', { set: topText(old) }) : t('tk.new')}{shows('delta') && old ? ` · ${dirText(topDir(x, old))}` : ''}</span>}
                  </div>
                );
              })}
            </div>
          )}
          <div class="sf-hs__list">
            <h3 class="sf-hs__day">{t('tk.weeks')}</h3>
            {rows.flatMap((w) =>
              w.sessions.length === 0
                ? [
                    <div key={w.from} class="sf-hs__item">
                      <span class="sf-hs__item-title">{weekLabel(w.from, w.to)}</span>
                      <span class="sf-rt__meta">{t('tk.week.missed')}</span>
                      {w.deload && deload}
                    </div>,
                  ]
                : [...w.sessions].reverse().map((s) => (
                    <button key={s.id} type="button" class="sf-hs__item" onClick={() => navigate(`/history/${s.id}`)}>
                      <span class="sf-hs__item-title">{dayLabel(s.day)}</span>
                      <span class="sf-rt__meta">{s.volume > 0 ? volumeText(s.volume) : t('hs.sets', { n: s.sets })}</span>
                      {w.deload && deload}
                    </button>
                  )),
            )}
          </div>
        </>
      )}
      <TrackerCustomiseSheet open={customise} view={view} weeks={state.weeks} onChange={setView} onClose={() => setCustomise(false)} />
    </section>
  );
}
