// Phase 202: the screens a view shows (plan 3.5). Everything else edits, shares, backs up or talks to a gym, so it is
// not drawn while someone else's data is on screen. The data layer refuses writes whatever is drawn.
export const VIEW_ROUTES: ReadonlySet<string> = new Set([
  'today', 'body', 'train', 'session', 'session-summary', 'history', 'history-month', 'history-week', 'history-day',
  'history-all', 'history-session', 'library', 'me', 'exercise', 'library-muscle', 'machine', 'machines', 'machine-lab',
  'routines', 'routine', 'routine-day', 'routine-tracker', 'routine-tracker-day', 'progress', 'progress-exercise',
  'progress-body', 'goals', 'intake', 'records', 'recap', 'body-recovery', 'body-marks', 'atlas', 'atlas-recap', 'anatomy',
  'heatmap', 'muscle-badges', 'muscle-experience', 'muscle', 'settings-about', 'settings-credits',
]);

/** `/session/new` starts a workout, so it is not a screen to look at. */
export const viewAllows = (routeId: string, params: Record<string, string>): boolean =>
  VIEW_ROUTES.has(routeId) && !(routeId === 'session' && params.id === 'new');
