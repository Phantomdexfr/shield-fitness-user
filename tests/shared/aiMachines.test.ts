import { describe, expect, it } from 'vitest';
import { addTyped, DEFAULT_AI_MACHINES as D, parseAiMachines, removeTyped, selectExercises, setAllMachines, setMachine, type AiMode } from '../../src/shared/aiPlan/machines';

const ex = [{ slug: 'bench', machine: 'bench-m' }, { slug: 'press', machine: 'press-m' }, { slug: 'push-up', machine: '' }];
const run = (mode: AiMode, never?: Set<string>) => selectExercises(ex, { ...D, off: ['press-m'], mode }, never);

describe('AI machine settings', () => {
  it('starts with all on and mine + bodyweight', () => {
    expect(parseAiMachines(undefined)).toEqual(D);
    expect(parseAiMachines({ off: ['a', 'a', 1], mode: 'nope', typed: 'x' })).toEqual({ off: ['a'], mode: 'mine_bw', typed: [] });
  });
  it('switches one and all', () => {
    const one = setMachine(setMachine(D, 'a', false), 'a', false);
    expect(one.off).toEqual(['a']);
    expect(setMachine(one, 'a', true).off).toEqual([]);
    expect(setAllMachines(D, ['a', 'b'], false).off).toEqual(['a', 'b']);
    expect(setAllMachines(one, ['a', 'b'], true).off).toEqual([]);
  });
  it('adds and removes typed machines without copies', () => {
    const s = addTyped(D, '  Sled   push ');
    expect(s.typed).toEqual(['Sled push']);
    expect(addTyped(s, 'sled PUSH')).toBe(s);
    expect(addTyped(s, 'Leg Press', ['leg press'])).toBe(s);
    expect(addTyped(s, ' ')).toBe(s);
    expect(removeTyped(s, 'Sled push').typed).toEqual([]);
  });
  it('selects exercises per mode', () => {
    expect(run('mine')).toEqual({ send: ['bench'], outsideAllowed: false });
    expect(run('mine_bw')).toEqual({ send: ['bench', 'push-up'], outsideAllowed: false });
    expect(run('hybrid')).toEqual({ send: ['bench', 'push-up'], outsideAllowed: true });
    expect(run('anything')).toEqual({ send: ['bench', 'press', 'push-up'], outsideAllowed: true });
  });
  it('never sends excluded exercises; all off leaves bodyweight', () => {
    expect(run('anything', new Set(['bench'])).send).toEqual(['press', 'push-up']);
    expect(selectExercises(ex, setAllMachines(D, ['bench-m', 'press-m'], false)).send).toEqual(['push-up']);
  });
});
