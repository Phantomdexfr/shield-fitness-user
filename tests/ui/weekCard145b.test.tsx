// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { applyUx } from '../../src/app/appearance';
import { WeekCard } from '../../src/pages/progress/ProgressHub';
import type { HubData } from '../../src/data/repos/progress';
import { allSwitches, DEFAULT_SWITCHES } from '../../src/shared/ux';

const css = readFileSync(join(__dirname, '../../src/ui/styles/premium/cards.css'), 'utf8');
const week145b = css.slice(css.indexOf('Phase 145-b'));

const data = (own: number | null, streak = 3): HubData =>
  ({
    today: '2026-12-13',
    consistency: { target: 3, thisWeek: 2, fill: 2 / 3, keptNow: false, streak, graceUsed: false },
    ownTarget: own,
    weeks: [],
    topWeek: 0,
    range: { from: '2026-09-21', to: '2026-12-13' },
    cells: [],
    rows: [],
    hasSessions: true,
  }) as unknown as HubData;

describe('Progress week card and Weekly target (Phase 145-b)', () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  afterEach(() => render(null, host));
  const mount = (d: HubData, onTarget: (n: number | null) => void = () => {}) => act(() => render(<WeekCard data={d} onTarget={onTarget} />, host));

  it('Premium: no card inside the card; a plain stat block beside the ring', () => {
    applyUx(DEFAULT_SWITCHES);
    mount(data(null, 12));
    expect(host.querySelector('.sf-ch-stat')).toBeNull();
    const block = host.querySelector('.sf-pg__wkstat');
    expect(block?.querySelector('.sf-pg__wkstat-label')?.textContent).toBe('Streak (weeks)');
    expect(block?.querySelector('.sf-pg__wkstat-num')?.textContent).toBe('12');
    expect(host.querySelector('.sf-pg__week--plain > :first-child')).toBeTruthy();
  });

  it('Premium: Weekly target is one full-width option plus an equal 1-7 grid, no scrolling row', () => {
    applyUx(DEFAULT_SWITCHES);
    mount(data(null));
    expect(host.querySelector('.sf-rt__chips')).toBeNull();
    expect(host.querySelectorAll('.sf-pg__target > .sf-pg__target-auto').length).toBe(1);
    const cells = [...host.querySelectorAll('.sf-pg__target-grid > .sf-chip')];
    expect(cells.map((c) => c.textContent)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(cells.map((c) => c.getAttribute('aria-label'))).toEqual(['1 a week', '2 a week', '3 a week', '4 a week', '5 a week', '6 a week', '7 a week']);
    expect(host.querySelector('.sf-pg__target-auto')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('Premium: the selected value and the stored values are the same as before', () => {
    applyUx(DEFAULT_SWITCHES);
    const seen: (number | null)[] = [];
    mount(data(5), (n) => seen.push(n));
    expect(host.querySelector('.sf-pg__target-auto')?.getAttribute('aria-pressed')).toBe('false');
    const on = [...host.querySelectorAll('.sf-pg__target-grid > .sf-chip')].filter((c) => c.getAttribute('aria-pressed') === 'true');
    expect(on.map((c) => c.textContent)).toEqual(['5']);
    const cells = [...host.querySelectorAll('.sf-pg__target-grid > .sf-chip')] as HTMLElement[];
    act(() => cells[2]!.click());
    act(() => (host.querySelector('.sf-pg__target-auto') as HTMLElement).click());
    expect(seen).toEqual([3, null]);
  });

  it('Classic keeps its old markup: the tile, the chip row and the long chip labels', () => {
    applyUx(allSwitches(false));
    mount(data(2));
    expect(host.querySelector('.sf-ch-stat')).toBeTruthy();
    expect(host.querySelector('.sf-pg__wkstat')).toBeNull();
    expect(host.querySelector('.sf-pg__target')).toBeNull();
    const chips = [...host.querySelectorAll('.sf-rt__chips > .sf-chip')];
    expect(chips.map((c) => c.textContent)).toEqual(['From my routine', '1 a week', '2 a week', '3 a week', '4 a week', '5 a week', '6 a week', '7 a week']);
    expect(host.querySelector('.sf-pg__week--plain')).toBeNull();
  });

  it('every 145-b CSS rule sits under the Premium selector; no ellipsis, no clamp, no hex, no sideways scroll', () => {
    const selectors = week145b.match(/^[^{}\n/][^{}]*\{/gm) ?? [];
    expect(selectors.length).toBeGreaterThan(5);
    for (const s of selectors) expect(s).toContain(":root[data-ux-layout='premium']");
    expect(week145b).not.toMatch(/ellipsis|line-clamp|overflow-x|#[0-9a-fA-F]{3,8}\b/);
    expect(week145b).toContain('repeat(4, minmax(0, 1fr))');
  });

  it('the stat label and number stay on one line (nowrap, no break)', () => {
    expect(week145b).toMatch(/\.sf-pg__wkstat-label[^}]*white-space: nowrap/);
    expect(week145b).toMatch(/\.sf-pg__wkstat-num[^}]*white-space: nowrap/);
    expect(week145b).toMatch(/\.sf-pg__wkstat-num[^}]*word-break: keep-all/);
  });

  it('cells are at least the 44 px tap size', () => {
    expect(week145b).toMatch(/\.sf-pg__target \.sf-chip \{[^}]*min-height: var\(--touch-min\)/);
  });
});

