// Daily cardio (Phase 168): the Customise sheet (mockup C1), its row in Settings > Training schedule and the rest-day card on
// Today (C3). Simple mode shows the short sheet; Advanced adds extra days, the time budget and the weekly ramp.
import { useEffect, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { Button, Card, Chip, Row, RowGroup, Segmented, Sheet, Stepper, Toggle } from '../../ui/components';
import { SearchBox } from '../../ui/search/SearchBox';
import { cardioChoices, readCardioPlan, restCardio, writeCardioPlan, type CardioChoice } from '../../data/repos/cardio';
import { getLoggerPrefs } from '../../data/repos/logger';
import { CARDIO_MAX, CARDIO_MIN, DEFAULT_CARDIO_PLAN, STEP_MAX, type CardioPlan } from '../../shared/cardioPlan';
import { istDayKey } from '../../shared/dates';
import { refId } from '../../shared/session';

const PRESETS = [10, 20, 30] as const;
const WEEK = [0, 1, 2, 3, 4, 5, 6] as const;
const isPreset = (n: number) => (PRESETS as readonly number[]).includes(n);

function Days({ label, value, onChange }: { label: string; value: number[]; onChange: (v: number[]) => void }) {
  return (
    <>
      <span class="sf-sheetform__label">{label}</span>
      <div class="sf-picks" role="group" aria-label={label}>
        {WEEK.map((d) => (
          <Chip key={d} selected={value.includes(d)} onPress={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort())}>{t(`rb.wd.${d}` as StringKey)}</Chip>
        ))}
      </div>
    </>
  );
}

export function CardioSheet({ onClose }: { onClose: () => void }) {
  const [plan, setPlan] = useState<CardioPlan | null>(null);
  const [choices, setChoices] = useState<CardioChoice[]>([]);
  const [advanced, setAdvanced] = useState(false);
  const [other, setOther] = useState(false);
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState('');
  const [err, setErr] = useState(false);

  useEffect(() => {
    void readCardioPlan().then((p) => {
      setPlan(p);
      setOther(!isPreset(p.minutes));
    });
    void cardioChoices().then(setChoices, () => undefined);
    void getLoggerPrefs().then((p) => setAdvanced(p.mode === 'advanced'), () => undefined);
  }, []);

  if (!plan) return null;
  const save = (next: CardioPlan) => {
    setPlan(next);
    setErr(false);
    void writeCardioPlan(next).catch(() => setErr(true));
  };
  const patch = (p: Partial<CardioPlan>) => save({ ...plan, ...p });
  /** The cap never sits under the minutes, so a ramp cannot shorten the cardio. */
  const setMinutes = (minutes: number) => patch({ minutes, ramp: { ...plan.ramp, capMin: Math.max(plan.ramp.capMin, minutes) } });
  const name = choices.find((c) => refId(c.ref) === refId(plan.ref))?.name ?? (plan.ref.kind === 'lib' ? plan.ref.slug : '');
  const errLine = err && <p class="sf-rt__err" role="alert">{t('sc.err.save')}</p>;

  if (picking) {
    const found = choices.filter((c) => c.name.toLowerCase().includes(q.trim().toLowerCase()));
    return (
      <Sheet open onClose={() => setPicking(false)} title={t('cd.activity')}>
        <div class="sf-hs__list sf-sheetform">
          <SearchBox value={q} placeholder={t('cd.search')} onInput={setQ} />
          {found.length === 0 && <p class="sf-rt__meta">{t('cd.none')}</p>}
          {found.map((c) => (
            <button key={refId(c.ref)} type="button" class="sf-hs__item sf-cd__pick" aria-pressed={refId(c.ref) === refId(plan.ref)} onClick={() => { patch({ ref: c.ref }); setPicking(false); setQ(''); }}>
              <span class="sf-hs__item-title">{c.name}</span>
            </button>
          ))}
        </div>
      </Sheet>
    );
  }

  const stepper = (label: string, value: number, min: number, max: number, step: number, onChange: (n: number) => void) => (
    <div class="sf-hs__limit">
      <span>{label}</span>
      <Stepper label={label} value={value} min={min} max={max} step={step} format={(n) => t('fit.min', { n })} onChange={onChange} />
    </div>
  );

  return (
    <Sheet open onClose={onClose} title={t('cd.title')}>
      <div class="sf-hs__list sf-sheetform">
        <Toggle label={t('cd.on')} hint={t('cd.on.hint')} checked={plan.on} onChange={(on) => patch({ on })} />
        <h3 class="sf-hs__day">{t('cd.minutes')}</h3>
        <div class="sf-picks" role="group" aria-label={t('cd.minutes')}>
          {PRESETS.map((m) => <Chip key={m} selected={!other && plan.minutes === m} onPress={() => { setOther(false); setMinutes(m); }}>{t('fit.min', { n: m })}</Chip>)}
          <Chip selected={other} onPress={() => setOther(true)}>{t('fit.other')}</Chip>
        </div>
        {other && stepper(t('cd.minutes'), plan.minutes, CARDIO_MIN, CARDIO_MAX, 5, setMinutes)}
        <RowGroup>
          <Row label={t('cd.activity')} value={name} onPress={() => setPicking(true)} />
        </RowGroup>
        <h3 class="sf-hs__day">{t('cd.when')}</h3>
        <Toggle label={t('cd.finisher')} checked={plan.finisher} onChange={(finisher) => patch({ finisher })} />
        <Toggle label={t('cd.restDays')} checked={plan.restDays} onChange={(restDays) => patch({ restDays })} />
        <Days label={t('cd.days')} value={plan.weekdays} onChange={(weekdays) => patch({ weekdays })} />
        <p class="sf-rt__meta">{t('cd.days.hint')}</p>
        {advanced && (
          <>
            <h3 class="sf-hs__day">{t('cd.more')}</h3>
            <Days label={t('cd.extra')} value={plan.extraDays} onChange={(extraDays) => patch({ extraDays })} />
            <span class="sf-sheetform__label">{t('cd.budget')}</span>
            <Segmented label={t('cd.budget')} value={plan.inBudget ? 'in' : 'top'} options={[{ value: 'in', label: t('cd.budget.in') }, { value: 'top', label: t('cd.budget.top') }]} onChange={(v) => patch({ inBudget: v === 'in' })} />
            <Toggle
              label={t('cd.ramp')}
              checked={plan.ramp.on}
              onChange={(on) => patch({ ramp: { ...plan.ramp, on, ...(on ? { fromDay: istDayKey(Date.now()) } : {}) } })}
            />
            {plan.ramp.on && stepper(t('cd.ramp.step'), plan.ramp.stepMin, 1, STEP_MAX, 1, (stepMin) => patch({ ramp: { ...plan.ramp, stepMin } }))}
            {plan.ramp.on && stepper(t('cd.ramp.cap'), plan.ramp.capMin, plan.minutes, CARDIO_MAX, 5, (capMin) => patch({ ramp: { ...plan.ramp, capMin } }))}
          </>
        )}
        <Button variant="secondary" onPress={() => { setOther(false); save(DEFAULT_CARDIO_PLAN); }}>{t('hs.cz.reset')}</Button>
        {errLine}
      </div>
    </Sheet>
  );
}

/** Settings > Training schedule: one row that opens the sheet. */
export function CardioRow() {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState<CardioPlan | null>(null);
  useEffect(() => {
    if (!open) void readCardioPlan().then(setPlan);
  }, [open]);
  return (
    <>
      <RowGroup>
        <Row label={t('cd.title')} value={plan?.on ? t('fit.min', { n: plan.minutes }) : t('cd.off')} onPress={() => setOpen(true)} />
      </RowGroup>
      {open && <CardioSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** Today, a day with no workout: cardio is offered, never forced. Draws nothing when the plan offers none. */
export function RestCardio({ isTrainingDay }: { isTrainingDay: boolean }) {
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [offer, setOffer] = useState<Awaited<ReturnType<typeof restCardio>>>(null);
  useEffect(() => {
    let live = true;
    if (!open) void restCardio(isTrainingDay).then((c) => live && setOffer(c), () => live && setOffer(null));
    return () => {
      live = false;
    };
  }, [isTrainingDay, open]);
  return (
    <>
      {offer && (
        <Card class="sf-sc__today" data-hook="rest-cardio">
          <span class="sf-sec__label">{t('cd.title')}</span>
          <p class="sf-rt__name">{t('cd.offer', { n: offer.minutes })}</p>
          <p class="sf-rt__meta">{offer.name}</p>
          <div class="sf-qgrid">
            <Button variant="secondary" onPress={() => navigate('/session/new?cardio=1')}>{t('cd.start')}</Button>
            <Button variant="secondary" onPress={() => setOpen(true)}>{t('cd.change')}</Button>
          </div>
        </Card>
      )}
      {open && <CardioSheet onClose={() => setOpen(false)} />}
    </>
  );
}
