import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const tidy = read('src/ui/styles/premium/tidy.css');
const block = tidy.slice(tidy.indexOf('/* Phase 147-a'));
const logger = read('src/ui/styles/premium/logger.css');

describe('Phase 147-a symmetry fixes', () => {
  it('every new rule sits under a Premium selector, with tokens only', () => {
    const css = block.replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...css.matchAll(/(^|\})\s*([^{}]+)\{/g)].map((m) => m[2]!.trim());
    expect(selectors.length).toBeGreaterThan(4);
    for (const s of selectors) expect(s.startsWith(':root[data-ux-')).toBe(true);
    expect(/#[0-9a-fA-F]{3,8}\b/.test(block.replace(/\/\*[\s\S]*?\*\//g, ''))).toBe(false);
    expect(block).not.toMatch(/ellipsis|line-clamp/);
  });

  it('buttons, icon buttons and logged sets are real 44 px targets', () => {
    expect(block).toMatch(/\.sf-btn--secondary,\s*:root\[data-ux-controls='premium'\] \.sf-btn--danger \{\s*min-height: var\(--touch-min\)/);
    expect(block).not.toMatch(/controls='premium'\] \.sf-btn \{/);
    expect(block).toMatch(/\.sf-iconbtn \{\s*width: var\(--size-icon\)[\s\S]*?height: var\(--size-icon\)/);
    expect(logger).toMatch(/\.sf-fx__head \.sf-iconbtn \{[^}]*height: var\(--size-icon\)/);
    expect(logger).toMatch(/\.sf-lg--focus \.sf-lg__set \{[^}]*min-height: var\(--touch-min\)/);
  });

  it('the tool pair, the new-exercise actions and the muscle tiles are equal', () => {
    expect(block).toMatch(/\.sf-lg__tools > \.sf-btn \{\s*flex: 1 1 0/);
    expect(block).toMatch(/\.sf-cx__actions > \.sf-btn \{\s*flex: 1 1 0/);
    expect(block).toMatch(/\.sf-lib__mt \{\s*width: 80px/);
  });

  it('the sideways chip rows are marked and the Classic base rules are unchanged', () => {
    expect(read('src/pages/library/LibraryPage.tsx').match(/data-scroll-row/g)!.length).toBe(5);
    expect(read('src/ui/search/SearchBox.tsx')).toContain('data-scroll-row');
    expect(read('src/pages/session/PlateSheet.tsx')).toContain('data-scroll-row');
    expect(read('src/pages/session/SetLogger.tsx')).toContain('sf-rt__row sf-lg__tools');
    expect(read('src/ui/styles/components.css')).toContain('min-height: 40px;');
  });

  it('the allow-list has a written reason on every entry', () => {
    const d = JSON.parse(read('scripts/symmetry-allow.json')) as { entries: { reason?: string }[] };
    expect(d.entries.length).toBeGreaterThan(0);
    for (const e of d.entries) expect((e.reason ?? '').trim().length).toBeGreaterThan(20);
  });
});
