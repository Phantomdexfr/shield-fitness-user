// Reads and checks the `SFAI1` plan code (Phase 189, MILESTONE_19_PLAN 3.4, 3.5, 8.1, 8.2). Pure. Nothing is saved here.
// The error sentences are frozen wording and also go to the chatbot in the fix-it text, so they live beside the grammar.

import { fuzzySearch, type FuzzyIndex } from '../../dataset/fuzzy';
import { KINDS, nameKey, type CustomKind, type CustomMuscle, type CustomRole } from '../customExercise';
import { MAX_NOTE } from '../planShare/envelope';
import { MAX_DAYS, MAX_NAME } from '../routine';
import { selectExercises, type AiMachines } from './machines';

export const PLAN_SCHEMA = 'SFAI1';
export const MAX_TEXT = 60000;
export const MAX_DAY_LINES = 40;
export const MAX_CUSTOMS = 60;
const MAX_SETS = 30;
const MAX_REPS = 200;
const MAX_REST = 3600;
const MAX_CUSTOM_NAME = 60;
const MAX_ID = 57;
const MAX_MATCHES = 3;
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const EMPHASIS = { primary: 'high', secondary: 'medium', stabiliser: 'low' } as const;

export type PlanErrorCode =
  | 'no_plan' | 'too_long' | 'cut_off' | 'bad_line' | 'bad_number' | 'bad_text' | 'bad_weekday' | 'dup_day' | 'dup_custom'
  | 'no_day' | 'empty_plan' | 'too_many' | 'bad_kind' | 'bad_muscle' | 'no_primary';

export interface PlanError {
  code: PlanErrorCode;
  /** Line number in the block; the `SFAI1` line is 1. */
  line?: number;
  tag?: string;
  id?: string;
  muscle?: string;
}

const SENTENCES: Record<PlanErrorCode, string> = {
  no_plan: 'No plan code was found.',
  too_long: 'That text is too long.',
  cut_off: 'The code is cut off: the END line is missing or its number is wrong.',
  bad_line: 'Line {line} is not a plan line.',
  bad_number: 'Line {line}: check sets, reps or rest.',
  bad_text: 'Line {line}: a name is empty or too long.',
  bad_weekday: 'Line {line}: check the weekday.',
  dup_day: 'Day {tag} appears twice.',
  dup_custom: 'Exercise {id} is defined twice.',
  no_day: 'Line {line}: an exercise comes before any day.',
  empty_plan: 'The plan has no exercises.',
  too_many: 'Too many days, exercises or muscles.',
  bad_kind: 'Line {line}: kind must be strength, bodyweight or cardio.',
  bad_muscle: 'Line {line}: {muscle} is not a muscle id.',
  no_primary: 'Line {line}: give at least one main muscle.',
};

export const errorSentence = (e: PlanError): string =>
  SENTENCES[e.code].replace(/\{(line|tag|id|muscle)\}/g, (_, k: 'line' | 'tag' | 'id' | 'muscle') => String(e[k] ?? ''));

export interface ParseExercise {
  slug: string;
  name: string;
  /** Machine slug, or '' for none. */
  machine: string;
}

export interface ParseContext {
  library: readonly ParseExercise[];
  /** The person's own exercises (`slug` = the stored `my-...`). */
  own?: readonly ParseExercise[];
  muscleIds: readonly string[];
  machineSlugs: readonly string[];
  settings: AiMachines;
  /** Gym-hidden, in maintenance or "avoid". */
  never?: ReadonlySet<string>;
  /** Change mode: exercise slugs already in the routine. They are never `not_allowed`. */
  inRoutine?: ReadonlySet<string>;
  /** For close matches of an unknown exercise. */
  index?: FuzzyIndex;
}

export type PlanTarget = { kind: 'lib'; slug: string } | { kind: 'own'; slug: string } | { kind: 'custom'; id: string };
export type LineProblem = 'unknown_exercise' | 'not_allowed';

export interface PlanLine {
  line: number;
  /** As written in the code. */
  ref: string;
  /** Null only for `unknown_exercise`. */
  target: PlanTarget | null;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  note: string;
  /** Unsettled: the person picks another exercise or drops the line. */
  problem?: LineProblem;
  /** Close matches (exercise slugs) the person may pick for an unsettled line. */
  matches: string[];
  /** Outside the list but allowed (Hybrid, Anything). */
  flagged: boolean;
}

export interface PlanDay {
  tag: string;
  name: string;
  /** 0=Mon..6=Sun. */
  weekdays: number[];
  lines: PlanLine[];
}

/** A new custom exercise that a line uses. */
export interface PlanCustom {
  id: string;
  name: string;
  kind: CustomKind;
  machineSlug: string | null;
  muscles: CustomMuscle[];
  repMin: number;
  repMax: number;
}

export interface ParsedPlan {
  name: string;
  /** Union of the days' weekdays; empty = flexible. */
  weekdays: number[];
  days: PlanDay[];
  customs: PlanCustom[];
}

export type PlanNotice =
  | { code: 'unused_custom'; id: string }
  | { code: 'unknown_machine'; id: string; machine: string }
  | { code: 'name_matched'; id: string; slug: string };

export type ParseResult = { ok: true; plan: ParsedPlan; notices: PlanNotice[] } | { ok: false; errors: PlanError[] };

interface Row {
  line: number;
  text: string;
}

const clean = (text: string): string =>
  text
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\\_/g, '_');

const unbold = (s: string): string => s.trim().replace(/^\*\*/, '').replace(/\*\*$/, '').trim();
const isStart = (s: string): boolean => s.toUpperCase() === PLAN_SCHEMA;
const isEnd = (s: string): boolean => /^END\s*(\||$)/i.test(s);

/** The last complete block (`SFAI1` to `END`); blank lines and code fences dropped, line numbers kept. */
function findBlock(text: string): { rows: Row[] } | { error: 'no_plan' | 'cut_off' } {
  const lines = text.split(/\r\n|\r|\n/).map(unbold);
  let start = -1;
  let block: [number, number] | null = null;
  let seen = false;
  lines.forEach((l, i) => {
    if (isStart(l)) {
      start = i;
      seen = true;
    } else if (start >= 0 && isEnd(l)) {
      block = [start, i];
      start = -1;
    }
  });
  if (!block) return { error: seen ? 'cut_off' : 'no_plan' };
  const [from, to] = block as [number, number];
  const rows = lines.slice(from + 1, to + 1).map((l, i) => ({ line: i + 2, text: l }));
  return { rows: rows.filter((r) => r.text !== '' && !r.text.startsWith('```')) };
}

const whole = (s: string, min: number, max: number): number | null => {
  if (!/^\d{1,6}$/.test(s)) return null;
  const n = Number(s);
  return n >= min && n <= max ? n : null;
};

function parseReps(s: string): { repMin: number; repMax: number } | null {
  const parts = s.replace(/\u2013/g, '-').split('-').map((p) => p.trim());
  if (parts.length > 2) return null;
  const min = whole(parts[0]!, 1, MAX_REPS);
  const max = parts.length === 2 ? whole(parts[1]!, 1, MAX_REPS) : min;
  return min === null || max === null || min > max ? null : { repMin: min, repMax: max };
}

function parseWeekdays(s: string): number[] | null {
  if (s === '-') return [];
  const out = new Set<number>();
  for (const word of s.toLowerCase().split(',')) {
    const d = WEEKDAYS.indexOf(word.trim());
    if (d < 0) return null;
    out.add(d);
  }
  return [...out].sort((a, b) => a - b);
}

interface RawLine {
  line: number;
  ref: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  note: string;
}

interface RawDay {
  tag: string;
  name: string;
  weekdays: number[];
  lines: RawLine[];
}

interface RawCustom {
  id: string;
  name: string;
  kind: CustomKind;
  machine: string;
  muscles: CustomMuscle[];
}

/** Up to 3 library or own exercises that look like a reference and pass `ok`. */
export function closeMatches(index: FuzzyIndex, ref: string, ok: (slug: string) => boolean = () => true): string[] {
  const query = ref.replace(/^my:/, '').replace(/[-_]+/g, ' ');
  const accept = (d: { type: 'e' | 'm'; slug: string }) => d.type === 'e' && ok(d.slug);
  const first = fuzzySearch(index, query, { accept });
  const hits = first.hits.length || !first.didYouMean ? first.hits : fuzzySearch(index, first.didYouMean, { accept }).hits;
  return hits.slice(0, MAX_MATCHES).map((h) => h.slug);
}

export function parsePlan(text: string, ctx: ParseContext): ParseResult {
  if (text.length > MAX_TEXT) return { ok: false, errors: [{ code: 'too_long' }] };
  const found = findBlock(clean(text));
  if ('error' in found) return { ok: false, errors: [{ code: found.error }] };

  const errors: PlanError[] = [];
  const seenErrors = new Set<string>();
  const fail = (e: PlanError): void => {
    const k = JSON.stringify(e);
    if (!seenErrors.has(k)) errors.push(e);
    seenErrors.add(k);
  };
  const muscles = new Set(ctx.muscleIds);
  const days: RawDay[] = [];
  const customs = new Map<string, RawCustom>();
  const tags = new Set<string>();
  let name = '';
  let dayCount = 0;
  let exCount = 0;
  let customCount = 0;
  let current: RawDay | null = null;

  const end = found.rows[found.rows.length - 1]!;
  const body = found.rows.slice(0, -1);
  if (!body[0] || !/^NAME\s*\|/i.test(body[0].text)) fail({ code: 'bad_text', line: body[0]?.line ?? 2 });

  body.forEach((row, i) => {
    const { line } = row;
    const raw = row.text.split('|');
    const f = raw.map((x) => x.trim());
    const keyword = f[0]!.toUpperCase();

    if (keyword === 'NAME' && i === 0) {
      name = raw.slice(1).join('|').trim();
      if (name === '' || name.length > MAX_NAME) fail({ code: 'bad_text', line });
    } else if (keyword === 'DAY' && f.length === 4) {
      const tag = f[1]!.toUpperCase();
      dayCount += 1;
      current = { tag, name: f[2]!, weekdays: [], lines: [] };
      days.push(current);
      if (dayCount > MAX_DAYS) fail({ code: 'too_many' });
      else if (!/^D[1-7]$/.test(tag)) fail({ code: 'bad_line', line });
      else if (tags.has(tag)) fail({ code: 'dup_day', tag });
      tags.add(tag);
      if (current.name === '' || current.name.length > MAX_NAME) fail({ code: 'bad_text', line });
      const wd = parseWeekdays(f[3]!);
      if (wd) current.weekdays = wd;
      else fail({ code: 'bad_weekday', line });
    } else if (keyword === 'EX') {
      exCount += 1;
      if (!current) fail({ code: 'no_day', line });
      if (f.length < 5 || f[1] === '') return fail({ code: 'bad_line', line });
      const sets = whole(f[2]!, 1, MAX_SETS);
      const reps = parseReps(f[3]!);
      const restSec = whole(f[4]!, 0, MAX_REST);
      const note = raw.slice(5).join('|').trim();
      if (note.length > MAX_NOTE) fail({ code: 'bad_text', line });
      if (sets === null || !reps || restSec === null) return fail({ code: 'bad_number', line });
      current?.lines.push({ line, ref: f[1]!, sets, ...reps, restSec, note });
      if (current && current.lines.length > MAX_DAY_LINES) fail({ code: 'too_many' });
    } else if (keyword === 'CX' && f.length === 8) {
      customCount += 1;
      if (customCount > MAX_CUSTOMS) fail({ code: 'too_many' });
      const [, id = '', cxName = '', kindText = '', machine = ''] = f;
      const kind = KINDS.find((k) => k === kindText.toLowerCase());
      if (id.length > MAX_ID || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return fail({ code: 'bad_line', line });
      if (customs.has(id)) return fail({ code: 'dup_custom', id });
      if (cxName === '' || cxName.length > MAX_CUSTOM_NAME) fail({ code: 'bad_text', line });
      if (!kind) fail({ code: 'bad_kind', line });
      const list: CustomMuscle[] = [];
      (['primary', 'secondary', 'stabiliser'] as CustomRole[]).forEach((role, r) => {
        for (const word of f[5 + r]!.toLowerCase().split(',').map((x) => x.trim())) {
          if (word === '' || word === '-') continue;
          if (!muscles.has(word)) fail({ code: 'bad_muscle', line, muscle: word });
          else if (list.some((m) => m.id === word)) fail({ code: 'too_many' });
          else list.push({ id: word, role, emphasis: EMPHASIS[role] });
        }
      });
      if (['', '-'].includes(f[5]!)) fail({ code: 'no_primary', line });
      customs.set(id, { id, name: cxName, kind: kind ?? 'strength', machine: machine === '-' ? '' : machine, muscles: list });
    } else {
      fail({ code: 'bad_line', line });
    }
  });

  const endFields = end.text.split('|').map((x) => x.trim());
  if (endFields.length !== 2 || whole(endFields[1]!, 0, 999999) !== exCount) fail({ code: 'cut_off' });
  if (exCount === 0) fail({ code: 'empty_plan' });
  if (errors.length) return { ok: false, errors };

  return { ok: true, ...resolve(name, days, customs, ctx) };
}

/** Second pass: what each line points at, and whether it is inside the list. */
function resolve(name: string, days: RawDay[], customs: Map<string, RawCustom>, ctx: ParseContext): { plan: ParsedPlan; notices: PlanNotice[] } {
  const { settings, own = [] } = ctx;
  const library = new Map(ctx.library.map((e) => [e.slug, e]));
  const mine = new Map(own.map((e) => [e.slug, e]));
  const byName = new Map<string, { kind: 'lib' | 'own'; slug: string }>();
  for (const e of own) byName.set(nameKey(e.name), { kind: 'own', slug: e.slug });
  for (const e of ctx.library) byName.set(nameKey(e.name), { kind: 'lib', slug: e.slug });
  const { send, outsideAllowed } = selectExercises([...ctx.library, ...own], settings, ctx.never);
  const listed = new Set(send);
  const off = new Set(settings.off);
  const machines = new Set(ctx.machineSlugs);

  // a pick must itself be acceptable
  const pickable = (slug: string): boolean => (library.has(slug) || mine.has(slug)) && (outsideAllowed || listed.has(slug) || !!ctx.inRoutine?.has(slug));

  const notices: PlanNotice[] = [];
  const added = new Map<string, PlanCustom>();
  const used = new Set<string>();
  const noted = new Set<string>();
  const note = (n: PlanNotice): void => {
    if (!noted.has(`${n.code}:${n.id}`)) notices.push(n);
    noted.add(`${n.code}:${n.id}`);
  };

  const outLine = (raw: RawLine): PlanLine => {
    const line: PlanLine = { ...raw, target: null, matches: [], flagged: false };
    let outside = false;
    let existing: string | null = null;
    const id = raw.ref.startsWith('my:') ? raw.ref.slice(3) : null;
    const cx = id === null ? undefined : customs.get(id);

    if (cx) {
      used.add(cx.id);
      // change mode: the CX line of an own exercise already in the routine comes back with it, and is not news
      const self = ctx.inRoutine?.has(`my-${cx.id}`) ? mine.get(`my-${cx.id}`) : undefined;
      const echoed = !!self && nameKey(self.name.replace(/\|/g, '/').replace(/\s+/g, ' ')) === nameKey(cx.name);
      const same = echoed ? { kind: 'own' as const, slug: `my-${cx.id}` } : byName.get(nameKey(cx.name));
      if (same) {
        if (!echoed) note({ code: 'name_matched', id: cx.id, slug: same.slug });
        line.target = { ...same };
        existing = same.slug;
      } else {
        line.target = { kind: 'custom', id: cx.id };
        const known = cx.machine !== '' && machines.has(cx.machine);
        if (cx.machine !== '' && !known) note({ code: 'unknown_machine', id: cx.id, machine: cx.machine });
        outside = known && settings.mode !== 'anything' && off.has(cx.machine);
        if (!added.has(cx.id))
          added.set(cx.id, {
            id: cx.id,
            name: cx.name,
            kind: cx.kind,
            machineSlug: known ? cx.machine : null,
            muscles: cx.muscles,
            repMin: raw.repMin,
            repMax: raw.repMax,
          });
      }
    } else if (id !== null && mine.has(`my-${id}`)) {
      existing = `my-${id}`;
      line.target = { kind: 'own', slug: existing };
    } else if (id === null && library.has(raw.ref)) {
      existing = raw.ref;
      line.target = { kind: 'lib', slug: existing };
    } else {
      line.problem = 'unknown_exercise';
    }

    if (existing !== null) outside = !listed.has(existing) && !ctx.inRoutine?.has(existing);
    if (outside) {
      if (outsideAllowed) line.flagged = true;
      else line.problem = 'not_allowed';
    }
    if (line.problem && ctx.index) line.matches = closeMatches(ctx.index, existing ?? raw.ref, pickable);
    return line;
  };

  const outDays = days.map((d) => ({ tag: d.tag, name: d.name, weekdays: d.weekdays, lines: d.lines.map(outLine) }));
  for (const id of customs.keys()) if (!used.has(id)) note({ code: 'unused_custom', id });
  const weekdays = [...new Set(days.flatMap((d) => d.weekdays))].sort((a, b) => a - b);
  return { plan: { name, weekdays, days: outDays, customs: [...added.values()] }, notices };
}

/** The message to paste back to the chatbot, or null when there is nothing to fix. */
export function fixItText(result: ParseResult): string | null {
  const sentences = result.ok
    ? result.plan.days
        .flatMap((d) => d.lines)
        .filter((l) => l.problem)
        .map((l) =>
          l.problem === 'unknown_exercise' ? `Line ${l.line}: ${l.ref} is not in the exercise list.` : `Line ${l.line}: ${l.ref} is outside my equipment list.`,
        )
    : result.errors.map(errorSentence);
  if (!sentences.length) return null;
  return `The app could not read the plan:\n${sentences.map((s) => `- ${s}`).join('\n')}\nSend the whole corrected ${PLAN_SCHEMA} code in one code block.`;
}
