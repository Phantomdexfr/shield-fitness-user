// Phase 169 gate: release 1.8.0 (Milestone 17). Static checks only (no browser, no build).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('release 1.8.0 gate', () => {
  it('version is at least 1.8.0 (release190.test.ts pins the current one)', () => {
    const v = JSON.parse(read('package.json')).version as string;
    const [major = 0, minor = 0] = v.split('.').map(Number);
    expect(major * 100 + minor).toBeGreaterThanOrEqual(108);
  });
  it('the owner checklist exists and covers both phones and the Milestone 17 items', () => {
    expect(existsSync(join(ROOT, 'docs/OWNER_CHECKLIST_1.8.0.md'))).toBe(true);
    const doc = read('docs/OWNER_CHECKLIST_1.8.0.md').toLowerCase();
    for (const w of ['iphone', 'android', 'calendar', 'all workouts', 'tracker', 'deload', 'cut', 'fit to time', 'cardio', 'classic']) expect(doc).toContain(w);
  });
});
