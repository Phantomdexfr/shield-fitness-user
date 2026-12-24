// What a Deload or a Cut does to the session being started (Phase 165, MILESTONE_17_PLAN 3.3, 3.4 and 9.3). Pure: no DOM, no
// storage, no clock. The person's routine is never touched: only the new session's plan and the pre-filled numbers change.

import { roundKg } from './units';
import { snapToStep, stepOf } from './engine/overload';
import { isPlateau } from './engine/plateau';
import { workingSets, type EngineSet } from './engine/sessionStats';
import { exerciseResults } from './progressSeries';
import { resultsFor } from './logger';
import { daysBetween, istDayKey } from './dates';
import { WORK_SEC } from './dayBuilder';
import type { BodyReading } from './loadModel';
import type { MarkKind } from './avoid';
import { refId, type ItemRef, type Session, type SessionItem } from './session';

export type TrimMark = 'never' | 'first';
export type TrimMarks = Record<string, TrimMark>;

export interface TrimKind {
  /** A `compound` exercise; the first 2 of the day are the main lifts. */
  compound: boolean;
  cardio: boolean;
}

export interface TrimOptions {
  pct: number;
  minSets: number;
  keepMain: boolean;
  marks: TrimMarks;
}

export const MAIN_LIFTS = 2;

/** Sets left at `pct`: rounded, never below the fewest sets, never more than planned. */
export const phaseSets = (planned: number, pct: number, minSets: number): number =>
  Math.min(planned, Math.max(Math.min(minSets, planned), Math.round((planned * pct) / 100)));

/**
 * The session with its set counts cut. A changed item keeps the untrimmed plan in `planFull`. Items without a plan and cardio
 * are not touched. A mark wins over "keep main lifts". A superset loses the same number of sets from each partner, and none
 * when a partner is held.
 */
export function trimSets(s: Session, kindOf: (ref: ItemRef) => TrimKind, o: TrimOptions): Session {
  const items = [...s.items].sort((a, b) => a.order - b.order);
  let compounds = 0;
  const rows = items.map((it) => {
    const none = { held: true, off: 0, room: 0, group: it.supersetGroup };
    if (!it.plan) return none;
    const kind = kindOf(it.ref);
    const main = kind.compound && !kind.cardio && compounds++ < MAIN_LIFTS;
    const mark = o.marks[refId(it.ref)];
    if (kind.cardio || mark === 'never' || (mark === undefined && main && o.keepMain)) return none;
    const planned = it.plan.sets;
    const floor = Math.min(o.minSets, planned);
    const off = mark === 'first' ? planned - floor : planned - phaseSets(planned, o.pct, o.minSets);
    return { held: false, off, room: planned - floor, group: it.supersetGroup };
  });

  const out = items.map((it, i): SessionItem => {
    const row = rows[i]!;
    const partners = row.group ? rows.filter((r) => r.group === row.group) : [row];
    if (!it.plan || partners.some((r) => r.held)) return it;
    const off = Math.min(Math.max(...partners.map((r) => r.off)), ...partners.map((r) => r.room));
    return off > 0 ? { ...it, plan: { ...it.plan, sets: it.plan.sets - off }, planFull: { ...it.plan } } : it;
  });
  return { ...s, items: out };
}

/**
 * The working weight under a phase: `pct` of the reference, on the machine's step, never above the reference. No reference
 * weight (bodyweight) stays as it is.
 */
export function phaseWeight(refKg: number, pct: number, stepKg: number | null | undefined): number {
  if (refKg <= 0 || pct >= 100) return refKg;
  const w = snapToStep((refKg * pct) / 100, stepOf(stepKg));
  return w > 0 ? Math.min(w, refKg) : refKg;
}

/** Assisted lifts: scale what is really lifted (bodyweight - assist), then work back to the assist. Never less help than before. */
export function phaseAssist(refAssistKg: number, pct: number, stepKg: number | null | undefined, bodyKg: number): number {
  if (pct >= 100) return refAssistKg;
  const lifted = Math.max(0, bodyKg - refAssistKg);
  const assist = snapToStep(bodyKg - (lifted * pct) / 100, stepOf(stepKg));
  return roundKg(Math.max(refAssistKg, assist));
}

// ---------------------------------------------------------------- smart trimmer (Phase 166, plan 3.5 and 9.4): rules, not AI

export interface TrimPrefs {
  signals: { volume: boolean; recency: boolean; marks: boolean; progress: boolean; skips: boolean; missed: boolean };
  /** Working sets per muscle in the last 7 days. */
  enough: number;
  few: number;
}
export const DEFAULT_TRIM_PREFS: TrimPrefs = { signals: { volume: true, recency: true, marks: true, progress: true, skips: true, missed: true }, enough: 10, few: 6 };

/** Reads whatever was stored (pref `trim:prefs`); anything wrong falls back to the default for that field. */
export function parseTrimPrefs(raw: unknown): TrimPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { signals?: unknown; enough?: unknown; few?: unknown };
  const d = DEFAULT_TRIM_PREFS;
  const on = (r.signals && typeof r.signals === 'object' ? r.signals : {}) as Record<string, unknown>;
  const count = (v: unknown, dflt: number): number => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 40 ? (v as number) : dflt);
  const enough = count(r.enough, d.enough);
  const signals = Object.fromEntries(Object.keys(d.signals).map((k) => [k, on[k] !== false])) as TrimPrefs['signals'];
  return { signals, enough, few: Math.min(count(r.few, d.few), enough) };
}

export const RECENT_HOURS = 48;
export const SKIP_WINDOW = 4;
export const SKIP_OFTEN = 2;
const WEEK_DAYS = 7;

/** What the history says about one exercise. */
export interface ItemSignals {
  /** Fewest working sets any of its primary muscles got in the last 7 days; undefined = no muscles or no history. */
  weekSets?: number;
  recent: boolean;
  missed: boolean;
  mark?: MarkKind;
  skippedOften: boolean;
  flat: boolean;
}
const NO_SIGNALS: ItemSignals = { recent: false, missed: false, skippedOften: false, flat: false };

export interface SignalInput {
  /** The exercises of the session being started. */
  refs: readonly ItemRef[];
  sessions: readonly Session[];
  /** The routine as it is now; a deleted day is simply not here. */
  routine?: { id: string; days: readonly { id: string; items: readonly { ref: ItemRef }[] }[] };
  nowMs: number;
  musclesOf: (ref: ItemRef) => { primary: readonly string[]; secondary: readonly string[] };
  markOf: (muscle: string) => MarkKind | undefined;
  readings?: readonly BodyReading[];
}

/** Signals for each exercise, keyed by `refId`. Primary set = 1, secondary = 0.5; warm-ups never count. */
export function trimSignals(i: SignalInput): Map<string, ItemSignals> {
  const done = i.sessions.filter((s) => s.endedAt !== undefined).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const volume = new Map<string, number>();
  const recent = new Set<string>();
  const add = (muscle: string, n: number) => volume.set(muscle, (volume.get(muscle) ?? 0) + n);
  for (const s of done) {
    for (const it of s.items) {
      const sets = workingSets(it.sets as EngineSet[]) as unknown as SessionItem['sets'];
      if (sets.length === 0) continue;
      const m = i.musclesOf(it.ref);
      const at = sets.map((x) => Date.parse(x.doneAt)).map((t) => (Number.isFinite(t) ? t : Date.parse(s.startedAt)));
      const inWeek = at.filter((t) => i.nowMs - t < WEEK_DAYS * 24 * 3600e3).length;
      for (const id of m.primary) add(id, inWeek);
      for (const id of m.secondary) add(id, inWeek / 2);
      if (at.some((t) => i.nowMs - t < RECENT_HOURS * 3600e3)) for (const id of m.primary) recent.add(id);
    }
  }

  // Missed: a day of this routine, done before, not done for more than 7 days.
  const missed = new Set<string>();
  const today = istDayKey(i.nowMs);
  for (const day of i.routine?.days ?? []) {
    const last = done.filter((s) => s.routineId === i.routine!.id && s.dayId === day.id).pop();
    if (last && daysBetween(istDayKey(Date.parse(last.startedAt)), today) > WEEK_DAYS) for (const it of day.items) for (const id of i.musclesOf(it.ref).primary) missed.add(id);
  }

  // Lighter work (Deload, Cut, ramp) never makes a lift look flat.
  const full = done.filter((s) => !s.phase).map((s) => ({ ...s, items: s.items.filter((it) => !it.planFull) }));
  const out = new Map<string, ItemSignals>();
  for (const ref of i.refs) {
    const key = refId(ref);
    const primary = i.musclesOf(ref).primary;
    const times = done.flatMap((s) => s.items.filter((it) => refId(it.ref) === key).slice(0, 1)).slice(-SKIP_WINDOW);
    // A busy machine was not the person's choice.
    const skips = times.filter((it) => it.status === 'skipped' && it.skipReason !== 'busy').length;
    const marks = primary.map((m) => i.markOf(m));
    const mark = marks.includes('avoid') ? 'avoid' : marks.includes('sore') ? 'sore' : undefined;
    out.set(key, {
      ...(primary.length > 0 && done.length > 0 ? { weekSets: Math.min(...primary.map((m) => volume.get(m) ?? 0)) } : {}),
      recent: primary.some((m) => recent.has(m)),
      missed: primary.some((m) => missed.has(m)),
      ...(mark ? { mark } : {}),
      skippedOften: skips >= SKIP_OFTEN,
      flat: isPlateau(ref.kind === 'lib' ? exerciseResults(full, ref.slug, undefined, i.readings) : resultsFor(full, ref)),
    });
  }
  return out;
}

/** One exercise of the session, in day order. */
export interface TrimItem extends TrimKind {
  ref: ItemRef;
  /** Planned sets now (after any Deload or Cut). */
  sets: number;
  /** Work plus rest for one set. */
  secPerSet: number;
  group?: string;
  /** A Deload or Cut already took sets from it. */
  phaseCut?: boolean;
  /** Nothing planned to cut (an added leftover): counted for time, never changed. */
  fixed?: boolean;
}

export interface TrimContext {
  signals: ReadonlyMap<string, ItemSignals>;
  marks: TrimMarks;
  prefs: TrimPrefs;
  minSets: number;
}

export type TrimReason = 'main_kept' | 'never' | 'first' | 'phase' | 'enough_volume' | 'recent' | 'sore' | 'avoid' | 'skipped_often' | 'flat' | 'missed_day' | 'few_volume' | 'time';

export interface TrimRow {
  index: number;
  from: number;
  to: number;
  why: TrimReason;
}

export interface TrimResult {
  /** Every exercise that changed or has a reason to say why not. */
  rows: TrimRow[];
  totalSec: number;
  fits: boolean;
  shortestSec: number;
}

/**
 * Takes one set at a time until the session fits, re-ranking after each. Order: "trim first" marks, isolation on muscles with
 * enough sets, other accessories, accessories for a muscle with too few, main lifts. Inside a step: avoid, sore, skipped often,
 * recent, flat, then most sets left, then later in the day. Nothing goes below the fewest sets and nothing is removed.
 */
export function trimPlan(items: readonly TrimItem[], ctx: TrimContext, target: { seconds: number }): TrimResult {
  const on = ctx.prefs.signals;
  let compounds = 0;
  const info = items.map((it) => {
    const raw = ctx.signals.get(refId(it.ref)) ?? NO_SIGNALS;
    const missed = on.missed && raw.missed;
    const week = on.volume ? raw.weekSets : undefined;
    const few = missed || (week !== undefined && week < ctx.prefs.few);
    const enough = !few && week !== undefined && week >= ctx.prefs.enough;
    const main = it.compound && !it.cardio && !it.fixed && compounds++ < MAIN_LIFTS;
    const mark = ctx.marks[refId(it.ref)];
    // In the order they decide between two exercises of the same step, and name the reason.
    const flags: [TrimReason, boolean][] = [
      ['avoid', on.marks && raw.mark === 'avoid'],
      ['sore', on.marks && raw.mark === 'sore'],
      ['skipped_often', on.skips && raw.skippedOften],
      ['recent', on.recency && raw.recent],
      ['flat', on.progress && raw.flat],
    ];
    const step = mark === 'first' ? 1 : main ? 5 : few ? 4 : !it.compound && enough ? 2 : 3;
    return { main, mark, missed, few, enough, flags, step, held: it.cardio || it.fixed === true || mark === 'never', floor: Math.min(ctx.minSets, it.sets) };
  });

  // A superset is cut as one: a set from every partner, or from none.
  const units = new Map<string, number[]>();
  items.forEach((it, i) => {
    const key = it.group ? `g:${it.group}` : `i:${i}`;
    units.set(key, [...(units.get(key) ?? []), i]);
  });
  const left = items.map((it) => it.sets);
  const total = () => items.reduce((n, it, i) => n + left[i]! * it.secPerSet, 0);
  const cuttable = () => [...units.values()].filter((u) => u.every((i) => !info[i]!.held && left[i]! > info[i]!.floor));
  const rank = (u: number[]): number[] => {
    const step = u.some((i) => info[i]!.step === 1) ? 1 : Math.max(...u.map((i) => info[i]!.step));
    const flags = info[u[0]!]!.flags.map((_, f) => (u.some((i) => info[i]!.flags[f]![1]) ? 0 : 1));
    return [step, ...flags, -Math.max(...u.map((i) => left[i]!)), -Math.max(...u)];
  };
  const before = (a: number[], b: number[]): number => {
    const at = a.findIndex((v, i) => v !== b[i]);
    return at < 0 ? 0 : a[at]! - b[at]!;
  };
  for (let open = cuttable(); open.length > 0 && total() > target.seconds; open = cuttable()) {
    for (const i of open.sort((a, b) => before(rank(a), rank(b)))[0]!) left[i] = left[i]! - 1;
  }

  const shortestSec = items.reduce((n, it, i) => {
    const unit = [...units.values()].find((u) => u.includes(i))!;
    const off = unit.some((j) => info[j]!.held) ? 0 : Math.min(...unit.map((j) => items[j]!.sets - info[j]!.floor));
    return n + (it.sets - off) * it.secPerSet;
  }, 0);
  const rows = items.flatMap((it, index): TrimRow[] => {
    const x = info[index]!;
    const to = left[index]!;
    const why: TrimReason | undefined =
      to < it.sets
        ? (x.mark === 'first' ? 'first' : (x.flags.find((f) => f[1])?.[0] ?? (x.enough ? 'enough_volume' : 'time')))
        : it.cardio || it.fixed ? undefined
          : x.mark === 'never' ? 'never' : x.main ? 'main_kept' : x.missed ? 'missed_day' : x.few ? 'few_volume' : it.phaseCut ? 'phase' : undefined;
    return why ? [{ index, from: it.sets, to, why }] : [];
  });
  return { rows, totalSec: total(), fits: total() <= target.seconds, shortestSec };
}

// ---------------------------------------------------------------- time budget (Phase 167, plan 3.5 and 9.4)

export const PACE_SESSIONS = 3;
export const PACE_SETS = 5;
export const PACE_GAP_SEC = 20 * 60;
/** Fewer timed sets than this for one exercise: use the person's overall pace. */
const PACE_SAMPLES = 3;
/** An exercise with no plan (a leftover) is counted like this. */
export const NO_PLAN = { sets: 3, restSec: 90 };
/** One cardio row with no history. */
export const CARDIO_SEC = 600;

export interface Pace {
  /** Work seconds for one set of an exercise, rest excluded. */
  perRef: Map<string, number>;
  all: number | null;
}

const middle = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Learned from set timestamps: the gap to the previous set minus the rest before this one. */
export function learnPace(sessions: readonly Session[]): Pace {
  const all: number[] = [];
  const by = new Map<string, number[]>();
  let usable = 0;
  for (const s of sessions) {
    if (s.endedAt === undefined) continue;
    const sets = s.items
      .flatMap((it) => it.sets.map((x) => ({ key: refId(it.ref), at: Date.parse(x.doneAt), rest: x.restSec ?? it.plan?.restSec ?? NO_PLAN.restSec, cardio: x.reps === null && x.seconds !== undefined })))
      .filter((x) => Number.isFinite(x.at))
      .sort((a, b) => a.at - b.at);
    if (sets.length < PACE_SETS) continue;
    let timed = false;
    sets.forEach((x, i) => {
      if (i === 0 || x.cardio) return;
      const gap = (x.at - sets[i - 1]!.at) / 1000;
      const work = gap - x.rest;
      if (gap > PACE_GAP_SEC || work <= 0) return;
      timed = true;
      all.push(work);
      by.set(x.key, [...(by.get(x.key) ?? []), work]);
    });
    if (timed) usable += 1;
  }
  if (usable < PACE_SESSIONS) return { perRef: new Map(), all: null };
  return { perRef: new Map([...by].filter(([, v]) => v.length >= PACE_SAMPLES).map(([k, v]) => [k, middle(v)])), all: middle(all) };
}

/** Typical length of one logged cardio row for each exercise. */
export function cardioSeconds(sessions: readonly Session[]): Map<string, number> {
  const by = new Map<string, number[]>();
  for (const s of sessions) for (const it of s.items) for (const x of it.sets) if (x.reps === null && x.seconds) by.set(refId(it.ref), [...(by.get(refId(it.ref)) ?? []), x.seconds]);
  return new Map([...by].map(([k, v]) => [k, middle(v)]));
}

const inOrder = (s: Session): SessionItem[] => [...s.items].sort((a, b) => a.order - b.order);

export interface FitSource {
  /** The session as it would start: a Deload or Cut already applied. */
  session: Session;
  /** Phase 168: cardio set to "on top" of the time budget is left out of the minutes. */
  cardioOnTop?: boolean;
  kindOf: (ref: ItemRef) => TrimKind;
  pace: Pace;
  cardioSec: ReadonlyMap<string, number>;
  ctx: TrimContext;
}

export interface FitRow {
  ref: ItemRef;
  /** The routine's set count. */
  planned: number;
  /** Sets today. */
  sets: number;
  why?: TrimReason;
  /** No plan of its own: shown, not editable. */
  fixed: boolean;
  /** Phase 168: the cardio plan's finisher and its minutes; it is not counted as a set. */
  cardioMin?: number;
}

export interface Fit {
  rows: FitRow[];
  totalSec: number;
  plannedSets: number;
  todaySets: number;
  fits: boolean;
  shortestSec: number;
  /** Something differs from the routine, or the time cannot be met. */
  changed: boolean;
}

/** The preview: the phase result, then the trimmer for `minutes` (null = all), then the person's own numbers (by row). */
export function fitSession(src: FitSource, minutes: number | null, own: Readonly<Record<number, number>> = {}): Fit {
  const list = inOrder(src.session);
  const items = list.map((it): TrimItem => {
    const key = refId(it.ref);
    if (it.cardioMin) return { compound: false, cardio: true, ref: it.ref, sets: 1, secPerSet: src.cardioOnTop ? 0 : it.cardioMin * 60, fixed: true };
    const kind = src.kindOf(it.ref);
    const rest = it.plan?.restSec ?? NO_PLAN.restSec;
    const secPerSet = kind.cardio ? (src.cardioSec.get(key) ?? CARDIO_SEC) : (src.pace.perRef.get(key) ?? src.pace.all ?? WORK_SEC) + rest;
    return { ...kind, ref: it.ref, sets: it.plan?.sets ?? NO_PLAN.sets, secPerSet, fixed: !it.plan, phaseCut: it.planFull !== undefined, ...(it.supersetGroup ? { group: it.supersetGroup } : {}) };
  });
  const res = trimPlan(items, src.ctx, { seconds: minutes === null ? Infinity : minutes * 60 });
  const rows = list.map((it, i): FitRow => {
    const item = items[i]!;
    const planned = it.planFull?.sets ?? item.sets;
    const t = res.rows.find((r) => r.index === i);
    const mine = item.fixed ? undefined : own[i];
    const sets = mine ?? t?.to ?? item.sets;
    const cutForTime = t !== undefined && t.to < t.from;
    const why = mine !== undefined ? undefined : !cutForTime && sets < planned ? (src.ctx.marks[refId(it.ref)] === 'first' ? 'first' : 'phase') : t?.why;
    return { ref: it.ref, planned, sets, fixed: item.fixed === true, ...(why ? { why } : {}), ...(it.cardioMin ? { cardioMin: it.cardioMin } : {}) };
  });
  const totalSec = rows.reduce((n, r, i) => n + r.sets * items[i]!.secPerSet, 0);
  const fits = minutes === null || totalSec <= minutes * 60;
  return {
    rows,
    totalSec,
    fits,
    shortestSec: res.shortestSec,
    plannedSets: rows.reduce((n, r) => n + (r.cardioMin ? 0 : r.planned), 0),
    todaySets: rows.reduce((n, r) => n + (r.cardioMin ? 0 : r.sets), 0),
    changed: !fits || rows.some((r) => r.sets < r.planned),
  };
}

/** The session with these set counts (by row). `planFull` is kept only while an exercise has fewer than planned. */
export function withSets(s: Session, sets: readonly number[]): Session {
  return {
    ...s,
    items: inOrder(s).map((it, i): SessionItem => {
      const full = it.planFull ?? it.plan;
      const n = sets[i];
      if (!full || n === undefined) return it;
      const { planFull: _f, ...rest } = it;
      return n < full.sets ? { ...rest, plan: { ...full, sets: n }, planFull: { ...full } } : { ...rest, plan: { ...full } };
    }),
  };
}
