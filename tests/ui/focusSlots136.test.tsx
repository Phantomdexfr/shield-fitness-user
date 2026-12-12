// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, test } from 'vitest';
import { FocusHead } from '../../src/pages/session/FocusParts';

const host = document.createElement('div');
document.body.appendChild(host);
afterEach(() => render(null, host));
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const mount = async (v: preact.VNode) => { await act(async () => { render(null, host); render(v, host); }); };

describe('Phase 136-a header slot and info rows', () => {
  for (const name of ['Lat Pulldown', 'Seated Cable Row (Neutral Grip)', 'Dumbbell Romanian Deadlift with a Very Long Name']) {
    test(`header for "${name}" has the same structure and is not cut`, async () => {
      await mount(<FocusHead name={name} n={3} total={9} onMenu={() => undefined} />);
      const h = host.querySelector('.sf-fx__name') as HTMLElement;
      expect(h.textContent).toBe(name); // the full text, no "..." and no cut
      expect(host.querySelectorAll('.sf-fx__name').length).toBe(1);
      expect(host.querySelectorAll('.sf-fx__pos').length).toBe(1);
      expect(host.querySelectorAll('.sf-iconbtn').length).toBe(3);
      expect(h.style.fontSize).toMatch(/^\d+px$/);
    });
  }
  test('CSS: the name slot, pos line and info rows have fixed heights from tokens; no ellipsis or line-clamp', () => {
    const css = read('src/ui/styles/premium/logger.css');
    const tok = read('src/ui/styles/tokens.css');
    expect(css).toMatch(/\.sf-fx__name \{[^}]*height: var\(--fx-name-h\)/);
    expect(css).toMatch(/\.sf-fx__pos \{[^}]*height: var\(--fx-pos-h\)/);
    expect(css).toMatch(/\.sf-lg__muscles \{[^}]*height: var\(--fx-line-h\)/);
    expect(css).toMatch(/\.sf-lg__lastrow \{[^}]*height: var\(--fx-line-h\)/);
    expect(css).not.toMatch(/text-overflow:\s*ellipsis|line-clamp/);
    for (const k of ['--size-chip: 36px', '--size-btn: 48px', '--size-btn-primary: 56px', '--size-icon: 44px', '--size-row: 56px', '--size-row-2: 64px', '--fx-name-h: 48px']) expect(tok).toContain(k);
    expect(css).toMatch(/\.sf-pair \{[^}]*grid-template-columns: 1fr 1fr/);
    expect(css).toMatch(/\.sf-grid-eq \{[^}]*repeat\(var\(--cols, 3\)/);
  });
});
