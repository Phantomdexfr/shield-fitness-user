// Phase 140-a (DOM side of src/shared/tabMotion.ts): reads the device, runs the frame probe once, and sets `data-tab-look` on <html>
// (liquid | light | off). Premium CSS and the TabBar read that attribute. Safe to call twice.
import { onPrefChange, readPref } from '../data/repos/prefs';
import { onUxChange, readUx } from '../data/repos/ux';
import { readTabProbe, writeTabProbe } from '../data/repos/tabProbe';
import { lowPowerReasons } from '../atlas/logic';
import { readPowerEnv, reducedMotion } from '../atlas/env';
import { styleOf } from '../shared/ux';
import { PROBE_FRAMES, PROBE_SLOW_MS, TRANSITION_MEASURE_MS, averageFrameMs, decideTier, nextSlowRun, parseTabMotion, shouldFallBack, type TabMotionSetting } from '../shared/tabMotion';

let started = false;
let setting: TabMotionSetting = 'auto';
let motionReduced = false;
let premiumMotion = true;
let batterySaver = false;
let probeAvgMs: number | undefined;
let slowRun = 0;

function apply(): void {
  if (typeof document === 'undefined') return;
  const n = navigator as Navigator & { deviceMemory?: number };
  const tier = decideTier({
    setting,
    reducedMotion: motionReduced || reducedMotion(),
    premiumMotion,
    batterySaver,
    deviceMemory: n.deviceMemory,
    hardwareConcurrency: n.hardwareConcurrency,
    probeAvgMs,
  });
  document.documentElement.dataset.tabLook = tier;
}

/** About 30 frames after first paint. Resolves to the average frame time, or undefined when the tab is hidden or rAF is missing. */
function runProbe(): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function' || document.visibilityState === 'hidden') return resolve(undefined);
    const stamps: number[] = [];
    const tick = (ts: number) => {
      if (document.visibilityState === 'hidden') return resolve(undefined);
      stamps.push(ts);
      if (stamps.length >= PROBE_FRAMES) return resolve(averageFrameMs(stamps));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export async function startTabMotion(): Promise<void> {
  if (started) return;
  started = true;
  const [s, motion, ux, power, cached] = await Promise.all([
    readPref('appearance.tabMotion'),
    readPref('appearance.motion'),
    readUx(),
    readPowerEnv(),
    readTabProbe(Date.now()),
  ]);
  setting = parseTabMotion(s);
  motionReduced = motion === 'reduced';
  premiumMotion = styleOf(ux.motion) === 'premium';
  batterySaver = lowPowerReasons(power).some((r) => r === 'battery' || r === 'save-data');
  probeAvgMs = cached?.avgMs;
  apply();
  onPrefChange((k, v) => {
    if (k === 'appearance.tabMotion') setting = parseTabMotion(v);
    else if (k === 'appearance.motion') motionReduced = v === 'reduced';
    else return;
    apply();
  });
  onUxChange((u) => {
    premiumMotion = styleOf(u.motion) === 'premium';
    apply();
  });
  if (!cached) {
    // After first paint, so the probe does not time the app's own start-up.
    setTimeout(() => {
      void runProbe().then((avg) => {
        if (avg === undefined) return;
        probeAvgMs = avg;
        void writeTabProbe({ avgMs: avg, at: Date.now() });
        apply();
      });
    }, 1500);
  }
}

/** Phase 140-b: time the blob's travel after a tab change under the Liquid look. Two slow ones in a row make Auto fall back to Light for good
 *  (cached like a failed probe). A manual Liquid is never overridden: the person chose it. */
export function watchTransition(): void {
  if (typeof requestAnimationFrame !== 'function' || document.documentElement.dataset.tabLook !== 'liquid' || setting !== 'auto') return;
  const stamps: number[] = [];
  const t0 = performance.now();
  const tick = (ts: number) => {
    if (document.visibilityState === 'hidden') return;
    stamps.push(ts);
    if (performance.now() - t0 < TRANSITION_MEASURE_MS) return void requestAnimationFrame(tick);
    slowRun = nextSlowRun(slowRun, averageFrameMs(stamps));
    if (shouldFallBack(slowRun)) {
      slowRun = 0;
      probeAvgMs = Math.max(averageFrameMs(stamps) ?? 0, PROBE_SLOW_MS + 1);
      void writeTabProbe({ avgMs: probeAvgMs, at: Date.now() });
      apply();
    }
  };
  requestAnimationFrame(tick);
}
