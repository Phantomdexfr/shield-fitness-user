// The new-plan prompt (Phase 187, MILESTONE_19_PLAN 3.2, 3.8, 3.9, 8.3, 8.4). Pure. Of the person it takes only gender, height and body
// weight (`about`); it has no name, other body stats, photo, gym or account fields. With `routine` it is the change-routine wording (8.5, Phase 192).

import { isTimedSlug } from '../timed';
import { selectExercises, type AiExercise, type AiMachines } from './machines';

/** One of the person's own exercises. `slug` is the stored `my-...` slug. */
export interface AiOwnExercise extends AiExercise {
  name: string;
}

export interface PromptInput {
  /** Library exercises (`machine` = '' for none). */
  exercises: readonly AiExercise[];
  own?: readonly AiOwnExercise[];
  settings: AiMachines;
  /** What the app knows; a missing value is asked for. */
  about?: { sex?: 'm' | 'f'; weightKg?: number; heightCm?: number };
  /** Gym-hidden, in maintenance or "avoid": never sent. */
  never?: ReadonlySet<string>;
  muscleIds: readonly string[];
  /** The current routine as plan code: asks for a change instead of a new plan. */
  routine?: string;
  /** "Include my last 7 days" (Phase 194): the review text, sent with a change prompt only. */
  recent?: string;
}

const oneLine = (s: string): string => s.replace(/[\r\n|]+/g, ' ').replace(/\s+/g, ' ').trim();
const ownRef = (slug: string): string => `my:${slug.replace(/^my-/, '')}`;

/** `{LIST}`: one `# machine` group per machine (sorted), then `# none`, then `# my own`. */
export function exerciseList(input: PromptInput): string {
  const { exercises, own = [], settings, never } = input;
  const send = new Set(selectExercises([...exercises, ...own], settings, never).send);
  const groups = new Map<string, string[]>();
  for (const e of exercises) {
    if (!send.has(e.slug)) continue;
    const group = groups.get(e.machine) ?? [];
    group.push(isTimedSlug(e.slug) ? `${e.slug}*` : e.slug);
    groups.set(e.machine, group);
  }
  const names = [...groups.keys()].filter((m) => m !== '').sort();
  if (groups.has('')) names.push('');
  const out = names.map((m) => `# ${m || 'none'}\n${groups.get(m)!.sort().join(', ')}`);
  const mine = own.filter((e) => send.has(e.slug)).map((e) => `${ownRef(e.slug)} (${oneLine(e.name)})`);
  if (mine.length) out.push(`# my own\n${mine.sort().join(', ')}`);
  return out.join('\n');
}

function aboutText(about: PromptInput['about']): string {
  const gender = about?.sex ? (about.sex === 'm' ? 'male' : 'female') : 'not given, ask me';
  const weight = about?.weightKg ? `${about.weightKg} kg` : 'not given, ask me';
  return `ABOUT ME
- Gender: ${gender}
- Body weight: ${weight}
- Height: ${about?.heightCm ? `${about.heightCm} cm` : 'not given, ask me'}
In your first questions, confirm these three (or ask for any that is missing; I may choose not to say), and ask my age,
current working weights for the main lifts, and which muscles I want to focus on.
Use my answers, gender, height and body weight to choose exercises, sets, reps and starting loads. Do not assume my goal or focus from my
gender. For bodyweight moves, check that I can do the reps at my weight, or give an easier one. Put a suggested starting weight
in the exercise note when it helps.`;
}

export function buildPrompt(input: PromptInput): string {
  const { settings, muscleIds } = input;
  const equipment = [
    'Exercises: use only the slugs in LIST, spelled exactly. Make a custom exercise (CX) only when nothing in the list fits.',
    'LIST is grouped by machine. Each exercise names one machine only, so it may also need a bench or rack I did not list: ask if unsure.',
  ];
  if (settings.mode === 'hybrid' && settings.off.length)
    equipment.push(`You may also use these machines if the plan needs them: ${[...settings.off].sort().join(', ')}. Write such an exercise as CX with its usual name.`);
  if (settings.mode === 'anything') equipment.push('I have no equipment limit.');
  if (settings.typed.length) equipment.push(`I also have: ${settings.typed.map(oneLine).join(', ')}. Write their exercises as CX with machine "-".`);

  const ask = input.routine
    ? `Here is my current routine in the plan code:
${input.routine}
${input.recent ? `\nMy last 7 days:\n${input.recent}\n` : ''}
Ask me what I want to change, two or three questions at a time. Show what you will change in plain words. Only after I agree,
send the WHOLE routine as plan code, not only the changed lines. Keep the D tag of every day you keep, give new days an unused tag,
and keep the lines you do not change exactly as they are. You may keep an exercise that is not in LIST.`
    : `First ask me about my goal, experience, days per week, minutes per session, injuries and dislikes.
Ask two or three questions at a time and wait for my answer.

Then show the plan in plain words. Change it until I agree. Only after I agree, send the plan code.`;

  return `You are helping me plan my gym training. This is not medical advice; say so once.

${aboutText(input.about)}

${ask}

${equipment.join('\n')}

HOW TO HAND OVER THE PLAN
- After I agree, ask me: "Do you want the code to copy, or a QR picture?" Wait for my answer.
- Code: send the plan code in one code block.
- QR: only if you can generate a real, scannable QR image (for example by running code). It must hold exactly the plan code and
  nothing else. Show the code under it too. Never draw a QR by hand or with text characters.
- If you cannot make a real QR, or the plan is too long for one, say so and send the code.

PLAN CODE RULES
- One code block. Nothing else inside it. Fields are separated by |.
- SFAI1
- NAME|plan name (40 characters at most)
- DAY|D1|day name|mon      (weekday mon..sun, or - if I train on no fixed day)
- EX|slug|sets|reps|rest seconds|short note or empty       (reps like 8-12 or 10)
- A slug ending in * in LIST is timed: give seconds instead of reps, and leave the * out.
- For cardio: sets 1, reps 1, and write the minutes in the note.
- CX|short-id|Name|strength, bodyweight or cardio|machine slug or -|main muscles|helper muscles|steadying muscles
  then use it as EX|my:short-id|...   Use - for no muscles. Give at least one main muscle.
- Muscles must be these ids: ${muscleIds.join(', ')}
- At most 7 days. Last line: END|number of EX lines.

Example
SFAI1
NAME|Example
DAY|D1|Push|mon
EX|barbell-bench-press|4|6-10|150|pause on chest
EX|my:landmine-press|3|8-12|90|
CX|landmine-press|Landmine Press|strength|-|front_delts|triceps,upper_chest|abs
END|2

LIST
${exerciseList(input)}`;
}
