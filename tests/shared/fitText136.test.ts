import { describe, expect, test } from 'vitest';
import { FLOOR_PX, LINE_STEPS, NAME_STEPS, estimateMeasure, fitParts, fitStep, wrapLines } from '../../src/shared/fitText';

const m = estimateMeasure(0.5); // 0.5 em per character: at 20 px a character is 10 px
const o = (width: number, lines = 2, steps = NAME_STEPS) => ({ width, lines, steps, measure: m });

describe('Phase 136-a fitText (pure)', () => {
  test('a short name keeps the largest step and one line', () => {
    const f = fitStep('Lat Pulldown', o(260));
    expect(f).toEqual({ px: 20, lines: 1, fits: true });
  });
  test('a long name shrinks step by step before it needs line 2', () => {
    const name = 'Seated Cable Row (Neutral Grip)'; // 31 chars
    const f = fitStep(name, o(260, 1));
    expect(f.fits).toBe(true);
    expect(f.px).toBeLessThan(20);
    expect(NAME_STEPS).toContain(f.px);
    // it is the LARGEST step that fits one line
    const bigger = NAME_STEPS.filter((s) => s > f.px);
    for (const s of bigger) expect(wrapLines(name, 260, s, m)).toBeGreaterThan(1);
  });
  test('with two lines allowed the same name keeps a larger size than with one', () => {
    const name = 'Seated Cable Row (Neutral Grip)';
    expect(fitStep(name, o(260, 2)).px).toBeGreaterThanOrEqual(fitStep(name, o(260, 1)).px);
  });
  test('floor is 14 px and is never passed; too long text reports fits=false instead of being cut', () => {
    const f = fitStep('Extremely long exercise name with many words that cannot fit this narrow slot at all', o(120));
    expect(f.px).toBe(FLOOR_PX);
    expect(f.fits).toBe(false);
    expect(Math.min(...NAME_STEPS)).toBe(14);
    expect(Math.min(...LINE_STEPS)).toBe(14);
  });
  test('not measured yet (width 0): the largest step, fits', () => {
    expect(fitStep('Anything', o(0))).toEqual({ px: 20, lines: 1, fits: true });
  });
  test('wrapLines: words wrap, a word longer than a line spreads over lines', () => {
    expect(wrapLines('aaaa bbbb cccc', 90, 20, m)).toBe(2); // 40+10+40 = 90 fits "aaaa bbbb"; cccc wraps
    expect(wrapLines('x'.repeat(30), 100, 20, m)).toBe(3); // 300 px in a 100 px line
  });
  test('fitParts: drops whole trailing parts only when the floor does not fit; never adds "..."', () => {
    const parts = ['Back', 'Biceps brachii', 'Rear deltoids'];
    const wide = fitParts(parts, ' · ', { width: 400, lines: 1, steps: LINE_STEPS, measure: m });
    expect(wide.shown).toBe(3);
    expect(wide.text).toBe('Back · Biceps brachii · Rear deltoids');
    const narrow = fitParts(parts, ' · ', { width: 130, lines: 1, steps: LINE_STEPS, measure: m });
    expect(narrow.shown).toBeLessThan(3);
    expect(narrow.shown).toBeGreaterThanOrEqual(1);
    expect(narrow.text).not.toMatch(/\.\.\.|…/);
    expect(parts.join(' · ').startsWith(narrow.text)).toBe(true);
    expect(narrow.fits || narrow.shown === 1).toBe(true);
  });
  test('fitParts: empty parts are ignored; nothing at all gives empty text', () => {
    expect(fitParts(['Last: 50 kg x 8', ''], ' · ', { width: 400, lines: 1, steps: LINE_STEPS, measure: m }).text).toBe('Last: 50 kg x 8');
    expect(fitParts([], ' · ', { width: 400, lines: 1, steps: LINE_STEPS, measure: m }).text).toBe('');
  });
  test('the first part is never dropped, however narrow the slot', () => {
    const f = fitParts(['Back', 'Biceps'], ' · ', { width: 10, lines: 1, steps: LINE_STEPS, measure: m });
    expect(f.text).toBe('Back');
  });
});
