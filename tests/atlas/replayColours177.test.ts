import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flatBands, replayLook, type SeqStep } from '../../src/atlas/recapSequence';
import type { MuscleStop } from '../../src/shared/recapPlayer';

const stop = (id: string, share: number, sets: number) => ({ id, share, sets }) as MuscleStop;
const step = (kind: SeqStep['kind'], units: string[] = [], more: Partial<SeqStep> = {}): SeqStep => ({ kind, units, startMs: 0, ms: 1, ...more });

describe('Phase 177 replay colours', () => {
  const chest = stop('lower_chest', 0.31, 4);
  const delts = stop('front_delts', 0.2, 3);
  const abs = stop('abs', 0, 3);
  const recap = { stops: [chest, delts, abs], grouped: null };
  const steps = [step('overview'), step('stop', ['pec'], { stop: chest }), step('stop', ['delt'], { stop: delts }), step('stop', ['pec'], { stop: abs }), step('untouched', ['calf']), step('summary')];
  const look = (i: number) => replayLook(steps, i, ['pec', 'delt'], (s) => s.units);

  it('follows the frozen step table', () => {
    expect(look(0)).toEqual({ now: ['pec', 'delt'], earlier: [] });
    expect(look(1)).toEqual({ now: ['pec'], earlier: [] });
    expect(look(2)).toEqual({ now: ['delt'], earlier: ['pec'] });
    expect(look(3)).toEqual({ now: ['pec'], earlier: ['delt'] }); // a shared unit shows gold
    expect(look(4)).toEqual({ now: [], earlier: ['pec', 'delt'] });
    expect(look(5)).toEqual({ now: ['pec', 'delt'], earlier: [] });
  });
  it('Premium flat figure: 5 = now, 1 = earlier', () => {
    expect(flatBands(recap, steps, 2, true)).toEqual({ lower_chest: 1, front_delts: 5 });
  });
  it('F4b (Classic): a zero-share muscle never outshines a loaded one; sets still count with no kg', () => {
    expect(flatBands(recap, steps, 0, false)).toEqual({ lower_chest: 5, front_delts: 3, abs: 1 });
    expect(flatBands({ stops: [stop('abs', 0, 4), stop('lats', 0, 2)], grouped: null }, steps, 0, false)).toEqual({ abs: 5, lats: 3 });
  });
  it('the token and both renderers use it', () => {
    expect(readFileSync('src/ui/styles/tokens.css', 'utf8')).toContain('--atlas-done: #8c6650');
    expect(readFileSync('src/atlas/scene.ts', 'utf8')).toContain("token('--atlas-done')");
  });
});
