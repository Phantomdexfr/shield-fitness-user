// Bodyweight ladders (Phase 120-a). Squats, lunges, bridges and bodyweight rows had no ladder, so those sets coloured nothing.
// Like core.ts these are app-code additions (the contract files are not touched) and every number is our own estimate, so
// calibration.ts caps them at Diamond. Push-up variants join the published `push_up` ladder. Pure.
//
// `factor` divides the estimate (engines.md 26.4): below 1 = a harder variation, above 1 = an easier one.
// Band, ball-throw, plyometric and hold exercises are left out on purpose: they never get a kg strength value.

import type { Ladder, LadderMapRow } from './ladders';

const L = (ladderId: string, name: string, bwFraction: number, anchorM: number, anchorF: number, muscles: Record<string, number>): Ladder => ({
  ladderId, name, kind: 'bodyweight', bwFraction, anchorM, anchorF, refBwM: 80, refBwF: 60, muscles, source: 'estimate',
});

export const BW_LADDERS: readonly Ladder[] = [
  L('bw_squat', 'Bodyweight squat (plus added load)', 0.7, 2.5, 2.0, { quads: 1.0, glutes: 0.8, quads_lower: 0.7, adductors: 0.6, hamstrings: 0.3 }),
  L('bw_lunge', 'Lunge and split squat (bodyweight plus added load)', 0.75, 2.3, 1.85, { quads: 1.0, glutes: 0.9, quads_lower: 0.6, adductors: 0.5, abductors: 0.3, hamstrings: 0.3 }),
  L('glute_bridge', 'Glute bridge (bodyweight plus added load)', 0.6, 2.99, 2.45, { glutes: 1.0, hamstrings: 0.4, abductors: 0.4, adductors: 0.3 }),
  L('bw_row', 'Bodyweight row (inverted or suspension)', 0.6, 1.6, 1.1, { back: 1.0, rhomboids_teres: 0.9, lats: 0.8, mid_lower_traps: 0.7, rear_delts: 0.5, biceps: 0.5, forearms: 0.3 }),
];

const rows = (ladderId: string, list: ReadonlyArray<readonly [string, number]>): LadderMapRow[] =>
  list.map(([slug, factor]) => ({ slug, ladderId, factor, loadMode: 'bodyweight' }));

export const BW_MAP: readonly LadderMapRow[] = [
  ...rows('push_up', [
    ['archer-push-up', 0.7], ['typewriter-push-up', 0.75], ['pseudo-planche-push-up', 0.75], ['medicine-ball-single-hand-push-up', 0.85],
    ['spiderman-push-up', 0.9], ['staggered-hand-push-up', 0.95], ['t-push-up', 0.95],
  ]),
  ...rows('bw_squat', [
    ['bodyweight-squat', 1], ['prisoner-squat', 1], ['narrow-stance-squat', 1], ['squat-pulse', 1], ['squat-to-calf-raise', 1],
    ['balance-trainer-squat', 1], ['soft-box-squat', 1.1], ['stability-ball-wall-squat', 1.1], ['suspension-assisted-squat', 1.3],
    ['pistol-squat-assisted', 0.85], ['cossack-squat', 0.8], ['skater-squat', 0.7], ['shrimp-squat', 0.65], ['pistol-squat', 0.6],
  ]),
  ...rows('bw_lunge', [
    ['forward-lunge', 1], ['bodyweight-reverse-lunge', 1], ['bodyweight-walking-lunge', 1], ['bodyweight-split-squat', 1],
    ['curtsy-lunge', 1], ['lateral-lunge', 1], ['lunge-pulse', 1], ['reverse-lunge-to-knee-drive', 1], ['box-step-up', 1],
    ['balance-trainer-reverse-lunge', 0.95], ['suspension-reverse-lunge', 0.95], ['suspension-split-squat', 0.95],
  ]),
  ...rows('glute_bridge', [
    ['glute-bridge', 1], ['stability-ball-glute-bridge', 0.95], ['stability-ball-hip-thrust', 0.95], ['bodyweight-hip-thrust-bench', 0.9],
    ['suspension-hip-bridge', 0.9], ['hamstring-bridge-walkout', 0.85], ['single-leg-glute-bridge-march', 0.75], ['single-leg-hip-thrust', 0.6],
  ]),
  ...rows('bw_row', [['suspension-row', 1], ['smith-machine-inverted-row', 1], ['suspension-single-arm-row', 0.6]]),
];

/** Assisted machines rank on the parent ladder with the load actually lifted: bodyweight share minus assist (Phase 120-b). */
export const ASSISTED_MAP: readonly LadderMapRow[] = ([['assisted-pull-up', 'pull_up'], ['assisted-chin-up', 'chin_up'], ['assisted-dip', 'dip']] as const)
  .map(([slug, ladderId]) => ({ slug, ladderId, factor: 1, loadMode: 'assisted' }));
