import { t } from '../../i18n';

// Phase 149: the opening animations. Each entry builds only its own extra DOM (the layers, title and tagline are common, see player.ts);
// the look lives in splash.css under #splash[data-n="N"]. `ms` = when the last element has finished (the player waits that long, 3.5 s at most).
// Adding an animation = one entry here + its rules in splash.css. The rotation wraps at SPLASH_ANIMS.length.

export interface SplashRun {
  /** The `.sp-logo` box (its position is the logo's place on screen). */
  logo: HTMLElement;
  /** The full-colour logo image URL (base path included). */
  fullUrl: string;
  /** Where extra full-screen elements may go. */
  stage: HTMLElement;
}

export interface SplashAnim {
  /** 1-based number (the rotation order). */
  n: number;
  /** Milliseconds until the animation has ended. */
  ms: number;
  /** Logo layers to build (default: all of LAYERS). `[]` = the animation draws the logo itself (from the full image). */
  layers?: ReadonlyArray<(typeof LAYERS)[number]>;
  /** Extra elements placed before the logo box (full screen effects). */
  outer?: () => HTMLElement[];
  /** Extra elements placed inside the logo box, above the layers. */
  inner?: () => HTMLElement[];
  /** Script-driven part. Returns a cleanup that must stop everything (it runs on tap, timeout and normal end). */
  run?: (ctx: SplashRun) => () => void;
}

/** The logo layers, bottom to top (files in public/icons/splash/). */
export const LAYERS = ['L', 'R', 'ring', 'lion', 'crown', 's1', 's2', 's3'] as const;

function el(tag: string, cls: string, style?: Record<string, string>): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (style) for (const k of Object.keys(style)) e.style.setProperty(k, style[k]!);
  return e;
}

/** 28 sparks round the clash: angle steps of 13 degrees, distance cycling 150..277 px (the approved preview's values). */
export function sparkSpecs(): Array<{ r: number; d: number }> {
  const out: Array<{ r: number; d: number }> = [];
  let v = 150;
  for (let i = 0; i < 28; i++) {
    out.push({ r: i * 13, d: -v });
    v += 47;
    if (v > 277) v -= 130;
  }
  return out;
}

/** 4: the logo's own pixels fly in from all round as gold dust, then the real layers fade in. Canvas; every frame is cancelled on exit. */
function goldDust({ logo, fullUrl, stage }: SplashRun): () => void {
  const canvas = stage.querySelector<HTMLCanvasElement>('canvas.sp4-canvas');
  const g = canvas?.getContext('2d');
  if (!canvas || !g) return () => undefined;
  let raf = 0;
  let dead = false;
  const img = new Image();
  img.onload = () => {
    if (dead) return;
    try {
      const W = innerWidth;
      const H = innerHeight;
      const D = Math.min(devicePixelRatio || 1, 2);
      canvas.width = W * D;
      canvas.height = H * D;
      g.setTransform(D, 0, 0, D, 0, 0);
      const r = logo.getBoundingClientRect();
      const SW = 194;
      const SH = 164;
      const src = document.createElement('canvas');
      src.width = SW;
      src.height = SH;
      const q = src.getContext('2d');
      if (!q) return;
      q.drawImage(img, 0, 0, SW, SH);
      const alpha = q.getImageData(0, 0, SW, SH).data; // alpha only: the colours are copied with drawImage below
      const gold = getComputedStyle(document.documentElement).getPropertyValue('--gold-300').trim() || 'currentColor';
      const P: Array<{ x: number; y: number; px: number; py: number; sx: number; sy: number; d: number; a: number }> = [];
      for (let y = 0; y < SH; y += 2) {
        for (let x = 0; x < SW; x += 2) {
          if ((alpha[(y * SW + x) * 4 + 3] ?? 0) < 150) continue;
          const an = Math.random() * 7;
          const R = Math.max(W, H) * (0.3 + Math.random() * 0.5);
          P.push({ x: r.left + (x / SW) * r.width, y: r.top + (y / SH) * r.height, px: x, py: y, sx: W / 2 + Math.cos(an) * R, sy: H / 2 + Math.sin(an) * R, d: Math.random() * 0.5 + (y / SH) * 0.35, a: (Math.random() - 0.5) * 3 });
        }
      }
      const t0 = performance.now();
      const draw = (now: number) => {
        const t = (now - t0) / 1000;
        g.clearRect(0, 0, W, H);
        g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 2) / 0.6);
        const settled: Array<[typeof P[number], number, number]> = [];
        g.fillStyle = gold;
        for (const p of P) {
          const k = Math.min(1, Math.max(0, (t - p.d) / 1.3));
          const e = 1 - Math.pow(1 - k, 3);
          const s = Math.sin(e * Math.PI) * p.a * 60;
          const X = p.sx + (p.x - p.sx) * e + s;
          const Y = p.sy + (p.y - p.sy) * e - s;
          if (k < 0.9) g.fillRect(X, Y, 2.2, 2.2);
          else settled.push([p, X, Y]);
        }
        for (const [p, X, Y] of settled) g.drawImage(src, p.px, p.py, 2, 2, X, Y, 2.2, 2.2);
        if (t < 2.7 && !dead) raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    } catch {
      /* the dust is decoration: without it the layers still fade in at 2 s */
    }
  };
  img.src = fullUrl;
  return () => {
    dead = true;
    cancelAnimationFrame(raf);
  };
}

/** Parse a small markup string (used for the one inline SVG). */
function fromMarkup(markup: string): HTMLElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = markup;
  return tpl.content.firstElementChild as HTMLElement;
}

/** 5: three plates a side, bottom (tall) to top (short), sliding in on the bar: [side, left/right %, height %, delay s]. */
export function plateSpecs(): Array<{ side: 'left' | 'right'; at: number; h: number; delay: number }> {
  const out: Array<{ side: 'left' | 'right'; at: number; h: number; delay: number }> = [];
  for (const side of ['left', 'right'] as const) [[17, 100, 0.15], [11, 78, 0.4], [6, 56, 0.65]].forEach(([at, h, delay]) => out.push({ side, at: at!, h: h!, delay: delay! }));
  return out;
}

/** 6: twelve horizontal strips of the logo, flying in alternately from the right and the left. */
export function sliceSpecs(): Array<{ clip: string; x: string; delay: number }> {
  return Array.from({ length: 12 }, (_, i) => ({
    clip: `inset(${((i * 100) / 12).toFixed(2)}% 0 ${(((11 - i) * 100) / 12).toFixed(2)}% 0)`,
    x: i % 2 === 0 ? '100vw' : '-100vw',
    delay: Math.round((0.15 + i * 0.08) * 100) / 100,
  }));
}

/** 11: twenty bits thrown up from the impact (x every 22 px, heights cycling 20..126 px: the approved preview's values). */
export function bitSpecs(): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  let v = 20;
  for (let i = 0; i < 20; i++) {
    out.push({ x: -209 + 22 * i, y: -v });
    v += 53;
    if (v > 126) v -= 110;
  }
  return out;
}

// ---------- 13-17: whole-SVG animations (viewBox 582x492 = the layer files; the owner's previews were pages, here each is one <svg> in the logo box) ----------

const svgImg = (name: string, extra = ''): string => `<image href="${import.meta.env.BASE_URL}icons/splash/${name}.png" width="582" height="492"${extra}/>`;
const svgImgs = (names: readonly string[]): string => names.map((n) => svgImg(n)).join('');
const svgWrap = (inner: string): HTMLElement => fromMarkup(`<svg class="sp-svg" viewBox="0 0 582 492">${inner}</svg>`);
/** The thrown spear (fills come from the CSS classes, i.e. tokens). */
const SPEAR = '<g><path class="sp-spear-head" d="M0 0L-62 -19L-48 0L-62 19Z"/><path class="sp-spear-shaft" d="M-52 -5H-572V5H-52Z"/><circle class="sp-spear-shaft" cx="-576" r="11"/></g>';

/** A four-point star of half-size `s` (the previews' path: the waist is 0.3 of the tip). */
export function starPath(s: number): string {
  const k = +(s * 0.3).toFixed(1);
  return `M0 -${s}L${k} -${k}L${s} 0L${k} ${k}L0 ${s}L-${k} ${k}L-${s} 0L-${k} -${k}Z`;
}

/** Ten gold rays bursting from (x, y) at `at` seconds (14, 15, 16, 17). */
export function sparkRing(x: number, y: number, at: number): string {
  let rays = '';
  for (let i = 0; i < 10; i++) rays += `<path class="sp-sk" d="M0 -2H26V2H0Z" style="--a:${i * 36}deg;--t:${at}s"/>`;
  return `<g transform="translate(${x} ${y})">${rays}</g>`;
}

/** 16: the 26 twinkling stars, [x, y] in viewBox units; size cycles 4, 6, 8, 10 and the delay is 0.09 s a star (the approved preview's values). */
export const TWINKLE_AT: ReadonlyArray<readonly [number, number]> = [
  [-40, -70], [97, 19], [234, 108], [371, 197], [508, 286], [-15, 375], [122, 464], [259, -67], [396, 22], [533, 111], [10, 200], [147, 289], [284, 378],
  [421, 467], [558, -64], [35, 25], [172, 114], [309, 203], [446, 292], [583, 381], [60, 470], [197, -61], [334, 28], [471, 117], [608, 206], [85, 295],
];
/** 16: the three comets: [start x, start y, fly-from x, fly-from y, delay s, spark time s]. */
export const COMETS: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [264, 405, -420, -520, 0.3, 0.95],
  [315, 405, 420, -520, 0.55, 1.2],
  [290, 410, 0, -520, 0.85, 1.5],
];
/** 15: the six spears that hit the shield: [angle, delay s, spark x, spark y, spark time s]. */
export const BLOCK_HITS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [15, 0.5, 122, 205, 0.83],
  [165, 0.68, 460, 205, 1.01],
  [55, 0.86, 191, 107, 1.19],
  [125, 1.04, 391, 107, 1.37],
  [-20, 1.22, 127, 310, 1.55],
  [200, 1.4, 455, 310, 1.73],
];

/** 13: the lion roars (head swells, jaw drops, eyes flash, shock rings, the shield quakes). */
function lionRoars(): HTMLElement {
  const waves = [1.2, 1.42, 1.64, 1.86, 2.08].map((d) => `<circle class="sp13-wave" cx="291" cy="250" r="120" style="animation-delay:${d}s"/>`).join('');
  return svgWrap(
    '<clipPath id="sp13-jaw"><polygon points="262,261 320,261 328,284 314,301 291,307 268,301 254,284"/></clipPath>' +
      `<g class="sp13-all">${svgImgs(['L', 'R', 'ring', 's1', 's2', 's3'])}${waves}` +
      `<g class="sp13-head">${svgImgs(['lion', 'crown'])}` +
      '<g class="sp13-mouth"><path class="sp13-gape" d="M262 259Q291 254 320 259L327 285Q291 335 255 285Z"/><path class="sp13-tongue" d="M273 297Q291 272 309 297Q291 308 273 297Z"/><path class="sp-tooth" d="M266 260L272 281L279 260ZM303 260L310 281L316 260Z"/></g>' +
      `<g class="sp13-jaw">${svgImg('lion', ' clip-path="url(#sp13-jaw)"')}<path class="sp-tooth sp13-teeth" d="M270 264L275 249L281 263ZM301 263L307 249L312 264Z"/></g>` +
      '<path class="sp13-eye" d="M248 197Q259 189 273 199Q260 205 248 197ZM334 197Q323 189 309 199Q322 205 334 197Z"/>' +
      '</g></g>',
  );
}

/** 14: two spears fly in from the top corners and strike; the shield zooms in, the page quakes, sparks fly. */
function spearThrow(): HTMLElement {
  const fly = (x: number, rot: number, cls: string) => `<g transform="translate(${x} 7) rotate(${rot})"><g class="${cls}">${SPEAR}</g></g>`;
  return svgWrap(
    `<g class="sp14-all">${fly(7, -140.7, 'sp14-fly')}${fly(575, -39.3, 'sp14-fly sp14-f2')}` +
      `<g class="sp14-real">${svgImgs(['L', 'R'])}</g><g class="sp-lg sp14-sh">${svgImgs(['ring', 'lion', 'crown'])}</g><g class="sp14-st">${svgImgs(['s1', 's2', 's3'])}</g>` +
      `${sparkRing(291, 235, 1.15)}${sparkRing(291, 235, 1.6)}</g>`,
  );
}

/** 15: the shield stands, six spears glance off it one after another, then the spears of the logo appear. */
function shieldBlock(): HTMLElement {
  let hits = '';
  for (const [rot, d, x, y, at] of BLOCK_HITS) {
    hits += `<g transform="translate(291 250) rotate(${rot})"><g class="sp15-hit" style="--d:${d}s"><g transform="translate(-175 0) scale(.55)">${SPEAR}</g></g></g>${sparkRing(x, y, at)}`;
  }
  return svgWrap(`<g class="sp15-all"><g class="sp-lg sp15-core">${svgImgs(['ring', 'lion', 'crown', 's1', 's2', 's3'])}</g>${hits}<g class="sp-lg sp15-real">${svgImgs(['L', 'R'])}</g></g>`);
}

/** 16: stars twinkle, three comets streak in and burst, the logo zooms up. */
function shootingStars(): HTMLElement {
  const stars = TWINKLE_AT.map(([x, y], i) => `<g transform="translate(${x} ${y})"><path class="sp-star sp16-tw" style="animation-delay:${(i * 0.09).toFixed(2)}s" d="${starPath([4, 6, 8, 10][i % 4]!)}"/></g>`).join('');
  const comets = COMETS.map(
    ([x, y, fx, fy, d, at]) =>
      `<g transform="translate(${x} ${y})"><g class="sp16-com" style="--x:${fx}px;--y:${fy}px;--d:${d}s"><path class="sp-star" d="${starPath(34)}"/></g></g>${sparkRing(x, y, at)}`,
  ).join('');
  return svgWrap(`<g class="sp16-all">${stars}<g class="sp-lg sp16-real">${svgImgs(['L', 'R', 'ring', 'lion', 'crown'])}</g><g class="sp16-st">${svgImgs(['s1', 's2', 's3'])}</g>${comets}</g>`);
}

/** 17: two spears twirl in (three turns each), the real logo flips in where they land. */
function spearTwirl(): HTMLElement {
  const arm = (x: number, rot: number, cls: string) => `<g transform="translate(${x} 7) rotate(${rot})"><g class="${cls}">${SPEAR}</g></g>`;
  return svgWrap(
    `<g class="sp17-all">${arm(7, -140.7, 'sp17-a')}${arm(575, -39.3, 'sp17-b')}` +
      `<g class="sp17-real">${svgImgs(['L', 'R'])}</g><g class="sp-lg sp17-sh">${svgImgs(['ring', 'lion', 'crown'])}</g><g class="sp-lg sp17-st">${svgImgs(['s1', 's2', 's3'])}</g>${sparkRing(291, 250, 1.5)}</g>`,
  );
}

export const SPLASH_ANIMS: SplashAnim[] = [
  {
    n: 1,
    ms: 2800,
    outer: () => [el('div', 'sp1-flash')],
    inner: () => sparkSpecs().map((s) => el('i', 'sp1-spark', { '--r': `${s.r}deg`, '--d': `${s.d}px` })),
  },
  { n: 2, ms: 3100, inner: () => [el('div', 'sp-fx sp2-shine')] },
  { n: 3, ms: 3400, inner: () => [1.85, 2.05, 2.25].map((d) => el('i', 'sp3-wave', { 'animation-delay': `${d}s` })) },
  { n: 4, ms: 3200, outer: () => [el('canvas', 'sp4-canvas')], run: goldDust },
  {
    n: 5,
    ms: 3100,
    inner: () => {
      const bar = el('div', 'sp5-bar');
      for (const s of plateSpecs()) bar.append(el('i', 'sp5-plate', { [s.side]: `${s.at}%`, height: `${s.h}%`, '--x': s.side === 'left' ? '-60vw' : '60vw', 'animation-delay': `${s.delay}s` }));
      return [bar];
    },
  },
  { n: 6, ms: 2400, layers: [], inner: () => sliceSpecs().map((s) => el('i', 'sp6-slice', { 'clip-path': s.clip, '--x': s.x, 'animation-delay': `${s.delay}s` })) },
  { n: 7, ms: 2900, layers: [], outer: () => [el('div', 'sp7-halo')], inner: () => [el('i', 'sp7-coin')] },
  {
    n: 8,
    ms: 3100,
    outer: () => [
      fromMarkup(
        '<svg class="sp8-line" viewBox="0 0 400 100" preserveAspectRatio="none"><clipPath id="sp8-clip"><rect class="sp8-wipe" width="400" height="100"/></clipPath><path clip-path="url(#sp8-clip)" d="M0 50H90L105 38L118 50H150L165 8L185 94L202 50H240L255 30L272 50H400"/></svg>',
      ),
    ],
  },
  { n: 9, ms: 2400, outer: () => [el('i', 'sp9-door sp9-door-l'), el('i', 'sp9-door sp9-door-r')] },
  { n: 10, ms: 2900, outer: () => [el('i', 'sp10-dark')] },
  {
    n: 11,
    ms: 2000,
    inner: () => [el('i', 'sp11-floor'), ...bitSpecs().map((b) => el('i', 'sp11-bit', { '--x': `${b.x}px`, '--y': `${b.y}px` }))],
  },
  {
    n: 12,
    ms: 3200,
    inner: () => {
      const meter = el('div', 'sp12-meter');
      const num = el('b', '');
      num.setAttribute('data-unit', t('splash.unit'));
      meter.append(num);
      return [meter];
    },
  },
  // 13-17 draw the whole logo themselves as one inline SVG (their own <image> layers), so the player builds no layer images for them.
  { n: 13, ms: 3500, layers: [], inner: () => [lionRoars()] },
  { n: 14, ms: 3400, layers: [], inner: () => [spearThrow()] },
  { n: 15, ms: 3400, layers: [], inner: () => [shieldBlock()] },
  { n: 16, ms: 3400, layers: [], inner: () => [shootingStars()] },
  { n: 17, ms: 3400, layers: [], inner: () => [spearTwirl()] },
];
