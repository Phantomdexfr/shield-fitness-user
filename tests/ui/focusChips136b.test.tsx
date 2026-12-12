// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { SetLogger } from '../../src/pages/session/SetLogger';
import { applyUx } from '../../src/app/appearance';
import { onUxChange } from '../../src/data/repos/ux';
import { DEFAULT_SWITCHES } from '../../src/shared/ux';
import { DEFAULT_LOGGER_PREFS } from '../../src/shared/logger';
import type { Session } from '../../src/shared/session';
import type { LoggerInfo } from '../../src/data/repos/logger';

/** Phase 136-b: the chip row is always there, and the pinned buttons do not depend on the numbers or the exercise. */
const shell = document.createElement('div');
shell.className = 'sf-shell';
const host = document.createElement('div');
shell.appendChild(host);
document.body.appendChild(shell);
beforeAll(() => onUxChange(applyUx));
afterEach(() => render(null, host));

const INFO: LoggerInfo = { cls: 'compound', cardio: false, timed: false, repMin: 8, repMax: 12, stepKg: null, outOfOrder: false };
const css = readFileSync(join(process.cwd(), 'src/ui/styles/premium/logger.css'), 'utf8');

describe('Phase 136-b chips and pinned bar', () => {
  for (const [slug, weightKg, reps] of [['lat-pulldown', 5, 1], ['seated-cable-row', 52.5, 8], ['leg-press', 317.5, 100]] as const) {
    test(`${slug} at ${weightKg} kg x ${reps}: one empty-or-filled chip row, button reads "Log set"`, async () => {
      applyUx(DEFAULT_SWITCHES);
      const sess: Session = { id: 's1', clientId: 's1', startedAt: '2026-12-12T05:00:00.000Z', items: [{ ref: { kind: 'lib', slug } as never, status: 'doing', order: 0, sets: [{ weightKg, reps, tag: 'normal', doneAt: '2026-12-12T05:10:00.000Z' }] }] };
      await act(async () => render(<SetLogger sess={sess} idx={0} item={sess.items[0]!} info={INFO} hist={undefined} prefs={DEFAULT_LOGGER_PREFS} onPrefs={() => {}} commit={() => {}} lead={<span />} bar={<button type="button">All exercises</button>} />, host));
      await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
      expect(host.querySelectorAll('.sf-lg__chips.sf-pair').length).toBe(1);
      expect([...shell.querySelectorAll('[data-hook="pinned-bar"] button')].map((b) => b.textContent?.trim())).toEqual(['All exercises', 'Log set']);
    });
  }
  test('CSS: chips are 36 px, the pinned buttons 56 px, from tokens', () => {
    expect(css).toMatch(/\.sf-lg__chips \{\s*height: var\(--size-chip\)/);
    expect(css).toMatch(/\.sf-fxbar > \.sf-btn \{[^}]*height: var\(--size-btn-primary\)/);
  });
});
