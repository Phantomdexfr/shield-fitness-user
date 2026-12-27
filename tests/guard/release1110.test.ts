// Phase 207 gate: release 1.11.0 (Milestones 19 and 20). Static checks only (no browser, no build).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(join(__dirname, '../..', p), 'utf8');

describe('release 1.11.0 gate', () => {
  it('version is a 1.11 release in package.json and in both places of the lock file', () => {
    expect(JSON.parse(read('package.json')).version).toMatch(/^1\.11\./);
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.version).toMatch(/^1\.11\./);
    expect(lock.packages[''].version).toBe(lock.version);
  });
  it('the owner checklist covers two phones and the Milestone 20 items', () => {
    const doc = read('docs/OWNER_CHECKLIST_1.11.0.md').toLowerCase();
    for (const w of ['phone a', 'phone b', 'iphone', 'android', 'phase 197', 'invite', 'live', 'view', 'compare', 'stop watching', 'stop all', 'offline', 'backup']) expect(doc).toContain(w);
  });
});
