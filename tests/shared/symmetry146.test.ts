import { describe, expect, it } from 'vitest';
import {
  applyAllow,
  brokenTokenFindings,
  checkScreen,
  clippedFindings,
  dedupe,
  ellipsisFindings,
  siblingSizeFindings,
  stateChangeFindings,
  tapSizeFindings,
  toMarkdown,
  type NodeInfo,
  type Rect,
} from '../../src/shared/symmetry';

const r = (top: number, left: number, width: number, height: number): Rect => ({ top, left, width, height });
const node = (element: string, rect: Rect, extra: Partial<NodeInfo> = {}): NodeInfo => ({ element, parent: 'hero', role: 'tile', rect, ...extra });

describe('(a) sibling size', () => {
  it('equal tiles in a row give nothing', () => {
    expect(siblingSizeFindings([node('a', r(10, 16, 158, 96)), node('b', r(10, 182, 158, 96))])).toEqual([]);
  });
  it('the Progress case: two hero tiles with different heights (96 and 111) are flagged', () => {
    const f = siblingSizeFindings([node('a', r(10, 16, 158, 96)), node('b', r(11, 182, 158, 111))]);
    expect(f).toHaveLength(1);
    expect(f[0]!.rule).toBe('sibling-size');
    expect(f[0]!.element).toBe('b');
    expect(f[0]!.found).toContain('111');
  });
  it('width differing by more than 2 px is flagged, 2 px or less is not', () => {
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 102, 40))])).toEqual([]);
    const f = siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 103, 40))]);
    expect(f).toHaveLength(1);
    expect(f[0]!.expected).toContain('equal width');
  });
  it('height tolerance is 1 px', () => {
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 100, 41))])).toEqual([]);
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 100, 41.5))])).toHaveLength(1);
  });
  it('only siblings in ONE visual row are compared: a second row may differ', () => {
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 100, 40)), node('c', r(60, 0, 100, 60))])).toEqual([]);
  });
  it('the same top within 2 px counts as one row', () => {
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(2, 110, 100, 60))])).toHaveLength(1);
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(3, 110, 100, 60))])).toEqual([]);
  });
  it('different roles or different parents are never compared; no role = not compared; hidden = skipped', () => {
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 100, 90), { role: 'card' })])).toEqual([]);
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 100, 90), { parent: 'other' })])).toEqual([]);
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 100, 90), { role: null })])).toEqual([]);
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 100, 90), { hidden: true })])).toEqual([]);
  });
  it('a row with both height and width differences gives two findings', () => {
    expect(siblingSizeFindings([node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 130, 90))])).toHaveLength(2);
  });
});

describe('(b) broken token', () => {
  it('the Progress case: 1,58,870 split as 1,58,87 / 0 is flagged', () => {
    const f = brokenTokenFindings([{ element: 'num', text: '1,58,870', rects: [r(100, 20, 60, 30), r(134, 20, 18, 30)] }]);
    expect(f).toHaveLength(1);
    expect(f[0]!.found).toContain('1,58,870');
  });
  it('a word on one line (several rects with the same top) is fine; a wrap BETWEEN words is not a break', () => {
    expect(brokenTokenFindings([{ element: 'w', text: 'Workouts', rects: [r(10, 0, 40, 20), r(10, 40, 30, 20)] }])).toEqual([]);
    expect(brokenTokenFindings([{ element: 'w', text: 'Workouts', rects: [r(10, 0, 70, 20)] }])).toEqual([]);
  });
  it('a one-character token and zero-size rects cannot break', () => {
    expect(brokenTokenFindings([{ element: 'w', text: '0', rects: [r(10, 0, 8, 20), r(40, 0, 8, 20)] }])).toEqual([]);
    expect(brokenTokenFindings([{ element: 'w', text: '15', rects: [r(10, 0, 20, 20), r(40, 0, 0, 0)] }])).toEqual([]);
  });
  it('a small vertical jitter (under half a line) is the same line', () => {
    expect(brokenTokenFindings([{ element: 'w', text: 'Streak', rects: [r(10, 0, 30, 20), r(14, 30, 20, 20)] }])).toEqual([]);
  });
});

describe('(c) ellipsis', () => {
  it('flags an ellipsis or clamp and ignores a hidden element', () => {
    expect(ellipsisFindings([node('t', r(0, 0, 100, 20), { ellipsis: true })])).toHaveLength(1);
    expect(ellipsisFindings([node('t', r(0, 0, 100, 20), { ellipsis: false })])).toEqual([]);
    expect(ellipsisFindings([node('t', r(0, 0, 100, 20), { ellipsis: true, hidden: true })])).toEqual([]);
  });
});

describe('(d) clipped sideways', () => {
  it('flags content wider than a clipping box', () => {
    const f = clippedFindings([node('row', r(0, 0, 300, 40), { overflowX: 'auto', scrollWidth: 420, clientWidth: 300 })]);
    expect(f).toHaveLength(1);
    expect(f[0]!.found).toContain('420');
  });
  it('the Weekly target chip row (a scroller NOT marked) is flagged; marked data-scroll-row is allowed', () => {
    const base = { overflowX: 'auto', scrollWidth: 520, clientWidth: 294 };
    expect(clippedFindings([node('chips', r(0, 0, 294, 44), base)])).toHaveLength(1);
    expect(clippedFindings([node('chips', r(0, 0, 294, 44), { ...base, scroller: true })])).toEqual([]);
  });
  it('visible overflow, a 1 px rounding gap and a box that fits are fine', () => {
    expect(clippedFindings([node('a', r(0, 0, 300, 40), { overflowX: 'visible', scrollWidth: 420, clientWidth: 300 })])).toEqual([]);
    expect(clippedFindings([node('a', r(0, 0, 300, 40), { overflowX: 'hidden', scrollWidth: 301, clientWidth: 300 })])).toEqual([]);
    expect(clippedFindings([node('a', r(0, 0, 300, 40), { overflowX: 'hidden', scrollWidth: 300, clientWidth: 300 })])).toEqual([]);
  });
});

describe('(e) tap size', () => {
  it('flags a target under 44 px in either direction, passes 44 and 43.6', () => {
    expect(tapSizeFindings([node('b', r(0, 0, 40, 44), { interactive: true })])).toHaveLength(1);
    expect(tapSizeFindings([node('b', r(0, 0, 60, 36), { interactive: true })])).toHaveLength(1);
    expect(tapSizeFindings([node('b', r(0, 0, 44, 44), { interactive: true })])).toEqual([]);
    expect(tapSizeFindings([node('b', r(0, 0, 43.6, 44), { interactive: true })])).toEqual([]);
  });
  it('a non-interactive small box is ignored', () => {
    expect(tapSizeFindings([node('b', r(0, 0, 10, 10))])).toEqual([]);
  });
});

describe('(f) state change', () => {
  it('the dumbbell case: the workout header is 120 px for a short name and 150 px for a long one', () => {
    const f = stateChangeFindings('workout header', [{ state: 'Bench', height: 120 }, { state: 'Dumbbell Forearm Rotation', height: 150 }, { state: 'Row', height: 120 }]);
    expect(f).toHaveLength(1);
    expect(f[0]!.found).toContain('Dumbbell Forearm Rotation: 150');
  });
  it('equal (within 1 px) or a single state gives nothing', () => {
    expect(stateChangeFindings('x', [{ state: 'a', height: 120 }, { state: 'b', height: 121 }])).toEqual([]);
    expect(stateChangeFindings('x', [{ state: 'a', height: 120 }])).toEqual([]);
  });
});

describe('checkScreen, allow-list, dedupe, report', () => {
  const nodes = [node('a', r(0, 0, 100, 40)), node('b', r(0, 110, 100, 90))];
  const found = checkScreen('/progress', 360, nodes, [{ element: 'n', text: '1,58,870', rects: [r(0, 0, 50, 20), r(30, 0, 10, 20)] }]);
  it('collects the rules with the route and width', () => {
    expect(found.map((f) => f.rule).sort()).toEqual(['broken-token', 'sibling-size']);
    expect(found.every((f) => f.route === '/progress' && f.width === 360)).toBe(true);
  });
  it('an allow entry needs a reason; matching is by rule, route and element', () => {
    expect(applyAllow(found, [{ rule: 'sibling-size', reason: '' }]).open).toHaveLength(2);
    const a = applyAllow(found, [{ rule: 'sibling-size', route: '/progress', element: 'b', reason: 'intended: the second tile has a sparkline' }]);
    expect(a.open.map((f) => f.rule)).toEqual(['broken-token']);
    expect(a.allowed).toHaveLength(1);
    expect(a.allowed[0]!.reason).toContain('sparkline');
    expect(applyAllow(found, [{ rule: 'sibling-size', route: '/goals', reason: 'other route' }]).open).toHaveLength(2);
  });
  it('dedupe lists a repeated finding once', () => {
    expect(dedupe([...found, ...found])).toHaveLength(2);
  });
  it('the markdown has counts, a table row per finding and the not-checked list', () => {
    const md = toMarkdown(found, ['gym mode'], 3);
    expect(md).toContain('Open findings: 2. Allow-listed (not shown): 3.');
    expect(md).toContain('- sibling-size: 1');
    expect(md).toContain('| /progress | 360 | broken-token |');
    expect(md).toContain('- gym mode');
  });
});
