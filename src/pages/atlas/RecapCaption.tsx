// Phase 130-b: the words for one recap step. The same captions serve the 3D and the 2D player.
import { PromotionBanner } from '../badges/PromotionBanner';
import { t, type StringKey } from '../../i18n';
import type { SeqStep } from '../../atlas/recapSequence';
import type { Recap } from '../../shared/recapPlayer';

const LIST_MAX = 8;

export function RecapCaption({ step, recap, names, marks = false }: { step: SeqStep; recap: Recap; names: Record<string, string>; marks?: boolean }) {
  const unit = recap.unit;
  const name = (id: string) => names[id] ?? id;
  const list = (ids: readonly string[]) => ids.slice(0, LIST_MAX).map(name).join(', ') + (ids.length > LIST_MAX ? ` ${t('rp.more', { n: ids.length - LIST_MAX })}` : '');
  const records = (rs: Recap['records']) => rs.map((r) => (
    <p key={`${r.ref}|${r.metric}`} class="sf-rp__rec">{t('rp.record', { name: r.name || r.slug, metric: t(`rp.metric.${r.metric}` as StringKey), value: r.metric === 'reps' ? r.value : `${r.value} ${unit}` })}</p>
  ));
  const load = (share: number, value: number) => (share > 0 ? <p>{t('rp.load', { pct: Math.round(share * 100), load: value, unit })}</p> : null);

  if (step.kind === 'stop' && step.stop) {
    const s = step.stop;
    return (
      <>
        <h2 class="sf-rp__h">{name(s.id)}</h2>
        <p>{t('rp.sets', { n: s.sets })}{s.reps > 0 ? ` · ${t('rp.reps', { n: s.reps })}` : ''}{s.seconds > 0 ? ` · ${t('rp.secs', { n: s.seconds })}` : ''}</p>
        {load(s.share, s.load)}
        <p class="sf-rp__muted">{s.exercises.map((e) => e.name).join(', ')}</p>
        {records(s.records)}
      </>
    );
  }
  if (step.kind === 'grouped' && step.grouped) {
    const g = step.grouped;
    return (
      <>
        <h2 class="sf-rp__h">{t('rp.also')}</h2>
        <p>{list(g.ids)}</p>
        <p>{t('rp.sets', { n: g.sets })}</p>
        {load(g.share, g.load)}
      </>
    );
  }
  if (step.kind === 'untouched') {
    return (
      <>
        <h2 class="sf-rp__h">{t('rp.untouched')}</h2>
        <p>{list(step.ids ?? [])}</p>
      </>
    );
  }
  const tot = recap.totals;
  const totals = <p>{t('rp.totals', { ex: tot.exercises, sets: tot.workingSets, reps: tot.reps, min: tot.minutes })}{tot.volume > 0 ? ` · ${t('rp.volume', { load: tot.volume, unit })}` : ''}</p>;
  if (step.kind === 'overview') {
    return (
      <>
        <h2 class="sf-rp__h">{t(marks ? 'rp.overview.marks' : 'rp.overview')}</h2>
        {totals}
        <p class="sf-rp__muted">{t('rp.estimated')}</p>
      </>
    );
  }
  const c = recap.cardio;
  const h = recap.holds;
  return (
    <>
      <h2 class="sf-rp__h">{t('rp.summary')}</h2>
      {totals}
      {records(recap.records)}
      {(c.minutes > 0 || c.distanceM > 0) && <p>{t('rp.cardio', { min: c.minutes, m: c.distanceM })}{c.maxIncline ? ` · ${t('rp.incline', { n: c.maxIncline })}` : ''}</p>}
      {recap.mobility.sets > 0 && <p>{t('rp.mobility', { n: recap.mobility.sets })}</p>}
      {h.seconds > 0 && <p>{t('rp.holds', { n: h.seconds })}</p>}
      {h.carrySeconds > 0 && <p>{t('rp.carries', { n: h.carrySeconds })}{h.carryTopKg > 0 ? ` · ${h.carryTopKg} kg` : ''}</p>}
      {recap.notMapped.length > 0 && <p class="sf-rp__muted">{t('rp.notMapped', { n: recap.notMapped.length })}</p>}
      {recap.days.length > 1 && (
        <ul class="sf-rp__list">
          {recap.days.map((d) => <li key={d.day}>{d.day.slice(8)}/{d.day.slice(5, 7)}: {d.sessions > 0 ? `${t('rp.sets', { n: d.workingSets })}${d.share > 0 ? ` · ${Math.round(d.share * 100)}%` : ''}` : t('rp.rest')}</li>)}
        </ul>
      )}
      {recap.week && recap.week.missedDays.length > 0 && <p>{t('rp.missedDays', { list: recap.week.missedDays.map((d) => d.name).join(', ') })}</p>}
      {recap.week && recap.missedMuscles.length > 0 && <p>{t('rp.missedMuscles', { list: list(recap.missedMuscles) })}</p>}
      {recap.change && <p>{t('rp.change', { sets: signed(recap.change.setsDelta), sessions: signed(recap.change.sessionsDelta) })}{recap.change.volumePct != null ? ` · ${t('rp.changeVol', { pct: signed(recap.change.volumePct) })}` : ''}</p>}
      {recap.advice && recap.advice.length > 0 && (
        <>
          <h3 class="sf-rp__h">{t('rp.tomorrow')}</h3>
          <ul class="sf-rp__list">{recap.advice.slice(0, LIST_MAX).map((a) => <li key={a.id}>{name(a.id)}: {t(`rp.advice.${a.advice}` as StringKey)}</li>)}</ul>
          <p class="sf-rp__muted">{t('rp.guidance')}</p>
        </>
      )}
      {recap.scope.kind === 'session' && <PromotionBanner sessionId={recap.scope.id} />}
      {recap.nextDay && <p>{t('rp.next', { name: recap.nextDay.name })} {t(`rp.verdict.${recap.nextDay.verdict}` as StringKey)}</p>}
    </>
  );
}

const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));
