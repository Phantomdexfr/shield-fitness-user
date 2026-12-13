// Phase 148 gate: release 1.6.0 (Milestone 15, fit and finish II). Static checks only (no browser, no build).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');


describe('release 1.6.0 gate', () => {
  it('version is 1.6.0 in package.json and in both places of the lock file', () => {
    expect(JSON.parse(read('package.json')).version).toBe('1.6.0');
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.version).toBe('1.6.0');
    expect(lock.packages[''].version).toBe('1.6.0');
  });

  it('the owner checklist exists and covers iPhone, Android and the Milestone 15 items', () => {
    expect(existsSync(join(ROOT, 'docs/OWNER_CHECKLIST_1.6.0.md'))).toBe(true);
    const doc = read('docs/OWNER_CHECKLIST_1.6.0.md').toLowerCase();
    for (const w of ['iphone', 'android', 'wheel', 'add exercise', 'body stats', 'ai review', 'tap a wheel to unlock']) expect(doc).toContain(w);
  });
});
