import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_AI_MACHINES as D, type AiMode } from '../../src/shared/aiPlan/machines';
import { buildPrompt, exerciseList, type PromptInput } from '../../src/shared/aiPlan/prompt';

const dir = 'src/dataset/generated';
const load = (prefix: string) => JSON.parse(readFileSync(`${dir}/${readdirSync(dir).find((f) => f.startsWith(prefix))!}`, 'utf8'));
const index = load('exercises.index.') as { cols: string[]; rows: unknown[][] };
const at = (c: string) => index.cols.indexOf(c);
const exercises = index.rows.map((r) => ({ slug: r[at('slug')] as string, machine: (r[at('machine')] as string | null) ?? '' }));
const muscleIds = (load('muscles.').muscles as { id: string }[]).map((m) => m.id);
const real: PromptInput = { exercises, settings: D, muscleIds };

const small: PromptInput = {
  exercises: [{ slug: 'b-press', machine: 'bench' }, { slug: 'leg-press', machine: 'sled' }, { slug: 'plank', machine: '' }],
  own: [{ slug: 'my-sled-drag', name: 'Sled|Drag\nnow', machine: '' }],
  settings: D,
  muscleIds: ['chest', 'abs'],
};
const list = (mode: AiMode) => exerciseList({ ...small, settings: { ...D, off: ['sled'], mode } });

describe('AI prompt', () => {
  it('filters by mode and marks timed and own exercises', () => {
    expect(list('mine')).toBe('# bench\nb-press');
    expect(list('mine_bw')).toBe('# bench\nb-press\n# none\nplank*\n# my own\nmy:sled-drag (Sled Drag now)');
    expect(list('hybrid')).toBe(list('mine_bw'));
    expect(list('anything')).toContain('# sled\nleg-press');
    expect(exerciseList({ ...small, never: new Set(['plank', 'my-sled-drag']) })).not.toMatch(/plank|sled-drag/);
  });
  it('adds the equipment lines only when they apply', () => {
    const p = (mode: AiMode, typed: string[] = []) => buildPrompt({ ...small, settings: { off: ['sled'], mode, typed } });
    expect(p('hybrid')).toContain('if the plan needs them: sled.');
    expect(p('mine_bw')).not.toContain('if the plan needs them');
    expect(p('anything')).toContain('I have no equipment limit.');
    expect(p('mine', ['Tyre'])).toContain('I also have: Tyre.');
    expect(p('mine')).not.toContain('I also have');
  });
  it('carries no other personal data even if the caller objects hold some', () => {
    const extra = { ...small, name: 'Ravi', bodyKg: 82.5, gym: 'Iron House', exercises: small.exercises.map((e) => ({ ...e, notes: 'bad knee' })) };
    const text = buildPrompt(extra);
    expect(text).not.toMatch(/Ravi|82\.5|Iron House|bad knee/);
  });
  it('sends gender and weight when known, and asks for them when not', () => {
    const known = buildPrompt({ ...small, about: { sex: 'f', weightKg: 61.5, heightCm: 164 } });
    expect(known).toContain('Gender: female');
    expect(known).toContain('Body weight: 61.5 kg');
    expect(known).toContain('Height: 164 cm');
    expect(buildPrompt(small)).toContain('Body weight: not given, ask me');
  });
  it('tells the chatbot to ask for code or QR', () => {
    const text = buildPrompt(small);
    expect(text).toContain('Do you want the code to copy, or a QR picture?');
    expect(text).toContain('Never draw a QR by hand');
  });
  it('holds the whole real library within the size budget', () => {
    expect(exercises).toHaveLength(634);
    const sizes = (['mine', 'mine_bw', 'hybrid', 'anything'] as const).map((mode) => buildPrompt({ ...real, settings: { ...D, mode } }).length);
    const bodyOnly = buildPrompt({ ...real, settings: { ...D, off: [...new Set(exercises.map((e) => e.machine).filter(Boolean))] } }).length;
    console.log('prompt characters', { mine: sizes[0], mine_bw: sizes[1], hybrid: sizes[2], anything: sizes[3], bodyOnly });
    expect(Math.max(...sizes)).toBeLessThan(22000);
  });
});
