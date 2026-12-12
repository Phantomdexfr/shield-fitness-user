// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { SetLogger } from '../../src/pages/session/SetLogger';
import { applyUx } from '../../src/app/appearance';
import { onUxChange } from '../../src/data/repos/ux';
import { DEFAULT_SWITCHES, allSwitches } from '../../src/shared/ux';
import { DEFAULT_LOGGER_PREFS } from '../../src/shared/logger';
import type { Session } from '../../src/shared/session';
import type { LoggerInfo } from '../../src/data/repos/logger';

/** Phase 123-b: the pinned bar of the focus view ("All exercises" + "Log set"). */
const shell = document.createElement('div');
shell.className = 'sf-shell';
const host = document.createElement('div');
shell.appendChild(host);
document.body.appendChild(shell);
beforeAll(() => onUxChange(applyUx));
afterEach(() => render(null, host));

const INFO: LoggerInfo = { cls: 'compound', cardio: false, timed: false, repMin: 8, repMax: 12, stepKg: null, outOfOrder: false };
const session = (): Session => ({
  id: 's1', clientId: 's1', startedAt: '2026-12-12T05:00:00.000Z',
  items: [{ ref: { kind: 'lib', slug: 'barbell-bench-press' } as never, status: 'doing', sets: [{ weightKg: 60, reps: 10, tag: 'normal', doneAt: '2026-12-12T05:10:00.000Z' }], order: 0 }],
});
const wait = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const mount = async (focus: boolean, out: Session[] = [], info: LoggerInfo = INFO, sw = DEFAULT_SWITCHES) => {
  applyUx(sw);
  const sess = session();
  const extra = focus ? { lead: <span />, bar: <button type="button">All exercises</button> } : {};
  await act(async () => render(<SetLogger sess={sess} idx={0} item={sess.items[0]!} info={info} hist={undefined} prefs={DEFAULT_LOGGER_PREFS} onPrefs={() => {}} commit={(n) => { out.push(n); }} {...extra} />, host));
  await wait();
};
const bar = () => shell.querySelector('[data-hook="pinned-bar"]');
const labels = (el: Element) => [...el.querySelectorAll('button')].map((b) => b.textContent?.trim());

describe('pinned bar (Premium focus view)', () => {
  test('All exercises and Log set sit in one bar outside the page; the label follows the draft and the tap saves it', async () => {
    const out: Session[] = [];
    await mount(true, out);
    expect(labels(bar()!)).toEqual(['All exercises', 'Log set · 60 kg x 10']);
    expect(host.contains(bar())).toBe(false);
    expect(labels(host)).not.toContain('Log set · 60 kg x 10');
    expect(document.documentElement.dataset.fxBar).toBe('on');
    const reps = host.querySelectorAll('[role="spinbutton"]')[1]!;
    await act(async () => { reps.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); });
    const log = bar()!.querySelectorAll('button')[1] as HTMLElement;
    const shown = log.textContent!.trim();
    expect(shown).not.toBe('Log set · 60 kg x 10');
    await act(async () => log.click());
    const saved = out[0]!.items[0]!.sets[1]!;
    expect(shown).toBe(`Log set · ${saved.weightKg} kg x ${saved.reps}`);
  });

  test('leaving the screen removes the bar and the room made for it', async () => {
    await mount(true);
    await act(async () => render(null, host));
    expect(bar()).toBeNull();
    expect(document.documentElement.dataset.fxBar).toBeUndefined();
  });

  test('timed and cardio exercises pin their own Log button', async () => {
    await mount(true, [], { ...INFO, timed: true });
    expect(labels(bar()!)).toEqual(['All exercises', 'Log hold']);
    await act(async () => render(null, host));
    await mount(true, [], { ...INFO, cardio: true });
    expect(labels(bar()!)).toEqual(['All exercises', 'Log interval']);
  });

  test('without the focus view (list view, Classic) there is no bar and Log set stays in place', async () => {
    for (const sw of [DEFAULT_SWITCHES, allSwitches(false)]) {
      await mount(false, [], INFO, sw);
      expect(bar()).toBeNull();
      expect(labels(host)).toContain('Log set');
      await act(async () => render(null, host));
    }
  });
});
