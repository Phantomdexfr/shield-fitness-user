// Phase 130-b: gathers what `buildRecap` (Phase 129) needs from the device. Read-only.
import { listSessions } from './sessions';
import { exercisesRepo, listCustomExercises } from './exercises';
import { loadEntries } from './body';
import { activeRoutine } from './schedule';
import { readPref } from './prefs';
import { getBadges, getMuscles, getSetupOptions, getVariationShift } from '../../dataset/loader';
import { buildTaxonomy } from '../../shared/muscles';
import { rowsToWeights, type MapRowTuple } from '../../shared/weights';
import { buildRecap, type Recap, type RecapExercise, type RecapKind, type RecapScope } from '../../shared/recapPlayer';
import { refId } from '../../shared/session';
import { classOf } from '../../shared/pocket';
import { isTimedSlug } from '../../shared/timed';
import { isAssistedSlug } from '../../shared/loadModel';
import { parseBadgeData, withCore } from '../../shared/badges';
import { parseSetupData, setupWeights } from '../../pages/exercise/setupModel';
import type { Setup } from '../../shared/setup';

const ROLE: Record<string, string> = { primary: 'p', secondary: 's', stabiliser: 't' };
const EMPH: Record<string, string> = { high: 'h', medium: 'm', low: 'l' };

export interface RecapPlayerData {
  recap: Recap;
  /** Muscle id -> display name. */
  muscleNames: Record<string, string>;
}

export async function loadRecapPlayer(scope: RecapScope, now: number = Date.now()): Promise<RecapPlayerData> {
  const [sessions, custom, readings, routine, unit, shiftAll, rawSetup, { muscles }, rawBadges] = await Promise.all([
    listSessions(),
    listCustomExercises().catch(() => []),
    loadEntries().catch(() => []),
    activeRoutine().catch(() => undefined),
    readPref('training.units').catch(() => 'kg'),
    getVariationShift().catch(() => ({})),
    getSetupOptions().catch(() => null),
    getMuscles(),
    getBadges().catch(() => null),
  ]);
  const setupData = parseSetupData(rawSetup);
  const parsed = parseBadgeData(rawBadges);
  const badges = parsed ? withCore(parsed) : null;
  const exercises: Record<string, RecapExercise> = {};
  const cache = new Map<string, Awaited<ReturnType<typeof exercisesRepo.get>>>();
  // Oldest first, so an exercise takes the variation and setup it was last logged with.
  for (const s of [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    for (const it of s.items) {
      const own = it.ref.kind === 'custom' ? custom.find((c) => c.id === (it.ref as { id: string }).id) : undefined;
      const slug = it.ref.kind === 'lib' ? it.ref.slug : own?.slug;
      if (!slug) continue;
      if (own) {
        const rows = (own.muscles ?? []).map((m): MapRowTuple => [m.id, ROLE[m.role] ?? 'p', EMPH[m.emphasis] ?? 'm', 0]);
        const kind: RecapKind = own.kind === 'cardio' ? 'cardio' : own.kind === 'bodyweight' ? 'bodyweight' : 'weighted';
        exercises[refId(it.ref)] = { name: own.name, weights: rowsToWeights(rows), kind };
        continue;
      }
      if (!cache.has(slug)) cache.set(slug, await exercisesRepo.get(slug).catch(() => undefined));
      const full = cache.get(slug);
      if (!full) continue;
      const weights = setupWeights(full.muscles as unknown as MapRowTuple[], it.variation, (shiftAll as Record<string, Record<string, Array<[string, string]>>>)[slug] ?? {}, setupData, slug, it.setup as Setup | undefined);
      const map = badges?.map.find((m) => m.slug === slug);
      const ladder = map ? badges?.ladders.find((l) => l.ladderId === map.ladderId) : undefined;
      const cls = classOf(full.row);
      const timed = isTimedSlug(slug);
      const kind: RecapKind = isAssistedSlug(slug) ? 'assisted'
        : cls === 'cardio' ? 'cardio'
        : timed && slug.includes('carry') ? 'carry'
        : timed ? 'timed'
        : cls === 'mobility' ? 'mobility'
        : /(^|-)band(ed)?(-|$)/.test(slug) ? 'band'
        : full.row.kind === 'bodyweight' ? 'bodyweight' : 'weighted';
      // Dumbbells: the badge ladder's load mode when the exercise has one, else two-handed dumbbell lifts count per hand.
      const perHand = map && map.loadMode !== 'bodyweight' ? map.loadMode === 'per_hand' : slug.startsWith('dumbbell-') && !full.row.unilateral && !slug.includes('goblet');
      exercises[refId(it.ref)] = {
        name: full.row.name,
        weights,
        kind,
        ...(kind === 'weighted' && perHand ? { loadMode: 'per_hand' as const } : {}),
        ...(kind === 'bodyweight' && ladder && ladder.bwFraction > 0 ? { bwFraction: ladder.bwFraction } : {}),
      };
    }
  }
  const recap = buildRecap({
    scope, sessions, exercises, taxonomy: buildTaxonomy(muscles), bodyReadings: readings, routine,
    unit: unit === 'lb' ? 'lb' : 'kg', now, customSlug: (id) => custom.find((c) => c.id === id)?.slug,
  });
  const muscleNames: Record<string, string> = {};
  for (const m of muscles) muscleNames[m.id] = (m as { name?: string }).name ?? m.id.replace(/_/g, ' ');
  return { recap, muscleNames };
}
