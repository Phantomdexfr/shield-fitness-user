// "Today's session" (mockup S1), "Edit one exercise" (S2) and the trimmer Customise sheet (S3), Phase 167.
import { useState } from 'preact/hooks';
import { t, type StringKey } from '../../i18n';
import { Button, Chip, Segmented, Sheet, Stepper, Toggle } from '../../ui/components';
import { loadFit, writeFitMinutes, writeTrimPrefs, type FitData } from '../../data/repos/fit';
import { writeTrimMarks } from '../../data/repos/phase';
import { commitDraft, draftDay } from '../../data/repos/sessions';
import { refId, type Session } from '../../shared/session';
import { DEFAULT_TRIM_PREFS, fitSession, withSets, type TrimMarks, type TrimPrefs } from '../../shared/trim';

const CHIPS = [30, 45, 60] as const;
const OTHER_MIN = 10;
const OTHER_MAX = 240;
const mins = (sec: number) => Math.ceil(sec / 60);

export function FitSheet({ fit, onClose, onStarted }: { fit: FitData; onClose: () => void; onStarted: (s: Session) => void }) {
  const [data, setData] = useState(fit);
  const [minutes, setMinutes] = useState<number | null>(fit.minutes);
  const [other, setOther] = useState(fit.minutes !== null && !(CHIPS as readonly number[]).includes(fit.minutes));
  const [own, setOwn] = useState<Record<number, number>>({});
  const [edit, setEdit] = useState<number | null>(null);
  const [customise, setCustomise] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);

  const { source, names, advanced } = data;
  const view = fitSession(source, minutes, own);
  const fail = () => setErr(true);
  const errLine = err && <p class="sf-rt__err" role="alert">{t('sc.err.save')}</p>;

  const pick = (m: number | null, isOther = false) => {
    setMinutes(m);
    setOther(isOther);
    setOwn({});
  };

  const start = async (untrimmed: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const session = withSets(source.session, view.rows.map((r) => (untrimmed ? r.planned : r.sets)));
      const started = await commitDraft(data.draft, session);
      if (!untrimmed) await writeFitMinutes(minutes).catch(() => undefined);
      onStarted(started);
    } catch {
      setBusy(false);
      fail();
    }
  };

  /** A mark changes what a Deload or Cut takes too, so the day is drafted again. */
  const setMark = async (key: string, v: string) => {
    const marks: TrimMarks = { ...source.ctx.marks };
    if (v === 'never' || v === 'first') marks[key] = v;
    else delete marks[key];
    try {
      await writeTrimMarks(marks);
      const { routineId, dayId } = data.draft.raw;
      const draft = routineId && dayId ? await draftDay(routineId, dayId) : undefined;
      if (draft) setData(await loadFit(draft));
    } catch {
      fail();
    }
  };

  const setPrefs = (prefs: TrimPrefs) => {
    setData({ ...data, source: { ...source, ctx: { ...source.ctx, prefs } } });
    void writeTrimPrefs(prefs).catch(fail);
  };

  const row = edit === null ? undefined : view.rows[edit];
  if (row && edit !== null) {
    const key = refId(row.ref);
    const name = names.get(key) ?? key;
    return (
      <Sheet open onClose={() => setEdit(null)} title={name} footer={<Button onPress={() => setEdit(null)}>{t('fit.done')}</Button>}>
        <div class="sf-hs__list sf-sheetform">
          <div class="sf-hs__limit">
            <span>{t('fit.sets.today')}</span>
            <Stepper label={t('fit.sets.today')} value={row.sets} min={1} max={row.planned} onChange={(n) => setOwn({ ...own, [edit]: n })} />
          </div>
          <h3 class="sf-hs__day">{t('fit.always')}</h3>
          <Segmented label={t('fit.always')} value={source.ctx.marks[key] ?? 'normal'} options={(['normal', 'never', 'first'] as const).map((v) => ({ value: v as string, label: t(`ph.marks.${v}`) }))} onChange={(v) => void setMark(key, v)} />
          {errLine}
        </div>
      </Sheet>
    );
  }

  if (customise) {
    const { prefs } = source.ctx;
    const count = (label: string, value: number, onChange: (n: number) => void) => (
      <div class="sf-hs__limit">
        <span>{label}</span>
        <Stepper label={label} value={value} min={1} max={40} onChange={onChange} />
      </div>
    );
    return (
      <Sheet open onClose={() => setCustomise(false)} title={t('fit.cz')}>
        <div class="sf-hs__list sf-sheetform">
          <h3 class="sf-hs__day">{t('fit.cz.signals')}</h3>
          {(Object.keys(DEFAULT_TRIM_PREFS.signals) as (keyof TrimPrefs['signals'])[]).map((k) => (
            <Toggle key={k} label={t(`fit.signal.${k}` as StringKey)} checked={prefs.signals[k]} onChange={(v) => setPrefs({ ...prefs, signals: { ...prefs.signals, [k]: v } })} />
          ))}
          {advanced && <h3 class="sf-hs__day">{t('fit.cz.sets')}</h3>}
          {advanced && count(t('fit.enough'), prefs.enough, (n) => setPrefs({ ...prefs, enough: n, few: Math.min(prefs.few, n) }))}
          {advanced && count(t('fit.few'), prefs.few, (n) => setPrefs({ ...prefs, few: n, enough: Math.max(prefs.enough, n) }))}
          <Button variant="secondary" onPress={() => setPrefs(DEFAULT_TRIM_PREFS)}>{t('hs.cz.reset')}</Button>
          {errLine}
        </div>
      </Sheet>
    );
  }

  const why = (w: string, key: string) =>
    w === 'enough_volume' ? t('fit.why.enough_volume', { n: source.ctx.signals.get(key)?.weekSets ?? 0 })
      : w === 'phase' ? (source.session.phase ? t(`fit.why.${source.session.phase.kind}`) : t('fit.why.ramp'))
        : t(`fit.why.${w}` as StringKey);
  const shortest = mins(view.shortestSec);

  return (
    <Sheet open onClose={onClose} title={t('fit.title')} footer={<Button disabled={busy} onPress={() => void start(false)}>{t('sc.date.start')}</Button>}>
      <div class="sf-hs__list sf-sheetform">
        <div class="sf-picks sf-picks--3" role="group" aria-label={t('fit.time')}>
          {CHIPS.map((m) => <Chip key={m} selected={!other && minutes === m} onPress={() => pick(m)}>{t('fit.min', { n: m })}</Chip>)}
          <Chip selected={!other && minutes === null} onPress={() => pick(null)}>{t('fit.all')}</Chip>
          <Chip selected={other} onPress={() => pick(minutes ?? mins(view.totalSec), true)}>{t('fit.other')}</Chip>
        </div>
        {other && minutes !== null && (
          <div class="sf-hs__limit">
            <span>{t('fit.time')}</span>
            <Stepper label={t('fit.time')} value={minutes} min={OTHER_MIN} max={OTHER_MAX} step={5} format={(n) => t('fit.min', { n })} onChange={(n) => pick(n, true)} />
          </div>
        )}
        {view.fits || minutes === null ? (
          <p class="sf-rt__name" role="status">{t('fit.total', { min: mins(view.totalSec), sets: view.todaySets, all: view.plannedSets })}</p>
        ) : shortest > minutes ? (
          <>
            <p class="sf-rt__err" role="alert">{t('fit.impossible', { n: minutes, min: shortest })}</p>
            <Button variant="secondary" onPress={() => pick(shortest, !(CHIPS as readonly number[]).includes(shortest))}>{t('fit.use', { n: shortest })}</Button>
          </>
        ) : (
          <p class="sf-rt__err" role="status">{t('fit.over', { min: mins(view.totalSec), n: minutes })}</p>
        )}
        {view.rows.map((r, i) => {
          const key = refId(r.ref);
          return (
            <button key={`${i}:${key}`} type="button" class="sf-hs__item sf-fit__row" disabled={r.fixed} onClick={() => setEdit(i)}>
              <span class="sf-hs__item-title">{names.get(key) ?? key}</span>
              <span class={r.cardioMin || r.fixed ? 'sf-rt__meta sf-fit__wide' : 'sf-rt__meta sf-fit__count'}>{r.cardioMin ? t(source.cardioOnTop ? 'cd.line.ontop' : 'cd.line.finisher', { n: r.cardioMin }) : r.fixed ? t('fit.fixed', { n: r.sets }) : t('fit.row', { from: r.planned, to: r.sets })}</span>
              {r.why && <span class="sf-rt__meta sf-fit__wide">{why(r.why, key)}</span>}
            </button>
          );
        })}
        <div class="sf-qgrid">
          <Button variant="secondary" onPress={() => { setMinutes(null); setOther(false); setOwn(Object.fromEntries(view.rows.map((r, i) => [i, r.planned]))); }}>{t('fit.undo')}</Button>
          <Button variant="secondary" disabled={busy} onPress={() => void start(true)}>{t('fit.untrimmed')}</Button>
        </div>
        <Button variant="secondary" onPress={() => setCustomise(true)}>{t('hs.cz')}</Button>
        {errLine}
      </div>
    </Sheet>
  );
}
