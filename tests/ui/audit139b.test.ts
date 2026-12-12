// Phase 139-b: the symmetry audit fixes stay in the Premium CSS (new routine weekday row = 7 equal cells; Atlas muscle cells never split a word).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/ui/styles/premium/screens.css', 'utf8');
const setup = readFileSync('src/pages/routines/RoutineSetupPage.tsx', 'utf8');

describe('Phase 139-b audit fixes', () => {
  it('the weekday chips are an equal seven-column grid', () => {
    expect(setup).toContain('sf-rt__chips sf-rt__chips--week');
    expect(css).toMatch(/sf-rt__chips--week \{[^}]*repeat\(7, minmax\(0, 1fr\)\)/);
  });
  it('Atlas muscle cells do not break words and use one column on a phone', () => {
    expect(css).toMatch(/\.sf-atlas__unit \{ overflow-wrap: normal; hyphens: manual; \}/);
    expect(css).toMatch(/\.sf-atlas__units \{ grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 200px\), 1fr\)\); \}/);
  });
});
