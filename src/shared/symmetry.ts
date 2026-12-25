// Phase 146: the symmetry checker's comparison rules (docs/MILESTONE_15_PLAN.md 3.5). Pure: no DOM, no clock, no storage.
// The Playwright script (scripts/symmetry-check.mjs) only COLLECTS rectangles and flags; every decision is made here so it is unit-tested.
// Dev tool: nothing in the app imports this file.

export type RuleId = 'sibling-size' | 'broken-token' | 'ellipsis' | 'clipped' | 'tap-size' | 'state-change' | 'header-align';

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** What the script reports for one element. Optional parts are only filled when relevant. */
export interface NodeInfo {
  /** A readable locator (tag, classes, short text) for the report. */
  element: string;
  /** Elements with the same `parent` are siblings. */
  parent: string;
  /** Rule (a) only compares elements that share a role: card, tile, chip, button, row. Null = not compared. */
  role: string | null;
  rect: Rect;
  /** Rule (c): computed `text-overflow: ellipsis` or a line clamp. */
  ellipsis?: boolean;
  /** Rule (d): computed overflow-x and the content / box widths. */
  overflowX?: string;
  scrollWidth?: number;
  clientWidth?: number;
  /** Marked `data-scroll-row`: an intended sideways scroller. */
  scroller?: boolean;
  /** Rule (e): a button, link, input or other tap target. */
  interactive?: boolean;
  /** Not on screen or zero size: skipped by every rule. */
  hidden?: boolean;
}

/** One word or number and the line boxes of its characters (Range.getClientRects). */
export interface TokenInfo {
  element: string;
  text: string;
  rects: Rect[];
}

export interface Finding {
  route: string;
  width: number;
  rule: RuleId;
  element: string;
  expected: string;
  found: string;
}

export interface AllowEntry {
  /** Exact rule id, or omitted for any. */
  rule?: RuleId;
  /** Substring of the route (for example "/progress") or omitted for any route. */
  route?: string;
  /** Substring of the element locator. */
  element?: string;
  /** Why this is intended. Required: an entry without a reason is ignored. */
  reason: string;
}

export const SIBLING_HEIGHT_TOL = 1;
export const SIBLING_WIDTH_TOL = 2;
export const SAME_ROW_TOL = 2;
export const TAP_MIN = 44;
export const TAP_TOL = 0.5;
export const STATE_TOL = 1;

const px = (n: number): string => `${Math.round(n * 10) / 10} px`;
const visible = (n: NodeInfo): boolean => !n.hidden && n.rect.width > 0 && n.rect.height > 0;

type Core = Omit<Finding, 'route' | 'width'>;

/** (a) Siblings in one visual row (same top within 2 px) that share a role must have the same height (1 px) and width (2 px). */
export function siblingSizeFindings(nodes: readonly NodeInfo[]): Core[] {
  const out: Core[] = [];
  const groups = new Map<string, NodeInfo[]>();
  for (const n of nodes) {
    if (!n.role || !visible(n)) continue;
    const k = `${n.parent}|${n.role}`;
    const g = groups.get(k);
    if (g) g.push(n);
    else groups.set(k, [n]);
  }
  for (const g of groups.values()) {
    const sorted = [...g].sort((a, b) => a.rect.top - b.rect.top);
    const rows: NodeInfo[][] = [];
    for (const n of sorted) {
      const row = rows[rows.length - 1];
      if (row && Math.abs(n.rect.top - row[0]!.rect.top) <= SAME_ROW_TOL) row.push(n);
      else rows.push([n]);
    }
    for (const row of rows) {
      if (row.length < 2) continue;
      const hs = row.map((n) => n.rect.height);
      const ws = row.map((n) => n.rect.width);
      const dh = Math.max(...hs) - Math.min(...hs);
      const dw = Math.max(...ws) - Math.min(...ws);
      if (dh > SIBLING_HEIGHT_TOL) {
        const tall = row.find((n) => n.rect.height === Math.max(...hs))!;
        out.push({ rule: 'sibling-size', element: tall.element, expected: `${row.length} ${row[0]!.role}s in a row, equal height (within ${SIBLING_HEIGHT_TOL} px)`, found: `heights ${hs.map(px).join(', ')}` });
      }
      if (dw > SIBLING_WIDTH_TOL) {
        const wide = row.find((n) => n.rect.width === Math.max(...ws))!;
        out.push({ rule: 'sibling-size', element: wide.element, expected: `${row.length} ${row[0]!.role}s in a row, equal width (within ${SIBLING_WIDTH_TOL} px)`, found: `widths ${ws.map(px).join(', ')}` });
      }
    }
  }
  return out;
}

/** (b) A word or number whose characters sit on more than one line. A token of one character cannot break. */
export function brokenTokenFindings(tokens: readonly TokenInfo[]): Core[] {
  const out: Core[] = [];
  for (const t of tokens) {
    if (t.text.length < 2 || t.rects.length < 2) continue;
    const real = t.rects.filter((r) => r.width > 0 && r.height > 0);
    if (real.length < 2) continue;
    const h = Math.min(...real.map((r) => r.height));
    const lines: number[] = [];
    for (const r of [...real].sort((a, b) => a.top - b.top)) {
      const last = lines[lines.length - 1];
      if (last === undefined || r.top - last > h * 0.5) lines.push(r.top);
    }
    if (lines.length > 1) out.push({ rule: 'broken-token', element: t.element, expected: 'the whole word or number on one line', found: `"${t.text}" spread over ${lines.length} lines` });
  }
  return out;
}

/** (c) Ellipsis or line clamp anywhere. */
export function ellipsisFindings(nodes: readonly NodeInfo[]): Core[] {
  return nodes.filter((n) => n.ellipsis && visible(n)).map((n) => ({ rule: 'ellipsis' as const, element: n.element, expected: 'no ellipsis and no line clamp', found: 'an ellipsis or a line clamp' }));
}

/** (d) Content wider than its box inside a container that clips or scrolls sideways, unless it is a marked scroller. */
export function clippedFindings(nodes: readonly NodeInfo[]): Core[] {
  const out: Core[] = [];
  for (const n of nodes) {
    if (!visible(n) || n.scroller) continue;
    if (n.scrollWidth === undefined || n.clientWidth === undefined) continue;
    const cuts = n.overflowX === 'hidden' || n.overflowX === 'clip' || n.overflowX === 'auto' || n.overflowX === 'scroll';
    if (cuts && n.scrollWidth > n.clientWidth + 1) out.push({ rule: 'clipped', element: n.element, expected: 'all content inside the box (or the row marked data-scroll-row)', found: `content ${px(n.scrollWidth)} in a box ${px(n.clientWidth)} (overflow-x ${n.overflowX})` });
  }
  return out;
}

/** (e) Tap targets under 44 px in either direction. */
export function tapSizeFindings(nodes: readonly NodeInfo[]): Core[] {
  const out: Core[] = [];
  for (const n of nodes) {
    if (!n.interactive || !visible(n)) continue;
    if (n.rect.width < TAP_MIN - TAP_TOL || n.rect.height < TAP_MIN - TAP_TOL) out.push({ rule: 'tap-size', element: n.element, expected: `at least ${TAP_MIN} x ${TAP_MIN} px`, found: `${px(n.rect.width)} x ${px(n.rect.height)}` });
  }
  return out;
}

/** (f) The SAME element on the SAME screen in several states: its height must not change (1 px). `states` is one entry per state. */
export interface StateSample {
  state: string;
  height: number;
}
export function stateChangeFindings(element: string, samples: readonly StateSample[]): Core[] {
  if (samples.length < 2) return [];
  const hs = samples.map((s) => s.height);
  if (Math.max(...hs) - Math.min(...hs) <= STATE_TOL) return [];
  return [{ rule: 'state-change', element, expected: `the same height in every state (within ${STATE_TOL} px)`, found: samples.map((s) => `${s.state}: ${px(s.height)}`).join('; ') }];
}

/** (g) Header buttons (Phase 171, plan 8.1). Rectangles are in viewport coordinates, measured unscrolled. */
export const HEADER_SIZE = TAP_MIN;
export const HEADER_EDGE = 12;
export const HEADER_GAP = 8;
export const HEADER_TOL = 1;

export interface HeaderBox {
  element: string;
  rect: Rect;
}

export interface HeaderInfo {
  viewportWidth: number;
  /** The back button, when the page has one. */
  back?: HeaderBox;
  /** Buttons on the right, the "i" included. */
  actions: HeaderBox[];
  /** The first line of the title, for pages without a back button. */
  titleLine?: Rect;
}

const midY = (r: Rect): number => r.top + r.height / 2;
const off = (a: number, b: number): boolean => Math.abs(a - b) > HEADER_TOL;

/** Same 44 px boxes, one centre line, equal 12 px edge gaps, 8 px between actions. No space kept for an absent button. */
export function headerFindings(h: HeaderInfo): Core[] {
  const actions = [...h.actions].sort((a, b) => a.rect.left - b.rect.left);
  const all = h.back ? [h.back, ...actions] : actions;
  if (!all.length) return [];
  const out: Core[] = [];
  const add = (element: string, expected: string, found: string) => out.push({ rule: 'header-align', element, expected, found });

  const wrong = all.find((b) => off(b.rect.width, HEADER_SIZE) || off(b.rect.height, HEADER_SIZE));
  if (wrong) add(wrong.element, `every header button ${HEADER_SIZE} x ${HEADER_SIZE} px`, all.map((b) => `${px(b.rect.width)} x ${px(b.rect.height)}`).join(', '));

  const last = actions[actions.length - 1];
  const centres = all.map((b) => midY(b.rect));
  if (!h.back && h.titleLine) centres.push(midY(h.titleLine));
  if (off(Math.max(...centres), Math.min(...centres))) add((last ?? all[0]!).element, h.back ? 'header buttons on one centre line' : 'the button centred on the title line', `centres at ${centres.map(px).join(', ')}`);

  const rightGap = last ? h.viewportWidth - last.rect.left - last.rect.width : null;
  if (h.back && off(h.back.rect.left, HEADER_EDGE)) add(h.back.element, `${HEADER_EDGE} px from the left edge`, `${px(h.back.rect.left)} from the left edge`);
  if (last && rightGap !== null) {
    const want = h.back ? h.back.rect.left : HEADER_EDGE;
    if (off(rightGap, want)) add(last.element, `${px(want)} from the right edge, like the left side`, `${px(rightGap)} from the right edge`);
  }

  for (let i = 1; i < actions.length; i++) {
    const gap = actions[i]!.rect.left - (actions[i - 1]!.rect.left + actions[i - 1]!.rect.width);
    if (off(gap, HEADER_GAP)) add(actions[i]!.element, `${HEADER_GAP} px between header actions`, px(gap));
  }
  return out;
}

/** The tag a variant pass or state adds to a route, so its findings can be told apart. */
export function variantRoute(route: string, tags: readonly string[]): string {
  return tags.length ? `${route} [${tags.join(', ')}]` : route;
}

const VARIANT_TAG = / \[(tips off|large text|tips off, large text)\]$/;

/** Drops a variant finding that the base pass (tips on, normal text) already has, so only what the variant adds is listed. */
export function dropRepeats(findings: readonly Finding[]): Finding[] {
  const key = (f: Finding, route: string) => `${route}|${f.width}|${f.rule}|${f.element}|${f.found}`;
  const base = new Set(findings.filter((f) => !VARIANT_TAG.test(f.route)).map((f) => key(f, f.route)));
  return findings.filter((f) => !VARIANT_TAG.test(f.route) || !base.has(key(f, f.route.replace(VARIANT_TAG, ''))));
}

/** All per-screen rules on one capture. */
export function checkScreen(route: string, width: number, nodes: readonly NodeInfo[], tokens: readonly TokenInfo[], header?: HeaderInfo): Finding[] {
  const core = [...siblingSizeFindings(nodes), ...brokenTokenFindings(tokens), ...ellipsisFindings(nodes), ...clippedFindings(nodes), ...tapSizeFindings(nodes), ...(header ? headerFindings(header) : [])];
  return core.map((f) => ({ route, width, ...f }));
}

/** Split findings into open ones and allow-listed ones. An allow entry without a written reason is ignored. */
export function applyAllow(findings: readonly Finding[], allow: readonly AllowEntry[]): { open: Finding[]; allowed: { finding: Finding; reason: string }[] } {
  const usable = allow.filter((a) => typeof a.reason === 'string' && a.reason.trim().length > 0);
  const open: Finding[] = [];
  const allowed: { finding: Finding; reason: string }[] = [];
  for (const f of findings) {
    const hit = usable.find((a) => (!a.rule || a.rule === f.rule) && (!a.route || f.route.includes(a.route)) && (!a.element || f.element.includes(a.element)));
    if (hit) allowed.push({ finding: f, reason: hit.reason });
    else open.push(f);
  }
  return { open, allowed };
}

/** The same finding at 360 and 390 px, or repeated, is listed once per (route, width, rule, element). */
export function dedupe(findings: readonly Finding[]): Finding[] {
  const seen = new Set<string>();
  const out: Finding[] = [];
  for (const f of findings) {
    const k = `${f.route}|${f.width}|${f.rule}|${f.element}|${f.found}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(f);
    }
  }
  return out;
}

const cell = (s: string): string => s.replace(/\|/g, '/').replace(/\s+/g, ' ');

/** The markdown report: counts per rule, then a table (route, width, rule, element, expected vs found). */
export function toMarkdown(findings: readonly Finding[], notChecked: readonly string[] = [], allowedCount = 0): string {
  const counts = new Map<RuleId, number>();
  for (const f of findings) counts.set(f.rule, (counts.get(f.rule) ?? 0) + 1);
  const lines = ['# Symmetry report', '', `Open findings: ${findings.length}. Allow-listed (not shown): ${allowedCount}.`, ''];
  for (const [r, n] of [...counts.entries()].sort()) lines.push(`- ${r}: ${n}`);
  lines.push('', '| route | width | rule | element | expected | found |', '|---|---|---|---|---|---|');
  for (const f of findings) lines.push(`| ${cell(f.route)} | ${f.width} | ${f.rule} | ${cell(f.element)} | ${cell(f.expected)} | ${cell(f.found)} |`);
  if (notChecked.length) lines.push('', '## Not checked', '', ...notChecked.map((s) => `- ${s}`));
  return lines.join('\n') + '\n';
}
