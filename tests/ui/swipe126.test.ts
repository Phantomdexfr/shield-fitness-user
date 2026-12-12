import { describe, expect, test } from 'vitest';
import { SWIPE, createSwipe, swipeAxis, swipeOffset, swipeRelease, swipeVelocity } from '../../src/ui/components/motion';

const opts = { commitPx: 64, leftMax: 96, rightMax: 96 };

describe('Phase 126 shared swipe (pure)', () => {
  test('follows the finger 1:1 up to its limit', () => {
    const s = createSwipe(opts);
    s.start(200, 100, 0);
    expect(s.move(170, 101, 20)).toMatchObject({ axis: 'x', offset: -30, ready: null });
    expect(s.move(130, 101, 40)).toMatchObject({ offset: -70, ready: 'left' });
    expect(s.move(260, 101, 60)).toMatchObject({ offset: 60, ready: null });
  });
  test('rubber-bands past the limit and never passes limit + band', () => {
    expect(swipeOffset(-96, 96, 96)).toBe(-96);
    const over = swipeOffset(-200, 96, 96);
    expect(over).toBeLessThan(-96);
    expect(over).toBeGreaterThan(-96 - SWIPE.bandPx);
    expect(swipeOffset(5000, 96, 96)).toBeLessThan(96 + SWIPE.bandPx);
    expect(swipeOffset(0, 96, 96)).toBe(0);
  });
  test('a side with no action only nudges and always springs back', () => {
    const s = createSwipe({ ...opts, can: { left: false, right: true } });
    s.start(200, 0, 0);
    const f = s.move(100, 0, 30);
    expect(Math.abs(f.offset)).toBeLessThan(SWIPE.bandPx);
    expect(f.ready).toBeNull();
    expect(s.end(100, 0, 60).result).toBe('cancel');
  });
  test('release: far enough commits, short springs back', () => {
    expect(swipeRelease(-80, 0, 0, 64)).toBe('left');
    expect(swipeRelease(90, 4, 0, 64)).toBe('right');
    expect(swipeRelease(-40, 0, 0, 64)).toBe('cancel');
    expect(swipeRelease(-90, 80, 0, 64)).toBe('cancel');
  });
  test('velocity flick commits a short pull, but not a tiny one or a paused finger', () => {
    const s = createSwipe(opts);
    s.start(200, 0, 0);
    s.move(190, 0, 10);
    s.move(160, 0, 30); // -1.5 px/ms
    expect(s.end(160, 0, 35).result).toBe('left');
    const slow = createSwipe(opts);
    slow.start(200, 0, 0);
    slow.move(190, 0, 10);
    slow.move(185, 0, 60);
    expect(slow.end(185, 0, 70).result).toBe('cancel');
    expect(swipeRelease(-10, 0, -2, 64)).toBe('cancel'); // under the flick minimum
    expect(swipeVelocity([{ x: 0, t: 0 }, { x: -30, t: 20 }], 400)).toBe(0); // paused before lifting
    expect(swipeVelocity([{ x: 0, t: 0 }, { x: -30, t: 2 }])).toBe(0); // samples too close
  });
  test('cancel: pointercancel forgets the gesture', () => {
    const s = createSwipe(opts);
    s.start(200, 0, 0);
    s.move(150, 0, 20);
    s.cancel();
    expect(s.active()).toBe(false);
    expect(s.end(100, 0, 40)).toEqual({ result: 'cancel', dx: 0 });
  });
  test('a vertical scroll never starts a swipe, even if it later drifts sideways', () => {
    expect(swipeAxis(3, 40)).toBe('y');
    expect(swipeAxis(30, 25)).toBe('none');
    expect(swipeAxis(30, 5)).toBe('x');
    const s = createSwipe(opts);
    s.start(200, 100, 0);
    expect(s.move(204, 150, 20)).toMatchObject({ axis: 'y', offset: 0, ready: null });
    expect(s.move(80, 152, 40)).toMatchObject({ axis: 'y', offset: 0, ready: null }); // locked as a scroll
    expect(s.end(80, 152, 60).result).toBe('cancel');
  });
  test('reduced motion: nothing is drawn (offset 0, no label) but the release still decides', () => {
    const s = createSwipe(opts, () => false);
    s.start(200, 0, 0);
    expect(s.move(120, 0, 20)).toMatchObject({ axis: 'x', offset: 0, ready: null });
    expect(s.end(120, 0, 40).result).toBe('left');
  });
  test('the haptic moment fires once per gesture (crossed)', () => {
    const s = createSwipe(opts);
    s.start(200, 0, 0);
    s.move(150, 0, 10);
    expect(s.move(130, 0, 20).crossed).toBe(true);
    expect(s.move(120, 0, 30).crossed).toBe(false);
  });
  test('works with no move before the lift (mouse or synthetic drag)', () => {
    const s = createSwipe(opts);
    s.start(0, 0, 0);
    expect(s.end(90, 20, 10).result).toBe('right');
  });
});
