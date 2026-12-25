// Tracker day charts (Phase 182, mockup K1): volume by week, what the day trains, days done. Premium only.
import { useEffect, useState } from 'preact/hooks';
import { t, type StringKey } from '../../i18n';
import { HeatGrid, LineChart } from '../../ui/charts';
import { BodyPicker } from '../../ui/body';
import { useFigureSex } from '../../ui/body/useFigureSex';
import { loadSessionView } from '../../data/repos/history';
import { volumeLine, type TrackWeek } from '../../shared/tracker';
import { istDayKey, type DayKey } from '../../shared/dates';

/** `weeks` = the Customise range. `combined` adds a note when the weeks did different exercises. */
export function VolumeTrend({ weeks, combined }: { weeks: TrackWeek[]; combined: boolean }) {
  const line = volumeLine(weeks);
  const title = t(line.by === 'volume' ? 'tk.trend' : 'tk.trend.reps');
  const sets = new Set(weeks.flatMap((w) => w.sessions.map((s) => Object.keys(s.per).sort().join())));
  return (
    <div class="sf-hs__list" data-testid="tk-trend">
      {line.done < 2 ? (
        <>
          <h3 class="sf-hs__day">{title}</h3>
          <p class="sf-rt__meta">{t('tk.trend.two')}</p>
        </>
      ) : (
        <LineChart title={title} series={[{ id: 'v', name: title, points: line.points }]} unit={line.by === 'volume' ? 'kg' : undefined} zeroBased />
      )}
      {line.by === 'reps' && <p class="sf-rt__meta">{t('tk.trend.noweight')}</p>}
      {combined && sets.size > 1 && <p class="sf-rt__meta">{t('tk.trend.differ')}</p>}
    </div>
  );
}

const names = (ids: string[]): string => ids.map((id) => t(`muscle.${id}` as StringKey)).join(', ');

/** The latest workout on the figure: main muscles bright, helping muscles quieter, and both in words. */
export function DayMap({ sessionId }: { sessionId: string }) {
  const [sex] = useFigureSex();
  const [muscles, setMuscles] = useState<Record<string, 'primary' | 'secondary'>>({});
  useEffect(() => {
    let live = true;
    loadSessionView(sessionId).then((v) => live && setMuscles(v?.muscles ?? {}), () => undefined);
    return () => { live = false; };
  }, [sessionId]);
  const main = Object.keys(muscles).filter((id) => muscles[id] === 'primary');
  const also = Object.keys(muscles).filter((id) => muscles[id] === 'secondary');
  if (main.length + also.length === 0) return null;
  const heat = Object.fromEntries([...main.map((id) => [id, 5] as const), ...also.map((id) => [id, 3] as const)]);
  return (
    <div class="sf-hs__list" data-testid="tk-map">
      <h3 class="sf-hs__day">{t('tk.map')}</h3>
      <div class="sf-sm__body sf-sm__body--pair">
        <BodyPicker mode="view" size="mini" sex={sex} view="front" heat={heat} focus="full" />
        <BodyPicker mode="view" size="mini" sex={sex} view="back" heat={heat} focus="full" />
      </div>
      {main.length > 0 && <p class="sf-rt__meta">{t('tk.map.main', { names: names(main) })}</p>}
      {also.length > 0 && <p class="sf-rt__meta">{t('tk.map.also', { names: names(also) })}</p>}
    </div>
  );
}

export function DaysDone({ weeks }: { weeks: TrackWeek[] }) {
  const count = new Map<DayKey, number>();
  for (const w of weeks) for (const s of w.sessions) count.set(s.day, (count.get(s.day) ?? 0) + 1);
  return (
    <div class="sf-hs__list" data-testid="tk-grid">
      <HeatGrid title={t('tk.grid')} cells={[...count].map(([day, value]) => ({ day, value }))} from={weeks[0]!.from} to={weeks[weeks.length - 1]!.to} today={istDayKey(Date.now())} format={(n) => t('tk.grid.n', { n })} />
    </div>
  );
}
