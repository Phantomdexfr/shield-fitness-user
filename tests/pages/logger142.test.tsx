// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { WheelPicker } from '../../src/ui/components';
import { SetLogger } from '../../src/pages/session/SetLogger';
import { applyUx } from '../../src/app/appearance';
import { onUxChange } from '../../src/data/repos/ux';
import { readPref, writePref } from '../../src/data/repos/prefs';
import { DEFAULT_SWITCHES } from '../../src/shared/ux';
import { defaultOf } from '../../src/shared/settings';
import { DEFAULT_LOGGER_PREFS } from '../../src/shared/logger';
import { TOUR_STEPS } from '../../src/shared/tour';
import type { Session } from '../../src/shared/session';
import type { LoggerInfo } from '../../src/data/repos/logger';

/** Phase 142: live wheels (with a lock setting), one fixed label slot, Add exercise in the bottom block. */
const src = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const host = document.createElement('div');
document.body.appendChild(host);
beforeAll(() => onUxChange(applyUx));
afterEach(() => render(null, host));
const wait = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

describe('wheel lock setting', () => {
  test('default is OFF, the pref reads back, and it sits in Settings -> Workout flow', async () => {
    expect(defaultOf('flow.wheelLock')).toBe(false);
    expect(await readPref('flow.wheelLock')).toBe(false);
    const page = src('src/pages/settings/SettingsGroupPage.tsx');
    expect(page).toContain("pref: 'flow.wheelLock'");
    expect(page.indexOf("{ kind: 'logger' }")).toBeLessThan(page.indexOf("pref: 'flow.wheelLock'"));
  });

  test('OFF: a wheel has no idle or armed state; ON: the old lock returns', async () => {
    applyUx(DEFAULT_SWITCHES);
    await writePref('flow.wheelLock', false);
    await act(async () => render(<WheelPicker label="Rest" value={10} min={0} max={20} onChange={() => {}} />, host));
    await wait();
    expect(host.querySelector('.sf-wheel')!.className).not.toMatch(/sf-wheel--(idle|armed)/);
    await writePref('flow.wheelLock', true);
    await wait();
    expect(host.querySelector('.sf-wheel')!.className).toContain('sf-wheel--idle');
    await act(async () => { (host.querySelectorAll('.sf-wheel__item')[12] as HTMLElement).click(); });
    expect(host.querySelector('.sf-wheel')!.className).toContain('sf-wheel--armed');
    await writePref('flow.wheelLock', false);
  });
});

describe('label slot', () => {
  const INFO: LoggerInfo = { cls: 'compound', cardio: false, timed: false, repMin: 8, repMax: 12, stepKg: null, outOfOrder: false };
  const sess = (): Session => ({
    id: 's1', clientId: 's1', startedAt: '2026-12-12T05:00:00.000Z',
    items: [{ ref: { kind: 'lib', slug: 'barbell-bench-press' } as never, status: 'doing', sets: [], order: 0 }],
  });
  const labelSlots = async (perHand: boolean) => {
    applyUx(DEFAULT_SWITCHES);
    const s = sess();
    await act(async () => render(<SetLogger sess={s} idx={0} item={s.items[0]!} info={{ ...INFO, perHand } as LoggerInfo} hist={undefined} prefs={DEFAULT_LOGGER_PREFS} onPrefs={() => {}} commit={() => {}} />, host));
    await wait();
    return [...host.querySelectorAll('.sf-lg__pair--wheels .sf-lg__wlabel')] as HTMLElement[];
  };

  test('kg and per-hand: two labels, each in the same slot class, first child of its field, one line each', async () => {
    for (const perHand of [false, true]) {
      const slots = await labelSlots(perHand);
      expect(slots.length).toBe(2);
      for (const el of slots) expect(el.parentElement!.firstElementChild).toBe(el);
      expect(slots[0]!.className).toBe(slots[1]!.className);
      expect(slots[1]!.textContent).toBe('Reps');
    }
  });

  test('the slot CSS is a fixed height, one line, no wrap', () => {
    const css = src('src/ui/styles/premium/logger.css');
    const block = css.slice(css.indexOf('.sf-lg__wlabel'));
    expect(block).toMatch(/height: var\(--sp-5\)/);
    expect(block).toMatch(/white-space: nowrap/);
  });

  test('a shorter per-hand label exists', () => {
    expect(src('src/i18n/en.ts')).toContain("'lg.weight.hand.short': 'Per hand (kg)'");
  });
});

describe('Add exercise position (SessionPage source order)', () => {
  const page = src('src/pages/session/SessionPage.tsx');
  test('Premium with exercises: secondary Add exercise after the list and shelf, before Logger options', () => {
    const add = page.indexOf('variant="secondary" icon="plus" data-tour="session-add"');
    expect(add).toBeGreaterThan(page.indexOf('focusBlock(fEntry, fVis)'));
    expect(add).toBeGreaterThan(page.indexOf("t('fs.later.title'"));
    expect(add).toBeLessThan(page.indexOf('{sumOn && options}'));
  });
  test('empty session (and Classic) keep the primary button at the top, above the list', () => {
    const top = page.indexOf("(!sumOn || sess.items.length === 0) && <Button icon=\"plus\" data-tour=\"session-add\"");
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(page.indexOf('focusBlock(fEntry, fVis)'));
  });
  test('the tour step and its anchor still exist, and only one of the two buttons renders at a time', () => {
    expect(TOUR_STEPS.some((s) => s.id === 'add-exercise' && s.target === 'session-add')).toBe(true);
    expect((page.match(/data-tour="session-add"/g) ?? []).length).toBe(2);
    expect(page).toContain('sess.items.length > 0 && <Button variant="secondary"');
  });
});
