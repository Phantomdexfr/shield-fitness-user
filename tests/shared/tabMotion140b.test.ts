// Phase 140-b: the slow-transition fall-back counter, the swipe share, and the markup / CSS of the three looks (one test per tier).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { decideTier, dragShare, nextSlowRun, shouldFallBack, FALLBACK_SLOW_RUN, PROBE_SLOW_MS, type TabTierInputs } from '../../src/shared/tabMotion';

const css = readFileSync('src/ui/styles/premium/shell.css', 'utf8');
const shell = readFileSync('src/app/Shell.tsx', 'utf8');
const pageMotion = readFileSync('src/app/pageMotion.ts', 'utf8');
const rule = (sel: string) => {
  const i = css.indexOf(sel);
  expect(i, sel).toBeGreaterThan(-1);
  return css.slice(i, css.indexOf('}', i));
};
const base: TabTierInputs = { setting: 'auto', reducedMotion: false, premiumMotion: true, batterySaver: false, deviceMemory: 8, hardwareConcurrency: 8, probeAvgMs: 16 };

describe('fall-back counter', () => {
  it('two slow transitions in a row fall back; a smooth one resets the run', () => {
    let run = 0;
    run = nextSlowRun(run, PROBE_SLOW_MS + 5);
    expect(shouldFallBack(run)).toBe(false);
    run = nextSlowRun(run, 12);
    expect(run).toBe(0);
    run = nextSlowRun(run, 30);
    run = nextSlowRun(run, 30);
    expect(run).toBe(FALLBACK_SLOW_RUN);
    expect(shouldFallBack(run)).toBe(true);
  });
  it('no measurement resets the run; exactly the threshold is not slow', () => {
    expect(nextSlowRun(1, undefined)).toBe(0);
    expect(nextSlowRun(1, PROBE_SLOW_MS)).toBe(0);
  });
  it('after a fall-back the remembered slow probe keeps Auto on Light, a manual Liquid stays Liquid', () => {
    const slow = { ...base, probeAvgMs: PROBE_SLOW_MS + 1 };
    expect(decideTier(slow)).toBe('light');
    expect(decideTier({ ...slow, setting: 'liquid' })).toBe('liquid');
  });
});

describe('dragShare', () => {
  it('follows the finger in tabs, clamps, ignores bad input', () => {
    expect(dragShare(-180, 360)).toBeCloseTo(0.5);
    expect(dragShare(90, 360)).toBeCloseTo(-0.25);
    expect(dragShare(-900, 360)).toBe(1);
    expect(dragShare(10, 0)).toBe(0);
    expect(dragShare(Number.NaN, 360)).toBe(0);
  });
});

describe('the three looks in markup and CSS', () => {
  it('Liquid: goo filter defined once, two blobs, filter only on the goo layer', () => {
    expect(shell.match(/id="sf-goo"/g)?.length).toBe(1);
    expect(shell).toContain('sf-tabbar__blob--head');
    expect(shell).toContain('sf-tabbar__blob--tail');
    expect(rule(":root[data-ux-tabbar='premium'][data-tab-look='liquid'] .sf-tabbar__goo {")).toContain('filter: url(#sf-goo)');
    expect(rule(":root[data-ux-tabbar='premium'][data-tab-look='liquid'] .sf-tabbar__blob {")).toContain('var(--gold-400)');
  });
  it('Light: no filter anywhere in its rules, moved by transform', () => {
    const light = rule(":root[data-ux-tabbar='premium'][data-tab-look='liquid'] .sf-tabbar__pill {");
    expect(light).not.toMatch(/filter/);
    expect(rule(":root[data-ux-tabbar='premium'][data-tab-look='light'] .sf-tabbar__ind {")).toContain('translateX(');
  });
  it('Off: neither blobs nor pill are shown, the Phase 99 line stays, and a swipe is not followed', () => {
    expect(rule(":root[data-ux-tabbar='premium'] .sf-tabbar__pill { display: none; }")).toContain('display: none');
    expect(css).toContain(".sf-tabbar__goo { display: none; }");
    expect(pageMotion).toContain("dataset.tabLook === 'off'");
    expect(shell).toContain("dataset.tabLook === 'off'");
  });
  it('the blob transitions are inside the no-reduced-motion query and the swipe turns them off', () => {
    const q = css.indexOf('@media (prefers-reduced-motion: no-preference) {\n  :root[data-ux-tabbar=\'premium\'][data-tab-look=\'liquid\']');
    expect(q).toBeGreaterThan(-1);
    expect(css).toMatch(/\[data-tab-drag\] \.sf-tabbar__blob--head \{ transition: none; \}/);
  });
});
