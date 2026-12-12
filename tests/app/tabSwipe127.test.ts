// @vitest-environment happy-dom
import { afterEach, describe, expect, test } from 'vitest';
import { createSwipe } from '../../src/ui/components/motion';
import { neighbourTab, tabSwipeBlocked, tabSwipeStartX } from '../../src/app/pageMotion';

afterEach(() => { document.body.innerHTML = ''; });
const mk = (html: string, sel: string): Element => {
  document.body.innerHTML = `<div class="sf-page"><main>${html}</main></div>`;
  return document.querySelector(sel)!;
};

describe('Phase 127 tab swipe: where it must not start', () => {
  const cases: Array<[string, string, string]> = [
    ['body figure', '<div class="sf-body"><svg class="sf-body__svg"><path id="t"/></svg></div>', '#t'],
    ['chip row', '<div class="sf-chips"><button id="t" class="sf-chip">Chest</button></div>', '#t'],
    ['library thumbnail row', '<div class="sf-lib__mrow"><span id="t"></span></div>', '#t'],
    ['set row', '<div class="sf-lg__row"><span id="t"></span></div>', '#t'],
    ['wheel', '<div class="sf-wheel"><ul class="sf-wheel__list"><li id="t"></li></ul></div>', '#t'],
    ['chart', '<figure class="sf-ch"><div class="sf-ch-plot"><span id="t"></span></div></figure>', '#t'],
    ['sheet', '<div class="sf-overlay"><div class="sf-sheet"><p id="t"></p></div></div>', '#t'],
    ['3D canvas', '<div class="sf-anat__stage"><canvas id="t"></canvas></div>', '#t'],
    ['slider', '<input id="t" type="range">', '#t'],
    ['text input', '<input id="t" type="text">', '#t'],
    ['textarea', '<textarea id="t"></textarea>', '#t'],
    ['marked element', '<div data-no-tab-swipe><span id="t"></span></div>', '#t'],
  ];
  for (const [name, html, sel] of cases) test(`${name} blocks`, () => expect(tabSwipeBlocked(mk(html, sel))).toBe(true));
  test('a null target blocks', () => expect(tabSwipeBlocked(null)).toBe(true));
  test('plain page content does not block', () => expect(tabSwipeBlocked(mk('<p id="t">hello</p>', '#t'))).toBe(false));
});

describe('Phase 127 tab swipe: edges and neighbours', () => {
  test('screen edges never start a swipe', () => {
    expect(tabSwipeStartX(5, 390)).toBe(false);
    expect(tabSwipeStartX(25, 390)).toBe(false);
    expect(tabSwipeStartX(385, 390)).toBe(false);
    expect(tabSwipeStartX(200, 390)).toBe(true);
  });
  test('left goes to the next tab, right to the previous, none past either end', () => {
    expect(neighbourTab(0, 'left', 5)).toBe(1);
    expect(neighbourTab(2, 'right', 5)).toBe(1);
    expect(neighbourTab(0, 'right', 5)).toBe(-1);
    expect(neighbourTab(4, 'left', 5)).toBe(-1);
    expect(neighbourTab(-1, 'left', 5)).toBe(-1); // a sub-page has no tab index
  });
});

describe('Phase 127 tab swipe: gesture (shared tracker, same as 126)', () => {
  const opts = { commitPx: 117, leftMax: 390, rightMax: 390 };
  test('a vertical scroll never becomes a swipe', () => {
    const s = createSwipe({ ...opts, can: { left: true, right: true } });
    s.start(200, 100, 0);
    expect(s.move(204, 160, 20).axis).toBe('y');
    expect(s.end(320, 170, 60).result).toBe('cancel');
  });
  test('a long drag left commits, a short one springs back, the first tab rubber-bands right', () => {
    const a = createSwipe({ ...opts, can: { left: true, right: false } });
    a.start(300, 100, 0);
    a.move(150, 102, 30);
    expect(a.end(150, 102, 60).result).toBe('left');
    const b = createSwipe({ ...opts, can: { left: true, right: false } });
    b.start(200, 100, 0);
    b.move(180, 100, 30);
    expect(b.end(180, 100, 400).result).toBe('cancel');
    const c = createSwipe({ ...opts, can: { left: true, right: false } });
    c.start(100, 100, 0);
    expect(Math.abs(c.move(300, 101, 30).offset)).toBeLessThan(41);
    expect(c.end(300, 101, 400).result).toBe('cancel');
  });
});
