import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const css = read('src/ui/styles/base.css');
const main = read('src/main.tsx');

/** Rule bodies for every selector list that contains `needle`. */
const bodies = (needle: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => (m[1] as string).includes(needle)).map((m) => m[2] as string);

describe('Phase 133 native feel guard', () => {
  test('the shell and content are not selectable and show no touch callout', () => {
    const body = bodies(':where(.sf-shell *)').join(' ');
    expect(body).toMatch(/user-select:\s*none/);
    expect(body).toMatch(/-webkit-user-select:\s*none/);
    expect(body).toMatch(/-webkit-touch-callout:\s*none/);
  });
  test('the allow-list (input, textarea, contenteditable, .sf-selectable) re-enables selection', () => {
    const allow = [...css.matchAll(/([^{}]+)\{([^{}]*user-select:\s*text[^{}]*)\}/g)];
    expect(allow).toHaveLength(1);
    const sel = (allow[0]![1] as string);
    for (const s of ['input', 'textarea', '[contenteditable]', '.sf-selectable']) expect(sel).toContain(s);
    expect(allow[0]![2]).toMatch(/-webkit-user-select:\s*text/);
  });
  test('the deny list has lower specificity than the allow-list so inputs stay selectable', () => {
    // `.sf-shell *` would beat a bare `input`; it must be wrapped in :where().
    expect(css).not.toMatch(/(^|[\s,])\.sf-shell \*\s*[,{]/m);
  });
  test('tap highlight is transparent and images do not drag', () => {
    expect(css.match(/-webkit-tap-highlight-color:\s*transparent/g)!.length).toBeGreaterThanOrEqual(1);
    expect(css).toMatch(/img\s*\{[^}]*-webkit-user-drag:\s*none/);
  });
  test('one contextmenu listener blocks the menu except inside the allow-list', () => {
    expect(main.match(/addEventListener\('contextmenu'/g)).toHaveLength(1);
    expect(main).toContain('preventDefault');
    for (const s of ['input', 'textarea', '[contenteditable]', '.sf-selectable']) expect(main).toContain(s);
  });
  test('plan-share code, generated password and ticket are marked .sf-selectable', () => {
    expect(read('src/pages/share/SharePlanSheet.tsx')).toContain('sf-ps__code sf-selectable');
    for (const f of ['BackupPasswordPage', 'BackupForgotRedeemPage', 'BackupForgotStatusPage'])
      expect(read(`src/pages/settings/${f}.tsx`)).toContain('sf-st__title sf-selectable');
  });
  test('images: one dragstart block in main.tsx (Preact drops draggable={false})', () => {
    expect(main.match(/addEventListener\('dragstart'/g)).toHaveLength(1);
    expect(main).toContain('HTMLImageElement');
  });
});
