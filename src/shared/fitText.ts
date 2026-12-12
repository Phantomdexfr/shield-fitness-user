/** Phase 136-a: fit-to-width sizing for fixed-size slots (docs/MILESTONE_14_PLAN.md 3.1). Pure: no DOM, no clock.
 *  A slot has a fixed number of lines. The text shrinks one step at a time (never below the floor, 14 px), then wraps to the next
 *  line of the slot. It is never cut and never gets "...". `measure` is injected (the UI hook gives a real canvas measure). */
export type Measure = (text: string, px: number) => number;

export const FLOOR_PX = 14;
/** Exercise name slot: two lines, 20 px down to the floor. */
export const NAME_STEPS: readonly number[] = [20, 18, 16, 15, 14];
/** One-line info rows (muscles, Last): 15 px down to the floor. */
export const LINE_STEPS: readonly number[] = [15, 14];

/** A rough measure (average glyph width as a fraction of the font size) for tests and for the first paint before a real measure exists. */
export function estimateMeasure(avgEm = 0.56): Measure {
  return (text, px) => text.length * px * avgEm;
}

/** Greedy word wrap: how many lines `text` needs at `px` in `widthPx`. A single word wider than a line breaks anywhere (last resort only). */
export function wrapLines(text: string, widthPx: number, px: number, measure: Measure): number {
  if (widthPx <= 0) return 1;
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 1;
  const space = measure(' ', px);
  let lines = 1;
  let used = 0;
  for (const w of words) {
    const wl = measure(w, px);
    if (wl > widthPx) {
      // a word longer than a whole line: starts on a fresh line unless the line is empty, then spreads over ceil(wl / width) lines
      if (used > 0) lines += 1;
      const extra = Math.ceil(wl / widthPx);
      lines += extra - 1;
      used = wl - (extra - 1) * widthPx;
      continue;
    }
    if (used === 0) used = wl;
    else if (used + space + wl <= widthPx) used += space + wl;
    else {
      lines += 1;
      used = wl;
    }
  }
  return lines;
}

export interface FitOpts {
  /** Width of the slot in px. 0 or less means "not measured yet": the largest step is used. */
  width: number;
  /** How many lines the slot holds. */
  lines: number;
  /** Font sizes from largest to smallest; the last one is the floor. */
  steps: readonly number[];
  measure: Measure;
}
export interface Fit {
  px: number;
  /** Lines the text needs at `px`. */
  lines: number;
  /** True when the text fits the slot at `px`. False only when even the floor step needs more lines than the slot has. */
  fits: boolean;
}

/** The largest step at which the text fits the slot's lines. If none does, the floor step with fits = false (never cut). */
export function fitStep(text: string, o: FitOpts): Fit {
  const first = o.steps[0] ?? FLOOR_PX;
  if (o.width <= 0) return { px: first, lines: 1, fits: true };
  let last: Fit = { px: first, lines: 1, fits: false };
  for (const px of o.steps) {
    const lines = wrapLines(text, o.width, px, o.measure);
    last = { px, lines, fits: lines <= o.lines };
    if (last.fits) return last;
  }
  return last;
}

export interface PartsFit extends Fit {
  /** The text that is shown: the parts joined by `sep`. */
  text: string;
  /** How many parts are shown (the trailing ones are dropped only when the floor step still does not fit). */
  shown: number;
}

/** Like fitStep for a list of parts joined by `sep` (muscles, "Last ... from Back day"). When even the floor step does not fit, whole
 *  trailing parts are dropped (never half a word, never "..."), but never the first one. */
export function fitParts(parts: readonly string[], sep: string, o: FitOpts): PartsFit {
  const keep = parts.filter((p) => p.length > 0);
  for (let n = keep.length; n >= 1; n--) {
    const text = keep.slice(0, n).join(sep);
    const f = fitStep(text, o);
    if (f.fits || n === 1) return { ...f, text, shown: n };
  }
  return { px: o.steps[0] ?? FLOOR_PX, lines: 1, fits: true, text: '', shown: 0 };
}
