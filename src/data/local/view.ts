// Phase 202 (contract/spectate.md 7): whose data this page shows, the person's own or one followed person's. Fixed for
// the life of the page: switching stores the choice and reloads, so no cache or background job can carry data across.

const KEY = 'sf.view';
/** Set by a switch, so the reload that follows plays no opening animation. */
const SWITCHED = 'sf.switched';
const ENDED = 'sf.viewEnded';

export const specDbName = (linkId: string): string => `sf-spec-${linkId}`;

function take(key: string): string | null {
  try {
    const v = globalThis.sessionStorage?.getItem(key) ?? null;
    if (v !== null) globalThis.sessionStorage.removeItem(key);
    return v;
  } catch {
    return null;
  }
}
function stored(): string | null {
  try {
    const v = globalThis.sessionStorage?.getItem(KEY);
    return v && /^[0-9a-f]{32}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

let current = stored();
/** The followed link being viewed, or null for the person's own app. */
export const viewingId = (): string | null => current;

/** Remembers the choice for the next page load (this tab only). The caller reloads; this page keeps what it shows. */
export function storeView(linkId: string | null, ended = false): void {
  try {
    if (linkId) sessionStorage.setItem(KEY, linkId);
    else sessionStorage.removeItem(KEY);
    sessionStorage.setItem(SWITCHED, '1');
    if (ended) sessionStorage.setItem(ENDED, '1');
  } catch {
    /* blocked storage: the reload shows the person's own app */
  }
}
export const takeSwitched = (): boolean => take(SWITCHED) !== null;
export const takeEnded = (): boolean => take(ENDED) !== null;

export function setViewForTest(linkId: string | null): void {
  current = linkId;
}

export class ReadOnlyViewError extends Error {
  constructor() {
    super('view only');
    this.name = 'ReadOnlyViewError';
  }
}
/** For actions that do not end in a repo write (server calls, export, localStorage). */
export function assertOwnData(): void {
  if (current) throw new ReadOnlyViewError();
}

/** Preferences about this phone and how the app looks. In a view they stay the viewer's; every other one is theirs. */
const VIEWER_PREFS = new Set(['appearance:ux', 'ui:sections', 'ui:body-layout', 'tips', 'tour', 'device:tabProbe', 'logger:prefs']);
const VIEWER_PREFIXES = ['settings:appearance.', 'settings:flow.', 'settings:body.'];
export const isViewerPref = (id: string): boolean => VIEWER_PREFS.has(id) || VIEWER_PREFIXES.some((p) => id.startsWith(p));
