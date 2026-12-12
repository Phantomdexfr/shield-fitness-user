// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, test } from 'vitest';
import { Button, Sheet } from '../../src/ui/components';
import { applyUx } from '../../src/app/appearance';
import { DEFAULT_SWITCHES, allSwitches } from '../../src/shared/ux';

const host = document.createElement('div');
document.body.appendChild(host);
afterEach(() => { render(null, host); document.body.querySelectorAll('.sf-overlay').forEach((n) => n.remove()); });
const q = (s: string) => document.body.querySelector(s) as HTMLElement | null;
const mount = async (v: preact.VNode) => { await act(async () => { render(null, host); render(v, host); }); };
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

describe('Phase 134 pinned sheet footer', () => {
  for (const [name, setup] of [['Premium', () => applyUx(DEFAULT_SWITCHES)], ['Classic', () => applyUx(allSwitches(false))]] as const) {
    test(`${name}: footer renders after the body, outside it, with the buttons; the long list is only in the body`, async () => {
      setup();
      await mount(
        <Sheet open onClose={() => undefined} title="Add exercise" footer={<Button>Done</Button>}>
          {Array.from({ length: 80 }, (_, i) => <p key={i}>row {i}</p>)}
        </Sheet>,
      );
      const body = q('.sf-sheet__body')!;
      const foot = q('.sf-sheet__foot')!;
      expect(foot).not.toBeNull();
      expect(body.contains(foot)).toBe(false);
      expect(foot.parentElement).toBe(body.parentElement);
      expect(body.nextElementSibling).toBe(foot);
      expect(foot.textContent).toBe('Done');
      expect(body.querySelectorAll('p')).toHaveLength(80);
      expect(foot.querySelectorAll('p')).toHaveLength(0);
    });
    test(`${name}: no footer element when no footer is given`, async () => {
      setup();
      await mount(<Sheet open onClose={() => undefined} title="x">hi</Sheet>);
      expect(q('.sf-sheet__foot')).toBeNull();
    });
  }
  test('CSS: the body scrolls, the footer is a non-shrinking flex item', () => {
    const css = read('src/ui/styles/components.css');
    expect(css).toMatch(/\.sf-sheet__body\s*\{[^}]*overflow-y:\s*auto/);
    expect(css).toMatch(/\.sf-sheet__foot\s*\{[^}]*flex:\s*none/);
    expect(css).not.toMatch(/\.sf-sheet__foot\s*\{[^}]*overflow/);
    expect(css).toMatch(/\.sf-sheet\s*\{[^}]*padding-bottom:\s*var\(--safe-bottom\)/);
  });
  test('converted sheets pass their action buttons through `footer`', () => {
    const files: Array<[string, number]> = [
      ['src/pages/session/SessionPage.tsx', 1], ['src/pages/routines/RoutineDayPage.tsx', 3], ['src/pages/routines/RoutineWeekPage.tsx', 2],
      ['src/pages/library/LibraryPage.tsx', 1], ['src/pages/body/MuscleLab.tsx', 1], ['src/ui/components/Rows.tsx', 1],
      ['src/pages/session/SetLogger.tsx', 1], ['src/pages/history/SessionEditor.tsx', 1], ['src/pages/progress/GoalsPage.tsx', 1], ['src/ui/components/DatePicker.tsx', 1],
    ];
    for (const [f, n] of files) expect(read(f).match(/footer=\{/g)?.length, f).toBe(n);
  });
});
