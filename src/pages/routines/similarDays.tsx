// Similar days on the tracker day page (Phase 181, mockups C1 to C3): the suggestion card, the combined line and its sheet.
import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { Button, Sheet } from '../../ui/components';
import type { Suggestion, TrainDayId } from '../../shared/dayMatch';
import { dayLabel } from '../history/dayText';
import { dayOfSession } from '../../shared/history';
import type { TrackerState } from './useTracker';

/** Names for exercise keys (`ref` or `ref|variation`). */
export const exerciseNames = ({ exercise }: TrackerState, keys: readonly string[]): string =>
  keys.map((k) => {
    const [ref, variation] = k.split('|') as [string, string?];
    return variation ? `${exercise(ref)} (${variation.replace(/[-_]/g, ' ')})` : exercise(ref);
  }).join(', ');

const full = (l: { day: string; routine?: string }): string => (l.routine ? `${l.day} · ${l.routine}` : l.day);

export function SimilarCard({ state, anchor, card, busy, onCombine, onRefuse }: { state: TrackerState; anchor: TrainDayId; card: Suggestion; busy: boolean; onCombine: () => void; onRefuse: () => void }) {
  const free = card.ids.every((id) => id.startsWith('f:'));
  const mine = state.label(anchor).day;
  const other = free ? t('tk.free') : state.label(card.ids[0]!).day;
  const done = (id: TrainDayId) => {
    const list = state.workouts(id); // newest first
    if (list.length === 0) return t('tk.planned');
    return t(list.length === 1 ? 'tk.done.one' : 'tk.done.n', { n: list.length, day: dayLabel(dayOfSession(list[0]!)) });
  };
  return (
    <div class="sf-hs__list" data-testid="similar-day">
      <div class="sf-hs__item">
        <h3 class="sf-hs__day">{t('tk.similar')}</h3>
        <span class="sf-hs__item-title">{t('tk.similar.this', { day: mine })}</span>
        {free && card.ids.length > 1 ? (
          <>
            <span class="sf-hs__item-title">{t('tk.free.n', { n: card.ids.length })}</span>
            <span class="sf-rt__meta">{card.ids.flatMap((id) => state.workouts(id)).map((s) => dayLabel(dayOfSession(s))).join(' · ')}</span>
          </>
        ) : (
          card.ids.map((id) => (
            <>
              <span key={id} class="sf-hs__item-title">{full(state.label(id))}</span>
              {!free && <span class="sf-rt__meta">{done(id)}</span>}
            </>
          ))
        )}
        <span class="sf-rt__meta">{t('tk.same', { names: exerciseNames(state, card.shared) })}</span>
        {card.onlyAnchor.length > 0 && <span class="sf-rt__meta">{t('tk.only', { day: mine, names: exerciseNames(state, card.onlyAnchor) })}</span>}
        {card.onlyOther.length > 0 && <span class="sf-rt__meta">{t('tk.only', { day: other, names: exerciseNames(state, card.onlyOther) })}</span>}
      </div>
      <Button onPress={onCombine} disabled={busy}>{t('tk.combine')}</Button>
      <Button variant="secondary" onPress={onRefuse} disabled={busy}>{t('tk.notsame')}</Button>
    </div>
  );
}

export function CombinedDays({ state, anchor, members, busy, onSeparate }: { state: TrackerState; anchor: TrainDayId; members: TrainDayId[]; busy: boolean; onSeparate: (id: TrainDayId) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div class="sf-hs__list">
      <p class="sf-rt__meta">{t('tk.combined', { n: members.length })}</p>
      <Button variant="secondary" onPress={() => setOpen(true)}>{t('tk.combined.title')}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('tk.combined.title')}>
        <div class="sf-hs__list sf-sheetform">
          <p class="sf-hs__item-title">{t('tk.similar.this', { day: state.label(anchor).day })}</p>
          {members.filter((id) => id !== anchor).map((id) => (
            <div key={id} class="sf-hs__item">
              <span class="sf-hs__item-title">{full(state.label(id))}</span>
              <Button variant="secondary" onPress={() => onSeparate(id)} disabled={busy}>{t('tk.separate')}</Button>
            </div>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
