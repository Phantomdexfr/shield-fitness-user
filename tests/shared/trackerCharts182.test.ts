// Phase 182: chart data for no history, one week and many weeks, and the three Customise switches.
import { describe, expect, it } from 'vitest';
import { topTrend, volumeLine, type TrackSession, type TrackWeek } from '../../src/shared/tracker';
import { parseTrackerView } from '../../src/data/repos/tracker';

const ses = (volume: number, reps: number, loadKg: number): TrackSession => ({
  id: 'x', day: '2026-11-02', sets: 1, reps, volume, minutes: 1, skipped: [], per: {},
  tops: [{ key: 'bench', ref: 'bench', assisted: false, weightKg: loadKg, loadKg, reps, seconds: 0 }],
});
const week = (from: string, ...sessions: TrackSession[]): TrackWeek => ({ from, to: from, deload: false, sessions });

describe('tracker chart data', () => {
  it('no history: no points and no line', () => {
    expect(volumeLine([])).toMatchObject({ points: [], done: 0 });
    expect(topTrend([], 'bench')).toEqual([]);
  });
  it('one week: one point, too few for a trend', () => {
    expect(volumeLine([week('2026-11-02', ses(500, 10, 50))]).done).toBe(1);
  });
  it('many weeks: best workout per week, a missed week is a gap', () => {
    const weeks = [week('2026-11-02', ses(500, 10, 50), ses(450, 9, 55)), week('2026-11-09'), week('2026-11-16', ses(600, 10, 60))];
    expect(volumeLine(weeks)).toEqual({ by: 'volume', done: 2, points: [{ x: '2026-11-02', y: 500 }, { x: '2026-11-09', y: null }, { x: '2026-11-16', y: 600 }] });
    expect(topTrend(weeks, 'bench')).toEqual([55, 60]);
  });
  it('without weights it counts reps', () => {
    const weeks = [week('2026-11-02', ses(0, 8, 0)), week('2026-11-09', ses(0, 12, 0))];
    expect(volumeLine(weeks)).toMatchObject({ by: 'reps', points: [{ y: 8 }, { y: 12 }] });
    expect(topTrend(weeks, 'bench')).toEqual([8, 12]);
  });
  it('stores only what is hidden, so an older saved view shows the new charts', () => {
    expect(parseTrackerView({ show: ['top'] }).hide).toBeUndefined();
    expect(parseTrackerView({ hide: ['map', 'x'] }).hide).toEqual(['map']);
  });
});
