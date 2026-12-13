import { describe, expect, it } from 'vitest';
import { aiReviewText, DEFAULT_OPTIONS, type AiHistory } from '../../src/shared/aiReview';
import { performedOrder, type SessionItem, type SetLog, type Session } from '../../src/shared/session';

const D = '2026-11-13';
const at = (hm: string): string => `${D}T${hm}:00.000Z`;
const set = (hm: string | undefined, tag: SetLog['tag'] = 'normal', w = 20): SetLog =>
  ({ weightKg: w, reps: 8, tag, doneAt: hm as string });
const item = (slug: string, order: number, sets: SetLog[], extra: Partial<SessionItem> = {}): SessionItem =>
  ({ ref: { kind: 'lib', slug }, status: sets.length ? 'done' : 'todo', sets, order, ...extra });
const slugs = (items: readonly SessionItem[]): string[] => items.map((i) => (i.ref.kind === 'lib' ? i.ref.slug : 'custom'));

const NAMES: Record<string, string> = { a: 'Alpha Press', b: 'Bravo Row', c: 'Charlie Curl', d: 'Delta Dip' };
const hist = (sessions: Session[]): AiHistory => ({ sessions, names: NAMES, machines: {}, weights: {}, muscleNames: {}, notes: {} });
const sess = (id: string, items: SessionItem[], day = D): Session => ({
  id,
  clientId: id,
  startedAt: `${day}T04:30:00.000Z`,
  endedAt: `${day}T05:30:00.000Z`,
  dayName: 'Mixed',
  items,
});
const text = (s: Session[], scope: Parameters<typeof aiReviewText>[0]): string => aiReviewText(scope, hist(s), DEFAULT_OPTIONS);
const lines = (t: string): string[] => t.split('\n');

describe('performedOrder (pure helper)', () => {
  it('done in a different order than the list: sorted by the first set time', () => {
    const items = [item('a', 0, [set(at('04:50'))]), item('b', 1, [set(at('04:35'))]), item('c', 2, [set(at('04:42'))])];
    expect(slugs(performedOrder(items))).toEqual(['b', 'c', 'a']);
  });

  it('a tie keeps the list order', () => {
    const items = [item('a', 0, [set(at('04:40'))]), item('b', 1, [set(at('04:40'))]), item('c', 2, [set(at('04:30'))])];
    expect(slugs(performedOrder(items))).toEqual(['c', 'a', 'b']);
  });

  it('items with no sets go after the performed ones, in list order', () => {
    const items = [item('a', 0, []), item('b', 1, [set(at('04:50'))]), item('c', 2, []), item('d', 3, [set(at('04:35'))])];
    expect(slugs(performedOrder(items))).toEqual(['d', 'b', 'a', 'c']);
  });

  it('a warm-up counts as the first touch', () => {
    const items = [item('a', 0, [set(at('04:50')), set(at('04:55'))]), item('b', 1, [set(at('04:52'), 'normal'), set(at('04:40'), 'warmup')])];
    expect(slugs(performedOrder(items))).toEqual(['b', 'a']);
  });

  it('the first touch is the earliest set, not the first in the array', () => {
    const items = [item('a', 0, [set(at('04:50'))]), item('b', 1, [set(at('04:58')), set(at('04:30'))])];
    expect(slugs(performedOrder(items))).toEqual(['b', 'a']);
  });

  it('a missing doneAt on an item with sets: the whole session stays in list order', () => {
    const items = [item('a', 0, [set(at('04:50'))]), item('b', 1, [set(at('04:35'))]), item('c', 2, [set(undefined)])];
    expect(slugs(performedOrder(items))).toEqual(['a', 'b', 'c']);
  });

  it('an unreadable doneAt falls back too, and a set with no doneAt in a later set counts', () => {
    const items = [item('a', 0, [set(at('04:50'))]), item('b', 1, [set(at('04:35')), set('not a time')])];
    expect(slugs(performedOrder(items))).toEqual(['a', 'b']);
  });

  it('a missing doneAt on an item with NO sets does not trigger the fallback', () => {
    const items = [item('a', 0, [set(at('04:50'))]), item('b', 1, [set(at('04:35'))]), item('c', 2, [])];
    expect(slugs(performedOrder(items))).toEqual(['b', 'a', 'c']);
  });

  it('superset: ordered by each first set, so a pair with alternating sets stays together', () => {
    const items = [
      item('a', 0, [set(at('04:40')), set(at('04:44'))], { supersetGroup: 'g' }),
      item('b', 1, [set(at('04:42')), set(at('04:46'))], { supersetGroup: 'g' }),
      item('c', 2, [set(at('04:30'))]),
    ];
    expect(slugs(performedOrder(items))).toEqual(['c', 'a', 'b']);
    // list order reversed in the data but the first sets say a then b
    const flipped = [
      item('b', 0, [set(at('04:42')), set(at('04:46'))], { supersetGroup: 'g' }),
      item('a', 1, [set(at('04:40')), set(at('04:44'))], { supersetGroup: 'g' }),
    ];
    expect(slugs(performedOrder(flipped))).toEqual(['a', 'b']);
  });

  it('uses the list order field, not the array position, and does not change its input', () => {
    const items = [item('b', 1, [set(at('04:40'))]), item('a', 0, [set(at('04:40'))])];
    const before = JSON.stringify(items);
    expect(slugs(performedOrder(items))).toEqual(['a', 'b']);
    expect(JSON.stringify(items)).toBe(before);
  });

  it('no items gives an empty list', () => {
    expect(performedOrder([])).toEqual([]);
  });
});

describe('AI review text follows the performed order', () => {
  const done = sess('s1', [
    item('a', 0, [set(at('04:50')), set(at('04:53'))]),
    item('b', 1, [set(at('04:35')), set(at('04:38'))]),
    item('c', 2, []),
    item('d', 3, [set(at('04:42'))]),
  ]);

  it('single session: exercises appear in performed order and the numbering follows it', () => {
    const t = lines(text([done], { kind: 'session', id: 's1' }));
    const numbered = t.filter((l) => /^\d+\) /.test(l));
    expect(numbered).toEqual(['1) Bravo Row', '2) Delta Dip', '3) Alpha Press']);
  });

  it('the count and the numbers have no gaps when an item prints nothing', () => {
    const t = text([done], { kind: 'session', id: 's1' });
    expect(t).not.toMatch(/4\) /);
    expect(t).toContain('3 exercises');
  });

  it('missing doneAt: the single-session text uses list order for every item', () => {
    const old = sess('s2', [item('a', 0, [set(at('04:50'))]), item('b', 1, [set(at('04:35'))]), item('d', 2, [set(undefined)])]);
    const numbered = lines(text([old], { kind: 'session', id: 's2' })).filter((l) => /^\d+\) /.test(l));
    expect(numbered).toEqual(['1) Alpha Press', '2) Bravo Row', '3) Delta Dip']);
  });

  it('range review: each session line lists the exercises in performed order', () => {
    const second = sess(
      's3',
      [item('c', 0, [set(at('04:59'))]), item('a', 1, [set(at('04:31'))])],
      '2026-11-14',
    );
    const t = lines(text([done, second], { kind: 'range', from: '2026-11-09', to: '2026-11-20' }));
    const l1 = t.find((l) => l.includes('Bravo Row:')) as string;
    const l2 = t.find((l) => l.includes('Charlie Curl:')) as string;
    expect(l1.indexOf('Bravo Row')).toBeLessThan(l1.indexOf('Delta Dip'));
    expect(l1.indexOf('Delta Dip')).toBeLessThan(l1.indexOf('Alpha Press'));
    expect(l2.indexOf('Alpha Press')).toBeLessThan(l2.indexOf('Charlie Curl'));
  });

  it('range review: an old session with a missing doneAt keeps list order on its own line only', () => {
    const old = sess('s4', [item('a', 0, [set(at('04:50'))]), item('b', 1, [set(undefined)])], '2026-11-12');
    const t = lines(text([old, done], { kind: 'range', from: '2026-11-09', to: '2026-11-20' }));
    const oldLine = t.find((l) => l.includes('Alpha Press:') && l.includes('Bravo Row:') && l.indexOf('Alpha Press') < l.indexOf('Bravo Row')) as string;
    expect(oldLine).toBeTruthy();
    const newLine = t.find((l) => l.includes('Delta Dip:')) as string;
    expect(newLine.indexOf('Bravo Row')).toBeLessThan(newLine.indexOf('Alpha Press'));
  });

  it('the input sessions are not changed by the review', () => {
    const before = JSON.stringify(done);
    text([done], { kind: 'session', id: 's1' });
    expect(JSON.stringify(done)).toBe(before);
  });
});
