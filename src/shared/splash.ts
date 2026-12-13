// Phase 149: which opening animation shows next. Pure: the caller reads and writes the stored number.

/** localStorage key holding the number of the animation shown last (a device convenience, never synced). */
export const SPLASH_STORE_KEY = 'sf.splash';

/** The animation after `last` (1-based), wrapping to 1. Anything that is not a whole number in 1..count-1 gives 1. */
export function nextSplash(last: unknown, count: number): number {
  if (!Number.isInteger(count) || count < 1) return 1;
  const n = typeof last === 'string' ? Number(last) : last;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n >= count) return 1;
  return n + 1;
}
