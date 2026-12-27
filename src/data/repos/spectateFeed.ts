// What the sharer's feed is built from (Phase 200): the local stores, mapped to the names and shapes of the spectate
// allow-list. `shared/spectate/filter.ts` then decides what is sent. Progress photos are never read here.
// A failed read of a list throws: an empty list would tell spectators that the data was deleted.

import { bodyStatsRepo, customExercisesRepo, favouritesRepo, goalsRepo, intakeRepo, marksRepo, prefsRepo, routinesRepo, sessionsRepo } from '../local';
import { readPref } from './prefs';
import { parseProfile } from './badges';
import { parseState } from './schedule';
import { loadPhase } from './phase';
import { readDayLinks } from './dayLinks';
import { parsePhasePrefs, parseSettings } from '../../shared/schedule';
import { parseTrimPrefs } from '../../shared/trim';
import { parseCardioPlan } from '../../shared/cardioPlan';
import { parseEntries, parseGoal, RANGE } from '../../shared/goals';
import { parseMarks } from '../../shared/avoid';
import { parsePersonal } from '../../shared/personal';
import { isFollowedRoutine } from '../../shared/gymPrograms';
import type { Routine } from '../../shared/routine';
import type { Obj } from '../../shared/spectate/filter';

export async function loadFeedRecords(): Promise<Obj> {
  const [sessions, routines, customs, favourites, marks, bodyStats, goals, intake, prefRows] = await Promise.all(
    [sessionsRepo, routinesRepo, customExercisesRepo, favouritesRepo, marksRepo, bodyStatsRepo, goalsRepo, intakeRepo, prefsRepo].map(
      (repo) => repo.list() as Promise<Obj[]>,
    ),
  );
  const prefs = new Map(prefRows!.map((r) => [r.client_id as string, r.value]));
  const withId = (r: Obj): Obj => ({ ...r, id: r.id ?? r.client_id });

  const [units, level, birthYear, birthDate, heightUnit, accountHeight] = await Promise.all(
    ['training.units', 'account.level', 'account.birthYear', 'account.birthDate', 'account.heightUnit', 'account.heightCm'].map(readPref),
  );
  // The Body page and Settings each keep a height; the Body page's wins, as that is where it is shown.
  const bodyHeight = prefs.get('body-height');
  const height = typeof bodyHeight === 'number' && bodyHeight >= RANGE.height[0] ? bodyHeight : Number(accountHeight);
  const badges = parseProfile(prefs.get('badges.profile'));
  const profile: Obj = {
    name: '',
    units,
    heightUnit,
    ...(height > 0 ? { heightCm: height } : {}),
    ...(level !== 'unset' ? { level } : {}),
    ...(birthYear ? { birthYear } : {}),
    ...(birthDate ? { birthDate } : {}),
    ...(badges.sex ? { sex: badges.sex } : {}),
    confirmedSets: badges.confirmed,
  };

  const minutes = prefs.get('trim:minutes');
  const settings: Obj = {
    schedule: parseSettings(prefs.get('schedule-settings')),
    phase: parsePhasePrefs(prefs.get('phase:prefs')),
    trim: parseTrimPrefs(prefs.get('trim:prefs')),
    ...(typeof minutes === 'number' ? { trimMinutes: minutes } : {}),
    trimMarks: prefs.get('trim:marks') ?? {},
    cardioPlan: parseCardioPlan(prefs.get('cardio:plan')),
  };

  // A followed gym routine keeps its Deload / Cut beside it, so it is put back on the routine here.
  const plans = await Promise.all(
    routines!.map(async (r) => {
      const routine = r as unknown as Routine;
      return isFollowedRoutine(routine) ? ({ ...r, scheduleMeta: await loadPhase(routine) } as Obj) : r;
    }),
  );
  const planState = routines!.flatMap((r) => {
    const state = prefs.get(`schedule-state:${r.id}`);
    return state === undefined ? [] : [{ routineId: r.id, ...parseState(state) }];
  });
  const dayLinks = await readDayLinks();

  return {
    profile,
    settings,
    routines: plans,
    customExercises: customs!.map(withId),
    // A row that only holds a note is left out altogether.
    exerciseChoices: [...parsePersonal(favourites!)]
      .filter(([, p]) => p.favourite || p.hidden)
      .map(([slug, p]) => ({ slug, favourite: p.favourite, hidden: p.hidden })),
    marks: parseMarks(marks!),
    goals: goals!.map((r) => parseGoal(r)).filter((g) => g !== null),
    planState,
    ...(dayLinks.groups.length || dayLinks.no.length ? { dayLinks } : {}),
    sessions: sessions!.filter((s) => typeof s.id === 'string' && Array.isArray(s.items)),
    bodyStats: parseEntries(bodyStats!),
    intake: intake!.map(withId),
  };
}
