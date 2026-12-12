// Phase 140-a: the pure tab-bar look decision, the probe average and the cached probe record.
import { describe, expect, it } from 'vitest';
import { averageFrameMs, decideTier, parseTabMotion, usableProbe, PROBE_MAX_AGE_MS, type TabTierInputs } from '../../src/shared/tabMotion';

const base: TabTierInputs = { setting: 'auto', reducedMotion: false, premiumMotion: true, batterySaver: false, deviceMemory: 8, hardwareConcurrency: 8, probeAvgMs: 16.7 };
const d = (o: Partial<TabTierInputs>) => decideTier({ ...base, ...o });

describe('decideTier (Auto)', () => {
  it('high memory, many cores, smooth probe -> liquid', () => expect(d({})).toBe('liquid'));
  it('low memory -> light', () => expect(d({ deviceMemory: 2 })).toBe('light'));
  it('few cores -> light', () => expect(d({ hardwareConcurrency: 4 })).toBe('light'));
  it('no deviceMemory (iPhone) relies on the probe', () => {
    expect(d({ deviceMemory: undefined })).toBe('liquid');
    expect(d({ deviceMemory: undefined, probeAvgMs: 28 })).toBe('light');
  });
  it('battery saver -> light', () => expect(d({ batterySaver: true })).toBe('light'));
  it('slow probe -> light; exactly 20 ms is still liquid', () => {
    expect(d({ probeAvgMs: 21 })).toBe('light');
    expect(d({ probeAvgMs: 20 })).toBe('liquid');
  });
  it('probe not run yet -> light (safe), upgraded when it reports', () => expect(d({ probeAvgMs: undefined })).toBe('light'));
});

describe('decideTier (accessibility and manual)', () => {
  it('reduced motion and Classic motion are always off, even for a manual Liquid', () => {
    expect(d({ reducedMotion: true })).toBe('off');
    expect(d({ reducedMotion: true, setting: 'liquid' })).toBe('off');
    expect(d({ premiumMotion: false, setting: 'light' })).toBe('off');
  });
  it('manual choices beat the device checks', () => {
    const weak = { deviceMemory: 1, batterySaver: true, probeAvgMs: 50 };
    expect(d({ ...weak, setting: 'liquid' })).toBe('liquid');
    expect(d({ ...weak, setting: 'light' })).toBe('light');
    expect(d({ setting: 'off' })).toBe('off');
    expect(d({ setting: 'light' })).toBe('light');
  });
});

describe('probe helpers', () => {
  it('averageFrameMs', () => {
    expect(averageFrameMs([0, 16, 32, 48])).toBeCloseTo(16);
    expect(averageFrameMs([0, 10])).toBeUndefined();
    expect(averageFrameMs([])).toBeUndefined();
  });
  it('usableProbe keeps fresh sane records only', () => {
    const now = 1_000_000_000_000;
    expect(usableProbe({ avgMs: 17, at: now - 1000 }, now)).toEqual({ avgMs: 17, at: now - 1000 });
    expect(usableProbe({ avgMs: 17, at: now - PROBE_MAX_AGE_MS - 1 }, now)).toBeUndefined();
    expect(usableProbe({ avgMs: 0, at: now }, now)).toBeUndefined();
    expect(usableProbe({ avgMs: 'x', at: now }, now)).toBeUndefined();
    expect(usableProbe(null, now)).toBeUndefined();
    expect(usableProbe({ avgMs: 17, at: now + 10 * 60_000 }, now)).toBeUndefined();
  });
  it('parseTabMotion falls back to auto', () => {
    expect(parseTabMotion('light')).toBe('light');
    expect(parseTabMotion('nope')).toBe('auto');
    expect(parseTabMotion(undefined)).toBe('auto');
  });
});
