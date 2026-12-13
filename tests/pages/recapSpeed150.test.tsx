// @vitest-environment happy-dom
// Phase 150: the replay runs 1.5x by default, the speed is a setting (Settings page only), and a replay opened by Finish goes on to the summary by itself when it ends on its own.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildRecap } from '../../src/shared/recapPlayer';
import { buildTaxonomy } from '../../src/shared/muscles';
import { buildSequence } from '../../src/atlas/recapSequence';
import { DEFAULT_RECAP_SPEED, RECAP_SPEEDS, advanceMs, reachedEnd, recapSpeed } from '../../src/atlas/recapControls';
import { defaultOf, parsePref, prefDef } from '../../src/shared/settings';
import { en } from '../../src/i18n/en';
import type { Session } from '../../src/shared/session';

const h = vi.hoisted(() => ({ navigate: vi.fn(), search: 'from=finish', speed: '1.5' }));

const session: Session = {
  id: 'a', clientId: 'a', startedAt: '2026-12-07T04:30:00.000Z', endedAt: '2026-12-07T05:30:00.000Z',
  items: [{ ref: { kind: 'lib', slug: 'bench' }, status: 'done', order: 0, sets: [1, 2, 3].map(() => ({ weightKg: 60, reps: 8, tag: 'normal' as const, doneAt: '2026-12-07T04:40:00.000Z' })) }],
};
const recap = buildRecap({
  scope: { kind: 'session', id: 'a' }, sessions: [session], exercises: { bench: { name: 'Bench press', weights: { chest: 1, triceps: 0.6 } } },
  taxonomy: buildTaxonomy([{ id: 'chest', parent: 'chest' }, { id: 'triceps', parent: 'triceps' }]), now: Date.parse('2026-12-07T06:00:00.000Z'),
});

vi.mock('wouter-preact', () => ({ useLocation: () => ['/atlas/recap/session/a', h.navigate], useParams: () => ({ kind: 'session', ref: 'a' }), useSearch: () => h.search }));
vi.mock('../../src/ui/body/useFigureSex', () => ({ useFigureSex: () => ['male', vi.fn()] }));
vi.mock('../../src/data/repos/recapPlayer', () => ({ loadRecapPlayer: vi.fn(async () => ({ recap, muscleNames: { chest: 'Chest', triceps: 'Triceps' } })) }));
vi.mock('../../src/data/usePref', () => ({ usePref: () => [h.speed, vi.fn(), true] }));

describe('the speed setting and the pure clock', () => {
  const seq = buildSequence(recap);
  it('is a choice pref, 1x / 1.5x / 2x, default 1.5x, with labels', () => {
    expect(prefDef('appearance.recapSpeed')).toBeDefined();
    expect(defaultOf('appearance.recapSpeed')).toBe('1.5');
    expect(DEFAULT_RECAP_SPEED).toBe(1.5);
    const d = prefDef('appearance.recapSpeed')!;
    expect(d.kind.type === 'choice' ? [...d.kind.options] : null).toEqual([...RECAP_SPEEDS]);
    expect(parsePref('appearance.recapSpeed', '2')).toBe('2');
    expect(parsePref('appearance.recapSpeed', '3')).toBe('1.5');
    expect(parsePref('appearance.recapSpeed', 1.5)).toBe('1.5');
    for (const k of ['st.appearance.recapSpeed', 'st.appearance.recapSpeed.hint', 'st.v.1', 'st.v.1.5', 'st.v.2']) expect(k in en, k).toBe(true);
  });
  it('recapSpeed: stored text gives the number, junk gives 1.5', () => {
    expect(recapSpeed('1')).toBe(1);
    expect(recapSpeed('1.5')).toBe(1.5);
    expect(recapSpeed('2')).toBe(2);
    for (const bad of [undefined, null, '', 'fast', '0', '3', 2, NaN, {}]) expect(recapSpeed(bad)).toBe(1.5);
  });
  it('advanceMs moves speed times as far and stays inside the replay', () => {
    expect(advanceMs(seq, 0, 200, 1)).toBe(200);
    expect(advanceMs(seq, 0, 200, 1.5)).toBe(300);
    expect(advanceMs(seq, 100, 200, 2)).toBe(500);
    expect(advanceMs(seq, seq.totalMs - 10, 5000, 2)).toBe(seq.totalMs);
    expect(advanceMs(seq, 500, -300, 1.5)).toBe(500);
    expect(advanceMs(seq, 500, NaN, 1.5)).toBe(500);
  });
  it('reachedEnd is true only on the tick that carries it onto the end', () => {
    expect(reachedEnd(seq, seq.totalMs - 100, seq.totalMs)).toBe(true);
    expect(reachedEnd(seq, 0, 300)).toBe(false);
    expect(reachedEnd(seq, seq.totalMs, seq.totalMs)).toBe(false); // already at the end (a scrub or Skip put it there)
    expect(reachedEnd({ steps: [], totalMs: 0 }, 0, 0)).toBe(false);
  });
});

describe('the player page: auto-advance to the summary', () => {
  let root: HTMLElement;
  const total = buildSequence(recap).totalMs;
  beforeEach(() => {
    h.navigate.mockClear();
    h.search = 'from=finish';
    h.speed = '1.5';
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    root = document.createElement('div');
    document.body.appendChild(root);
  });
  afterEach(() => { render(null, root); root.remove(); vi.useRealTimers(); });
  const settle = async () => { for (let i = 0; i < 6; i++) await act(() => new Promise<void>((r) => setTimeout(r, 20))); };
  const mount = async () => {
    const { default: Page } = await import('../../src/pages/atlas/RecapPlayerPage');
    await act(async () => { render(<Page />, root); });
    await settle();
  };
  const run = async (ms: number) => { await act(async () => { vi.advanceTimersByTime(ms); }); };

  it('1.5x: not there yet at the old end time, goes to the summary once, replacing the page, after total / 1.5', async () => {
    await mount();
    await run(total / 1.5 - 1000);
    expect(h.navigate).not.toHaveBeenCalled();
    await run(2000);
    expect(h.navigate).toHaveBeenCalledTimes(1);
    expect(h.navigate).toHaveBeenCalledWith('/session/a/summary', { replace: true });
    await run(total);
    expect(h.navigate).toHaveBeenCalledTimes(1);
  });

  it('1x runs at the old pace (still running when 1.5x would have finished)', async () => {
    h.speed = '1';
    await mount();
    await run(total / 1.5 + 1000);
    expect(h.navigate).not.toHaveBeenCalled();
    await run(total - total / 1.5 + 1000);
    expect(h.navigate).toHaveBeenCalledTimes(1);
  });

  it('2x is the quickest', async () => {
    h.speed = '2';
    await mount();
    await run(total / 2 + 1000);
    expect(h.navigate).toHaveBeenCalledTimes(1);
  });

  it('Skip does not auto-advance: the person stays on the summary card until they press Close', async () => {
    await mount();
    const press = async (label: string) => { await act(async () => { [...root.querySelectorAll('button')].find((x) => x.textContent?.trim() === label)!.click(); }); };
    await press('Skip');
    await run(total * 2);
    expect(h.navigate).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Summary');
    await press('Close');
    expect(h.navigate).toHaveBeenCalledWith('/session/a/summary', { replace: true });
  });

  it('a replay NOT opened by Finish (from History) never navigates by itself', async () => {
    h.search = '';
    await mount();
    await run(total * 2);
    expect(h.navigate).not.toHaveBeenCalled();
  });
});
