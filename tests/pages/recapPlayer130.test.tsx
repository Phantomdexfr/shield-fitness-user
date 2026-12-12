// @vitest-environment happy-dom
// Phase 130: player controls, the 3D / 2D decision, and the 2D player page (happy-dom has no WebGL).
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildRecap } from '../../src/shared/recapPlayer';
import { buildTaxonomy } from '../../src/shared/muscles';
import { buildSequence } from '../../src/atlas/recapSequence';
import { clampMs, nextMs, playerMode, prevMs, skipMs, type PlayerEnv } from '../../src/atlas/recapControls';
import type { Session } from '../../src/shared/session';

const session: Session = {
  id: 'a', clientId: 'a', startedAt: '2026-12-07T04:30:00.000Z', endedAt: '2026-12-07T05:30:00.000Z',
  items: [{ ref: { kind: 'lib', slug: 'bench' }, status: 'done', order: 0, sets: [1, 2, 3].map(() => ({ weightKg: 60, reps: 8, tag: 'normal' as const, doneAt: '2026-12-07T04:40:00.000Z' })) }],
};
const recap = buildRecap({
  scope: { kind: 'session', id: 'a' }, sessions: [session], exercises: { bench: { name: 'Bench press', weights: { chest: 1, triceps: 0.6 } } },
  taxonomy: buildTaxonomy([{ id: 'chest', parent: 'chest' }, { id: 'triceps', parent: 'triceps' }]), now: Date.parse('2026-12-07T06:00:00.000Z'),
});

vi.mock('wouter-preact', () => ({ useLocation: () => ['/atlas/recap/session/a', vi.fn()], useParams: () => ({ kind: 'session', ref: 'a' }), useSearch: () => '' }));
vi.mock('../../src/ui/body/useFigureSex', () => ({ useFigureSex: () => ['male', vi.fn()] }));
vi.mock('../../src/data/repos/recapPlayer', () => ({ loadRecapPlayer: vi.fn(async () => ({ recap, muscleNames: { chest: 'Chest', triceps: 'Triceps' } })) }));

describe('controls', () => {
  const seq = buildSequence(recap);
  it('next, previous, skip and clamp', () => {
    expect(seq.steps.length).toBeGreaterThan(2);
    expect(nextMs(seq, 0)).toBe(seq.steps[1]!.startMs);
    expect(prevMs(seq, seq.steps[2]!.startMs)).toBe(seq.steps[1]!.startMs);
    expect(prevMs(seq, 0)).toBe(0);
    expect(nextMs(seq, seq.totalMs)).toBe(seq.totalMs);
    expect(skipMs(seq)).toBe(seq.steps.at(-1)!.startMs);
    expect(clampMs(seq, -5)).toBe(0);
    expect(clampMs(seq, 1e9)).toBe(seq.totalMs);
  });
  it('3D or 2D', () => {
    const ok: PlayerEnv = { reducedMotion: false, female: false, hasWebGL: true, hasDecompression: true, lowPower: false, online: true, modelCached: true };
    expect(playerMode(ok)).toEqual({ kind: '3d' });
    expect(playerMode({ ...ok, online: false })).toEqual({ kind: '3d' });
    const flat = (p: Partial<PlayerEnv>) => playerMode({ ...ok, ...p });
    expect(flat({ reducedMotion: true })).toMatchObject({ reason: 'reduced', can3d: false });
    expect(flat({ hasWebGL: false })).toMatchObject({ reason: 'no-webgl' });
    expect(flat({ hasDecompression: false })).toMatchObject({ reason: 'no-decompression' });
    expect(flat({ modelCached: false, online: false })).toMatchObject({ reason: 'offline', can3d: false });
    expect(flat({ lowPower: true })).toMatchObject({ reason: 'low-power' });
    expect(flat({ female: true })).toMatchObject({ reason: 'female', can3d: true });
    expect(flat({ modelCached: false })).toMatchObject({ reason: 'not-downloaded', can3d: true });
  });
});

describe('2D player page', () => {
  let root: HTMLElement;
  beforeEach(() => { root = document.createElement('div'); document.body.appendChild(root); });
  afterEach(() => { render(null, root); root.remove(); });
  const settle = async () => { for (let i = 0; i < 6; i++) await act(() => new Promise<void>((r) => setTimeout(r, 20))); };
  const press = async (label: string) => {
    const b = [...root.querySelectorAll('button')].find((x) => x.textContent?.trim() === label)!;
    expect(b, label).toBeDefined();
    await act(async () => { b.click(); });
  };
  it('shows captions and steps forward, back and to the summary', async () => {
    const { default: Page } = await import('../../src/pages/atlas/RecapPlayerPage');
    await act(async () => { render(<Page />, root); });
    await settle();
    expect(root.textContent).toContain('Your whole body, shaded by load');
    expect(root.textContent).toContain('cannot show the 3D view');
    await press('Next');
    expect(root.textContent).toContain('Chest');
    expect(root.textContent).toContain('Card 2 of');
    await press('Previous');
    expect(root.textContent).toContain('Card 1 of');
    await press('Skip');
    expect(root.textContent).toContain('Summary');
  });
});
