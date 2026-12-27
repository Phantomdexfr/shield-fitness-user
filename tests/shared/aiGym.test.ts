// Phase 194: the gym photo code and the weekly coach.
import { describe, expect, it } from 'vitest';
import { applyGym, buildPhotoPrompt, readGymCode } from '../../src/shared/aiPlan/gym';
import { DEFAULT_AI_MACHINES } from '../../src/shared/aiPlan/machines';
import { buildPrompt } from '../../src/shared/aiPlan/prompt';
import { weeklyReviewText, type AiHistory } from '../../src/shared/aiReview';

const slugs = ['olympic-flat-bench', 'cable-crossover', 'leg-press'];

describe('gym photo code', () => {
  it('reads the sample code: two on, the unknown one listed', () => {
    expect(readGymCode('SFGYM1|olympic-flat-bench,cable-crossover,rocket', slugs)).toEqual({ ok: true, on: ['olympic-flat-bench', 'cable-crossover'], unknown: ['rocket'] });
  });
  it('forgives chat text, fences, bold, case and spaces; the last line wins', () => {
    const reply = 'Here you go:\nSFGYM1|leg-press\n```\n**sfgym1| Cable-Crossover , olympic-flat-bench**\n```\nDone.';
    expect(readGymCode(reply, slugs)).toEqual({ ok: true, on: ['cable-crossover', 'olympic-flat-bench'], unknown: [] });
  });
  it('refuses text with no listed machine, including the prompt itself', () => {
    for (const text of ['', 'hello', 'SFGYM1|', 'SFGYM1|rocket', buildPhotoPrompt(slugs)]) expect(readGymCode(text, slugs)).toEqual({ ok: false });
  });
  it('sets listed on and the rest off, keeping mode and typed machines', () => {
    const before = { off: ['leg-press'], mode: 'hybrid' as const, typed: ['Sled'] };
    expect(applyGym(before, slugs, ['leg-press'])).toEqual({ off: ['olympic-flat-bench', 'cable-crossover'], mode: 'hybrid', typed: ['Sled'] });
  });
});

const history: AiHistory = {
  names: { bench: 'Bench Press' },
  sessions: [
    {
      id: 's1', dayName: 'Push', startedAt: '2026-12-24T12:00:00Z', endedAt: '2026-12-24T13:00:00Z',
      items: [{ ref: { kind: 'lib', slug: 'bench' }, status: 'done', sets: [{ weightKg: 60, reps: 8 }] }],
    } as never,
  ],
};

describe('weekly coach', () => {
  const text = weeklyReviewText(history, '2026-12-27', { units: 'kg', include: { name: true, bodyweight: true, bodyStats: true } });

  it('covers 7 days with no intro and nothing personal', () => {
    expect(text).toContain('RANGE: 2026-12-21 to 2026-12-27 | 1 sessions');
    expect(text).toContain('Bench Press: 60 kg x 8');
    expect(text).not.toMatch(/Review my training|NAME:|BODY STATS|bodyweight=/);
  });
  it('goes into the change prompt only', () => {
    const base = { exercises: [], settings: DEFAULT_AI_MACHINES, muscleIds: ['chest'] };
    const change = buildPrompt({ ...base, routine: 'SFAI1\nEND|0', recent: text });
    expect(change).toContain(`My last 7 days:\n${text}\n\nAsk me what`);
    expect(buildPrompt({ ...base, routine: 'SFAI1\nEND|0' })).not.toContain('My last 7 days');
    expect(buildPrompt({ ...base, recent: text })).not.toContain('My last 7 days');
  });
});
