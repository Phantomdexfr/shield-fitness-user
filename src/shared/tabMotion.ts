// Phase 140-a: which look the Premium tab bar uses. Pure: no DOM, no clock, no storage (the caller passes what it read).
// Three looks (docs/MILESTONE_14_PLAN.md 3.8): 'liquid' (gold blob, goo filter, built in 140-b), 'light' (gold pill moved by transform, no filter), 'off' (the Phase 99 line).

export type TabMotionSetting = 'auto' | 'liquid' | 'light' | 'off';
export type TabTier = 'liquid' | 'light' | 'off';
export const TAB_MOTION_SETTINGS: readonly TabMotionSetting[] = ['auto', 'liquid', 'light', 'off'];

/** About 30 animation frames are timed once after first paint. */
export const PROBE_FRAMES = 30;
/** An average frame time above this means the device cannot keep the Liquid look smooth. */
export const PROBE_SLOW_MS = 20;
/** A cached probe result is trusted for this long, then measured again. */
export const PROBE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** deviceMemory (GB) at or below this, or this many cores or fewer, counts as a weak device in Auto. */
export const LOW_MEMORY_GB = 2;
export const LOW_CORES = 4;

export function parseTabMotion(v: unknown): TabMotionSetting {
  return typeof v === 'string' && (TAB_MOTION_SETTINGS as readonly string[]).includes(v) ? (v as TabMotionSetting) : 'auto';
}

export interface TabTierInputs {
  setting: TabMotionSetting;
  /** OS "reduce motion" OR the app's Motion setting is Reduced. */
  reducedMotion: boolean;
  /** ux.motion is Premium. Classic motion means no tab-bar effect. */
  premiumMotion: boolean;
  /** Battery saver / low power / data saver (from `lowPowerReasons`). */
  batterySaver: boolean;
  /** `navigator.deviceMemory`; absent on iPhone Safari and Firefox. */
  deviceMemory?: number;
  hardwareConcurrency?: number;
  /** Average frame time of the probe in ms, or undefined when it has not run (or could not). */
  probeAvgMs?: number;
}

/** The look to use. Reduced motion and Classic motion always win, even over a manual Liquid; a manual Light / Off / Liquid wins over the device checks. */
export function decideTier(i: TabTierInputs): TabTier {
  if (i.reducedMotion || !i.premiumMotion) return 'off';
  if (i.setting === 'off') return 'off';
  if (i.setting === 'light') return 'light';
  if (i.setting === 'liquid') return 'liquid';
  // Auto: Liquid only on a device that shows no sign of being weak AND has measured smooth.
  if (i.batterySaver) return 'light';
  if (i.deviceMemory !== undefined && i.deviceMemory <= LOW_MEMORY_GB) return 'light';
  if (i.hardwareConcurrency !== undefined && i.hardwareConcurrency <= LOW_CORES) return 'light';
  if (i.probeAvgMs === undefined) return 'light'; // not measured yet: the safe look, upgraded when the probe reports
  return i.probeAvgMs > PROBE_SLOW_MS ? 'light' : 'liquid';
}

/** Average gap between frame timestamps (ms). Needs at least 3 stamps; otherwise undefined. */
export function averageFrameMs(stamps: readonly number[]): number | undefined {
  if (stamps.length < 3) return undefined;
  const gaps: number[] = [];
  for (let k = 1; k < stamps.length; k++) gaps.push(stamps[k]! - stamps[k - 1]!);
  return gaps.reduce((a, b) => a + b, 0) / gaps.length;
}

export interface ProbeRecord {
  avgMs: number;
  /** When it was measured (ms since epoch). */
  at: number;
}

/** A cached record is used while it is fresh and sane; otherwise the probe runs again. */
export function usableProbe(rec: unknown, now: number): ProbeRecord | undefined {
  if (!rec || typeof rec !== 'object') return undefined;
  const { avgMs, at } = rec as Partial<ProbeRecord>;
  if (typeof avgMs !== 'number' || typeof at !== 'number' || !Number.isFinite(avgMs) || !Number.isFinite(at) || avgMs <= 0) return undefined;
  if (now - at > PROBE_MAX_AGE_MS || at > now + 60_000) return undefined;
  return { avgMs, at };
}

/** Phase 140-b: the Liquid look watches its own tab changes. This many slow ones IN A ROW switch Auto back to Light (and the result is remembered). */
export const FALLBACK_SLOW_RUN = 2;
/** How long a tab change is timed (ms): the length of the blob's travel. */
export const TRANSITION_MEASURE_MS = 360;

/** The slow-run counter after one more measured transition: a slow one adds 1, a smooth one (or no measurement) resets it. */
export function nextSlowRun(run: number, avgMs: number | undefined): number {
  if (avgMs === undefined) return 0;
  return avgMs > PROBE_SLOW_MS ? run + 1 : 0;
}
export const shouldFallBack = (run: number): boolean => run >= FALLBACK_SLOW_RUN;

/** The finger's sideways offset as a share of a tab (-1..1 pages): negative offset (swipe left, next tab) gives a positive share. */
export function dragShare(offsetPx: number, widthPx: number): number {
  if (!(widthPx > 0) || !Number.isFinite(offsetPx)) return 0;
  return Math.max(-1, Math.min(1, -offsetPx / widthPx));
}
