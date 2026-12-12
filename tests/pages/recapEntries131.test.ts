// Phase 131: entry points. Pure checks (no DOM): the off switch, which weeks get "Play week", empty days, and the strings.
import { describe, expect, it } from 'vitest';
import { defaultOf, parsePref, prefDef } from '../../src/shared/settings';
import { planWeeks } from '../../src/shared/recapPlayer';
import { en } from '../../src/i18n/en';
import type { Session } from '../../src/shared/session';

const mk = (id: string, iso: string): Session => ({
  id, clientId: id, startedAt: iso, endedAt: new Date(Date.parse(iso) + 3_000_000).toISOString(),
  items: [{ ref: { kind: 'lib', slug: 'x' }, status: 'done', order: 0, sets: [{ weightKg: 50, reps: 8, tag: 'normal', doneAt: iso }] }],
});

describe('replay after a workout (off switch)', () => {
  it('is a boolean pref, on by default, and can be switched off', () => {
    expect(prefDef('appearance.recapAuto')).toBeDefined();
    expect(defaultOf('appearance.recapAuto')).toBe(true);
    expect(parsePref('appearance.recapAuto', false)).toBe(false);
  });
});

describe('Play week only for a finished week', () => {
  const now = Date.parse('2026-12-12T10:00:00.000Z'); // Saturday
  it('the current Mon-Sun week (no routine) is not finished, an earlier one is', () => {
    const weeks = planWeeks([mk('a', '2026-12-09T04:00:00.000Z'), mk('b', '2026-11-30T04:00:00.000Z')], null, now);
    const playable = weeks.filter((w) => w.finished && w.sessionIds.length > 0);
    expect(playable.map((w) => w.from)).toEqual(['2026-11-30']);
  });
  it('no sessions means no week at all (no Play button for an empty week)', () => {
    expect(planWeeks([], null, now)).toEqual([]);
  });
});

describe('strings', () => {
  it('every new key exists', () => {
    for (const k of ['rp.playSession', 'rp.playDay', 'rp.playWeek', 'rp.weeks', 'st.appearance.recapAuto', 'st.appearance.recapAuto.hint']) expect(k in en, k).toBe(true);
  });
});
