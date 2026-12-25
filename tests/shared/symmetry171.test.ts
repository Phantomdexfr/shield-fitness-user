import { describe, expect, it } from 'vitest';
import { checkScreen, dropRepeats, headerFindings, variantRoute, type Finding, type HeaderBox, type HeaderInfo, type Rect } from '../../src/shared/symmetry';

const box = (element: string, left: number, top: number, size = 44): HeaderBox => ({ element, rect: { left, top, width: size, height: size } });
/** Mockup H1 at 360 px: back 12 px in, two 44 px actions 8 px apart, the last one 12 px from the right. */
const good: HeaderInfo = { viewportWidth: 360, back: box('back', 12, 16), actions: [box('customise', 252, 16), box('i', 304, 16)] };
const found = (h: HeaderInfo) => headerFindings(h).map((f) => `${f.element}: ${f.found}`);

describe('(g) header buttons', () => {
  it('the frozen layout gives nothing, with two, one or no actions', () => {
    expect(headerFindings(good)).toEqual([]);
    expect(headerFindings({ ...good, actions: [box('customise', 304, 16)] })).toEqual([]);
    expect(headerFindings({ ...good, actions: [] })).toEqual([]);
    expect(headerFindings({ viewportWidth: 360, actions: [] })).toEqual([]);
  });
  it('1.8.0 History, tips on: a 32 px "i" on another centre line', () => {
    const h: HeaderInfo = { viewportWidth: 360, back: box('back', 12, 16), actions: [box('customise', 260, 16), box('i', 316, 12, 32)] };
    const text = found(h).join('\n');
    expect(text).toContain('44 px x 44 px, 44 px x 44 px, 32 px x 32 px');
    expect(text).toContain('centres at 38 px, 38 px, 28 px');
    expect(headerFindings(h).every((f) => f.rule === 'header-align')).toBe(true);
  });
  it('1.8.0 History, tips off: room kept for an absent "i"', () => {
    expect(found({ ...good, actions: [box('customise', 260, 16)] })).toEqual(['customise: 56 px from the right edge']);
  });
  it('flags a wrong gap between actions and a back button off the edge', () => {
    expect(found({ ...good, actions: [box('customise', 260, 16), box('i', 304, 16)] })).toEqual(['i: 0 px']);
    expect(found({ viewportWidth: 390, back: box('back', 16, 16), actions: [box('i', 330, 16)] })).toEqual(['back: 16 px from the left edge']);
  });
  it('without a back button the action is centred on the title line, 12 px from the right', () => {
    const titleLine: Rect = { left: 16, top: 22, width: 90, height: 32 };
    expect(headerFindings({ viewportWidth: 360, actions: [box('i', 304, 16)], titleLine })).toEqual([]);
    expect(found({ viewportWidth: 360, actions: [box('i', 304, 6)], titleLine })).toEqual(['i: centres at 28 px, 38 px']);
  });
  it('checkScreen runs the rule only when a header is given', () => {
    const bad = { ...good, actions: [box('customise', 260, 16)] };
    expect(checkScreen('/history', 360, [], [])).toEqual([]);
    expect(checkScreen('/history', 360, [], [], bad)).toMatchObject([{ route: '/history', width: 360, rule: 'header-align' }]);
  });
});

describe('variant passes', () => {
  const f = (route: string, at = 'x'): Finding => ({ route, width: 360, rule: 'tap-size', element: at, expected: 'e', found: 'f' });
  it('tags a route', () => {
    expect(variantRoute('/history', [])).toBe('/history');
    expect(variantRoute('/history', ['tips off', 'large text'])).toBe('/history [tips off, large text]');
  });
  it('keeps only what a variant adds, and leaves sheet and warning names alone', () => {
    const list = [f('/history'), f('/history [tips off]'), f('/history [large text]', 'y'), f('/x [sheet: Plates]'), f('/x [sheet: Plates] [large text]'), f('/ (recovery warning) [tips off]')];
    expect(dropRepeats(list).map((x) => x.route)).toEqual(['/history', '/history [large text]', '/x [sheet: Plates]', '/ (recovery warning) [tips off]']);
  });
});
