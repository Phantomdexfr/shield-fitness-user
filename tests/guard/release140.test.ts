// Phase 132 gate: release 1.4.0 (Milestone 13, trust and polish). Static checks only (no browser, no build).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('release 1.4.0 gate', () => {
  it('version is 1.4.0 in package.json and in both places of the lock file', () => {
    expect(JSON.parse(read('package.json')).version).toBe('1.4.0');
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.version).toBe('1.4.0');
    expect(lock.packages[''].version).toBe('1.4.0');
  });

  it('the owner checklist exists and covers iPhone, Android and every item the phase names', () => {
    expect(existsSync(join(ROOT, 'docs/OWNER_CHECKLIST_1.4.0.md'))).toBe(true);
    const doc = read('docs/OWNER_CHECKLIST_1.4.0.md').toLowerCase();
    for (const w of ['iphone', 'android', 'assist', 'timer', 'reload', 'calf', 'push-up', 'last time', 'swipe between tabs', 'swipe a set', 'experience', 'after finish', 'play week', 'reduced', 'classic']) {
      expect(doc, w).toContain(w);
    }
  });
});
