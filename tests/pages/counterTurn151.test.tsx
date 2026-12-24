// @vitest-environment happy-dom
// Phase 151: the logger counter shows the place in programme order; the flat (2D) replay turns to the step's muscles.
import 'fake-indexeddb/auto';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import SessionPage from '../../src/pages/session/SessionPage';
import RecapPlayerPage from '../../src/pages/atlas/RecapPlayerPage';
import { applyUx } from '../../src/app/appearance';
import { onUxChange } from '../../src/data/repos/ux';
import { putSession } from '../../src/data/repos/sessions';
import { DEFAULT_SWITCHES } from '../../src/shared/ux';
import { buildRecap } from '../../src/shared/recapPlayer';
import { buildTaxonomy } from '../../src/shared/muscles';
import type { Session, SessionStatus } from '../../src/shared/session';

const h = vi.hoisted(() => ({ params: {} as Record<string, string>, recap: null as unknown }));
vi.mock('wouter-preact', async (orig) => ({ ...(await orig<object>()), useLocation: () => ['/', vi.fn()], useParams: () => h.params, useRoute: () => [true, h.params], useSearch: () => '' }));
vi.mock('../../src/ui/body/useFigureSex', () => ({ useFigureSex: () => ['male', vi.fn()] }));
vi.mock('../../src/data/repos/recapPlayer', () => ({ loadRecapPlayer: vi.fn(async () => ({ recap: h.recap, muscleNames: {} })) }));

const host = document.createElement('div');
document.body.appendChild(host);
beforeAll(() => onUxChange(applyUx));
afterEach(() => render(null, host));
const settle = async () => { for (let i = 0; i < 6; i++) await act(() => new Promise<void>((r) => setTimeout(r, 20))); };
const click = async (el: Element | null | undefined) => { expect(el).toBeTruthy(); await act(async () => { (el as HTMLElement).click(); }); await settle(); };
const button = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label || b.getAttribute('aria-label')?.startsWith(`${label}:`));

describe('exercise counter', () => {
  let n = 0;
  const mount = async (statuses: SessionStatus[]) => {
    const id = `c${++n}`;
    const s: Session = { id, clientId: id, startedAt: new Date().toISOString(), items: statuses.map((status, order) => ({ ref: { kind: 'lib', slug: `ex-${order}` }, status, order, sets: [] })) };
    await putSession(s);
    applyUx(DEFAULT_SWITCHES);
    h.params = { id };
    await act(async () => { render(<SessionPage />, host); });
    await settle();
  };
  const pos = () => host.querySelector('.sf-fx__pos')!.textContent;

  it('after Done on the first exercise the next one shows 2/3', async () => {
    await mount(['todo', 'todo', 'todo']);
    expect(pos()).toBe('1/3');
    await click(button('Mark done'));
    expect(pos()).toBe('2/3');
    await click(button('Mark done'));
    expect(pos()).toBe('3/3');
  });
  it('Later leaves the count and the total', async () => {
    await mount(['later', 'todo', 'todo']);
    expect(pos()).toBe('1/2');
  });
  it('a skipped exercise keeps its place', async () => {
    await mount(['skipped', 'todo', 'todo']);
    expect(pos()).toBe('2/3');
  });
});

describe('2D replay turn', () => {
  const taxonomy = buildTaxonomy(['lats', 'chest', 'quads'].map((id) => ({ id, parent: id })));
  const mount = async (slugs: Record<string, Record<string, number>>) => {
    const session: Session = {
      id: 'a', clientId: 'a', startedAt: '2026-12-07T04:30:00.000Z', endedAt: '2026-12-07T05:30:00.000Z',
      items: Object.keys(slugs).map((slug, order) => ({ ref: { kind: 'lib', slug }, status: 'done', order, sets: Array.from({ length: 4 - order }, () => ({ weightKg: 60, reps: 8, tag: 'normal' as const, doneAt: '2026-12-07T04:40:00.000Z' })) })),
    };
    h.recap = buildRecap({ scope: { kind: 'session', id: 'a' }, sessions: [session], exercises: Object.fromEntries(Object.entries(slugs).map(([k, weights]) => [k, { name: k, weights }])), taxonomy, now: Date.parse('2026-12-07T06:00:00.000Z') });
    h.params = { kind: 'session', ref: 'a' };
    await act(async () => { render(<RecapPlayerPage />, host); });
    await settle();
  };
  const view = () => host.querySelector('[data-view]')!.getAttribute('data-view');

  it('a back muscle step shows the back, a front one the front, and the choice holds until the next step', async () => {
    await mount({ pulldown: { lats: 1 }, press: { chest: 1 } });
    expect(view()).toBe('front'); // overview: one each, front on a tie
    await click(button('Next'));
    expect(view()).toBe('back'); // lats
    await click([...host.querySelectorAll('[role=radio]')].find((r) => r.textContent?.trim() === 'Front'));
    expect(view()).toBe('front');
    await click(button('Pause'));
    expect(view()).toBe('front'); // same step: the person's choice stays
    await click(button('Next'));
    expect(view()).toBe('front'); // chest
    await click(button('Previous'));
    expect(view()).toBe('back');
  });
  it('quads turn the figure to the front, though the adductors under them show on both sides', async () => {
    await mount({ pulldown: { lats: 1 }, squat: { quads: 1 } });
    await click(button('Next'));
    expect(view()).toBe('back');
    await click(button('Next'));
    expect(view()).toBe('front');
  });
});
