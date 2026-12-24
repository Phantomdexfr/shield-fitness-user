// Phase 159 gate: release 1.7.0 (Milestone 16). Static checks only (no browser, no build).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('release 1.7.0 gate', () => {
  it('version is at least 1.7.0 (Phase 169 moved it to 1.8.0; release180.test.ts pins that)', () => {
    const v = JSON.parse(read('package.json')).version as string;
    const [major = 0, minor = 0] = v.split('.').map(Number);
    expect(major * 100 + minor).toBeGreaterThanOrEqual(107);
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.version).toBe(v);
    expect(lock.packages[''].version).toBe(v);
  });
  it('the owner checklist exists and covers both phones and the Milestone 16 items', () => {
    expect(existsSync(join(ROOT, 'docs/OWNER_CHECKLIST_1.7.0.md'))).toBe(true);
    const doc = read('docs/OWNER_CHECKLIST_1.7.0.md').toLowerCase();
    for (const w of ['iphone', 'android', '2/x', 'replay', 'neck', 'drag', 'badge sheet', 'lats', 'striated', 'classic', 'cc by-sa']) expect(doc).toContain(w);
  });
});
