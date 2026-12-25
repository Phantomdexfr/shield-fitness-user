// "Compare with: Week": a row that shows the chosen week and a calendar sheet to pick it. Only weeks in `weeks` can be tapped.
import { useState } from 'preact/hooks';
import { t, type StringKey } from '../../i18n';
import { Button, Row, Sheet } from '../../ui/components';
import { monthGrid, monthOfDay, shiftMonth } from '../../shared/history';
import { istDayKey, type DayKey } from '../../shared/dates';
import type { WeekStart } from '../../shared/schedule';
import { dayLabel, monthLabel, weekLabel } from '../history/dayText';

interface Week {
  from: DayKey;
  to: DayKey;
}

interface Props {
  weeks: Week[];
  value: DayKey | undefined;
  weekStart: WeekStart;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onPick: (from: DayKey) => void;
}

export function WeekPick({ weeks, value, weekStart, open, onOpen, onClose, onPick }: Props) {
  const chosen = value ? weeks.find((w) => w.from <= value && value <= w.to) : undefined;
  return (
    <>
      <Row label={t('tk.week')} value={chosen ? weekLabel(chosen.from, chosen.to) : t('tk.week.pick')} onPress={onOpen} />
      <Sheet open={open} onClose={onClose} title={t('tk.week')}>
        <Calendar weeks={weeks} chosen={chosen} weekStart={weekStart} onPick={onPick} />
      </Sheet>
    </>
  );
}

/** Mounted only while the sheet is open, so it always starts on the chosen (or newest) week's month. */
function Calendar({ weeks, chosen, weekStart, onPick }: { weeks: Week[]; chosen: Week | undefined; weekStart: WeekStart; onPick: (from: DayKey) => void }) {
  const [month, setMonth] = useState(() => monthOfDay((chosen ?? weeks[weeks.length - 1])?.from ?? istDayKey(Date.now())));
  const weekdays = weekStart === 'sun' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  return (
    <div class="sf-hs__list">
      {weeks.length === 0 && <p class="sf-rt__meta">{t('tk.week.none')}</p>}
      <div class="sf-hs__month">
        <Button variant="secondary" aria-label={t('hs.prev')} onPress={() => setMonth(shiftMonth(month, -1))}>{'<'}</Button>
        <p class="sf-hs__month-name">{monthLabel(month)}</p>
        <Button variant="secondary" aria-label={t('hs.next')} onPress={() => setMonth(shiftMonth(month, 1))}>{'>'}</Button>
      </div>
      <div class="sf-hs__grid" role="grid">
        {weekdays.map((i) => <span key={i} class="sf-hs__wd" role="columnheader">{t(`hs.wd.${i}` as StringKey)}</span>)}
        {monthGrid(month, new Map(), weekStart).flat().map((c, i) => {
          if (c.day === null) return <span key={`b${i}`} class="sf-hs__cell sf-hs__cell--blank" aria-hidden="true" />;
          const day = c.day;
          const week = weeks.find((w) => w.from <= day && day <= w.to);
          const on = week !== undefined && week.from === chosen?.from;
          return (
            <button key={day} type="button" class={`sf-hs__cell${week ? ` sf-hs__cell--g${on ? 3 : 'trained'}` : ''}`} aria-label={week ? t('tk.week.cell', { day: dayLabel(day), week: weekLabel(week.from, week.to) }) : dayLabel(day)} aria-pressed={on} disabled={!week} onClick={() => { if (week) onPick(week.from); }}>
              <span>{c.n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
