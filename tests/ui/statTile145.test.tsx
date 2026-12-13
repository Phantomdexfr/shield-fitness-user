// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { applyUx } from '../../src/app/appearance';
import { estimateMeasure } from '../../src/shared/fitText';
import { compactIndian, fitLabel, fitNumber, LABEL_STEPS, NUM_STEPS, NUM_STEPS_LARGE } from '../../src/shared/statFit';
import { fmtNum } from '../../src/shared/chartMath';
import { StatTile } from '../../src/ui/charts';
import { allSwitches, DEFAULT_SWITCHES } from '../../src/shared/ux';

const m = estimateMeasure(0.56);
const read = (f: string) => readFileSync(join(__dirname, '../../src', f), 'utf8');

describe('compactIndian', () => {
  it.each([
    [158870, '1.59 lakh'],
    [100000, '1 lakh'],
    [1234567, '12.35 lakh'],
    [12345678, '1.23 crore'],
    [123456789, '12.35 crore'],
    [-158870, '-1.59 lakh'],
    [99999, '99,999'],
    [15, '15'],
    [0, '0'],
    [12.5, '12.5'],
  ])('%s -> %s', (v, out) => {
    expect(compactIndian(v)).toBe(out);
  });
  it('not a number gives an empty string', () => {
    expect(compactIndian(Number.NaN)).toBe('');
  });
});

describe('fitNumber', () => {
  const full = (n: number) => fmtNum(n);
  it('the app number format groups the Indian way', () => {
    expect(full(158870)).toBe('1,58,870');
    expect(full(123456789)).toBe('12,34,56,789');
  });
  it.each([15, 0, 72.5, 158870])('%s on a roomy tile keeps the first size where it fits and is never compact below a lakh', (n) => {
    const f = fitNumber(full(n), compactIndian(n), { width: 300, steps: NUM_STEPS_LARGE, measure: m });
    expect(f.fits).toBe(true);
    expect(f.compact).toBe(false);
    expect(f.text).toBe(full(n));
    expect(NUM_STEPS_LARGE).toContain(f.px);
  });
  it('a short number keeps the biggest size', () => {
    expect(fitNumber('15', '15', { width: 100, steps: NUM_STEPS, measure: m }).px).toBe(28);
    expect(fitNumber('0', '0', { width: 100, steps: NUM_STEPS, measure: m }).px).toBe(28);
  });
  it('1,58,870 on a 128 px hero slot shrinks and stays whole (no \"1,58,87 / 0\" break)', () => {
    const f = fitNumber('1,58,870', compactIndian(158870), { width: 128, steps: NUM_STEPS_LARGE, measure: m });
    expect(f.text).toBe('1,58,870');
    expect(f.fits).toBe(true);
    expect(f.px).toBeLessThan(40);
    // and the text it chose really is one line at that size
    expect(m(f.text, f.px)).toBeLessThanOrEqual(128);
  });
  it('the unit takes room from the number', () => {
    const a = fitNumber('1,58,870', '1.59 lakh', { width: 128, steps: NUM_STEPS_LARGE, measure: m });
    const b = fitNumber('1,58,870', '1.59 lakh', { width: 128, steps: NUM_STEPS_LARGE, measure: m, extraPx: 30 });
    expect(b.px).toBeLessThanOrEqual(a.px);
  });
  it('12,34,56,789 that cannot fit even at the floor becomes the compact form', () => {
    const f = fitNumber('12,34,56,789', compactIndian(123456789), { width: 115, steps: NUM_STEPS, measure: m });
    expect(f.compact).toBe(true);
    expect(f.text).toBe('12.35 crore');
    expect(f.fits).toBe(true);
    expect(f.px).toBe(18);
  });
  it('a slot too narrow for any form: the compact form at the floor, fits = false, never wrapped by the logic', () => {
    const f = fitNumber('12,34,56,789', compactIndian(123456789), { width: 40, steps: NUM_STEPS, measure: m });
    expect(f.compact).toBe(true);
    expect(f.fits).toBe(false);
    expect(f.px).toBe(18);
  });
  it('a width of 0 (not measured yet) gives the largest size and the full text', () => {
    const f = fitNumber('1,58,870', '1.59 lakh', { width: 0, steps: NUM_STEPS_LARGE, measure: m });
    expect(f).toEqual({ px: 40, text: '1,58,870', compact: false, fits: true });
  });
  it('a number below a lakh has no compact form to fall back on (same text)', () => {
    const f = fitNumber('99,999', compactIndian(99999), { width: 20, steps: NUM_STEPS, measure: m });
    expect(f.compact).toBe(false);
    expect(f.fits).toBe(false);
  });
});

describe('fitLabel', () => {
  it('a short label stays at 14 px', () => {
    expect(fitLabel('Sessions', undefined, { width: 100, measure: m })).toEqual({ px: 14, text: 'Sessions', short: false, fits: true });
  });
  it('the longest label shrinks before it is replaced', () => {
    const f = fitLabel('Workouts, 12 weeks', 'Workouts', { width: 128, measure: m });
    expect(f.short).toBe(false);
    expect(LABEL_STEPS).toContain(f.px);
    expect(f.px).toBeLessThan(14);
    expect(f.fits).toBe(true);
  });
  it('a narrow tile uses the short label at its largest fitting size', () => {
    const f = fitLabel('Workouts, 12 weeks', 'Workouts', { width: 100, measure: m });
    expect(f).toEqual({ px: 14, text: 'Workouts', short: true, fits: true });
  });
  it('no short label: the long one at the smallest size, fits = false, never cut', () => {
    const f = fitLabel('Workouts, 12 weeks', undefined, { width: 60, measure: m });
    expect(f.text).toBe('Workouts, 12 weeks');
    expect(f.px).toBe(12);
    expect(f.fits).toBe(false);
  });
});

describe('StatTile markup and styles', () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  afterEach(() => render(null, host));

  it('keeps its classes, the number text and the unit in both styles (additive markup)', () => {
    for (const apply of [() => applyUx(DEFAULT_SWITCHES), () => applyUx(allSwitches(false))]) {
      apply();
      act(() => render(<StatTile label="Volume, 12 weeks" shortLabel="Volume" value={158870} unit="kg" large countUp={false} />, host));
      expect(host.querySelector('.sf-ch-stat')).toBeTruthy();
      expect(host.querySelector('.sf-ch-stat-label')?.textContent).toContain('Volume');
      expect(host.querySelector('.sf-ch-stat-num')?.textContent).toBe('1,58,870');
      expect(host.querySelector('.sf-ch-stat-unit')?.textContent).toBe('kg');
      expect(host.querySelector('.sf-ch-stat-large')).toBeTruthy();
      render(null, host);
    }
  });
  it('Classic never gets an inline font size from the fit', () => {
    applyUx(allSwitches(false));
    act(() => render(<StatTile label="Sessions" value={12} countUp={false} />, host));
    expect(host.querySelector('.sf-ch-stat-num')?.getAttribute('style')).toBeNull();
    expect(host.querySelector('.sf-ch-stat-label')?.getAttribute('style')).toBeNull();
  });
  it('the accessible summary uses the full label and number, whatever is drawn', () => {
    applyUx(DEFAULT_SWITCHES);
    act(() => render(<StatTile label="Workouts, 12 weeks" shortLabel="Workouts" value={158870} countUp={false} />, host));
    expect(host.querySelector('.sf-sr-only')?.textContent).toContain('Workouts, 12 weeks');
    expect(host.querySelector('.sf-sr-only')?.textContent).toContain('1,58,870');
  });

  const css = read('ui/styles/premium/cards.css');
  it('every rule of the new CSS is under the Premium layout selector, and the file is imported', () => {
    const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').split('{').slice(0, -1).map((b) => b.split('}').pop()?.trim() ?? '');
    expect(selectors.length).toBeGreaterThan(5);
    for (const s of selectors) expect(s.startsWith(":root[data-ux-layout='premium']")).toBe(true);
    expect(read('ui/styles/premium/index.css')).toContain("@import './cards.css';");
  });
  it('fixed label and number slots, one line, no break, no ellipsis, equal columns', () => {
    expect(css).toMatch(/\.sf-ch-stat-label\s*\{[^}]*height:\s*20px/);
    expect(css).toMatch(/\.sf-ch-stat-label\s*\{[^}]*white-space:\s*nowrap/);
    expect(css).toMatch(/\.sf-ch-stat-row\s*\{[^}]*height:\s*34px/);
    expect(css).toMatch(/\.sf-ch-stat-row\.sf-ch-stat-large\s*\{[^}]*height:\s*46px/);
    expect(css).toMatch(/\.sf-ch-stat-num\s*\{[^}]*white-space:\s*nowrap/);
    expect(css).toMatch(/\.sf-ch-stat-num\s*\{[^}]*word-break:\s*keep-all/);
    expect(css).toMatch(/repeat\(var\(--cols, 3\), minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/\.sf-pg__tiles > \.sf-ch-stat,[\s\S]*?justify-content:\s*flex-start/);
    expect(css).not.toMatch(/text-overflow|line-clamp|#[0-9a-fA-F]{3,8}\b/);
  });
  it('the Classic tile rules in charts.css are unchanged (no Premium selector added there)', () => {
    expect(read('ui/charts/charts.css')).not.toContain('data-ux-layout');
  });
  it('the three tile pages pass a short label', () => {
    expect(read('pages/progress/ProgressHub.tsx')).toContain("shortLabel={t('prog.hero.workouts.short')}");
    expect(read('pages/progress/BodyPage.tsx')).toContain("shortLabel={t('body.weight.short')}");
    expect(read('pages/progress/ExerciseProgress.tsx')).toContain("shortLabel={t('prog.ex.best.weight.short')}");
  });
});
