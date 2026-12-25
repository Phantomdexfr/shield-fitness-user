import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { DEEP_UNITS, MIDLINE, MIDLINE_MESHES, TUCK, UNDER_UNITS, midlineOwner, midlineStrip, tuckBehind } from '../../src/atlas/logic';

interface Entry { k: string; v: number; t: number; po: number; io: number }
const meta = JSON.parse(readFileSync('public/atlas/meta3.json', 'utf8')) as { body: { lo: number[]; scale: number[]; meshes: Entry[] } };
const raw = gunzipSync(readFileSync('public/atlas/body.bin'));
/** Same decoding as scene.ts. */
const meshes = (key: string) =>
  meta.body.meshes.filter((m) => m.k === key).map((m) => {
    const q = new Int16Array(raw.buffer, raw.byteOffset + m.po, m.v * 3);
    const positions = Float32Array.from(q, (n, i) => (n + 32767) * meta.body.scale[i % 3]! + meta.body.lo[i % 3]!);
    return { positions, index: new Uint16Array(raw.buffer, raw.byteOffset + m.io, m.t) };
  });

describe('178/179 units drawn only while lit', () => {
  it('are the two made-up shapes plus abs and internal oblique, all drawn on top when lit', () => {
    expect([...UNDER_UNITS].sort()).toEqual(['internal_oblique', 'multifidus', 'rectus_abdominis', 'transversus_abdominis']);
    for (const u of UNDER_UNITS) expect(DEEP_UNITS.has(u), u).toBe(true);
  });
});

describe('178 chest specks', () => {
  const cover = [{ positions: new Float32Array([-1, 0, 0.1, 1, 0, 0.1, 0, 2, 0.1]), index: [0, 1, 2] }];
  it('moves only the low vertices that show through', () => {
    const p = new Float32Array([0, 1, 0.105, 0, 1, 0.05, 0, 1.5, 0.105, 5, 1, 0.105]); // poking, hidden, too high, not covered
    expect(tuckBehind(p, cover)).toBe(1);
    expect(p[2]).toBeCloseTo(0.1 - TUCK.depth, 5);
    expect([p[5], p[8], p[11]].map((z) => Number(z!.toFixed(3)))).toEqual([0.05, 0.105, 0.105]);
  });
  it('finds the poking tip on both sides of the real model, and none after', () => {
    const tips = meshes(TUCK.mesh);
    const obliques = meshes(TUCK.under);
    expect(tips).toHaveLength(2);
    for (const t of tips) {
      const moved = tuckBehind(t.positions, obliques);
      expect(moved).toBeGreaterThan(0);
      expect(moved).toBeLessThan(60); // the tip only, of about 560 vertices
      expect(tuckBehind(t.positions, obliques)).toBe(0);
    }
  });
});

describe('178 midline strip', () => {
  const strip = midlineStrip(MIDLINE_MESHES.flatMap((k) => meshes(k).map((m) => m.positions)));
  it('closes the whole front gap without a missing slice', () => {
    const slices = Math.round((MIDLINE.toY - MIDLINE.fromY) / MIDLINE.step) + 1;
    expect(strip.positions.length).toBe(slices * 6);
    expect(strip.index.length).toBe((slices - 1) * 6);
  });
  it('is narrow and lies in front of the body', () => {
    for (let v = 0; v < strip.positions.length; v += 3) {
      expect(Math.abs(strip.positions[v]!)).toBeLessThan(MIDLINE.reach);
      expect(strip.positions[v + 2]).toBeGreaterThan(0.02);
    }
  });
  it('a tap means chest up high and abs below', () => {
    expect(midlineOwner(1.34)).toBe('pectoralis_major');
    expect(midlineOwner(1.05)).toBe('rectus_abdominis');
  });
});
