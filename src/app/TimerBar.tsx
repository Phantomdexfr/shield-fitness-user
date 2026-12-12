// The timer bar and the timer engine (Phase 119). The engine (wake lock, the buzz when a rest ends, the countdown stop of a hold) is mounted
// once in the shell so it keeps working on every page. The slim bar is Premium only (ux.layout); Classic keeps the card inside the exercise,
// which now reads the same store, so Classic also keeps its timer across pages.
// Honest limit: the time is right on return, but a PWA cannot reliably alert while the phone is locked, and iOS web apps cannot vibrate.

import { useEffect, useRef } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { t } from '../i18n';
import { Button } from '../ui/components';
import { useUx } from '../ui/useUx';
import { buzz, keepAwake, letSleep } from '../pages/session/device';
import { adjustRest, clockText, remainingRest } from '../shared/pocket';
import { holdAt, holdSeconds, pauseHold, secondsLeft, startHold, clockSeconds } from '../shared/timed';
import { setHold, setRest, useTimers } from './timers';

/** The big-numbers logger mode keeps the screen awake by itself (SessionPage); the engine must not release that lock. */
const bigMode = (): boolean => typeof document !== 'undefined' && document.querySelector('.sf-lg--big') !== null;

/** 1 at the start of a rest, 0 when over. */
export const restFraction = (remaining: number, seconds: number): number => Math.max(0, Math.min(1, remaining / Math.max(1, seconds)));

export function TimerBar() {
  const tm = useTimers();
  const { rest, hold, now } = tm;
  const [location, navigate] = useLocation();
  const premium = useUx('layout') === 'premium';
  const buzzed = useRef(false);

  const restLeft = rest ? remainingRest(rest.timer, now) : 0;
  const restRunning = rest !== null && restLeft > 0;
  const holdRunning = hold?.timer.running === true;
  const holdLeft = hold && hold.countdown ? secondsLeft(hold.timer, now, hold.target) : null;
  const holdDone = hold !== null && hold.countdown && hold.timer.running && holdLeft === 0;

  // Wake lock while anything runs; one buzz when a rest ends.
  useEffect(() => {
    if (restRunning || holdRunning) {
      void keepAwake();
      if (restRunning) buzzed.current = false;
      return;
    }
    if (rest && !buzzed.current) {
      buzzed.current = true;
      buzz();
    }
    if (!bigMode()) void letSleep();
  }, [restRunning, holdRunning, rest === null]);

  // A countdown hold reached its target: stop on the target and buzz once.
  useEffect(() => {
    if (!holdDone || !hold) return;
    buzz();
    setHold({ ...hold, timer: holdAt(hold.target) });
  }, [holdDone]);

  useEffect(() => {
    document.documentElement.dataset.timerBar = premium && (rest || hold) && location !== '/welcome' ? 'on' : 'off';
  }, [premium, rest === null, hold === null, location]);

  if (!premium || location === '/welcome' || (!rest && !hold)) return null;

  const goBack = (s: { sessionId: string }) => navigate(`/session/${s.sessionId}`);
  if (rest) {
    const frac = restFraction(restLeft, rest.timer.seconds);
    return (
      <div class="sf-timerbar" role="timer" aria-live="off" data-hook="timer-bar" style={{ '--rest-p': String(frac) }}>
        <button type="button" class="sf-timerbar__main" aria-label={t('tb.back', { name: rest.name })} onClick={() => goBack(rest)}>
          <span class="sf-timerbar__clock">{restLeft > 0 ? t('lg.rest', { time: clockText(restLeft) }) : t('lg.rest.over')}</span>
          <span class="sf-timerbar__sub">{rest.next ? t('tb.next', { set: rest.next }) : rest.name}</span>
        </button>
        <div class="sf-timerbar__btns">
          <Button variant="secondary" aria-label={t('lg.rest.minus')} onPress={() => setRest({ ...rest, timer: adjustRest(rest.timer, -15) })}>-15</Button>
          <Button variant="secondary" aria-label={t('lg.rest.plus')} onPress={() => setRest({ ...rest, timer: adjustRest(rest.timer, 15) })}>+15</Button>
          <Button variant="secondary" onPress={() => setRest(null)}>{t('tb.skip')}</Button>
        </div>
      </div>
    );
  }
  const h = hold!;
  const shown = h.countdown ? (holdLeft ?? 0) : holdSeconds(h.timer, now);
  return (
    <div class="sf-timerbar" role="timer" aria-live="off" data-hook="timer-bar" style={{ '--rest-p': '0' }}>
      <button type="button" class="sf-timerbar__main" aria-label={t('tb.back', { name: h.name })} onClick={() => goBack(h)}>
        <span class="sf-timerbar__clock">{t('tb.hold', { time: clockSeconds(shown) })}</span>
        <span class="sf-timerbar__sub">{h.name}</span>
      </button>
      <div class="sf-timerbar__btns">
        {h.timer.running ? (
          <Button variant="secondary" onPress={() => setHold({ ...h, timer: pauseHold(h.timer, Date.now()) })}>{t('lg.hold.pause')}</Button>
        ) : (
          <Button variant="secondary" onPress={() => setHold({ ...h, timer: startHold(h.timer, Date.now()) })}>{t('lg.hold.resume')}</Button>
        )}
        <Button variant="secondary" onPress={() => setHold(null)}>{t('tb.stop')}</Button>
      </div>
    </div>
  );
}
