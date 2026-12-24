// Phase 157-a: per-vertex fibre attributes for the striated look, ported from docs/handoff/render_preview.py
// (where the script and the handoff text differ, the script wins). Pure: no DOM, no three.js.
// `across` (metres-like) sets the stripe spacing, `along` (0..1) runs from the fibre origin to its end.
//
// Added to the script (docs/MILESTONE_16_PLAN.md 4.4): angles from atan2 jump by a full turn on one line, and a triangle
// crossing that line would interpolate through every stripe. Its vertices are copied and shifted by one turn, so the
// result has its own index, and `source` says which input vertex each output vertex came from.

export interface FibreMesh {
  /** Mesh key from the model meta, e.g. "Long head of biceps brachii". */
  key: string;
  /** xyz per vertex, metres, y up. */
  positions: ArrayLike<number>;
  /** Three vertex numbers per triangle. */
  index: ArrayLike<number>;
}

export interface Fibres {
  across: Float32Array;
  along: Float32Array;
  /** Output vertex -> input vertex. Starts 0..n-1; the copies follow. Copy positions AND normals through it. */
  source: Uint32Array;
  /** Same triangles in the same order and winding, pointing at output vertices. */
  index: Uint16Array | Uint32Array;
}

/** Muscles whose fibres fan out from one point; all meshes of one name on one side share it. */
const FANS = ['pectoralis major', 'deltoid', 'latissimus', 'trapezius'] as const;
type Fan = (typeof FANS)[number];
type Vec = [number, number, number];

const at = (a: ArrayLike<number>, i: number): number => a[i] as number;

function centre(p: ArrayLike<number>): Vec {
  const n = p.length / 3;
  const c: Vec = [0, 0, 0];
  for (let i = 0; i < p.length; i += 3) {
    c[0] += at(p, i) / n;
    c[1] += at(p, i + 1) / n;
    c[2] += at(p, i + 2) / n;
  }
  return c;
}

/** Principal axes of a point cloud, longest first (Jacobi rotations on the 3x3 covariance). */
function principalAxes(p: ArrayLike<number>, c: Vec): [Vec, Vec, Vec] {
  const a = [[0, 0, 0], [0, 0, 0], [0, 0, 0]] as [Vec, Vec, Vec];
  for (let i = 0; i < p.length; i += 3) {
    const d: Vec = [at(p, i) - c[0], at(p, i + 1) - c[1], at(p, i + 2) - c[2]];
    for (const r of [0, 1, 2] as const) for (const s of [0, 1, 2] as const) a[r][s] += d[r] * d[s];
  }
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as [Vec, Vec, Vec];
  for (let sweep = 0; sweep < 12; sweep++) {
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]] as const) {
      if (Math.abs(a[i][j]) < 1e-18) continue;
      const th = 0.5 * Math.atan2(2 * a[i][j], a[j][j] - a[i][i]);
      const co = Math.cos(th);
      const si = Math.sin(th);
      for (const m of [a, v]) {
        for (const r of [0, 1, 2] as const) {
          const x = m[r][i];
          const y = m[r][j];
          m[r][i] = co * x - si * y;
          m[r][j] = si * x + co * y;
        }
      }
      for (const k of [0, 1, 2] as const) {
        const x = a[i][k];
        const y = a[j][k];
        a[i][k] = co * x - si * y;
        a[j][k] = si * x + co * y;
      }
    }
  }
  const axes = ([0, 1, 2] as const)
    .map((k) => ({ l: a[k][k], e: [v[0][k], v[1][k], v[2][k]] as Vec }))
    .sort((x, y) => y.l - x.l)
    .map(({ e }) => {
      // Fixed sign (largest part positive), so the stripes come out the same on every device.
      const big = e.reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0);
      return (big < 0 ? [-e[0], -e[1], -e[2]] : e) as Vec;
    });
  return axes as [Vec, Vec, Vec];
}

/** The fan's origin: the mean of its most extreme 1/30 (+3) vertices. */
function anchor(fan: Fan, group: ReadonlyArray<ArrayLike<number>>): Vec {
  const pts: Array<{ key: number; p: Vec }> = [];
  for (const g of group) {
    for (let i = 0; i < g.length; i += 3) {
      const p: Vec = [at(g, i), at(g, i + 1), at(g, i + 2)];
      // deltoid: lowest; pec and lats: furthest from the midline; trapezius: nearest the midline.
      const key = fan === 'deltoid' ? -p[1] : fan === 'trapezius' ? -Math.abs(p[0]) : Math.abs(p[0]);
      pts.push({ key, p });
    }
  }
  const top = pts.sort((x, y) => y.key - x.key).slice(0, Math.floor(pts.length / 30) + 3);
  return centre(top.flatMap((t) => t.p));
}

/** Copy the vertices of every triangle that crosses the atan2 jump and move the low ones up by one turn. */
function unwrap(across: number[], index: ArrayLike<number>, turn: number): { source: number[]; index: number[] } {
  const source = across.map((_, i) => i);
  const out = Array.from(index);
  const copies = new Map<number, number>();
  for (let t = 0; t < out.length; t += 3) {
    const tri = [out[t]!, out[t + 1]!, out[t + 2]!];
    const vals = tri.map((i) => across[i]!);
    const max = Math.max(...vals);
    const span = max - Math.min(...vals);
    if (span <= turn / 2) continue;
    const moved = vals.map((v) => (v < max - turn / 2 ? v + turn : v));
    // A triangle wrapped right round the axis (the muscle's end caps) has no good answer: leave it unless this helps.
    if (Math.max(...moved) - Math.min(...moved) >= span) continue;
    tri.forEach((i, k) => {
      if (moved[k] === vals[k]) return;
      let j = copies.get(i);
      if (j === undefined) {
        j = across.push(vals[k]! + turn) - 1;
        source.push(i);
        copies.set(i, j);
      }
      out[t + k] = j;
    });
  }
  return { source, index: out };
}

/** Attributes for every mesh, in input order. Pass the whole model at once: fans are shared between meshes. */
export function fibreAttributes(meshes: readonly FibreMesh[]): Fibres[] {
  const info = meshes.map((m) => {
    const key = m.key.toLowerCase();
    const fan = FANS.find((f) => key.includes(f));
    return { key, fan, group: fan ? `${fan}:${Math.sign(centre(m.positions)[0])}` : '' };
  });
  const anchors = new Map<string, Vec>();
  for (const { fan, group } of info) {
    if (!fan || anchors.has(group)) continue;
    anchors.set(group, anchor(fan, meshes.filter((_, i) => info[i]!.group === group).map((m) => m.positions)));
  }

  return meshes.map((m, mi) => {
    const { key, fan, group } = info[mi]!;
    const p = m.positions;
    const n = p.length / 3;
    const across: number[] = new Array<number>(n);
    const along: number[] = new Array<number>(n);
    let turn = 0; // the size of atan2's jump in `across` units, 0 when this rule has no jump

    if (fan) {
      const a = anchors.get(group)!;
      if (fan === 'deltoid') turn = 2 * Math.PI * 0.055;
      for (let i = 0; i < n; i++) {
        const x = at(p, i * 3) - a[0];
        const y = at(p, i * 3 + 1) - a[1];
        const z = at(p, i * 3 + 2) - a[2];
        across[i] = fan === 'deltoid' ? Math.atan2(z, x) * 0.055 : Math.atan2(y, Math.abs(x)) * 0.11;
        along[i] = Math.hypot(x, y, z);
      }
    } else if (key.includes('rectus abdominis')) {
      for (let i = 0; i < n; i++) {
        across[i] = at(p, i * 3);
        along[i] = at(p, i * 3 + 1);
      }
    } else {
      const c = centre(p);
      const axes = principalAxes(p, c);
      const local = axes.map((e) =>
        Array.from({ length: n }, (_, i) => (at(p, i * 3) - c[0]) * e[0] + (at(p, i * 3 + 1) - c[1]) * e[1] + (at(p, i * 3 + 2) - c[2]) * e[2]),
      ) as [number[], number[], number[]];
      const [x, y, z] = local;
      const mean = y.reduce((s, v) => s + v, 0) / n;
      const std = Math.sqrt(y.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
      const radius = Math.max(std, 0.008) * 1.4;
      turn = 2 * Math.PI * radius;
      for (let i = 0; i < n; i++) {
        across[i] = Math.atan2(z[i]!, y[i]!) * radius;
        along[i] = x[i]!;
      }
    }

    let lo = Infinity;
    let hi = -Infinity;
    for (const v of along) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }

    const split = turn ? unwrap(across, m.index, turn) : { source: across.map((_, i) => i), index: Array.from(m.index) };
    return {
      across: Float32Array.from(across),
      along: Float32Array.from(split.source, (i) => (along[i]! - lo) / (hi - lo + 1e-9)),
      source: Uint32Array.from(split.source),
      index: split.source.length > 0xffff ? Uint32Array.from(split.index) : Uint16Array.from(split.index),
    };
  });
}
