import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { t, type StringKey } from '../../i18n';
import { useFeature } from '../../app/flags';
import { Badge, Button, Chip, Pressable, Row, SetCheck, Sheet, Stepper, WheelPicker, createSwipe, logged, motionAllowed, showToast, tick } from '../../ui/components';
import { useUx } from '../../ui/useUx';
import { loggerWheel } from '../../shared/wheel';
import type { LoggerInfo, ItemHistory } from '../../data/repos/logger';
import { bestE1rm } from '../../shared/engine/sessionStats';
import { e1rm } from '../../shared/engine/oneRm';
import {
  EMPTY_CARDIO, MAX_KG, MAX_REPS, RPE_MAX, RPE_MIN, RPE_STEP, TAGS, addRamp, addSet, cardioFromDraft, deleteSet, duplicateSet, editSet, initialDraft, lastTime, restoreSet, setFromDraft, SWIPE_FOLLOW_MAX, SWIPE_PX, weightStep,
  type CardioDraft, type Draft, type LoggerPrefs, type SetTag,
} from '../../shared/logger';
import { assistedWarmups, effectiveKg, liftedSetsOf } from '../../shared/loadModel';
import { actualRest, adjustRest, clockText, defaultRest, remainingRest, restSeconds, startRest, warmupSets, type RestTimer } from '../../shared/pocket';
import type { LastTime } from '../../shared/logger';
import type { Session, SessionItem, SetLog } from '../../shared/session';
import { setRest, useTimers } from '../../app/timers';
import { PinnedBar } from './PinnedBar';
import { LINE_STEPS } from '../../shared/fitText';
import { useFitText } from '../../ui/useFitText';
import { PlateSheet } from './PlateSheet';
import { HoldTimerBlock } from './HoldTimer';
import { clockSeconds, timedFromDraft } from '../../shared/timed';

type Undo = { text: string; restore: (cur: Session) => Session };

interface Props {
  sess: Session;
  /** Index of the item in the sorted list (the index every session reducer takes). */
  idx: number;
  item: SessionItem;
  info: LoggerInfo;
  hist: ItemHistory | undefined;
  prefs: LoggerPrefs;
  onPrefs: (p: LoggerPrefs) => void;
  commit: (next: Session, u?: Undo) => void;
  /** Exercise name, shown on the timer bar. */
  name?: string;
  /** Phase 123-a (focus view, Premium): the machine photo thumb, shown in the same row as the muscles and Last time. Also switches on the compact rows and 3-row wheels. */
  lead?: ComponentChildren;
  /** Phase 123-a: the muscles line shown beside the photo. */
  muscles?: string;
  /** Phase 123-b (focus view): the left side of the pinned bottom bar. When given, the Log button moves into that bar too. */
  bar?: ComponentChildren;
}

/** Put a swiped row back (the CSS springs it). */
const rowReset = (el: HTMLElement): void => {
  el.style.removeProperty('--sw-x');
  delete el.dataset.swipe;
  delete el.dataset.ready;
};

/** 1 at the start of a rest, 0 when it is over (feeds the thin bar on the docked timer). */
const restProgress = (timer: RestTimer, now: number): number => {
  return Math.max(0, Math.min(1, remainingRest(timer, now) / Math.max(1, timer.seconds)));
};

const kg = (n: number | null | undefined): string => `${n ?? 0} kg`;

/** One set row as text: "60 kg x 10", "12 reps" (bodyweight) or the cardio parts. */
/** Phase 142: one wheel label in ONE fixed one-line slot. It shrinks (15 -> 14 px) to fit; if it still does not fit, the shorter label is shown. Never wraps, never cut. */
function WheelLabel({ text, short }: { text: string; short?: string }) {
  const fit = useFitText<HTMLSpanElement>({ parts: [text], lines: 1, steps: LINE_STEPS });
  const shown = !fit.fits && short ? short : fit.text || text;
  return <span ref={fit.ref} class="sf-rt__meta sf-lg__wlabel" style={{ fontSize: `${fit.px}px` }}>{shown}</span>;
}

export function setLine(s: SetLog, assisted = false): string {
  if (s.seconds !== undefined && s.reps == null && !s.distanceM && !s.incline && !s.calories && s.seconds < 600) {
    const time = s.seconds < 60 ? t('lg.c.clock', { n: clockSeconds(s.seconds) }) : t('lg.c.clockm', { n: clockSeconds(s.seconds) });
    return s.weightKg ? `${kg(s.weightKg)} · ${time}` : time;
  }
  if (s.seconds !== undefined && s.reps == null) {
    const parts = [t('lg.c.min', { n: Math.round((s.seconds / 60) * 10) / 10 })];
    if (s.distanceM) parts.push(t('lg.c.km', { n: Math.round(s.distanceM / 10) / 100 }));
    if (s.incline) parts.push(t('lg.c.inc', { n: s.incline }));
    if (s.calories) parts.push(t('lg.c.kcal', { n: s.calories }));
    return parts.join(' · ');
  }
  if (assisted) return s.weightKg ? t('lg.set.line.as', { weight: kg(s.weightKg), reps: s.reps ?? 0 }) : t('lg.set.as0', { reps: s.reps ?? 0 });
  return s.weightKg ? t('lg.set.line', { weight: kg(s.weightKg), reps: s.reps ?? 0 }) : t('lg.set.bw', { reps: s.reps ?? 0 });
}

/** The set rows, entry steppers and pocket tools for one open item of a session. */
export function SetLogger({ sess, idx, item, info, hist, prefs, onPrefs, commit, name, lead, muscles, bar }: Props) {
  const focusMode = lead !== undefined;
  const rampOn = useFeature('warmup_ramp');
  const plateOn = useFeature('plate_calculator');
  const smartOn = useFeature('smart_rest_timer');
  const adv = prefs.mode === 'advanced';
  // Phase 107-a: weight and reps are wheels in Premium (ux.wheels); Classic and "Steppers" keep the plus / minus pair. Same draft, same saved values.
  const wheels = useUx('wheels') === 'premium';
  // Phase 107-b: under ux.layout Premium a set row follows the finger and shows what the release will do; Classic keeps the bare swipe.
  const follow = useUx('layout') === 'premium';
  const step = weightStep(info.stepKg);
  // Phase 118: an assisted lift logs the ASSIST in the weight field; less is harder (docs/MILESTONE_13_PLAN.md 4.1).
  const assisted = info.assisted === true;
  const wLabel = assisted ? t('lg.assist') : info.perHand ? t('lg.weight.hand') : t('lg.weight');
  const zeroText = assisted ? t('lg.assist.none') : t('lg.bw');
  // Phase 121: the reference follows the day (hist.results already do). With no matching day the newest other session is information only:
  // it fills the first draft but never shows "Go up" or a suggestion.
  const refInfo = hist?.ref?.kind === 'other' ? hist.ref.info : null;
  const last: LastTime | null = lastTime(hist?.results ?? [], hist?.suggestion, assisted) ?? (refInfo ? { weightKg: refInfo.weightKg, reps: refInfo.reps, trend: null } : null);
  const dayLabel = (n: string | null): string => n ?? t('lg.src.free');
  const [days, setDays] = useState(false);
  const others = hist?.ref?.others ?? [];
  const sug = hist?.suggestion ?? null;
  // Phase 136-a: the text of the "Last" row, built once for both layouts. Focus view (Premium) fits it into a one-line fixed slot.
  const lastLine = !last ? '' : refInfo
    ? t('lg.from', { day: dayLabel(refInfo.dayName), line: assisted ? (refInfo.weightKg > 0 ? t('lg.from.as', { weight: kg(refInfo.weightKg), reps: refInfo.reps.join(', ') }) : t('lg.last.as0', { reps: refInfo.reps.join(', ') })) : (refInfo.weightKg > 0 ? t('lg.from.line', { weight: kg(refInfo.weightKg), reps: refInfo.reps.join(', ') }) : t('lg.last.bw', { reps: refInfo.reps.join(', ') })) })
    : assisted
      ? (last.weightKg > 0 ? t('lg.last.as', { weight: kg(last.weightKg), reps: last.reps.join(', ') }) : t('lg.last.as0', { reps: last.reps.join(', ') }))
      : (last.weightKg > 0 ? t('lg.last', { weight: kg(last.weightKg), reps: last.reps.join(', ') }) : t('lg.last.bw', { reps: last.reps.join(', ') }));
  const srcLine = last && !refInfo && hist?.ref?.source && hist.ref.kind !== 'none' ? t('lg.src', { day: dayLabel(hist.ref.source.dayName) }) : '';
  const musclesFit = useFitText<HTMLParagraphElement>({ parts: muscles ? muscles.split(' · ') : [], sep: ' · ', lines: 1, steps: LINE_STEPS });
  const lastFit = useFitText<HTMLSpanElement>({ parts: [lastLine, srcLine], sep: ' · ', lines: 1, steps: LINE_STEPS });
  const fill = () => initialDraft({ logged: item.sets, last, suggestion: sug, repMin: item.plan?.repMin ?? info.repMin, repMax: item.plan?.repMax ?? info.repMax, ...(item.plan ? { planReps: item.plan.repMin } : {}) });

  const [draft, setDraft] = useState<Draft>(fill);
  const [cardio, setCardio] = useState<CardioDraft>(item.cardioMin ? { ...EMPTY_CARDIO, minutes: item.cardioMin } : EMPTY_CARDIO);
  const touched = useRef(false);
  // Phase 119: the rest timer lives in the app-level store (src/app/timers.ts), so it survives leaving the exercise, collapsing it, "Mark done"
  // and page changes. The wake lock, the end-of-rest buzz and the bar on every page are handled by the shell (TimerBar).
  const tm = useTimers();
  const now = tm.now;
  const timer: RestTimer | null = tm.rest && tm.rest.sessionId === sess.id && tm.rest.idx === idx ? tm.rest.timer : null;
  const exName = name ?? '';
  const setTimer = (next: RestTimer | null, nextText: string | null = tm.rest?.next ?? null) => setRest(next ? { sessionId: sess.id, idx, name: exName, timer: next, next: nextText } : null);
  const barOn = useUx('layout') === 'premium';
  const [editAt, setEditAt] = useState<number | null>(null);
  // Phase 104: the set logged a moment ago gets a drawn tick (Premium only; SetCheck draws nothing in Classic or with Motion Reduced).
  const [fresh, setFresh] = useState<string | null>(null);
  const [plates, setPlates] = useState(false);
  // Phase 126: the shared swipe (motion.ts). Premium rows follow the finger and rubber-band past the limit; reduced motion or Classic draw nothing but decide the same way.
  const followRef = useRef(false);
  followRef.current = follow && motionAllowed(document.documentElement.getAttribute('data-motion'));
  const swipe = useRef(createSwipe({ commitPx: SWIPE_PX, leftMax: SWIPE_FOLLOW_MAX, rightMax: SWIPE_FOLLOW_MAX }, () => followRef.current));
  const swiped = useRef(false);

  // History arrives after the first paint: refill only if the person has not touched the numbers yet.
  useEffect(() => {
    if (!touched.current && item.sets.length === 0) setDraft(fill());
  }, [hist]);

  const left = timer ? remainingRest(timer, now) : 0;

  const edit = (d: Partial<Draft>) => {
    touched.current = true;
    setDraft((cur) => ({ ...cur, ...d }));
  };

  const restFor = (d: Draft): number => {
    const cls = info.cls;
    if (!smartOn) return item.plan?.restSec ?? defaultRest(cls, d.reps);
    const lastSets = hist?.results[hist.results.length - 1]?.sets ?? [];
    const bodyKg = hist?.assist?.bodyKg;
    const best = bestE1rm(assisted ? liftedSetsOf(lastSets, bodyKg) : lastSets);
    const mine = e1rm(assisted ? effectiveKg(d.weightKg, bodyKg) : d.weightKg, d.reps);
    return restSeconds({ cls, reps: d.reps, e1rmFraction: best && mine ? mine / best : null, history: hist?.rests ?? [] });
  };

  const log = () => {
    const at = Date.now();
    const iso = new Date(at).toISOString();
    const rest = actualRest(timer, at);
    if (info.cardio) {
      logged();
      commit(addSet(sess, idx, cardioFromDraft(cardio, iso)));
      setFresh(iso);
      setTimer(null);
      return;
    }
    logged(); // Phase 114: a short buzz (Android) so the set is felt as logged
    commit(addSet(sess, idx, setFromDraft(draft, iso, rest)));
    setFresh(iso);
    touched.current = true;
    const secs = draft.tag === 'warmup' ? 0 : restFor(draft);
    // The next set to aim for is what the draft now holds (the same numbers the "Log set" button would save).
    setTimer(secs > 0 ? startRest(at, secs) : null, setLine(setFromDraft(draft, iso), assisted));
  };

  const logTimed = (seconds: number, weightKg: number) => {
    const at = Date.now();
    const iso = new Date(at).toISOString();
    const rest = actualRest(timer, at);
    logged();
    commit(addSet(sess, idx, timedFromDraft({ seconds, weightKg }, iso, rest)));
    setFresh(iso);
    touched.current = true;
    const secsRest = restFor({ ...draft, reps: 10 });
    setTimer(secsRest > 0 ? startRest(at, secsRest) : null, null);
  };

  const ramp = rampOn && !info.cardio && !info.timed ? (assisted ? assistedWarmups(draft.weightKg, hist?.assist?.bodyKg, info.cls, step) : warmupSets(draft.weightKg, info.cls, step)) : [];
  const doRamp = () => {
    if (ramp.length === 0) return;
    commit(addRamp(sess, idx, ramp, new Date().toISOString()));
    showToast(t('lg.ramp.done', { n: ramp.length }), { tone: 'ok' });
  };

  const del = (i: number) => {
    const res = deleteSet(sess, idx, i);
    if (!res.removed) return;
    commit(res.session, { text: t('lg.deleted', { n: i + 1 }), restore: (cur) => restoreSet(cur, idx, i, res.removed!) });
  };
  const dup = (i: number) => {
    const at = i + 1;
    const iso = new Date().toISOString();
    setFresh(iso);
    logged();
    commit(duplicateSet(sess, idx, i, iso), { text: t('lg.copied', { n: i + 1 }), restore: (cur) => deleteSet(cur, idx, at).session });
  };

  const bw = assisted || info.cls === 'bodyweight' || (draft.weightKg === 0 && last !== null && last.weightKg === 0);
  const sameAsSug = sug && sug.weightKg != null && draft.weightKg === sug.weightKg && draft.reps === (sug.reps[0] ?? draft.reps);
  const editing = editAt !== null ? item.sets[editAt] : undefined;

  /** The Log button: inside the entry as before, or (focus view) in the pinned bar. */
  const pin = (button: ComponentChildren) => (bar === undefined ? button : <PinnedBar>{bar}{button}</PinnedBar>);

  // Phase 136-a: the pieces of the info block, so the focus view can put each in its own fixed slot; the other layouts render them in the old order.
  const trendBadge = last?.trend ? <Badge tone={last.trend === 'up' ? 'ok' : last.trend === 'down' ? 'warn' : 'neutral'}>{t(`lg.trend.${last.trend}${assisted && last.trend !== 'hold' ? '.as' : ''}` as StringKey)}</Badge> : null;
  const daysChip = others.length > 0 ? <Chip onPress={() => setDays(true)}>{t('lg.days')}</Chip> : null;
  const tryChip = sug && sug.note !== 'phase' && sug.weightKg != null && !info.cardio && !info.timed && !sameAsSug ? (
          <Chip data-slot="try" onPress={() => edit({ weightKg: sug.weightKg ?? 0, reps: sug.reps[0] ?? draft.reps })}>
            {assisted
              ? (sug.note === 'go_unassisted' ? t(focusMode ? 'lg.try.unassisted.chip' : 'lg.try.unassisted', { reps: sug.reps[0] ?? draft.reps }) : sug.weightKg > 0 ? t('lg.try.as', { weight: kg(sug.weightKg), reps: sug.reps[0] ?? draft.reps }) : t('lg.try.as0', { reps: sug.reps[0] ?? draft.reps }))
              : sug.weightKg > 0 ? t('lg.try', { weight: kg(sug.weightKg), reps: sug.reps[0] ?? draft.reps }) : t('lg.try.bw', { reps: sug.reps[0] ?? draft.reps })}
          </Chip>
  ) : null;
  const assistRow = assisted && hist?.assist && !hist.assist.known ? <Row href="/progress/body">{t('lg.assist.bw')}</Row> : null;

  const top = (
    <>
      {last && refInfo && (
        <p class="sf-lg__last">
          {lastLine}
          {daysChip}
        </p>
      )}
      {last && !refInfo && (
        <p class="sf-lg__last">
          {lastLine}
          {srcLine && <span class="sf-rt__meta">{srcLine}</span>}
          {trendBadge}
          {daysChip}
        </p>
      )}
      {tryChip}
      {assistRow}
    </>
  );

  return (
    <div class={focusMode ? 'sf-lg sf-lg--focus' : 'sf-lg'}>
      {focusMode ? (
        <div class="sf-lg__top">
          <div class="sf-lg__lead">{lead}</div>
          <div class="sf-lg__topmain">
            {/* Phase 136-a: rows 1 and 2 are fixed one-line slots (muscles; Last + source + tag). Row 3 (136-b, below) is the chip pair. */}
            <p ref={musclesFit.ref} class="sf-lg__muscles" style={{ fontSize: `${musclesFit.px}px` }}>{musclesFit.text}</p>
            <div class="sf-lg__lastrow">
              <span ref={lastFit.ref} class="sf-lg__lasttext" style={{ fontSize: `${lastFit.px}px` }}>{lastFit.text}</span>
              {last && !refInfo && trendBadge}
            </div>
          </div>
        </div>
      ) : top}
      {/* Phase 136-b: row 3, always there (empty or not) so the wheels do not move. "Other days" is the left half, "Try" the right half. */}
      {focusMode && <div class="sf-lg__chips sf-pair">{daysChip}{tryChip}</div>}
      {focusMode && assistRow}

      {item.sets.length > 0 && (
        <>
          <ol class="sf-lg__sets">
            {item.sets.map((s, i) => (
              <li
                key={`${s.doneAt}-${i}`}
                class="sf-lg__row"
                data-label-del={t('lg.del')}
                data-label-dup={t('lg.dup')}
                onPointerDown={(e) => { swiped.current = false; swipe.current.start(e.clientX, e.clientY, e.timeStamp); }}
                onPointerMove={(e) => {
                  const f = swipe.current.move(e.clientX, e.clientY, e.timeStamp);
                  if (f.axis !== 'x') return;
                  if (f.crossed) tick();
                  if (!follow) return;
                  const el = e.currentTarget as HTMLElement;
                  el.style.setProperty('--sw-x', `${f.offset}px`);
                  el.dataset.swipe = f.offset === 0 ? '' : f.offset < 0 ? 'delete' : 'duplicate';
                  el.dataset.ready = f.ready ? 'yes' : '';
                }}
                onPointerUp={(e) => {
                  const r = swipe.current.end(e.clientX, e.clientY, e.timeStamp).result;
                  rowReset(e.currentTarget as HTMLElement);
                  if (r !== 'cancel') { swiped.current = true; r === 'left' ? del(i) : dup(i); }
                }}
                onPointerCancel={(e) => { swipe.current.cancel(); rowReset(e.currentTarget as HTMLElement); }}
              >
                <Pressable class="sf-lg__set" aria-label={t('lg.edit.aria', { n: i + 1, line: setLine(s, assisted) })} onPress={() => { if (swiped.current) { swiped.current = false; return; } setEditAt(i); }}>
                  <span class="sf-lg__n">{i + 1}</span>
                  {s.doneAt === fresh && <SetCheck />}
                  <span class="sf-lg__line">{setLine(s, assisted)}</span>
                  {s.tag !== 'normal' && <Badge tone="neutral">{t(`lg.tag.${s.tag}` as StringKey)}</Badge>}
                  {s.rpe != null && <span class="sf-rt__meta">{t('lg.rpe.n', { n: s.rpe })}</span>}
                </Pressable>
              </li>
            ))}
          </ol>
          <p class="sf-rt__meta">{t('lg.swipe')}</p>
        </>
      )}

      {timer && !barOn && (
        <div class="sf-lg__rest" role="timer" aria-live="off" style={timer ? { '--rest-p': String(restProgress(timer, now)) } : undefined}>
          <span class="sf-lg__clock">{left > 0 ? t('lg.rest', { time: clockText(left) }) : t('lg.rest.over')}</span>
          <div class="sf-rt__row">
            <Button variant="secondary" onPress={() => setTimer(adjustRest(timer, -15))}>{t('lg.rest.minus')}</Button>
            <Button variant="secondary" onPress={() => setTimer(adjustRest(timer, 15))}>{t('lg.rest.plus')}</Button>
            <Button variant="secondary" onPress={() => setTimer(null)}>{t('lg.rest.skip')}</Button>
          </div>
        </div>
      )}

      {info.timed ? (
        <HoldTimerBlock repMin={item.plan?.repMin ?? info.repMin} repMax={item.plan?.repMax ?? info.repMax} stepKg={step} onLog={logTimed} scope={{ sessionId: sess.id, idx, name: exName }} pin={pin} />
      ) : info.cardio ? (
        <div class="sf-lg__entry">
          <div class="sf-lg__field"><span class="sf-rt__meta">{t('lg.c.minutes')}</span><Stepper label={t('lg.c.minutes')} value={cardio.minutes} step={1} min={0} max={600} onChange={(v) => setCardio({ ...cardio, minutes: v })} /></div>
          <div class="sf-lg__field"><span class="sf-rt__meta">{t('lg.c.distance')}</span><Stepper label={t('lg.c.distance')} value={cardio.distanceKm} step={0.1} min={0} max={500} onChange={(v) => setCardio({ ...cardio, distanceKm: v })} /></div>
          <div class="sf-lg__field"><span class="sf-rt__meta">{t('lg.c.incline')}</span><Stepper label={t('lg.c.incline')} value={cardio.incline} step={0.5} min={0} max={40} onChange={(v) => setCardio({ ...cardio, incline: v })} /></div>
          <div class="sf-lg__field"><span class="sf-rt__meta">{t('lg.c.calories')}</span><Stepper label={t('lg.c.calories')} value={cardio.calories} step={5} min={0} max={5000} onChange={(v) => setCardio({ ...cardio, calories: v })} /></div>
          {pin(<Button icon="plus" onPress={log}>{t('lg.log.cardio')}</Button>)}
        </div>
      ) : (
        <div class="sf-lg__entry" data-tour="logger-entry">
          <div class={`sf-lg__pair${wheels ? ' sf-lg__pair--wheels' : ''}`}>
            <div class="sf-lg__field">
              {wheels ? <WheelLabel text={wLabel} {...(info.perHand && !assisted ? { short: t('lg.weight.hand.short') } : {})} /> : <span class="sf-rt__meta">{wLabel}</span>}
              {wheels ? (
                <WheelPicker class="sf-lg__wheel" {...(focusMode ? { rows: 3 } : {})} label={wLabel} {...loggerWheel(draft.weightKg, step, MAX_KG, 'weight')} format={(v) => (v === 0 && bw ? zeroText : String(v))} onChange={(v) => edit({ weightKg: v })} />
              ) : (
                <Stepper label={wLabel} value={draft.weightKg} step={step} min={0} max={MAX_KG} format={(v) => (v === 0 && bw ? zeroText : String(v))} onChange={(v) => edit({ weightKg: v })} />
              )}
            </div>
            <div class="sf-lg__field">
              {wheels ? <WheelLabel text={t('lg.reps')} /> : <span class="sf-rt__meta">{t('lg.reps')}</span>}
              {wheels ? (
                <WheelPicker class="sf-lg__wheel" {...(focusMode ? { rows: 3 } : {})} label={t('lg.reps')} {...loggerWheel(draft.reps, 1, MAX_REPS, 'reps')} onChange={(v) => edit({ reps: v })} />
              ) : (
                <Stepper label={t('lg.reps')} value={draft.reps} step={1} min={0} max={MAX_REPS} onChange={(v) => edit({ reps: v })} />
              )}
            </div>
          </div>
          {adv && (
            <>
              <div class="sf-lg__field">
                <span class="sf-rt__meta">{t('lg.rpe')}</span>
                {draft.rpe === null ? (
                  <Button variant="secondary" onPress={() => edit({ rpe: 8 })}>{t('lg.rpe.add')}</Button>
                ) : (
                  <div class="sf-rt__row">
                    <Stepper class="sf-lg__grow" label={t('lg.rpe')} value={draft.rpe} step={RPE_STEP} min={RPE_MIN} max={RPE_MAX} onChange={(v) => edit({ rpe: v })} />
                    <Button variant="secondary" onPress={() => edit({ rpe: null })}>{t('lg.rpe.clear')}</Button>
                  </div>
                )}
              </div>
              <div class="sf-rt__chips" role="group" aria-label={t('lg.tag')}>
                {TAGS.map((g: SetTag) => <Chip key={g} selected={draft.tag === g} onPress={() => edit({ tag: g })}>{t(`lg.tag.${g}` as StringKey)}</Chip>)}
              </div>
            </>
          )}
          {pin(<Button icon="plus" onPress={log}>{t('lg.log')}</Button>)}
          <div class="sf-rt__row sf-lg__tools">
            {ramp.length > 0 && item.sets.length === 0 && <Button variant="secondary" onPress={doRamp}>{t('lg.ramp')}</Button>}
            {plateOn && <Button variant="secondary" onPress={() => setPlates(true)}>{t('lg.plates')}</Button>}
          </div>
        </div>
      )}

      <Sheet open={days} onClose={() => setDays(false)} title={t('lg.days.title')}>
        <div class="sf-lg__sheet">
          {others.map((o) => (
            <p key={`${o.day}-${o.dayName ?? ''}`} class="sf-lg__last">
              {t('lg.days.row', { day: dayLabel(o.dayName), date: o.day, line: o.weightKg > 0 ? (assisted ? t('lg.from.as', { weight: kg(o.weightKg), reps: o.reps.join(', ') }) : t('lg.from.line', { weight: kg(o.weightKg), reps: o.reps.join(', ') })) : t('lg.last.bw', { reps: o.reps.join(', ') }) })}
            </p>
          ))}
        </div>
      </Sheet>

      <PlateSheet open={plates} onClose={() => setPlates(false)} target={draft.weightKg} prefs={prefs} onPrefs={onPrefs} onUse={(w) => edit({ weightKg: w })} />

      <Sheet open={editAt !== null && editing !== undefined} onClose={() => setEditAt(null)} title={t('lg.edit.title', { n: (editAt ?? 0) + 1 })}
        footer={editing && editAt !== null ? (
          <>
              <Button variant="secondary" onPress={() => { dup(editAt); setEditAt(null); }}>{t('lg.dup')}</Button>
              <Button variant="danger" onPress={() => { del(editAt); setEditAt(null); }}>{t('lg.del')}</Button>
              <Button onPress={() => setEditAt(null)}>{t('lg.done')}</Button>
          </>
        ) : undefined}
      >
        {editing && editAt !== null && (
          <div class="sf-lg__sheet">
            {editing.seconds !== undefined && editing.reps == null ? (
              info.timed ? (
                <>
                  <div class="sf-lg__field"><span class="sf-rt__meta">{t('lg.hold.edit')}</span><Stepper label={t('lg.hold.edit')} value={editing.seconds} step={5} min={0} max={3600} format={clockSeconds} onChange={(v) => commit(editSet(sess, idx, editAt, { seconds: Math.round(v) }))} /></div>
                  <div class="sf-lg__field"><span class="sf-rt__meta">{t('lg.hold.weight')}</span><Stepper label={t('lg.hold.weight')} value={editing.weightKg ?? 0} step={step} min={0} max={MAX_KG} format={(v) => (v === 0 ? t('lg.bw') : String(v))} onChange={(v) => commit(editSet(sess, idx, editAt, { weightKg: v > 0 ? v : null }))} /></div>
                </>
              ) : (
                <div class="sf-lg__field"><span class="sf-rt__meta">{t('lg.c.minutes')}</span><Stepper label={t('lg.c.minutes')} value={Math.round(editing.seconds / 6) / 10} step={1} min={0} max={600} onChange={(v) => commit(editSet(sess, idx, editAt, { seconds: Math.round(v * 60) }))} /></div>
              )
            ) : (
              <>
                <div class="sf-lg__field"><span class="sf-rt__meta">{wLabel}</span><Stepper label={wLabel} value={editing.weightKg ?? 0} step={step} min={0} max={MAX_KG} onChange={(v) => commit(editSet(sess, idx, editAt, { weightKg: v > 0 ? v : null }))} /></div>
                <div class="sf-lg__field"><span class="sf-rt__meta">{t('lg.reps')}</span><Stepper label={t('lg.reps')} value={editing.reps ?? 0} step={1} min={0} max={MAX_REPS} onChange={(v) => commit(editSet(sess, idx, editAt, { reps: v }))} /></div>
                {adv && (
                  <>
                    <div class="sf-rt__chips" role="group" aria-label={t('lg.tag')}>
                      {TAGS.map((g: SetTag) => <Chip key={g} selected={editing.tag === g} onPress={() => commit(editSet(sess, idx, editAt, { tag: g }))}>{t(`lg.tag.${g}` as StringKey)}</Chip>)}
                    </div>
                    {editing.rpe != null && editing.tag !== 'warmup' && <Stepper label={t('lg.rpe')} value={editing.rpe} step={RPE_STEP} min={RPE_MIN} max={RPE_MAX} onChange={(v) => commit(editSet(sess, idx, editAt, { rpe: v }))} />}
                  </>
                )}
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}

