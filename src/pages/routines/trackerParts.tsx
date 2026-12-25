// Text and the Customise sheet (mockup T3) shared by the tracker pages (Phase 163).
import { t, type StringKey } from '../../i18n';
import { Button, Segmented, Sheet, Stepper, Toggle } from '../../ui/components';
import { DEFAULT_TRACKER_VIEW, TRACK_CHARTS, TRACK_FIELDS, WEEKS_MAX, WEEKS_MIN, type TrackerView } from '../../data/repos/tracker';
import { changeOf, sharedChange, type TrackChange, type TopSet, type TrackDir, type TrackSession } from '../../shared/tracker';
import type { PlanWeek } from '../../shared/recapPlayer';
import { WeekPick } from './WeekPick';
import type { WeekStart } from '../../shared/schedule';
import { useState } from 'preact/hooks';

const ARROW: Record<TrackDir, string> = { up: '↑ ', down: '↓ ', same: '' };

export const dirText = (d: TrackDir): string => `${ARROW[d]}${t(`tk.dir.${d}` as StringKey)}`;

export const changeText = (now: TrackSession, was: TrackSession): string => formatChange(changeOf(now, was));

/** Phase 181: a combined day compares only the exercises both workouts did, and says so when they differ. */
export function combinedChangeText(now: TrackSession, was: TrackSession): string {
  const c = sharedChange(now, was);
  if (!c.change) return t('tk.nocompare');
  return c.partial ? `${formatChange(c.change)} · ${t('tk.same.n', { n: c.shared.length })}` : formatChange(c.change);
}

export function formatChange(c: TrackChange): string {
  const what = t(`tk.by.${c.by}` as StringKey);
  return c.dir === 'same' ? t('tk.change.same', { what }) : `${ARROW[c.dir]}${t(`tk.change.${c.dir}` as StringKey, { what, pct: c.pct })}`;
}

export function topText(x: TopSet): string {
  const amount = x.reps > 0 ? String(x.reps) : t('tk.seconds', { n: x.seconds });
  if (x.weightKg > 0) return t(x.assisted ? 'tk.top.assisted' : 'tk.top', { w: x.weightKg, n: amount });
  return x.reps > 0 ? t('tk.reps', { n: x.reps }) : amount;
}

export const withWeek = (view: TrackerView, from: string): TrackerView => {
  const { weekFrom: _old, ...rest } = view;
  return from ? { ...rest, weekFrom: from } : rest;
};

export function TrackerCustomiseSheet({ open, view, weeks, weekStart, charts, onChange, onClose }: { weekStart: WeekStart; charts: boolean; open: boolean; view: TrackerView; weeks: Array<Pick<PlanWeek, 'from' | 'to' | 'sessionIds'>>; onChange: (v: TrackerView) => void; onClose: () => void }) {
  const [picking, setPicking] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title={t('hs.cz')}>
      <div class="sf-hs__list sf-sheetform">
        <h3 class="sf-hs__day">{t('tk.cz.show')}</h3>
        {TRACK_FIELDS.map((f) => (
          <Toggle key={f} label={t(`tk.f.${f}` as StringKey)} checked={view.show.includes(f)} onChange={(on) => onChange({ ...view, show: TRACK_FIELDS.filter((x) => (x === f ? on : view.show.includes(x))) })} />
        ))}
        {charts && TRACK_CHARTS.map((c) => (
          <Toggle key={c} label={t(`tk.c.${c}` as StringKey)} checked={!view.hide?.includes(c)} onChange={(on) => onChange({ ...view, hide: TRACK_CHARTS.filter((x) => (x === c ? !on : view.hide?.includes(x))) })} />
        ))}
        <h3 class="sf-hs__day">{t('tk.against')}</h3>
        <Segmented label={t('tk.against')} value={view.against} options={(['previous', 'first', 'best', 'week'] as const).map((v) => ({ value: v, label: t(`tk.against.${v}` as StringKey) }))} onChange={(v) => { onChange({ ...view, against: v }); if (v === 'week') setPicking(true); }} />
        {view.against === 'week' && <WeekPick weeks={weeks.filter((w) => w.sessionIds.length > 0)} value={view.weekFrom} weekStart={weekStart} open={picking} onOpen={() => setPicking(true)} onClose={() => setPicking(false)} onPick={(v) => { setPicking(false); onChange(withWeek(view, v)); }} />}
        <div class="sf-hs__limit">
          <span>{t('tk.cz.weeks')}</span>
          <Stepper label={t('tk.cz.weeks')} value={view.weeks} min={WEEKS_MIN} max={WEEKS_MAX} onChange={(n) => onChange({ ...view, weeks: n })} />
        </div>
        <Button variant="secondary" onPress={() => onChange(DEFAULT_TRACKER_VIEW)}>{t('hs.cz.reset')}</Button>
      </div>
    </Sheet>
  );
}
