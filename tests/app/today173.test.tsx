// @vitest-environment happy-dom
// Phase 173: the recovery note on Today. Premium = one short line + "Train anyway"; Rest today and a picked swap day also mark it done.
import 'fake-indexeddb/auto';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { Router } from 'wouter-preact';
import { memoryLocation } from 'wouter-preact/memory-location';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import TodayPage from '../../src/pages/today/TodayPage';
import { applyUx } from '../../src/app/appearance';
import { onUxChange } from '../../src/data/repos/ux';
import { createAndSave, putRoutine, setActiveRoutine } from '../../src/data/repos/routines';
import { readState, writeState } from '../../src/data/repos/schedule';
import { putSession } from '../../src/data/repos/sessions';
import { istDayKey } from '../../src/shared/dates';
import { DEFAULT_SWITCHES, allSwitches } from '../../src/shared/ux';
import { newItem } from '../../src/shared/routineEdit';

const host = document.createElement('div');
document.body.appendChild(host);
const SLUGS = ['barbell-bench-press', 'push-up'];
const IST = 19800000;

beforeAll(async () => {
  onUxChange(applyUx);
  // Heavy chest work late yesterday (IST), so it is still recovering and today is not "done".
  const start = Math.floor((Date.now() + IST) / 86400000) * 86400000 - IST - 2 * 3600000;
  const at = (min: number) => new Date(start + min * 60000).toISOString();
  await putSession({ id: 'warn0', clientId: 'warn0', startedAt: at(0), endedAt: at(60),
    items: SLUGS.map((slug, order) => ({ ref: { kind: 'lib' as const, slug }, status: 'done' as const, order,
      sets: [1, 2, 3, 4, 5].map((k) => ({ weightKg: 80, reps: 10, tag: 'normal' as const, doneAt: at(order * 20 + k * 3) })) })) });
});
afterEach(() => render(null, host));

const settle = async () => {
  for (let i = 0; i < 12; i++) await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
};
/** A fresh active routine for today, so every test starts with its own plan state. */
const mount = async (ux = DEFAULT_SWITCHES) => {
  const weekday = (new Date(Date.now() + IST).getUTCDay() + 6) % 7;
  const made = await createAndSave({ name: 'Warning', days: 2, weekdays: [weekday, (weekday + 3) % 7].sort((a, b) => a - b), splitStyle: 'ppl' });
  if (!made.ok) throw new Error(made.error);
  const r = made.routine;
  r.days = r.days.map((d) => ({ ...d, items: SLUGS.map((slug) => newItem({ kind: 'lib', slug })) }));
  await putRoutine(r);
  await setActiveRoutine(r.id);
  // The welcome-back note would take the same slot: put it away.
  await writeState(r.id, { ...(await readState(r.id)), welcomeDone: istDayKey(Date.now()) });
  applyUx(ux);
  await act(async () => render(<Router hook={memoryLocation({ path: '/' }).hook}><TodayPage /></Router>, host));
  await settle();
  return r.id;
};
const note = () => host.querySelector('.sf-sc__hint');
const click = async (el: Element | undefined | null) => {
  if (!el) throw new Error('button not found');
  await act(async () => { (el as HTMLButtonElement).click(); });
  await settle();
};
const btn = (label: string, root: ParentNode = host) => [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
const done = async (id: string) => (await readState(id)).hintDone.includes(istDayKey(Date.now()));

describe('Today recovery note (Phase 173)', () => {
  test('Premium: one short line and only "Train anyway", which hides it', async () => {
    const id = await mount();
    expect(note()?.querySelector('p')?.textContent).toMatch(/^Still recovering: .+\.$/);
    expect([...note()!.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Train anyway']);
    await click(btn('Train anyway'));
    expect(note()).toBeNull();
    expect(await done(id)).toBe(true);
  });
  test('Premium: Rest today also marks the note done', async () => {
    const id = await mount();
    await click(btn('Rest today'));
    expect(note()).toBeNull();
    expect(await done(id)).toBe(true);
  });
  test('Premium: opening Swap day marks nothing; picking a day does', async () => {
    const id = await mount();
    await click(btn('Swap day'));
    expect(await done(id)).toBe(false);
    await click(btn('Start', document.querySelector('[role=dialog]')!));
    expect(await done(id)).toBe(true);
  });
  test('Classic keeps its three buttons', async () => {
    await mount(allSwitches(false));
    expect([...note()!.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Train anyway', 'Swap day', 'Rest']);
  });
});
