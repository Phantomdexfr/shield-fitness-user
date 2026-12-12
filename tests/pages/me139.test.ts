// Phase 139-a: the Me page is symmetric. Display name casing (pure), and the Premium CSS gives equal cells, a fixed rank slot and equal link rows.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { displayName } from '../../src/shared/meProfile';

const css = readFileSync('src/ui/styles/premium/screens.css', 'utf8');
const page = readFileSync('src/pages/MePage.tsx', 'utf8');
const block = (sel: string) => {
  const i = css.indexOf(`.${sel} {`);
  expect(i, sel).toBeGreaterThan(-1);
  return css.slice(i, css.indexOf('}', i));
};

describe('displayName', () => {
  it('title-cases for display only', () => {
    expect(displayName('shukla')).toBe('Shukla');
    expect(displayName('  ANN   lee ')).toBe('Ann Lee');
    expect(displayName("o'neil-smith")).toBe("O'Neil-Smith");
    expect(displayName('')).toBe('');
  });
});

describe('Me symmetry (Premium)', () => {
  it('recent workouts use the equal-cell grid with three columns and one fixed cell height', () => {
    expect(page).toContain('sf-meprof__chips sf-grid-eq');
    expect(page).toMatch(/'--cols': 3/);
    expect(block('sf-meprof__chip')).toContain('min-height: calc(var(--size-row-2) + 8px)');
    expect(block('sf-meprof__cname')).toMatch(/min-height: calc\(3 \* 1\.15em\)/);
  });
  it('the rank sits in a fixed-width slot on the header row, centred like the name block', () => {
    expect(block('sf-meprof__rank')).toMatch(/width: 72px/);
    expect(block('sf-meprof__top')).toContain('align-items: center');
    expect(page).toContain('sf-meprof__rank');
  });
  it('no mid-word breaks in the header and link rows share one height', () => {
    expect(block('sf-meprof__name')).toContain('overflow-wrap: normal');
    expect(css).toMatch(/\.sf-st__list \.sf-st__group \{ height: var\(--size-row\); box-sizing: border-box; \}/);
  });
});
