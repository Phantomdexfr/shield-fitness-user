// Text and the Customise sheet (mockup T3) shared by the tracker pages (Phase 163).
import { t, type StringKey } from '../../i18n';
import { Button, Segmented, Select, Sheet, Stepper, Toggle } from '../../ui/components';
import { DEFAULT_TRACKER_VIEW, TRACK_FIELDS, WEEKS_MAX, WEEKS_MIN, type TrackerView } from '../../data/repos/tracker';
import { changeOf, type TopSet, type TrackDir, type TrackSession } from '../../shared/tracker';
import type { PlanWeek } from '../../shared/recapPlayer';
import { weekLabel } from '../history/dayText';

const ARROW: Record<TrackDir, string> = { up: '↑ ', down: '↓ ', same: '' };

export const dirText = (d: TrackDir): string => `${ARROW[d]}${t(`tk.dir.${d}` as StringKey)}`;

export function changeText(now: TrackSession, was: TrackSession): string {
  const c = changeOf(now, was);
  const what = t(`tk.by.${c.by}` as StringKey);
  return c.dir === 'same' ? t('tk.change.same', { what }) : `${ARROW[c.dir]}${t(`tk.change.${c.dir}` as StringKey, { what, pct: c.pct })}`;
}

export function topText(x: TopSet): string {
  const amount = x.reps > 0 ? String(x.reps) : t('tk.seconds', { n: x.seconds });
  if (x.weightKg > 0) return t(x.assisted ? 'tk.top.assisted' : 'tk.top', { w: x.weightKg, n: amount });
  return x.reps > 0 ? t('tk.reps', { n: x.reps }) : amount;
}

/** Newest first, for the "choose week" list. */
export const weekChoices = (weeks: ReadonlyArray<Pick<PlanWeek, 'from' | 'to'>>) =>
  [{ value: '', label: t('tk.week.pick') }, ...[...weeks].reverse().map((w) => ({ value: w.from, label: weekLabel(w.from, w.to) }))];

export const withWeek = (view: TrackerView, from: string): TrackerView => {
  const { weekFrom: _old, ...rest } = view;
  return from ? { ...rest, weekFrom: from } : rest;
};

export function TrackerCustomiseSheet({ open, view, weeks, onChange, onClose }: { open: boolean; view: TrackerView; weeks: PlanWeek[]; onChange: (v: TrackerView) => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('hs.cz')}>
      <div class="sf-hs__list sf-sheetform">
        <h3 class="sf-hs__day">{t('tk.cz.show')}</h3>
        {TRACK_FIELDS.map((f) => (
          <Toggle key={f} label={t(`tk.f.${f}` as StringKey)} checked={view.show.includes(f)} onChange={(on) => onChange({ ...view, show: TRACK_FIELDS.filter((x) => (x === f ? on : view.show.includes(x))) })} />
        ))}
        <h3 class="sf-hs__day">{t('tk.against')}</h3>
        <Segmented label={t('tk.against')} value={view.against} options={(['previous', 'first', 'best', 'week'] as const).map((v) => ({ value: v, label: t(`tk.against.${v}` as StringKey) }))} onChange={(v) => onChange({ ...view, against: v })} />
        {view.against === 'week' && <Select label={t('tk.week')} value={view.weekFrom ?? ''} options={weekChoices(weeks.filter((w) => w.sessionIds.length > 0))} onChange={(v) => onChange(withWeek(view, v))} />}
        <div class="sf-hs__limit">
          <span>{t('tk.cz.weeks')}</span>
          <Stepper label={t('tk.cz.weeks')} value={view.weeks} min={WEEKS_MIN} max={WEEKS_MAX} onChange={(n) => onChange({ ...view, weeks: n })} />
        </div>
        <Button variant="secondary" onPress={() => onChange(DEFAULT_TRACKER_VIEW)}>{t('hs.cz.reset')}</Button>
      </div>
    </Sheet>
  );
}
