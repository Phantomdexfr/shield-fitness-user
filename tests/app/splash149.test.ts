// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { nextSplash } from '../../src/shared/splash';
import { en } from '../../src/i18n/en';
import { BLOCK_HITS, COMETS, LAYERS, SPLASH_ANIMS, TWINKLE_AT, bitSpecs, plateSpecs, sliceSpecs, sparkRing, sparkSpecs, starPath } from '../../src/ui/splash/anims';
import { startSplash } from '../../src/ui/splash/player';

const ROOT = process.cwd();
const read = (f: string) => readFileSync(join(ROOT, f), 'utf8');

describe('Phase 149 rotation rule', () => {
  test('advances one at a time and wraps to 1', () => {
    expect(nextSplash(null, 17)).toBe(1);
    expect(nextSplash('1', 17)).toBe(2);
    expect(nextSplash(16, 17)).toBe(17);
    expect(nextSplash('17', 17)).toBe(1);
    expect(nextSplash('4', 4)).toBe(1);
  });
  test('junk or out-of-range storage starts again at 1', () => {
    for (const bad of ['x', '', '0', '-2', '2.5', 99, NaN, undefined, {}]) expect(nextSplash(bad, 4)).toBe(1);
    expect(nextSplash('1', 0)).toBe(1);
  });
});

describe('Phase 149 static checks', () => {
  const css = read('src/ui/splash/splash.css').replace(/\/\*[\s\S]*?\*\//g, '');
  test('layers, strings and the registry are in place', () => {
    for (const f of [...LAYERS, 'full']) expect(existsSync(join(ROOT, `public/icons/splash/${f}.png`))).toBe(true);
    expect(en['splash.title']).toBe('SHIELDS FITNESS');
    expect(en['splash.tagline']).toBe('JUST LIFT WEIGHTS BRO');
    expect(SPLASH_ANIMS.map((a) => a.n)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
    expect(en['splash.unit']).toBe('KG');
    for (const a of SPLASH_ANIMS) expect(a.ms).toBeLessThanOrEqual(3500);
    expect(sparkSpecs()).toHaveLength(28);
    expect(sparkSpecs()[3]).toEqual({ r: 39, d: -161 });
    // 149-b: the approved previews' values
    expect(plateSpecs()).toHaveLength(6);
    expect(sliceSpecs()).toHaveLength(12);
    expect(sliceSpecs()[1]).toEqual({ clip: 'inset(8.33% 0 83.33% 0)', x: '-100vw', delay: 0.23 });
    expect(sliceSpecs()[11]).toEqual({ clip: 'inset(91.67% 0 0.00% 0)', x: '-100vw', delay: 1.03 });
    expect(bitSpecs()).toHaveLength(20);
    expect(bitSpecs().map((b) => b.y)).toEqual([-20, -73, -126, -69, -122, -65, -118, -61, -114, -57, -110, -53, -106, -49, -102, -45, -98, -41, -94, -37]);
    expect(bitSpecs()[0]!.x).toBe(-209);
    expect(bitSpecs()[19]!.x).toBe(209);
  });
  test('149-c specs: the approved previews\' values', () => {
    expect(starPath(4)).toBe('M0 -4L1.2 -1.2L4 0L1.2 1.2L0 4L-1.2 1.2L-4 0L-1.2 -1.2Z');
    expect(starPath(34)).toBe('M0 -34L10.2 -10.2L34 0L10.2 10.2L0 34L-10.2 10.2L-34 0L-10.2 -10.2Z');
    expect(TWINKLE_AT).toHaveLength(26);
    expect(TWINKLE_AT[0]).toEqual([-40, -70]);
    expect(TWINKLE_AT[25]).toEqual([85, 295]);
    expect(COMETS.map((c) => c[4])).toEqual([0.3, 0.55, 0.85]);
    expect(BLOCK_HITS.map((h) => h[1])).toEqual([0.5, 0.68, 0.86, 1.04, 1.22, 1.4]);
    expect(sparkRing(291, 235, 1.15).match(/class="sp-sk"/g)).toHaveLength(10);
    expect(sparkRing(1, 2, 1.15)).toContain('--a:324deg;--t:1.15s');
  });
  test('every selector is scoped under #splash; every keyframe name is prefixed', () => {
    const blocks = [...css.matchAll(/(^|\})\s*([^{}]+)\{/g)].map((m) => (m[2] ?? '').trim());
    for (const sel of blocks) {
      if (/^@keyframes\s/.test(sel)) expect(sel).toMatch(/^@keyframes sp(x|\d+)-[a-zA-Z]+$/);
      else if (/^@property\s/.test(sel)) expect(sel).toMatch(/^@property --sp\d+-/);
      else if (/^((\d+%|from|to)(,\s*(\d+%|from|to))*)$/.test(sel)) continue;
      else for (const one of sel.split(',')) expect(one.trim().startsWith('#splash')).toBe(true);
    }
  });
  test('each animation only uses its own or the shared keyframes; no colour literal', () => {
    for (const m of css.matchAll(/#splash\[data-n='(\d+)'\][^{]*\{([^}]*)\}/g)) {
      for (const a of (m[2] ?? '').matchAll(/animation:\s*(sp[x\d]+)-/g)) expect([m[1], 'x']).toContain((a[1] ?? '').slice(2));
    }
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
  test('no generic ids in the SVG and the @property names are unique per animation', () => {
    const anims = read('src/ui/splash/anims.ts');
    expect(anims).not.toMatch(/id="c"/);
    expect([...anims.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])).toEqual(['sp13-jaw', 'sp8-clip']); // source order; the only ids in the file
    expect([...css.matchAll(/@property (--[a-z0-9-]+)/g)].map((m) => m[1])).toEqual(['--sp2-s', '--sp12-n', '--sp12-p']);
  });
  test('the preview-only parts did not ship', () => {
    const all = read('src/ui/splash/anims.ts') + read('src/ui/splash/player.ts') + css;
    expect(all).not.toMatch(/Tap to restart|setInterval|\.hint/);
  });
});

describe('Phase 149 player', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.documentElement.removeAttribute('data-ux-surfaces');
    document.documentElement.removeAttribute('data-ux-motion');
    document.documentElement.removeAttribute('data-motion');
    document.body.innerHTML = '<div id="app"></div><div id="splash" aria-hidden="true"></div>';
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const host = () => document.getElementById('splash');

  test('builds the chosen animation only, and the next fresh start shows the next one', () => {
    startSplash();
    expect(host()?.getAttribute('data-n')).toBe('1');
    expect(host()?.querySelectorAll('img.sp-l')).toHaveLength(8);
    expect(host()?.querySelectorAll('.sp1-spark')).toHaveLength(28);
    expect(host()?.querySelector('canvas')).toBeNull();
    expect(host()?.querySelector('h1')?.textContent).toBe('SHIELDS FITNESS');
    expect(host()?.querySelector('p')?.textContent).toBe('JUST LIFT WEIGHTS BRO');
    expect(localStorage.getItem('sf.splash')).toBe('1');
    document.body.innerHTML = '<div id="app"></div><div id="splash"></div>';
    startSplash();
    expect(host()?.getAttribute('data-n')).toBe('2');
    expect(host()?.querySelector('.sp2-shine')).not.toBeNull();
  });

  test('waits for BOTH the animation end and the app, then fades and removes the overlay', () => {
    startSplash();
    vi.advanceTimersByTime(3000); // animation over, app still empty
    expect(host()).not.toBeNull();
    expect(host()?.classList.contains('sp-out')).toBe(false);
    document.getElementById('app')!.append(document.createElement('main'));
    vi.advanceTimersByTime(0);
    return Promise.resolve().then(() => {
      expect(host()?.classList.contains('sp-out')).toBe(true);
      vi.advanceTimersByTime(500);
      expect(host()).toBeNull();
    });
  });

  test('app rendered early: still waits for the animation to end', () => {
    document.getElementById('app')!.append(document.createElement('main'));
    startSplash();
    vi.advanceTimersByTime(1000);
    expect(host()?.classList.contains('sp-out')).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(host()?.classList.contains('sp-out')).toBe(true);
  });

  test('a tap skips at once; the 6 s hard timeout removes an overlay the app never released', () => {
    startSplash();
    host()!.dispatchEvent(new Event('pointerdown'));
    expect(host()?.classList.contains('sp-out')).toBe(true);
    vi.advanceTimersByTime(500);
    expect(host()).toBeNull();
    document.body.innerHTML = '<div id="app"></div><div id="splash"></div>';
    startSplash();
    vi.advanceTimersByTime(6001);
    expect(host()).toBeNull();
  });

  test('149-b: each of 5-12 builds its own DOM; 6 and 7 build no layer images; 12 reads its unit from the strings', () => {
    const shape: Record<number, string> = { 5: '.sp5-plate', 6: '.sp6-slice', 7: '.sp7-coin', 8: 'svg.sp8-line', 9: '.sp9-door', 10: '.sp10-dark', 11: '.sp11-bit', 12: '.sp12-meter b' };
    const count: Record<number, number> = { 5: 6, 6: 12, 7: 1, 8: 1, 9: 2, 10: 1, 11: 20, 12: 1 };
    const imgs: Record<number, number> = { 6: 0, 7: 0 };
    for (let n = 5; n <= 12; n++) {
      document.body.innerHTML = '<div id="app"></div><div id="splash"></div>';
      localStorage.setItem('sf.splash', String(n - 1));
      startSplash();
      expect(host()?.getAttribute('data-n')).toBe(String(n));
      expect(host()?.querySelectorAll(shape[n]!)).toHaveLength(count[n]!);
      expect(host()?.querySelectorAll('img.sp-l')).toHaveLength(imgs[n] ?? 8);
      expect(host()?.querySelector('h1')?.textContent).toBe('SHIELDS FITNESS');
    }
    expect(host()?.querySelector('.sp12-meter b')?.getAttribute('data-unit')).toBe('KG');
  });

  test('149-c: the registry holds 17 in order and the rotation wraps 17 -> 1', () => {
    expect(SPLASH_ANIMS.map((a) => a.n)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
    for (const a of SPLASH_ANIMS) expect(a.ms).toBeLessThanOrEqual(3500);
    localStorage.setItem('sf.splash', '17');
    startSplash();
    expect(host()?.getAttribute('data-n')).toBe('1');
  });

  test('149-c: each of 13-17 builds ONE svg of its own, no layer images of the page, layer files from the app base path', () => {
    const shape: Record<number, string> = { 13: '.sp13-wave', 14: '.sp14-fly', 15: '.sp15-hit', 16: '.sp16-tw', 17: '.sp17-a, .sp17-b' };
    const count: Record<number, number> = { 13: 5, 14: 2, 15: 6, 16: 26, 17: 2 };
    const images: Record<number, number> = { 13: 9, 14: 8, 15: 8, 16: 8, 17: 8 }; // 13 = 8 layers + the jaw's clipped copy of the lion
    const sparks: Record<number, number> = { 13: 0, 14: 20, 15: 60, 16: 30, 17: 10 };
    for (let n = 13; n <= 17; n++) {
      document.body.innerHTML = '<div id="app"></div><div id="splash"></div>';
      localStorage.setItem('sf.splash', String(n - 1));
      startSplash();
      const h = host()!;
      expect(h.getAttribute('data-n')).toBe(String(n));
      expect(h.querySelectorAll('svg.sp-svg')).toHaveLength(1);
      expect(h.querySelectorAll('img.sp-l')).toHaveLength(0);
      expect(h.querySelectorAll(shape[n]!)).toHaveLength(count[n]!);
      expect(h.querySelectorAll('image')).toHaveLength(images[n]!);
      expect(h.querySelectorAll('.sp-sk')).toHaveLength(sparks[n]!);
      for (const im of h.querySelectorAll('image')) expect(im.getAttribute('href')).toMatch(/icons\/splash\/(L|R|ring|lion|crown|s1|s2|s3)\.png$/);
      expect(h.querySelector('h1')?.textContent).toBe('SHIELDS FITNESS');
    }
  });

  test('149-c: 13 has the jaw clip, 15 has 6 spears, 16 has 26 stars and 3 comets', () => {
    localStorage.setItem('sf.splash', '12');
    startSplash();
    expect(host()?.querySelector('#sp13-jaw')).not.toBeNull();
    expect(host()?.querySelector('image[clip-path="url(#sp13-jaw)"]')).not.toBeNull();
    expect(host()?.querySelectorAll('.sp-tooth')).toHaveLength(2);
    document.body.innerHTML = '<div id="app"></div><div id="splash"></div>';
    localStorage.setItem('sf.splash', '14');
    startSplash();
    expect(host()?.querySelectorAll('.sp15-hit')).toHaveLength(6);
    document.body.innerHTML = '<div id="app"></div><div id="splash"></div>';
    localStorage.setItem('sf.splash', '15');
    startSplash();
    expect(host()?.querySelectorAll('.sp16-com')).toHaveLength(3);
    expect(host()?.querySelectorAll('.sp16-tw')).toHaveLength(26);
  });

  test('Classic: no animation, overlay removed, rotation untouched', () => {
    document.documentElement.setAttribute('data-ux-surfaces', 'classic');
    startSplash();
    expect(host()).toBeNull();
    expect(localStorage.getItem('sf.splash')).toBeNull();
  });

  test('Phase 176: the phone\'s reduced-motion setting does not stop the animation, and base.css exempts #splash', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    startSplash();
    expect(host()?.getAttribute('data-n')).toBe('1');
    expect(host()?.querySelectorAll('img.sp-l')).toHaveLength(8);
    expect(localStorage.getItem('sf.splash')).toBe('1');
    const phone = read('src/ui/styles/base.css').match(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*?\n\}/)![0];
    expect(phone).toContain('*:not(:where(#splash, #splash *))::after');
    expect(phone).not.toMatch(/^\s*\*(::before|::after)?\s*[,{]/m);
  });

  test('the app\'s own Motion = Reduced: the still logo, no animation, rotation does not advance', () => {
    document.documentElement.setAttribute('data-motion', 'reduced');
    startSplash();
    expect(host()?.getAttribute('data-n')).toBe('still');
    expect(host()?.querySelectorAll('img.sp-l')).toHaveLength(1);
    expect(host()?.querySelector('img')?.getAttribute('src')).toContain('icons/splash/full.png');
    expect(localStorage.getItem('sf.splash')).toBeNull();
    vi.advanceTimersByTime(7000);
    expect(host()).toBeNull();
  });

  test('storage that throws still gives animation 1 and never breaks the start', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } });
    expect(() => startSplash()).not.toThrow();
    expect(host()?.getAttribute('data-n')).toBe('1');
  });

  test('animation 4 draws on a canvas and its cleanup cancels the frame on exit', () => {
    localStorage.setItem('sf.splash', '3');
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as unknown as CanvasRenderingContext2D); // happy-dom has no 2d context
    const cancel = vi.spyOn(globalThis, 'cancelAnimationFrame');
    startSplash();
    expect(host()?.getAttribute('data-n')).toBe('4');
    expect(host()?.querySelector('canvas.sp4-canvas')).not.toBeNull();
    host()!.dispatchEvent(new Event('pointerdown'));
    vi.advanceTimersByTime(500);
    expect(cancel).toHaveBeenCalled();
  });
});
