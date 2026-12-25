// Phase 124: friendly dates, the Me profile's recent chips, the logger row moved to Settings, the tip button in the header (CSS), Train without duplicates.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { friendlyDay } from '../../src/shared/dates';
import { recentSessions } from '../../src/shared/meProfile';
import { rowsFor } from '../../src/pages/settings/SettingsGroupPage';
import type { Session } from '../../src/shared/session';

const W = { today: 'Today', yesterday: 'Yesterday' };
const sess = (id: string, startedAt: string, endedAt: string | undefined, dayName?: string) => ({ id, clientId: id, startedAt, ...(endedAt ? { endedAt } : {}), ...(dayName ? { dayName } : {}), items: [] }) as unknown as Session;

describe('friendlyDay', () => {
  it('words today and yesterday, else weekday day month, never an ISO date', () => {
    expect(friendlyDay('2026-12-12', '2026-12-12', W)).toBe('Today');
    expect(friendlyDay('2026-12-11', '2026-12-12', W)).toBe('Yesterday');
    expect(friendlyDay('2026-12-08', '2026-12-12', W)).toBe('Tue 8 Dec');
    expect(friendlyDay('2026-12-08', '2026-12-12', W)).not.toMatch(/\d{4}-\d{2}/);
  });
  it('leaves a bad key alone', () => {
    expect(friendlyDay('nope', '2026-12-12', W)).toBe('nope');
  });
});

describe('recentSessions', () => {
  it('takes the newest 3 finished sessions, skips an open one, uses the IST day', () => {
    const list = [
      sess('a', '2026-12-01T05:00:00.000Z', '2026-12-01T06:00:00.000Z', 'Push'),
      sess('b', '2026-12-05T05:00:00.000Z', '2026-12-05T06:00:00.000Z'),
      sess('c', '2026-12-09T19:00:00.000Z', '2026-12-09T20:00:00.000Z', 'Legs'),
      sess('d', '2026-12-10T05:00:00.000Z', '2026-12-10T06:00:00.000Z', 'Pull'),
      sess('open', '2026-12-11T05:00:00.000Z', undefined, 'Open'),
    ];
    const r = recentSessions(list, 3);
    expect(r.map((x) => x.id)).toEqual(['d', 'c', 'b']);
    expect(r[1]!.day).toBe('2026-12-10'); // 19:00 UTC is already the next IST day
    expect(r[2]!.name).toBe('');
  });
  it('none gives none', () => {
    expect(recentSessions([], 3)).toEqual([]);
  });
});

describe('Settings -> Workout', () => {
  it('holds the set logger choice (moved from Train)', () => {
    expect(rowsFor('workout-flow').some((r) => r.kind === 'logger')).toBe(true);
  });
});

describe('source rules', () => {
  const read = (p: string) => readFileSync(p, 'utf8');
  it('Train no longer has the logger block, nor History / Progress rows in the Premium ways group', () => {
    const src = read('src/pages/session/TrainPage.tsx');
    expect(src).not.toContain('LoggerChoice');
    const premiumPart = src.slice(src.indexOf('{premium ? ('), src.indexOf(') : ('));
    expect(premiumPart).not.toContain("href=\"/history\" />\n            <Row label={t('fs.train.progress')}");
    expect(premiumPart).not.toContain("t('fs.train.progress')");
  });
  it('the tip button is a 44 px header control (Phase 172) in Premium and Classic keeps the floating one', () => {
    expect(read('src/ui/styles/premium/shell.css')).toMatch(/\.sf-pagetip \{[^}]*top: calc\(var\(--safe-top\)[^}]*width: 44px;[^}]*height: 44px;/s);
    expect(read('src/ui/styles/pagetip.css')).toContain('position: fixed');
    expect(read('src/ui/styles/premium/logger.css')).not.toMatch(/data-fx-bar='on'\] \.sf-pagetip/);
  });
  it('Quick tiles are neutral (no gold) in Premium Today', () => {
    const css = read('src/ui/styles/premium/today.css');
    const i = css.indexOf('.sf-qtile__ico');
    expect(css.slice(i, i + 260)).not.toContain('gold');
  });
});
