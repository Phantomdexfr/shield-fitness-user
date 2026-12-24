// "Deload or Cut" (mockup P1) and its Customise sheet (P3), Phase 164. Phase 165 added the
// "Exercises you marked" list; the trimming itself happens when a session starts (data/repos/phase.ts).
import { useEffect, useState } from 'preact/hooks';
import { t, type StringKey } from '../../i18n';
import { Button, DatePicker, Segmented, Sheet, Stepper, Toggle } from '../../ui/components';
import { istDayKey, type DayKey } from '../../shared/dates';
import { DEFAULT_LOAD_PCT, DEFAULT_PHASE_PREFS, DEFAULT_SETS_PCT, DEFAULT_SETTINGS, MIN_SETS_MAX, phaseOn, startPhase, stopPhase, type PhaseKind, type PhasePrefs, type ScheduleSettings } from '../../shared/schedule';
import { loadPhase, readPhasePrefs, readTrimMarks, savePhase, writePhasePrefs, writeTrimMarks, type PhaseData } from '../../data/repos/phase';
import { loadHistoryNames } from '../../data/repos/history';
import { refId } from '../../shared/session';
import type { TrimMarks } from '../../shared/trim';
import { readSettings, writeSettings } from '../../data/repos/schedule';
import { getLoggerPrefs } from '../../data/repos/logger';
import type { Routine } from '../../shared/routine';
import { dayLabel } from '../history/dayText';
import { phaseName } from './PhaseTag';

interface Loaded { data: PhaseData; prefs: PhasePrefs; settings: ScheduleSettings; advanced: boolean }

export function PhaseSheet({ open, routine, onClose, onChanged }: { open: boolean; routine: Routine; onClose: () => void; onChanged: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [pick, setPick] = useState<PhaseKind | null>(null);
  const [end, setEnd] = useState<DayKey | undefined>();
  const [customise, setCustomise] = useState(false);
  const [tab, setTab] = useState<PhaseKind>('deload');
  const [err, setErr] = useState(false);
  // Phase 165: the marked-exercises list (null = closed), opened from Customise.
  const [list, setList] = useState<{ names: ReadonlyMap<string, string>; marks: TrimMarks } | null>(null);

  useEffect(() => {
    if (!open) return;
    setPick(null);
    setEnd(undefined);
    setCustomise(false);
    setList(null);
    setLoaded(null);
    void Promise.all([loadPhase(routine), readPhasePrefs(), readSettings(), getLoggerPrefs()]).then(
      ([data, prefs, settings, logger]) => setLoaded({ data, prefs, settings, advanced: logger.mode === 'advanced' }),
      () => setErr(true),
    );
  }, [open]);

  if (!open || !loaded) return null;
  const { data, prefs, settings, advanced } = loaded;
  const today = istDayKey(Date.now());
  const now = phaseOn(data, data, today, settings.weekStart);
  const kind = pick ?? now?.kind ?? 'deload';
  const stopping = now?.kind === kind;
  const run = now && data.phase?.id === now.runId ? data.phase : undefined;

  const apply = async () => {
    const next = stopping ? stopPhase(data, today, settings.weekStart) : startPhase(data, kind, today, prefs, end);
    try {
      await savePhase(routine.id, next);
      onChanged();
      onClose();
    } catch {
      setErr(true);
    }
  };

  const setPrefs = (p: PhasePrefs) => {
    setLoaded({ ...loaded, prefs: p });
    void writePhasePrefs(p).catch(() => setErr(true));
  };
  const setSettings = (s: ScheduleSettings) => {
    setLoaded({ ...loaded, settings: s });
    void writeSettings(s).catch(() => setErr(true));
  };
  const reset = () => {
    setLoaded({ ...loaded, prefs: DEFAULT_PHASE_PREFS, settings: { ...settings, setsPct: DEFAULT_SETS_PCT, loadPct: DEFAULT_LOAD_PCT } });
    void Promise.all([writePhasePrefs(DEFAULT_PHASE_PREFS), writeSettings({ ...settings, setsPct: DEFAULT_SETTINGS.setsPct, loadPct: DEFAULT_SETTINGS.loadPct })]).catch(() => setErr(true));
  };

  const num = (label: string, value: number, min: number, max: number, step: number, format: (n: number) => string, onChange: (n: number) => void) => (
    <div class="sf-hs__limit">
      <span>{label}</span>
      <Stepper label={label} value={value} min={min} max={max} step={step} format={format} onChange={onChange} />
    </div>
  );
  const pct = (n: number) => t('ph.pct', { n });

  const openList = () =>
    void Promise.all([loadHistoryNames(), readTrimMarks()]).then(
      ([n, marks]) => setList({ names: n.exercises, marks }),
      () => setErr(true),
    );

  if (list) {
    const keys = [...new Set(routine.days.flatMap((d) => d.items.map((i) => refId(i.ref))))];
    const setMark = (key: string, v: string) => {
      const marks: TrimMarks = { ...list.marks };
      if (v === 'never' || v === 'first') marks[key] = v;
      else delete marks[key];
      setList({ ...list, marks });
      void writeTrimMarks(marks).catch(() => setErr(true));
    };
    return (
      <Sheet open onClose={() => setList(null)} title={t('ph.marks')}>
        <div class="sf-hs__list sf-sheetform">
          {keys.length === 0 && <p class="sf-rt__meta">{t('ph.marks.none')}</p>}
          {keys.map((key) => {
            const name = list.names.get(key) ?? key;
            return (
              <div key={key} class="sf-hs__list">
                <span class="sf-hs__item-title">{name}</span>
                <Segmented label={name} value={list.marks[key] ?? 'normal'} options={(['normal', 'never', 'first'] as const).map((v) => ({ value: v as string, label: t(`ph.marks.${v}`) }))} onChange={(v) => setMark(key, v)} />
              </div>
            );
          })}
          {err && <p class="sf-rt__err" role="alert">{t('sc.err.save')}</p>}
        </div>
      </Sheet>
    );
  }

  if (customise) {
    return (
      <Sheet open onClose={() => setCustomise(false)} title={t('ph.cz')}>
        <div class="sf-hs__list sf-sheetform">
          <Segmented label={t('ph.cz')} value={tab} options={(['deload', 'cut'] as const).map((v) => ({ value: v as PhaseKind, label: t(`ph.${v}`) }))} onChange={setTab} />
          {tab === 'deload' ? (
            <>
              {num(t('ph.cz.deload.sets'), settings.setsPct, 40, 100, 5, pct, (n) => setSettings({ ...settings, setsPct: n }))}
              {num(t('ph.cz.deload.load'), settings.loadPct, 70, 100, 5, pct, (n) => setSettings({ ...settings, loadPct: n }))}
              {num(t('ph.cz.length'), prefs.deloadWeeks, 1, 3, 1, (n) => t('ph.weeks', { n }), (n) => setPrefs({ ...prefs, deloadWeeks: n as PhasePrefs['deloadWeeks'] }))}
            </>
          ) : (
            <>
              {num(t('ph.cz.cut.sets'), prefs.cutSetsPct, 40, 100, 5, pct, (n) => setPrefs({ ...prefs, cutSetsPct: n }))}
              {num(t('ph.cz.cut.load'), prefs.cutLoadPct, 70, 100, 5, pct, (n) => setPrefs({ ...prefs, cutLoadPct: n }))}
              <Toggle label={t('ph.cz.cardio')} checked={prefs.cutCardio} onChange={(v) => setPrefs({ ...prefs, cutCardio: v })} />
              {advanced && (
                <>
                  <span class="sf-sheetform__label">{t('ph.cz.ramp')}</span>
                  <Segmented label={t('ph.cz.ramp')} value={String(prefs.cutRampWeeks)} options={(['0', '1', '2'] as const).map((v) => ({ value: v as string, label: t(`ph.cz.ramp.${v}` as StringKey) }))} onChange={(v) => setPrefs({ ...prefs, cutRampWeeks: Number(v) as PhasePrefs['cutRampWeeks'] })} />
                </>
              )}
            </>
          )}
          <h3 class="sf-hs__day">{t('ph.cz.both')}</h3>
          {advanced && num(t('ph.cz.min'), prefs.minSets, 1, MIN_SETS_MAX, 1, String, (n) => setPrefs({ ...prefs, minSets: n }))}
          <Toggle label={t('ph.cz.main')} checked={prefs.keepMain} onChange={(v) => setPrefs({ ...prefs, keepMain: v })} />
          <Button variant="secondary" onPress={openList}>{t('ph.marks')}</Button>
          <Button variant="secondary" onPress={reset}>{t('hs.cz.reset')}</Button>
          {err && <p class="sf-rt__err" role="alert">{t('sc.err.save')}</p>}
        </div>
      </Sheet>
    );
  }

  const weight = (n: number) => (n === 100 ? t('ph.weight.same') : t('ph.weight', { n }));
  const about: Record<PhaseKind, string> = {
    deload: t('ph.about.deload', { length: t('ph.weeks', { n: prefs.deloadWeeks }), sets: settings.setsPct, weight: weight(settings.loadPct) }),
    cut: t(prefs.cutCardio ? 'ph.about.cut.cardio' : 'ph.about.cut', { sets: prefs.cutSetsPct, weight: weight(prefs.cutLoadPct) }),
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={t('ph.title')}
      footer={<Button onPress={() => void apply()}>{t(stopping ? 'ph.stop.kind' : 'ph.start', { kind: t(`ph.${kind}`) })}</Button>}
    >
      <div class="sf-hs__list sf-sheetform">
        <p class="sf-rt__meta">{t('ph.routine', { name: routine.name })}</p>
        {now && <p class="sf-rt__name">{run ? t('ph.since', { name: phaseName(now.kind, now.week), day: dayLabel(run.startDay) }) : t('ph.marked')}</p>}
        <div class="sf-hs__list" role="radiogroup" aria-label={t('ph.title')}>
          {(['deload', 'cut'] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} class={`sf-hs__item sf-ph__pick${kind === k ? ' sf-ph__pick--on' : ''}`} onClick={() => setPick(k)}>
              <span class="sf-hs__item-title">{t(`ph.${k}`)}</span>
              <span class="sf-rt__meta">{about[k]}</span>
            </button>
          ))}
        </div>
        {now && !stopping && <p class="sf-rt__meta" role="status">{t('ph.replaces', { kind: t(`ph.${now.kind}`) })}</p>}
        {kind === 'cut' && !stopping && <DatePicker label={t('ph.end')} value={end ?? ''} min={today} clearable onChange={(v) => setEnd(v || undefined)} />}
        <Button variant="secondary" onPress={() => { setTab(kind); setCustomise(true); }}>{t('hs.cz')}</Button>
        {err && <p class="sf-rt__err" role="alert">{t('sc.err.save')}</p>}
      </div>
    </Sheet>
  );
}
