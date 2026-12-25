// Phase 184 gate: release 1.9.0 (Milestone 18). Static checks only (no browser, no build).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(join(__dirname, '../..', p), 'utf8');

describe('release 1.9.0 gate', () => {
  it('version is 1.9.0 in package.json and in both places of the lock file', () => {
    expect(JSON.parse(read('package.json')).version).toBe('1.9.0');
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.version).toBe('1.9.0');
    expect(lock.packages[''].version).toBe('1.9.0');
  });
  it('the owner checklist covers both phones and the Milestone 18 items', () => {
    const doc = read('docs/OWNER_CHECKLIST_1.9.0.md').toLowerCase();
    for (const w of ['iphone', 'android', 'header', 'train anyway', 'opening animation', 'replay', 'atlas', 'similar day', 'tracker', 'history', 'calendar', 'backup', 'classic']) expect(doc).toContain(w);
  });
});
