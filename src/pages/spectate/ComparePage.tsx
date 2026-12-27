// `/compare/:id` (Phase 206, M20 mockup 7): me against one followed person over the shared period. Read only; Premium only.
import { useEffect, useState } from 'preact/hooks';
import { Redirect, useLocation, useParams } from 'wouter-preact';
import { t } from '../../i18n';
import { EmptyState, Segmented, SubPageHeader } from '../../ui/components';
import { BodyPicker, type View } from '../../ui/body';
import { figureFromProfile } from '../../ui/body/useFigureSex';
import { useUx } from '../../ui/useUx';
import { goBack } from '../../app/navBack';
import { spectateAvailable } from '../../data/relay/spectateClient';
import { loadCompare, type CompareData, type CompareSide } from '../../data/repos/spectateCompare';
import { dayLabel } from '../../shared/chartMath';
import { kgToLb, roundKg } from '../../shared/units';
import type { BestSet } from '../../shared/spectate/compare';

type Load = { status: 'loading' | 'error' | 'gone' } | { status: 'ready'; data: CompareData };

function Pair({ label, mine, theirs }: { label: string; mine: string; theirs: string }) {
  return (
    <div class="sf-cmp__pair">
      <span class="sf-cmp__label">{label}</span>
      <div class="sf-cmp__two">
        <span class="sf-cmp__val">{mine}</span>
        <span class="sf-cmp__val">{theirs}</span>
      </div>
    </div>
  );
}

function RoutineColumn({ side }: { side: CompareSide }) {
  if (!side.routine) return <div class="sf-cmp__col"><span class="sf-rt__meta">{t('cmp.noroutine')}</span></div>;
  return (
    <div class="sf-cmp__col">
      <strong>{side.routine.name}</strong>
      {side.routine.days.map((d, i) => <span key={i} class="sf-rt__meta">{d}</span>)}
    </div>
  );
}

export default function ComparePage() {
  const premium = useUx('layout') === 'premium';
  const [, navigate] = useLocation();
  const { id = '' } = useParams<{ id: string }>();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [view, setView] = useState<View>('front');

  useEffect(() => {
    let on = true;
    setLoad({ status: 'loading' });
    loadCompare(id).then(
      (data) => on && setLoad(data ? { status: 'ready', data } : { status: 'gone' }),
      () => on && setLoad({ status: 'error' }),
    );
    return () => {
      on = false;
    };
  }, [id]);

  if (!premium || !spectateAvailable()) return <Redirect to="/me" replace />;
  if (load.status === 'gone') return <Redirect to="/spectate" replace />;

  const head = <SubPageHeader title={t('cmp.title')} onBack={() => goBack(navigate, '/spectate')} />;
  if (load.status !== 'ready')
    return (
      <section class="sf-page-body sf-rt">
        {head}
        <p class="sf-rt__meta" role="status">{t(load.status === 'error' ? 'cmp.error' : 'cmp.loading')}</p>
      </section>
    );

  const { name, period } = load.data;
  if (!period)
    return (
      <section class="sf-page-body sf-rt">
        {head}
        <EmptyState title={t('cmp.empty')} />
      </section>
    );

  const them = name ?? t('sp.view.theirs');
  const { mine, theirs, units } = period;
  const weight = (kg: number): number => (units === 'lb' ? kgToLb(kg) : roundKg(kg));
  const total = (kg: number): string => Math.round(units === 'lb' ? kgToLb(kg) : kg).toLocaleString('en-IN');
  const set = (b: BestSet): string => {
    if (b.weightKg === 0) return t('cmp.reps', { n: b.reps });
    return t(b.assisted ? 'cmp.set.assist' : 'cmp.set', { w: weight(b.weightKg), n: b.reps });
  };
  const figure = (side: CompareSide, who: string) => (
    <div class="sf-cmp__col" role="group" aria-label={who}>
      <BodyPicker mode="heat" size="mini" focus="full" sex={figureFromProfile(side.sex)} view={view} heat={side.bands} />
    </div>
  );
  const names = (
    <div class="sf-cmp__two sf-cmp__head">
      <strong class="sf-cmp__val">{t('cmp.you')}</strong>
      <strong class="sf-cmp__val">{them}</strong>
    </div>
  );

  return (
    <section class="sf-page-body sf-rt sf-cmp">
      {head}
      <div class="sf-cmp__table">
        {names}
        <Pair label={t('cmp.perweek')} mine={mine.perWeek.toFixed(1)} theirs={theirs.perWeek.toFixed(1)} />
        <Pair label={t('cmp.sets')} mine={String(mine.sets)} theirs={String(theirs.sets)} />
        <Pair label={t('cmp.volume', { u: units })} mine={total(mine.volumeKg)} theirs={total(theirs.volumeKg)} />
      </div>

      <h2 class="sf-cmp__h">{t('cmp.muscles')}</h2>
      <Segmented<View> label={t('body.view.label')} value={view} onChange={setView} options={[{ value: 'front', label: t('body.view.front') }, { value: 'back', label: t('body.view.back') }]} />
      <div class="sf-cmp__two">
        {figure(mine, t('cmp.you'))}
        {figure(theirs, them)}
      </div>

      <h2 class="sf-cmp__h">{t('cmp.routines')}</h2>
      <div class="sf-cmp__two">
        <RoutineColumn side={mine} />
        <RoutineColumn side={theirs} />
      </div>

      <h2 class="sf-cmp__h">{t('cmp.best')}</h2>
      {period.best.length === 0 && <p class="sf-rt__meta">{t('cmp.best.none')}</p>}
      {period.best.map((b) => (
        <Pair key={b.slug} label={b.name} mine={set(b.mine)} theirs={set(b.theirs)} />
      ))}

      <p class="sf-rt__meta">{t('cmp.from', { day: dayLabel(period.from, t, 'short'), u: units })}</p>
    </section>
  );
}
