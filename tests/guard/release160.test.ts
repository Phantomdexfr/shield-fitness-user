// Phase 148 gate: release 1.6.0 (Milestone 15, fit and finish II). Static checks only (no browser, no build).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');


describe('release 1.6.0 gate', () => {
  it('version is at least 1.6.0 (Phase 159 moved it to 1.7.0; release170.test.ts pins that)', () => {
    const v = JSON.parse(read('package.json')).version as string;
    const lock = JSON.parse(read('package-lock.json'));
    expect(v.localeCompare('1.6.0', undefined, { numeric: true })).toBeGreaterThanOrEqual(0);
    expect(lock.version).toBe(v);
    expect(lock.packages[''].version).toBe(v);
  });

  it('the owner checklist exists and covers iPhone, Android and the Milestone 15 items', () => {
    expect(existsSync(join(ROOT, 'docs/OWNER_CHECKLIST_1.6.0.md'))).toBe(true);
    const doc = read('docs/OWNER_CHECKLIST_1.6.0.md').toLowerCase();
    for (const w of ['iphone', 'android', 'wheel', 'add exercise', 'body stats', 'ai review', 'tap a wheel to unlock']) expect(doc).toContain(w);
  });
});
