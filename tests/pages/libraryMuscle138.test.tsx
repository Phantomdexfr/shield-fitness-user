// @vitest-environment happy-dom
// Phase 138: the Library muscle sub-page: route + tip, title and count, search inside, grouped list, unknown id, back, strip opens it.
import 'fake-indexeddb/auto';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { Router } from 'wouter-preact';
import { memoryLocation } from 'wouter-preact/memory-location';
import { afterEach, describe, expect, test } from 'vitest';
import { applyUx } from '../../src/app/appearance';
import { ROUTES } from '../../src/app/routes';
import { tipForPath } from '../../src/shared/tips';
import { DEFAULT_SWITCHES } from '../../src/shared/ux';
import { loadFigure } from '../../src/ui/body';
import LibraryMusclePage from '../../src/pages/library/LibraryMusclePage';
import LibraryPage from '../../src/pages/library/LibraryPage';
import { Route } from 'wouter-preact';

const host = document.createElement('div');
document.body.appendChild(host);
afterEach(() => { render(null, host); });
const q = (s: string) => host.querySelector(s) as HTMLElement | null;
const qa = (s: string) => [...host.querySelectorAll(s)] as HTMLElement[];
const settle = async () => { for (let i = 0; i < 14; i++) await act(async () => { await new Promise((r) => setTimeout(r, 25)); }); };
const mount = async (path: string, ui: preact.VNode) => {
  const loc = memoryLocation({ path, record: true });
  await act(async () => render(<Router hook={loc.hook}>{ui}</Router>, host));
  await settle();
  return loc;
};

describe('Phase 138 route and tip', () => {
  test('/library/muscle/:id is registered (library tab, no feature) and has a page tip; /library and /muscle/:id are unchanged', () => {
    const r = ROUTES.find((x) => x.path === '/library/muscle/:id')!;
    expect(r.tab).toBe('library');
    expect(r.feature).toBeNull();
    expect(tipForPath('/library/muscle/chest')?.id).toBe('librarymuscle');
    expect(tipForPath('/library')?.id).toBe('library');
    expect(tipForPath('/muscle/chest')?.id).toBe('muscle');
    expect(ROUTES.some((x) => x.path === '/muscle/:id')).toBe(true);
  });
});

describe('Phase 138 page', () => {
  test('chest: title, count, grouped list of exercises, search inside narrows it, the search anchor is kept', async () => {
    applyUx(DEFAULT_SWITCHES);
    await loadFigure('male', 'front');
    await mount('/library/muscle/chest', <Route path="/library/muscle/:id"><LibraryMusclePage /></Route>);
    expect(q('h1')!.textContent).toContain('Chest');
    expect(q('.sf-lib__count')!.textContent).toMatch(/\d+ exercises/);
    expect(qa('.sf-lib__grp').length).toBeGreaterThan(0);
    const all = qa('a[href^="/exercise/"]').length;
    expect(all).toBeGreaterThan(3);
    expect(q('[data-tour="library-search"]')).not.toBeNull();
    const input = q('input[type=search], input')! as HTMLInputElement;
    expect(input.placeholder).toBe('Search');
    await act(async () => { input.value = 'press'; input.dispatchEvent(new Event('input', { bubbles: true })); });
    await settle();
    const some = qa('a[href^="/exercise/"]');
    expect(some.length).toBeGreaterThan(0);
    expect(some.length).toBeLessThan(all);
  });
  test('unknown muscle shows the empty state; back goes to the Library', async () => {
    applyUx(DEFAULT_SWITCHES);
    const loc = await mount('/library/muscle/nope', <Route path="/library/muscle/:id"><LibraryMusclePage /></Route>);
    expect(host.textContent).toContain('not in the library');
    await act(async () => qa('button').find((b) => b.textContent?.includes('Library'))!.click());
    await settle();
    expect(loc.history!.at(-1)).toBe('/library');
  });
  test('the Library strip opens the muscle page (no scrolling)', async () => {
    applyUx(DEFAULT_SWITCHES);
    await loadFigure('male', 'front');
    const loc = await mount('/library', <Route path="/library"><LibraryPage /></Route>);
    const tile = q('.sf-lib__mrow .sf-lib__mt');
    expect(tile).not.toBeNull();
    await act(async () => tile!.click());
    await settle();
    expect(loc.history!.at(-1)).toMatch(/^\/library\/muscle\/[a-z_]+$/);
  });
});
