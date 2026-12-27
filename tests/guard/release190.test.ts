// Phase 184 gate: release 1.9.0 (Milestone 18). Static checks only (no browser, no build).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(join(__dirname, '../..', p), 'utf8');

describe('release 1.9.0 gate', () => {
  it('version is at least 1.9.0 (Phase 207 moved it to 1.11.0; release1110.test.ts pins that)', () => {
    const v = JSON.parse(read('package.json')).version as string;
    const [major = 0, minor = 0] = v.split('.').map(Number);
    expect(major > 1 || (major === 1 && minor >= 9)).toBe(true);
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.version).toBe(v);
    expect(lock.packages[''].version).toBe(v);
  });
  it('the owner checklist covers both phones and the Milestone 18 items', () => {
    const doc = read('docs/OWNER_CHECKLIST_1.9.0.md').toLowerCase();
    for (const w of ['iphone', 'android', 'header', 'train anyway', 'opening animation', 'replay', 'atlas', 'similar day', 'tracker', 'history', 'calendar', 'backup', 'classic']) expect(doc).toContain(w);
  });
});
