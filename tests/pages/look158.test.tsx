// @vitest-environment happy-dom
// Phase 158: one saved Smooth / Striated choice (Settings only) drives the replay's 3D look; Classic keeps the hologram; replay load tint.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { solidHeat } from '../../src/atlas/logic';
import { defaultOf, parsePref } from '../../src/shared/settings';
import { rowsFor } from '../../src/pages/settings/SettingsGroupPage';
import { buildRecap } from '../../src/shared/recapPlayer';
import { buildTaxonomy } from '../../src/shared/muscles';
import type { Session } from '../../src/shared/session';

const h = vi.hoisted(() => ({ ux: 'premium', saved: 'smooth', looks: [] as string[] }));

const session: Session = {
  id: 'a', clientId: 'a', startedAt: '2026-12-07T04:30:00.000Z', endedAt: '2026-12-07T05:30:00.000Z',
  items: [{ ref: { kind: 'lib', slug: 'bench' }, status: 'done', order: 0, sets: [{ weightKg: 60, reps: 8, tag: 'normal' as const, doneAt: '2026-12-07T04:40:00.000Z' }] }],
};
const recap = buildRecap({
  scope: { kind: 'session', id: 'a' }, sessions: [session], exercises: { bench: { name: 'Bench press', weights: { chest: 1 } } },
  taxonomy: buildTaxonomy([{ id: 'chest', parent: 'chest' }]), now: Date.parse('2026-12-07T06:00:00.000Z'),
});

vi.mock('wouter-preact', () => ({ useLocation: () => ['/atlas/recap/session/a', vi.fn()], useParams: () => ({ kind: 'session', ref: 'a' }), useSearch: () => '' }));
vi.mock('../../src/ui/useUx', () => ({ useUx: () => h.ux }));
vi.mock('../../src/ui/body/useFigureSex', () => ({ useFigureSex: () => ['male', vi.fn()] }));
vi.mock('../../src/data/repos/recapPlayer', () => ({ loadRecapPlayer: vi.fn(async () => ({ recap, muscleNames: { chest: 'Chest' } })) }));
vi.mock('../../src/data/usePref', () => ({ usePref: () => ['1.5', vi.fn(), true] }));
vi.mock('../../src/data/repos/prefs', () => ({ readPref: vi.fn(async () => h.saved), lockedByGym: () => false, writePref: vi.fn() }));
vi.mock('../../src/atlas/env', () => ({ MODEL_MB_TEXT: '1', modelUrl: (f: string) => f, reducedMotion: () => false, readPowerEnv: async () => ({}), readPowerEnvSync: () => ({}), rendererEnv: () => ({ hasWebGL: true, hasDecompression: true }) }));
vi.mock('../../src/atlas/scene', () => ({
  createScene: vi.fn(async (o: { look: string }) => {
    h.looks.push(o.look);
    return { setHeat: vi.fn(), focusUnits: vi.fn(), overview: vi.fn(), dispose: vi.fn() };
  }),
}));

describe('the setting', () => {
  it('is Smooth by default, Smooth or Striated only, with a row in Settings > Appearance', () => {
    expect(defaultOf('appearance.atlasLook')).toBe('smooth');
    expect(parsePref('appearance.atlasLook', 'striated')).toBe('striated');
    expect(parsePref('appearance.atlasLook', 'holo')).toBe('smooth');
    expect(rowsFor('appearance').some((r) => 'pref' in r && r.pref === 'appearance.atlasLook')).toBe(true);
  });
  it('load tint: none when untouched, rises with load, never as strong as the lit muscle', () => {
    expect(solidHeat(0)).toBe(0);
    expect(solidHeat(0.2)).toBeGreaterThan(0);
    expect(solidHeat(1)).toBeGreaterThan(solidHeat(0.2));
    expect(solidHeat(5)).toBeLessThan(1);
  });
});

describe('the replay starts 3D with the saved look', () => {
  let root: HTMLElement;
  beforeEach(() => {
    h.looks = [];
    vi.stubGlobal('caches', { match: async () => ({}) }); // the model is already on the device, so 3D starts by itself
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0) })));
    root = document.createElement('div');
    document.body.appendChild(root);
  });
  afterEach(() => { render(null, root); root.remove(); vi.unstubAllGlobals(); });
  const mount = async () => {
    const { default: Page } = await import('../../src/pages/atlas/RecapPlayerPage');
    await act(async () => { render(<Page />, root); });
    for (let i = 0; i < 6; i++) await act(() => new Promise<void>((r) => setTimeout(r, 20)));
  };
  it.each([['premium', 'smooth', 'smooth'], ['premium', 'striated', 'striated'], ['classic', 'striated', 'holo']])('%s style, saved %s -> %s', async (ux, saved, look) => {
    h.ux = ux;
    h.saved = saved;
    await mount();
    expect(h.looks).toEqual([look]);
  });
});
