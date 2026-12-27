// Every workout, newest first: search, routine / day filter, 50 per page, AI review by period (Phase 162, mockups A1-A2).
// Shown on `/history/all`, and on `/history` when "Open with" is List.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { t } from '../../i18n';
import { Button, Chip, EmptyState, Input, Sheet } from '../../ui/components';
import { loadHistoryNames, type HistoryNames } from '../../data/repos/history';
import { dayOfSession, filterWorkouts, finishedSessions, pageOf, routineChoices, type RoutineChoice, type WorkoutFilter } from '../../shared/history';
import { refId, type Session } from '../../shared/session';
import type { DayKey } from '../../shared/dates';
import { useFeature } from '../../app/flags';
import { viewingId } from '../../data/local';
import { RangeSheet } from '../aiReview/RangeSheet';
import { AiReviewSheet } from '../aiReview/AiReviewSheet';
import { dateLabel } from './dayText';
import { Entry } from './parts';

/** Search, filter and page, kept in memory so Back returns to the same list. */
let kept: { filter: WorkoutFilter; page: number } = { filter: { q: '' }, page: 0 };

const routineName = (r: RoutineChoice): string => r.name ?? t('hs.all.gone', { days: r.days.map((d) => d.name).join(', ') });

export function AllWorkoutsList({ sessions, bodyKg }: { sessions: Session[]; bodyKg: number }) {
  const [, navigate] = useLocation();
  const [{ filter, page }, setState] = useState(() => kept);
  const [names, setNames] = useState<HistoryNames | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<WorkoutFilter>(filter);
  const aiOn = useFeature('ai_review_export') && !viewingId();
  const [rangeOpen, setRangeOpen] = useState(false);
  const [aiRange, setAiRange] = useState<{ from: DayKey; to: DayKey } | null>(null);
  useEffect(() => { void loadHistoryNames().then(setNames); }, []);

  const set = (next: WorkoutFilter, at = 0) => { kept = { filter: next, page: at }; setState(kept); };
  const all = useMemo(() => finishedSessions(sessions), [sessions]);
  const namesBySession = useMemo(() => new Map(all.map((s) => [
    s.id,
    // Exercises count only if a set was logged, so a skipped one does not match.
    [s.dayName ?? t('hs.free'), ...s.items.filter((it) => it.sets.length > 0).map((it) => names?.exercises.get(refId(it.ref)) ?? '')],
  ])), [all, names]);
  const namesOf = (s: Session) => namesBySession.get(s.id) ?? [];
  const choices = useMemo(() => routineChoices(all, names?.routines ?? []), [all, names]);

  const found = useMemo(() => filterWorkouts(all, filter, namesOf), [all, namesBySession, filter]);
  const shown = pageOf(found, page);
  const picked = names ? choices.find((r) => r.id === filter.routineId) : undefined;
  const pickedDay = picked?.days.find((d) => d.id === filter.dayId);
  const chip = picked ? `${routineName(picked)}${pickedDay ? ` / ${pickedDay.name}` : ''}` : '';
  const drafted = choices.find((r) => r.id === draft.routineId);
  const draftCount = filterOpen ? filterWorkouts(all, draft, namesOf).length : 0;
  const turn = (by: number) => { set(filter, shown.page + by); window.scrollTo(0, 0); };

  const option = (key: string, label: string, on: boolean, pick: () => void) => <Chip key={key} selected={on} onPress={pick}>{label}</Chip>;

  return (
    <div class="sf-hs__list">
      <Input label={t('hs.all.search')} hideLabel {...{ type: 'search', value: filter.q, placeholder: t('hs.all.search'), autoComplete: 'off' }} onInput={(e) => set({ ...filter, q: (e.currentTarget as HTMLInputElement).value })} />
      <div class="sf-hs__chips">
        <Chip icon="funnel" onPress={() => { setDraft(filter); setFilterOpen(true); }}>{t('hs.all.filter')}</Chip>
        {picked && <Chip selected aria-label={t('hs.all.chip.clear', { name: chip })} onPress={() => set({ q: filter.q })}>{`${chip} \u00d7`}</Chip>}
      </div>
      {found.length === 0 && <EmptyState icon="magnifying-glass" title={t('hs.all.none')} actionLabel={t('hs.all.clear')} onAction={() => set({ q: '' })} />}
      {shown.items.map((s, i) => {
        const day = dayOfSession(s);
        return (
          <div key={s.id} class="sf-hs__list">
            {(i === 0 || dayOfSession(shown.items[i - 1]!) !== day) && <h3 class="sf-hs__day">{dateLabel(day)}</h3>}
            <Entry s={s} bodyKg={bodyKg} onOpen={() => navigate(`/history/${s.id}`)} />
          </div>
        );
      })}
      {shown.pages > 1 && (
        <div class="sf-hs__pager">
          <Button variant="secondary" disabled={shown.page === 0} onPress={() => turn(-1)}>{t('hs.all.newer')}</Button>
          <Button variant="secondary" disabled={shown.page === shown.pages - 1} onPress={() => turn(1)}>{t('hs.all.older')}</Button>
        </div>
      )}
      {aiOn && <Button variant="secondary" onPress={() => setRangeOpen(true)}>{t('ai.btn.period')}</Button>}
      {aiOn && <RangeSheet open={rangeOpen} onClose={() => setRangeOpen(false)} onPick={(from, to) => { setRangeOpen(false); setAiRange({ from, to }); }} />}
      {aiOn && aiRange && <AiReviewSheet open scope={{ kind: 'range', from: aiRange.from, to: aiRange.to }} title={t('ai.range.title')} onClose={() => setAiRange(null)} />}
      <Sheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title={t('hs.all.filter')}
        footer={<Button onPress={() => { set(draft); setFilterOpen(false); }}>{draftCount === 1 ? t('hs.all.show.one') : t('hs.all.show', { n: draftCount })}</Button>}
      >
        <div class="sf-hs__list sf-sheetform">
          <h3 class="sf-hs__day">{t('hs.all.routine')}</h3>
          <div class="sf-hs__chips">
            {option('any', t('hs.all.any'), !drafted, () => setDraft({ q: draft.q }))}
            {choices.map((r) => option(r.id, routineName(r), r.id === draft.routineId, () => setDraft({ q: draft.q, routineId: r.id })))}
          </div>
          {drafted && drafted.days.length > 0 && (
            <>
              <h3 class="sf-hs__day">{t('hs.all.day')}</h3>
              <div class="sf-hs__chips">
                {option('any', t('hs.all.any'), !draft.dayId, () => setDraft({ q: draft.q, routineId: drafted.id }))}
                {drafted.days.map((d) => option(d.id, d.name, d.id === draft.dayId, () => setDraft({ q: draft.q, routineId: drafted.id, dayId: d.id })))}
              </div>
            </>
          )}
        </div>
      </Sheet>
    </div>
  );
}
