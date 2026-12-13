/** Phase 145-a: sizing for one-line stat tile text (docs/MILESTONE_15_PLAN.md 3.4). Pure: no DOM, no clock; `measure` is injected.
 *  A tile label and a tile number each sit on ONE line. They shrink one step at a time; the number then switches to a compact
 *  Indian form; nothing wraps, nothing breaks in the middle of a number, nothing gets "...". */
import { fitStep, type Measure } from './fitText';

/** Number sizes, largest to smallest (the last one is the floor). Normal tile and large (hero) tile. */
export const NUM_STEPS: readonly number[] = [28, 24, 22, 20, 18];
export const NUM_STEPS_LARGE: readonly number[] = [40, 34, 30, 26, 22, 20, 18];
/** Label sizes: 14 px, then 13 and 12 for the longest labels; below that the short label is used. */
export const LABEL_STEPS: readonly number[] = [14, 13, 12];

const nfFull = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const trim = (n: number): string => String(Number(n.toFixed(2)));

/** [A-P145.1] The compact form, used only when the full number does not fit at the smallest size.
 *  Indian units: 1,00,000 and up is lakh, 1,00,00,000 and up is crore; below a lakh the number is shown in full (it fits or the
 *  tile is too narrow for any form). Two decimals at most, trailing zeros dropped: 158870 -> "1.59 lakh", 1234567 -> "12.35 lakh",
 *  123456789 -> "12.35 crore". The sign is kept. Not a number gives "". */
export function compactIndian(v: number): string {
  if (!Number.isFinite(v)) return '';
  const a = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (a >= 1e7) return `${sign}${trim(a / 1e7)} crore`;
  if (a >= 1e5) return `${sign}${trim(a / 1e5)} lakh`;
  return nfFull.format(v);
}

export interface NumberFit {
  px: number;
  /** The text to show: the full number, or its compact form when the full one did not fit at the floor. */
  text: string;
  compact: boolean;
  /** False only when even the compact form is wider than the slot at the floor (the text is still not cut or wrapped). */
  fits: boolean;
}

/** The largest step at which `full` fits on one line; if none does, the compact form at the largest step that fits it. `extraPx` is
 *  the room the unit takes beside the number (the unit is measured by the caller). */
export function fitNumber(full: string, compact: string, o: { width: number; steps: readonly number[]; measure: Measure; extraPx?: number }): NumberFit {
  const width = o.width > 0 ? o.width - (o.extraPx ?? 0) : 0;
  const a = fitStep(full, { width, lines: 1, steps: o.steps, measure: o.measure });
  // a single token wider than the slot reports more than one line; one line is the only thing that fits
  if (a.fits) return { px: a.px, text: full, compact: false, fits: true };
  if (compact.length === 0 || compact === full) return { px: a.px, text: full, compact: false, fits: false };
  const b = fitStep(compact, { width, lines: 1, steps: o.steps, measure: o.measure });
  return { px: b.px, text: compact, compact: true, fits: b.fits };
}

export interface LabelFit {
  px: number;
  text: string;
  /** True when the short label was used. */
  short: boolean;
  fits: boolean;
}

/** The label on one line: the long label at 14 px, then 13, then 12; if still too wide the short label by the same steps. With no short
 *  label the long one is kept at the smallest step (never wrapped, never cut). */
export function fitLabel(label: string, short: string | undefined, o: { width: number; measure: Measure }): LabelFit {
  const a = fitStep(label, { width: o.width, lines: 1, steps: LABEL_STEPS, measure: o.measure });
  if (a.fits) return { px: a.px, text: label, short: false, fits: true };
  if (short && short !== label) {
    const b = fitStep(short, { width: o.width, lines: 1, steps: LABEL_STEPS, measure: o.measure });
    return { px: b.px, text: short, short: true, fits: b.fits };
  }
  return { px: a.px, text: label, short: false, fits: false };
}
