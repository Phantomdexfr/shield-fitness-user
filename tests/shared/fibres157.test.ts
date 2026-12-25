import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { fibreAttributes, type FibreMesh, type Fibres } from '../../src/shared/fibres';

/** An open tube along x (length 1, radius 0.05): the simplest muscle that goes right round its own axis. */
function tube(key: string, rings = 11, seg = 16): FibreMesh {
  const positions: number[] = [];
  const index: number[] = [];
  for (let r = 0; r < rings; r++)
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * 2 * Math.PI + 0.1;
      positions.push(r / (rings - 1), 0.05 * Math.cos(a), 0.05 * Math.sin(a));
    }
  for (let r = 0; r + 1 < rings; r++)
    for (let s = 0; s < seg; s++) {
      const i = r * seg + s;
      const j = r * seg + ((s + 1) % seg);
      index.push(i, j, i + seg, j, j + seg, i + seg);
    }
  return { key, positions, index };
}

const spans = (f: Fibres): number[] => {
  const out: number[] = [];
  for (let t = 0; t < f.index.length; t += 3) {
    const v = [0, 1, 2].map((k) => f.across[f.index[t + k]!]!);
    out.push(Math.max(...v) - Math.min(...v));
  }
  return out;
};
const flat = (pts: number[][]): FibreMesh => ({ key: '', positions: pts.flat(), index: [0, 1, 2] });

describe('fibre attributes: rules', () => {
  it('a spindle muscle: along runs 0..1 down the long axis, across is the angle round it', () => {
    const m = tube('Sartorius');
    const [f] = fibreAttributes([m]);
    expect(Math.min(...f!.along)).toBeCloseTo(0, 5);
    expect(Math.max(...f!.along)).toBeCloseTo(1, 5);
    for (let i = 0; i < f!.along.length; i++) expect(f!.along[i]).toBeCloseTo(m.positions[f!.source[i]! * 3]!, 5);
    // radius = max(std(y), 0.008) * 1.4, std of a circle = r / sqrt 2
    const radius = (0.05 / Math.SQRT2) * 1.4;
    expect(Math.max(...f!.across.slice(0, 176).map(Math.abs))).toBeLessThanOrEqual(Math.PI * radius + 1e-6);
  });

  it('the angle wrap: copies vertices so no triangle runs through the whole range', () => {
    const m = tube('Sartorius');
    const [f] = fibreAttributes([m]);
    const radius = (0.05 / Math.SQRT2) * 1.4;
    expect(Math.max(...spans(f!))).toBeLessThan(radius * ((2 * Math.PI) / 16) + 1e-6);
    expect(f!.source.length).toBeGreaterThan(176);
    expect(f!.across.length).toBe(f!.source.length);
    expect(f!.along.length).toBe(f!.source.length);
    // same triangles, same order and winding
    expect(Array.from(f!.index, (i) => f!.source[i])).toEqual(m.index);
    // a copy is one turn above its original
    for (let i = 176; i < f!.source.length; i++) expect(f!.across[i]! - f!.across[f!.source[i]!]!).toBeCloseTo(2 * Math.PI * radius, 5);
  });

  it('fans measure from the extreme point, shared by every mesh of the name on that side', () => {
    const near = flat([[0.02, 1.3, 0], [0.05, 1.3, 0], [0.05, 1.35, 0]]);
    const far = flat([[0.2, 1.4, 0], [0.2, 1.4, 0], [0.2, 1.4, 0]]);
    const pec = fibreAttributes([{ ...near, key: 'Sternocostal part of pectoralis major' }, { ...far, key: 'Clavicular part of pectoralis major' }]);
    // anchor = mean of the 3 vertices furthest from the midline: the far mesh's point
    expect(pec[1]!.across[0]).toBeCloseTo(0, 6);
    expect(pec[0]!.across[0]).toBeCloseTo(Math.atan2(-0.1, 0.18) * 0.11, 6);
    expect(pec[0]!.along[0]).toBeCloseTo(1, 5);

    const delt = flat([[0.2, 1.2, 0], [0.2, 1.2, 0], [0.2, 1.2, 0]]); // lowest y
    const top = flat([[0.2, 1.4, 0.1], [0.3, 1.4, 0], [0.2, 1.45, 0]]);
    const d = fibreAttributes([{ ...delt, key: 'Acromial part of deltoid' }, { ...top, key: 'Spinal part of deltoid' }]);
    expect(d[1]!.across[0]).toBeCloseTo((Math.PI / 2) * 0.055, 6);

    const mid = flat([[0.001, 1.5, 0], [0.001, 1.5, 0], [0.001, 1.5, 0]]); // nearest the midline
    const out = flat([[0.1, 1.6, 0], [0.12, 1.5, 0], [0.11, 1.55, 0]]);
    const t = fibreAttributes([{ ...mid, key: 'Ascending part of trapezius' }, { ...out, key: 'Descending part of trapezius' }]);
    expect(t[1]!.across[0]).toBeCloseTo(Math.atan2(0.1, 0.099) * 0.11, 6);

    // the other side has its own anchor
    const left = flat([[-0.02, 1.3, 0], [-0.05, 1.3, 0], [-0.05, 1.35, 0]]);
    const both = fibreAttributes([{ ...left, key: 'Latissimus dorsi' }, { ...far, key: 'Latissimus dorsi' }]);
    expect(Math.max(...both[0]!.along)).toBeCloseTo(1, 5);
    expect(Math.abs(both[0]!.across[0]!)).toBeLessThan(Math.PI * 0.11);
  });

  it('rectus abdominis uses x and y directly; pectoralis minor is not a fan', () => {
    const r = fibreAttributes([{ ...flat([[0.01, 1.0, 0], [0.05, 1.1, 0], [0.03, 1.2, 0]]), key: 'Rectus abdominis' }])[0]!;
    expect(Array.from(r.across, (v) => +v.toFixed(4))).toEqual([0.01, 0.05, 0.03]);
    expect(Array.from(r.along, (v) => +v.toFixed(4))).toEqual([0, 0.5, 1]);
    const m = tube('Pectoralis minor');
    expect(fibreAttributes([m])[0]!.across).toEqual(fibreAttributes([tube('Sartorius')])[0]!.across);
  });
});

describe('fibre attributes: the real model', () => {
  const meta = JSON.parse(readFileSync('public/atlas/meta3.json', 'utf8'));
  const meshes: FibreMesh[] = [];
  for (const [part, file] of [['body', 'body.bin'], ['fit', 'fit3.bin']] as const) {
    const t = meta[part];
    const b = gunzipSync(readFileSync(`public/atlas/${file}`));
    const raw = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
    for (const m of t.meshes) {
      if (m.k === 'Skin') continue;
      const q = new Int16Array(raw, m.po, m.v * 3);
      meshes.push({ key: m.k, positions: Float64Array.from(q, (v, i) => (v + 32767) * t.scale[i % 3] + t.lo[i % 3]), index: new Uint16Array(raw, m.io, m.t) });
    }
  }
  const out = fibreAttributes(meshes);

  it('every muscle gets finite values, along within 0..1 and a valid index', () => {
    expect(out.length).toBe(meshes.length);
    out.forEach((f, i) => {
      expect(f.across.every(Number.isFinite)).toBe(true);
      expect(f.along.every((v) => v >= 0 && v <= 1)).toBe(true);
      expect(f.index.length).toBe(meshes[i]!.index.length);
      expect(f.index.every((v) => v < f.source.length)).toBe(true);
    });
  });

  it('matches render_preview.py on the muscles whose values do not depend on an axis sign', () => {
    // [mesh key, across and along of vertex 0, then of vertex 100] as the script computes them (ties sorted stably)
    // (Rectus abdominis left this list in Phase 179: the script drew the old made-up mesh. Its rule is tested above.)
    const ref: Array<[string, number, number, number, number]> = [
      ['Clavicular part of pectoralis major', -0.132758, 0.068116, 0.114135, 0.075077],
      ['Acromial part of deltoid', 0.121152, 0.327345, 0.091943, 0.00684],
      ['Latissimus dorsi', -0.095761, 0.052474, -0.070945, 0.558283],
      ['Transverse part of trapezius', 0.042441, 0.989371, 0.039286, 0.94632],
    ];
    for (const [key, a0, l0, a1, l1] of ref) {
      const f = out[meshes.findIndex((m) => m.key === key)]!;
      [f.across[0], f.along[0], f.across[100], f.along[100]].forEach((v, k) => expect(Math.abs(v! - [a0, l0, a1, l1][k]!), key).toBeLessThan(5e-6));
    }
  });

  it('almost no triangle is left crossing the angle wrap on rectus femoris', () => {
    let left = 0;
    meshes.forEach((m, i) => {
      if (m.key !== 'Rectus femoris') return;
      // half a turn in across units, recovered from the widest value
      const half = Math.max(...out[i]!.across.slice(0, m.positions.length / 3).map(Math.abs));
      left += spans(out[i]!).filter((s) => s > half).length;
    });
    expect(left).toBeLessThan(20); // about 250 before the copy
  });
});
