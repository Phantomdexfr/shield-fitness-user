// `/history/month/:ym`, `/history/week/:day`, `/history/day/:day` (Phase 161, mockups H2-H4).
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'wouter-preact';
import { t } from '../../i18n';
import { Button, EmptyState, SubPageHeader } from '../../ui/components';
import { NotFound } from '../NotFound';
import { activeRoutine } from '../../data/repos/schedule';
import { dayOfSession, finishedSessions, shiftMonth, summaryOf, volumeText } from '../../shared/history';
import { weekStartOf } from '../../shared/schedule';
import { planWeeks } from '../../shared/recapPlayer';
import { addDays, isDayKey, type DayKey } from '../../shared/dates';
import type { Routine } from '../../shared/routine';
import type { Session } from '../../shared/session';
import { useFeature } from '../../app/flags';
import { viewingId } from '../../data/local';
import { goBack } from '../../app/navBack';
import { AiReviewSheet } from '../aiReview/AiReviewSheet';
import { dayLabel, monthLabel, weekLabel } from './dayText';
import { Entry, gradeName, useHistoryData } from './parts';

export default function HistoryPeriodPage() {
  const [, month] = useRoute('/history/month/:ym');
  const [, week] = useRoute('/history/week/:day');
  const [, day] = useRoute('/history/day/:day');
  if (month) return /^\d{4}-(0[1-9]|1[0-2])$/.test(month.ym) ? <Period key={month.ym} kind="month" at={month.ym} /> : <NotFound />;
  const p = week ?? day;
  return p && isDayKey(p.day) ? <Period key={p.day} kind={week ? 'week' : 'day'} at={p.day} /> : <NotFound />;
}

function Period({ kind, at }: { kind: 'month' | 'week' | 'day'; at: string }) {
  const [, navigate] = useLocation();
  const { load, read, weekStart, view, bodyKg, grades } = useHistoryData();
  const aiOn = useFeature('ai_review_export') && !viewingId();
  const atlasOn = useFeature('holo_atlas');
  const [ai, setAi] = useState(false);
  const [routine, setRoutine] = useState<Routine | null>(null);
  useEffect(() => { void activeRoutine().then((r) => setRoutine(r ?? null), () => undefined); }, []);

  const all = useMemo(() => (load.status === 'ready' ? finishedSessions(load.sessions) : []), [load]);
  const from: DayKey = kind === 'month' ? `${at}-01` : kind === 'week' ? weekStartOf(at, weekStart) : at;
  const to: DayKey = kind === 'month' ? addDays(`${shiftMonth(at, 1)}-01`, -1) : kind === 'week' ? addDays(from, 6) : at;
  const inRange = all.filter((s) => dayOfSession(s) >= from && dayOfSession(s) <= to);
  const title = kind === 'month' ? monthLabel(at) : kind === 'week' ? weekLabel(from, to) : dayLabel(at);

  const head = <SubPageHeader title={title} onBack={() => goBack(navigate, '/history')} backLabel={t('sm.back')} />;
  if (load.status === 'loading') return <section class="sf-page-body sf-rt">{head}<p class="sf-lib__note" role="status">{t('hs.loading')}</p></section>;
  if (load.status === 'error') return <section class="sf-page-body sf-rt">{head}<EmptyState icon="warning" title={t('hs.error')} actionLabel={t('rb.error.retry')} onAction={read} /></section>;

  const totals = inRange.map((s) => summaryOf(s, bodyKg)).reduce((a, x) => ({ volume: a.volume + x.volume, min: a.min + x.minutes }), { volume: 0, min: 0 });
  const row = (key: string, label: string, list: Session[], to: string) => (
    <button key={key} type="button" class="sf-hs__item" onClick={() => navigate(to)}>
      <span class="sf-hs__item-title">{label}</span>
      <span class="sf-rt__meta">{list.length === 1 && kind === 'week' ? (list[0]!.dayName ?? t('hs.free')) : t(list.length === 1 ? 'hs.week.row.one' : 'hs.week.row', { n: list.length })}</span>
    </button>
  );
  const days = [...new Set(inRange.map(dayOfSession))].sort();
  const weeks = [...new Set(days.map((d) => weekStartOf(d, weekStart)))].reverse();
  // A plan week gets its Play button on the calendar week it starts in (plan 9.2).
  const plays = kind === 'week' && atlasOn ? planWeeks(all, routine, Date.now()).filter((w) => w.finished && w.sessionIds.length > 0 && w.from >= from && w.from <= to) : [];
  const grade = view.grade && kind === 'day' ? grades.get(at) : undefined;

  return (
    <section class="sf-page-body sf-rt">
      {head}
      {inRange.length === 0 && <p class="sf-lib__note">{t('hs.none.day')}</p>}
      {kind !== 'day' && inRange.length > 0 && <p class="sf-rt__meta">{t(inRange.length === 1 ? 'hs.total.one' : 'hs.total', { n: inRange.length, volume: volumeText(totals.volume), min: totals.min })}</p>}
      {grade !== undefined && <p class="sf-rt__meta">{grade === 'trained' ? gradeName(grade) : t('hs.grade.day', { level: gradeName(grade) })}</p>}
      <div class="sf-hs__list">
        {kind === 'month' && weeks.map((w) => row(w, weekLabel(w, addDays(w, 6)), all.filter((s) => weekStartOf(dayOfSession(s), weekStart) === w), `/history/week/${w}`))}
        {kind === 'week' && days.map((d) => row(d, dayLabel(d), inRange.filter((s) => dayOfSession(s) === d), `/history/day/${d}`))}
        {kind === 'day' && inRange.map((s) => <Entry key={s.id} s={s} bodyKg={bodyKg} onOpen={() => navigate(`/history/${s.id}`)} />)}
      </div>
      {kind === 'day' && atlasOn && inRange.length > 0 && <Button onPress={() => navigate(`/atlas/recap/day/${at}`)}>{t('rp.playDay')}</Button>}
      {plays.map((w) => <Button key={w.from} onPress={() => navigate(`/atlas/recap/week/${w.from}`)}>{t('rp.playWeek', { day: dayLabel(w.from) })}</Button>)}
      {kind !== 'day' && aiOn && inRange.length > 0 && <Button variant="secondary" onPress={() => setAi(true)}>{t(kind === 'month' ? 'hs.ai.month' : 'hs.ai.week')}</Button>}
      {aiOn && ai && <AiReviewSheet open scope={{ kind: 'range', from, to }} title={t('ai.range.title')} onClose={() => setAi(false)} />}
    </section>
  );
}
