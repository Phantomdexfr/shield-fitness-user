// Phase 164: Deload / Cut start, stop, auto-end, stored meta, and what never leaves the phone.
import { describe, expect, it } from 'vitest';
import { DEFAULT_PHASE_PREFS as prefs, parseMeta, parsePhasePrefs, phaseOn, startPhase, stopPhase, type ScheduleMeta } from '../../src/shared/schedule';
import { cloneRoutine, type Routine } from '../../src/shared/routine';
import { repeatOf, type Session } from '../../src/shared/session';
import { toServerOps } from '../../src/shared/sync';

const empty: ScheduleMeta = { deloadWeeks: [] };
const on = (m: ScheduleMeta, day: string) => phaseOn(m, m, day);

describe('Deload', () => {
  const m = startPhase(empty, 'deload', '2026-12-02', prefs);
  it('covers 7 days and ends by itself', () => {
    expect(on(m, '2026-12-02')).toMatchObject({ kind: 'deload', week: 1 });
    expect(on(m, '2026-12-08')?.kind).toBe('deload');
    expect(on(m, '2026-12-09')).toBeNull();
    expect(on(m, '2026-12-01')).toBeNull();
  });
  it('can be 2 or 3 weeks', () => {
    expect(startPhase(empty, 'deload', '2026-12-02', { ...prefs, deloadWeeks: 3 }).phase?.endDay).toBe('2026-12-22');
  });
  it('stops at once, and is kept in the log', () => {
    const s = stopPhase(m, '2026-12-04');
    expect(s.phase).toBeUndefined();
    expect(on(s, '2026-12-04')).toBeNull();
    expect(on(s, '2026-12-03')?.kind).toBe('deload');
    expect(s.phaseLog).toHaveLength(1);
  });
});

describe('Cut', () => {
  const m = startPhase(empty, 'cut', '2026-12-02', prefs);
  it('counts weeks and runs until stopped', () => {
    expect(on(m, '2026-12-08')?.week).toBe(1);
    expect(on(m, '2026-12-09')?.week).toBe(2);
    expect(on(m, '2027-06-01')?.kind).toBe('cut');
    expect(on(stopPhase(m, '2026-12-20'), '2026-12-20')).toBeNull();
  });
  it('ends on its end date; an end date in the past is ignored', () => {
    const e = startPhase(empty, 'cut', '2026-12-02', prefs, '2026-12-10');
    expect(on(e, '2026-12-10')?.kind).toBe('cut');
    expect(on(e, '2026-12-11')).toBeNull();
    expect(startPhase(empty, 'cut', '2026-12-02', prefs, '2026-12-01').phase?.endDay).toBeUndefined();
  });
  it('is replaced by a Deload, one run at a time', () => {
    const d = startPhase(m, 'deload', '2026-12-10', prefs);
    expect(d.phaseLog?.[0]).toMatchObject({ kind: 'cut', stoppedOn: '2026-12-10' });
    expect(on(d, '2026-12-20')).toBeNull();
  });
  it('gives way to a marked deload week; Stop there removes only the mark', () => {
    const marked = { ...m, deloadWeeks: ['2026-12-07'] };
    expect(on(marked, '2026-12-09')).toEqual({ kind: 'deload', runId: null, week: 1 });
    const s = stopPhase(marked, '2026-12-09');
    expect(s.deloadWeeks).toEqual([]);
    expect(on(s, '2026-12-09')?.kind).toBe('cut');
  });
});

describe('stored data', () => {
  const meta = startPhase(startPhase(empty, 'cut', '2026-11-01', prefs), 'deload', '2026-12-02', prefs);
  const routine = { id: 'r', client_id: 'r', name: 'PPL', days: [], active: true, scheduleMeta: meta } as unknown as Routine;
  const session: Session = { id: 's', clientId: 's', startedAt: '2026-12-02T05:00:00.000Z', items: [], phase: { kind: 'deload', runId: 'x', week: 1 } };
  it('survives a save and reload', () => {
    expect(parseMeta(JSON.parse(JSON.stringify(meta)))).toEqual(meta);
    expect(parseMeta({ phase: { kind: 'bulk' }, phaseLog: 'x' })).toEqual(empty);
    expect(parsePhasePrefs({ cutSetsPct: 500, deloadWeeks: 9, minSets: 0 })).toEqual({ ...prefs, cutSetsPct: 100 });
  });
  it('is not uploaded to a gym server, copied to a duplicate or repeated from an old session', () => {
    const up = toServerOps('routines', 'put' as never, { ...routine, updated_at: 1 } as never)[0]!.body;
    expect(up.scheduleMeta).toEqual({ deloadWeeks: [] });
    const s = toServerOps('sessions', 'put' as never, { ...session, client_id: 's', updated_at: 1 } as never)[0]!.body;
    expect(s).not.toHaveProperty('phase');
    let n = 0;
    expect(cloneRoutine(routine, () => `n${n++}`).scheduleMeta).toEqual({ deloadWeeks: [] });
    expect(repeatOf(session, 't', Date.parse('2027-01-01'))).not.toHaveProperty('phase');
  });
});
