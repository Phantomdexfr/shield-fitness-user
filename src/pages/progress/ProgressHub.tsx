import { useEffect, useState } from 'preact/hooks';
import { Link, useLocation } from 'wouter-preact';
import { t } from '../../i18n';
import { Collapsible, Card, Chip, EmptyState, PullToRefresh, SubPageHeader, Row } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { viewingId } from '../../data/local';
import { BarChart, HeatGrid, LineChart, Ring, StatTile, type BarDatum } from '../../ui/charts';
import { useFeature } from '../../app/flags';
import { dayLabel, fmtNum } from '../../shared/chartMath';
import { loadHub, writeOwnTarget, type HubData } from '../../data/repos/progress';
import { goBack } from '../../app/navBack';
import { syncNow } from '../../data/repos/gymLink';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: HubData };

const TARGETS = [1, 2, 3, 4, 5, 6, 7] as const;

export function WeekCard({ data, onTarget }: { data: HubData; onTarget: (n: number | null) => void }) {
  const premium = useUx('layout') === 'premium';
  const c = data.consistency;
  const left = Math.max(0, c.target - c.thisWeek);
  const viewing = !!viewingId(); // Phase 204: the target is theirs to set
  return (
    <Card as="section" class="sf-pg__card" aria-label={t('prog.week.title')}>
      <h2 class="sf-pg__h">{t('prog.week.title')}</h2>
      <div class={premium ? 'sf-pg__week sf-pg__week--plain' : 'sf-pg__week'}>
        <Ring
          title={t('prog.week.of', { n: c.thisWeek, target: c.target })}
          value={c.thisWeek}
          max={c.target}
          size={96}
          format={(v) => String(Math.round(v))}
          summary={t('prog.week.of', { n: c.thisWeek, target: c.target })}
          centre={<span class="sf-ch-ringnum">{t('prog.week.centre', { n: c.thisWeek, target: c.target })}</span>}
        />
        {premium ? (
          // Phase 145-b: a plain stat block (label + number), not a card inside the card; centred on the ring.
          <div class="sf-pg__wkstat" role="group" aria-label={`${t('prog.streak.label')}: ${fmtNum(c.streak)}`}>
            <span class="sf-pg__wkstat-label">{t('prog.streak.label')}</span>
            <span class="sf-pg__wkstat-num" aria-hidden="true">{fmtNum(c.streak)}</span>
          </div>
        ) : (
          <StatTile label={t('prog.streak.label')} shortLabel={t('prog.streak.short')} value={c.streak} />
        )}
      </div>
      <p class="sf-rt__meta">{c.keptNow ? t('prog.week.kept') : t('prog.week.left', { n: left })}</p>
      {c.graceUsed && <p class="sf-rt__meta">{t('prog.streak.grace')}</p>}
      <p class="sf-lib__note">{t('prog.streak.note')}</p>
      {!viewing && <h3 class="sf-pg__h3">{t('prog.target.title')}</h3>}
      {viewing ? null : premium ? (
        // Phase 145-b: an equal-width control, no sideways scroll: "From my routine" on its own full-width row, then 1-7 in an equal grid.
        <div class="sf-pg__target" role="group" aria-label={t('prog.target.title')}>
          <Chip class="sf-pg__target-auto" selected={data.ownTarget === null} onPress={() => onTarget(null)}>{t('prog.target.auto')}</Chip>
          <div class="sf-pg__target-grid">
            {TARGETS.map((n) => (
              <Chip key={n} class="sf-pg__target-n" aria-label={t('prog.target.n', { n })} selected={data.ownTarget === n} onPress={() => onTarget(n)}>{String(n)}</Chip>
            ))}
          </div>
        </div>
      ) : (
        <div class="sf-rt__chips" role="group" aria-label={t('prog.target.title')}>
          <Chip selected={data.ownTarget === null} onPress={() => onTarget(null)}>{t('prog.target.auto')}</Chip>
          {TARGETS.map((n) => (
            <Chip key={n} selected={data.ownTarget === n} onPress={() => onTarget(n)}>{t('prog.target.n', { n })}</Chip>
          ))}
        </div>
      )}
    </Card>
  );
}

/** `/progress`: this week's ring and streak, 12 weeks of volume, the training-day grid, plateau hints and a list of exercises to open. */
export default function ProgressHub() {
  const [, navigate] = useLocation();
  const streaksOn = useFeature('streaks');
  const recapOn = useFeature('year_review');
  const premium = useUx('layout') === 'premium';
  const tidy = useUx('tidy') === 'premium';
  const viewing = !!viewingId(); // Phase 204: read only in a view
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const read = () => {
    setLoad({ status: 'loading' });
    loadHub().then((data) => setLoad({ status: 'ready', data }), () => setLoad({ status: 'error' }));
  };
  useEffect(read, []);
  // Pull to refresh (Phase 104): sync when connected (a standalone phone skips at once), then re-read in place so nothing flashes back to "loading".
  const refresh = () => Promise.allSettled([viewing ? undefined : syncNow('manual'), loadHub().then((data) => setLoad({ status: 'ready', data }))]);
  const setTarget = (n: number | null) => {
    writeOwnTarget(n).then(read, read);
  };
  const head = <SubPageHeader title={t('page.progress.title')} onBack={() => goBack(navigate, '/train')} backLabel={t('prog.back')} />;

  if (load.status === 'loading') return <section class="sf-page-body sf-rt">{head}<p class="sf-lib__note" role="status">{t('prog.loading')}</p></section>;
  if (load.status === 'error') return <section class="sf-page-body sf-rt">{head}<EmptyState icon="warning" title={t('prog.error')} actionLabel={t('rb.error.retry')} onAction={read} /></section>;
  const d = load.data;
  const bars: BarDatum[] = d.weeks.map((w, i) => ({ x: dayLabel(w.weekStart, t, 'short'), y: w.volume, label: dayLabel(w.weekStart, t, 'full'), highlight: i === d.topWeek }));
  const plateau = d.rows.filter((r) => r.plateau);
  const totalSessions = d.weeks.reduce((n, w) => n + w.sessions, 0);
  const totalVolume = d.weeks.reduce((n, w) => n + w.volume, 0);
  return (
    <PullToRefresh onRefresh={refresh}>
    <section class="sf-page-body sf-rt">
      {head}
      {premium && d.hasSessions && (
        <div class="sf-pg__hero" data-hook="pg-hero">
          <StatTile label={t('prog.hero.workouts')} shortLabel={t('prog.hero.workouts.short')} value={totalSessions} large />
          <StatTile label={t('prog.hero.volume')} shortLabel={t('prog.hero.volume.short')} value={Math.round(totalVolume)} unit="kg" large />
        </div>
      )}
      {!d.hasSessions && (tidy ? <div class="sf-pg__empty"><EmptyState icon="barbell" title={t('prog.empty.title')} hint={viewing ? undefined : t('prog.empty.body')} /></div> : <EmptyState icon="barbell" title={t('prog.empty.title')} hint={viewing ? undefined : t('prog.empty.body')} />)}
      {streaksOn && <WeekCard data={d} onTarget={setTarget} />}
      {d.hasSessions && (
        <>
          <Collapsible id="volume" title={t('prog.volume.title')}>
            {premium ? (
              <LineChart
                title={t('prog.volume.title')}
                series={[{ id: 'volume', name: t('prog.volume.title'), points: d.weeks.map((w) => ({ x: w.weekStart, y: w.volume, label: dayLabel(w.weekStart, t, 'full') })) }]}
                zeroBased
                unit="kg"
                emptyText={t('prog.volume.empty')}
              />
            ) : (
              <BarChart title={t('prog.volume.title')} data={bars} unit="kg" emptyText={t('prog.volume.empty')} />
            )}
          </Collapsible>
          <Collapsible id="grid" title={t('prog.grid.title')}>
            <HeatGrid title={t('prog.grid.title')} cells={d.cells} from={d.range.from} to={d.range.to} today={d.today} emptyText={t('prog.grid.empty')} />
          </Collapsible>
          {plateau.length > 0 && (
            <Collapsible id="prog-plateau-title" title={t('prog.plateau.title')}>
              {!viewing && <p class="sf-lib__note">{t('prog.plateau.note')}</p>}
              <ul class="sf-pg__list">
                {plateau.map((r) => (
                  <li key={r.slug}><Row href={r.href}>{r.name}</Row></li>
                ))}
              </ul>
            </Collapsible>
          )}
          <Collapsible id="list" title={t('prog.list.title')} summary={String(d.rows.length)}>
          <ul class="sf-pg__list">
            {d.rows.map((r) => (
              <li key={r.slug} class="sf-pg__row">
                <Row href={r.href}>{r.name}</Row>
                <span class="sf-rt__meta">{t('prog.list.meta', { n: r.sessions, date: r.lastDay })}{r.plateau ? ` · ${t('prog.list.plateau')}` : ''}</span>
              </li>
            ))}
          </ul>
          </Collapsible>
        </>
      )}
      <div class="sf-pg__links">
        <Row href="/goals">{t('prog.links.goals')}</Row>
        {!viewing && <Row href="/progress/photos">{t('prog.links.photos')}</Row>}
        <Row href="/progress/records">{t('prog.links.records')}</Row>
        <Row href="/history">{t('prog.links.history')}</Row>
        {recapOn && <Row href="/progress/recap">{t('yr.link')}</Row>}
      </div>
    </section>
    </PullToRefresh>
  );
}
