// History "Customise" sheet (Phases 161-162, mockup H5): opening view, shade on/off, what to shade by, automatic or own limits, reset.
import { t, type StringKey } from '../../i18n';
import { Button, Segmented, Sheet, Stepper, Toggle } from '../../ui/components';
import { DEFAULT_HISTORY_VIEW, type HistoryView } from '../../data/repos/history';
import { volumeText, type GradeBy } from '../../shared/history';
import { gradeName } from './parts';

const START: Record<GradeBy, [number, number, number]> = { volume: [3000, 6000, 10000], sets: [8, 14, 20], duration: [30, 45, 75] };
const STEP: Record<GradeBy, number> = { volume: 500, sets: 1, duration: 5 };
const MAX: Record<GradeBy, number> = { volume: 200000, sets: 200, duration: 600 };

export function HistoryCustomiseSheet({ open, view, onChange, onClose }: { open: boolean; view: HistoryView; onChange: (v: HistoryView) => void; onClose: () => void }) {
  const { by, limits, grade } = view;
  const { limits: _own, ...auto } = view;
  const format = (n: number) => (by === 'volume' ? volumeText(n) : t(by === 'sets' ? 'hs.sets' : 'hs.min', { n }));
  return (
    <Sheet open={open} onClose={onClose} title={t('hs.cz')}>
      <div class="sf-hs__list sf-sheetform">
        <h3 class="sf-hs__day">{t('hs.cz.open')}</h3>
        <Segmented label={t('hs.cz.open')} value={view.open} options={(['calendar', 'list'] as const).map((v) => ({ value: v, label: t(`hs.cz.open.${v}` as StringKey) }))} onChange={(v) => onChange({ ...view, open: v })} />
        <Toggle label={t('hs.cz.shade')} checked={grade} onChange={(v) => onChange({ ...view, grade: v })} />
        {grade && (
          <>
            <h3 class="sf-hs__day">{t('hs.cz.by')}</h3>
            <Segmented label={t('hs.cz.by')} value={by} options={(['volume', 'sets', 'duration'] as const).map((v) => ({ value: v, label: t(`hs.cz.by.${v}` as StringKey) }))} onChange={(v) => onChange({ ...auto, by: v })} />
            <h3 class="sf-hs__day">{t('hs.cz.limits')}</h3>
            <Segmented label={t('hs.cz.limits')} value={limits ? 'own' : 'auto'} options={[{ value: 'auto', label: t('hs.cz.auto') }, { value: 'own', label: t('hs.cz.own') }]} onChange={(v) => onChange(v === 'own' ? { ...auto, limits: START[by] } : auto)} />
            {limits?.map((value, i) => {
              const label = t('hs.cz.from', { level: gradeName((i + 2) as 2 | 3 | 4) });
              const lo = i === 0 ? 0 : limits[i - 1]! + STEP[by];
              const hi = i === 2 ? MAX[by] : limits[i + 1]! - STEP[by];
              return (
                <div key={i} class="sf-hs__limit">
                  <span>{label}</span>
                  <Stepper label={label} value={value} min={lo} max={hi} step={STEP[by]} format={format} onChange={(n) => onChange({ ...view, limits: limits.map((x, j) => (j === i ? n : x)) as [number, number, number] })} />
                </div>
              );
            })}
          </>
        )}
        <Button variant="secondary" onPress={() => onChange(DEFAULT_HISTORY_VIEW)}>{t('hs.cz.reset')}</Button>
      </div>
    </Sheet>
  );
}
