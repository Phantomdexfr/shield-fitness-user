// `/routine/:id/tracker/:dayId` (Phase 163, mockup T2): one day, week against week.
import { useState } from 'preact/hooks';
import { useLocation, useRoute } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { EmptyState, IconButton, Select, SubPageHeader } from '../../ui/components';
import { goBack } from '../../app/navBack';
import { viewingId } from '../../data/local';
import { NotFound } from '../NotFound';
import { volumeText } from '../../shared/history';
import { earlierTops, sessionOf, sharedChange, topDir, topTrend } from '../../shared/tracker';
import { Sparkline } from '../../ui/charts';
import { DayMap, DaysDone, VolumeTrend } from './trackerCharts';
import { routineDayId } from '../../shared/dayMatch';
import { CombinedDays, exerciseNames, SimilarCard } from './similarDays';
import { dayLabel, weekLabel } from '../history/dayText';
import { useTracker } from './useTracker';
import { changeText, dirText, formatChange, topText, TrackerCustomiseSheet, withWeek } from './trackerParts';
import { WeekPick } from './WeekPick';

export default function TrackerDayPage() {
  const [, params] = useRoute('/routine/:id/tracker/:dayId');
  const id = params?.id ?? '';
  const dayId = params?.dayId ?? '';
  return <Day key={`${id}/${dayId}`} id={id} dayId={dayId} />;
}

function Day({ id, dayId }: { id: string; dayId: string }) {
  const [, navigate] = useLocation();
  const { premium, status, state, view, setView, read, busy, failed, combine, refuse, separate } = useTracker(id);
  const [customise, setCustomise] = useState(false);
  const [picking, setPicking] = useState(false);
  const viewing = !!viewingId(); // Phase 203: no Customise, no combining of days
  const back = () => goBack(navigate, `/routine/${id}/tracker`);
  const day = state?.routine.days.find((d) => d.id === dayId);
  const head = <SubPageHeader title={day?.name ?? t('tk.title')} onBack={back} backLabel={t('sm.back')} right={day && !viewing && <IconButton icon="sliders-horizontal" label={t('hs.cz')} onPress={() => setCustomise(true)} />} />;
  const page = 'sf-page-body sf-rt sf-hs-page';

  if (status === 'loading') return <section class={page}>{head}<p class="sf-lib__note" role="status">{t('hs.loading')}</p></section>;
  if (status === 'error') return <section class={page}>{head}<EmptyState icon="warning" title={t('hs.error')} actionLabel={t('rb.error.retry')} onAction={read} /></section>;
  // A deleted day is not listed (plan 9.6).
  if (!state || !day) return <NotFound />;

  const { shows, exercise } = state;
  const track = state.day(day.id);
  const now = sessionOf(track.current);
  const was = sessionOf(track.compare);
  const range = track.weeks.slice(-view.weeks);
  // The weeks this day can be compared with: done, and not the latest one.
  const earlier = track.weeks.filter((w) => w.sessions.length > 0 && w !== track.current);
  const rows = [...range].reverse();
  const missed = rows.filter((w) => w.sessions.length === 0).length;
  const members = state.group(day.id);
  const combined = members.length > 1;
  const card = state.suggestion(day.id);
  // Combined: totals and the change cover only what both workouts did; each top set looks back to its own last time.
  const both = combined && now && was ? sharedChange(now, was) : undefined;
  const totals = both?.change ? both.now : now;
  const past = combined && now ? earlierTops(track, now.id) : undefined;
  const counts = now && totals
    ? [shows('sets') && t('hs.sets', { n: totals.sets }), shows('reps') && t('tk.reps', { n: totals.reps }), shows('duration') && t('hs.min', { n: now.minutes })].filter(Boolean).join(' · ')
    : '';
  const deload = <span class="sf-rt__meta">{t('tk.deload.week')}</span>;

  return (
    <section class={page}>
      {head}
      {failed && <p class="sf-rt__meta" role="alert">{t('tk.link.failed')}</p>}
      {card && !viewing && <SimilarCard state={state} anchor={routineDayId(id, day.id)} card={card} busy={busy} onCombine={() => void combine(day.id, card.ids)} onRefuse={() => void refuse(day.id, card.ids)} />}
      {combined && !viewing && <CombinedDays state={state} anchor={routineDayId(id, day.id)} members={members} busy={busy} onSeparate={(m) => void separate(m)} />}
      {!now ? (
        <EmptyState icon="barbell" title={t('tk.empty.title')} hint={viewing ? undefined : t('tk.empty.body')} />
      ) : (
        <>
          <p class="sf-rt__meta">{t('tk.latest', { day: dayLabel(now.day) })}</p>
          {track.current!.deload && deload}
          <Select label={t('tk.against')} value={view.against} options={(['previous', 'first', 'best', 'week'] as const).map((v) => ({ value: v, label: t(`tk.against.${v}` as StringKey) }))} onChange={(v) => { setView({ ...view, against: v }); if (v === 'week') setPicking(true); }} />
          {view.against === 'week' && <WeekPick weeks={earlier} value={view.weekFrom} weekStart={state.weekStart} open={picking} onOpen={() => setPicking(true)} onClose={() => setPicking(false)} onPick={(v) => { setPicking(false); setView(withWeek(view, v)); }} />}
          <p class="sf-rt__meta">{was ? t(track.compare!.deload ? 'tk.was.deload' : 'tk.was.from', { day: dayLabel(was.day) }) : t('tk.nocompare')}</p>
          <div class="sf-hs__list">
            {shows('volume') && <span class="sf-hs__item-title">{t('tk.volume', { v: volumeText(totals!.volume) })}</span>}
            {shows('delta') && was && <span>{both ? (both.change ? formatChange(both.change) : t('tk.nocompare')) : changeText(now, was)}</span>}
            {both?.partial && (
              <>
                {both.shared.length > 0 && <span class="sf-rt__meta">{t('tk.same.n', { n: both.shared.length })}</span>}
                {both.onlyNow.length > 0 && <span class="sf-rt__meta">{t('tk.only.this', { names: exerciseNames(state, both.onlyNow) })}</span>}
                {both.onlyWas.length > 0 && <span class="sf-rt__meta">{t('tk.only.that', { names: exerciseNames(state, both.onlyWas) })}</span>}
              </>
            )}
            {counts && <span class="sf-rt__meta">{counts}</span>}
            {shows('skipped') && now.skipped.length > 0 && <span class="sf-rt__meta">{t('tk.skipped', { names: now.skipped.map(exercise).join(', ') })}</span>}
            {shows('missed') && <span class="sf-rt__meta">{t('tk.missed', { n: missed })}</span>}
          </div>
          {state.chart('trend') && <VolumeTrend weeks={range} combined={combined} />}
          {shows('top') && now.tops.length > 0 && (
            <div class="sf-hs__list">
              <h3 class="sf-hs__day">{t('tk.f.top')}</h3>
              {now.tops.map((x) => {
                const old = past ? past.get(x.key)?.top : was?.tops.find((o) => o.key === x.key);
                return (
                  <div key={x.key} class="sf-hs__item">
                    <span class="sf-hs__item-title">{exercise(x.ref)}</span>
                    <span class="sf-rt__meta">{topText(x)}</span>
                    {state.lines && topTrend(range, x.key).length > 1 && <Sparkline values={topTrend(range, x.key)} />}
                    {(was || past) && <span class="sf-rt__meta">{old ? t('tk.was', { set: topText(old) }) : t('tk.new')}{shows('delta') && old ? ` · ${dirText(topDir(x, old))}` : ''}</span>}
                  </div>
                );
              })}
            </div>
          )}
          {state.chart('map') && <DayMap key={now.id} sessionId={now.id} />}
          {state.chart('grid') && <DaysDone weeks={range} />}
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
                      {combined && <span class="sf-rt__meta">{state.dayNameOf(s.id)}</span>}
                      <span class="sf-rt__meta">{s.volume > 0 ? volumeText(s.volume) : t('hs.sets', { n: s.sets })}</span>
                      {w.deload && deload}
                    </button>
                  )),
            )}
          </div>
        </>
      )}
      <TrackerCustomiseSheet charts={premium} open={customise} view={view} weekStart={state.weekStart} weeks={earlier.map((w) => ({ from: w.from, to: w.to, sessionIds: w.sessions.map((s) => s.id) }))} onChange={setView} onClose={() => setCustomise(false)} />
    </section>
  );
}
