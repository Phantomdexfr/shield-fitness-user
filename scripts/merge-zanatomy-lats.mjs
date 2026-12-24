// Phase 155-a: registers the Z-Anatomy meshes (docs/handoff/zanatomy_meshes.*) onto the atlas body and writes the new
// model files public/atlas/fit2.bin + meta2.json: the fitted muscles of fit.bin with the four generated lat meshes replaced
// by the two Z-Anatomy lats. New names because src/sw.ts serves atlas/ CacheFirst by URL. body.bin is unchanged.
// Run after scripts/extract-atlas-model.mjs:  node scripts/merge-zanatomy-lats.mjs
// The lats are adapted from Z-Anatomy (github.com/LluisV/Z-Anatomy), CC BY-SA 4.0. Modified: registered to this body.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p));

// Torso muscles around the lats, the ones both models have. Limb muscles are left out: the two bodies hold their arms and
// legs differently, which would drag the torso fit.
const SHARED = ['Serratus anterior', 'External oblique', 'Teres major', 'Infraspinatus', 'Gluteus medius', 'Gluteus maximus'];
const SIDES = ['L', 'R'];
const TRIM = 0.85; // share of the closest correspondences kept in each ICP step
const STEPS = 60;

const meta = JSON.parse(read('public/atlas/meta.json'));
function meshes(table, buf) {
  const raw = gunzipSync(buf);
  return table.meshes.map((m) => {
    const P = [];
    for (let i = 0; i < m.v; i++) P.push([0, 1, 2].map((a) => (raw.readInt16LE(m.po + (i * 3 + a) * 2) + 32767) * table.scale[a] + table.lo[a]));
    const I = Uint16Array.from({ length: m.t }, (_, i) => raw.readUInt16LE(m.io + i * 2));
    return { id: m.id, k: m.k, s: m.s, P, I };
  });
}
const body = meshes(meta.body, read('public/atlas/body.bin'));
const fit = meshes(meta.fit, read('public/atlas/fit.bin'));

const zBin = read('docs/handoff/zanatomy_meshes.bin');
const z = JSON.parse(read('docs/handoff/zanatomy_meshes.json')).map((e) => ({
  k: e.n.replace(/ muscle\.[lr]$/, '').replace('External abdominal oblique', 'External oblique'),
  s: e.n.endsWith('.l') ? 'L' : 'R',
  P: Array.from({ length: e.nv }, (_, i) => [0, 1, 2].map((a) => zBin.readInt16LE(e.v + (i * 3 + a) * 2) / 60000)),
  I: Uint16Array.from({ length: e.ni }, (_, i) => zBin.readUInt16LE(e.i + i * 2)),
}));
const find = (list, k, s) => {
  const hit = list.filter((m) => m.k === k && m.s === s);
  if (hit.length !== 1) throw new Error(`expected one mesh for ${k} ${s}, found ${hit.length}`);
  return hit[0];
};
const pairs = SHARED.flatMap((k) => SIDES.map((s) => ({ k, s, src: find(z, k, s), dst: find(body, k, s) })));

// ---- geometry ---------------------------------------------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const d2 = (a, b) => dot(sub(a, b), sub(a, b));
const nearest = (p, cloud) => {
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < cloud.length; i++) {
    const d = d2(p, cloud[i]);
    if (d < bd) { bd = d; best = i; }
  }
  return [best, Math.sqrt(bd)];
};
/** Squared distance from p to triangle abc; a zero-area triangle (a few exist in the body model) falls back to its corners. */
function triD2(p, a, b, c) {
  const d = ericson(p, a, b, c);
  return Number.isFinite(d) ? d : Math.min(d2(p, a), d2(p, b), d2(p, c));
}
/** Ericson, Real-Time Collision Detection 5.1.5. */
function ericson(p, a, b, c) {
  const ab = sub(b, a); const ac = sub(c, a); const ap = sub(p, a);
  const at = (u, v) => d2(p, [a[0] + ab[0] * u + ac[0] * v, a[1] + ab[1] * u + ac[1] * v, a[2] + ab[2] * u + ac[2] * v]);
  const d1 = dot(ab, ap); const d3_ = dot(ac, ap);
  if (d1 <= 0 && d3_ <= 0) return at(0, 0);
  const bp = sub(p, b); const d3 = dot(ab, bp); const d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return at(1, 0);
  const vc = d1 * d4 - d3 * d3_;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(d1 / (d1 - d3), 0);
  const cp = sub(p, c); const d5 = dot(ab, cp); const d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return at(0, 1);
  const vb = d5 * d3_ - d1 * d6;
  if (vb <= 0 && d3_ >= 0 && d6 <= 0) return at(0, d3_ / (d3_ - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return at(1 - w, w); }
  const den = 1 / (va + vb + vc);
  return at(vb * den, vc * den);
}

// ---- affine registration (ICP) ----------------------------------------------------------------------------------------------
/** Solve the n x n system A x = b (Gaussian elimination with partial pivoting). */
function solve(A, b) {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}
/** Weighted least squares affine: rows of T so that dst[a] = T[a] . [x, y, z, 1]. */
function affine(corr) {
  return [0, 1, 2].map((a) => {
    const A = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    const b = [0, 0, 0, 0];
    for (const [s, d, w] of corr) {
      const h = [s[0], s[1], s[2], 1];
      for (let i = 0; i < 4; i++) {
        b[i] += w * h[i] * d[a];
        for (let j = 0; j < 4; j++) A[i][j] += w * h[i] * h[j];
      }
    }
    return solve(A, b);
  });
}
const apply = (T, p) => T.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3]);
const thin = (P, n) => P.filter((_, i) => i % Math.max(1, Math.floor(P.length / n)) === 0);

// start: per-axis bounding-box fit over all shared muscles
const box = (list) => {
  const all = list.flatMap((m) => m.P);
  return [0, 1, 2].map((a) => all.reduce(([lo, hi], p) => [Math.min(lo, p[a]), Math.max(hi, p[a])], [Infinity, -Infinity]));
};
const bs = box(pairs.map((p) => p.src));
const bd = box(pairs.map((p) => p.dst));
let T = [0, 1, 2].map((a) => {
  const k = (bd[a][1] - bd[a][0]) / (bs[a][1] - bs[a][0]);
  const row = [0, 0, 0, bd[a][0] - k * bs[a][0]];
  row[a] = k;
  return row;
});

for (let step = 0; step < STEPS; step++) {
  const corr = [];
  for (const { src, dst } of pairs) {
    const moved = src.P.map((p) => apply(T, p));
    const cloud = thin(dst.P, 1500);
    const local = [];
    // both directions, so the fit can neither shrink into the target nor grow past it
    thin(src.P, 250).forEach((p) => { const [j, d] = nearest(apply(T, p), cloud); local.push([p, cloud[j], d]); });
    thin(dst.P, 250).forEach((q) => { const [i, d] = nearest(q, moved); local.push([src.P[i], q, d]); });
    local.sort((a, b) => a[2] - b[2]);
    for (const [s, d] of local.slice(0, Math.floor(local.length * TRIM))) corr.push([s, d, 1]);
  }
  T = affine(corr);
}

// ---- error report: distance from each moved source vertex to the target SURFACE -----------------------------------------------
const stats = (d) => {
  const s = [...d].sort((a, b) => a - b);
  const mm = (v) => Number((v * 1000).toFixed(1));
  return { median: mm(s[Math.floor(s.length / 2)]), p95: mm(s[Math.floor(s.length * 0.95)]), max: mm(s[s.length - 1]) };
};
const all = [];
const perMuscle = {};
for (const { k, s, src, dst } of pairs) {
  const tris = [];
  for (let i = 0; i < dst.I.length; i += 3) {
    const [a, b, c] = [dst.P[dst.I[i]], dst.P[dst.I[i + 1]], dst.P[dst.I[i + 2]]];
    const mid = [0, 1, 2].map((x) => (a[x] + b[x] + c[x]) / 3);
    tris.push({ a, b, c, mid, r: Math.sqrt(Math.max(d2(a, mid), d2(b, mid), d2(c, mid))) });
  }
  const dist = thin(src.P, 600).map((p) => {
    const q = apply(T, p);
    let best = Infinity;
    for (const t of tris) {
      const lower = Math.sqrt(d2(q, t.mid)) - t.r;
      if (lower > 0 && lower * lower >= best) continue;
      best = Math.min(best, triD2(q, t.a, t.b, t.c));
    }
    return Math.sqrt(best);
  });
  all.push(...dist);
  perMuscle[`${k} ${s}`] = stats(dist);
}

// ---- write fit2.bin + meta2.json --------------------------------------------------------------------------------------------
const lats = SIDES.map((s, i) => {
  const m = find(z, 'Latissimus dorsi', s);
  return { id: `Z${i}`, k: 'Latissimus dorsi', s, P: m.P.map((p) => apply(T, p)), I: m.I };
});

// The lumbar erector of this body bulges a few mm through the fitted lats. Where it does, the lat triangles over that spot
// (both faces of the sheet) move straight back until they clear it; neighbouring vertices follow by half, so no spikes.
const CLEAR = 0.0008;
const lift = {};
for (const lat of lats) {
  const under = find(body, 'Iliocostalis lumborum', lat.s).P;
  const moved = new Float64Array(lat.P.length);
  for (let pass = 0; pass < 4; pass++) {
    const need = new Float64Array(lat.P.length);
    for (const v of under) {
      let outer = Infinity;
      const hits = [];
      for (let i = 0; i < lat.I.length; i += 3) {
        const [a, b, c] = [lat.P[lat.I[i]], lat.P[lat.I[i + 1]], lat.P[lat.I[i + 2]]];
        const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (Math.abs(area) < 1e-12) continue;
        const u = ((b[0] - v[0]) * (c[1] - v[1]) - (b[1] - v[1]) * (c[0] - v[0])) / area;
        const w = ((c[0] - v[0]) * (a[1] - v[1]) - (c[1] - v[1]) * (a[0] - v[0])) / area;
        if (u < 0 || w < 0 || u + w > 1) continue;
        outer = Math.min(outer, u * a[2] + w * b[2] + (1 - u - w) * c[2]);
        hits.push(i);
      }
      const depth = outer - v[2] + CLEAR; // the back of the body is -z
      if (!hits.length || outer <= v[2]) continue;
      for (const i of hits) for (let k = 0; k < 3; k++) need[lat.I[i + k]] = Math.max(need[lat.I[i + k]], depth);
    }
    const spread = Float64Array.from(need);
    for (let i = 0; i < lat.I.length; i += 3) {
      const tri = [lat.I[i], lat.I[i + 1], lat.I[i + 2]];
      const half = Math.max(...tri.map((j) => need[j])) / 2;
      for (const j of tri) spread[j] = Math.max(spread[j], half);
    }
    spread.forEach((d, i) => { lat.P[i] = [lat.P[i][0], lat.P[i][1], lat.P[i][2] - d]; moved[i] += d; });
  }
  lift[lat.s] = { vertices: moved.filter((d) => d > 0).length, maxMm: Number((Math.max(...moved) * 1000).toFixed(1)) };
}

const out = [...fit.filter((m) => m.k !== 'Latissimus dorsi'), ...lats];
const bounds = box(out);
const lo = bounds.map((b) => b[0]);
const scale = bounds.map((b) => (b[1] - b[0]) / 65534);
const parts = [];
let offset = 0;
const table = out.map((m) => {
  const pos = Buffer.alloc(m.P.length * 6);
  m.P.forEach((p, i) => p.forEach((v, a) => pos.writeInt16LE(Math.round((v - lo[a]) / scale[a]) - 32767, (i * 3 + a) * 2)));
  const idx = Buffer.alloc(m.I.length * 2);
  m.I.forEach((v, i) => idx.writeUInt16LE(v, i * 2));
  const entry = { id: m.id, k: m.k, s: m.s, v: m.P.length, t: m.I.length, po: offset, io: offset + pos.length };
  offset += pos.length + idx.length;
  parts.push(pos, idx);
  return entry;
});
const bin = gzipSync(Buffer.concat(parts), { level: 9 });
const json = JSON.stringify({ body: meta.body, fit: { lo, scale, meshes: table } });
writeFileSync(join(root, 'public/atlas/fit2.bin'), bin);
writeFileSync(join(root, 'public/atlas/meta2.json'), json);
console.log(JSON.stringify({ all: stats(all), perMuscle, lift, transform: T.map((r) => r.map((v) => Number(v.toFixed(4)))), fit2Bytes: bin.length, meta2Bytes: Buffer.byteLength(json) }, null, 1));
