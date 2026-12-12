// Phase 119: the app-level rest and hold timers (start, restore after a reload, replace, clear, hold).
import { beforeEach, describe, expect, it } from 'vitest';
import { KEY, MAX_AGE_MS, clearTimers, getTimers, parseTimers, resetTimersForTest, setHold, setRest } from '../../src/app/timers';
import { remainingRest, startRest } from '../../src/shared/pocket';
import { holdAt, holdSeconds, startHold, IDLE_HOLD } from '../../src/shared/timed';

const NOW = 1_800_000_000_000;
const rest = (sessionId: string, startedAt: number, seconds: number) => ({ sessionId, idx: 0, name: 'Bench', timer: startRest(startedAt, seconds), next: '60 kg x 8' });

beforeEach(() => {
  const mem = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
  resetTimersForTest();
});

describe('rest timer store', () => {
  it('starts a rest and keeps it as a timestamp', () => {
    setRest(rest('s1', NOW, 90));
    expect(getTimers().rest?.timer).toEqual({ startedAt: NOW, seconds: 90 });
    expect(remainingRest(getTimers().rest!.timer, NOW + 30_000)).toBe(60);
  });
  it('restores after a reload with the right time left', () => {
    setRest(rest('s1', NOW, 90));
    const saved = localStorage.getItem(KEY);
    resetTimersForTest();
    expect(localStorage.getItem(KEY)).toBe(saved);
    const back = parseTimers(saved, NOW + 40_000);
    expect(back.rest?.sessionId).toBe('s1');
    expect(remainingRest(back.rest!.timer, NOW + 40_000)).toBe(50);
    expect(back.rest?.next).toBe('60 kg x 8');
  });
  it('a new set replaces the timer', () => {
    setRest(rest('s1', NOW, 90));
    setRest({ ...rest('s1', NOW + 5_000, 120), idx: 2, name: 'Squat' });
    expect(getTimers().rest?.name).toBe('Squat');
    expect(getTimers().rest?.timer.seconds).toBe(120);
  });
  it('clear: skip, and finishing or deleting a workout, ends only that workout\'s timers', () => {
    setRest(rest('s1', NOW, 90));
    clearTimers('other');
    expect(getTimers().rest).not.toBeNull();
    clearTimers('s1');
    expect(getTimers().rest).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
    setRest(rest('s2', NOW, 60));
    setRest(null);
    expect(getTimers().rest).toBeNull();
  });
  it('drops a forgotten timer, malformed data and out-of-range values', () => {
    expect(parseTimers(JSON.stringify({ rest: rest('s1', NOW, 90) }), NOW + MAX_AGE_MS + 1).rest).toBeNull();
    expect(parseTimers('not json', NOW)).toEqual({ rest: null, hold: null });
    expect(parseTimers(null, NOW).rest).toBeNull();
    expect(parseTimers(JSON.stringify({ rest: { ...rest('s1', NOW, 90), sessionId: '' } }), NOW).rest).toBeNull();
    expect(parseTimers(JSON.stringify({ rest: rest('s1', NOW, 99999) }), NOW).rest).toBeNull();
  });
});

describe('hold timer store', () => {
  it('a running hold keeps counting through a reload (start stamp plus banked time)', () => {
    const t = startHold(holdAt(10), NOW);
    setHold({ sessionId: 's1', idx: 1, name: 'Plank', timer: t, countdown: true, target: 45 });
    const back = parseTimers(localStorage.getItem(KEY), NOW + 20_000);
    expect(back.hold?.timer.running).toBe(true);
    expect(holdSeconds(back.hold!.timer, NOW + 20_000)).toBe(30);
    expect(back.hold?.countdown).toBe(true);
    expect(back.hold?.target).toBe(45);
  });
  it('a paused hold restores paused, and clear removes it', () => {
    setHold({ sessionId: 's1', idx: 1, name: 'Plank', timer: holdAt(25), countdown: false, target: 30 });
    const back = parseTimers(localStorage.getItem(KEY), NOW);
    expect(back.hold?.timer).toEqual({ running: false, bankedMs: 25_000, startedAt: null });
    clearTimers('s1');
    expect(getTimers().hold).toBeNull();
    expect(IDLE_HOLD.running).toBe(false);
  });
  it('rest and hold are independent', () => {
    setRest(rest('s1', NOW, 60));
    setHold({ sessionId: 's1', idx: 1, name: 'Plank', timer: holdAt(5), countdown: false, target: 30 });
    setRest(null);
    expect(getTimers().hold).not.toBeNull();
  });
});
